/**
 * D&P Perfumum CRM — Idempotent Geliştirme/Test Veritabanı Seed Scripti (Issue #11)
 *
 * Kullanım (repo kökünden):
 *   pnpm db:seed
 *
 * KVKK & Güvenlik Kuralları (.antigravityrules):
 *   - NODE_ENV=production ortamında kesinlikle çalışmaz.
 *   - Gerçek müşteri adı, telefonu veya alışveriş kaydı içermez; tüm müşteri/sipariş
 *     verileri deterministik ve tamamen sentetiktir (rezerve 9050000xxxxx test aralığı).
 *   - Ürün kataloğu (prisma/data/dp-catalog.json) Diyar Türlü'nün gerçek D&P kataloğundan
 *     marka isimleri ayıklanarak yalnızca D&P kodları ve koku notalarıyla oluşturulmuştur.
 *   - Konsola parola, müşteri adı veya telefon numarası yazdırılmaz; yalnızca özet sayılar basılır.
 *   - Üst üste çalıştırıldığında (idempotent) hata vermeden aynı kayıt kümesini korur.
 */

const cryptoMod: typeof import('node:crypto') = require('node:crypto');
const fsMod: typeof import('node:fs') = require('node:fs');
const pathMod: typeof import('node:path') = require('node:path');
const argon2: typeof import('argon2') = require('argon2');
const { PrismaClient }: typeof import('@prisma/client') = require('@prisma/client');

type ProductGenderValue = 'WOMEN' | 'MEN_UNISEX';
type ProductSeriesValue = 'STANDARD' | 'SPECIAL_SERIES';
type PackagingValue = 'STANDARD' | 'SPECIAL_BOXED';
type ContactChannelValue = 'IN_STORE' | 'PHONE' | 'WHATSAPP' | 'INSTAGRAM' | 'TIKTOK';
type OrderStatusValue = 'COMPLETED' | 'MISSING_ITEM' | 'CANCELLED' | 'REFUNDED';
type ItemFulfillmentValue = 'DELIVERED' | 'MISSING';
type PaymentMethodValue = 'CASH' | 'CARD' | 'TRANSFER' | 'MIXED';

type NicheTierValue = 'NICHE' | 'PREMIUM_NICHE' | 'COLOR_NICHE';

interface CatalogJsonItem {
  code: string;
  gender: ProductGenderValue;
  seriesType: ProductSeriesValue;
  nicheTier?: NicheTierValue;
  fragranceFamily: string;
  notes: string[];
}

// OWASP Argon2id parametreleri (apps/api Auth/PasswordService ile birebir uyumlu)
const ARGON2_OPTIONS: import('argon2').HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

// D&P Perfumum Güncel Mağaza Satış Fiyatları (Diyar Türlü — Aralık 2026)
// Not: Tüm fiyatlar yönetim panelinden (OWNER rolüyle) sonradan güncellenebilir.
const DP_PRICE_TABLE = {
  standard50cc: 600,
  standard100cc: 900,
  niche55cc: 1450,
  colorNiche55cc: 1700,
  special100cc: 2600,
};

// =============================================================================
// SENTETİK TEST VERİ HAVUZLARI (KVKK: Gerçek kişi veya telefon verisi YOKTUR)
// =============================================================================

const SYNTHETIC_CUSTOMER_COUNT = 1200;
const SYNTHETIC_ORDERS_PER_CUSTOMER = 3; // Toplam 3.600 sipariş

const SYNTHETIC_FIRST_NAMES = [
  'Oğuz',
  'Şahin',
  'Çağla',
  'Ümit',
  'Özgür',
  'İpek',
  'Gökhan',
  'Çiğdem',
  'Eğemen',
  'Yağmur',
  'Deniz',
  'Mert',
  'Selin',
  'Kerem',
  'Zeynep',
  'Emre',
  'Büşra',
  'Burak',
  'Cansu',
  'Kaan',
  'Elif',
  'Yusuf',
  'Nisan',
  'Arda',
];

const SYNTHETIC_LAST_NAMES = [
  'Öztürk',
  'Şimşek',
  'Çelik',
  'Yıldız',
  'Aydın',
  'Kılıç',
  'Güneş',
  'Koç',
  'Arslan',
  'Doğan',
  'Kaya',
  'Demir',
  'Aksoy',
  'Polat',
  'Taş',
  'Karaca',
  'Yılmaz',
  'Bulut',
  'Erdoğan',
  'Sarı',
];

