import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CONTACT_CHANNELS,
  type ContactChannel,
  PAYMENT_METHODS,
  type PaymentMethod,
} from '@parfum-crm/shared';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const trimToNullable = ({ value }: { value: unknown }): unknown => {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return value;
};

/**
 * Sipariş kalemi: İstemci yalnızca varyant ve adet gönderir.
 * Birim fiyat, satır toplamı ve stok durumu SUNUCUDA hesaplanır (fiyat alanı bilerek yoktur;
 * gönderilirse `forbidNonWhitelisted` nedeniyle 400 döner).
 */
export class CreateOrderItemDto {
  @ApiProperty({
    description: 'Satılan ürün varyantının (50cc / 55cc / 100cc) UUID kimliği.',
    format: 'uuid',
    example: '2c3d4e5f-6a7b-48c9-ad1e-2f3a4b5c6d7e',
  })
  @IsUUID('4', { message: 'Geçerli bir ürün varyantı kimliği (UUID) giriniz.' })
  productVariantId!: string;

  @ApiProperty({
    description: 'Adet (1–100).',
    example: 1,
    minimum: 1,
    maximum: 100,
  })
  @Type(() => Number)
  @IsInt({ message: 'Adet tam sayı olmalıdır.' })
  @Min(1, { message: 'Adet en az 1 olmalıdır.' })
  @Max(100, { message: 'Adet en fazla 100 olabilir.' })
  quantity!: number;

  @ApiPropertyOptional({
    description:
      'Hediye amaçlı mı? Hediye kalemleri müşterinin koku profilini kirletmez (`is_gift`).',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isGift alanı boolean (true/false) olmalıdır.' })
  isGift?: boolean;

  @ApiPropertyOptional({
    description:
      'Hediye alınan kişi notu (ör. "Eşi", "Kardeşi"). Yalnızca `isGift: true` ise gönderilebilir.',
    example: 'Eşi',
    maxLength: 120,
    nullable: true,
  })
  @IsOptional()
  @Transform(trimToNullable)
  @ValidateIf((_object, value) => value !== null && value !== undefined)
  @IsString({ message: 'Hediye alıcı notu metin olmalıdır.' })
  @MaxLength(120, { message: 'Hediye alıcı notu en fazla 120 karakter olabilir.' })
  giftRecipient?: string | null;
}

export class CreateOrderDto {
  @ApiProperty({
    description: 'Siparişi veren müşterinin UUID kimliği (silinmiş/anonimleştirilmiş olamaz).',
    format: 'uuid',
    example: '9e6f9c74-1c23-4b88-a831-3b7e5c218a90',
  })
  @IsUUID('4', { message: 'Geçerli bir müşteri kimliği (UUID) giriniz.' })
  customerId!: string;

  @ApiProperty({
    description: 'Sipariş kalemleri (en az 1, en fazla 30). Aynı varyant tekrar edemez.',
    type: () => [CreateOrderItemDto],
    example: [
      { productVariantId: '2c3d4e5f-6a7b-48c9-ad1e-2f3a4b5c6d7e', quantity: 1 },
      {
        productVariantId: '3d4e5f6a-7b8c-49da-be2f-3a4b5c6d7e8f',
        quantity: 2,
        isGift: true,
        giftRecipient: 'Kardeşi',
      },
    ],
  })
  @IsArray({ message: 'Sipariş kalemleri dizi olmalıdır.' })
  @ArrayMinSize(1, { message: 'Siparişte en az 1 kalem bulunmalıdır.' })
  @ArrayMaxSize(30, { message: 'Siparişte en fazla 30 kalem olabilir.' })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];

  @ApiPropertyOptional({
    description: 'Satış / iletişim kanalı.',
    enum: [...CONTACT_CHANNELS],
    enumName: 'ContactChannel',
    example: 'IN_STORE',
    default: 'IN_STORE',
  })
  @IsOptional()
  @IsIn(CONTACT_CHANNELS, { message: 'Geçersiz satış kanalı.' })
  channel?: ContactChannel;

  @ApiPropertyOptional({
    description: 'Ödeme yöntemi.',
    enum: [...PAYMENT_METHODS],
    enumName: 'PaymentMethod',
    example: 'CARD',
    default: 'CASH',
  })
  @IsOptional()
  @IsIn(PAYMENT_METHODS, { message: 'Geçersiz ödeme yöntemi.' })
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({
    description: 'İndirim tutarı (TL, en fazla 2 ondalık). Ara toplamı aşamaz.',
    example: 50,
    default: 0,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'İndirim tutarı en fazla 2 ondalık basamaklı geçerli bir sayı olmalıdır.' },
  )
  @Min(0, { message: 'İndirim tutarı negatif olamaz.' })
  @Max(99_999_999.99, { message: 'İndirim tutarı üst sınırı aşıyor.' })
  discountAmount?: number;

  @ApiPropertyOptional({
    description:
      'Siparişe özel kısa servis notu (KVKK: özel nitelikli kişisel veri yazılmamalıdır).',
    example: 'Hediye paketi yapılacak.',
    maxLength: 1000,
    nullable: true,
  })
  @IsOptional()
  @Transform(trimToNullable)
  @ValidateIf((_object, value) => value !== null && value !== undefined)
  @IsString({ message: 'Sipariş notu metin olmalıdır.' })
  @MaxLength(1000, { message: 'Sipariş notu en fazla 1000 karakter olabilir.' })
  orderNote?: string | null;

  @ApiPropertyOptional({
    description:
      'Stoğu yetersiz kalemlerin **Eksik Ürün** (`MISSING`) olarak kaydedilmesine izin verir. ' +
      '`false` (varsayılan) ise stok yetersizliğinde sipariş 409 ile reddedilir.',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'allowMissing alanı boolean (true/false) olmalıdır.' })
  allowMissing?: boolean;
}
