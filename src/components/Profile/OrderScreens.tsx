import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { OrderReturns } from './ReturnScreens';
import { AccountShell } from '../common/Shells';
import { EmptyState, StatusBadge, btnPrimary, btnSecondary, cardCls } from '../common/ui';
import { getRequest, postRequest } from '../../config/axiosConfig';
import { apiErrorMessage } from '../../config/apiClient';
import { currencyLocale, formatMoney } from '../../config/store';
import { useShop } from '../common/useShop';
import { toast } from '../common/toast';
import { estimatedDelivery, itemCount, paymentLabel, statusLabel, type PlacedOrder } from '../checkout/orderApi';

const ordersCrumb = [{ label: 'Orders', to: '/account/orders' }];
const fmtDate = (d: Date | string, withTime = false) =>
  new Date(d).toLocaleString(currencyLocale(), {
    weekday: withTime ? undefined : 'short', day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });

/** Loads /api/orders/:orderNo for the signed-in owner. */
function useOrder(orderNo: string | undefined) {
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!orderNo) return;
    let live = true;
    getRequest(`orders/${encodeURIComponent(orderNo)}`)
      .then((o: PlacedOrder) => live && setOrder(o))
      .catch((err) => live && setError(apiErrorMessage(err, 'We couldn’t load this order.')));
    return () => { live = false; };
  }, [orderNo]);
  return { order, setOrder, error };
}

function NotLoaded({ error, page }: { error: string; page: string }) {
  return (
    <AccountShell page={page} extraCrumbs={ordersCrumb} title="Order">
      {error
        ? <EmptyState title="We couldn’t open this order" message={error} actionLabel="Back to orders" actionTo="/account/orders" />
        : <p className="py-16 text-center text-sm text-[#475467]" aria-live="polite">Loading order…</p>}
    </AccountShell>
  );
}

const STEPS = ['Order placed', 'Processing', 'Shipped', 'Delivered'] as const;
const stepIndex: Record<PlacedOrder['status'], number> = { pending: 0, processing: 1, shipped: 2, delivered: 3, cancelled: -1 };

