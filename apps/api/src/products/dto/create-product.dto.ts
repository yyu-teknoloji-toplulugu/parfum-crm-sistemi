import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CATALOG_FRAGRANCE_FAMILIES,
  type CatalogFragranceFamily,
  DP_PRODUCT_CODE_REGEX,
  PRODUCT_GENDERS,
  type ProductGender,
  PRODUCT_SERIES_TYPES,
  type ProductSeriesType,
} from '@parfum-crm/shared';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  normalizeTrSearch,
  sanitizeDisplayStringArray,
} from '../../common/utils/tr-search.util';
import { CreateProductVariantDto } from './product-variant.dto';

const NORMALIZED_TO_CATALOG_FAMILY: Record<string, CatalogFragranceFamily> = {
  odunsu: 'Odunsu',
  woody: 'Odunsu',
  ciceksi: 'Çiçeksi',
  floral: 'Çiçeksi',
  oryantal: 'Oryantal',
  oriental: 'Oryantal',
  ferah: 'Ferah',
  fresh: 'Ferah',
  baharatli: 'Baharatlı',
  spicy: 'Baharatlı',
  meyveli: 'Meyveli',
  fruity: 'Meyveli',
  turuncgil: 'Turunçgil',
  citrus: 'Turunçgil',
  aromatik: 'Aromatik',
  aromatic: 'Aromatik',
};

export function resolveCatalogFragranceFamily(raw: unknown): unknown {
  if (typeof raw !== 'string') {
    return raw;
  }
  const key = normalizeTrSearch(raw);
  return NORMALIZED_TO_CATALOG_FAMILY[key] ?? raw.trim();
}

const transformDisplayNotes = ({ value }: { value: unknown }): unknown => {
  if (value === undefined || !Array.isArray(value)) {
    return value;
  }
  if (!value.every((item) => typeof item === 'string' && item.trim().length <= 64)) {
    return value;
  }
  return sanitizeDisplayStringArray(value as string[]);
};

export class CreateProductDto {
  @ApiProperty({
    description:
      'D&P parfüm kodu (marka muadil adı tutulmaz). Standart veya Unisex/Niche `U-` önekli kodlar desteklenir.',
    example: 'U-M5',
    maxLength: 16,
    pattern: '^(U-)?[A-Z]{1,2}[0-9]+$',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'Ürün kodu metin olmalıdır.' })
  @MaxLength(16, { message: 'Ürün kodu en fazla 16 karakter olabilir.' })
  @Matches(DP_PRODUCT_CODE_REGEX, {
    message: 'Geçersiz D&P ürün kodu formatı (örnek: A1, C20, U-C4, U-TY11).',
  })
  code!: string;

  @ApiProperty({
    description: 'Cinsiyet kategorisi (`WOMEN`: Kadın, `MEN_UNISEX`: Erkek & Unisex birleşik).',
    enum: [...PRODUCT_GENDERS],
    enumName: 'ProductGender',
    example: 'MEN_UNISEX',
  })
  @IsIn(PRODUCT_GENDERS, { message: 'Geçersiz ürün cinsiyet kategorisi.' })
  gender!: ProductGender;

  @ApiPropertyOptional({
    description: 'Seri tipi (`STANDARD` veya `SPECIAL_SERIES`).',
    enum: [...PRODUCT_SERIES_TYPES],
    enumName: 'ProductSeriesType',
    example: 'SPECIAL_SERIES',
    default: 'STANDARD',
  })
  @IsOptional()
  @IsIn(PRODUCT_SERIES_TYPES, { message: 'Geçersiz ürün seri tipi.' })
  seriesType?: ProductSeriesType;

  @ApiProperty({
    description: 'Ana koku ailesi (8 resmi D&P koku ailesinden biri).',
    enum: [...CATALOG_FRAGRANCE_FAMILIES],
    example: 'Oryantal',
  })
  @Transform(({ value }: { value: unknown }) => resolveCatalogFragranceFamily(value))
  @IsString({ message: 'Koku ailesi metin olmalıdır.' })
  @IsIn(CATALOG_FRAGRANCE_FAMILIES, {
    message:
      'Koku ailesi şunlardan biri olmalıdır: Odunsu, Çiçeksi, Oryantal, Ferah, Baharatlı, Meyveli, Turunçgil, Aromatik.',
  })
  fragranceFamily!: CatalogFragranceFamily;

  @ApiPropertyOptional({
    description: 'Üst notalar listesi.',
    type: [String],
    example: ['Safran', 'Yasemin'],
  })
  @IsOptional()
  @Transform(transformDisplayNotes)
  @IsArray({ message: 'Üst notalar dizi olmalıdır.' })
  @ArrayMaxSize(25, { message: 'En fazla 25 üst nota girilebilir.' })
  @IsString({ each: true, message: 'Her bir üst nota metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Nota adı en fazla 64 karakter olabilir.' })
  topNotes?: string[];

  @ApiPropertyOptional({
    description: 'Orta (kalp) notalar listesi.',
    type: [String],
    example: ['Kehribar ağacı', 'Ambergris'],
  })
  @IsOptional()
  @Transform(transformDisplayNotes)
  @IsArray({ message: 'Orta notalar dizi olmalıdır.' })
  @ArrayMaxSize(25, { message: 'En fazla 25 orta nota girilebilir.' })
  @IsString({ each: true, message: 'Her bir orta nota metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Nota adı en fazla 64 karakter olabilir.' })
  middleNotes?: string[];

  @ApiPropertyOptional({
    description: 'Baz (dip) notalar listesi.',
    type: [String],
    example: ['Köknar reçinesi', 'Sedir'],
  })
  @IsOptional()
  @Transform(transformDisplayNotes)
  @IsArray({ message: 'Baz notalar dizi olmalıdır.' })
  @ArrayMaxSize(25, { message: 'En fazla 25 baz nota girilebilir.' })
  @IsString({ each: true, message: 'Her bir baz nota metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Nota adı en fazla 64 karakter olabilir.' })
  baseNotes?: string[];

  @ApiPropertyOptional({
    description: 'Ürünle birlikte tek transaction içinde açılacak başlangıç şişe varyantları (50/55/100cc).',
    type: () => [CreateProductVariantDto],
    example: [
      { volumeMl: 55, packagingType: 'SPECIAL_BOXED', unitPrice: 1450, stockQuantity: 10 },
      { volumeMl: 100, packagingType: 'SPECIAL_BOXED', unitPrice: 2600, stockQuantity: 6 },
    ],
  })
  @IsOptional()
  @IsArray({ message: 'Varyantlar dizi olmalıdır.' })
  @ArrayMaxSize(6, { message: 'Tek seferde en fazla 6 varyant eklenebilir.' })
  @ValidateNested({ each: true })
  @Type(() => CreateProductVariantDto)
  variants?: CreateProductVariantDto[];
}
