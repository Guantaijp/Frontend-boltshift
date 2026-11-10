import { useEffect, useState } from 'react';
import { getRequest } from '../../config/axiosConfig';
import type { StoreProduct } from '../homepage/homeData';

/** A visible category (GET /api/categories). */
export interface StoreCategory {
  id: number;
  name: string;
  slug: string;
  /** Image URL, or '' for none. */
  icon: string;
  description: string;
  subcategories: string[];
}

/** A product in a listing (GET /api/products). */
export interface ListedProduct extends StoreProduct {
  sold: number;
  subcategory: string;
  tags: string[];
  createdAt: string;
}

export interface ProductQuery {
  category?: string;
  /** Subcategory name (matched case-insensitively). */
  sub?: string;
  q?: string;
  sort?: 'popular' | 'latest' | 'price-asc' | 'price-desc';
  limit?: number;
  /** physical | service | stay: only that kind of listing. */
  type?: string;
  /** Comma-separated product ids: exactly these, in this order. */
  ids?: string;
}

export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// Categories change rarely; share one request across the menu and pages.
let categoriesRequest: Promise<StoreCategory[]> | null = null;
export const fetchCategories = () => {
  categoriesRequest ??= (getRequest('categories') as Promise<StoreCategory[]>).catch((e) => {
    categoriesRequest = null;
    throw e;
  });
  return categoriesRequest;
};

export const fetchProducts = (query: ProductQuery = {}) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return getRequest(`products${qs ? `?${qs}` : ''}`) as Promise<{ items: ListedProduct[]; total: number }>;
};

type Remote<T> = { data: T | undefined; loading: boolean; error: boolean };

function useRemote<T>(load: () => Promise<T>, key: string): Remote<T> {
  const [state, setState] = useState<Remote<T>>({ data: undefined, loading: true, error: false });
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    load()
      .then((data) => live && setState({ data, loading: false, error: false }))
      .catch(() => live && setState({ data: undefined, loading: false, error: true }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export const useStoreCategories = () => useRemote(fetchCategories, 'categories');

export const useStoreProducts = (query: ProductQuery, enabled = true) =>
  useRemote(
    () => (enabled ? fetchProducts(query) : Promise.resolve({ items: [], total: 0 })),
    JSON.stringify({ query, enabled }),
  );
