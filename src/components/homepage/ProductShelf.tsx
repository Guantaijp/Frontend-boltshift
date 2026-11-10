import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import Selected from '../../assets/State=Selected.svg'
import Default from '../../assets/State=Default.svg'
import { addToCart, selectWishlist, toggleWishlist } from '../../store/slices/shop.slice'
import { toast } from '../common/toast'
import { bookingLink, money, type StoreProduct } from './homeData'
import { currencySymbol } from '../../config/store';
import { shelfGrid, shelfSection, shelfTile } from './gridClasses'

/** Cart/wishlist entry for a catalog product (key is unique across sources). */
export const toShopProduct = (p: StoreProduct) => ({ key: `p-${p.id}`, id: p.id, name: p.name, price: p.price, image: p.image, vatIncluded: p.vatIncluded })

/** Product tile used across homepage shelves. Links to the product page. */
export function ProductCard({ product: p }: { product: StoreProduct }) {
  const dispatch = useDispatch()
  const wishlist = useSelector(selectWishlist)
  const item = toShopProduct(p)
  const saved = wishlist.some((w) => w.key === item.key)
  const booking = bookingLink(p)

  return (
    <div className={`myComponent ${shelfTile}`}>
      <div className="flex flex-col justify-between rounded-xl h-full min-h-72 gap-2 relative overflow-hidden pb-3 bg-white">
        <Link to={`/detail/${p.id}`} className="block self-stretch h-40 relative overflow-hidden rounded-t-xl bg-[#F2F4F7]" aria-label={p.name}>
          {p.image
            ? <img src={p.image} alt="" loading="lazy" className={`h-40 w-full object-contain ${p.inStock ? '' : 'opacity-50'}`} />
            : <span className="block h-40 w-full" aria-hidden />}
          {p.discountPercent > 0 && <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-full bg-accent-500 text-white text-[11px] font-semibold">-{p.discountPercent}%</span>}
        </Link>
        <button
          type="button"
          className="absolute top-2 right-2"
          aria-pressed={saved}
          aria-label={saved ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
          onClick={() => { dispatch(toggleWishlist(item)); toast(saved ? 'Removed from wishlist' : 'Saved to wishlist') }}
        >
          <img src={saved ? Selected : Default} alt="" />
        </button>
        <div className="flex flex-col gap-1 px-3">
          <Link to={`/detail/${p.id}`} className="line-clamp-1 text-xs font-medium text-left text-black hover:text-brand-700" title={p.name}>{p.name}</Link>
          <p className="text-xs text-left">
            <span className="font-semibold text-brand-700">{currencySymbol()} {money(p.price)}</span>{' '}
            {p.compareAtPrice !== null && <span className="text-[#98A2B3] line-through">{money(p.compareAtPrice)}</span>}
          </p>
          <p className={`text-[11px] text-left ${!p.inStock ? 'text-[#B42318]' : p.lowStock !== null ? 'text-[#B54708]' : booking ? 'text-[#475467]' : 'text-transparent'}`}>
            {!p.inStock ? 'Out of stock' : p.lowStock !== null ? `Only ${p.lowStock} left` : p.type === 'stay' ? 'per night' : booking ? 'By appointment' : '·'}
          </p>
          {booking ? (
            <Link to={booking.to} className="myBtn flex justify-center items-center self-stretch gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#d0d5dd] text-sm font-medium text-[#344054]">{booking.label}</Link>
          ) : <button
            type="button"
            disabled={!p.inStock}
            onClick={() => {
              dispatch(addToCart(item))
              toast({ message: `${p.name} added to cart`, image: p.image || undefined, actionLabel: 'View cart', actionTo: '/shopping' })
            }}
            className="myBtn flex justify-center items-center self-stretch gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#d0d5dd] text-sm font-medium text-[#344054] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {p.inStock ? 'Add to Cart' : 'Sold out'}
          </button>}
        </div>
      </div>
    </div>
  )
}

/** A titled row of product tiles. */
export default function ProductShelf({ title, icon, products }: { title: string; icon: string; products: StoreProduct[] }) {
  const id = `shelf-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return (
    <section className={shelfSection} aria-labelledby={id}>
      <div className="flex items-center px-2 tab:px-4">
        <img src={icon} alt="" />
        <h2 id={id} className="mx-1 mt-2 text-2xl font-semibold text-black">{title}</h2>
      </div>
      <div style={{ maxWidth: '100%' }} className={shelfGrid}>
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  )
}
