import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { HomeBanner } from './homeData'

const ROTATE_MS = 6000

function BannerLink({ to, className, children }: { to: string; className: string; children: React.ReactNode }) {
  return to.startsWith('/')
    ? <Link to={to} className={className}>{children}</Link>
    : <a href={to} className={className} rel="noopener noreferrer">{children}</a>
}

/** Hero carousel of the active homepage banners (Admin → Marketing → Homepage). */
export default function HomeBanners({ banners }: { banners: HomeBanner[] }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = banners.length
  const current = banners[index % Math.max(1, count)]

  useEffect(() => {
    if (count < 2 || paused) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS)
    return () => clearInterval(t)
  }, [count, paused])

  if (!current) return null
  const go = (i: number) => setIndex((i + count) % count)

  return (
    <section
      className="mx-8 mt-6 mb-4"
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 to-brand-950 min-h-[260px] sm:min-h-[220px] flex items-center px-10 sm:px-6 py-10">
        <div className="relative z-10 max-w-[55%] sm:max-w-full text-left text-white" aria-live={paused ? 'polite' : 'off'}>
          <p className="text-3xl sm:text-2xl font-semibold leading-tight">{current.title}</p>
          {current.subtitle && <p className="mt-3 text-lg sm:text-base text-brand-100">{current.subtitle}</p>}
          <BannerLink to={current.link} className="theme-keep mt-6 inline-block rounded-lg bg-white px-5 py-2.5 text-base font-semibold text-brand-800 hover:bg-brand-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/50">
            {current.cta}
          </BannerLink>
        </div>
        {current.image && <img src={current.image} alt="" className="absolute right-6 bottom-0 h-[92%] max-w-[42%] object-contain sm:opacity-30" />}
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} aria-label="Previous banner" className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/20 text-white hover:bg-white/30">‹</button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Next banner" className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/20 text-white hover:bg-white/30">›</button>
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex gap-2">
              {banners.map((b, i) => (
                <button key={b.id} type="button" onClick={() => go(i)} aria-label={`Show banner ${i + 1}: ${b.title}`} aria-current={i === index % count} className={`h-2 rounded-full transition-all ${i === index % count ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'}`} />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
