import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PageShell } from '../common/Shells';
import { ProductGrid } from '../common/ProductGrid';
import { EmptyState, Skeleton } from '../common/ui';
import { useStore } from '../../config/store';
import { slugify, useStoreCategories, useStoreProducts } from './storefront';

/** Search input used on the catalog and search pages. Submits to /search?q=. */
export function SearchBox({ initial = '', autoFocus = false }: { initial?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState(initial);
  const navigate = useNavigate();
  useEffect(() => setQ(initial), [initial]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <form onSubmit={submit} role="search" className="flex w-full max-w-xl items-center gap-2 rounded-lg border border-[#d0d5dd] bg-white px-3.5 py-2.5 shadow-sm focus-within:border-brand-300 focus-within:ring-4 focus-within:ring-brand-100">
      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden className="text-[#667085] shrink-0">
        <path d="m21 21-4.35-4.35M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus={autoFocus}
        placeholder="Search for products, brands and categories"
        aria-label="Search products"
        className="flex-1 min-w-0 bg-transparent text-base text-[#101828] placeholder:text-[#667085] outline-none"
      />
      {q && (
        <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="text-[#98A2B3] hover:text-[#475467]">✕</button>
      )}
      <button type="submit" className="px-3 py-1 rounded-md bg-brand-700 hover:bg-brand-800 text-white text-sm font-semibold">Search</button>
    </form>
  );
}

/** /categories — every category with its subcategories. */
export function AllCategories() {
  const { storeName } = useStore();
  const { data: categories, loading, error } = useStoreCategories();
  return (
    <PageShell crumbs={[{ label: 'All Categories' }]} title="All Categories" subtitle={`Browse everything ${storeName} has to offer.`}>
      {loading ? (
        <div className="grid gap-4 px-4 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]" aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : error || !categories?.length ? (
        <EmptyState
          title={error ? 'Couldn’t load categories' : 'No categories yet'}
          message={error ? 'Check your connection and try again.' : 'We’re setting up the store. Check back soon.'}
          actionLabel="Back to home"
          actionTo="/"
        />
      ) : (
        <div className="grid gap-4 px-4 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
          {categories.map((c) => (
            <div key={c.slug} className="myComponent flex flex-col gap-4 rounded-xl border border-[#eaecf0] bg-white p-5 hover:border-brand-200">
              <Link to={`/category/${c.slug}`} className="flex items-center gap-3 group">
                <span className="flex items-center justify-center w-12 h-12 rounded-lg bg-brand-50">
                  {c.icon && <img src={c.icon} alt="" className="w-8 h-8 object-contain" />}
                </span>
                <span className="text-lg font-semibold text-[#101828] group-hover:text-brand-700">{c.name}</span>
              </Link>
              {c.subcategories.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {c.subcategories.map((s) => (
                    <li key={s}>
                      <Link
                        to={`/category/${c.slug}?sub=${slugify(s)}`}
                        className="inline-block px-2.5 py-1 rounded-full border border-[#eaecf0] text-xs font-medium text-[#344054] hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                      >
                        {s}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link to={`/category/${c.slug}`} className="mt-auto text-sm font-semibold text-brand-700 hover:text-brand-800">View all →</Link>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}

/** /category/:slug — products in one category, with subcategory chips. */
export function CategoryListing() {
  const { slug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const sub = params.get('sub');
  const cats = useStoreCategories();
  const category = cats.data?.find((c) => c.slug === slug);
  const subName = sub ? category?.subcategories.find((s) => slugify(s) === sub) ?? sub : undefined;
  const listing = useStoreProducts({ category: slug, sub: subName }, !!category);

  if (cats.loading) {
    return (
      <PageShell crumbs={[{ label: 'All Categories', to: '/categories' }, { label: '…' }]}>
        <ProductGrid items={[]} loading emptyTitle="" emptyMessage="" />
      </PageShell>
    );
  }
  if (!category) {
    return (
      <PageShell crumbs={[{ label: 'All Categories', to: '/categories' }, { label: cats.error ? 'Error' : 'Not found' }]}>
        <EmptyState
          title={cats.error ? 'Couldn’t load this category' : 'Category not found'}
          message={cats.error ? 'Check your connection and try again.' : 'This category doesn’t exist or has been moved.'}
          actionLabel="See all categories"
          actionTo="/categories"
        />
      </PageShell>
    );
  }

  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-full border text-sm font-medium whitespace-nowrap ${active ? 'bg-brand-700 border-brand-700 text-white' : 'bg-white border-[#d0d5dd] text-[#344054] hover:border-brand-300 hover:text-brand-700'}`;

  return (
    <PageShell
      crumbs={[{ label: 'All Categories', to: '/categories' }, { label: category.name }]}
      title={category.name}
      icon={category.icon ? <img src={category.icon} alt="" className="w-8 h-8 object-contain" /> : undefined}
    >
      {category.subcategories.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-4">
          <button className={chip(!sub)} onClick={() => setParams({})}>All</button>
          {category.subcategories.map((s) => (
            <button key={s} className={chip(sub === slugify(s))} onClick={() => setParams({ sub: slugify(s) })}>{s}</button>
          ))}
        </div>
      )}
      <ProductGrid
        items={listing.data?.items ?? []}
        loading={listing.loading}
        error={listing.error}
        emptyTitle="No products here yet"
        emptyMessage="We’re stocking this category. Check back soon or explore other categories."
      />
    </PageShell>
  );
}

/** /search?q= — search results with empty/no-results states. */
export function SearchResults() {
  const [params] = useSearchParams();
  const q = (params.get('q') || '').trim();
  const search = useStoreProducts({ q }, !!q);

  return (
    <PageShell crumbs={[{ label: 'Search' }]}>
      <div className="flex flex-col gap-3 px-4 py-3">
        <SearchBox initial={q} autoFocus={!q} />
        {q && (
          <h1 className="text-2xl font-semibold text-black">
            Results for “<span className="text-brand-700">{q}</span>”
          </h1>
        )}
      </div>
      {!q ? (
        <div className="px-4">
          <p className="text-sm font-semibold text-[#344054] mb-3">Popular searches</p>
          <div className="flex flex-wrap gap-2">
            {['iPhone', 'Watch', 'Perfume', 'Hoodie', 'Headphones', 'Laptop'].map((t) => (
              <Link key={t} to={`/search?q=${encodeURIComponent(t)}`} className="px-3 py-1.5 rounded-full border border-[#d0d5dd] text-sm text-[#344054] hover:border-brand-300 hover:text-brand-700">{t}</Link>
            ))}
          </div>
        </div>
      ) : (
        <ProductGrid
          items={search.data?.items ?? []}
          loading={search.loading}
          error={search.error}
          emptyTitle="No products found"
          emptyMessage={`We couldn’t find anything matching “${q}”. Try checking the spelling or using more general words.`}
        />
      )}
    </PageShell>
  );
}
