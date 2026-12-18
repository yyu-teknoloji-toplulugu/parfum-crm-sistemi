import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CONTACT_CHANNELS,
  type ContactChannel,
  ITEM_FULFILLMENT_STATUSES,
  type ItemFulfillmentStatus,
  ORDER_STATUSES,
  type OrderStatus,
  PACKAGING_TYPES,
  type PackagingType,
  PAYMENT_METHODS,
  type PaymentMethod,
  PRODUCT_GENDERS,
  type ProductGender,
  PRODUCT_SERIES_TYPES,
  type ProductSeriesType,
} from '@parfum-crm/shared';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';

export class OrderItemResponseDto {
  @ApiProperty({ format: 'uuid', example: '7c218a90-1c23-4b88-a831-3b7e5c9e6f9c' })
  id!: string;

  @ApiProperty({ format: 'uuid', example: '1b2c3d4e-5f6a-47b8-9c0d-1e2f3a4b5c6d' })
  productId!: string;

  @ApiProperty({ format: 'uuid', example: '2c3d4e5f-6a7b-48c9-ad1e-2f3a4b5c6d7e' })
  productVariantId!: string;

  @ApiProperty({ example: 'A10', description: 'D&P parfüm kodu' })
  productCode!: string;

  @ApiProperty({ enum: [...PRODUCT_GENDERS], enumName: 'ProductGender', example: 'WOMEN' })
  gender!: ProductGender;

  @ApiProperty({ enum: [...PRODUCT_SERIES_TYPES], enumName: 'ProductSeriesType', example: 'STANDARD' })
  seriesType!: ProductSeriesType;

  @ApiProperty({ example: 'Çiçeksi' })
  fragranceFamily!: string;

  @ApiProperty({ example: 100, enum: [50, 55, 100], description: 'Şişe hacmi (cc / ml)' })
  volumeMl!: number;

  @ApiProperty({ enum: [...PACKAGING_TYPES], enumName: 'PackagingType', example: 'STANDARD' })
  packagingType!: PackagingType;

  @ApiProperty({ example: 1 })
  quantity!: number;

  @ApiProperty({ example: 900, description: 'Satış anında sunucuda dondurulan birim fiyat (TL)' })
  unitPriceSnapshot!: number;

  @ApiProperty({ example: 900, description: 'Satır toplamı = adet × birim fiyat (TL)' })
  lineTotal!: number;

  @ApiProperty({
    enum: [...ITEM_FULFILLMENT_STATUSES],
    enumName: 'ItemFulfillmentStatus',
    example: 'DELIVERED',
  })
  fulfillmentStatus!: ItemFulfillmentStatus;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-12-18T15:40:00.000Z',
    description: 'Teslim zamanı (eksik ürün henüz teslim edilmediyse null)',
  })
  fulfilledAt!: Date | null;

  @ApiProperty({ example: false })
  isGift!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, example: null })
  giftRecipient!: string | null;
}

export class OrderBaseDto {
  @ApiProperty({ format: 'uuid', example: 'c42d8b21-7a91-4d3f-a9c2-4f9b0c7e1a12' })
  id!: string;

  @ApiProperty({ example: 'DP-2026-003601', description: 'İnsan okunabilir sipariş numarası' })
  orderNumber!: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-18T15:40:00.000Z' })
  orderedAt!: Date;

  @ApiProperty({ enum: [...CONTACT_CHANNELS], enumName: 'ContactChannel', example: 'IN_STORE' })
  channel!: ContactChannel;

  @ApiProperty({ enum: [...ORDER_STATUSES], enumName: 'OrderStatus', example: 'COMPLETED' })
  status!: OrderStatus;

  @ApiProperty({ enum: [...PAYMENT_METHODS], enumName: 'PaymentMethod', example: 'CARD' })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ example: 950, description: 'İndirim öncesi ara toplam (TL)' })
  subtotalAmount!: number;

  @ApiProperty({ example: 50, description: 'İndirim tutarı (TL)' })
  discountAmount!: number;

  @ApiProperty({ example: 900, description: 'Net tutar = ara toplam − indirim (TL)' })
  totalAmount!: number;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Hediye paketi yapılacak.' })
  orderNote!: string | null;

  @ApiProperty({ example: 'Test Kasa Personeli', description: 'Satışı giren personel' })
  staffName!: string;

  @ApiProperty({ type: () => [OrderItemResponseDto] })
  items!: OrderItemResponseDto[];
}

export class OrderCustomerSummaryDto {
  @ApiProperty({ format: 'uuid', example: '9e6f9c74-1c23-4b88-a831-3b7e5c218a90' })
  id!: string;

  @ApiProperty({ example: 'Ayşe Yılmaz' })
  fullName!: string;

  @ApiProperty({
    example: '050 *** *** 5432',
    description: 'KVKK gereği maskelenmiş telefon (açık telefon dönmez).',
  })
  maskedPhone!: string;
}

export class OrderResponseDto extends OrderBaseDto {
  @ApiProperty({ type: () => OrderCustomerSummaryDto })
  customer!: OrderCustomerSummaryDto;
}

export class PaginatedOrdersResponseDto {
  @ApiProperty({ type: () => [OrderResponseDto] })
  data!: OrderResponseDto[];

  @ApiProperty({ type: () => PaginationMetaDto })
  meta!: PaginationMetaDto;
}

export class TimelineCustomerDto extends OrderCustomerSummaryDto {
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-12-14T15:40:00.000Z',
  })
  lastOrderAt!: Date | null;

  @ApiProperty({ example: 6 })
  totalOrdersCount!: number;
}

export class CustomerTimelineResponseDto {
  @ApiProperty({ type: () => TimelineCustomerDto })
  customer!: TimelineCustomerDto;

  @ApiProperty({
    type: () => [OrderBaseDto],
    description: 'Siparişler en yeniden en eskiye sıralıdır (`ordered_at DESC`).',
  })
  data!: OrderBaseDto[];

  @ApiProperty({ type: () => PaginationMetaDto })
  meta!: PaginationMetaDto;
}
