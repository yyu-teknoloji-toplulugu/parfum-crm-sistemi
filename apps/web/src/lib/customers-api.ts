import { apiRequest } from './api-client';

import type {
  ContactChannel,
  ItemFulfillmentStatus,
  OrderStatus,
  PaymentMethod,
  PackagingType,
  ProductGender,
  ProductSeriesType,
} from '@parfum-crm/shared';

// -----------------------------------------------------
// API response types
// -----------------------------------------------------

export interface CustomerLastOrderSummary {
  orderId: string;
  orderNumber: string;
  orderedAt: string;
  status: OrderStatus;
  channel: ContactChannel;
  totalAmount: number;
  itemsPreview: string[];
}

export interface Customer {
  id: string;
  fullName: string;
  maskedPhone: string;
  contactChannel: ContactChannel;
  preferredFamilies: string[];
  preferredNotes: string[];
  loyaltyNote: string | null;
  kvkkConsentAt: string | null;
  lastOrderAt: string | null;
  totalOrdersCount: number;
  hasMissingItems: boolean;
  lastOrderSummary: CustomerLastOrderSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedCustomers {
  data: Customer[];
  meta: PaginationMeta;
}

export interface CustomerRecentOrderItem {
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

export interface CustomerRecentOrder {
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
  items: CustomerRecentOrderItem[];
}

export interface CustomerDetail extends Customer {
  missingOrdersCount: number;
  purchasedTopFamilies: string[];
  recentOrders: CustomerRecentOrder[];
}

// -----------------------------------------------------
// Request types
// -----------------------------------------------------

export interface CustomerQuery {
  q?: string;
  contactChannel?: ContactChannel;
  preferredFamily?: string;
  preferredNote?: string;
  productCode?: string;
  passiveDays?: number;
  hasMissingItems?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateCustomerInput {
  fullName: string;
  phone: string;
  contactChannel?: ContactChannel;
  preferredFamilies?: string[];
  preferredNotes?: string[];
  loyaltyNote?: string | null;
  kvkkConsent?: boolean;
}

export type UpdateCustomerInput = Partial<CreateCustomerInput>;

export type PhoneRevealReason =
  | 'PHONE_CALL'
  | 'WHATSAPP_FOLLOWUP'
  | 'MISSING_ITEM_NOTICE'
  | 'ORDER_CONFIRMATION'
  | 'OTHER';

export interface RevealCustomerPhoneResponse {
  customerId: string;
  phone: string;
  maskedPhone: string;
  autoMaskAfterSeconds: number;
}

export interface AnonymizeCustomerResponse {
  customerId: string;
  anonymized: boolean;
  anonymizedAt: string;
}

// -----------------------------------------------------
// Query parameter helper
// -----------------------------------------------------

function toQueryParams(
  query: CustomerQuery,
): Record<string, string> {
  const params: Record<string, string> = {};

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params[key] = String(value);
    }
  });

  return params;
}

// -----------------------------------------------------
// Customer API
// -----------------------------------------------------

export const customersApi = {
  list(query: CustomerQuery = {}): Promise<PaginatedCustomers> {
    return apiRequest<PaginatedCustomers>('/api/customers', {
      method: 'GET',
      params: toQueryParams(query),
    });
  },

  getById(id: string): Promise<CustomerDetail> {
    return apiRequest<CustomerDetail>(`/api/customers/${id}`);
  },

  create(input: CreateCustomerInput): Promise<Customer> {
    return apiRequest<Customer>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  update(
    id: string,
    input: UpdateCustomerInput,
  ): Promise<Customer> {
    return apiRequest<Customer>(`/api/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  revealPhone(
    id: string,
    reason: PhoneRevealReason = 'PHONE_CALL',
  ): Promise<RevealCustomerPhoneResponse> {
    return apiRequest<RevealCustomerPhoneResponse>(
      `/api/customers/${id}/reveal-phone`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    );
  },

  anonymize(id: string): Promise<AnonymizeCustomerResponse> {
    return apiRequest<AnonymizeCustomerResponse>(
      `/api/customers/${id}`,
      {
        method: 'DELETE',
      },
    );
  },
};