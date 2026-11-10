import { adminClient as client, data } from './api';

export type SectionKey = 'categories' | 'hot' | 'featured' | 'special' | 'trending' | 'popular' | 'brands';

export interface HomeBanner {
  id: string;
  title: string;
  subtitle: string;
  cta: string;
  link: string;
  image: string;
  active: boolean;
  /** Kenya dates (YYYY-MM-DD), inclusive. */
  startsOn: string;
  endsOn: string;
}

export interface HomeSection {
  key: SectionKey;
  visible: boolean;
  /** Hand-picked sections only. */
  productIds: number[];
}

export interface HomepageConfig {
  banners: HomeBanner[];
  sections: HomeSection[];
}

export interface SectionInfo { title: string; source: 'auto' | 'manual'; rule: string }

export interface HomepageAdmin {
  draft: HomepageConfig;
  published: HomepageConfig;
  /** Draft differs from what shoppers see. */
  dirty: boolean;
  draftSavedAt: string;
  publishedAt: string;
  publishedBy: string;
  sectionInfo: Record<SectionKey, SectionInfo>;
}

export const homepageApi = {
  get: () => data(client.get<HomepageAdmin>('admin/homepage')),
  saveDraft: (config: HomepageConfig) => data(client.put<HomepageAdmin>('admin/homepage/draft', config)),
  publish: () => data(client.post<HomepageAdmin>('admin/homepage/publish')),
  discard: () => data(client.post<HomepageAdmin>('admin/homepage/discard')),
};

/** Today's date in Kenya (YYYY-MM-DD). */
export const kenyaToday = (days = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + days * 86_400_000));
