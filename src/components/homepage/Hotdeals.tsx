import { useCallback, useEffect, useState } from 'react'
import fire from '../../assets/Fire.svg'
import HotedealCard, { type LiveDealItem } from './HotedealCard'
import { getRequest } from '../../config/axiosConfig'
import { shelfSection } from './gridClasses'

interface LiveDeals {
  deals: { id: number; title: string; endsAt: string; items: LiveDealItem[] }[]
  next: { title: string; startsAt: string } | null
  serverTime: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Ticking countdown boxes (Days : Hrs : Mins : Sec). */
function Countdown({ msLeft }: { msLeft: number }) {
  const total = Math.max(0, Math.floor(msLeft / 1000))
  const parts: [string, number][] = [
    ['Days', Math.floor(total / 86_400)],
    ['Hrs', Math.floor((total % 86_400) / 3600)],
    ['Mins', Math.floor((total % 3600) / 60)],
    ['Sec', total % 60],
  ]
  return (
    <div className="flex items-start gap-1.5" role="timer" aria-label={`Ends in ${parts.map(([l, v]) => `${v} ${l}`).join(' ')}`}>
      {parts.map(([label, value], i) => (
        <div key={label} className="flex items-start gap-1.5">
          {i > 0 && <span className="h-10 flex items-center text-lg text-brand-950" aria-hidden>:</span>}
          <div className="flex flex-col items-center gap-1">
            <span className="flex items-center justify-center h-10 w-10 rounded bg-brand-950 text-lg text-white tabular-nums">{pad(value)}</span>
            <span className="text-[10px] text-brand-950">{label}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Homepage "Hot Deals Today": products in the live flash deal (managed in Admin → Marketing → Flash deals). */
function Hotdeals() {
  const [data, setData] = useState<LiveDeals | null>(null)
  // Offset between our clock and the server's, so the countdown is right even if this device's clock isn't.
  const [skew, setSkew] = useState(0)
  const [now, setNow] = useState(Date.now())

  const load = useCallback(() => {
    getRequest('deals/live')
      .then((d: LiveDeals) => {
        setSkew(Date.parse(d.serverTime) - Date.now())
        setData(d)
      })
      .catch(() => setData({ deals: [], next: null, serverTime: new Date().toISOString() }))
  }, [])

  useEffect(load, [load])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const deal = data?.deals[0]
  const serverNow = now + skew
  const msLeft = deal ? Date.parse(deal.endsAt) - serverNow : 0
  const nextStartsIn = data?.next ? Date.parse(data.next.startsAt) - serverNow : Infinity

  // When the deal ends (or the next one starts), fetch again.
  useEffect(() => {
    if ((deal && msLeft <= 0) || (!deal && nextStartsIn <= 0)) load()
  }, [deal, msLeft <= 0, nextStartsIn <= 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // Nothing live: hide the section rather than show an empty shelf.
  if (!deal || msLeft <= 0) return null
  const items = data!.deals.flatMap((d) => d.items)

  return (
    <section className={shelfSection} aria-labelledby="hot-deals-title">
      <div className="flex flex-wrap items-center justify-between gap-4 px-2 tab:px-4">
        <div className="flex items-center">
          <img src={fire} alt="" />
          <h2 id="hot-deals-title" className="mx-1 mt-2 text-2xl font-semibold text-black">Hot Deals Today</h2>
          <span className="ml-2 mt-2 text-sm text-[#475467] sm:hidden xs:hidden 2xs:hidden">{deal.title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-brand-950">Ends in</span>
          <Countdown msLeft={msLeft} />
        </div>
      </div>
      <HotedealCard items={items} />
    </section>
  )
}

export default Hotdeals
