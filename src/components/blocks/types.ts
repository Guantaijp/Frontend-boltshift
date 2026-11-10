/**
 * Page sections ("blocks"). Every storefront page, including the home page, is a list of these,
 * edited in Admin → Content → Pages. The server checks their shape (backend content.blocks.ts).
 */

export type Background = 'none' | 'light' | 'tint' | 'brand' | 'dark';
export type Align = 'left' | 'center';

interface Base<T extends string> {
  id: string;
  type: T;
  /** Hidden sections stay in the editor but aren't shown to shoppers. */
  hidden: boolean;
  background?: Background;
  /** Lets links jump here: anchor "pricing" → #pricing (or /about#pricing). */
  anchor?: string;
  /** Section width (all section types). Empty = contained in the site column. */
  sectionWidth?: SectionWidth;
  /** Space above and below. Empty = the theme's default. */
  sectionSpacing?: SectionSpace;
}

export type SectionWidth = 'contained' | 'wide' | 'full' | 'edge';
export type SectionSpace = 'none' | 'small' | 'normal' | 'large';

export type ShopSectionKey = 'categories' | 'hot' | 'featured' | 'special' | 'trending' | 'popular' | 'brands';

export interface HeroBlock extends Base<'hero'> {
  /** simple = page title · banner = coloured box · centered · split = text + image · cover = text over a photo */
  style: 'simple' | 'banner' | 'centered' | 'split' | 'cover';
  eyebrow: string;
  heading: string;
  text: string;
  buttonLabel?: string;
  buttonLink?: string;
  secondaryLabel?: string;
  secondaryLink?: string;
  image?: string;
  align?: Align;
}
export interface TextBlock extends Base<'text'> {
  heading?: string;
  /** Light Markdown (see components/info/markdown.tsx). */
  body: string;
  /** "On this page" menu from the ## headings (policies). */
  toc?: boolean;
  showUpdated?: boolean;
  width?: 'narrow' | 'wide';
}
export interface FeaturesBlock extends Base<'features'> {
  heading: string;
  text: string;
  columns?: 2 | 3 | 4;
  style?: 'cards' | 'plain';
  align?: Align;
  items: { icon: string; title: string; text: string; link?: string }[];
}
export interface ImageTextBlock extends Base<'imageText'> {
  eyebrow?: string;
  heading: string;
  body: string;
  image: string;
  imageSide?: 'left' | 'right';
  buttonLabel?: string;
  buttonLink?: string;
}
/** One large photo. */
export interface ImageBlock extends Base<'image'> {
  image: string;
  caption: string;
  width?: 'wide' | 'full';
  link?: string;
}
/** Numbered steps: how it works, a process, a timeline. */
export interface StepsBlock extends Base<'steps'> {
  heading: string;
  text: string;
  items: { title: string; text: string }[];
}
/** Two or three columns of text. */
export interface ColumnsBlock extends Base<'columns'> {
  heading: string;
  columns: { heading: string; body: string }[];
}
/** A Google map of an address (the store's address when empty). */
export interface MapBlock extends Base<'map'> {
  heading: string;
  text: string;
  address: string;
}
export interface StatsBlock extends Base<'stats'> {
  heading: string;
  text: string;
  items: { value: string; label: string }[];
}
export interface TestimonialsBlock extends Base<'testimonials'> {
  heading: string;
  text: string;
  items: { quote: string; name: string; role: string; avatar?: string; rating?: number }[];
}
export interface TeamBlock extends Base<'team'> {
  heading: string;
  text: string;
  members: { name: string; role: string; photo: string; bio: string }[];
}
export interface LogosBlock extends Base<'logos'> {
  heading: string;
  items: { logo: string; name: string; link?: string }[];
}
export interface GalleryBlock extends Base<'gallery'> {
  heading: string;
  text: string;
  columns?: 2 | 3 | 4;
  items: { image: string; caption: string; link?: string }[];
}
export interface PricingBlock extends Base<'pricing'> {
  heading: string;
  text: string;
  plans: {
    name: string; price: string; period: string; description: string; features: string; buttonLabel: string; buttonLink: string; highlighted: boolean;
    /** A catalogue item this plan sells or books: its button goes to checkout or booking. 0 / missing = use buttonLink. */
    productId?: number;
  }[];
}
export interface FaqBlock extends Base<'faq'> {
  heading: string;
  text: string;
  /** help = questions from Content → FAQs (optionally one section) · custom = the items below */
  source: 'help' | 'custom';
  group?: string;
  items: { question: string; answer: string }[];
}
export interface CtaBlock extends Base<'cta'> {
  heading: string;
  text: string;
  buttonLabel: string;
  buttonLink: string;
  secondaryLabel?: string;
  secondaryLink?: string;
}
export interface VideoBlock extends Base<'video'> {
  heading: string;
  text: string;
  videoUrl: string;
}
export interface ContactBlockData extends Base<'contact'> {
  heading: string;
  text: string;
  showDetails: boolean;
  showForm: boolean;
}
export interface SpacerBlock extends Base<'spacer'> {
  size?: 'sm' | 'md' | 'lg';
  line?: boolean;
}
/** The banner carousel from Marketing → Homepage. */
export type BannersBlock = Base<'banners'>;
/** One shop section from Marketing → Homepage (it fills the products). */
export interface ShopBlock extends Base<'shop'> {
  section: ShopSectionKey;
  /** Overrides the section's usual title. */
  heading?: string;
}
/** A grid of products from the catalogue. */
export interface ProductsBlock extends Base<'products'> {
  heading: string;
  /** Category slug, or '' for every category. */
  category: string;
  sort: 'popular' | 'latest' | 'price-asc' | 'price-desc';
  limit: number;
  /** '' = everything · physical = products · service = bookable services · stay = rooms and rentals */
  kind?: '' | 'physical' | 'service' | 'stay';
  /** Hand-picked items, in this order (the filters above are ignored when set). */
  productIds?: number[];
}
/** A big search bar that opens the store search, with optional popular searches. */
export interface SearchBlock extends Base<'search'> {
  heading: string;
  text: string;
  placeholder: string;
  buttonLabel: string;
  links: { label: string; link: string }[];
}

export type Block =
  | HeroBlock | TextBlock | FeaturesBlock | ImageTextBlock | ImageBlock | StepsBlock | ColumnsBlock | MapBlock | StatsBlock | TestimonialsBlock | TeamBlock | LogosBlock
  | GalleryBlock | PricingBlock | FaqBlock | CtaBlock | VideoBlock | ContactBlockData | SpacerBlock
  | BannersBlock | ShopBlock | ProductsBlock | SearchBlock;

export type BlockType = Block['type'];

/** A page as the storefront gets it (GET /api/pages/:slug). */
export interface StorePage {
  slug: string;
  title: string;
  summary: string;
  blocks: Block[];
  updatedAt?: string | null;
}

/** youtube.com/watch?v=…, youtu.be/…, vimeo.com/… → an embeddable player URL, or null. */
export function embedUrl(url: string): string | null {
  const yt = url.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/^https:\/\/(?:player\.)?vimeo\.com\/(?:video\/)?(\d{4,12})/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}
