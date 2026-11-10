import axios from 'axios';
import { refreshFavicon } from './theme';
import { useSyncExternalStore } from 'react';
import { apiEndpoint } from './enviroment';
import { defaultShippingConfig, type ShippingConfig } from './shippingDefaults';
import type { TaxInfo } from './tax';

/**
 * Store-wide settings (Admin → Settings → Store): name, logo, contact details, currency,
 * time zone and maintenance mode. Loaded once before the app renders (see main.tsx) and
 * replaced after the admin saves, so every price formatter uses the current currency.
 */

export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  locale: string;
}

export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'x', 'tiktok', 'youtube', 'linkedin', 'whatsapp', 'snapchat'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export type SocialLinks = Partial<Record<SocialPlatform, string>>;

export const FOOTER_LAYOUTS = ['simple', 'columns', 'centered', 'minimal'] as const;
export type FooterLayout = (typeof FOOTER_LAYOUTS)[number];
export interface FooterLink { label: string; url: string }
export interface FooterColumn { title: string; links: FooterLink[] }
export interface FooterConfig {
  layout: FooterLayout;
  tagline: string;
  showContact: boolean;
  columns: FooterColumn[];
}

export const DEFAULT_FOOTER: FooterConfig = {
  layout: 'simple',
  tagline: '',
  showContact: true,
  columns: [
    { title: 'Company', links: [{ label: 'About us', url: '/about' }, { label: 'Contact us', url: '/contact' }] },
    { title: 'Help', links: [{ label: 'Help & FAQ', url: '/help' }, { label: 'Shipping & Returns', url: '/shipping-returns' }] },
    { title: 'Legal', links: [{ label: 'Terms', url: '/terms' }, { label: 'Privacy Policy', url: '/privacy' }] },
  ],
};

export interface StoreInfo {
  storeName: string;
  logo: string;
  supportEmail: string;
  supportPhone: string;
  address: string;
  currency: CurrencyInfo;
  timeZone: string;
  maintenance: boolean;
  maintenanceMessage: string;
  /** Footer social icons (Settings → Store). Only platforms with a URL are shown. */
  socialLinks: SocialLinks;
  /** Optional line under the footer copyright (Settings → Store). */
  footerText: string;
  /** Footer design and links (Settings → Store → Footer). */
  footer: FooterConfig;
  /** Checkout methods that are switched on and fully configured (Settings → Payments). */
  payments: StorePayments;
  /** Enabled delivery methods and county surcharges (Settings → Shipping). */
  shipping: ShippingConfig;
  /** VAT rate and whether prices include it by default (Settings → Taxes & invoices). */
  tax: TaxInfo;
}

export interface StorePayments {
  mpesa: boolean;
  card: { provider: 'paystack' | 'flutterwave' | 'pesapal'; name: string } | null;
  cod: { maxOrder: number | null } | null;
}

const DEFAULT: StoreInfo = {
  storeName: 'TallyShop',
  logo: '',
  supportEmail: 'support@tallyshop.co.ke',
  supportPhone: '+254 700 000 000',
  address: 'Westlands Business Park, 3rd Floor\nNairobi, Kenya',
  currency: { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh', locale: 'en-KE' },
  timeZone: 'Africa/Nairobi',
  maintenance: false,
  maintenanceMessage: '',
  socialLinks: {},
  footerText: '',
  footer: DEFAULT_FOOTER,
  payments: { mpesa: false, card: null, cod: null },
  shipping: defaultShippingConfig,
  tax: { vatRate: 16, pricesIncludeVat: true },
};

let info: StoreInfo = DEFAULT;
const listeners = new Set<() => void>();

export const getStore = () => info;

export function setStore(next: Partial<StoreInfo>) {
  const prevName = info.storeName;
  info = { ...info, ...next };
  applyBranding(prevName);
  listeners.forEach((l) => l());
}

/** Browser tab: the logo as favicon, and the store name in the title. */
function applyBranding(prevName: string) {
  if (typeof document === 'undefined') return;
  // The uploaded logo, or the built-in one in the theme's colours (see config/theme.ts).
  refreshFavicon(info.logo);
  const t = document.title;
  if (!t || t === 'TallyShop Marketplace' || t === prevName) document.title = info.storeName;
  else if (prevName && prevName !== info.storeName && t.includes(prevName)) document.title = t.split(prevName).join(info.storeName);
}

/** Fetches the public store settings. Never throws: falls back to the defaults. */
export async function loadStore() {
  try {
    const r = await axios.get<StoreInfo>(`${apiEndpoint}store`, { timeout: 5000 });
    setStore(r.data);
  } catch {
    /* API down: keep defaults so the app still renders */
  }
  return info;
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

/** Re-renders the component when store settings change. */
export const useStore = () => useSyncExternalStore(subscribe, getStore);

export const currencySymbol = () => info.currency.symbol;
export const currencyLocale = () => info.currency.locale;

/** "KSh 1,250" (whole units) or, with decimals = 2, "KSh 1,250.00". */
export const formatMoney = (n: number, decimals: 0 | 2 = 0) =>
  `${info.currency.symbol} ${(decimals ? n : Math.round(n)).toLocaleString(info.currency.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;

/** Digits only, grouped for the store's currency: "1,250". */
export const formatAmount = (n: number, decimals: 0 | 2 = 0) =>
  n.toLocaleString(info.currency.locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
