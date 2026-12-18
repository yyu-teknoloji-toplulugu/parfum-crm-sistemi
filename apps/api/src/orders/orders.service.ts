import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ContactChannel,
  ItemFulfillmentStatus,
  OrderStatus,
  PackagingType,
  PaymentMethod,
  ProductGender,
  ProductSeriesType,
} from '@parfum-crm/shared';
import { DP_PRODUCT_CODE_REGEX } from '@parfum-crm/shared';
import type { Prisma } from '@prisma/client';
import { AuditAction, AuditService } from '../audit/audit.service';
import { type PaginationQueryDto, buildPaginationMeta } from '../common/dto/pagination.dto';
import { maskPhone } from '../common/utils/phone.util';
import { escapeSqlLike, hasPrismaErrorCode } from '../common/utils/prisma-error.util';
import { normalizeTrSearch } from '../common/utils/tr-search.util';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateOrderDto, CreateOrderItemDto } from './dto/create-order.dto';
import type {
  CustomerTimelineResponseDto,
  OrderBaseDto,
  OrderItemResponseDto,
  OrderResponseDto,
  PaginatedOrdersResponseDto,
} from './dto/order-response.dto';
import type { SearchOrdersQueryDto } from './dto/search-orders-query.dto';

const ORDER_NOT_FOUND_MESSAGE = 'Sipariş kaydı bulunamadı.';
const CUSTOMER_NOT_FOUND_MESSAGE = 'Müşteri kaydı bulunamadı.';
const VARIANT_NOT_FOUND_MESSAGE = 'Sipariş kalemlerinden biri için ürün varyantı bulunamadı.';
const VARIANT_INACTIVE_MESSAGE = 'Sipariş kalemlerinden biri satışta olmayan (pasif) bir ürüne ait.';
const INSUFFICIENT_STOCK_MESSAGE =
  'Stok yetersiz. Eksik ürün olarak kaydetmek için allowMissing: true gönderin.';
const ORDER_NUMBER_MAX_ATTEMPTS = 5;
const ORDER_ITEM_CREATED_AT_STEP_MS = 1;
const MAX_AMOUNT_CENTS = 9_999_999_999; // NUMERIC(10,2) üst sınırı: 99.999.999,99 TL
const MAX_SEARCH_RANGE_DAYS = 366 * 5;
const TURKEY_UTC_OFFSET = '+03:00';
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

interface RawOrderItem {
  id: string;
  productId: string;
  productVariantId: string;
  quantity: number;
  unitPriceSnapshot: unknown;
  lineTotal: unknown;
  fulfillmentStatus: string;
  fulfilledAt: Date | null;
  isGift: boolean;
  giftRecipient: string | null;
  product: { code: string; gender: string; seriesType: string; fragranceFamily: string };
  productVariant: { volumeMl: number; packagingType: string };
}

interface RawOrder {
  id: string;
  orderNumber: string;
  orderedAt: Date;
  channel: string;
  status: string;
  paymentMethod: string;
  subtotalAmount: unknown;
  discountAmount: unknown;
  totalAmount: unknown;
  orderNote: string | null;
  createdBy: { fullName: string };
  items: RawOrderItem[];
}

interface RawOrderWithCustomer extends RawOrder {
  customer: { id: string; fullName: string; phone: string };
}

interface RawVariantForOrder {
  id: string;
  productId: string;
  unitPrice: unknown;
  isActive: boolean;
  product: { isActive: boolean };
}

interface PlannedItem {
  variantId: string;
  productId: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  isGift: boolean;
  giftRecipient: string | null;
  fulfillmentStatus: ItemFulfillmentStatus;
}

interface SearchTextFilters {
  phoneLast4: string | null;
  phoneLike: string | null;
  productCode: string | null;
  nameLike: string | null;
}