/** /account/orders/:id — one real order: progress, items, totals, delivery address. */
export function OrderDetails() {
  const { id } = useParams();
  const { order: o, setOrder, error } = useOrder(id);
  const { add } = useShop();
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!o) return <NotLoaded error={error} page={id ?? 'Order'} />;

  const reached = stepIndex[o.status];
  const eta = estimatedDelivery(o);
  const canCancel = (o.status === 'pending' || o.status === 'processing') && o.paymentStatus !== 'paid';
  const awaitingPayment = o.status === 'pending' && o.paymentMethod !== 'cod' && o.paymentStatus === 'unpaid';

  const cancel = async () => {
    setCancelling(true);
    try {
      setOrder(await postRequest(`orders/${encodeURIComponent(o.orderNo)}/cancel`));
      toast(`Order ${o.orderNo} cancelled`);
    } catch (err) {
      toast(apiErrorMessage(err));
    } finally {
      setCancelling(false);
      setConfirmCancel(false);
    }
  };

  const buyAgain = (l: PlacedOrder['lines'][number]) => {
    if (l.productId === null) return;
    add({
      key: l.variant ? `p-${l.productId}-${l.variant}` : `p-${l.productId}`,
      id: l.productId, name: l.name, price: l.unitPrice, image: l.image, variant: l.variant || undefined,
    });
  };

  return (
    <AccountShell
      page={o.orderNo}
      extraCrumbs={ordersCrumb}
      title={`Order ${o.orderNo}`}
      action={
        <div className="flex flex-wrap gap-3 print:hidden">
          <button type="button" className={btnSecondary} onClick={() => window.print()}>Print receipt</button>
          {awaitingPayment && <Link to={`/checkout/payment?order=${encodeURIComponent(o.orderNo)}`} className={btnPrimary}>Pay now</Link>}
          {o.status === 'delivered' && <Link to={`/account/orders/${o.orderNo}/return`} className={btnSecondary}>Return items</Link>}
          {canCancel && !confirmCancel && (
            <button type="button" className={`${btnSecondary} !text-[#B42318]`} onClick={() => setConfirmCancel(true)}>Cancel order</button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-6 pb-8">
        {confirmCancel && (
          <div role="alertdialog" aria-label="Cancel this order?" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] p-4">
            <p className="text-sm text-[#B42318]">Cancel order {o.orderNo}? Your items go back on sale{o.voucherCode ? ` and your voucher ${o.voucherCode} can be used again` : ''}.</p>
            <div className="flex gap-2">
              <button type="button" className={btnSecondary} onClick={() => setConfirmCancel(false)} disabled={cancelling}>Keep order</button>
              <button type="button" className={`${btnPrimary} !bg-[#D92D20] !border-[#D92D20]`} onClick={cancel} disabled={cancelling}>
                {cancelling ? 'Cancelling…' : 'Yes, cancel it'}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 text-sm text-[#475467]">
          <StatusBadge status={statusLabel(o)} />
          <span>Placed {fmtDate(o.createdAt, true)}</span>
          <span aria-hidden>•</span>
          <span>{itemCount(o)} {itemCount(o) === 1 ? 'item' : 'items'}</span>
        </div>

        {awaitingPayment && (
          <p className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">
            We’re waiting for your {paymentLabel[o.paymentMethod]} payment of <span className="font-semibold">{formatMoney(o.total, 2)}</span>. Your items are reserved.
          </p>
        )}

        <section className={`${cardCls} p-5`}>
          <h2 className="text-base font-semibold text-[#101828] mb-5">Track your order</h2>
          {o.status === 'cancelled' ? (
            <p className="rounded-lg bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">This order was cancelled.{o.paymentStatus === 'refunded' ? ' Your payment has been refunded.' : ''}</p>
          ) : (
            <>
              <ol className="flex flex-wrap gap-y-6">
                {STEPS.map((label, i) => {
                  const done = i <= reached;
                  const current = i === reached + 1;
                  return (
                    <li key={label} className="flex-1 min-w-[110px] flex flex-col items-center text-center gap-2 relative">
                      {i > 0 && <span className={`absolute top-4 right-1/2 w-full h-0.5 ${done ? 'bg-brand-700' : 'bg-[#EAECF0]'}`} aria-hidden />}
                      <span className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold ${
                        done ? 'bg-brand-700 text-white' : current ? 'bg-white border-2 border-brand-700 text-brand-700 ring-4 ring-brand-100' : 'bg-white border-2 border-[#EAECF0] text-[#98A2B3]'
                      }`}>
                        {done ? '✓' : i + 1}
                      </span>
                      <span className={`text-sm font-semibold ${done || current ? 'text-[#101828]' : 'text-[#98A2B3]'}`}>{label}</span>
                      <span className="text-xs text-[#475467]">{i === 0 ? fmtDate(o.createdAt) : current ? 'Next' : done ? 'Done' : '—'}</span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-5 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-900">
                {o.shipping.name}{o.shipping.time ? ` (${o.shipping.time})` : ''}
                {o.status === 'delivered' ? ' · Delivered' : eta ? ` · Expected by ${fmtDate(eta)}` : ''}
              </p>
            </>
          )}
        </section>

        <div className="flex flex-wrap gap-6 items-start">
          <section className={`${cardCls} flex-[2_1_380px] overflow-hidden`}>
            <h2 className="px-5 pt-5 pb-3 text-base font-semibold text-[#101828]">Items</h2>
            <ul className="divide-y divide-[#EAECF0]">
              {o.lines.map((l, i) => (
                <li key={`${l.productId}-${l.variant}-${i}`} className="flex items-center gap-4 px-5 py-4">
                  {l.image
                    ? <img src={l.image} alt="" className="w-16 h-16 rounded-lg border border-[#eaecf0] object-contain bg-[#F9FAFB]" />
                    : <span className="w-16 h-16 rounded-lg border border-[#eaecf0] bg-[#F9FAFB]" />}
                  <div className="flex-1 min-w-0">
                    {l.productId !== null
                      ? <Link to={`/detail/${l.productId}`} className="text-sm font-medium text-[#101828] hover:text-brand-700 line-clamp-2">{l.name}</Link>
                      : <p className="text-sm font-medium text-[#101828] line-clamp-2">{l.name}</p>}
                    <p className="text-xs text-[#475467] mt-1">
                      {formatMoney(l.unitPrice, 2)} × {l.quantity}
                      {l.compareAtPrice != null && <span className="ml-2 line-through text-[#98A2B3]">{formatMoney(l.compareAtPrice, 2)}</span>}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <p className="text-sm font-semibold text-[#101828] whitespace-nowrap">{formatMoney(l.lineTotal, 2)}</p>
                    {l.productId !== null && (
                      <button type="button" onClick={() => buyAgain(l)} className="text-xs font-semibold text-brand-700 hover:text-brand-800 print:hidden">Buy again</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex-[1_1_280px] flex flex-col gap-6">
            <section className={`${cardCls} p-5 flex flex-col gap-2 text-sm`}>
              <h2 className="text-base font-semibold text-[#101828] mb-2">Payment summary</h2>
              {[
                ['Subtotal', formatMoney(o.subtotal, 2)],
                [`Shipping (${o.shipping.name})`, o.shipping.fee ? formatMoney(o.shipping.fee, 2) : 'Free'],
                o.vatAdded > 0 ? [`VAT (${o.vatRate}%)`, formatMoney(o.vatAdded, 2)] : [`VAT (${o.vatRate}%, included)`, formatMoney(o.vatIncluded, 2)],
                ...(o.discount > 0 ? [[`Discount${o.voucherCode ? ` (${o.voucherCode})` : ''}`, '− ' + formatMoney(o.discount, 2)]] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 text-[#475467]"><span>{k}</span><span className="text-right">{v}</span></div>
              ))}
              <div className="flex justify-between border-t border-[#EAECF0] pt-3 mt-1 text-base font-bold text-[#0c111d]">
                <span>Total</span><span>{formatMoney(o.total, 2)}</span>
              </div>
              <p className="text-xs text-[#475467] mt-1">
                {paymentLabel[o.paymentMethod]} · {o.paymentStatus === 'paid' ? 'Paid' : o.paymentStatus === 'refunded' ? 'Refunded' : o.paymentMethod === 'cod' ? 'Pay on delivery' : o.status === 'cancelled' ? 'Not paid' : 'Awaiting payment'}
              </p>
            </section>
            <section className={`${cardCls} p-5 text-sm text-[#475467] flex flex-col gap-1`}>
              <h2 className="text-base font-semibold text-[#101828] mb-2">Delivery address</h2>
              <p className="font-medium text-[#101828]">{o.contact.firstName} {o.contact.lastName}</p>
              {o.address.apartment && <p>{o.address.apartment}</p>}
              <p>{o.address.street}</p>
              <p>{o.address.city}, {o.address.county}</p>
              <p>{o.contact.phone}</p>
              <p>{o.contact.email}</p>
            </section>
            <Link to="/help" className="text-sm font-semibold text-brand-700 hover:text-brand-800 print:hidden">Need help with this order?</Link>
          </div>
        </div>
        <div className="print:hidden"><OrderReturns orderNo={o.orderNo} delivered={o.status === 'delivered'} /></div>
      </div>
    </AccountShell>
  );
}
