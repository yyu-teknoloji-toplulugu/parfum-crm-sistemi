import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaginationQueryDto {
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
    description: 'Sayfa başına kayıt sayısı (en fazla 100).',
    example: 20,
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Sayfa boyutu tam sayı olmalıdır.' })
  @Min(1, { message: 'Sayfa boyutu en az 1 olmalıdır.' })
  @Max(100, { message: 'Sayfa boyutu en fazla 100 olabilir.' })
  limit: number = 20;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1, description: 'Mevcut sayfa numarası' })
  page!: number;

  @ApiProperty({ example: 20, description: 'Sayfa başına maksimum kayıt' })
  limit!: number;

  @ApiProperty({ example: 204, description: 'Filtreye uyan toplam kayıt sayısı' })
  total!: number;

  @ApiProperty({ example: 11, description: 'Toplam sayfa sayısı' })
  totalPages!: number;

  @ApiProperty({ example: true, description: 'Sonraki sayfa var mı?' })
  hasNextPage!: boolean;

  @ApiProperty({ example: false, description: 'Önceki sayfa var mı?' })
  hasPreviousPage!: boolean;
}

export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMetaDto {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: totalPages > 0 && page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}
