import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  CONTACT_CHANNELS,
  type ContactChannel,
  NORMALIZED_FRAGRANCE_FAMILIES,
  TR_MOBILE_PHONE_REGEX,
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
  MinLength,
  ValidateIf,
} from 'class-validator';
import { normalizeTrPhone } from '../../common/utils/phone.util';
import { normalizeTrStringArray } from '../../common/utils/tr-search.util';

const INVALID_PHONE_SENTINEL = '__INVALID_TR_PHONE__';

export class UpdateCustomerDto {
  @ApiPropertyOptional({
    description: 'Güncel müşteri ad ve soyadı.',
    example: 'Ayşe Yılmaz',
    minLength: 2,
    maxLength: 120,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString({ message: 'Müşteri adı metin olmalıdır.' })
  @MinLength(2, { message: 'Müşteri adı en az 2 karakter olmalıdır.' })
  @MaxLength(120, { message: 'Müşteri adı en fazla 120 karakter olabilir.' })
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Güncel Türkiye cep telefonu numarası (05xxxxxxxxx olarak normalize edilir).',
    example: '05000091234',
    pattern: '^05\\d{9}$',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined) {
      return undefined;
    }
    if (typeof value !== 'string') {
      return INVALID_PHONE_SENTINEL;
    }
    return normalizeTrPhone(value) ?? INVALID_PHONE_SENTINEL;
  })
  @IsString({ message: 'Telefon numarası metin olmalıdır.' })
  @Matches(TR_MOBILE_PHONE_REGEX, {
    message: 'Geçerli bir Türkiye cep telefonu numarası giriniz (örnek: 05xxxxxxxxx).',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Müşterinin birincil iletişim kanalı.',
    enum: [...CONTACT_CHANNELS],
    enumName: 'ContactChannel',
    example: 'INSTAGRAM',
  })
  @IsOptional()
  @IsIn(CONTACT_CHANNELS, { message: 'Geçersiz iletişim kanalı seçildi.' })
  contactChannel?: ContactChannel;

  @ApiPropertyOptional({
    description: 'Sevdiği koku aileleri listesi (tam liste güncellemesi).',
    type: [String],
    example: ['odunsu', 'baharatli'],
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined || !Array.isArray(value)) {
      return value;
    }
    if (!value.every((item) => typeof item === 'string' && item.trim().length <= 64)) {
      return value;
    }
    return normalizeTrStringArray(value as string[]);
  })
  @IsArray({ message: 'Tercih edilen koku aileleri dizi olmalıdır.' })
  @ArrayMaxSize(8, { message: 'En fazla 8 koku ailesi seçilebilir.' })
  @IsIn(NORMALIZED_FRAGRANCE_FAMILIES, {
    each: true,
    message:
      'Koku ailesi yalnızca şunlardan biri olabilir: odunsu, ciceksi, oryantal, ferah, baharatli, meyveli, turuncgil, aromatik.',
  })
  preferredFamilies?: string[];

  @ApiPropertyOptional({
    description: 'Sevdiği koku notaları listesi (tam liste güncellemesi).',
    type: [String],
    example: ['vanilya', 'oud', 'sedir'],
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined || !Array.isArray(value)) {
      return value;
    }
    if (!value.every((item) => typeof item === 'string' && item.trim().length <= 64)) {
      return value;
    }
    return normalizeTrStringArray(value as string[]);
  })
  @IsArray({ message: 'Tercih edilen koku notaları dizi olmalıdır.' })
  @ArrayMaxSize(25, { message: 'En fazla 25 koku notası eklenebilir.' })
  @IsString({ each: true, message: 'Her bir koku notası metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Koku notası en fazla 64 karakter olabilir.' })
  preferredNotes?: string[];

  @ApiPropertyOptional({
    description: 'Servis notu (`null` veya boş metin gönderilirse not temizlenir).',
    example: '100cc şişe tercih ediyor, ağır baharatlı kokuları sevmiyor.',
    maxLength: 1000,
    nullable: true,
  })
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === null) {
      return value;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    }
    return value;
  })
  @ValidateIf((_obj, value) => value !== undefined && value !== null)
  @IsString({ message: 'Servis notu metin olmalıdır.' })
  @MaxLength(1000, { message: 'Servis notu en fazla 1000 karakter olabilir.' })
  loyaltyNote?: string | null;

  @ApiPropertyOptional({
    description: 'KVKK onay durumu (`true` gönderilirse onay zamanı kaydedilir, `false` ise kaldırılır).',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'KVKK onay alanı boolean (true/false) olmalıdır.' })
  kvkkConsent?: boolean;
}
