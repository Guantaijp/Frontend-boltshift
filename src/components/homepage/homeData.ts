import { getRequest } from '../../config/axiosConfig'
import { currencyLocale } from '../../config/store';

/** A product as the storefront sees it (GET /api/homepage, GET /api/products/:id). */
export interface StoreProduct {
  id: number
  name: string
  slug: string
  image: string
  /** What the shopper pays. */
  price: number
  /** Original price when on sale (for the strike-through), else null. */
  compareAtPrice: number | null
  discountPercent: number
  inStock: boolean
  /** Units left when running low, else null. */
  lowStock: number | null
  brand: string
  /** Price already contains VAT. */
  vatIncluded?: boolean
  category: { name: string; slug: string } | null
  /** "physical" (cart), "service" (book a time) or "stay" (book nights). */
  type?: 'physical' | 'service' | 'stay'
}

/** Services and stays are booked from their own page, not added to the cart. */
export const bookingLink = (p: Pick<StoreProduct, 'id' | 'type'>) =>
  p.type === 'stay' ? { to: `/stay/${p.id}`, label: 'Check dates' } : p.type === 'service' ? { to: `/book/${p.id}`, label: 'Book now' } : null

export interface HomeBanner { id: string; title: string; subtitle: string; cta: string; link: string; image: string }
export interface HomeCategory { id: number; name: string; slug: string; icon: string }

export type HomeSection =
  | { key: 'categories'; title: string; categories: HomeCategory[] }
  | { key: 'hot'; title: string }
  | { key: 'featured' | 'special' | 'trending' | 'popular' | 'brands'; title: string; products: StoreProduct[] }

export interface HomepageData { banners: HomeBanner[]; sections: HomeSection[] }

/** The published homepage (managed in Admin → Marketing → Homepage). */
export const fetchHomepage = () => getRequest('homepage') as Promise<HomepageData>

export const money = (n: number) => n.toLocaleString(currencyLocale())
