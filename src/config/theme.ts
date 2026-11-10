import axios from 'axios';
import { useSyncExternalStore } from 'react';
import { apiEndpoint } from './enviroment';

/**
 * The storefront theme (Admin → Content → Theme): main and highlight colours, light/dark and font.
 * Colours become the --brand-* / --accent-* CSS variables the Tailwind palette reads (index.css);
 * dark mode and corner styles come from storeTheme.css, switched on by classes on the root element.
 */

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ThemeFont = 'system' | 'inter' | 'poppins' | 'montserrat' | 'nunito' | 'lora' | 'playfair';
export type ThemeRadius = 'sharp' | 'normal' | 'round';

export type ThemeLogo = 'original' | 'tint';
/** Width of the site's content column. */
export type SiteWidth = 'narrow' | 'standard' | 'wide' | 'xwide' | 'full';
/** Top bars / footer: inside the site column, background edge to edge, or everything edge to edge. */
export type BarWidth = 'site' | 'full' | 'edge';
export type SectionSpacing = 'compact' | 'normal' | 'spacious';

export const SITE_WIDTHS: Record<SiteWidth, { label: string; px: number | null; hint: string }> = {
  narrow: { label: 'Narrow', px: 1024, hint: '1024 px · blogs, small shops' },
  standard: { label: 'Standard', px: 1280, hint: '1280 px · most sites' },
  wide: { label: 'Wide', px: 1440, hint: '1440 px · big photos, many products' },
  xwide: { label: 'Extra wide', px: 1680, hint: '1680 px · large screens' },
  full: { label: 'Full width', px: null, hint: 'The whole window, edge to edge' },
};

export interface StoreTheme {
  brand: string;
  accent: string;
  mode: ThemeMode;
  font: ThemeFont;
  radius: ThemeRadius;
  /** An uploaded logo in its own colours, or tinted with the main colour. (The built-in logo always follows the theme.) */
  logo: ThemeLogo;
  siteWidth: SiteWidth;
  headerWidth: BarWidth;
  footerWidth: BarWidth;
  sectionSpacing: SectionSpacing;
}

export const DEFAULT_THEME: StoreTheme = { brand: '#1D4ED8', accent: '#F97316', mode: 'light', font: 'system', radius: 'normal', logo: 'original', siteWidth: 'standard', headerWidth: 'site', footerWidth: 'site', sectionSpacing: 'normal' };

