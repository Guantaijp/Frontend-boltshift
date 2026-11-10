// Facets for the /catalog page, derived from the products loaded from GET /api/products.
import type { ListedProduct } from '../components/browse/storefront';

export type CatalogProduct = ListedProduct & {
  /** Category name ("Other" when uncategorised). */
  department: string;
};

export const toCatalogProduct = (p: ListedProduct): CatalogProduct => ({
  ...p,
  department: p.category?.name ?? 'Other',
  subcategory: p.subcategory || 'General',
});

/** Departments → subcategories present in the catalog, with product counts. */
export function catalogDepartments(products: CatalogProduct[]) {
  const map = new Map<string, Map<string, number>>();
  for (const p of products) {
    const subs = map.get(p.department) ?? new Map<string, number>();
    subs.set(p.subcategory, (subs.get(p.subcategory) ?? 0) + 1);
    map.set(p.department, subs);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, subs]) => ({ name, subcategories: [...subs.entries()].map(([sub, count]) => ({ name: sub, count })) }));
}

export function catalogBrands(products: CatalogProduct[]) {
  const counts = new Map<string, number>();
  for (const p of products) if (p.brand) counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => ({ name, count }));
}
