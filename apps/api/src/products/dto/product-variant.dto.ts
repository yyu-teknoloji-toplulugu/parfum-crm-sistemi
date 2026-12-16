import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BOTTLE_SIZES_ML,
  type BottleSizeMl,
  PACKAGING_TYPES,
  type PackagingType,
} from '@parfum-crm/shared';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const SKU_REGEX = /^[A-Z0-9-]{3,64}$/;

export class CreateProductVariantDto {
  @ApiProperty({
    description: 'Şişe hacmi (cc / ml): Standart 50cc/100cc, Özel Seri Niche 55cc/100cc.',
    enum: [...BOTTLE_SIZES_ML],
    example: 50,
  })
  @Type(() => Number)
  @IsInt({ message: 'Şişe hacmi tam sayı olmalıdır.' })
  @IsIn(BOTTLE_SIZES_ML, { message: 'Şişe hacmi yalnızca 50, 55 veya 100 cc (ml) olabilir.' })
  volumeMl!: BottleSizeMl;

  @ApiPropertyOptional({
    description:
      'Ambalaj tipi (`STANDARD` veya `SPECIAL_BOXED`). Belirtilmezse ürünün seri tipine göre otomatik seçilir.',
    enum: [...PACKAGING_TYPES],
    enumName: 'PackagingType',
    example: 'STANDARD',
  })
  @IsOptional()
  @IsIn(PACKAGING_TYPES, { message: 'Geçersiz ambalaj tipi.' })
  packagingType?: PackagingType;

  @ApiProperty({
    description: 'Güncel birim satış fiyatı (TL, en fazla 2 ondalık basamak).',
    example: 600,
    minimum: 0,
  })
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'Birim fiyat en fazla 2 ondalık basamaklı geçerli bir sayı olmalıdır.' },
  )
  @Min(0, { message: 'Birim fiyat negatif olamaz.' })
  @Max(9_999_999.99, { message: 'Birim fiyat üst sınırı aşıyor.' })
  unitPrice!: number;

  @ApiPropertyOptional({
    description: 'Başlangıç anlık stok adedi.',
    example: 12,
    default: 0,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Stok adedi tam sayı olmalıdır.' })
  @Min(0, { message: 'Stok adedi negatif olamaz.' })
  @Max(1_000_000, { message: 'Stok adedi üst sınırı aşıyor.' })
  stockQuantity?: number;

  @ApiPropertyOptional({
    description: 'Kritik stok uyarı eşiği.',
    example: 3,
    default: 3,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Kritik stok eşiği tam sayı olmalıdır.' })
  @Min(0, { message: 'Kritik stok eşiği negatif olamaz.' })
  @Max(100_000, { message: 'Kritik stok eşiği üst sınırı aşıyor.' })
  minStockThreshold?: number;

  @ApiPropertyOptional({
    description:
      'Opsiyonel stok kodu (SKU). Verilmezse D&P standardında otomatik üretilir (örnek: W-A10-50CC-STD).',
    example: 'W-A10-50CC-STD',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim().toUpperCase() : undefined,
  )
  @IsString({ message: 'SKU metin olmalıdır.' })
  @Matches(SKU_REGEX, {
    message: 'SKU 3–64 karakter arasında yalnızca büyük harf, rakam ve tire içerebilir.',
  })
  sku?: string;
}

export class UpdateProductVariantDto {
  @ApiPropertyOptional({
    description: 'Güncel birim satış fiyatı (TL).',
    example: 650,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'Birim fiyat en fazla 2 ondalık basamaklı geçerli bir sayı olmalıdır.' },
  )
  @Min(0, { message: 'Birim fiyat negatif olamaz.' })
  @Max(9_999_999.99, { message: 'Birim fiyat üst sınırı aşıyor.' })
  unitPrice?: number;

  @ApiPropertyOptional({
    description: 'Güncel anlık stok adedi.',
    example: 15,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Stok adedi tam sayı olmalıdır.' })
  @Min(0, { message: 'Stok adedi negatif olamaz.' })
  @Max(1_000_000, { message: 'Stok adedi üst sınırı aşıyor.' })
  stockQuantity?: number;

  @ApiPropertyOptional({
    description: 'Kritik stok uyarı eşiği.',
    example: 3,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Kritik stok eşiği tam sayı olmalıdır.' })
  @Min(0, { message: 'Kritik stok eşiği negatif olamaz.' })
  @Max(100_000, { message: 'Kritik stok eşiği üst sınırı aşıyor.' })
  minStockThreshold?: number;

  @ApiPropertyOptional({
    description: 'Güncel stok kodu (SKU).',
    example: 'W-A10-50CC-STD',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim().toUpperCase() : undefined,
  )
  @IsString({ message: 'SKU metin olmalıdır.' })
  @Matches(SKU_REGEX, {
    message: 'SKU 3–64 karakter arasında yalnızca büyük harf, rakam ve tire içerebilir.',
  })
  sku?: string;

  @ApiPropertyOptional({
    description: 'Varyant satışta mı?',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive alanı boolean (true/false) olmalıdır.' })
  isActive?: boolean;
}
