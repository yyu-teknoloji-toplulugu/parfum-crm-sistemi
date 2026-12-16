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
import { AuditAction, AuditService } from '../audit/audit.service';
import { buildPaginationMeta } from '../common/dto/pagination.dto';
import {
  buildEquivalentPhoneForms,
  maskPhone,
  toCanonicalDisplayPhone,
} from '../common/utils/phone.util';
import { escapeSqlLike, hasPrismaErrorCode } from '../common/utils/prisma-error.util';
import { normalizeTrSearch } from '../common/utils/tr-search.util';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateCustomerDto } from './dto/create-customer.dto';
import type {
  AnonymizeCustomerResponseDto,
  CustomerDetailResponseDto,
  CustomerLastOrderSummaryDto,
  CustomerListItemDto,
  CustomerRecentOrderDto,
  PaginatedCustomersResponseDto,
  RevealCustomerPhoneResponseDto,
} from './dto/customer-response.dto';
import type { ListCustomersQueryDto } from './dto/list-customers-query.dto';
import type { PhoneRevealReason } from './dto/reveal-phone.dto';
import type { UpdateCustomerDto } from './dto/update-customer.dto';

const DUPLICATE_PHONE_MESSAGE = 'Bu telefon numarasıyla kayıtlı aktif bir müşteri zaten mevcut.';
const CUSTOMER_NOT_FOUND_MESSAGE = 'Müşteri kaydı bulunamadı.';
const AUTO_MASK_SECONDS = 10;
const RECENT_ORDERS_LIMIT = 5;

interface RawOrderSummaryItem {
  quantity: number;
  product: { code: string };
  productVariant: { volumeMl: number };
}

interface RawOrderSummary {
  id: string;
  orderNumber: string;
  orderedAt: Date;
  status: string;
  channel: string;
  totalAmount: unknown;
  items: RawOrderSummaryItem[];
}

interface RawDetailOrderItem {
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
  product: {
    code: string;
    gender: string;
    seriesType: string;
    fragranceFamily: string;
  };
  productVariant: {
    volumeMl: number;
    packagingType: string;
  };
}

interface RawDetailOrder {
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
  items: RawDetailOrderItem[];
}

interface RawCustomerWithPreview {
  id: string;
  fullName: string;
  phone: string;
  contactChannel: string;
  preferredFamilies: string[];
  preferredNotes: string[];
  loyaltyNote: string | null;
  kvkkConsentAt: Date | null;
  lastOrderAt: Date | null;
  totalOrdersCount: number;
  createdAt: Date;
  updatedAt: Date;
  orders: RawOrderSummary[];
  _count: { orders: number };
}

