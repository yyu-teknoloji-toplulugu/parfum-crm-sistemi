import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  BOTTLE_SIZES_ML,
  type BottleSizeMl,
  NORMALIZED_FRAGRANCE_FAMILIES,
} from '@parfum-crm/shared';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { normalizeTrSearch } from '../../common/utils/tr-search.util';

/** Harf (Türkçe dahil), rakam, boşluk ve yaygın telefon/kod ayraçları dışında karakter reddedilir. */
const SAFE_SEARCH_TEXT_REGEX = /^[\p{L}\p{N}\s\-+().#]+$/u;
const SAFE_NOTE_REGEX = /^[\p{L}\p{N}\s\-.]+$/u;

const trimToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? (value.trim().length > 0 ? value.trim() : undefined) : value;

export class SearchOrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description:
      'Tek kutu arama: **müşteri adı** (Türkçe karakter duyarsız: "oguz" → "Oğuz"), ' +
      '**telefon son 4 hane** ("5432") / kısmi telefon veya **D&P ürün kodu** ("A10", "U-C4").',
    example: '5432',
    maxLength: 80,
  })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'Arama metni metin olmalıdır.' })
  @MaxLength(80, { message: 'Arama metni en fazla 80 karakter olabilir.' })
  @Matches(SAFE_SEARCH_TEXT_REGEX, {
    message: 'Arama metni yalnızca harf, rakam, boşluk ve - + ( ) . # karakterlerini içerebilir.',
  })
  q?: string;

  @ApiPropertyOptional({
    description:
      'Koku ailesi (Türkçe veya aksansız yazım): odunsu, ciceksi, oryantal, ferah, baharatli, meyveli, turuncgil, aromatik.',
    example: 'ciceksi',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? normalizeTrSearch(value) : undefined,
  )
  @IsIn(NORMALIZED_FRAGRANCE_FAMILIES, {
    message:
      'Koku ailesi şunlardan biri olmalıdır: odunsu, ciceksi, oryantal, ferah, baharatli, meyveli, turuncgil, aromatik.',
  })
  scentFamily?: string;

  @ApiPropertyOptional({
    description: 'Koku notası (Türkçe-normalize eşleşir): "vanilya", "Oud", "sedir ağacı".',
    example: 'vanilya',
    maxLength: 64,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? normalizeTrSearch(value) : undefined,
  )
  @IsString({ message: 'Nota filtresi metin olmalıdır.' })
  @MaxLength(64, { message: 'Nota filtresi en fazla 64 karakter olabilir.' })
  @Matches(SAFE_NOTE_REGEX, {
    message: 'Nota filtresi yalnızca harf, rakam, boşluk, tire ve nokta içerebilir.',
  })
  note?: string;

  @ApiPropertyOptional({
    description: 'Şişe hacmi (cc / ml): yalnızca 50, 55 veya 100.',
    enum: [...BOTTLE_SIZES_ML],
    example: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Hacim filtresi tam sayı olmalıdır.' })
  @IsIn(BOTTLE_SIZES_ML, { message: 'Hacim filtresi yalnızca 50, 55 veya 100 olabilir.' })
  ml?: BottleSizeMl;

  @ApiPropertyOptional({
    description:
      'Başlangıç tarihi (dahil). `YYYY-MM-DD` (Türkiye saati 00:00) veya tam ISO 8601 tarih-saat.',
    example: '2026-11-01',
  })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsISO8601({ strict: true, strictSeparator: true }, { message: 'fromDate geçerli bir ISO 8601 tarihi olmalıdır.' })
  @MaxLength(40, { message: 'fromDate çok uzun.' })
  fromDate?: string;

  @ApiPropertyOptional({
    description:
      'Bitiş tarihi (dahil). `YYYY-MM-DD` verilirse o günün sonuna kadar (Türkiye saati) kapsar.',
    example: '2026-12-15',
  })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsISO8601({ strict: true, strictSeparator: true }, { message: 'toDate geçerli bir ISO 8601 tarihi olmalıdır.' })
  @MaxLength(40, { message: 'toDate çok uzun.' })
  toDate?: string;

  @ApiPropertyOptional({
    description: 'Müşterinin toplam (tamamlanan/eksik) sipariş sayısı en az bu kadar olsun.',
    example: 3,
    minimum: 1,
    maximum: 10000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'minOrders tam sayı olmalıdır.' })
  @Min(1, { message: 'minOrders en az 1 olmalıdır.' })
  @Max(10000, { message: 'minOrders en fazla 10000 olabilir.' })
  minOrders?: number;
}
