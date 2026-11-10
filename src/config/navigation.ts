import axios from 'axios';
import { useSyncExternalStore } from 'react';
import { apiEndpoint } from './enviroment';

/**
 * The storefront navbar (Admin → Content → Navbar): links, look and the announcement bar.
 * Loaded once before the app renders (see main.tsx) so the bar doesn't jump.
 */

export interface StoreNavLink {
  label: string;
  url: string;
  newTab: boolean;
}

export interface StoreNavigation {
  links: StoreNavLink[];
  showLinks: boolean;
  placement: 'below' | 'inline';
  align: 'left' | 'center' | 'right';
  theme: 'light' | 'brand' | 'dark';
  sticky: boolean;
  showCatalog: boolean;
  showLogo: boolean;
  showStoreName: boolean;
  showWishlist: boolean;
  showCart: boolean;
  showNotifications: boolean;
  showAccount: boolean;
  announcement: { text: string; link: string; theme: 'brand' | 'dark' | 'accent' } | null;
}

/** Used when the API is down: the plain navbar with no extra links. */
const FALLBACK: StoreNavigation = {
  links: [],
  showLinks: false,
  placement: 'below',
  align: 'left',
  theme: 'light',
  sticky: false,
  showCatalog: true,
  showLogo: true,
  showStoreName: true,
  showWishlist: true,
  showCart: true,
  showNotifications: true,
  showAccount: true,
  announcement: null,
};

let nav: StoreNavigation = FALLBACK;
const listeners = new Set<() => void>();

/** Never throws: falls back to the plain navbar. */
export async function loadNavigation() {
  try {
    const r = await axios.get<StoreNavigation>(`${apiEndpoint}navigation`, { timeout: 5000 });
    nav = { ...FALLBACK, ...r.data };
    listeners.forEach((l) => l());
  } catch {
    /* keep the fallback */
  }
  return nav;
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export const useNavigation = () => useSyncExternalStore(subscribe, () => nav);
