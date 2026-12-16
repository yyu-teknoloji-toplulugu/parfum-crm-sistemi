import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  BOTTLE_SIZES_ML,
  type BottleSizeMl,
  CATALOG_FRAGRANCE_FAMILIES,
  type CatalogFragranceFamily,
  PRODUCT_GENDERS,
  type ProductGender,
  PRODUCT_SERIES_TYPES,
  type ProductSeriesType,
} from '@parfum-crm/shared';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  transformCsvOrStringArray,
  transformOptionalBoolean,
} from '../../common/transformers/query.transformers';
import { normalizeTrStringArray } from '../../common/utils/tr-search.util';
import { resolveCatalogFragranceFamily } from './create-product.dto';

export class ListProductsQueryDto {
  @ApiPropertyOptional({
    description: 'Sayfa numarası (1 tabanlı).',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Sayfa numarası tam sayı olmalıdır.' })
  @Min(1, { message: 'Sayfa numarası en az 1 olmalıdır.' })
  page: number = 1;

  @ApiPropertyOptional({
    description:
      'Sayfa başına ürün sayısı (varsayılan 20, 204 ürünlü kataloğu tek istekte çekebilmek için en fazla 250).',
    example: 20,
    default: 20,
    minimum: 1,
    maximum: 250,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Sayfa boyutu tam sayı olmalıdır.' })
  @Min(1, { message: 'Sayfa boyutu en az 1 olmalıdır.' })
  @Max(250, { message: 'Sayfa boyutu en fazla 250 olabilir.' })
  limit: number = 20;

  @ApiPropertyOptional({
    description: 'Genel katalog araması: D&P kodu ("A10", "U-C4", "ty11"), koku ailesi veya nota arar.',
    example: 'U-C4',
    maxLength: 80,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined,
  )
  @IsString({ message: 'Arama metni metin olmalıdır.' })
  @MaxLength(80, { message: 'Arama metni en fazla 80 karakter olabilir.' })
  q?: string;

  @ApiPropertyOptional({
    description: 'Tam D&P ürün kodu filtresi (ör. "A1", "C20", "U-M5").',
    example: 'A1',
    maxLength: 16,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim().toUpperCase() : undefined,
  )
  @IsString({ message: 'Ürün kodu metin olmalıdır.' })
  @MaxLength(16, { message: 'Ürün kodu en fazla 16 karakter olabilir.' })
  code?: string;

  @ApiPropertyOptional({
    description: 'Cinsiyet kategorisi filtresi (`WOMEN` veya `MEN_UNISEX`).',
    enum: [...PRODUCT_GENDERS],
    enumName: 'ProductGender',
    example: 'WOMEN',
  })
  @IsOptional()
  @IsIn(PRODUCT_GENDERS, { message: 'Geçersiz cinsiyet kategorisi filtresi.' })
  gender?: ProductGender;

  @ApiPropertyOptional({
    description: 'Seri tipi filtresi (`STANDARD` veya `SPECIAL_SERIES`).',
    enum: [...PRODUCT_SERIES_TYPES],
    enumName: 'ProductSeriesType',
    example: 'STANDARD',
  })
  @IsOptional()
  @IsIn(PRODUCT_SERIES_TYPES, { message: 'Geçersiz seri tipi filtresi.' })
  seriesType?: ProductSeriesType;

  @ApiPropertyOptional({
    description: 'Ana koku ailesi filtresi (Türkçe veya aksansız yazım kabul edilir: "Çiçeksi" / "ciceksi").',
    enum: [...CATALOG_FRAGRANCE_FAMILIES],
    example: 'Oryantal',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0
      ? resolveCatalogFragranceFamily(value)
      : undefined,
  )
  @IsIn(CATALOG_FRAGRANCE_FAMILIES, {
    message:
      'Koku ailesi filtresi şunlardan biri olmalıdır: Odunsu, Çiçeksi, Oryantal, Ferah, Baharatlı, Meyveli, Turunçgil, Aromatik.',
  })
  fragranceFamily?: CatalogFragranceFamily;

  @ApiPropertyOptional({
    description:
      'Koku notası filtresi (virgülle ayrılmış veya çoklu parametre: ör. `vanilya,oud`). Tüm belirtilen notaları içeren ürünleri getirir (`idx_products_all_notes_gin`).',
    type: [String],
    example: ['vanilya'],
  })
  @IsOptional()
  @Transform((params) => {
    const arr = transformCsvOrStringArray(params);
    if (!Array.isArray(arr)) {
      return arr;
    }
    if (!arr.every((item) => typeof item === 'string' && item.length <= 64)) {
      return arr;
    }
    const normalized = normalizeTrStringArray(arr as string[]);
    return normalized.length > 0 ? normalized : undefined;
  })
  @IsArray({ message: 'Nota filtresi dizi olmalıdır.' })
  @ArrayMaxSize(10, { message: 'Aynı anda en fazla 10 nota filtrelenebilir.' })
  @IsString({ each: true, message: 'Her nota metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Nota filtresi en fazla 64 karakter olabilir.' })
  notes?: string[];

  @ApiPropertyOptional({
    description: 'Şişe hacmi filtresi (`50`, `55` veya `100` cc/ml varyantı bulunan ürünler).',
    enum: [...BOTTLE_SIZES_ML],
    example: 55,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Hacim filtresi tam sayı olmalıdır.' })
  @IsIn(BOTTLE_SIZES_ML, { message: 'Hacim filtresi yalnızca 50, 55 veya 100 olabilir.' })
  volumeMl?: BottleSizeMl;

  @ApiPropertyOptional({
    description: 'Yalnızca kritik stok seviyesinde (`stockQuantity <= minStockThreshold`) varyantı olan ürünler.',
    example: false,
  })
  @IsOptional()
  @Transform(transformOptionalBoolean)
  @IsBoolean({ message: 'lowStockOnly alanı boolean (true/false) olmalıdır.' })
  lowStockOnly?: boolean;

  @ApiPropertyOptional({
    description: 'Yalnızca stoğu tamamen tükenmiş (`stockQuantity = 0`) varyantı olan ürünler.',
    example: false,
  })
  @IsOptional()
  @Transform(transformOptionalBoolean)
  @IsBoolean({ message: 'outOfStockOnly alanı boolean (true/false) olmalıdır.' })
  outOfStockOnly?: boolean;

  @ApiPropertyOptional({
    description: 'Pasif ürünleri de dahil et (yalnızca `OWNER` rolü için etkilidir).',
    example: false,
  })
  @IsOptional()
  @Transform(transformOptionalBoolean)
  @IsBoolean({ message: 'includeInactive alanı boolean (true/false) olmalıdır.' })
  includeInactive?: boolean;
}
