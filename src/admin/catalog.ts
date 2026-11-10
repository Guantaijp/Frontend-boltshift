import { useEffect, useSyncExternalStore } from 'react';
import { apiErrorMessage } from '../config/apiClient';
import { adminClient as client, data } from './api';
import type { AdminProduct, ProductStatus, ProductType } from './data';

/**
 * Admin catalog: API calls plus small shared caches, so the product and category
 * lists load once and stay in sync across Products, Categories, Inventory,
 * Marketing and the Dashboard.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  icon: string;
  description: string;
  subcategories: string[];
  visible: boolean;
  featured: boolean;
  position: number;
  /** Number of products in it. */
  products: number;
}

export interface ProductOption { name: string; values: string[] }
export interface ProductVariant { key: string; price: number; stock: number; sku: string }

export type ServiceLocation = 'in_store' | 'at_customer' | 'online';
export interface TimeRange { start: string; end: string }
export interface BlockedDates { from: string; to: string; reason: string }

/** Booking setup for a service listing. weeklyHours: index 0 = Monday … 6 = Sunday. */
export interface ServiceSettings {
  durationMin: number;
  bufferMin: number;
  slotIntervalMin: number;
  capacity: number;
  location: ServiceLocation;
  locationDetails: string;
  weeklyHours: { ranges: TimeRange[] }[];
  blockedDates: BlockedDates[];
  minNoticeHours: number;
  maxAdvanceDays: number;
  cancellationHours: number;
  deposit: number | null;
  requiresApproval: boolean;
  providers: string[];
  instructions: string;
}

/** Nightly booking setup for a stay (BnB, apartment, cottage, guest room). */
export interface StaySettings {
  units: number;
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  checkInTime: string;
  checkOutTime: string;
  minNights: number;
  maxNights: number;
  minNoticeDays: number;
  maxAdvanceDays: number;
  weekendPrice: number | null;
  cleaningFee: number;
  guestsIncluded: number;
  extraGuestFee: number;
  deposit: number | null;
  cancellationDays: number;
  requiresApproval: boolean;
  address: string;
  amenities: string[];
  houseRules: string;
  instructions: string;
  blockedDates: BlockedDates[];
}

export interface ProductDetail extends AdminProduct {
  slug: string;
  barcode: string;
  description: string;
  images: string[];
  subcategory: string;
  vatIncluded: boolean;
  trackQuantity: boolean;
  allowBackorder: boolean;
  options: ProductOption[];
  variants: ProductVariant[];
  weightKg: number | null;
  dimensionsCm: { l: number | null; w: number | null; h: number | null } | null;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  placements: string[];
  service: ServiceSettings | null;
  stay: StaySettings | null;
  created: string;
}

export type ProductInput = Partial<Omit<ProductDetail,
  'id' | 'image' | 'category' | 'sold' | 'hasVariants' | 'updated' | 'created'>>;

export type CategoryInput = Partial<Pick<AdminCategory,
  'name' | 'slug' | 'icon' | 'description' | 'subcategories' | 'visible' | 'featured'>>;

export interface StockMovement {
  id: number;
  date: string;
  productId: number | null;
  product: string;
  sku: string;
  change: number;
  stockAfter: number;
  reason: string;
  note: string;
  by: string;
}

/** What the "Generate with AI" button sends: what the form knows so far. */
export interface AiDetailsInput {
  name: string;
  type: ProductType;
  categoryId: number | null;
  subcategory: string;
  brand: string;
  price: number | null;
  onSale: boolean;
  notes: string;
  description: string;
}

export interface AiDetails {
  description: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  /** null = none of the store's categories fits. */
  categoryId: number | null;
  category: string;
  subcategory: string;
  brand: string;
  options: ProductOption[];
  placements: string[];
  /** Products only (estimates). */
  weightKg?: number | null;
  dimensionsCm?: { l: number | null; w: number | null; h: number | null } | null;
  /** Services only. */
  instructions?: string;
  durationMin?: number;
  provider: string;
  model: string;
}

export type AiStatus = { available: true; provider: string; model: string } | { available: false; reason: string };

export interface ImportResult {
  created: number;
  updated: number;
  errors: { row: number; sku: string; message: string }[];
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const catalogApi = {
  listProducts: () => data(client.get<AdminProduct[]>('admin/products')),
  /** The SKU a new product gets if the field is left empty, e.g. "BS-MOB-1018". */
  skuSuggestion: (categoryId: number | null, type: ProductType) =>
    data(client.get<{ sku: string }>('admin/products/sku-suggestion', { params: { categoryId: categoryId ?? undefined, type } })),
  aiStatus: () => data(client.get<AiStatus>('admin/products/ai/status')),
  aiDetails: (body: AiDetailsInput) => data(client.post<AiDetails>('admin/products/ai/details', body)),
  getProduct: (id: number) => data(client.get<ProductDetail>(`admin/products/${id}`)),
  createProduct: (body: ProductInput) => data(client.post<ProductDetail>('admin/products', body)),
  updateProduct: (id: number, body: ProductInput) => data(client.patch<ProductDetail>(`admin/products/${id}`, body)),
  duplicateProduct: (id: number) => data(client.post<ProductDetail>(`admin/products/${id}/duplicate`)),
  deleteProducts: (ids: number[]) => data(client.post<{ deleted: number }>('admin/products/bulk/delete', { ids })),
  setProductStatus: (ids: number[], status: ProductStatus) =>
    data(client.post<{ updated: number }>('admin/products/bulk/status', { ids, status })),
  importProducts: (rows: Record<string, string>[]) => data(client.post<ImportResult>('admin/products/import', { rows })),

  listCategories: () => data(client.get<{ categories: AdminCategory[]; uncategorised: number }>('admin/categories')),
  createCategory: (body: CategoryInput) => data(client.post<AdminCategory>('admin/categories', body)),
  updateCategory: (id: number, body: CategoryInput) => data(client.patch<AdminCategory>(`admin/categories/${id}`, body)),
  reorderCategories: (ids: number[]) =>
    data(client.put<{ categories: AdminCategory[]; uncategorised: number }>('admin/categories/order', { ids })),
  deleteCategory: (id: number, moveTo?: number) =>
    data(client.delete<{ moved: number; movedTo: string }>(`admin/categories/${id}`, { params: moveTo ? { moveTo } : undefined })),

  movements: (params?: { limit?: number; productId?: number }) =>
    data(client.get<StockMovement[]>('admin/inventory/movements', { params })),
  adjustStock: (body: { productId: number; mode: 'add' | 'remove' | 'set'; quantity: number; reason: string; note?: string }) =>
    data(client.post<{ product: AdminProduct; movement: StockMovement | null }>('admin/inventory/adjust', body)),

  /** Upload one image; returns its URL (served from /api/uploads/…). */
  uploadImage: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return data(client.post<{ url: string }>('admin/uploads', form)).then((r) => r.url);
  },
};