export const FONTS: Record<ThemeFont, { label: string; stack: string; google?: string }> = {
  system: { label: 'System (fastest)', stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  inter: { label: 'Inter — clean and modern', stack: '"Inter", ui-sans-serif, system-ui, sans-serif', google: 'Inter:wght@400;500;600;700' },
  poppins: { label: 'Poppins — friendly and round', stack: '"Poppins", ui-sans-serif, system-ui, sans-serif', google: 'Poppins:wght@400;500;600;700' },
  montserrat: { label: 'Montserrat — bold and confident', stack: '"Montserrat", ui-sans-serif, system-ui, sans-serif', google: 'Montserrat:wght@400;500;600;700' },
  nunito: { label: 'Nunito — soft and warm', stack: '"Nunito", ui-sans-serif, system-ui, sans-serif', google: 'Nunito:wght@400;500;600;700' },
  lora: { label: 'Lora — classic serif', stack: '"Lora", Georgia, serif', google: 'Lora:wght@400;500;600;700' },
  playfair: { label: 'Playfair Display — elegant serif', stack: '"Playfair Display", Georgia, serif', google: 'Playfair+Display:wght@400;500;600;700' },
};

/** Ready-made colour pairs. */
export const THEME_PRESETS: { name: string; brand: string; accent: string }[] = [
  { name: 'Ocean blue', brand: '#1D4ED8', accent: '#F97316' },
  { name: 'Emerald', brand: '#047857', accent: '#F59E0B' },
  { name: 'Forest', brand: '#166534', accent: '#CA8A04' },
  { name: 'Royal purple', brand: '#6D28D9', accent: '#EC4899' },
  { name: 'Rose', brand: '#BE123C', accent: '#F59E0B' },
  { name: 'Sunset', brand: '#C2410C', accent: '#0EA5E9' },
  { name: 'Teal', brand: '#0F766E', accent: '#F43F5E' },
  { name: 'Safari', brand: '#92400E', accent: '#16A34A' },
  { name: 'Charcoal', brand: '#1F2937', accent: '#EAB308' },
  { name: 'Midnight', brand: '#312E81', accent: '#22D3EE' },
  { name: 'Sky', brand: '#0369A1', accent: '#84CC16' },
  { name: 'Wine', brand: '#7F1D1D', accent: '#D97706' },
];

// ---------- Colour maths ----------

const toRgb = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = parseInt(m ? m[1] : '1D4ED8', 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (c: [number, number, number], to: number, t: number) => c.map((v) => Math.round(v + (to - v) * t)) as [number, number, number];
const css = (c: [number, number, number]) => c.join(' ');

/** index.css's original palette (Tailwind blue and orange). */
const DEFAULT_RGB: Record<'brand' | 'accent', Record<string, string>> = {
  brand: { 50: '239 246 255', 100: '219 234 254', 200: '191 219 254', 300: '147 197 253', 400: '96 165 250', 500: '59 130 246', 600: '37 99 235', 700: '29 78 216', 800: '30 64 175', 900: '30 58 138', 950: '23 37 84' },
  accent: { 50: '255 247 237', 100: '255 237 213', 200: '254 215 170', 300: '253 186 116', 400: '251 146 60', 500: '249 115 22', 600: '234 88 12', 700: '194 65 12', 800: '154 52 18', 900: '124 45 18', 950: '67 20 7' },
};

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
/** How far each shade moves towards white (+) or black (−), for a base colour at `baseStep`. */
const BRAND_MIX: Record<number, number> = { 50: 0.95, 100: 0.89, 200: 0.77, 300: 0.6, 400: 0.42, 500: 0.24, 600: 0.11, 700: 0, 800: -0.17, 900: -0.32, 950: -0.52 };
const ACCENT_MIX: Record<number, number> = { 50: 0.94, 100: 0.86, 200: 0.7, 300: 0.5, 400: 0.26, 500: 0, 600: -0.12, 700: -0.28, 800: -0.42, 900: -0.55, 950: -0.7 };

/** Eleven shades from one colour, as "r g b" strings for the CSS variables. */
export function palette(hex: string, kind: 'brand' | 'accent') {
  const base = toRgb(hex);
  const table = kind === 'brand' ? BRAND_MIX : ACCENT_MIX;
  return Object.fromEntries(STEPS.map((s) => {
    const t = table[s];
    return [s, css(t >= 0 ? mix(base, 255, t) : mix(base, 0, -t))];
  })) as Record<(typeof STEPS)[number], string>;
}

/** WCAG contrast of white text on the colour (buttons): below 3 is hard to read. */
export function whiteContrast(hex: string) {
  const lin = toRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const L = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  return 1.05 / (L + 0.05);
}

/** The CSS variables for a theme (set on <html>, or on the admin preview box). */
export function themeVars(t: StoreTheme): Record<string, string> {
  const vars: Record<string, string> = {};
  // The default colours keep the hand-tuned palette in index.css.
  const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
  for (const [k, v] of Object.entries(palette(t.brand, 'brand'))) vars[`--brand-${k}`] = same(t.brand, DEFAULT_THEME.brand) ? DEFAULT_RGB.brand[k] : v;
  for (const [k, v] of Object.entries(palette(t.accent, 'accent'))) vars[`--accent-${k}`] = same(t.accent, DEFAULT_THEME.accent) ? DEFAULT_RGB.accent[k] : v;
  vars['--store-font'] = FONTS[t.font]?.stack ?? FONTS.system.stack;
  const px = SITE_WIDTHS[t.siteWidth ?? 'standard']?.px;
  vars['--site-max'] = px ? `${px}px` : 'var(--page-w)';
  return vars;
}

/** The classes for a theme: store-themed always, store-dark in dark mode, store-r-* for corners. */
export function themeClasses(t: StoreTheme, dark: boolean) {
  return ['store-themed', dark && 'store-dark', t.radius !== 'normal' && `store-r-${t.radius}`, t.sectionSpacing && t.sectionSpacing !== 'normal' && `store-sp-${t.sectionSpacing}`].filter(Boolean).join(' ');
}

const loadedFonts = new Set<string>();
/** Adds the Google Fonts stylesheet for the theme's font (once). */
export function loadFont(font: ThemeFont) {
  const g = FONTS[font]?.google;
  if (!g || loadedFonts.has(g)) return;
  loadedFonts.add(g);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${g}&display=swap`;
  document.head.appendChild(link);
}

const prefersDark = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
export const isDark = (t: StoreTheme) => t.mode === 'dark' || (t.mode === 'auto' && prefersDark());

let current: StoreTheme = DEFAULT_THEME;
let stopAuto: (() => void) | null = null;
const listeners = new Set<() => void>();

/** The theme in use (re-renders when it changes, e.g. while editing it in the admin). */
export function useTheme() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
}

// ---------- Browser-tab icon ----------

/** The built-in logo as an SVG, in the theme's colours. */
export function defaultLogoSvg(t: StoreTheme) {
  const p = palette(t.brand, 'brand');
  const hex = (rgb: string) => `#${rgb.split(' ').map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
  const light = hex(p[400]);
  const dark = hex(p[700]);
  return `<svg width="44" height="44" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><rect width="44" height="44" rx="12" fill="url(#g)"/><path d="M16.5 16V14.5a5.5 5.5 0 0 1 11 0V16" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/><rect x="10" y="15" width="24" height="21" rx="4.5" fill="#FFFFFF"/><g stroke="${dark}" stroke-width="2.2" stroke-linecap="round"><path d="M16 21v10M20 21v10M24 21v10M28 21v10"/><path d="M13.5 29.5L30.5 22.5"/></g></svg>`;
}

let uploadedLogo = '';
/** Sets the tab icon: the uploaded logo, or the built-in one in the theme's colours. Called by store.ts too. */
export function refreshFavicon(logo?: string) {
  if (typeof document === 'undefined') return;
  if (logo !== undefined) uploadedLogo = logo;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!icon) return;
  icon.href = uploadedLogo || `data:image/svg+xml,${encodeURIComponent(defaultLogoSvg(current))}`;
  icon.removeAttribute('type'); // an uploaded logo may be PNG/JPG
}

/** Applies a theme to the whole storefront. */
export function applyTheme(t: StoreTheme) {
  current = t;
  const root = document.documentElement;
  for (const [k, v] of Object.entries(themeVars(t))) root.style.setProperty(k, v);
  root.classList.remove('store-themed', 'store-dark', 'store-r-sharp', 'store-r-round', 'store-sp-compact', 'store-sp-spacious');
  for (const c of themeClasses(t, isDark(t)).split(' ')) root.classList.add(c);
  root.style.colorScheme = isDark(t) ? 'dark' : 'light';
  loadFont(t.font);
  refreshFavicon();
  listeners.forEach((l) => l());
  // "Follow the device": switch when the visitor changes their system setting.
  stopAuto?.();
  stopAuto = null;
  if (t.mode === 'auto' && window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const h = () => applyTheme(current);
    mq.addEventListener('change', h);
    stopAuto = () => mq.removeEventListener('change', h);
  }
}

/** Storefront start-up (main.tsx). Never throws: keeps the default look if the API is down. */
export async function loadTheme() {
  try {
    const r = await axios.get<StoreTheme>(`${apiEndpoint}theme`, { timeout: 5000 });
    applyTheme({ ...DEFAULT_THEME, ...r.data });
  } catch {
    applyTheme(DEFAULT_THEME);
  }
}