const CUSTOMER_LIST_SELECT = {
  id: true,
  fullName: true,
  phone: true,
  contactChannel: true,
  preferredFamilies: true,
  preferredNotes: true,
  loyaltyNote: true,
  kvkkConsentAt: true,
  lastOrderAt: true,
  totalOrdersCount: true,
  createdAt: true,
  updatedAt: true,
  orders: {
    take: 1,
    orderBy: { orderedAt: 'desc' as const },
    select: {
      id: true,
      orderNumber: true,
      orderedAt: true,
      status: true,
      channel: true,
      totalAmount: true,
      items: {
        take: 3,
        orderBy: { createdAt: 'asc' as const },
        select: {
          quantity: true,
          product: { select: { code: true } },
          productVariant: { select: { volumeMl: true } },
        },
      },
    },
  },
  _count: {
    select: {
      orders: { where: { status: 'MISSING_ITEM' as const } },
    },
  },
} as const;

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async create(
    dto: CreateCustomerDto,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<CustomerListItemDto> {
    await this.ensureActivePhoneIsUnique(dto.phone);

    try {
      const created = await this.prisma.customer.create({
        data: {
          fullName: dto.fullName,
          phone: dto.phone,
          contactChannel: dto.contactChannel ?? 'IN_STORE',
          preferredFamilies: dto.preferredFamilies ?? [],
          preferredNotes: dto.preferredNotes ?? [],
          loyaltyNote: dto.loyaltyNote ?? null,
          kvkkConsentAt: dto.kvkkConsent ? new Date() : null,
          createdByUserId: actorUserId,
        },
        select: CUSTOMER_LIST_SELECT,
      });

      await this.auditService.record({
        action: AuditAction.CUSTOMER_CREATE,
        entityType: 'customer',
        actorUserId,
        entityId: created.id,
        metadata: {
          contactChannel: created.contactChannel,
          kvkkConsent: created.kvkkConsentAt !== null,
        },
        ipAddress,
      });

      return this.mapCustomerToListItem(created);
    } catch (error) {
      if (hasPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(DUPLICATE_PHONE_MESSAGE);
      }
      throw error;
    }
  }

  async findAll(query: ListCustomersQueryDto): Promise<PaginatedCustomersResponseDto> {
    const { page, limit } = query;
    const andFilters: Record<string, unknown>[] = [{ deletedAt: null }];

    if (query.q && query.q.length > 0) {
      const searchFilter = await this.buildSearchFilter(query.q);
      if (searchFilter === null) {
        return {
          data: [],
          meta: buildPaginationMeta(page, limit, 0),
        };
      }
      andFilters.push(searchFilter);
    }

    if (query.contactChannel) {
      andFilters.push({ contactChannel: query.contactChannel });
    }

    if (query.preferredFamily) {
      andFilters.push({ preferredFamilies: { has: query.preferredFamily } });
    }

    if (query.preferredNote) {
      andFilters.push({ preferredNotes: { has: query.preferredNote } });
    }

    if (query.productCode) {
      andFilters.push({
        orders: {
          some: {
            status: { in: ['COMPLETED', 'MISSING_ITEM'] },
            items: {
              some: {
                product: { code: query.productCode },
              },
            },
          },
        },
      });
    }

    if (query.passiveDays !== undefined) {
      const cutoffDate = new Date(Date.now() - query.passiveDays * 24 * 60 * 60 * 1000);
      andFilters.push({
        totalOrdersCount: { gte: 1 },
        lastOrderAt: { not: null, lt: cutoffDate },
      });
    }

    if (query.hasMissingItems === true) {
      andFilters.push({
        orders: { some: { status: 'MISSING_ITEM' } },
      });
    } else if (query.hasMissingItems === false) {
      andFilters.push({
        orders: { none: { status: 'MISSING_ITEM' } },
      });
    }

    const where = andFilters.length === 1 ? andFilters[0]! : { AND: andFilters };

    const [total, rows] = await Promise.all([
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where,
        select: CUSTOMER_LIST_SELECT,
        orderBy: [
          { lastOrderAt: { sort: 'desc', nulls: 'last' } },
          { totalOrdersCount: 'desc' },
          { createdAt: 'desc' },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: (rows as RawCustomerWithPreview[]).map((row: RawCustomerWithPreview) =>
        this.mapCustomerToListItem(row),
      ),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async findOne(id: string): Promise<CustomerDetailResponseDto> {
    const customer = await this.prisma.customer.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...CUSTOMER_LIST_SELECT,
        orders: {
          take: RECENT_ORDERS_LIMIT,
          orderBy: { orderedAt: 'desc' },
          select: {
            id: true,
            orderNumber: true,
            orderedAt: true,
            channel: true,
            status: true,
            paymentMethod: true,
            subtotalAmount: true,
            discountAmount: true,
            totalAmount: true,
            orderNote: true,
            createdBy: { select: { fullName: true } },
            items: {
              orderBy: { createdAt: 'asc' },
              select: {
                id: true,
                productId: true,
                productVariantId: true,
                quantity: true,
                unitPriceSnapshot: true,
                lineTotal: true,
                fulfillmentStatus: true,
                fulfilledAt: true,
                isGift: true,
                giftRecipient: true,
                product: {
                  select: {
                    code: true,
                    gender: true,
                    seriesType: true,
                    fragranceFamily: true,
                  },
                },
                productVariant: {
                  select: {
                    volumeMl: true,
                    packagingType: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(CUSTOMER_NOT_FOUND_MESSAGE);
    }

    const recentOrders: CustomerRecentOrderDto[] = (
      customer.orders as RawDetailOrder[]
    ).map((order: RawDetailOrder) => ({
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
      items: order.items.map((item: RawDetailOrderItem) => ({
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
      })),
    }));

    const familyCounts = new Map<string, number>();
    for (const order of recentOrders) {
      if (order.status !== 'COMPLETED' && order.status !== 'MISSING_ITEM') {
        continue;
      }
      for (const item of order.items) {
        if (item.isGift) {
          continue;
        }
        familyCounts.set(
          item.fragranceFamily,
          (familyCounts.get(item.fragranceFamily) ?? 0) + item.quantity,
        );
      }
    }

    const purchasedTopFamilies = Array.from(familyCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([family]) => family);

    const latestOrder = (customer.orders as RawDetailOrder[])[0];
    const lastOrderSummary: CustomerLastOrderSummaryDto | null = latestOrder
      ? {
          orderId: latestOrder.id,
          orderNumber: latestOrder.orderNumber,
          orderedAt: latestOrder.orderedAt,
          status: latestOrder.status as OrderStatus,
          channel: latestOrder.channel as ContactChannel,
          totalAmount: Number(latestOrder.totalAmount),
          itemsPreview: latestOrder.items
            .slice(0, 3)
            .map(
              (item: RawDetailOrderItem) =>
                `${item.product.code} · ${item.productVariant.volumeMl}cc`,
            ),
        }
      : null;

    const missingOrdersCount = customer._count.orders;

    return {
      id: customer.id,
      fullName: customer.fullName,
      maskedPhone: maskPhone(customer.phone),
      contactChannel: customer.contactChannel as ContactChannel,
      preferredFamilies: customer.preferredFamilies,
      preferredNotes: customer.preferredNotes,
      loyaltyNote: customer.loyaltyNote,
      kvkkConsentAt: customer.kvkkConsentAt,
      lastOrderAt: customer.lastOrderAt,
      totalOrdersCount: customer.totalOrdersCount,
      hasMissingItems: missingOrdersCount > 0,
      lastOrderSummary,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
      missingOrdersCount,
      purchasedTopFamilies,
      recentOrders,
    };
  }

  async update(
    id: string,
    dto: UpdateCustomerDto,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<CustomerListItemDto> {
    const existing = await this.prisma.customer.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, phone: true, kvkkConsentAt: true },
    });

    if (!existing) {
      throw new NotFoundException(CUSTOMER_NOT_FOUND_MESSAGE);
    }

    const updateData: Record<string, unknown> = {};
    const updatedFieldNames: string[] = [];

    if (dto.fullName !== undefined) {
      updateData.fullName = dto.fullName;
      updatedFieldNames.push('fullName');
    }

    if (dto.phone !== undefined) {
      const equivalentForms = buildEquivalentPhoneForms(dto.phone);
      if (!equivalentForms.includes(existing.phone) || existing.phone !== dto.phone) {
        await this.ensureActivePhoneIsUnique(dto.phone, existing.id);
      }
      updateData.phone = dto.phone;
      updatedFieldNames.push('phone');
    }

    if (dto.contactChannel !== undefined) {
      updateData.contactChannel = dto.contactChannel;
      updatedFieldNames.push('contactChannel');
    }

    if (dto.preferredFamilies !== undefined) {
      updateData.preferredFamilies = dto.preferredFamilies;
      updatedFieldNames.push('preferredFamilies');
    }

    if (dto.preferredNotes !== undefined) {
      updateData.preferredNotes = dto.preferredNotes;
      updatedFieldNames.push('preferredNotes');
    }

    if (dto.loyaltyNote !== undefined) {
      updateData.loyaltyNote = dto.loyaltyNote;
      updatedFieldNames.push('loyaltyNote');
    }

    if (dto.kvkkConsent !== undefined) {
      updateData.kvkkConsentAt = dto.kvkkConsent ? (existing.kvkkConsentAt ?? new Date()) : null;
      updatedFieldNames.push('kvkkConsentAt');
    }

    if (updatedFieldNames.length === 0) {
      throw new BadRequestException('Güncellenecek en az bir alan gönderilmelidir.');
    }

    try {
      const updated = await this.prisma.customer.update({
        where: { id: existing.id },
        data: updateData,
        select: CUSTOMER_LIST_SELECT,
      });

      // KVKK: metadata içine telefon/isim/not değeri YAZILMAZ; yalnızca değişen alan adları tutulur.
      await this.auditService.record({
        action: AuditAction.CUSTOMER_UPDATE,
        entityType: 'customer',
        actorUserId,
        entityId: updated.id,
        metadata: { fields: updatedFieldNames.join(',') },
        ipAddress,
      });

      return this.mapCustomerToListItem(updated);
    } catch (error) {
      if (hasPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(DUPLICATE_PHONE_MESSAGE);
      }
      throw error;
    }
  }

  /**
   * Kontrollü açık telefon erişimi (Wireframe Ekran 2 `[Göster]` aksiyonu).
   * Her çağrıda zorunlu `CUSTOMER_UNMASK_PHONE` denetim kaydı oluşturur.
   */
  async revealPhone(
    id: string,
    reason: PhoneRevealReason,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<RevealCustomerPhoneResponseDto> {
    const customer = await this.prisma.customer.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, phone: true },
    });

    if (!customer) {
      throw new NotFoundException(CUSTOMER_NOT_FOUND_MESSAGE);
    }

    await this.auditService.record({
      action: AuditAction.CUSTOMER_UNMASK_PHONE,
      entityType: 'customer',
      actorUserId,
      entityId: customer.id,
      metadata: { reason },
      ipAddress,
    });

    const canonicalPhone = toCanonicalDisplayPhone(customer.phone);

    return {
      customerId: customer.id,
      phone: canonicalPhone,
      maskedPhone: maskPhone(canonicalPhone),
      autoMaskAfterSeconds: AUTO_MASK_SECONDS,
    };
  }

  /**
   * KVKK Madde 7 uyumlu geri döndürülemez müşteri anonimleştirme (yalnızca OWNER).
   * Geçmiş muhasebe/satış toplamlarını bozmadan kişisel verileri tek transaction içinde siler.
   */
  async anonymize(
    id: string,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<AnonymizeCustomerResponseDto> {
    const existing = await this.prisma.customer.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException(CUSTOMER_NOT_FOUND_MESSAGE);
    }

    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.customer.update({
        where: { id: existing.id },
        data: {
          fullName: 'Anonim Müşteri',
          phone: `ANON-${existing.id.slice(0, 13)}`,
          preferredFamilies: [],
          preferredNotes: [],
          loyaltyNote: null,
          kvkkConsentAt: null,
          deletedAt: now,
        },
      }),
      this.prisma.order.updateMany({
        where: { customerId: existing.id, orderNote: { not: null } },
        data: { orderNote: null },
      }),
      this.prisma.orderItem.updateMany({
        where: {
          order: { customerId: existing.id },
          giftRecipient: { not: null },
        },
        data: { giftRecipient: null },
      }),
    ]);

    await this.auditService.record({
      action: AuditAction.CUSTOMER_ANONYMIZE,
      entityType: 'customer',
      actorUserId,
      entityId: existing.id,
      metadata: { reason: 'KVKK_ARTICLE_7' },
      ipAddress,
    });

    return {
      customerId: existing.id,
      anonymized: true,
      anonymizedAt: now,
    };
  }

  private async ensureActivePhoneIsUnique(
    normalized05Phone: string,
    excludeCustomerId?: string,
  ): Promise<void> {
    const equivalentForms = buildEquivalentPhoneForms(normalized05Phone);
    const conflict = await this.prisma.customer.findFirst({
      where: {
        deletedAt: null,
        phone: { in: equivalentForms },
        ...(excludeCustomerId ? { id: { not: excludeCustomerId } } : {}),
      },
      select: { id: true },
    });

    if (conflict) {
      throw new ConflictException(DUPLICATE_PHONE_MESSAGE);
    }
  }

  /**
   * Kasa hızlı arama indeks eşlemesi:
   *  - 4 haneli rakam ("5432") -> `idx_customers_phone_last4`
   *  - Telefon/rakam girişi    -> `idx_customers_phone_trgm` (05... ve 905... uyumlu)
   *  - Türkçe isim ("oguz")    -> `idx_customers_full_name_trgm` (`normalize_tr_search`)
   * Eşleşme yoksa `null` döner.
   */
  private async buildSearchFilter(rawQuery: string): Promise<Record<string, unknown> | null> {
    const trimmed = rawQuery.trim();
    const digitsOnly = trimmed.replace(/[\s\-().+]/g, '');

    if (/^\d{4}$/.test(trimmed)) {
      const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM customers
        WHERE deleted_at IS NULL
          AND (right(phone, 4) = ${trimmed} OR phone LIKE ${`%${trimmed}%`})
      `;
      if (rows.length === 0) {
        return null;
      }
      return { id: { in: (rows as Array<{ id: string }>).map((row: { id: string }) => row.id) } };
    }

    if (/^\d+$/.test(digitsOnly) && digitsOnly.length > 0) {
      let phoneFragment = digitsOnly;
      if (digitsOnly.startsWith('0090') && digitsOnly.length > 5) {
        phoneFragment = digitsOnly.slice(4);
      } else if (digitsOnly.startsWith('905') && digitsOnly.length >= 6) {
        phoneFragment = digitsOnly.slice(2);
      } else if (digitsOnly.startsWith('05') && digitsOnly.length >= 5) {
        phoneFragment = digitsOnly.slice(1);
      }
      return { phone: { contains: phoneFragment } };
    }

    const normalizedText = normalizeTrSearch(trimmed);
    if (normalizedText.length === 0) {
      return {};
    }

    const safeLike = `%${escapeSqlLike(normalizedText)}%`;
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM customers
      WHERE deleted_at IS NULL
        AND (
          public.normalize_tr_search(full_name) LIKE ${safeLike}
          OR phone LIKE ${safeLike}
        )
    `;

    if (rows.length === 0) {
      return null;
    }

    return { id: { in: (rows as Array<{ id: string }>).map((row: { id: string }) => row.id) } };
  }

  private mapCustomerToListItem(row: RawCustomerWithPreview): CustomerListItemDto {
    const latestOrder = row.orders[0];
    const lastOrderSummary: CustomerLastOrderSummaryDto | null = latestOrder
      ? {
          orderId: latestOrder.id,
          orderNumber: latestOrder.orderNumber,
          orderedAt: latestOrder.orderedAt,
          status: latestOrder.status as OrderStatus,
          channel: latestOrder.channel as ContactChannel,
          totalAmount: Number(latestOrder.totalAmount),
          itemsPreview: latestOrder.items.map(
            (item) => `${item.product.code} · ${item.productVariant.volumeMl}cc`,
          ),
        }
      : null;

    return {
      id: row.id,
      fullName: row.fullName,
      maskedPhone: maskPhone(row.phone),
      contactChannel: row.contactChannel as ContactChannel,
      preferredFamilies: row.preferredFamilies,
      preferredNotes: row.preferredNotes,
      loyaltyNote: row.loyaltyNote,
      kvkkConsentAt: row.kvkkConsentAt,
      lastOrderAt: row.lastOrderAt,
      totalOrdersCount: row.totalOrdersCount,
      hasMissingItems: row._count.orders > 0,
      lastOrderSummary,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
