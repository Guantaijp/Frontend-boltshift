import { adminClient as client, data } from './api';
import type { StoreTheme } from '../config/theme';
import type { Block } from '../components/blocks/types';

/** Admin → Content: the storefront's pages (home included), help-centre FAQs and navbar. */

export type PageStatus = 'published' | 'changes' | 'draft';

export interface PageSummary {
  id: number;
  slug: string;
  title: string;
  /** published · changes = published with unpublished edits · draft = not on the store */
  status: PageStatus;
  /** Built-in: slug fixed, can't be deleted. */
  system: boolean;
  /** The home page (shown at /; can't be unpublished). */
  home: boolean;
  /** Its storefront address: / for the home page, else /<slug>. */
  path: string;
  inNavbar: boolean;
  updatedAt: string;
  updatedBy: string;
  publishedAt: string | null;
}

export interface PageFields {
  title: string;
  /** Description for search engines and link previews. */
  summary: string;
  blocks: Block[];
}

export interface PageDetail extends PageSummary, PageFields {
  published: PageFields | null;
}

export interface Faq {
  id: number;
  group: string;
  question: string;
  answer: string;
  visible: boolean;
  position: number;
}

export type FaqInput = Pick<Faq, 'group' | 'question' | 'answer' | 'visible'>;

export interface NavLink {
  id: string;
  label: string;
  kind: 'page' | 'custom';
  slug: string;
  url: string;
  newTab: boolean;
  /** Hidden links stay here but aren't shown to shoppers. */
  visible: boolean;
}

export interface NavigationConfig {
  links: NavLink[];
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
  announcement: { enabled: boolean; text: string; link: string; theme: 'brand' | 'dark' | 'accent' };
}

export interface NavigationAdmin {
  config: NavigationConfig;
  updatedAt: string;
  updatedBy: string;
}

export const MAX_NAV_LINKS = 10;

export const contentApi = {
  pages: () => data(client.get<PageSummary[]>('admin/content/pages')),
  page: (id: number) => data(client.get<PageDetail>(`admin/content/pages/${id}`)),
  createPage: (title: string, slug: string) => data(client.post<PageDetail>('admin/content/pages', { title, slug })),
  savePage: (id: number, fields: PageFields & { slug?: string }) => data(client.put<PageDetail>(`admin/content/pages/${id}`, fields)),
  publish: (id: number) => data(client.post<PageDetail>(`admin/content/pages/${id}/publish`)),
  unpublish: (id: number) => data(client.post<PageDetail>(`admin/content/pages/${id}/unpublish`)),
  discard: (id: number) => data(client.post<PageDetail>(`admin/content/pages/${id}/discard`)),
  deletePage: (id: number) => data(client.delete(`admin/content/pages/${id}`)),

  faqs: () => data(client.get<Faq[]>('admin/content/faqs')),
  createFaq: (f: FaqInput) => data(client.post<Faq>('admin/content/faqs', f)),
  updateFaq: (id: number, f: FaqInput) => data(client.patch<Faq>(`admin/content/faqs/${id}`, f)),
  deleteFaq: (id: number) => data(client.delete(`admin/content/faqs/${id}`)),
  reorderFaqs: (ids: number[]) => data(client.put<Faq[]>('admin/content/faqs/order', { ids })),

  navigation: () => data(client.get<NavigationAdmin>('admin/content/navigation')),
  saveNavigation: (config: NavigationConfig) => data(client.put<NavigationAdmin>('admin/content/navigation', config)),
};

/** "a-new-page" from "A new page!" */
export const toSlug = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export const newLinkId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---------- AI (Settings → AI) and the image library ----------

export type ContentAiStatus =
  | { available: true; provider: string; model: string; images: ImageAiStatus }
  | { available: false; reason: string; images: ImageAiStatus };
export type ImageAiStatus = { available: true; provider: string } | { available: false; reason: string };

export interface AiPageInput {
  brief: string;
  pageTitle: string;
  home: boolean;
  /** Allow shop sections (products, categories, banners). */
  shop: boolean;
  tone?: string;
  /** Section types to use, in order (e.g. from a template). */
  types?: string[];
  /** Current sections, to rewrite rather than start over. */
  current?: unknown[];
}

export interface AiPageResult {
  summary: string;
  blocks: Block[];
  /** Sections the AI couldn't write (they get the editor's starter text). */
  fallbackIds: string[];
  /** False when the AI couldn't plan the page and a standard layout was used. */
  planned: boolean;
}

export interface LibraryImage { url: string; size: number; at: string }

export const contentAiApi = {
  status: () => data(client.get<ContentAiStatus>('admin/content/ai/status')),
  /** Plans then writes section by section; slow models can take several minutes in total. */
  page: (body: AiPageInput) => data(client.post<AiPageResult>('admin/content/ai/page', body, { timeout: 900_000 })),
  section: (body: { block: Block; instruction: string; pageTitle?: string; brief?: string }) =>
    data(client.post<{ block: Block }>('admin/content/ai/section', body, { timeout: 300_000 })),
  image: (prompt: string, shape: 'landscape' | 'square' | 'portrait') =>
    data(client.post<{ url: string }>('admin/content/ai/image', { prompt, shape }, { timeout: 240_000 })),
  library: () => data(client.get<LibraryImage[]>('admin/uploads')),
};

/** The business description used for every AI request; kept in this browser. */
const BRIEF_KEY = 'content-ai-brief';
export const loadBrief = () => { try { return localStorage.getItem(BRIEF_KEY) ?? ''; } catch { return ''; } };
export const saveBrief = (v: string) => { try { localStorage.setItem(BRIEF_KEY, v); } catch { /* private mode */ } };

// ---------- Theme ----------

export interface ThemeAdmin { config: StoreTheme; updatedAt: string | null; updatedBy: string }

export const themeApi = {
  get: () => data(client.get<ThemeAdmin>('admin/content/theme')),
  save: (t: StoreTheme) => data(client.put<ThemeAdmin>('admin/content/theme', t)),
};

// ---------- Sample sites and backups ----------

export interface SampleSite {
  id: string;
  name: string;
  emoji: string;
  description: string;
  examples: string;
  theme: Omit<StoreTheme, 'logo'>;
  pages: { slug: string; title: string }[];
  /** "stays", "treatments"… or null for a site with nothing to buy or book. */
  listingNoun: string | null;
  /** Active catalogue items it will show (null = none needed). */
  listings: number | null;
  /** Looks like the site in use now. */
  current: boolean;
}

export interface SampleSiteDetail {
  id: string;
  name: string;
  theme: Omit<StoreTheme, 'logo'>;
  pages: { slug: string; title: string; summary: string; blocks: Block[] }[];
}

export interface ContentBackupRow { id: number; label: string; createdBy: string; createdAt: string }

export const presetsApi = {
  list: () => data(client.get<SampleSite[]>('admin/content/presets')),
  detail: (id: string) => data(client.get<SampleSiteDetail>(`admin/content/presets/${id}`)),
  apply: (id: string) => data(client.post<{ backupId: number; theme: StoreTheme; pages: string[] }>(`admin/content/presets/${id}/apply`, undefined, { timeout: 120_000 })),
  backups: () => data(client.get<ContentBackupRow[]>('admin/content/backups')),
  restore: (id: number) => data(client.post<{ backupId: number; theme: StoreTheme }>(`admin/content/backups/${id}/restore`, undefined, { timeout: 120_000 })),
};
