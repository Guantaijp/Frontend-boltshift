import { Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import label from '../../assets/Label.svg'
import { addToCart } from '../../store/slices/shop.slice'
import { toast } from '../common/toast'
import { money, type StoreProduct } from './homeData'
import { ProductCard, toShopProduct } from './ProductShelf'
import { currencySymbol } from '../../config/store';

/** "Special Offer": the first hand-picked product as a big card, the rest as tiles. */
export default function SpecialOfferSection({ title, products }: { title: string; products: StoreProduct[] }) {
  const dispatch = useDispatch()
  const [hero, ...rest] = products
  if (!hero) return null

  return (
    <section className="mx-4 my-12" aria-labelledby="special-offer-title">
      <div className="flex items-center px-4">
        <img src={label} alt="" />
        <h2 id="special-offer-title" className="mx-1 mt-2 text-2xl font-semibold text-black">{title}</h2>
      </div>
      <div className="px-4 my-8 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-cols-1 sm:grid-cols-1 xs:grid-cols-1 2xs:grid-cols-1 items-start">
        <div className="grid grid-cols-2 sm:grid-cols-1 xs:grid-cols-1 2xs:grid-cols-1 items-center gap-6 rounded-2xl border border-[#eaecf0] bg-gradient-to-br from-brand-50 to-white p-6">
          <Link to={`/detail/${hero.id}`} className="block rounded-xl bg-white p-4" aria-label={hero.name}>
            {hero.image ? <img src={hero.image} alt="" className="mx-auto h-56 object-contain" /> : <span className="block h-56" aria-hidden />}
          </Link>
          <div className="flex flex-col items-start gap-3 text-left">
            {hero.discountPercent > 0 && <span className="rounded-full bg-accent-500 px-2.5 py-1 text-xs font-semibold text-white">Save {hero.discountPercent}%</span>}
            <Link to={`/detail/${hero.id}`} className="text-xl font-semibold text-[#101828] hover:text-brand-700">{hero.name}</Link>
            {hero.brand && <p className="text-sm text-[#475467]">{hero.brand}</p>}
            <p>
              <span className="text-2xl font-semibold text-brand-700">{currencySymbol()} {money(hero.price)}</span>{' '}
              {hero.compareAtPrice !== null && <span className="text-[#98A2B3] line-through">{money(hero.compareAtPrice)}</span>}
            </p>
            {hero.lowStock !== null && <p className="text-sm text-[#B54708]">Only {hero.lowStock} left</p>}
            <button
              type="button"
              disabled={!hero.inStock}
              onClick={() => {
                dispatch(addToCart(toShopProduct(hero)))
                toast({ message: `${hero.name} added to cart`, image: hero.image || undefined, actionLabel: 'View cart', actionTo: '/shopping' })
              }}
              className="mt-2 rounded-lg bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-900 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {hero.inStock ? 'Add to Cart' : 'Sold out'}
            </button>
          </div>
        </div>
        {rest.length > 0 && (
          <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
            {rest.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </div>
    </section>
  )
}
