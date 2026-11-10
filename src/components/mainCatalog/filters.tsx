import { ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CatalogProduct, catalogBrands, catalogDepartments, toCatalogProduct } from '../../data/catalog';
import { fetchProducts } from '../browse/storefront';

export type SortKey = 'popular' | 'latest' | 'oldest' | 'price-asc' | 'price-desc';

export const sortOptions: { value: SortKey; label: string }[] = [
  { value: 'popular', label: 'Most popular' },
  { value: 'latest', label: 'Latest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];

export interface Filters {
  q: string;
  sort: SortKey;
  subcategories: string[]; // "Department::Subcategory"
  brands: string[];
  minPrice: string;
  maxPrice: string;
  tags: string[];
  inStock: boolean;
}

export const emptyFilters: Filters = {
  q: '', sort: 'popular', subcategories: [], brands: [], minPrice: '', maxPrice: '', tags: [], inStock: false,
};

export const subKey = (department: string, sub: string) => `${department}::${sub}`;

type ArrayKey = 'subcategories' | 'brands' | 'tags';

function matches(p: CatalogProduct, f: Filters) {
  const terms = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length) {
    const hay = `${p.name} ${p.brand} ${p.department} ${p.subcategory} ${p.tags.join(' ')}`.toLowerCase();
    if (!terms.every((t) => hay.includes(t))) return false;
  }
  if (f.subcategories.length && !f.subcategories.includes(subKey(p.department, p.subcategory))) return false;
  if (f.brands.length && !f.brands.includes(p.brand)) return false;
  const min = parseFloat(f.minPrice);
  const max = parseFloat(f.maxPrice);
  if (!Number.isNaN(min) && p.price < min) return false;
  if (!Number.isNaN(max) && p.price > max) return false;
  if (f.tags.length) {
    // A tag matches the product's tags, name or category, case-insensitively.
    const hay = `${p.name} ${p.department} ${p.subcategory} ${p.tags.join(' ')}`.toLowerCase();
    if (!f.tags.some((t) => hay.includes(t.toLowerCase()))) return false;
  }
  if (f.inStock && !p.inStock) return false;
  return true;
}

const sorters: Record<SortKey, (a: CatalogProduct, b: CatalogProduct) => number> = {
  popular: (a, b) => b.sold - a.sold,
  latest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
};

function useFilterState(initial: Partial<Filters>) {
  const [filters, setFilters] = useState<Filters>({ ...emptyFilters, ...initial });
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    fetchProducts({ limit: 200 })
      .then((r) => { if (live) { setProducts(r.items.map(toCatalogProduct)); setError(false); } })
      .catch(() => { if (live) setError(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters((f) => ({ ...f, [key]: value }));

  const toggle = <K extends ArrayKey>(key: K, value: Filters[K][number]) =>
    setFilters((f) => {
      const list = f[key] as Filters[K][number][];
      return { ...f, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });

  /** Clears every filter but keeps the chosen sort order. */
  const reset = () => setFilters((f) => ({ ...emptyFilters, sort: f.sort }));

  const results = useMemo(
    () => products.filter((p) => matches(p, filters)).sort(sorters[filters.sort]),
    [products, filters],
  );

  const activeCount =
    (filters.q.trim() ? 1 : 0) +
    filters.subcategories.length + filters.brands.length + filters.tags.length +
    (filters.minPrice ? 1 : 0) + (filters.maxPrice ? 1 : 0) + (filters.inStock ? 1 : 0);

  const departments = useMemo(() => catalogDepartments(products), [products]);
  const brands = useMemo(() => catalogBrands(products), [products]);

  return { filters, set, toggle, reset, results, activeCount, total: products.length, loading, error, departments, brands };
}

type Ctx = ReturnType<typeof useFilterState>;
const CatalogFiltersContext = createContext<Ctx | null>(null);

export function CatalogFiltersProvider({ initial = {}, children }: { initial?: Partial<Filters>; children: ReactNode }) {
  const value = useFilterState(initial);
  return <CatalogFiltersContext.Provider value={value}>{children}</CatalogFiltersContext.Provider>;
}

export function useCatalogFilters() {
  const ctx = useContext(CatalogFiltersContext);
  if (!ctx) throw new Error('useCatalogFilters must be used inside <CatalogFiltersProvider>');
  return ctx;
}
