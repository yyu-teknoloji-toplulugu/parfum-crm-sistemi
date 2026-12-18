import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  PackagingType,
  ProductGender,
  ProductSeriesType,
  UserRole,
} from '@parfum-crm/shared';
import { AuditAction, AuditService } from '../audit/audit.service';
import { buildPaginationMeta } from '../common/dto/pagination.dto';
import { escapeSqlLike, hasPrismaErrorCode } from '../common/utils/prisma-error.util';
import { normalizeTrSearch } from '../common/utils/tr-search.util';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateProductDto } from './dto/create-product.dto';
import type { ListProductsQueryDto } from './dto/list-products-query.dto';
import type {
  PaginatedProductsResponseDto,
  ProductResponseDto,
  ProductVariantResponseDto,
} from './dto/product-response.dto';
import type {
  CreateProductVariantDto,
  UpdateProductVariantDto,
} from './dto/product-variant.dto';
import type { UpdateProductDto } from './dto/update-product.dto';

const PRODUCT_NOT_FOUND_MESSAGE = 'Ürün kaydı bulunamadı.';
const VARIANT_NOT_FOUND_MESSAGE = 'Ürün varyantı bulunamadı.';
const DUPLICATE_PRODUCT_MESSAGE =
  'Bu D&P parfüm kodu ve cinsiyet kategorisinde kayıtlı bir ürün zaten mevcut.';
const DUPLICATE_VARIANT_MESSAGE =
  'Bu ürün için aynı şişe hacmi/ambalaj tipinde varyant veya aynı SKU kodu zaten mevcut.';

