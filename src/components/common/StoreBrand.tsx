import { useEffect } from 'react';
import { StoreLogo } from './StoreLogo';
import { getStore, useStore } from '../../config/store';

const sizes = {
  sm: { img: 'h-8 w-8', text: 'text-lg' },
  md: { img: 'h-10 w-10', text: 'text-2xl' },
  lg: { img: 'h-[56px] w-[56px]', text: 'text-[36px]' },
} as const;

/**
 * The store's logo and name from Admin → Settings → Store (falls back to the
 * built-in logo when none is uploaded). Use it wherever the brand is shown.
 */
export function StoreBrand({ size = 'md', showName = true, className = '', textClassName = 'text-brand-700' }: {
  size?: keyof typeof sizes; showName?: boolean; className?: string; textClassName?: string;
}) {
  const { storeName } = useStore();
  const s = sizes[size];
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <StoreLogo alt={showName ? '' : storeName} className={s.img} />
      {showName && <span className={`${s.text} leading-none font-bold tracking-tight ${textClassName}`}>{storeName}</span>}
    </span>
  );
}

/** "Sign In | <store name>" — the tab title, using the store name from Settings. */
export const pageTitle = (page?: string) => (page ? `${page} | ${getStore().storeName}` : getStore().storeName);

/** Sets the tab title for a page (re-applied if the store name changes). */
export function usePageTitle(page?: string) {
  const { storeName } = useStore();
  useEffect(() => { document.title = pageTitle(page); }, [page, storeName]);
}
