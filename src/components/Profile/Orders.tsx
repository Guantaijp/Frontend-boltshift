import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AccountShell } from '../common/Shells'
import { EmptyState, StatusBadge, btnPrimary, cardCls } from '../common/ui'
import { getRequest } from '../../config/axiosConfig'
import { returnApi, type ShopperReturn } from '../checkout/returnApi'
import { apiErrorMessage } from '../../config/apiClient'
import { currencyLocale, formatMoney } from '../../config/store'
import {
    estimatedDelivery, inTab, itemCount, statusLabel, type OrderTab, type PlacedOrder,
} from '../checkout/orderApi'

const TABS: { id: OrderTab; label: string; color: string; bg: string }[] = [
    { id: 'all', label: 'All', color: 'rgb(var(--brand-600))', bg: 'rgb(var(--brand-100))' },
    { id: 'ongoing', label: 'Ongoing', color: 'rgb(var(--brand-800))', bg: 'rgb(var(--brand-100))' },
    { id: 'completed', label: 'Completed', color: '#099250', bg: '#D3F8DF' },
    { id: 'pending', label: 'Pending', color: '#E04F16', bg: '#FDEAD7' },
    { id: 'cancelled', label: 'Cancelled', color: '#D92D20', bg: '#FEE4E2' },
    { id: 'returns', label: 'Returns & Refunds', color: '#475467', bg: '#F2F4F7' },
]

type SortKey = 'orderNo' | 'items' | 'total' | 'createdAt'
const PAGE = 10

const fmtDate = (d: Date | string) =>
    new Date(d).toLocaleDateString(currencyLocale(), { day: 'numeric', month: 'short', year: 'numeric' })

/** Local yyyy-mm-dd → start/end of that day. */
const dayStart = (s: string) => new Date(`${s}T00:00:00`)
const dayEnd = (s: string) => new Date(`${s}T23:59:59.999`)

function Stat({ label, count, amount, icon }: { label: string; count: number; amount: number; icon: React.ReactNode }) {
    return (
        <div className={`${cardCls} flex items-center gap-4 p-4 flex-1 min-w-[220px]`}>
            <div className="flex items-center justify-center w-12 h-12 rounded-full border-4 border-brand-100 bg-brand-50 text-brand-700" aria-hidden>{icon}</div>
            <div className="flex flex-col">
                <p className="text-sm font-semibold text-[#101828]">{label}</p>
                <p className="text-sm text-[#475467]"><span className="font-semibold text-[#101828]">{count}</span> {count === 1 ? 'order' : 'orders'}</p>
                <p className="text-sm font-semibold text-brand-700">{formatMoney(amount, 2)}</p>
            </div>
        </div>
    )
}

function SortHeader({ label, k, sort, onSort, className = '' }: { label: string; k: SortKey; sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void; className?: string }) {
    const active = sort.key === k
    return (
        <th scope="col" className={`px-4 py-3 text-left text-xs font-medium text-[#475467] ${className}`} aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
            <button type="button" onClick={() => onSort(k)} className="inline-flex items-center gap-1 hover:text-[#101828]">
                {label}
                <span aria-hidden className={active ? 'text-brand-700' : 'text-[#98A2B3]'}>{active ? (sort.dir === 1 ? '▲' : '▼') : '↕'}</span>
            </button>
        </th>
    )
}