const ORDER_BASE_INCLUDE = {
  createdBy: { select: { fullName: true } },
  items: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      product: {
        select: { code: true, gender: true, seriesType: true, fragranceFamily: true },
      },
      productVariant: { select: { volumeMl: true, packagingType: true } },
    },
  },
} as const;

const ORDER_INCLUDE = {
  ...ORDER_BASE_INCLUDE,
  customer: { select: { id: true, fullName: true, phone: true } },
} as const;

const toCents = (value: unknown): number => Math.round(Number(value) * 100);
const fromCents = (cents: number): number => cents / 100;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  // ---------------------------------------------------------------------------
  // POST /orders — Atomik sipariş kaydı
  // ---------------------------------------------------------------------------
  async create(
    dto: CreateOrderDto,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<OrderResponseDto> {
    this.assertValidItems(dto.items);

    let created: RawOrderWithCustomer | undefined;
    for (let attempt = 1; attempt <= ORDER_NUMBER_MAX_ATTEMPTS; attempt += 1) {
      try {
        created = await this.createOrderTransaction(dto, actorUserId);
        break;
      } catch (error) {
        // Eşzamanlı iki kasa aynı sipariş numarasını üretirse UNIQUE ihlali olur; işlem
        // tamamen geri alınır (stok dahil) ve yeni numarayla tekrar denenir.
        if (!hasPrismaErrorCode(error, 'P2002')) {
          throw error;
        }
      }
    }

    if (!created) {
      throw new ConflictException('Sipariş numarası üretilemedi, lütfen tekrar deneyin.');
    }

    const missingItemsCount = created.items.filter(
      (item: RawOrderItem) => item.fulfillmentStatus === 'MISSING',
    ).length;

    // KVKK: metadata'ya müşteri adı/telefonu/not YAZILMAZ; yalnızca sipariş özeti.
    await this.auditService.record({
      action: AuditAction.ORDER_CREATE,
      entityType: 'order',
      actorUserId,
      entityId: created.id,
      metadata: {
        orderNumber: created.orderNumber,
        status: created.status,
        channel: created.channel,
        itemsCount: created.items.length,
        missingItemsCount,
        totalAmount: Number(created.totalAmount),
      },
      ipAddress,
    });

    return this.mapOrderWithCustomer(created);
  }

  // ---------------------------------------------------------------------------
  // GET /orders/:id
  // ---------------------------------------------------------------------------
  async findOne(id: string): Promise<OrderResponseDto> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) {
      throw new NotFoundException(ORDER_NOT_FOUND_MESSAGE);
    }
    return this.mapOrderWithCustomer(order as RawOrderWithCustomer);
  }

  // ---------------------------------------------------------------------------
  // PATCH /orders/:id/items/:itemId/deliver — Eksik ürün teslimi
  // ---------------------------------------------------------------------------
  async deliverMissingItem(
    orderId: string,
    itemId: string,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<OrderResponseDto> {
    const outcome = await this.prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        // IDOR koruması: kalem gerçekten bu siparişe ait olmalı.
        const item = await tx.orderItem.findFirst({
          where: { id: itemId, orderId },
          select: {
            id: true,
            quantity: true,
            productVariantId: true,
            order: { select: { status: true, orderNumber: true } },
          },
        });

        if (!item) {
          throw new NotFoundException('Sipariş kalemi bulunamadı.');
        }
        if (item.order.status === 'CANCELLED' || item.order.status === 'REFUNDED') {
          throw new ConflictException('İptal edilen veya iade edilen siparişte teslim yapılamaz.');
        }

        // Koşullu güncelleme: aynı kalem eşzamanlı iki kez teslim edilemez.
        const marked = await tx.orderItem.updateMany({
          where: { id: item.id, orderId, fulfillmentStatus: 'MISSING' },
          data: { fulfillmentStatus: 'DELIVERED', fulfilledAt: new Date() },
        });
        if (marked.count !== 1) {
          throw new ConflictException('Bu kalem zaten teslim edilmiş veya eksik ürün değil.');
        }

        // Teslimde stok atomik düşer; yetersizse tüm işlem geri alınır.
        const decremented = await tx.productVariant.updateMany({
          where: { id: item.productVariantId, stockQuantity: { gte: item.quantity } },
          data: { stockQuantity: { decrement: item.quantity } },
        });
        if (decremented.count !== 1) {
          throw new ConflictException('Teslim için stok yetersiz. Tedarik sonrası tekrar deneyin.');
        }

        const remainingMissing = await tx.orderItem.count({
          where: { orderId, fulfillmentStatus: 'MISSING' },
        });

        let orderCompleted = false;
        if (remainingMissing === 0 && item.order.status === 'MISSING_ITEM') {
          await tx.order.update({ where: { id: orderId }, data: { status: 'COMPLETED' } });
          orderCompleted = true;
        }

        return { orderNumber: item.order.orderNumber, orderCompleted, remainingMissing };
      },
      { maxWait: 5000, timeout: 15000 },
    );

    await this.auditService.record({
      action: AuditAction.ORDER_COMPLETE_MISSING,
      entityType: 'order',
      actorUserId,
      entityId: orderId,
      metadata: {
        orderNumber: outcome.orderNumber,
        orderItemId: itemId,
        orderCompleted: outcome.orderCompleted,
        remainingMissingItems: outcome.remainingMissing,
      },
      ipAddress,
    });

    return this.findOne(orderId);
  }

  // ---------------------------------------------------------------------------
  // GET /customers/:id/timeline
  // ---------------------------------------------------------------------------
  async getCustomerTimeline(
    customerId: string,
    query: PaginationQueryDto,
  ): Promise<CustomerTimelineResponseDto> {
    const { page, limit } = query;

    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, deletedAt: null },
      select: { id: true, fullName: true, phone: true, lastOrderAt: true, totalOrdersCount: true },
    });
    if (!customer) {
      throw new NotFoundException(CUSTOMER_NOT_FOUND_MESSAGE);
    }

    const [total, rows] = await Promise.all([
      this.prisma.order.count({ where: { customerId: customer.id } }),
      this.prisma.order.findMany({
        where: { customerId: customer.id },
        include: ORDER_BASE_INCLUDE,
        orderBy: [{ orderedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      customer: {
        id: customer.id,
        fullName: customer.fullName,
        maskedPhone: maskPhone(customer.phone),
        lastOrderAt: customer.lastOrderAt,
        totalOrdersCount: customer.totalOrdersCount,
      },
      data: (rows as RawOrder[]).map((row: RawOrder) => this.mapOrderBase(row)),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  // ---------------------------------------------------------------------------
  // GET /orders/search — Çoklu filtreli arama motoru
  // ---------------------------------------------------------------------------
  async search(query: SearchOrdersQueryDto): Promise<PaginatedOrdersResponseDto> {
    const { page, limit } = query;
    const { fromDate, toExclusive } = this.resolveDateRange(query.fromDate, query.toDate);
    const text = this.resolveSearchText(query.q);

    const productCode = text.productCode;
    const family = query.scentFamily ?? null;
    const note = query.note ?? null;
    const ml = query.ml ?? null;
    const minOrders = query.minOrders ?? null;
    const hasItemFilter = productCode !== null || family !== null || note !== null || ml !== null;
    const offset = (page - 1) * limit;

    // Tamamen parametreli (bind) sorgu: kullanıcı girdisi hiçbir zaman SQL metnine eklenmez.
    // Kullanılan indeksler: idx_customers_phone_last4, idx_customers_phone_trgm,
    // idx_customers_full_name_trgm, products_code_gender_key, idx_products_all_notes_gin,
    // idx_products_fragrance_family_norm, idx_orders_customer_ordered_at_desc,
    // idx_order_items_product_order.
    const rows = await this.prisma.$queryRaw<Array<{ total: number; id: string | null }>>`
      WITH matched AS (
        SELECT o.id, o.ordered_at
        FROM orders o
        JOIN customers c ON c.id = o.customer_id AND c.deleted_at IS NULL
        WHERE (${text.phoneLast4}::text IS NULL OR right(c.phone, 4) = ${text.phoneLast4}::text)
          AND (${text.phoneLike}::text IS NULL OR c.phone LIKE ${text.phoneLike}::text)
          AND (${text.nameLike}::text IS NULL
               OR public.normalize_tr_search(c.full_name) LIKE ${text.nameLike}::text)
          AND (${fromDate}::timestamptz IS NULL OR o.ordered_at >= ${fromDate}::timestamptz)
          AND (${toExclusive}::timestamptz IS NULL OR o.ordered_at < ${toExclusive}::timestamptz)
          AND (${minOrders}::int IS NULL OR c.total_orders_count >= ${minOrders}::int)
          AND (
            ${hasItemFilter}::boolean = false
            OR EXISTS (
              SELECT 1
              FROM order_items oi
              JOIN products p ON p.id = oi.product_id
              JOIN product_variants pv ON pv.id = oi.product_variant_id
              WHERE oi.order_id = o.id
                AND (${productCode}::text IS NULL OR p.code = ${productCode}::text)
                AND (${family}::text IS NULL
                     OR public.normalize_tr_search(p.fragrance_family) = ${family}::text)
                AND (${note}::text IS NULL
                     OR p.all_notes_normalized @> ARRAY[${note}::text])
                AND (${ml}::int IS NULL OR pv.volume_ml = ${ml}::int)
            )
          )
      ),
      page AS (
        SELECT id, ordered_at
        FROM matched
        ORDER BY ordered_at DESC, id DESC
        LIMIT ${limit}::int OFFSET ${offset}::int
      )
      SELECT (SELECT COUNT(*) FROM matched)::int AS total, p.id AS id
      FROM (SELECT 1) AS base
      LEFT JOIN page p ON true
      ORDER BY p.ordered_at DESC NULLS LAST, p.id DESC NULLS LAST
    `;

    const total = rows.length > 0 ? Number(rows[0]!.total) : 0;
    const ids = (rows as Array<{ id: string | null }>)
      .map((row: { id: string | null }) => row.id)
      .filter((id: string | null): id is string => id !== null);

    if (ids.length === 0) {
      return { data: [], meta: buildPaginationMeta(page, limit, total) };
    }

    const orders = (await this.prisma.order.findMany({
      where: { id: { in: ids } },
      include: ORDER_INCLUDE,
    })) as RawOrderWithCustomer[];

    const byId = new Map<string, RawOrderWithCustomer>();
    for (const order of orders) {
      byId.set(order.id, order);
    }

    const data: OrderResponseDto[] = [];
    for (const id of ids) {
      const order = byId.get(id);
      if (order) {
        data.push(this.mapOrderWithCustomer(order));
      }
    }

    return { data, meta: buildPaginationMeta(page, limit, total) };
  }

  // ---------------------------------------------------------------------------
  // Özel yardımcılar
  // ---------------------------------------------------------------------------
  private assertValidItems(items: CreateOrderItemDto[]): void {
    const seen = new Set<string>();
    for (const item of items) {
      if (seen.has(item.productVariantId)) {
        throw new BadRequestException(
          'Aynı ürün varyantı birden fazla kalemde gönderilemez; adedi artırın.',
        );
      }
      seen.add(item.productVariantId);

      if (!item.isGift && item.giftRecipient !== undefined && item.giftRecipient !== null) {
        throw new BadRequestException(
          'Hediye alıcı notu yalnızca hediye (isGift: true) kalemlerinde gönderilebilir.',
        );
      }
    }
  }

  private async createOrderTransaction(
    dto: CreateOrderDto,
    actorUserId: string,
  ): Promise<RawOrderWithCustomer> {
    return this.prisma.$transaction(
      async (tx: Prisma.TransactionClient): Promise<RawOrderWithCustomer> => {
        const customer = await tx.customer.findFirst({
          where: { id: dto.customerId, deletedAt: null },
          select: { id: true },
        });
        if (!customer) {
          throw new NotFoundException(CUSTOMER_NOT_FOUND_MESSAGE);
        }

        // 1) Varyantları SUNUCUDAN oku: varlık, aktiflik ve güncel fiyat.
        const variantIds = dto.items.map((item: CreateOrderItemDto) => item.productVariantId);
        const variantRows = (await tx.productVariant.findMany({
          where: { id: { in: variantIds } },
          select: {
            id: true,
            productId: true,
            unitPrice: true,
            isActive: true,
            product: { select: { isActive: true } },
          },
        })) as RawVariantForOrder[];

        const variantById = new Map<string, RawVariantForOrder>();
        for (const variant of variantRows) {
          variantById.set(variant.id, variant);
        }
        if (variantById.size !== variantIds.length) {
          throw new NotFoundException(VARIANT_NOT_FOUND_MESSAGE);
        }
        for (const variant of variantRows) {
          if (!variant.isActive || !variant.product.isActive) {
            throw new ConflictException(VARIANT_INACTIVE_MESSAGE);
          }
        }

        // 2) Stok düşümü: kilit sırası tutarlı olsun diye varyant kimliğine göre sıralı işlenir
        //    (eşzamanlı siparişlerde deadlock riskini azaltır). Koşullu updateMany stok
        //    tutarlılığını garanti eder: stok yetersizse hiçbir satır etkilenmez.
        const planned: PlannedItem[] = new Array<PlannedItem>(dto.items.length);
        const order = dto.items
          .map((item: CreateOrderItemDto, index: number) => ({ item, index }))
          .sort((a: { item: CreateOrderItemDto }, b: { item: CreateOrderItemDto }) =>
            a.item.productVariantId.localeCompare(b.item.productVariantId),
          );

        for (const { item, index } of order) {
          const variant = variantById.get(item.productVariantId)!;
          const unitPriceCents = toCents(variant.unitPrice);

          const decremented = await tx.productVariant.updateMany({
            where: {
              id: variant.id,
              isActive: true,
              stockQuantity: { gte: item.quantity },
            },
            data: { stockQuantity: { decrement: item.quantity } },
          });

          let fulfillmentStatus: ItemFulfillmentStatus = 'DELIVERED';
          if (decremented.count !== 1) {
            if (dto.allowMissing !== true) {
              throw new ConflictException(INSUFFICIENT_STOCK_MESSAGE);
            }
            fulfillmentStatus = 'MISSING';
          }

          planned[index] = {
            variantId: variant.id,
            productId: variant.productId,
            quantity: item.quantity,
            unitPriceCents,
            lineTotalCents: unitPriceCents * item.quantity,
            isGift: item.isGift === true,
            giftRecipient: item.isGift === true ? (item.giftRecipient ?? null) : null,
            fulfillmentStatus,
          };
        }

        // 3) Tutarlar (kuruş cinsinden tam sayı hesabı; DB CHECK kısıtlarıyla uyumlu).
        const subtotalCents = planned.reduce(
          (sum: number, item: PlannedItem) => sum + item.lineTotalCents,
          0,
        );
        const discountCents = toCents(dto.discountAmount ?? 0);
        if (subtotalCents > MAX_AMOUNT_CENTS) {
          throw new BadRequestException('Sipariş tutarı izin verilen üst sınırı aşıyor.');
        }
        if (discountCents > subtotalCents) {
          throw new BadRequestException('İndirim tutarı ara toplamı aşamaz.');
        }

        const hasMissing = planned.some(
          (item: PlannedItem) => item.fulfillmentStatus === 'MISSING',
        );
        const status: OrderStatus = hasMissing ? 'MISSING_ITEM' : 'COMPLETED';
        const orderedAt = new Date();

        // 4) Sipariş numarası: MAX + 1 (çakışmada P2002 -> dış döngü yeniden dener).
        const orderNumber = await this.nextOrderNumber(tx, orderedAt);

        const createdOrder = await tx.order.create({
          data: {
            orderNumber,
            customerId: customer.id,
            createdByUserId: actorUserId,
            channel: dto.channel ?? 'IN_STORE',
            status,
            paymentMethod: dto.paymentMethod ?? 'CASH',
            subtotalAmount: fromCents(subtotalCents),
            discountAmount: fromCents(discountCents),
            totalAmount: fromCents(subtotalCents - discountCents),
            orderNote: dto.orderNote ?? null,
            orderedAt,
          },
          select: { id: true },
        });

        // createdAt değerleri istek sırasını korusun diye 1 ms arayla yazılır.
        await tx.orderItem.createMany({
          data: planned.map((item: PlannedItem, index: number) => ({
            orderId: createdOrder.id,
            productId: item.productId,
            productVariantId: item.variantId,
            quantity: item.quantity,
            unitPriceSnapshot: fromCents(item.unitPriceCents),
            lineTotal: fromCents(item.lineTotalCents),
            fulfillmentStatus: item.fulfillmentStatus,
            fulfilledAt: item.fulfillmentStatus === 'DELIVERED' ? orderedAt : null,
            isGift: item.isGift,
            giftRecipient: item.giftRecipient,
            createdAt: new Date(orderedAt.getTime() + index * ORDER_ITEM_CREATED_AT_STEP_MS),
          })),
        });

        // 5) Müşteri özet sayaçları aynı transaction içinde güncellenir.
        await tx.customer.update({
          where: { id: customer.id },
          data: { totalOrdersCount: { increment: 1 }, lastOrderAt: orderedAt },
        });

        return (await tx.order.findUniqueOrThrow({
          where: { id: createdOrder.id },
          include: ORDER_INCLUDE,
        })) as RawOrderWithCustomer;
      },
      { maxWait: 5000, timeout: 15000 },
    );
  }

  private async nextOrderNumber(tx: Prisma.TransactionClient, at: Date): Promise<string> {
    const year = at.getFullYear();
    const prefix = `DP-${year}-`;
    const latest = await tx.order.findFirst({
      where: { orderNumber: { startsWith: prefix } },
      orderBy: { orderNumber: 'desc' },
      select: { orderNumber: true },
    });

    const lastSequence = latest ? Number.parseInt(latest.orderNumber.slice(prefix.length), 10) : 0;
    const nextSequence = (Number.isFinite(lastSequence) ? lastSequence : 0) + 1;
    return `${prefix}${String(nextSequence).padStart(6, '0')}`;
  }

  /** `q` metnini tek bir arama türüne eşler: son 4 hane, kısmi telefon, D&P kodu veya isim. */
  private resolveSearchText(rawQuery: string | undefined): SearchTextFilters {
    const empty: SearchTextFilters = {
      phoneLast4: null,
      phoneLike: null,
      productCode: null,
      nameLike: null,
    };
    const trimmed = rawQuery?.trim() ?? '';
    if (trimmed.length === 0) {
      return empty;
    }

    const digitsOnly = trimmed.replace(/[\s\-().+]/g, '');
    if (/^\d+$/.test(digitsOnly) && digitsOnly.length >= 4) {
      if (digitsOnly.length === 4) {
        return { ...empty, phoneLast4: digitsOnly };
      }
      let fragment = digitsOnly;
      if (digitsOnly.startsWith('0090') && digitsOnly.length > 5) {
        fragment = digitsOnly.slice(4);
      } else if (digitsOnly.startsWith('905') && digitsOnly.length >= 6) {
        fragment = digitsOnly.slice(2);
      } else if (digitsOnly.startsWith('05') && digitsOnly.length >= 5) {
        fragment = digitsOnly.slice(1);
      }
      return { ...empty, phoneLike: `%${escapeSqlLike(fragment)}%` };
    }

    const asCode = trimmed.toUpperCase();
    if (DP_PRODUCT_CODE_REGEX.test(asCode)) {
      return { ...empty, productCode: asCode };
    }

    const normalized = normalizeTrSearch(trimmed);
    return normalized.length === 0
      ? empty
      : { ...empty, nameLike: `%${escapeSqlLike(normalized)}%` };
  }

  private resolveDateRange(
    fromRaw: string | undefined,
    toRaw: string | undefined,
  ): { fromDate: Date | null; toExclusive: Date | null } {
    const fromDate = fromRaw ? this.parseSearchDate(fromRaw, 'fromDate') : null;
    let toExclusive: Date | null = null;

    if (toRaw) {
      const parsed = this.parseSearchDate(toRaw, 'toDate');
      // Yalnızca tarih verilmişse o günün tamamını, tam zaman verilmişse o anı kapsar.
      toExclusive = new Date(parsed.getTime() + (DATE_ONLY_REGEX.test(toRaw) ? DAY_MS : 1));
    }

    if (fromDate && toExclusive) {
      if (fromDate.getTime() >= toExclusive.getTime()) {
        throw new BadRequestException('fromDate, toDate değerinden sonra olamaz.');
      }
      if (toExclusive.getTime() - fromDate.getTime() > MAX_SEARCH_RANGE_DAYS * DAY_MS) {
        throw new BadRequestException('Tarih aralığı en fazla 5 yıl olabilir.');
      }
    }

    return { fromDate, toExclusive };
  }

  private parseSearchDate(raw: string, fieldName: string): Date {
    // Yalnızca tarih (YYYY-MM-DD) Türkiye saatine (UTC+3) göre yorumlanır.
    const parsed = DATE_ONLY_REGEX.test(raw)
      ? new Date(`${raw}T00:00:00${TURKEY_UTC_OFFSET}`)
      : new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException(`${fieldName} geçerli bir tarih olmalıdır.`);
    }
    return parsed;
  }

  private mapOrderBase(order: RawOrder): OrderBaseDto {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      orderedAt: order.orderedAt,
      channel: order.channel as ContactChannel,
      status: order.status as OrderStatus,
      paymentMethod: order.paymentMethod as PaymentMethod,
      subtotalAmount: Number(order.subtotalAmount),
      discountAmount: Number(order.discountAmount),
      totalAmount: Number(order.totalAmount),
      orderNote: order.orderNote,
      staffName: order.createdBy.fullName,
      items: order.items.map((item: RawOrderItem) => this.mapOrderItem(item)),
    };
  }

  private mapOrderWithCustomer(order: RawOrderWithCustomer): OrderResponseDto {
    return {
      ...this.mapOrderBase(order),
      customer: {
        id: order.customer.id,
        fullName: order.customer.fullName,
        maskedPhone: maskPhone(order.customer.phone),
      },
    };
  }

  private mapOrderItem(item: RawOrderItem): OrderItemResponseDto {
    return {
      id: item.id,
      productId: item.productId,
      productVariantId: item.productVariantId,
      productCode: item.product.code,
      gender: item.product.gender as ProductGender,
      seriesType: item.product.seriesType as ProductSeriesType,
      fragranceFamily: item.product.fragranceFamily,
      volumeMl: item.productVariant.volumeMl,
      packagingType: item.productVariant.packagingType as PackagingType,
      quantity: item.quantity,
      unitPriceSnapshot: Number(item.unitPriceSnapshot),
      lineTotal: Number(item.lineTotal),
      fulfillmentStatus: item.fulfillmentStatus as ItemFulfillmentStatus,
      fulfilledAt: item.fulfilledAt,
      isGift: item.isGift,
      giftRecipient: item.giftRecipient,
    };
  }
}
