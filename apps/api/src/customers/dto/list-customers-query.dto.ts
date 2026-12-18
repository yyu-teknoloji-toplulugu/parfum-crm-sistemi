import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  CONTACT_CHANNELS,
  type ContactChannel,
  DP_PRODUCT_CODE_REGEX,
  NORMALIZED_FRAGRANCE_FAMILIES,
} from '@parfum-crm/shared';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { transformOptionalBoolean } from '../../common/transformers/query.transformers';
import { normalizeTrSearch } from '../../common/utils/tr-search.util';

export class ListCustomersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description:
      'Kasa hızlı arama metni: telefon son 4 hane ("5432"), kısmi telefon veya Türkçe karakter duyarsız isim ("oguz" / "Oğuz").',
    example: '5432',
    maxLength: 80,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Arama metni metin olmalıdır.' })
  @MaxLength(80, { message: 'Arama metni en fazla 80 karakter olabilir.' })
  q?: string;

  @ApiPropertyOptional({
    description: 'İletişim kanalına göre filtrele.',
    enum: [...CONTACT_CHANNELS],
    enumName: 'ContactChannel',
    example: 'WHATSAPP',
  })
  @IsOptional()
  @IsIn(CONTACT_CHANNELS, { message: 'Geçersiz iletişim kanalı filtresi.' })
  contactChannel?: ContactChannel;

  @ApiPropertyOptional({
    description: 'Müşterinin tercih ettiği koku ailesine göre filtrele (ör. "Çiçeksi" veya "ciceksi").',
    example: 'ciceksi',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? normalizeTrSearch(value) : undefined,
  )
  @IsIn(NORMALIZED_FRAGRANCE_FAMILIES, {
    message:
      'Koku ailesi filtresi yalnızca şunlardan biri olabilir: odunsu, ciceksi, oryantal, ferah, baharatli, meyveli, turuncgil, aromatik.',
  })
  preferredFamily?: string;

  @ApiPropertyOptional({
    description: 'Müşterinin tercih ettiği koku notasına göre filtrele (ör. "Vanilya" veya "vanilya").',
    example: 'vanilya',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? normalizeTrSearch(value) : undefined,
  )
  @IsString({ message: 'Nota filtresi metin olmalıdır.' })
  @MaxLength(64, { message: 'Nota filtresi en fazla 64 karakter olabilir.' })
  preferredNote?: string;

  @ApiPropertyOptional({
    description: 'Belirli bir D&P parfüm kodunu (ör. "A10", "U-C4") daha önce satın almış müşteriler.',
    example: 'A10',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim().toUpperCase() : undefined,
  )
  @Matches(DP_PRODUCT_CODE_REGEX, {
    message: 'Geçersiz D&P ürün kodu formatı (örnek: A10, C20, U-C4, U-TY11).',
  })
  productCode?: string;

  @ApiPropertyOptional({
    description:
      'Pasif / geri kazanım filtresi: en az 1 siparişi olup son X gündür alışveriş yapmayan müşteriler (ör. 90 = son 3 aydır gelmeyenler).',
    example: 90,
    minimum: 1,
    maximum: 3650,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Pasif gün sayısı tam sayı olmalıdır.' })
  @Min(1, { message: 'Pasif gün sayısı en az 1 olmalıdır.' })
  @Max(3650, { message: 'Pasif gün sayısı en fazla 3650 olabilir.' })
  passiveDays?: number;

  @ApiPropertyOptional({
    description: 'Yalnızca eksik ürün (`MISSING_ITEM`) bekleyen siparişi olan müşterileri getir.',
    example: true,
  })
  @IsOptional()
  @Transform(transformOptionalBoolean)
  @IsBoolean({ message: 'hasMissingItems alanı boolean (true/false) olmalıdır.' })
  hasMissingItems?: boolean;
}