/** /account/orders — the signed-in shopper's real orders (GET /api/orders/mine). */
function Orders() {
    const [orders, setOrders] = useState<PlacedOrder[] | null>(null)
    const [error, setError] = useState('')
    const [params, setParams] = useSearchParams()
    const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'all') as OrderTab
    const [query, setQuery] = useState('')
    const [from, setFrom] = useState('')
    const [to, setTo] = useState('')
    const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'createdAt', dir: -1 })
    const [page, setPage] = useState(0)

    const load = () => {
        setError('')
        Promise.all([getRequest('orders/mine'), returnApi.mine().catch(() => [] as ShopperReturn[])])
            .then(([o, returns]: [PlacedOrder[], ShopperReturn[]]) => {
                const withReturn = new Set(returns.map((r) => r.orderNo))
                setOrders(o.map((x) => ({ ...x, hasReturn: withReturn.has(x.orderNo) })))
            })
            .catch((err) => setError(apiErrorMessage(err, 'We couldn’t load your orders.')))
    }
    useEffect(load, [])
    useEffect(() => setPage(0), [tab, query, from, to, sort])

    const all = orders ?? []
    const live = all.filter((o) => o.status !== 'cancelled')
    const ongoing = all.filter((o) => inTab(o, 'ongoing'))
    const sum = (list: PlacedOrder[]) => list.reduce((n, o) => n + o.total, 0)

    const rows = useMemo(() => {
        const q = query.trim().toLowerCase()
        const list = all.filter((o) => {
            if (!inTab(o, tab)) return false
            const created = new Date(o.createdAt)
            if (from && created < dayStart(from)) return false
            if (to && created > dayEnd(to)) return false
            if (q && !o.orderNo.toLowerCase().includes(q) && !o.lines.some((l) => l.name.toLowerCase().includes(q))) return false
            return true
        })
        const val = (o: PlacedOrder) =>
            sort.key === 'items' ? itemCount(o) : sort.key === 'total' ? o.total : sort.key === 'orderNo' ? o.id : new Date(o.createdAt).getTime()
        return list.sort((a, b) => (val(a) - val(b)) * sort.dir)
    }, [all, tab, query, from, to, sort])

    const pages = Math.max(1, Math.ceil(rows.length / PAGE))
    const shown = rows.slice(page * PAGE, page * PAGE + PAGE)
    const onSort = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === 'createdAt' || key === 'total' ? -1 : 1 }))
    const setTab = (t: OrderTab) => setParams(t === 'all' ? {} : { tab: t }, { replace: true })
    const filtered = !!(query || from || to)

    return (
        <AccountShell page="Orders" title="Orders" icon={
            <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M16 9V6a4 4 0 0 0-8 0v3M3.6 10.35 3 16.75c-.17 1.82-.26 2.73.04 3.43a3 3 0 0 0 1.32 1.45C5.03 22 5.94 22 7.77 22h8.46c1.83 0 2.74 0 3.41-.37a3 3 0 0 0 1.32-1.45c.3-.7.22-1.61.05-3.43l-.6-6.4c-.15-1.54-.22-2.3-.56-2.89a3 3 0 0 0-1.3-1.17C17.94 6 17.17 6 15.63 6H8.37c-1.54 0-2.31 0-2.92.29a3 3 0 0 0-1.3 1.17c-.34.58-.41 1.35-.56 2.89Z" stroke="#1D4ED8" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
        }>
            {error ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
                    {error}
                    <button type="button" onClick={load} className="font-semibold underline">Try again</button>
                </div>
            ) : orders === null ? (
                <p className="py-16 text-center text-sm text-[#475467]" aria-live="polite">Loading your orders…</p>
            ) : !orders.length ? (
                <EmptyState title="No orders yet" message="When you place an order, it shows up here so you can track it." actionLabel="Start shopping" actionTo="/" />
            ) : (
            <div className="flex flex-col gap-6 pb-8">
                <div className="flex flex-wrap gap-4">
                    <Stat label="All orders" count={all.length} amount={sum(live)} icon={
                        <svg width={20} height={20} viewBox="0 0 24 24" fill="none"><path d="M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></svg>
                    } />
                    <Stat label="Ongoing" count={ongoing.length} amount={sum(ongoing)} icon={
                        <svg width={20} height={20} viewBox="0 0 24 24" fill="none"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM17.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" /></svg>
                    } />
                </div>
                <p className="-mt-3 text-xs text-[#667085]">Amounts exclude cancelled orders.</p>

                <div className={`${cardCls} overflow-hidden`}>
                    <div role="tablist" aria-label="Order status" className="flex gap-5 overflow-x-auto px-6 bg-[#F9FAFB] border-b border-[#EAECF0]">
                        {TABS.map((t) => {
                            const n = all.filter((o) => inTab(o, t.id)).length
                            const active = tab === t.id
                            return (
                                <button
                                    key={t.id} type="button" role="tab" aria-selected={active} onClick={() => setTab(t.id)}
                                    className={`flex items-center gap-1.5 whitespace-nowrap h-12 text-[15px] border-b-2 ${active ? 'font-semibold' : 'border-transparent'}`}
                                    style={{ color: t.color, borderColor: active ? t.color : 'transparent' }}
                                >
                                    <span className="px-1.5 rounded-md text-[13px] font-medium" style={{ backgroundColor: t.bg }}>{n}</span>
                                    {t.label}
                                </button>
                            )
                        })}
                    </div>

                    <div className="flex flex-wrap gap-3 px-6 py-5">
                        <label className="relative flex-[2_1_240px]">
                            <span className="sr-only">Search orders</span>
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2" width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden><path d="m21 21-4.35-4.35M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" stroke="#667085" strokeWidth={2} strokeLinecap="round" /></svg>
                            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by order no. or product"
                                className="w-full rounded-lg border border-[#D0D5DD] py-2.5 pl-10 pr-9 text-sm focus:outline-none focus:ring-4 focus:ring-brand-100" />
                            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085]">✕</button>}
                        </label>
                        <div className="flex flex-[1_1_300px] items-center gap-2 text-sm text-[#475467]">
                            <label className="flex flex-1 items-center gap-2">From
                                <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="flex-1 min-w-0 rounded-lg border border-[#D0D5DD] px-2 py-2 text-sm" />
                            </label>
                            <label className="flex flex-1 items-center gap-2">To
                                <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="flex-1 min-w-0 rounded-lg border border-[#D0D5DD] px-2 py-2 text-sm" />
                            </label>
                            {(from || to) && <button type="button" onClick={() => { setFrom(''); setTo('') }} className="text-sm font-semibold text-brand-700">Clear</button>}
                        </div>
                    </div>

                    {shown.length ? (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[760px] text-sm">
                                <thead className="bg-[#F9FAFB] border-y border-[#EAECF0]">
                                    <tr>
                                        <SortHeader label="Order No" k="orderNo" sort={sort} onSort={onSort} />
                                        <SortHeader label="Items" k="items" sort={sort} onSort={onSort} />
                                        <SortHeader label="Amount" k="total" sort={sort} onSort={onSort} />
                                        <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-[#475467]">Status</th>
                                        <SortHeader label="Date Created" k="createdAt" sort={sort} onSort={onSort} />
                                        <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-[#475467]">Delivery Date</th>
                                        <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-[#475467]"><span className="sr-only">View</span></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#EAECF0]">
                                    {shown.map((o) => {
                                        const eta = estimatedDelivery(o)
                                        return (
                                            <tr key={o.id} className="hover:bg-[#F9FAFB]">
                                                <td className="px-4 py-4"><Link to={`/account/orders/${o.orderNo}`} className="font-medium text-brand-700 hover:underline">{o.orderNo}</Link></td>
                                                <td className="px-4 py-4 text-[#475467]">{itemCount(o)}</td>
                                                <td className="px-4 py-4 font-medium text-[#101828] whitespace-nowrap">{formatMoney(o.total, 2)}</td>
                                                <td className="px-4 py-4"><StatusBadge status={statusLabel(o)} /></td>
                                                <td className="px-4 py-4 text-[#475467] whitespace-nowrap">{fmtDate(o.createdAt)}</td>
                                                <td className="px-4 py-4 text-[#475467] whitespace-nowrap">
                                                    {o.status === 'cancelled' ? '—' : o.status === 'delivered' ? 'Delivered' : eta ? `By ${fmtDate(eta)}` : '—'}
                                                </td>
                                                <td className="px-4 py-4">
                                                    <Link to={`/account/orders/${o.orderNo}`} aria-label={`View order ${o.orderNo}`} className="inline-flex p-1.5 rounded-lg text-[#475467] hover:bg-[#F2F4F7] hover:text-brand-700">
                                                        <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" stroke="currentColor" strokeWidth={2} /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth={2} /></svg>
                                                    </Link>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="px-6 pb-10">
                            <EmptyState
                                title={filtered ? 'No orders match' : 'Nothing here'}
                                message={filtered ? 'Try another search or date range.' : `You have no ${TABS.find((t) => t.id === tab)!.label.toLowerCase()} orders.`}
                            />
                        </div>
                    )}

                    {rows.length > PAGE && (
                        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#EAECF0] text-sm text-[#475467]">
                            <span>Page {page + 1} of {pages} · {rows.length} orders</span>
                            <div className="flex gap-2">
                                <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-[#D0D5DD] px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button>
                                <button type="button" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[#D0D5DD] px-3 py-1.5 font-semibold disabled:opacity-40">Next</button>
                            </div>
                        </div>
                    )}
                </div>
                <Link to="/" className={`${btnPrimary} self-start`}>Continue shopping</Link>
            </div>
            )}
        </AccountShell>
    )
}

export default Orders