const CHANNELS: ContactChannelValue[] = ['IN_STORE', 'PHONE', 'WHATSAPP', 'INSTAGRAM', 'TIKTOK'];
const PAYMENTS: PaymentMethodValue[] = ['CASH', 'CARD', 'TRANSFER', 'MIXED'];
const NORMALIZED_FAMILIES = [
  'odunsu',
  'ciceksi',
  'oryantal',
  'ferah',
  'baharatli',
  'meyveli',
  'turuncgil',
  'aromatik',
];
const NORMALIZED_NOTES = [
  'vanilya',
  'oud',
  'sedir',
  'bergamot',
  'yasemin',
  'amber',
  'lavanta',
  'sandal agaci',
  'misk',
  'paculi',
];
const GIFT_RECIPIENTS = ['Eşi', 'Kardeşi', 'Annesi', 'Babası', 'Arkadaşı'];

// Sabit referans zamanı (idempotent tarih üretimi için)
const REFERENCE_NOW_MS = Date.UTC(2026, 11, 15, 12, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

function loadEnvFiles(): void {
  const candidates = [
    pathMod.resolve(__dirname, '../../../.env'),
    pathMod.resolve(__dirname, '../.env'),
  ];
  for (const envPath of candidates) {
    if (fsMod.existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }
  }
}

function loadCatalog(): CatalogJsonItem[] {
  const catalogPath = pathMod.resolve(__dirname, 'data/dp-catalog.json');
  const raw = fsMod.readFileSync(catalogPath, 'utf8');
  return JSON.parse(raw) as CatalogJsonItem[];
}

/** D&P katalog notalarını üst / orta / baz nota dizilerine böler (trigger tümünü normalize eder). */
function splitNotesPyramid(notes: string[]): {
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
} {
  if (notes.length <= 1) {
    return { topNotes: notes, middleNotes: [], baseNotes: [] };
  }
  if (notes.length === 2) {
    return { topNotes: [notes[0]], middleNotes: [], baseNotes: [notes[1]] };
  }
  const firstBreak = Math.ceil(notes.length / 3);
  const secondBreak = Math.ceil((notes.length * 2) / 3);
  return {
    topNotes: notes.slice(0, firstBreak),
    middleNotes: notes.slice(firstBreak, secondBreak),
    baseNotes: notes.slice(secondBreak),
  };
}

/** Deterministik RFC-4122 v4 formatında UUID üretir (idempotent seed için). */
function seedUuid(namespace: string, key: string | number): string {
  const hash = cryptoMod.createHash('sha256').update(`dp-crm-seed:${namespace}:${key}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `a${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
}

function makeSku(
  gender: ProductGenderValue,
  code: string,
  volumeMl: number,
  seriesType: ProductSeriesValue,
): string {
  const genderPrefix = gender === 'WOMEN' ? 'W' : 'MU';
  const seriesSuffix = seriesType === 'SPECIAL_SERIES' ? 'SPC' : 'STD';
  return `${genderPrefix}-${code}-${volumeMl}CC-${seriesSuffix}`;
}

async function main(): Promise<void> {
  loadEnvFiles();

  const nodeEnv = (process.env.NODE_ENV ?? 'development').toLowerCase();
  if (nodeEnv === 'production') {
    console.error('HATA: Seed scripti NODE_ENV=production ortamında çalıştırılamaz.');
    process.exit(1);
  }

  if (!process.env.DATABASE_URL) {
    console.error('HATA: DATABASE_URL tanımlı değil (.env dosyasını kontrol edin).');
    process.exit(1);
  }

  const catalog = loadCatalog();
  const prisma = new PrismaClient({ log: ['error'] });

  try {
    // 1. Test Personeli (OWNER & STAFF) — Argon2id hash (yalnızca dev/test)
    const ownerPassword = process.env.SEED_OWNER_PASSWORD ?? 'change_me_local_dev_password';
    const staffPassword = process.env.SEED_STAFF_PASSWORD ?? 'change_me_local_dev_password';

    const [ownerHash, staffHash] = await Promise.all([
      argon2.hash(ownerPassword, ARGON2_OPTIONS),
      argon2.hash(staffPassword, ARGON2_OPTIONS),
    ]);

    const ownerUser = await prisma.user.upsert({
      where: { email: 'owner.test@dp-crm.local' },
      update: {
        fullName: 'Test Dükkan Sahibi',
        role: 'OWNER',
        isActive: true,
      },
      create: {
        id: seedUuid('user', 'owner'),
        email: 'owner.test@dp-crm.local',
        fullName: 'Test Dükkan Sahibi',
        passwordHash: ownerHash,
        role: 'OWNER',
        isActive: true,
      },
    });

    const staffUser = await prisma.user.upsert({
      where: { email: 'staff.test@dp-crm.local' },
      update: {
        fullName: 'Test Kasa Personeli',
        role: 'STAFF',
        isActive: true,
      },
      create: {
        id: seedUuid('user', 'staff'),
        email: 'staff.test@dp-crm.local',
        fullName: 'Test Kasa Personeli',
        passwordHash: staffHash,
        role: 'STAFF',
        isActive: true,
      },
    });

    // 2. Gerçek D&P Parfüm Kataloğu (204 Ürün) & Varyantlar (Idempotent Upsert)
    const variantPool: Array<{
      variantId: string;
      productId: string;
      unitPrice: number;
    }> = [];

    for (let idx = 0; idx < catalog.length; idx += 1) {
      const item = catalog[idx];
      const { topNotes, middleNotes, baseNotes } = splitNotesPyramid(item.notes);

      const product = await prisma.product.upsert({
        where: {
          code_gender: {
            code: item.code,
            gender: item.gender,
          },
        },
        update: {
          seriesType: item.seriesType,
          fragranceFamily: item.fragranceFamily,
          topNotes,
          middleNotes,
          baseNotes,
          isActive: true,
        },
        create: {
          id: seedUuid('product', `${item.gender}:${item.code}`),
          code: item.code,
          gender: item.gender,
          seriesType: item.seriesType,
          fragranceFamily: item.fragranceFamily,
          topNotes,
          middleNotes,
          baseNotes,
          isActive: true,
        },
      });

      const packagingType: PackagingValue =
        item.seriesType === 'SPECIAL_SERIES' ? 'SPECIAL_BOXED' : 'STANDARD';

      // Eksik/kritik stok sorgularını test etmek için deterministik stok dağılımı
      const stock50 = idx % 29 === 0 ? 0 : idx % 17 === 0 ? 2 : 8 + (idx % 15);
      const stock100 = idx % 31 === 0 ? 0 : idx % 19 === 0 ? 1 : 5 + (idx % 12);

      const variantSpecs: Array<{
        volumeMl: 50 | 55 | 100;
        unitPrice: number;
        stockQuantity: number;
      }> =
        item.seriesType === 'SPECIAL_SERIES'
          ? item.nicheTier === 'COLOR_NICHE'
            ? [
                {
                  volumeMl: 55,
                  unitPrice: DP_PRICE_TABLE.colorNiche55cc,
                  stockQuantity: stock50,
                },
                {
                  volumeMl: 100,
                  unitPrice: DP_PRICE_TABLE.special100cc,
                  stockQuantity: stock100,
                },
              ]
            : item.nicheTier === 'NICHE'
              ? [
                  {
                    volumeMl: 55,
                    unitPrice: DP_PRICE_TABLE.niche55cc,
                    stockQuantity: stock50,
                  },
                  {
                    volumeMl: 100,
                    unitPrice: DP_PRICE_TABLE.special100cc,
                    stockQuantity: stock100,
                  },
                ]
              : [
                  {
                    volumeMl: 100,
                    unitPrice: DP_PRICE_TABLE.special100cc,
                    stockQuantity: stock100,
                  },
                ]
          : [
              { volumeMl: 50, unitPrice: DP_PRICE_TABLE.standard50cc, stockQuantity: stock50 },
              { volumeMl: 100, unitPrice: DP_PRICE_TABLE.standard100cc, stockQuantity: stock100 },
            ];

      for (const spec of variantSpecs) {
        const sku = makeSku(item.gender, item.code, spec.volumeMl, item.seriesType);
        const variant = await prisma.productVariant.upsert({
          where: { sku },
          update: {
            unitPrice: spec.unitPrice,
            stockQuantity: spec.stockQuantity,
            packagingType,
            minStockThreshold: 3,
            isActive: true,
          },
          create: {
            id: seedUuid('variant', sku),
            productId: product.id,
            sku,
            volumeMl: spec.volumeMl,
            packagingType,
            unitPrice: spec.unitPrice,
            stockQuantity: spec.stockQuantity,
            minStockThreshold: 3,
            isActive: true,
          },
        });

        variantPool.push({
          variantId: variant.id,
          productId: product.id,
          unitPrice: spec.unitPrice,
        });
      }
    }

    // 3. Sentetik (KVKK Anonim) Müşteriler, Siparişler ve Sipariş Kalemleri
    const customerRows: Array<{
      id: string;
      fullName: string;
      phone: string;
      contactChannel: ContactChannelValue;
      preferredFamilies: string[];
      preferredNotes: string[];
      loyaltyNote: string | null;
      kvkkConsentAt: Date;
      lastOrderAt: Date;
      totalOrdersCount: number;
      createdByUserId: string;
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    const orderRows: Array<{
      id: string;
      orderNumber: string;
      customerId: string;
      createdByUserId: string;
      channel: ContactChannelValue;
      status: OrderStatusValue;
      paymentMethod: PaymentMethodValue;
      subtotalAmount: number;
      discountAmount: number;
      totalAmount: number;
      orderNote: string | null;
      orderedAt: Date;
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    const orderItemRows: Array<{
      id: string;
      orderId: string;
      productId: string;
      productVariantId: string;
      quantity: number;
      unitPriceSnapshot: number;
      lineTotal: number;
      fulfillmentStatus: ItemFulfillmentValue;
      fulfilledAt: Date | null;
      isGift: boolean;
      giftRecipient: string | null;
      createdAt: Date;
    }> = [];

    let orderSeq = 1;

    for (let i = 1; i <= SYNTHETIC_CUSTOMER_COUNT; i += 1) {
      const customerId = seedUuid('customer', i);
      const firstName = SYNTHETIC_FIRST_NAMES[(i - 1) % SYNTHETIC_FIRST_NAMES.length];
      const lastName =
        SYNTHETIC_LAST_NAMES[
          Math.floor((i - 1) / SYNTHETIC_FIRST_NAMES.length) % SYNTHETIC_LAST_NAMES.length
        ];
      const fullName = `${firstName} ${lastName} #${String(i).padStart(4, '0')}`;

      // Rezerve test aralığı: gerçek hiçbir abone numarasıyla çakışmaz (i=432 sonu 5432 olacak şekilde)
      const phoneSuffix = i === 432 ? '0015432' : String(i).padStart(7, '0');
      const phone = `90500${phoneSuffix}`;

      const contactChannel = CHANNELS[i % CHANNELS.length];
      const fam1 = NORMALIZED_FAMILIES[i % NORMALIZED_FAMILIES.length];
      const fam2 = NORMALIZED_FAMILIES[(i + 3) % NORMALIZED_FAMILIES.length];
      const note1 = NORMALIZED_NOTES[i % NORMALIZED_NOTES.length];
      const note2 = NORMALIZED_NOTES[(i + 4) % NORMALIZED_NOTES.length];

      // Yaklaşık %15 müşteri "son 3 aydır gelmeyen (pasif)" senaryosunu besler
      const isPassiveCustomer = i % 7 === 0;
      const baseDaysAgo = isPassiveCustomer ? 105 + (i % 180) : 1 + (i % 80);

      let latestOrderDate: Date | null = null;
      let activeOrdersCount = 0;

      for (let j = 0; j < SYNTHETIC_ORDERS_PER_CUSTOMER; j += 1) {
        const orderId = seedUuid('order', `${i}:${j}`);
        const orderNumber = `DP-2026-${String(orderSeq).padStart(6, '0')}`;
        orderSeq += 1;

        const daysAgo = baseDaysAgo + j * 35;
        const orderedAt = new Date(REFERENCE_NOW_MS - daysAgo * DAY_MS);

        const isMissingOrder = j === 0 && i % 20 === 0; // %5 eksik ürün bekleyen sipariş
        const isCancelledOrder = !isMissingOrder && j === 2 && i % 25 === 0;
        const status: OrderStatusValue = isMissingOrder
          ? 'MISSING_ITEM'
          : isCancelledOrder
            ? 'CANCELLED'
            : 'COMPLETED';

        const itemCount = (i + j) % 2 === 0 ? 2 : 1;
        let subtotal = 0;

        for (let k = 0; k < itemCount; k += 1) {
          const v = variantPool[(i * 7 + j * 13 + k * 29) % variantPool.length];
          const quantity = k === 0 && (i + j) % 5 === 0 ? 2 : 1;
          const lineTotal = quantity * v.unitPrice;
          subtotal += lineTotal;

          const itemMissing = isMissingOrder && k === itemCount - 1;
          const isGift = k === 1 && (i + j) % 3 === 0;

          orderItemRows.push({
            id: seedUuid('order-item', `${i}:${j}:${k}`),
            orderId,
            productId: v.productId,
            productVariantId: v.variantId,
            quantity,
            unitPriceSnapshot: v.unitPrice,
            lineTotal,
            fulfillmentStatus: itemMissing ? 'MISSING' : 'DELIVERED',
            fulfilledAt: itemMissing ? null : orderedAt,
            isGift,
            giftRecipient: isGift ? GIFT_RECIPIENTS[(i + j) % GIFT_RECIPIENTS.length] : null,
            createdAt: orderedAt,
          });
        }

        const discountAmount = (i + j) % 6 === 0 ? 50 : 0;
        const totalAmount = subtotal - discountAmount;
        const staffActorId = (i + j) % 3 === 0 ? ownerUser.id : staffUser.id;

        orderRows.push({
          id: orderId,
          orderNumber,
          customerId,
          createdByUserId: staffActorId,
          channel: j === 0 ? contactChannel : CHANNELS[(i + j) % CHANNELS.length],
          status,
          paymentMethod: PAYMENTS[(i + j) % PAYMENTS.length],
          subtotalAmount: subtotal,
          discountAmount,
          totalAmount,
          orderNote: isMissingOrder ? 'Eksik ürün tedarik bekliyor' : null,
          orderedAt,
          createdAt: orderedAt,
          updatedAt: orderedAt,
        });

        if (status === 'COMPLETED' || status === 'MISSING_ITEM') {
          activeOrdersCount += 1;
          if (!latestOrderDate || orderedAt.getTime() > latestOrderDate.getTime()) {
            latestOrderDate = orderedAt;
          }
        }
      }

      const createdAt = new Date(REFERENCE_NOW_MS - (baseDaysAgo + 120) * DAY_MS);

      customerRows.push({
        id: customerId,
        fullName,
        phone,
        contactChannel,
        preferredFamilies: [fam1, fam2],
        preferredNotes: [note1, note2],
        loyaltyNote:
          i % 4 === 0 ? 'Sentetik test notu: Kalıcı ve odunsu/vanilya notaları tercih ediyor.' : null,
        kvkkConsentAt: createdAt,
        lastOrderAt: latestOrderDate ?? createdAt,
        totalOrdersCount: activeOrdersCount,
        createdByUserId: i % 2 === 0 ? staffUser.id : ownerUser.id,
        createdAt,
        updatedAt: latestOrderDate ?? createdAt,
      });
    }

    // Toplu idempotent yazım (skipDuplicates ile tekrar çalıştırmada 0 hata / 0 duplicate)
    const CHUNK_SIZE = 500;

    for (let idx = 0; idx < customerRows.length; idx += CHUNK_SIZE) {
      await prisma.customer.createMany({
        data: customerRows.slice(idx, idx + CHUNK_SIZE),
        skipDuplicates: true,
      });
    }

    for (let idx = 0; idx < orderRows.length; idx += CHUNK_SIZE) {
      await prisma.order.createMany({
        data: orderRows.slice(idx, idx + CHUNK_SIZE),
        skipDuplicates: true,
      });
    }

    for (let idx = 0; idx < orderItemRows.length; idx += CHUNK_SIZE) {
      await prisma.orderItem.createMany({
        data: orderItemRows.slice(idx, idx + CHUNK_SIZE),
        skipDuplicates: true,
      });
    }

    // 4. KVKK Uyumlu Seed Audit Kaydı (PII içermez)
    const existingSeedAudit = await prisma.auditLog.findFirst({
      where: {
        action: 'SYSTEM_SEED_COMPLETED',
        entityType: 'system',
        entityId: seedUuid('system', 'seed-v1'),
      },
      select: { id: true },
    });

    if (!existingSeedAudit) {
      await prisma.auditLog.create({
        data: {
          actorUserId: ownerUser.id,
          action: 'SYSTEM_SEED_COMPLETED',
          entityType: 'system',
          entityId: seedUuid('system', 'seed-v1'),
          metadata: {
            source: 'prisma/seed.ts',
            environment: nodeEnv,
            productsSeeded: catalog.length,
            syntheticCustomersSeeded: SYNTHETIC_CUSTOMER_COUNT,
          },
        },
      });
    }

    // PostgreSQL sorgu planlayıcısı için tablo istatistiklerini güncelle
    await prisma.$executeRaw`ANALYZE`;

    // Özet sayaçları doğrula (KVKK: kişisel veri loglanmaz)
    const [usersCount, productsCount, variantsCount, customersCount, ordersCount, itemsCount] =
      await Promise.all([
        prisma.user.count(),
        prisma.product.count(),
        prisma.productVariant.count(),
        prisma.customer.count(),
        prisma.order.count(),
        prisma.orderItem.count(),
      ]);

    console.log(
      [
        'Seed tamamlandı (idempotent):',
        `users=${usersCount}`,
        `products=${productsCount}`,
        `product_variants=${variantsCount}`,
        `customers=${customersCount}`,
        `orders=${ordersCount}`,
        `order_items=${itemsCount}`,
      ].join(' | '),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `HATA: Seed işlemi başarısız oldu (${error instanceof Error ? error.name : 'bilinmeyen'}).`,
  );
  process.exit(1);
});
