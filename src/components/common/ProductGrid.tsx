import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatKsh } from '../../data/mock';
import { toShopProduct } from '../homepage/ProductShelf';
import { bookingLink } from '../homepage/homeData';
import type { ListedProduct } from '../browse/storefront';
import { EmptyState, ProductCardSkeleton, btnSecondary } from './ui';
import { useShop } from './useShop';

export function ProductCard({ product }: { product: ListedProduct }) {
  const { add, toggleWish, isWished } = useShop();
  // Catalog key ("p-<id>"), so the cart prices and orders it from the server.
  const shopItem = toShopProduct(product);
  const wished = isWished(shopItem.key);
  const booking = bookingLink(product);
  return (
    <div className="myComponent group flex flex-col rounded-xl border border-[#eaecf0] bg-white overflow-hidden">
      <Link to={`/detail/${product.id}`} className="relative block bg-[#F9FAFB]">
        {product.image
          ? <img src={product.image} alt={product.name} loading="lazy" className={`h-48 w-full object-contain p-4 transition-transform group-hover:scale-105 ${product.inStock ? '' : 'opacity-50'}`} />
          : <span className="block h-48 w-full" aria-hidden />}
        {product.discountPercent > 0 && (
          <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-accent-500 text-white text-xs font-semibold">-{product.discountPercent}%</span>
        )}
        <button
          type="button"
          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          aria-pressed={wished}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWish(shopItem); }}
          className={`absolute top-3 right-3 flex items-center justify-center w-8 h-8 rounded-full bg-white border border-[#eaecf0] hover:text-brand-700 ${wished ? 'text-[#f04438]' : 'text-[#475467]'}`}
        >
          <svg width={16} height={16} viewBox="0 0 24 24" fill={wished ? 'currentColor' : 'none'} aria-hidden>
            <path d="M16.111 3C19.633 3 22 6.353 22 9.48 22 15.814 12.178 21 12 21S2 15.814 2 9.48C2 6.352 4.367 3 7.889 3 9.911 3 11.233 4.024 12 4.924 12.767 4.024 14.089 3 16.111 3Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </Link>
      <div className="flex flex-col gap-2 p-3 flex-1">
        <Link to={`/detail/${product.id}`} className="text-sm font-medium text-[#101828] line-clamp-2 hover:text-brand-700">
          {product.name}
        </Link>
        <p className={`text-xs ${!product.inStock ? 'text-[#B42318]' : product.lowStock !== null ? 'text-[#B54708]' : 'text-[#475467]'}`}>
          {!product.inStock ? 'Out of stock' : product.lowStock !== null ? `Only ${product.lowStock} left` : product.brand || ' '}
        </p>
        <div className="flex items-baseline gap-2 mt-auto">
          <span className="text-base font-semibold text-brand-900">{formatKsh(product.price)}</span>
          {product.type === 'stay' && <span className="text-xs text-[#667085]">/ night</span>}
          {product.compareAtPrice !== null && <span className="text-xs text-[#98A2B3] line-through">{formatKsh(product.compareAtPrice)}</span>}
        </div>
        {booking ? (
          <Link to={booking.to} className="mt-1 w-full py-2 rounded-lg border border-brand-700 text-center text-brand-700 text-sm font-semibold hover:bg-brand-700 hover:text-white transition-colors">{booking.label}</Link>
        ) : <button
          type="button"
          disabled={!product.inStock}
          onClick={() => add(shopItem)}
          className="mt-1 w-full py-2 rounded-lg border border-brand-700 text-brand-700 text-sm font-semibold hover:bg-brand-700 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-brand-700"
        >
          {product.inStock ? 'Add to cart' : 'Sold out'}
        </button>}
      </div>
    </div>
  );
}

type Sort = 'popular' | 'latest' | 'price-asc' | 'price-desc';

/** Product listing with sort, result count, loading skeletons and empty state. */
export function ProductGrid({ items, loading = false, error = false, emptyTitle, emptyMessage }: {
  items: ListedProduct[]; loading?: boolean; error?: boolean; emptyTitle: string; emptyMessage: string;
}) {
  const [sort, setSort] = useState<Sort>('popular');
  const [shown, setShown] = useState(12);
  const sorted = useMemo(() => {
    const list = [...items];
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    if (sort === 'latest') list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === 'popular') list.sort((a, b) => b.sold - a.sold);
    return list;
  }, [items, sort]);

  const grid = 'grid gap-4 grid-cols-[repeat(auto-fill,minmax(200px,1fr))]';

  if (loading) {
    return <div className={`${grid} px-4`}>{Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}</div>;
  }
  if (error) {
    return <EmptyState title="Couldn’t load products" message="Check your connection and try again." actionLabel="Browse all categories" actionTo="/categories" />;
  }
  if (!items.length) {
    return <EmptyState title={emptyTitle} message={emptyMessage} actionLabel="Browse all categories" actionTo="/categories" />;
  }
  return (
    <div className="flex flex-col gap-4 px-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#475467]">
          Showing <span className="font-semibold text-[#101828]">{Math.min(shown, sorted.length)}</span> of {sorted.length} products
        </p>
        <label className="flex items-center gap-2 text-sm text-[#475467]">
          Sort by
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="border border-[#d0d5dd] rounded-lg py-2 px-3 text-sm text-[#101828] bg-white focus:outline-none focus:border-brand-300"
          >
            <option value="popular">Most popular</option>
            <option value="latest">Newest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </label>
      </div>
      <div className={grid}>
        {sorted.slice(0, shown).map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
      {shown < sorted.length && (
        <button className={`${btnSecondary} self-center mt-4`} onClick={() => setShown((s) => s + 12)}>Load more</button>
      )}
    </div>
  );
}
