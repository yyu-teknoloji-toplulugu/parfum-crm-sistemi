import { ApiProperty } from '@nestjs/swagger';
import {
  BOTTLE_SIZES_ML,
  CATALOG_FRAGRANCE_FAMILIES,
  PACKAGING_TYPES,
  type PackagingType,
  PRODUCT_GENDERS,
  type ProductGender,
  PRODUCT_SERIES_TYPES,
  type ProductSeriesType,
} from '@parfum-crm/shared';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';

export class ProductVariantResponseDto {
  @ApiProperty({ format: 'uuid', example: '2c3d4e5f-6a7b-48c9-ad1e-2f3a4b5c6d7e' })
  id!: string;

  @ApiProperty({ format: 'uuid', example: '1b2c3d4e-5f6a-47b8-9c0d-1e2f3a4b5c6d' })
  productId!: string;

  @ApiProperty({ example: 'MU-U-M5-55CC-SPC' })
  sku!: string;

  @ApiProperty({ enum: [...BOTTLE_SIZES_ML], example: 55, description: 'Şişe hacmi (cc / ml)' })
  volumeMl!: number;

  @ApiProperty({ enum: [...PACKAGING_TYPES], enumName: 'PackagingType', example: 'SPECIAL_BOXED' })
  packagingType!: PackagingType;

  @ApiProperty({ example: 1450, description: 'Güncel birim satış fiyatı (TL)' })
  unitPrice!: number;

  @ApiProperty({ example: 10, description: 'Anlık stok adedi' })
  stockQuantity!: number;

  @ApiProperty({ example: 3, description: 'Kritik stok uyarı eşiği' })
  minStockThreshold!: number;

  @ApiProperty({
    example: false,
    description: 'Stok kritik eşikte veya altında mı? (`stockQuantity <= minStockThreshold`)',
  })
  isLowStock!: boolean;

  @ApiProperty({
    example: false,
    description: 'Stok tamamen tükendi mi? (`stockQuantity === 0`)',
  })
  isOutOfStock!: boolean;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-15T12:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-15T12:00:00.000Z' })
  updatedAt!: Date;
}

export class ProductResponseDto {
  @ApiProperty({ format: 'uuid', example: '1b2c3d4e-5f6a-47b8-9c0d-1e2f3a4b5c6d' })
  id!: string;

  @ApiProperty({ example: 'U-M5', description: 'D&P parfüm kodu' })
  code!: string;

  @ApiProperty({ enum: [...PRODUCT_GENDERS], enumName: 'ProductGender', example: 'MEN_UNISEX' })
  gender!: ProductGender;

  @ApiProperty({
    enum: [...PRODUCT_SERIES_TYPES],
    enumName: 'ProductSeriesType',
    example: 'SPECIAL_SERIES',
  })
  seriesType!: ProductSeriesType;

  @ApiProperty({ enum: [...CATALOG_FRAGRANCE_FAMILIES], example: 'Oryantal' })
  fragranceFamily!: string;

  @ApiProperty({ type: [String], example: ['Safran', 'Yasemin'] })
  topNotes!: string[];

  @ApiProperty({ type: [String], example: ['Kehribar ağacı', 'Ambergris'] })
  middleNotes!: string[];

  @ApiProperty({ type: [String], example: ['Köknar reçinesi', 'Sedir'] })
  baseNotes!: string[];

  @ApiProperty({
    type: [String],
    example: ['ambergris', 'kehribar agaci', 'koknar recinesi', 'safran', 'sedir', 'yasemin'],
    description: 'PostgreSQL trigger tarafından otomatik senkronize edilen Türkçe-normalize nota dizisi',
  })
  allNotesNormalized!: string[];

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ type: () => [ProductVariantResponseDto] })
  variants!: ProductVariantResponseDto[];

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-15T12:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-15T12:00:00.000Z' })
  updatedAt!: Date;
}

export class PaginatedProductsResponseDto {
  @ApiProperty({ type: () => [ProductResponseDto] })
  data!: ProductResponseDto[];

  @ApiProperty({ type: () => PaginationMetaDto })
  meta!: PaginationMetaDto;
}
