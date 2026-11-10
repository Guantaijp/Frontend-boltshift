import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AccountShell } from '../common/Shells'
import { EmptyState, btnPrimary, cardCls } from '../common/ui'
import { getRequest } from '../../config/axiosConfig'
import { apiErrorMessage } from '../../config/apiClient'
import { currencyLocale, formatMoney, useStore } from '../../config/store'
import type { PlacedOrder } from '../checkout/orderApi'

/** GET /api/payments/mine */
interface PaymentRow {
  id: number
  orderNo: string
  method: 'mpesa' | 'card' | 'cod'
  provider: string
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'
  amount: number
  phone: string
  reference: string
  message: string
  createdAt: string
  paidAt: string | null
}

const methodName = { mpesa: 'M-Pesa', card: 'Card', cod: 'Cash on delivery' } as const
const statusStyle: Record<PaymentRow['status'], string> = {
  paid: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]',
  pending: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89]',
  failed: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
  cancelled: 'bg-[#F2F4F7] text-[#344054] border-[#EAECF0]',
  refunded: 'bg-[#F2F4F7] text-[#344054] border-[#EAECF0]',
}
const fmt = (d: string) => new Date(d).toLocaleString(currencyLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function MethodCard({ title, detail, on, icon }: { title: string; detail: string; on: boolean; icon: string }) {
  return (
    <div className={`${cardCls} flex items-start gap-4 p-5 flex-1 min-w-[220px] ${on ? '' : 'opacity-60'}`}>
      <span className={`flex items-center justify-center w-11 h-11 shrink-0 rounded-lg text-xl ${on ? 'bg-brand-50' : 'bg-[#F2F4F7]'}`} aria-hidden>{icon}</span>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-[#101828]">{title}</p>
        <p className="text-sm text-[#475467]">{detail}</p>
        <span className={`self-start mt-1 rounded-full border px-2 py-0.5 text-xs font-medium ${on ? statusStyle.paid : statusStyle.cancelled}`}>{on ? 'Available' : 'Not available'}</span>
      </div>
    </div>
  )
}

/** /account/payment — how you can pay, orders waiting for payment, and your payment history. */
function Payment() {
  const store = useStore()
  const { mpesa, card, cod } = store.payments
  const [rows, setRows] = useState<PaymentRow[] | null>(null)
  const [unpaid, setUnpaid] = useState<PlacedOrder[]>([])
  const [error, setError] = useState('')

  const load = () => {
    setError('')
    Promise.all([getRequest('payments/mine'), getRequest('orders/mine')])
      .then(([p, o]: [PaymentRow[], PlacedOrder[]]) => {
        setRows(p)
        setUnpaid(o.filter((x) => x.status === 'pending' && x.paymentStatus === 'unpaid' && x.paymentMethod !== 'cod'))
      })
      .catch((err) => setError(apiErrorMessage(err, 'We couldn’t load your payments.')))
  }
  useEffect(load, [])

  const paidTotal = (rows ?? []).filter((r) => r.status === 'paid').reduce((n, r) => n + r.amount, 0)

  return (
    <AccountShell page="Payment" title="Payment" icon={
      <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" stroke="#1D4ED8" strokeWidth={2} strokeLinejoin="round" /><path d="M14.5 9.5c-.4-.9-1.4-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2.1-.6-2.5-1.5M12 6.5V8m0 8v1.5" stroke="#1D4ED8" strokeWidth={1.6} strokeLinecap="round" /></svg>
    }>
      <div className="flex flex-col gap-8 pb-8">
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-[#101828]">Ways to pay at {store.storeName}</h2>
          <div className="flex flex-wrap gap-4">
            <MethodCard icon="📱" title="M-Pesa" on={mpesa} detail="We send a prompt to your phone at checkout. Enter your PIN to pay." />
            <MethodCard icon="💳" title="Debit / credit card" on={!!card} detail={card ? `Visa or Mastercard, on ${card.name}’s secure page.` : 'Card payments aren’t switched on yet.'} />
            <MethodCard icon="💵" title="Cash on delivery" on={!!cod} detail={cod ? (cod.maxOrder ? `Pay the rider in cash. For orders up to ${formatMoney(cod.maxOrder)}.` : 'Pay the rider in cash when your order arrives.') : 'Not offered right now.'} />
          </div>
          <p className="flex items-center gap-2 text-sm text-[#475467]">
            <span aria-hidden>🔒</span> We never see or store your M-Pesa PIN or card number. Card details go straight to the card provider.
          </p>
        </section>

        {unpaid.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-[#101828]">Waiting for payment</h2>
            <ul className="flex flex-col gap-3">
              {unpaid.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3">
                  <div className="text-sm">
                    <Link to={`/account/orders/${o.orderNo}`} className="font-semibold text-[#101828] hover:underline">{o.orderNo}</Link>
                    <span className="text-[#B54708]"> · {formatMoney(o.total, 2)} · placed {fmt(o.createdAt)}</span>
                  </div>
                  <Link to={`/checkout/payment?order=${encodeURIComponent(o.orderNo)}`} className={btnPrimary}>Pay now</Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-base font-semibold text-[#101828]">Payment history</h2>
            {rows && rows.length > 0 && <p className="text-sm text-[#475467]">Total paid: <span className="font-semibold text-[#101828]">{formatMoney(paidTotal, 2)}</span></p>}
          </div>
          {error ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
              {error}<button type="button" onClick={load} className="font-semibold underline">Try again</button>
            </div>
          ) : rows === null ? (
            <p className="py-10 text-center text-sm text-[#475467]" aria-live="polite">Loading payments…</p>
          ) : rows.length === 0 ? (
            <div className={cardCls}><EmptyState title="No payments yet" message="Payments for your orders will show up here, with their M-Pesa codes." /></div>
          ) : (
            <div className={`${cardCls} overflow-x-auto`}>
              <table className="w-full min-w-[680px] text-sm">
                <thead className="bg-[#F9FAFB] border-b border-[#EAECF0] text-left text-xs font-medium text-[#475467]">
                  <tr>
                    <th scope="col" className="px-4 py-3">Date</th>
                    <th scope="col" className="px-4 py-3">Order</th>
                    <th scope="col" className="px-4 py-3">Method</th>
                    <th scope="col" className="px-4 py-3">Reference</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 text-[#475467] whitespace-nowrap">{fmt(r.paidAt ?? r.createdAt)}</td>
                      <td className="px-4 py-3"><Link to={`/account/orders/${r.orderNo}`} className="font-medium text-brand-700 hover:underline">{r.orderNo}</Link></td>
                      <td className="px-4 py-3 text-[#475467] whitespace-nowrap">{methodName[r.method]}{r.phone && <span className="block text-xs">{r.phone}</span>}</td>
                      <td className="px-4 py-3"><span className="font-mono text-xs text-[#101828]">{r.reference || '—'}</span></td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${statusStyle[r.status]}`}>{r.status}</span>
                        {r.status !== 'paid' && r.message && <span className="block mt-1 text-xs text-[#667085] max-w-[220px]">{r.message}</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#101828] whitespace-nowrap">{formatMoney(r.amount, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AccountShell>
  )
}

export default Payment
