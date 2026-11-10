import React, { FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom';
import Selected from '../../assets/State=Selected.svg';
import Default from '../../assets/State=Default.svg';
import "../../App.css"
import { CatalogProduct } from '../../data/catalog';
import { formatKsh } from '../../data/mock';
import { useShop } from '../common/useShop';
import { EmptyState, ProductCardSkeleton } from '../common/ui';
import { toShopProduct } from '../homepage/ProductShelf';
import { useCatalogFilters } from './filters';

function ProductTile({ deal }: { deal: CatalogProduct }) {
  const { add, toggleWish, isWished } = useShop();
  // Catalog key ("p-<id>"), so the cart prices and orders it from the server.
  const item = toShopProduct(deal);
  const wished = isWished(item.key);

  return (
    <div className="myComponent hover:bg-gradient-to-r from-brand-200 to-brand-500 p-0.5 hover:rounded-2xl border border-[#eaecf0] rounded-xl">
      <div className="flex flex-col h-full relative overflow-hidden pb-3 rounded-xl bg-white">
        <div className="relative h-40 overflow-hidden bg-[#d0d5dd]">
          {deal.image
            ? <Link to={`/detail/${deal.id}`}><img src={deal.image} alt={deal.name} loading="lazy" className="h-40 w-full object-contain bg-[#F2F4F7]" /></Link>
            : <Link to={`/detail/${deal.id}`} className="block h-40 w-full bg-[#F2F4F7]" aria-label={deal.name} />}
          <button
            type="button"
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={wished}
            onClick={() => toggleWish(item)}
            className="absolute top-2 left-2 h-6 w-6"
          >
            <img src={wished ? Selected : Default} alt="" className="h-6 w-6" />
          </button>
          {!deal.inStock && (
            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-[#101828]/80 text-white text-xs font-medium">Out of stock</span>
          )}
        </div>
        <div className="flex flex-col flex-1 gap-1 px-2 pt-2">
          <Link to={`/detail/${deal.id}`} className="line-clamp-2 text-black font-medium text-sm hover:text-brand-700" title={deal.name} style={{ lineHeight: '1.2', minHeight: '2.4em' }}>
            {deal.name}
          </Link>
          <p className="text-xs font-medium text-brand-700">
            {formatKsh(deal.price)}{' '}
            {deal.compareAtPrice !== null && <span className="text-[#98A2B3] line-through font-normal">{formatKsh(deal.compareAtPrice)}</span>}
          </p>
          <p className="text-xs text-[#667085] line-clamp-1">{deal.brand || deal.department}</p>
          <button
            type="button"
            disabled={!deal.inStock}
            onClick={() => add(item)}
            className="mt-auto pt-0 w-full py-1.5 rounded-lg border border-[#d0d5dd] bg-white text-sm font-medium text-[#344054] hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-[#344054]"
            style={{ boxShadow: '0px 1px 2px 0 rgba(16,24,40,0.05)' }}
          >
            {deal.inStock ? 'Add to Cart' : 'Unavailable'}
          </button>
        </div>
      </div>
    </div>
  );
}

const CatalogCard: React.FC<{ onToggleFilters: () => void; filtersOpen: boolean }> = ({ onToggleFilters, filtersOpen }) => {
  const { filters, set, reset, results, activeCount, total, loading, error } = useCatalogFilters();
  const [text, setText] = useState(filters.q);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the box in sync when filters are cleared elsewhere.
  useEffect(() => setText(filters.q), [filters.q]);

  // Filter as you type (debounced); the Search button / Enter applies immediately.
  useEffect(() => {
    if (text === filters.q) return;
    const t = setTimeout(() => set('q', text), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    set('q', text.trim());
  };

  const clear = () => {
    setText('');
    set('q', '');
    inputRef.current?.focus();
  };

  return (
    <>
      <div className="flex flex-row gap-2 mx-4">
        <button
          type="button"
          onClick={onToggleFilters}
          aria-label={filtersOpen ? 'Hide filters' : 'Show filters'}
          aria-pressed={filtersOpen}
          className={`relative shrink-0 flex items-center justify-center w-11 h-11 rounded-lg border outline-none focus-visible:ring-4 focus-visible:ring-brand-100 ${filtersOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-[#d0d5dd] bg-white text-[#344054] hover:bg-[#f9fafb]'}`}
        >
          <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M3 4h18l-7 8.5V19l-4 2v-8.5L3 4Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {activeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent-500 text-white text-[10px] font-semibold flex items-center justify-center">
              {activeCount}
            </span>
          )}
        </button>

        <form onSubmit={submit} role="search" className="flex flex-1 items-center min-w-0 rounded-lg border border-[#d0d5dd] bg-white focus-within:border-brand-300 focus-within:ring-4 focus-within:ring-brand-100 overflow-hidden">
          <svg className="ml-3.5 shrink-0" width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden>
            <path d="M17.5 17.5L12.5001 12.5M14.1667 8.33333C14.1667 11.555 11.555 14.1667 8.33333 14.1667C5.11167 14.1667 2.5 11.555 2.5 8.33333C2.5 5.11167 5.11167 2.5 8.33333 2.5C11.555 2.5 14.1667 5.11167 14.1667 8.33333Z" stroke="#667085" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && text && clear()}
            className="flex-1 min-w-0 h-10 px-2 text-black outline-none bg-transparent"
            type="text"
            placeholder="Search products, brands, categories..."
            aria-label="Search the catalog"
          />
          {text && (
            <button type="button" onClick={clear} aria-label="Clear search" className="shrink-0 p-1 mr-1 rounded-full text-[#98A2B3] hover:text-[#475467]">
              <svg width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden>
                <path opacity="0.4" d="M10 18.333A8.333 8.333 0 1 0 10 1.667a8.333 8.333 0 0 0 0 16.666Z" stroke="currentColor" strokeWidth="2" />
                <path d="M12.5 7.5l-5 5m0-5l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          )}
          <button type="submit" className="shrink-0 self-stretch px-3.5 bg-brand-700 hover:bg-brand-800 text-xs font-semibold text-white">
            Search
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mx-4 mt-3 text-sm text-[#475467]" aria-live="polite">
        <p>
          Showing <span className="font-semibold text-[#101828]">{results.length}</span> of {total} products
          {filters.q && <> for “<span className="font-semibold text-[#101828]">{filters.q}</span>”</>}
        </p>
        {activeCount > 0 && (
          <button type="button" onClick={reset} className="text-sm font-semibold text-brand-700 hover:text-brand-800">
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3 sm:gap-2 mx-4 my-4" aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      ) : error ? (
        <div className="mx-4">
          <EmptyState title="Couldn’t load products" message="Check your connection and try again." />
        </div>
      ) : results.length === 0 ? (
        <div className="mx-4">
          <EmptyState
            title="No products match"
            message="Try a different search term or remove some filters."
          />
          <div className="flex justify-center -mt-8">
            <button type="button" onClick={reset} className="px-4 py-2.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-sm font-semibold">
              Clear all filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3 sm:gap-2 mx-4 my-4">
          {results.map((deal) => (
            <ProductTile key={deal.id} deal={deal} />
          ))}
        </div>
      )}
    </>
  );
};

export default CatalogCard;