// ---------------------------------------------------------------------------
// Shared caches
// ---------------------------------------------------------------------------

interface ResourceState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

function createResource<T>(load: () => Promise<T>) {
  let state: ResourceState<T> = { data: null, error: null, loading: false };
  let inflight: Promise<void> | null = null;
  let generation = 0;
  const listeners = new Set<() => void>();
  const emit = (next: Partial<ResourceState<T>>) => {
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  };

  const reload = () => {
    const gen = generation;
    emit({ loading: true, error: null });
    inflight = load()
      .then((d) => { if (gen === generation) emit({ data: d, loading: false }); })
      .catch((e) => { if (gen === generation) emit({ error: apiErrorMessage(e, 'Couldn’t load data. Please try again.'), loading: false }); })
      .finally(() => { inflight = null; });
    return inflight;
  };

  return {
    get: () => state,
    reload,
    /** Load once (no-op if loaded or loading). */
    ensure: () => (state.data === null && !inflight && !state.error ? reload() : inflight ?? Promise.resolve()),
    /** Local update after a successful mutation (avoids a refetch). */
    set: (updater: (prev: T) => T) => { if (state.data !== null) emit({ data: updater(state.data) }); },
    /** Forget everything (sign-out, user switch). */
    reset: () => { generation++; inflight = null; emit({ data: null, error: null, loading: false }); },
    subscribe: (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); },
  };
}

// The catalog used to be kept in localStorage; those copies are now stale.
try {
  localStorage.removeItem('boltshift.admin.products');
  localStorage.removeItem('boltshift.admin.categories');
  // Also kept in the browser before they moved to the API:
  for (const k of ['boltshift.admin.flashDeals', 'boltshift.admin.homepage.published', 'boltshift.admin.homepage.draft']) localStorage.removeItem(k);
} catch { /* storage unavailable */ }

export const productsResource = createResource(catalogApi.listProducts);
export const categoriesResource = createResource(catalogApi.listCategories);

/** Clear cached catalog data, e.g. when a different staff member signs in. */
export function resetCatalogCache() {
  productsResource.reset();
  categoriesResource.reset();
}

function useResource<T>(r: ReturnType<typeof createResource<T>>, enabled: boolean) {
  const state = useSyncExternalStore(r.subscribe, r.get);
  // Runs again whenever the cache is emptied (e.g. reset on sign-in), so mounted
  // pages reload instead of staying blank. `ensure` ignores duplicate calls.
  const empty = state.data === null && !state.loading && !state.error;
  useEffect(() => { if (enabled && empty) void r.ensure(); }, [r, enabled, empty]);
  return { ...state, reload: r.reload, set: r.set };
}

/** Shared product list. Pass `enabled = false` for roles that can't read products. */
export function useProducts(enabled = true) {
  const s = useResource(productsResource, enabled);
  return { ...s, products: s.data ?? [] };
}

/** Shared category list (store order). */
export function useCategories(enabled = true) {
  const s = useResource(categoriesResource, enabled);
  return { ...s, categories: s.data?.categories ?? [], uncategorised: s.data?.uncategorised ?? 0 };
}

/** Replace or insert one product in the cached list. */
export const upsertCachedProduct = (p: AdminProduct) =>
  productsResource.set((list) => (list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...list]));

/** `[value, label]` options for category filter selects (filters by name). */
export const categoryOptions = (list: AdminCategory[]): [string, string][] => [
  ...list.map((c) => [c.name, c.name] as [string, string]),
  ['Uncategorised', 'Uncategorised'],
];

/** The summary row for a detail record (keeps the cached list in sync after a save). */
export const toSummary = (d: ProductDetail): AdminProduct => ({
  id: d.id, name: d.name, type: d.type, sku: d.sku, image: d.images[0] ?? '', categoryId: d.categoryId, category: d.category,
  brand: d.brand, sellerId: d.sellerId, price: d.price, salePrice: d.salePrice, cost: d.cost, stock: d.stock, lowStockAt: d.lowStockAt,
  status: d.status, sold: d.sold, hasVariants: d.variants.length > 0, updated: d.updated,
});
