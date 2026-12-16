import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  CATALOG_FRAGRANCE_FAMILIES,
  type CatalogFragranceFamily,
  DP_PRODUCT_CODE_REGEX,
  PRODUCT_GENDERS,
  type ProductGender,
  PRODUCT_SERIES_TYPES,
  type ProductSeriesType,
} from '@parfum-crm/shared';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { sanitizeDisplayStringArray } from '../../common/utils/tr-search.util';
import { resolveCatalogFragranceFamily } from './create-product.dto';

const transformOptionalNotes = ({ value }: { value: unknown }): unknown => {
  if (value === undefined || !Array.isArray(value)) {
    return value;
  }
  if (!value.every((item) => typeof item === 'string' && item.trim().length <= 64)) {
    return value;
  }
  return sanitizeDisplayStringArray(value as string[]);
};

export class UpdateProductDto {
  @ApiPropertyOptional({
    description: 'D&P parfüm kodu.',
    example: 'U-M5',
    maxLength: 16,
    pattern: '^(U-)?[A-Z]{1,2}[0-9]+$',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'Ürün kodu metin olmalıdır.' })
  @MaxLength(16, { message: 'Ürün kodu en fazla 16 karakter olabilir.' })
  @Matches(DP_PRODUCT_CODE_REGEX, {
    message: 'Geçersiz D&P ürün kodu formatı (örnek: A1, C20, U-C4, U-TY11).',
  })
  code?: string;

  @ApiPropertyOptional({
    description: 'Cinsiyet kategorisi.',
    enum: [...PRODUCT_GENDERS],
    enumName: 'ProductGender',
    example: 'MEN_UNISEX',
  })
  @IsOptional()
  @IsIn(PRODUCT_GENDERS, { message: 'Geçersiz ürün cinsiyet kategorisi.' })
  gender?: ProductGender;

  @ApiPropertyOptional({
    description: 'Seri tipi (`STANDARD` veya `SPECIAL_SERIES`).',
    enum: [...PRODUCT_SERIES_TYPES],
    enumName: 'ProductSeriesType',
    example: 'SPECIAL_SERIES',
  })
  @IsOptional()
  @IsIn(PRODUCT_SERIES_TYPES, { message: 'Geçersiz ürün seri tipi.' })
  seriesType?: ProductSeriesType;

  @ApiPropertyOptional({
    description: 'Ana koku ailesi.',
    enum: [...CATALOG_FRAGRANCE_FAMILIES],
    example: 'Oryantal',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === undefined ? undefined : resolveCatalogFragranceFamily(value),
  )
  @IsString({ message: 'Koku ailesi metin olmalıdır.' })
  @IsIn(CATALOG_FRAGRANCE_FAMILIES, {
    message:
      'Koku ailesi şunlardan biri olmalıdır: Odunsu, Çiçeksi, Oryantal, Ferah, Baharatlı, Meyveli, Turunçgil, Aromatik.',
  })
  fragranceFamily?: CatalogFragranceFamily;

  @ApiPropertyOptional({
    description: 'Üst notalar listesi.',
    type: [String],
    example: ['Safran', 'Bergamot'],
  })
  @IsOptional()
  @Transform(transformOptionalNotes)
  @IsArray({ message: 'Üst notalar dizi olmalıdır.' })
  @ArrayMaxSize(25, { message: 'En fazla 25 üst nota girilebilir.' })
  @IsString({ each: true, message: 'Her bir üst nota metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Nota adı en fazla 64 karakter olabilir.' })
  topNotes?: string[];

  @ApiPropertyOptional({
    description: 'Orta notalar listesi.',
    type: [String],
    example: ['Oud', 'Bulgar gülü'],
  })
  @IsOptional()
  @Transform(transformOptionalNotes)
  @IsArray({ message: 'Orta notalar dizi olmalıdır.' })
  @ArrayMaxSize(25, { message: 'En fazla 25 orta nota girilebilir.' })
  @IsString({ each: true, message: 'Her bir orta nota metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Nota adı en fazla 64 karakter olabilir.' })
  middleNotes?: string[];

  @ApiPropertyOptional({
    description: 'Baz notalar listesi.',
    type: [String],
    example: ['Tonka fasulyesi', 'Beyaz misk'],
  })
  @IsOptional()
  @Transform(transformOptionalNotes)
  @IsArray({ message: 'Baz notalar dizi olmalıdır.' })
  @ArrayMaxSize(25, { message: 'En fazla 25 baz nota girilebilir.' })
  @IsString({ each: true, message: 'Her bir baz nota metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Nota adı en fazla 64 karakter olabilir.' })
  baseNotes?: string[];

  @ApiPropertyOptional({
    description: 'Ürün satışta mı? (Pasiften aktife almak için `true` gönderilebilir.)',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive alanı boolean (true/false) olmalıdır.' })
  isActive?: boolean;
}
