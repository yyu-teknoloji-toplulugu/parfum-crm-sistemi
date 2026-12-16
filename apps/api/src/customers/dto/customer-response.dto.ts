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

export class CustomerLastOrderSummaryDto {
  @ApiProperty({ format: 'uuid', example: 'c42d8b21-7a91-4d3f-a9c2-4f9b0c7e1a12' })
  orderId!: string;

  @ApiProperty({ example: 'DP-2026-000142' })
  orderNumber!: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-14T15:40:00.000Z' })
  orderedAt!: Date;

  @ApiProperty({ enum: [...ORDER_STATUSES], enumName: 'OrderStatus', example: 'COMPLETED' })
  status!: OrderStatus;

  @ApiProperty({ enum: [...CONTACT_CHANNELS], enumName: 'ContactChannel', example: 'IN_STORE' })
  channel!: ContactChannel;

  @ApiProperty({ example: 900, description: 'Net sipariş tutarı (TL)' })
  totalAmount!: number;

  @ApiProperty({
    type: [String],
    example: ['A10 · 100cc', 'U-M5 · 55cc'],
    description: 'Son siparişteki parfüm kodları ve şişe hacimleri özeti',
  })
  itemsPreview!: string[];
}

export class CustomerListItemDto {
  @ApiProperty({ format: 'uuid', example: '9e6f9c74-1c23-4b88-a831-3b7e5c218a90' })
  id!: string;

  @ApiProperty({ example: 'Ayşe Yılmaz' })
  fullName!: string;

  @ApiProperty({
    example: '050 *** *** 5432',
    description: 'KVKK gereği maskelenmiş telefon numarası (açık telefon dönmez).',
  })
  maskedPhone!: string;

  @ApiProperty({ enum: [...CONTACT_CHANNELS], enumName: 'ContactChannel', example: 'WHATSAPP' })
  contactChannel!: ContactChannel;

  @ApiProperty({ type: [String], example: ['ciceksi', 'oryantal'] })
  preferredFamilies!: string[];

  @ApiProperty({ type: [String], example: ['vanilya', 'yasemin'] })
  preferredNotes!: string[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Genellikle 100cc çiçeksi kokuları tercih ediyor.',
  })
  loyaltyNote!: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true, example: '2026-08-18T14:00:00.000Z' })
  kvkkConsentAt!: Date | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true, example: '2026-12-14T15:40:00.000Z' })
  lastOrderAt!: Date | null;

  @ApiProperty({ example: 3 })
  totalOrdersCount!: number;

  @ApiProperty({
    example: false,
    description: 'Müşterinin tedarik bekleyen (`MISSING_ITEM`) siparişi var mı?',
  })
  hasMissingItems!: boolean;

  @ApiPropertyOptional({
    type: () => CustomerLastOrderSummaryDto,
    nullable: true,
    description: 'En son siparişin kasa tablosu için hızlı özeti',
  })
  lastOrderSummary!: CustomerLastOrderSummaryDto | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-06-10T11:20:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-14T15:40:00.000Z' })
  updatedAt!: Date;
}

export class PaginatedCustomersResponseDto {
  @ApiProperty({ type: () => [CustomerListItemDto] })
  data!: CustomerListItemDto[];

  @ApiProperty({ type: () => PaginationMetaDto })
  meta!: PaginationMetaDto;
}

export class CustomerRecentOrderItemDto {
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

  @ApiProperty({ example: 100, enum: [50, 55, 100] })
  volumeMl!: number;

  @ApiProperty({ enum: [...PACKAGING_TYPES], enumName: 'PackagingType', example: 'STANDARD' })
  packagingType!: PackagingType;

  @ApiProperty({ example: 1 })
  quantity!: number;

  @ApiProperty({ example: 900 })
  unitPriceSnapshot!: number;

  @ApiProperty({ example: 900 })
  lineTotal!: number;

  @ApiProperty({
    enum: [...ITEM_FULFILLMENT_STATUSES],
    enumName: 'ItemFulfillmentStatus',
    example: 'DELIVERED',
  })
  fulfillmentStatus!: ItemFulfillmentStatus;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true, example: '2026-12-14T15:40:00.000Z' })
  fulfilledAt!: Date | null;

  @ApiProperty({ example: false })
  isGift!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, example: null })
  giftRecipient!: string | null;
}

export class CustomerRecentOrderDto {
  @ApiProperty({ format: 'uuid', example: 'c42d8b21-7a91-4d3f-a9c2-4f9b0c7e1a12' })
  id!: string;

  @ApiProperty({ example: 'DP-2026-000142' })
  orderNumber!: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-14T15:40:00.000Z' })
  orderedAt!: Date;

  @ApiProperty({ enum: [...CONTACT_CHANNELS], enumName: 'ContactChannel', example: 'IN_STORE' })
  channel!: ContactChannel;

  @ApiProperty({ enum: [...ORDER_STATUSES], enumName: 'OrderStatus', example: 'COMPLETED' })
  status!: OrderStatus;

  @ApiProperty({ enum: [...PAYMENT_METHODS], enumName: 'PaymentMethod', example: 'CARD' })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ example: 950 })
  subtotalAmount!: number;

  @ApiProperty({ example: 50 })
  discountAmount!: number;

  @ApiProperty({ example: 900 })
  totalAmount!: number;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Hediye paketi yapıldı.' })
  orderNote!: string | null;

  @ApiProperty({ example: 'Test Kasa Personeli' })
  staffName!: string;

  @ApiProperty({ type: () => [CustomerRecentOrderItemDto] })
  items!: CustomerRecentOrderItemDto[];
}

export class CustomerDetailResponseDto extends CustomerListItemDto {
  @ApiProperty({
    example: 0,
    description: 'Müşterinin tedarik bekleyen (`MISSING_ITEM`) toplam sipariş sayısı',
  })
  missingOrdersCount!: number;

  @ApiProperty({
    type: [String],
    example: ['Çiçeksi', 'Oryantal'],
    description: 'Hediye olmayan geçmiş alışverişlerine göre en çok aldığı koku aileleri',
  })
  purchasedTopFamilies!: string[];

  @ApiProperty({
    type: () => [CustomerRecentOrderDto],
    description: 'Müşterinin en güncel 5 siparişinin zaman çizelgesi özeti',
  })
  recentOrders!: CustomerRecentOrderDto[];
}

export class RevealCustomerPhoneResponseDto {
  @ApiProperty({ format: 'uuid', example: '9e6f9c74-1c23-4b88-a831-3b7e5c218a90' })
  customerId!: string;

  @ApiProperty({
    example: '05000015432',
    description: 'Kanonik 05xxxxxxxxx formatında açık telefon (her erişim audit_logs tablosuna kaydedilir).',
  })
  phone!: string;

  @ApiProperty({ example: '050 *** *** 5432' })
  maskedPhone!: string;

  @ApiProperty({
    example: 10,
    description: 'Arayüzün açık numarayı otomatik yeniden maskelemesi önerilen süre (saniye).',
  })
  autoMaskAfterSeconds!: number;
}

export class AnonymizeCustomerResponseDto {
  @ApiProperty({ format: 'uuid', example: '9e6f9c74-1c23-4b88-a831-3b7e5c218a90' })
  customerId!: string;

  @ApiProperty({ example: true })
  anonymized!: boolean;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-16T21:45:00.000Z' })
  anonymizedAt!: Date;
}