interface RawVariantRow {
  id: string;
  productId: string;
  sku: string;
  volumeMl: number;
  packagingType: string;
  unitPrice: unknown;
  stockQuantity: number;
  minStockThreshold: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface RawProductRow {
  id: string;
  code: string;
  gender: string;
  seriesType: string;
  fragranceFamily: string;
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  allNotesNormalized: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  variants: RawVariantRow[];
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(
    query: ListProductsQueryDto,
    viewerRole: UserRole,
  ): Promise<PaginatedProductsResponseDto> {
    const { page, limit } = query;
    const showInactive = viewerRole === 'OWNER' && query.includeInactive === true;

    const andFilters: Record<string, unknown>[] = [];
    if (!showInactive) {
      andFilters.push({ isActive: true });
    }

    if (query.code) {
      andFilters.push({ code: query.code });
    }

    if (query.gender) {
      andFilters.push({ gender: query.gender });
    }

    if (query.seriesType) {
      andFilters.push({ seriesType: query.seriesType });
    }

    if (query.fragranceFamily) {
      andFilters.push({ fragranceFamily: query.fragranceFamily });
    }

    if (query.notes && query.notes.length > 0) {
      andFilters.push({ allNotesNormalized: { hasEvery: query.notes } });
    }

    if (query.volumeMl !== undefined) {
      andFilters.push({
        variants: {
          some: {
            volumeMl: query.volumeMl,
            ...(showInactive ? {} : { isActive: true }),
          },
        },
      });
    }

    if (query.outOfStockOnly === true) {
      andFilters.push({
        variants: {
          some: {
            stockQuantity: 0,
            ...(showInactive ? {} : { isActive: true }),
          },
        },
      });
    }

    if (query.lowStockOnly === true) {
      const lowStockIds = await this.findLowStockProductIds(showInactive);
      if (lowStockIds.length === 0) {
        return { data: [], meta: buildPaginationMeta(page, limit, 0) };
      }
      andFilters.push({ id: { in: lowStockIds } });
    }

    if (query.q && query.q.length > 0) {
      const matchedIds = await this.searchProductIds(query.q, showInactive);
      if (matchedIds.length === 0) {
        return { data: [], meta: buildPaginationMeta(page, limit, 0) };
      }
      andFilters.push({ id: { in: matchedIds } });
    }

    const where =
      andFilters.length === 0
        ? {}
        : andFilters.length === 1
          ? andFilters[0]!
          : { AND: andFilters };

    const [total, rows] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: {
          variants: {
            ...(showInactive ? {} : { where: { isActive: true } }),
            orderBy: [{ volumeMl: 'asc' }, { packagingType: 'asc' }],
          },
        },
        orderBy: [{ gender: 'asc' }, { seriesType: 'asc' }, { code: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: (rows as RawProductRow[]).map((row: RawProductRow) => this.mapProduct(row)),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async findOne(id: string, viewerRole: UserRole): Promise<ProductResponseDto> {
    const canSeeInactive = viewerRole === 'OWNER';
    const product = await this.prisma.product.findFirst({
      where: {
        id,
        ...(canSeeInactive ? {} : { isActive: true }),
      },
      include: {
        variants: {
          ...(canSeeInactive ? {} : { where: { isActive: true } }),
          orderBy: [{ volumeMl: 'asc' }, { packagingType: 'asc' }],
        },
      },
    });

    if (!product) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    return this.mapProduct(product);
  }

  async create(
    dto: CreateProductDto,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<ProductResponseDto> {
    const seriesType: ProductSeriesType = dto.seriesType ?? 'STANDARD';
    const defaultPackaging: PackagingType =
      seriesType === 'SPECIAL_SERIES' ? 'SPECIAL_BOXED' : 'STANDARD';

    const variantCreates = (dto.variants ?? []).map((variant) => {
      const packagingType = variant.packagingType ?? defaultPackaging;
      const sku =
        variant.sku ?? this.buildDefaultSku(dto.gender, dto.code, variant.volumeMl, packagingType);
      return {
        sku,
        volumeMl: variant.volumeMl,
        packagingType,
        unitPrice: variant.unitPrice,
        stockQuantity: variant.stockQuantity ?? 0,
        minStockThreshold: variant.minStockThreshold ?? 3,
      };
    });

    this.validateUniqueVariantsInPayload(variantCreates);

    const existing = await this.prisma.product.findUnique({
      where: { code_gender: { code: dto.code, gender: dto.gender } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(DUPLICATE_PRODUCT_MESSAGE);
    }

    try {
      const created = await this.prisma.product.create({
        data: {
          code: dto.code,
          gender: dto.gender,
          seriesType,
          fragranceFamily: dto.fragranceFamily,
          topNotes: dto.topNotes ?? [],
          middleNotes: dto.middleNotes ?? [],
          baseNotes: dto.baseNotes ?? [],
          ...(variantCreates.length > 0 ? { variants: { create: variantCreates } } : {}),
        },
        include: {
          variants: { orderBy: [{ volumeMl: 'asc' }, { packagingType: 'asc' }] },
        },
      });

      await this.auditService.record({
        action: AuditAction.PRODUCT_CREATE,
        entityType: 'product',
        actorUserId,
        entityId: created.id,
        metadata: {
          code: created.code,
          gender: created.gender,
          seriesType: created.seriesType,
          variantsCount: created.variants.length,
        },
        ipAddress,
      });

      return this.mapProduct(created);
    } catch (error) {
      if (hasPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          `${DUPLICATE_PRODUCT_MESSAGE} (veya gönderilen SKU zaten kullanımda).`,
        );
      }
      throw error;
    }
  }

  async update(
    id: string,
    dto: UpdateProductDto,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<ProductResponseDto> {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, code: true, gender: true },
    });

    if (!existing) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    const updateData: Record<string, unknown> = {};
    const updatedFields: string[] = [];

    const nextCode = dto.code ?? existing.code;
    const nextGender = dto.gender ?? (existing.gender as ProductGender);

    if (dto.code !== undefined) {
      updateData.code = dto.code;
      updatedFields.push('code');
    }
    if (dto.gender !== undefined) {
      updateData.gender = dto.gender;
      updatedFields.push('gender');
    }
    if (dto.seriesType !== undefined) {
      updateData.seriesType = dto.seriesType;
      updatedFields.push('seriesType');
    }
    if (dto.fragranceFamily !== undefined) {
      updateData.fragranceFamily = dto.fragranceFamily;
      updatedFields.push('fragranceFamily');
    }
    if (dto.topNotes !== undefined) {
      updateData.topNotes = dto.topNotes;
      updatedFields.push('topNotes');
    }
    if (dto.middleNotes !== undefined) {
      updateData.middleNotes = dto.middleNotes;
      updatedFields.push('middleNotes');
    }
    if (dto.baseNotes !== undefined) {
      updateData.baseNotes = dto.baseNotes;
      updatedFields.push('baseNotes');
    }
    if (dto.isActive !== undefined) {
      updateData.isActive = dto.isActive;
      updatedFields.push('isActive');
    }

    if (updatedFields.length === 0) {
      throw new BadRequestException('Güncellenecek en az bir alan gönderilmelidir.');
    }

    if (nextCode !== existing.code || nextGender !== existing.gender) {
      const duplicate = await this.prisma.product.findUnique({
        where: { code_gender: { code: nextCode, gender: nextGender } },
        select: { id: true },
      });
      if (duplicate && duplicate.id !== existing.id) {
        throw new ConflictException(DUPLICATE_PRODUCT_MESSAGE);
      }
    }

    try {
      const updated = await this.prisma.product.update({
        where: { id: existing.id },
        data: updateData,
        include: {
          variants: { orderBy: [{ volumeMl: 'asc' }, { packagingType: 'asc' }] },
        },
      });

      await this.auditService.record({
        action: AuditAction.PRODUCT_UPDATE,
        entityType: 'product',
        actorUserId,
        entityId: updated.id,
        metadata: {
          code: updated.code,
          fields: updatedFields.join(','),
        },
        ipAddress,
      });

      return this.mapProduct(updated);
    } catch (error) {
      if (hasPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(DUPLICATE_PRODUCT_MESSAGE);
      }
      throw error;
    }
  }

  /**
   * Geçmiş sipariş kalemlerinin (`ON DELETE RESTRICT`) bozulmaması için fiziksel silme yapılmaz;
   * ürün ve bağlı tüm varyantları tek transaction içinde pasife (`isActive = false`) alınır.
   */
  async deactivate(
    id: string,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<ProductResponseDto> {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, code: true },
    });

    if (!existing) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    await this.prisma.$transaction([
      this.prisma.productVariant.updateMany({
        where: { productId: existing.id, isActive: true },
        data: { isActive: false },
      }),
      this.prisma.product.update({
        where: { id: existing.id },
        data: { isActive: false },
      }),
    ]);

    const deactivated = await this.prisma.product.findUniqueOrThrow({
      where: { id: existing.id },
      include: {
        variants: { orderBy: [{ volumeMl: 'asc' }, { packagingType: 'asc' }] },
      },
    });

    await this.auditService.record({
      action: AuditAction.PRODUCT_DEACTIVATE,
      entityType: 'product',
      actorUserId,
      entityId: existing.id,
      metadata: { code: existing.code },
      ipAddress,
    });

    return this.mapProduct(deactivated);
  }

  async addVariant(
    productId: string,
    dto: CreateProductVariantDto,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<ProductVariantResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, code: true, gender: true, seriesType: true },
    });

