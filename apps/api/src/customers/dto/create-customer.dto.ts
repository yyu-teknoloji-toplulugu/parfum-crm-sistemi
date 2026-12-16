import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
} from 'class-validator';
import { normalizeTrPhone } from '../../common/utils/phone.util';
import { normalizeTrStringArray } from '../../common/utils/tr-search.util';

const INVALID_PHONE_SENTINEL = '__INVALID_TR_PHONE__';

const trimCollapseSpaces = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;

const transformPhoneToCanonical = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return INVALID_PHONE_SENTINEL;
  }
  return normalizeTrPhone(value) ?? INVALID_PHONE_SENTINEL;
};

const transformNormalizedArray = ({ value }: { value: unknown }): unknown => {
  if (!Array.isArray(value)) {
    return value;
  }
  if (!value.every((item) => typeof item === 'string' && item.trim().length <= 64)) {
    return value;
  }
  return normalizeTrStringArray(value as string[]);
};

const transformOptionalNote = ({ value }: { value: unknown }): unknown => {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return value;
};

export class CreateCustomerDto {
  @ApiProperty({
    description: 'Müşteri ad ve soyadı (2–120 karakter).',
    example: 'Ayşe Yılmaz',
    minLength: 2,
    maxLength: 120,
  })
  @Transform(trimCollapseSpaces)
  @IsString({ message: 'Müşteri adı metin olmalıdır.' })
  @MinLength(2, { message: 'Müşteri adı en az 2 karakter olmalıdır.' })
  @MaxLength(120, { message: 'Müşteri adı en fazla 120 karakter olabilir.' })
  fullName!: string;

  @ApiProperty({
    description:
      'Türkiye cep telefonu numarası. Boşluklu veya +90 önekli girişler otomatik olarak 05xxxxxxxxx formatına normalize edilir.',
    example: '05000091234',
    pattern: '^05\\d{9}$',
  })
  @Transform(transformPhoneToCanonical)
  @IsString({ message: 'Telefon numarası metin olmalıdır.' })
  @Matches(TR_MOBILE_PHONE_REGEX, {
    message: 'Geçerli bir Türkiye cep telefonu numarası giriniz (örnek: 05xxxxxxxxx).',
  })
  phone!: string;

  @ApiPropertyOptional({
    description: 'Müşterinin birincil iletişim kanalı.',
    enum: [...CONTACT_CHANNELS],
    enumName: 'ContactChannel',
    example: 'WHATSAPP',
    default: 'IN_STORE',
  })
  @IsOptional()
  @IsIn(CONTACT_CHANNELS, { message: 'Geçersiz iletişim kanalı seçildi.' })
  contactChannel?: ContactChannel;

  @ApiPropertyOptional({
    description:
      'Müşterinin sevdiği koku aileleri (Türkçe veya normalize yazım kabul edilir, küçük harfe normalize edilir).',
    type: [String],
    example: ['ciceksi', 'oryantal'],
  })
  @IsOptional()
  @Transform(transformNormalizedArray)
  @IsArray({ message: 'Tercih edilen koku aileleri dizi olmalıdır.' })
  @ArrayMaxSize(8, { message: 'En fazla 8 koku ailesi seçilebilir.' })
  @IsIn(NORMALIZED_FRAGRANCE_FAMILIES, {
    each: true,
    message:
      'Koku ailesi yalnızca şunlardan biri olabilir: odunsu, ciceksi, oryantal, ferah, baharatli, meyveli, turuncgil, aromatik.',
  })
  preferredFamilies?: string[];

  @ApiPropertyOptional({
    description: 'Müşterinin sevdiği koku notaları (otomatik Türkçe-normalize edilir).',
    type: [String],
    example: ['vanilya', 'yasemin', 'bergamot'],
  })
  @IsOptional()
  @Transform(transformNormalizedArray)
  @IsArray({ message: 'Tercih edilen koku notaları dizi olmalıdır.' })
  @ArrayMaxSize(25, { message: 'En fazla 25 koku notası eklenebilir.' })
  @IsString({ each: true, message: 'Her bir koku notası metin olmalıdır.' })
  @MaxLength(64, { each: true, message: 'Koku notası en fazla 64 karakter olabilir.' })
  preferredNotes?: string[];

  @ApiPropertyOptional({
    description:
      'Sadakat ve koku tercihi servis notu (KVKK: özel nitelikli kişisel veri yazılmamalıdır).',
    example: 'Genellikle 100cc çiçeksi ve vanilya bazlı parfümleri tercih ediyor.',
    maxLength: 1000,
    nullable: true,
  })
  @IsOptional()
  @Transform(transformOptionalNote)
  @IsString({ message: 'Servis notu metin olmalıdır.' })
  @MaxLength(1000, { message: 'Servis notu en fazla 1000 karakter olabilir.' })
  loyaltyNote?: string | null;

  @ApiPropertyOptional({
    description: 'KVKK aydınlatma ve iletişim onayı verildi mi?',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'KVKK onay alanı boolean (true/false) olmalıdır.' })
  kvkkConsent?: boolean;
}
