import React from 'react'
import { useDispatch, useSelector } from 'react-redux'
import fire2 from '../../assets/1F525_Fire_v13_Still 1.svg'
import Selected from '../../assets/State=Selected.svg'
import Default from '../../assets/State=Default.svg'
import { addToCart, selectWishlist, toggleWishlist } from '../../store/slices/shop.slice'
import { toast } from '../common/toast'
import { currencySymbol, currencyLocale } from '../../config/store';
import { shelfGrid, shelfTile } from './gridClasses';

/** One product in the live flash deal (from GET /api/deals/live). */
export interface LiveDealItem {
  productId: number
  name: string
  image: string
  /** Normal selling price */
  price: number
  dealPrice: number
  discountPercent: number
  unitsCap: number
  unitsLeft: number
  soldOut: boolean
}

const money = (n: number) => n.toLocaleString(currencyLocale())

/** Flash deal product cards for the homepage "Hot Deals Today" shelf. */
const HotedealCard: React.FC<{ items: LiveDealItem[] }> = ({ items }) => {
  const dispatch = useDispatch()
  const wishlist = useSelector(selectWishlist)

  return (
    <div style={{ maxWidth: '100%' }} className={shelfGrid}>
      {items.map((deal) => {
        const key = `p-${deal.productId}`
        const product = { key, id: deal.productId, name: deal.name, price: deal.dealPrice, image: deal.image }
        const saved = wishlist.some((w) => w.key === key)
        const leftPct = Math.round((deal.unitsLeft / Math.max(1, deal.unitsCap)) * 100)
        return (
          <div key={key} className={`myComponent ${shelfTile}`}>
            <div className="flex flex-col justify-between items-center rounded-xl h-full min-h-72 gap-2 relative overflow-hidden pb-3 bg-white">
              <div className="self-stretch rounded-tr-xl rounded-tl-xl h-40 relative overflow-hidden bg-[#F2F4F7]">
                {deal.image
                  ? <img src={deal.image} alt="" className={`h-40 w-full object-contain ${deal.soldOut ? 'opacity-50' : ''}`} />
                  : <span className="block h-40 w-full" aria-hidden />}
                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-full bg-accent-500 text-white text-[11px] font-semibold">-{deal.discountPercent}%</span>
                <button
                  type="button"
                  className="absolute top-2 right-2"
                  aria-pressed={saved}
                  aria-label={saved ? `Remove ${deal.name} from wishlist` : `Save ${deal.name} to wishlist`}
                  onClick={() => {
                    dispatch(toggleWishlist(product))
                    toast(saved ? 'Removed from wishlist' : 'Saved to wishlist')
                  }}
                >
                  <img src={saved ? Selected : Default} alt="" />
                </button>
              </div>
              <div className="flex flex-col justify-end items-start self-stretch gap-1 px-3">
                <p className="line-clamp-1 text-xs font-medium text-left text-black" title={deal.name}>{deal.name}</p>
                <p className="text-xs text-left break-words">
                  <span className="font-semibold text-brand-700">{currencySymbol()} {money(deal.dealPrice)}</span>{' '}
                  <span className="text-[#98A2B3] line-through">{money(deal.price)}</span>
                </p>
                <div className="flex items-center self-stretch gap-1">
                  <div className="flex-grow overflow-hidden rounded-lg bg-brand-200" aria-hidden>
                    <div className="bg-brand-700 h-1 rounded-full" style={{ width: `${leftPct}%` }} />
                  </div>
                  <img src={fire2} alt="" className="w-4 h-4" />
                  <p className="text-xs text-brand-700 whitespace-nowrap shrink-0">{deal.soldOut ? 'Sold out' : `${deal.unitsLeft} left`}</p>
                </div>
                <button
                  type="button"
                  disabled={deal.soldOut}
                  onClick={() => {
                    dispatch(addToCart(product))
                    toast({ message: `${deal.name} added to cart at the deal price`, image: deal.image || undefined, actionLabel: 'View cart', actionTo: '/shopping' })
                  }}
                  className="myBtn flex justify-center items-center self-stretch gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#d0d5dd] text-sm font-medium text-[#344054] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deal.soldOut ? 'Sold out' : 'Add to Cart'}
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default HotedealCard
