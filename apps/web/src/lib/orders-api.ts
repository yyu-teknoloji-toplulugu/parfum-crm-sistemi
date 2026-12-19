import { apiRequest } from './api-client';

import type {
  ContactChannel,
  ItemFulfillmentStatus,
  OrderStatus,
  PackagingType,
  PaymentMethod,
  ProductGender,
  ProductSeriesType,
} from '@parfum-crm/shared';

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  volumeMl: number;
  packagingType: PackagingType;
  unitPrice: number;
  stockQuantity: number;
  minStockThreshold: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
  isActive: boolean;
}

export interface CatalogProduct {
  id: string;
  code: string;
  gender: ProductGender;
  seriesType: ProductSeriesType;
  fragranceFamily: string;
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  allNotesNormalized: string[];
  isActive: boolean;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedProducts {
  data: CatalogProduct[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface CreateOrderItemInput {
  productVariantId: string;
  quantity: number;
  isGift?: boolean;
  giftRecipient?: string | null;
}

export interface CreateOrderInput {
  customerId: string;
  items: CreateOrderItemInput[];
  channel?: ContactChannel;
  paymentMethod?: PaymentMethod;
  discountAmount?: number;
  orderNote?: string | null;
  allowMissing?: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  productVariantId: string;
  productCode: string;
  gender: ProductGender;
  seriesType: ProductSeriesType;
  fragranceFamily: string;
  volumeMl: number;
  packagingType: PackagingType;
  quantity: number;
  unitPriceSnapshot: number;
  lineTotal: number;
  fulfillmentStatus: ItemFulfillmentStatus;
  fulfilledAt: string | null;
  isGift: boolean;
  giftRecipient: string | null;
}

export interface OrderCustomer {
  id: string;
  fullName: string;
  maskedPhone: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  orderedAt: string;
  channel: ContactChannel;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  orderNote: string | null;
  staffName: string;
  items: OrderItem[];
  customer: OrderCustomer;
}

export interface OrderSearchQuery {
  q?: string;
  scentFamily?: string;
  note?: string;
  ml?: number;
  fromDate?: string;
  toDate?: string;
  minOrders?: number;
  page?: number;
  limit?: number;
}

export interface PaginatedOrders {
  data: Order[];
  meta: PaginatedProducts['meta'];
}

export interface CustomerTimeline {
  customer: OrderCustomer & {
    lastOrderAt: string | null;
    totalOrdersCount: number;
  };
  data: Omit<Order, 'customer'>[];
  meta: PaginatedProducts['meta'];
}

function toQueryParams(
  query: OrderSearchQuery,
): Record<string, string> {
  const params: Record<string, string> = {};

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      params[key] = String(value);
    }
  });

  return params;
}

export const catalogApi = {
  listAll(): Promise<PaginatedProducts> {
    return apiRequest<PaginatedProducts>('/api/products', {
      method: 'GET',
      params: {
        page: '1',
        limit: '250',
      },
    });
  },
};

export const ordersApi = {
  create(input: CreateOrderInput): Promise<Order> {
    return apiRequest<Order>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  search(query: OrderSearchQuery = {}): Promise<PaginatedOrders> {
    return apiRequest<PaginatedOrders>('/api/orders/search', {
      method: 'GET',
      params: toQueryParams(query),
    });
  },

  getById(id: string): Promise<Order> {
    return apiRequest<Order>(`/api/orders/${id}`);
  },

  getCustomerTimeline(
    customerId: string,
    page = 1,
    limit = 20,
  ): Promise<CustomerTimeline> {
    return apiRequest<CustomerTimeline>(
      `/api/customers/${customerId}/timeline`,
      {
        method: 'GET',
        params: {
          page: String(page),
          limit: String(limit),
        },
      },
    );
  },

  deliverMissingItem(
    orderId: string,
    itemId: string,
  ): Promise<Order> {
    return apiRequest<Order>(
      `/api/orders/${orderId}/items/${itemId}/deliver`,
      {
        method: 'PATCH',
      },
    );
  },
};
