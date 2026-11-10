import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { addToCart } from '../../store/slices/shop.slice'
import { toast } from '../common/toast'
import { Breadcrumbs } from '../common/ui'
import { money, type StoreProduct } from '../homepage/homeData'
import { currencySymbol, formatMoney } from '../../config/store';
import { type StoreServiceSettings, type StoreStaySettings, cancellationText, durationText, locationLabel, stayCancellationText, stayFacts } from '../booking/bookingApi'

/** GET /api/products/:id */
export interface CatalogProduct extends StoreProduct {
  description: string
  images: string[]
  /** Units in stock, or null when stock isn't tracked. */
  stock: number | null
  subcategory: string
  options: { name: string; values: string[] }[]
  variants: { key: string; price: number; inStock: boolean }[]
  /** "service" = booked by appointment; "stay" = booked by the night (no cart for either). */
  type?: 'physical' | 'service' | 'stay'
  /** Booking setup; only for services. */
  service?: StoreServiceSettings | null
  /** Nightly booking setup; only for stays. */
  stay?: StoreStaySettings | null
}

/** Product page for products from the catalog API. */
export default function CatalogProductView({ product: p }: { product: CatalogProduct }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [imageIndex, setImageIndex] = useState(0)
  const [variantKey, setVariantKey] = useState(p.variants.find((v) => v.inStock)?.key ?? p.variants[0]?.key ?? '')
  const [qty, setQty] = useState(1)

  const variant = p.variants.find((v) => v.key === variantKey)
  const price = variant?.price ?? p.price
  const inStock = variant ? variant.inStock : p.inStock
  const maxQty = !variant && p.stock !== null && p.inStock ? Math.max(1, p.stock) : 99
  const images = p.images.length ? p.images : p.image ? [p.image] : []

  const add = () => {
    dispatch(addToCart({
      key: variant ? `p-${p.id}-${variant.key}` : `p-${p.id}`,
      id: p.id,
      name: variant ? `${p.name} (${variant.key})` : p.name,
      price,
      image: images[0] ?? '',
      vatIncluded: p.vatIncluded,
      variant: variant?.key,
      quantity: qty,
    }))
  }

  const s = p.type === 'service' ? p.service ?? null : null
  const st = p.type === 'stay' ? p.stay ?? null : null

  return (
    <>
      <Breadcrumbs items={[
        ...(p.category ? [{ label: p.category.name, to: `/category/${p.category.slug}` }] : []),
        { label: p.name },
      ]} />
      <div className="grid gap-10 px-4 my-4 lg:grid-cols-2 md:grid-cols-2 sm:grid-cols-1 xs:grid-cols-1 2xs:grid-cols-1 items-start text-left">
        {/* Gallery */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-center rounded-2xl border border-[#EAECF0] bg-[#F9FAFB] h-[440px] sm:h-[320px] overflow-hidden">
            {images[imageIndex]
              ? <img src={images[imageIndex]} alt={p.name} className="max-h-full max-w-full object-contain p-6" />
              : <span className="text-sm text-[#98A2B3]">No image</span>}
          </div>
          {images.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {images.map((src, i) => (
                <button key={src + i} type="button" onClick={() => setImageIndex(i)} aria-label={`Show image ${i + 1}`} aria-pressed={i === imageIndex}
                  className={`h-16 w-16 rounded-lg border bg-white p-1 ${i === imageIndex ? 'border-brand-700 ring-2 ring-brand-100' : 'border-[#EAECF0] hover:border-brand-300'}`}>
                  <img src={src} alt="" className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col gap-5 max-w-[480px]">
          <div className="flex flex-col gap-2">
            {st
              ? <span className="self-start rounded-2xl border border-[#B2DDFF] bg-[#EFF8FF] px-3 py-1 text-sm font-medium text-[#175CD3]">Place to stay · {stayFacts(st)}</span>
              : s
              ? <span className="self-start rounded-2xl border border-[#D9D6FE] bg-[#F4F3FF] px-3 py-1 text-sm font-medium text-[#5925DC]">Book an appointment · {durationText(s.durationMin)}</span>
              : !inStock
              ? <span className="self-start rounded-2xl border border-[#FECDCA] bg-[#FEF3F2] px-3 py-1 text-sm font-medium text-[#B42318]">Out of stock</span>
              : p.lowStock !== null && !variant
                ? <span className="self-start rounded-2xl border border-[#f9dbaf] bg-[#fef6ee] px-3 py-1 text-sm font-medium text-[#b93815]">Only {p.lowStock} left</span>
                : <span className="self-start rounded-2xl border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-1 text-sm font-medium text-[#067647]">In stock</span>}
            <h1 className="text-3xl font-semibold text-black">{p.name}</h1>
            {p.brand && <p className="text-sm text-[#667085]">Brand: <span className="font-medium text-[#344054]">{p.brand}</span></p>}
          </div>

          <p className="flex flex-wrap items-baseline gap-2">
            <span className="text-2xl font-semibold text-black">{currencySymbol()} {money(price)}</span>
            {st && <span className="text-base text-[#475467]">/ night</span>}
            {!variant && p.compareAtPrice !== null && (
              <>
                <span className="text-lg text-[#98A2B3] line-through">{money(p.compareAtPrice)}</span>
                <span className="rounded-full bg-accent-500 px-2 py-0.5 text-xs font-semibold text-white">Save {p.discountPercent}%</span>
              </>
            )}
          </p>

          {p.variants.length > 0 && (
            <label className="flex flex-col gap-1.5 text-sm font-medium text-[#344054]">
              {p.options.map((o) => o.name).join(' / ') || 'Option'}
              <select value={variantKey} onChange={(e) => setVariantKey(e.target.value)} className="h-11 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm">
                {p.variants.map((v) => <option key={v.key} value={v.key} disabled={!st && !v.inStock}>{v.key} — {currencySymbol()} {money(v.price)}{st ? ' / night' : v.inStock ? '' : ' (sold out)'}</option>)}
              </select>
            </label>
          )}

          {st ? (
            <div className="flex flex-col gap-4">
              <ul className="flex flex-col gap-2 rounded-xl border border-[#EAECF0] bg-[#F9FAFB] p-4 text-sm text-[#344054]">
                {st.address && <li><b className="font-semibold">Where:</b> {st.address}</li>}
                <li><b className="font-semibold">Check-in:</b> from {st.checkInTime} · <b className="font-semibold">Check-out:</b> by {st.checkOutTime}</li>
                <li><b className="font-semibold">Stay:</b> {st.minNights === st.maxNights ? `${st.minNights} night${st.minNights === 1 ? '' : 's'}` : `${st.minNights}–${st.maxNights} nights`}</li>
                {st.weekendPrice ? <li><b className="font-semibold">Fri & Sat nights:</b> {formatMoney(st.weekendPrice)}</li> : null}
                {st.cleaningFee > 0 && <li><b className="font-semibold">Cleaning fee:</b> {formatMoney(st.cleaningFee)} per stay</li>}
                {st.extraGuestFee > 0 && st.guestsIncluded < st.maxGuests && <li><b className="font-semibold">Extra guests:</b> {formatMoney(st.extraGuestFee)} per night after {st.guestsIncluded}</li>}
                {st.deposit ? <li><b className="font-semibold">Deposit:</b> {formatMoney(st.deposit)} to book, the rest at check-in</li> : null}
                <li className="text-[#667085]">{stayCancellationText(st.cancellationDays)}</li>
              </ul>
              {st.amenities.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h2 className="text-sm font-semibold text-[#101828]">Amenities</h2>
                  <ul className="flex flex-wrap gap-2">
                    {st.amenities.map((a) => <li key={a} className="rounded-full border border-[#EAECF0] bg-white px-3 py-1 text-sm text-[#344054]">{a}</li>)}
                  </ul>
                </div>
              )}
              <button
                type="button"
                onClick={() => navigate(`/stay/${p.id}${variant ? `?variant=${encodeURIComponent(variant.key)}` : ''}`)}
                className="w-full rounded-lg bg-brand-800 py-3 text-base font-semibold text-white hover:bg-brand-900"
              >
                Check availability & book
              </button>
              {st.houseRules && (
                <div className="border-t border-dashed border-[#D0D5DD] pt-4">
                  <h2 className="text-sm font-semibold text-[#101828]">House rules</h2>
                  <p className="mt-1 whitespace-pre-line text-sm text-[#475467]">{st.houseRules}</p>
                </div>
              )}
            </div>
          ) : s ? (
            <div className="flex flex-col gap-4">
              <ul className="flex flex-col gap-2 rounded-xl border border-[#EAECF0] bg-[#F9FAFB] p-4 text-sm text-[#344054]">
                <li><b className="font-semibold">Duration:</b> {durationText(s.durationMin)}</li>
                <li><b className="font-semibold">Where:</b> {locationLabel[s.location]}{s.location !== 'at_customer' && s.locationDetails ? ` — ${s.locationDetails}` : s.location === 'at_customer' && s.locationDetails ? ` (${s.locationDetails})` : ''}</li>
                {s.providers.length > 0 && <li><b className="font-semibold">With:</b> {s.providers.join(', ')}</li>}
                {s.deposit ? <li><b className="font-semibold">Deposit:</b> {formatMoney(Math.min(s.deposit, price))} to book, the rest at the appointment</li> : null}
                <li className="text-[#667085]">{cancellationText(s.cancellationHours)}</li>
              </ul>
              <button
                type="button"
                onClick={() => navigate(`/book/${p.id}${variant ? `?variant=${encodeURIComponent(variant.key)}` : ''}`)}
                className="w-full rounded-lg bg-brand-800 py-3 text-base font-semibold text-white hover:bg-brand-900"
              >
                Book appointment
              </button>
            </div>
          ) : (<>
          <div className="flex gap-3">
            <div className="flex items-center justify-between w-36 rounded-lg border border-[#d0d5dd] px-3 py-2.5">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity" className="px-2 text-lg disabled:opacity-40">−</button>
              <span className="font-semibold tabular-nums text-[#344054]" aria-live="polite">{qty}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="Increase quantity" className="px-2 text-lg disabled:opacity-40">+</button>
            </div>
            <button
              type="button"
              disabled={!inStock}
              onClick={() => { add(); toast({ message: `${p.name} added to cart`, image: images[0], actionLabel: 'View cart', actionTo: '/shopping' }) }}
              className="flex-1 rounded-lg bg-brand-50 py-3 text-base font-semibold text-brand-900 hover:bg-brand-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Add to Cart
            </button>
          </div>
          <button
            type="button"
            disabled={!inStock}
            onClick={() => { add(); navigate('/checkout') }}
            className="w-full rounded-lg bg-brand-800 py-3 text-base font-semibold text-white hover:bg-brand-900 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Buy Now
          </button>
          </>)}

          {p.description && (
            <div className="border-t border-dashed border-[#D0D5DD] pt-5">
              <h2 className="text-lg font-semibold text-[#101828]">Description</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#475467]">{p.description}</p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