    if (!product) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    const defaultPackaging: PackagingType =
      product.seriesType === 'SPECIAL_SERIES' ? 'SPECIAL_BOXED' : 'STANDARD';
    const packagingType = dto.packagingType ?? defaultPackaging;
    const sku =
      dto.sku ??
      this.buildDefaultSku(
        product.gender as ProductGender,
        product.code,
        dto.volumeMl,
        packagingType,
      );

    try {
      const created = await this.prisma.productVariant.create({
        data: {
          productId: product.id,
          sku,
          volumeMl: dto.volumeMl,
          packagingType,
          unitPrice: dto.unitPrice,
          stockQuantity: dto.stockQuantity ?? 0,
          minStockThreshold: dto.minStockThreshold ?? 3,
        },
      });

      await this.auditService.record({
        action: AuditAction.PRODUCT_VARIANT_CREATE,
        entityType: 'product_variant',
        actorUserId,
        entityId: created.id,
        metadata: {
          productId: product.id,
          sku: created.sku,
          volumeMl: created.volumeMl,
          unitPrice: Number(created.unitPrice),
          stockQuantity: created.stockQuantity,
        },
        ipAddress,
      });

      return this.mapVariant(created);
    } catch (error) {
      if (hasPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(DUPLICATE_VARIANT_MESSAGE);
      }
      throw error;
    }
  }

  async updateVariant(
    productId: string,
    variantId: string,
    dto: UpdateProductVariantDto,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<ProductVariantResponseDto> {
    // IDOR & bütünlük koruması: varyantın gerçekten bu productId altında olduğu doğrulanır.
    const existing = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId },
    });

    if (!existing) {
      throw new NotFoundException(VARIANT_NOT_FOUND_MESSAGE);
    }

    const updateData: Record<string, unknown> = {};
    const updatedFields: string[] = [];

    if (dto.unitPrice !== undefined) {
      updateData.unitPrice = dto.unitPrice;
      updatedFields.push('unitPrice');
    }
    if (dto.stockQuantity !== undefined) {
      updateData.stockQuantity = dto.stockQuantity;
      updatedFields.push('stockQuantity');
    }
    if (dto.minStockThreshold !== undefined) {
      updateData.minStockThreshold = dto.minStockThreshold;
      updatedFields.push('minStockThreshold');
    }
    if (dto.sku !== undefined) {
      updateData.sku = dto.sku;
      updatedFields.push('sku');
    }
    if (dto.isActive !== undefined) {
      updateData.isActive = dto.isActive;
      updatedFields.push('isActive');
    }

    if (updatedFields.length === 0) {
      throw new BadRequestException('Güncellenecek en az bir varyant alanı gönderilmelidir.');
    }

    try {
      const updated = await this.prisma.productVariant.update({
        where: { id: existing.id },
        data: updateData,
      });

      await this.auditService.record({
        action: AuditAction.PRODUCT_VARIANT_UPDATE,
        entityType: 'product_variant',
        actorUserId,
        entityId: updated.id,
        metadata: {
          productId,
          sku: updated.sku,
          fields: updatedFields.join(','),
          unitPrice: Number(updated.unitPrice),
          stockQuantity: updated.stockQuantity,
        },
        ipAddress,
      });

      return this.mapVariant(updated);
    } catch (error) {
      if (hasPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException('Belirtilen SKU başka bir ürün varyantında kullanımda.');
      }
      throw error;
    }
  }

  async deactivateVariant(
    productId: string,
    variantId: string,
    actorUserId: string,
    ipAddress?: string,
  ): Promise<ProductVariantResponseDto> {
    const existing = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId },
    });

    if (!existing) {
      throw new NotFoundException(VARIANT_NOT_FOUND_MESSAGE);
    }

    const updated = await this.prisma.productVariant.update({
      where: { id: existing.id },
      data: { isActive: false },
    });

    await this.auditService.record({
      action: AuditAction.PRODUCT_VARIANT_DEACTIVATE,
      entityType: 'product_variant',
      actorUserId,
      entityId: updated.id,
      metadata: { productId, sku: updated.sku },
      ipAddress,
    });

    return this.mapVariant(updated);
  }

  private async findLowStockProductIds(includeInactive: boolean): Promise<string[]> {
    const rows = includeInactive
      ? await this.prisma.$queryRaw<Array<{ product_id: string }>>`
          SELECT DISTINCT product_id
          FROM product_variants
          WHERE stock_quantity <= min_stock_threshold
        `
      : await this.prisma.$queryRaw<Array<{ product_id: string }>>`
          SELECT DISTINCT product_id
          FROM product_variants
          WHERE is_active = true
            AND stock_quantity <= min_stock_threshold
        `;

    return (rows as Array<{ product_id: string }>).map(
      (row: { product_id: string }) => row.product_id,
    );
  }

  private async searchProductIds(rawQuery: string, includeInactive: boolean): Promise<string[]> {
    const codeLike = `%${escapeSqlLike(rawQuery.trim().toUpperCase())}%`;
    const normLike = `%${escapeSqlLike(normalizeTrSearch(rawQuery))}%`;

    const rows = includeInactive
      ? await this.prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM products
          WHERE code LIKE ${codeLike}
             OR public.normalize_tr_search(fragrance_family) LIKE ${normLike}
             OR EXISTS (
                  SELECT 1
                  FROM unnest(all_notes_normalized) AS note
                  WHERE note LIKE ${normLike}
                )
        `
      : await this.prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM products
          WHERE is_active = true
            AND (
              code LIKE ${codeLike}
              OR public.normalize_tr_search(fragrance_family) LIKE ${normLike}
              OR EXISTS (
                   SELECT 1
                   FROM unnest(all_notes_normalized) AS note
                   WHERE note LIKE ${normLike}
                 )
            )
        `;

    return (rows as Array<{ id: string }>).map((row: { id: string }) => row.id);
  }

  private buildDefaultSku(
    gender: ProductGender,
    code: string,
    volumeMl: number,
    packagingType: PackagingType,
  ): string {
    const genderPrefix = gender === 'WOMEN' ? 'W' : 'MU';
    const packagingSuffix = packagingType === 'SPECIAL_BOXED' ? 'SPC' : 'STD';
    return `${genderPrefix}-${code}-${volumeMl}CC-${packagingSuffix}`;
  }

  private validateUniqueVariantsInPayload(
    variants: ReadonlyArray<{ sku: string; volumeMl: number; packagingType: PackagingType }>,
  ): void {
    const seenPairs = new Set<string>();
    const seenSkus = new Set<string>();

    for (const variant of variants) {
      const pairKey = `${variant.volumeMl}:${variant.packagingType}`;
      if (seenPairs.has(pairKey)) {
        throw new BadRequestException(
          `Aynı istek içinde mükerrer hacim ve ambalaj varyantı (${variant.volumeMl}cc / ${variant.packagingType}) gönderilemez.`,
        );
      }
      if (seenSkus.has(variant.sku)) {
        throw new BadRequestException('Aynı istek içinde mükerrer SKU kodu gönderilemez.');
      }
      seenPairs.add(pairKey);
      seenSkus.add(variant.sku);
    }
  }

  private mapProduct(row: RawProductRow): ProductResponseDto {
    return {
      id: row.id,
      code: row.code,
      gender: row.gender as ProductGender,
      seriesType: row.seriesType as ProductSeriesType,
      fragranceFamily: row.fragranceFamily,
      topNotes: row.topNotes,
      middleNotes: row.middleNotes,
      baseNotes: row.baseNotes,
      allNotesNormalized: row.allNotesNormalized,
      isActive: row.isActive,
      variants: row.variants.map((variant) => this.mapVariant(variant)),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private mapVariant(variant: RawVariantRow): ProductVariantResponseDto {
    return {
      id: variant.id,
      productId: variant.productId,
      sku: variant.sku,
      volumeMl: variant.volumeMl,
      packagingType: variant.packagingType as PackagingType,
      unitPrice: Number(variant.unitPrice),
      stockQuantity: variant.stockQuantity,
      minStockThreshold: variant.minStockThreshold,
      isLowStock: variant.stockQuantity <= variant.minStockThreshold,
      isOutOfStock: variant.stockQuantity === 0,
      isActive: variant.isActive,
      createdAt: variant.createdAt,
      updatedAt: variant.updatedAt,
    };
  }
}
