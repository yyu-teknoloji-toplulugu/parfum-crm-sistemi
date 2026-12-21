import type {
  BottleSizeMl,
  CatalogFragranceFamily,
  PackagingType,
  ProductGender,
  ProductSeriesType,
} from '@parfum-crm/shared';
import { apiRequest } from '@/lib/api-client';

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  volumeMl: BottleSizeMl | number;
  packagingType: PackagingType;
  unitPrice: number;
  stockQuantity: number;
  minStockThreshold: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  code: string;
  gender: ProductGender;
  seriesType: ProductSeriesType;
  fragranceFamily: CatalogFragranceFamily | string;
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  allNotesNormalized: string[];
  isActive: boolean;
  variants: ProductVariant[];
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

export interface PaginatedProductsResponse {
  data: Product[];
  meta: PaginationMeta;
}

export interface ProductsQueryParams {
  page?: number;
  limit?: number;
  q?: string;
  code?: string;
  gender?: ProductGender;
  seriesType?: ProductSeriesType;
  fragranceFamily?: CatalogFragranceFamily;
  notes?: string;
  volumeMl?: BottleSizeMl;
  lowStockOnly?: boolean;
  outOfStockOnly?: boolean;
  includeInactive?: boolean;
}

export interface CreateProductVariantPayload {
  volumeMl: BottleSizeMl;
  packagingType?: PackagingType;
  unitPrice: number;
  stockQuantity?: number;
  minStockThreshold?: number;
  sku?: string;
}

export interface UpdateProductVariantPayload {
  unitPrice?: number;
  stockQuantity?: number;
  minStockThreshold?: number;
  sku?: string;
  isActive?: boolean;
}

export interface CreateProductPayload {
  code: string;
  gender: ProductGender;
  seriesType?: ProductSeriesType;
  fragranceFamily: CatalogFragranceFamily;
  topNotes?: string[];
  middleNotes?: string[];
  baseNotes?: string[];
  variants?: CreateProductVariantPayload[];
}

export interface UpdateProductPayload {
  code?: string;
  gender?: ProductGender;
  seriesType?: ProductSeriesType;
  fragranceFamily?: CatalogFragranceFamily;
  topNotes?: string[];
  middleNotes?: string[];
  baseNotes?: string[];
  isActive?: boolean;
}

const TRY_CURRENCY_FORMATTER = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatTryPrice(amount: number): string {
  return TRY_CURRENCY_FORMATTER.format(amount);
}

export function parseNotesInput(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function joinNotesInput(notes: ReadonlyArray<string>): string {
  return notes.join(', ');
}

export function buildProductsSearchParams(
  filters: ProductsQueryParams,
): Record<string, string> {
  const params: Record<string, string> = {};

  if (filters.page !== undefined) {
    params.page = String(filters.page);
  }
  if (filters.limit !== undefined) {
    params.limit = String(filters.limit);
  }
  if (filters.q && filters.q.trim().length > 0) {
    params.q = filters.q.trim();
  }
  if (filters.code && filters.code.trim().length > 0) {
    params.code = filters.code.trim().toUpperCase();
  }
  if (filters.gender) {
    params.gender = filters.gender;
  }
  if (filters.seriesType) {
    params.seriesType = filters.seriesType;
  }
  if (filters.fragranceFamily) {
    params.fragranceFamily = filters.fragranceFamily;
  }
  if (filters.notes && filters.notes.trim().length > 0) {
    const cleaned = parseNotesInput(filters.notes).join(',');
    if (cleaned.length > 0) {
      params.notes = cleaned;
    }
  }
  if (filters.volumeMl !== undefined) {
    params.volumeMl = String(filters.volumeMl);
  }
  if (filters.lowStockOnly) {
    params.lowStockOnly = 'true';
  }
  if (filters.outOfStockOnly) {
    params.outOfStockOnly = 'true';
  }
  if (filters.includeInactive) {
    params.includeInactive = 'true';
  }

  return params;
}

export const productsApi = {
  list(filters: ProductsQueryParams = {}): Promise<PaginatedProductsResponse> {
    return apiRequest<PaginatedProductsResponse>('/api/products', {
      params: buildProductsSearchParams({
        page: 1,
        limit: 250,
        ...filters,
      }),
    });
  },

  create(payload: CreateProductPayload): Promise<Product> {
    return apiRequest<Product>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(productId: string, payload: UpdateProductPayload): Promise<Product> {
    return apiRequest<Product>(`/api/products/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deactivate(productId: string): Promise<Product> {
    return apiRequest<Product>(`/api/products/${productId}`, {
      method: 'DELETE',
    });
  },

  addVariant(
    productId: string,
    payload: CreateProductVariantPayload,
  ): Promise<ProductVariant> {
    return apiRequest<ProductVariant>(`/api/products/${productId}/variants`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateVariant(
    productId: string,
    variantId: string,
    payload: UpdateProductVariantPayload,
  ): Promise<ProductVariant> {
    return apiRequest<ProductVariant>(
      `/api/products/${productId}/variants/${variantId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  deactivateVariant(
    productId: string,
    variantId: string,
  ): Promise<ProductVariant> {
    return apiRequest<ProductVariant>(
      `/api/products/${productId}/variants/${variantId}`,
      {
        method: 'DELETE',
      },
    );
  },
};
