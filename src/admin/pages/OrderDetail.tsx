import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, Ban, Check, Copy, FileText, Loader2, Mail, MapPin, MessageSquare, Package, Phone, Printer, RotateCcw, Truck, User,
} from 'lucide-react';
import { useAdmin } from '../auth';
import { apiErrorMessage } from '../../config/apiClient';
import { currencySymbol, formatMoney } from '../../config/store';
import { AdminOrderDetail, methodLabel, ordersAdminApi, ordersChanged, paymentLabel, paymentTone, stageLabel, stageTone } from '../orders';
import { printOrders } from '../orderPrint';
import { returnLabel, returnTone } from '../returns';
import { Badge, Card, Field, Modal, PageHeader, btn, input, textarea, useToasts } from '../ui';
import { NotFound } from '../AdminLayout';
import { MethodIcon, fmtDateTime } from './Orders';

const flow = ['placed', 'paid', 'packed', 'shipped', 'delivered'] as const;
const flowLabel = { placed: 'Placed', paid: 'Paid', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered' };
const COURIERS = ['TallyShop Express', 'G4S', 'Sendy', 'Fargo Courier', 'Wells Fargo', 'Posta Kenya', 'Own rider'];
const CANCEL_REASONS = ['Customer requested', 'Out of stock', 'Payment not received', 'Suspected fraud', 'Duplicate order', 'Other'];

/** How far along the progress bar the order is (cash on delivery counts as "paid" once confirmed). */
function stepOf(o: AdminOrderDetail) {
  if (o.stage === 'delivered') return 4;
  if (o.stage === 'shipped') return 3;
  if (o.stage === 'packed') return 2;
  if (o.stage === 'to_pack') return 1;
  return 0;
}

export default function OrderDetail() {
  const { id: orderNo = '' } = useParams();
  const { can } = useAdmin();
  const editable = can('orders', 'edit');
  const canRefund = can('payments', 'edit');
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [modal, setModal] = useState<'ship' | 'cancel' | 'refund' | null>(null);
  const [ship, setShip] = useState({ courier: COURIERS[0], trackingNumber: '', notify: true });
  const [cancel, setCancel] = useState({ reason: CANCEL_REASONS[0], other: '', restock: true, notify: true });
  const [refund, setRefund] = useState({ amount: '', reference: '', reason: '', notify: true });
  const [formError, setFormError] = useState('');
  const [note, setNote] = useState('');
  const { notify, failMessage, toasts } = useToasts();

  const load = useCallback(() => {
    setLoadError('');
    ordersAdminApi
      .get(orderNo)
      .then((o) => { setOrder(o); setState('ready'); })
      .catch((err) => {
        if (err?.response?.status === 404) setState('missing');
        else { setLoadError(apiErrorMessage(err)); setState((s) => (s === 'ready' ? s : 'error')); }
      });
  }, [orderNo]);
  useEffect(load, [load]);

  /** Run an action that returns the updated order (or a bulk result), then refresh. */
  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key);
    setFormError('');
    try {
      const r = await fn();
      if (r && typeof r === 'object' && 'skipped' in r && Array.isArray(r.skipped) && r.skipped.length) {
        failMessage((r.skipped[0] as { reason: string }).reason);
        load();
        return false;
      }
      if (r && typeof r === 'object' && 'orderNo' in r) setOrder(r as AdminOrderDetail);
      else load();
      notify(done);
      ordersChanged();
      setModal(null);
      return true;
    } catch (err) {
      const msg = apiErrorMessage(err);
      if (modal) setFormError(msg);
      else failMessage(msg);
      load();
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (state === 'missing') return <NotFound title="Order not found" message="This order doesn’t exist or was removed." backTo="/orders" backLabel="Back to orders" />;
  if (state === 'loading' || (state === 'error' && !order))
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-sm text-[#667085]">
        {state === 'loading' ? <><Loader2 size={20} className="animate-spin" /> Loading order…</> : (
          <>
            <p className="text-[#B42318]">Couldn’t load this order: {loadError}</p>
            <button className={btn.secondary} onClick={load}>Try again</button>
          </>
        )}
      </div>
    );
  const o = order!;

  const closed = o.stage === 'cancelled';
  const step = stepOf(o);
  const refundable = Math.round((o.total - o.refundedAmount) * 100) / 100;
  const codUnpaid = o.paymentMethod === 'cod' && o.paymentStatus !== 'paid' && o.paymentStatus !== 'refunded';

  const next =
    o.stage === 'to_pack' ? { key: 'pack', label: 'Mark as packed', icon: <Package size={16} />, run: () => run('pack', () => ordersAdminApi.pack([o.orderNo]), 'Order marked as packed.') } :
    o.stage === 'packed' ? { key: 'ship', label: 'Mark as shipped', icon: <Truck size={16} />, run: () => { setFormError(''); setModal('ship'); } } :
    o.stage === 'shipped' ? { key: 'deliver', label: 'Mark as delivered', icon: <Check size={16} />, run: () => run('deliver', () => ordersAdminApi.deliver([o.orderNo]), 'Order marked as delivered.') } :
    null;

  const submitShip = (e: FormEvent) => {
    e.preventDefault();
    if (!ship.trackingNumber.trim()) return setFormError('Enter the tracking number.');
    void run('ship', () => ordersAdminApi.ship(o.orderNo, ship), ship.notify ? 'Order shipped. Customer notified.' : 'Order marked as shipped.');
  };
  const submitCancel = () => {
    const reason = cancel.reason === 'Other' ? cancel.other.trim() : cancel.reason;
    if (!reason) return setFormError('Give a reason.');
    void run('cancel', () => ordersAdminApi.cancel(o.orderNo, { reason, restock: cancel.restock, notify: cancel.notify }), 'Order cancelled.');
  };
  const refundAmount = Number(refund.amount);
  const submitRefund = () => {
    if (!refundAmount || refundAmount <= 0) return setFormError('Enter an amount.');
    if (refundAmount > refundable) return setFormError(`You can refund at most ${formatMoney(refundable, 2)}.`);
    if (!refund.reason.trim()) return setFormError('Give a reason.');
    void run('refund', () => ordersAdminApi.refund(o.orderNo, { amount: refundAmount, reference: refund.reference.trim() || undefined, reason: refund.reason.trim(), notify: refund.notify }), `Refund of ${formatMoney(refundAmount, 2)} recorded.`);
  };
  const addNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    if (await run('note', () => ordersAdminApi.note(o.orderNo, note.trim()), 'Note added.')) setNote('');
  };

  const copy = (t: string) => { navigator.clipboard?.writeText(t).then(() => notify('Copied'), () => failMessage('Couldn’t copy.')); };
  const print = (kind: 'invoice' | 'slip') => {
    if (!printOrders([o], kind)) failMessage('Your browser blocked the print window. Allow pop-ups for this site and try again.');
  };
  const addressLines = [o.address.apartment, o.address.street, `${o.address.city}, ${o.address.county}`, o.address.country].filter(Boolean);

  return (
    <>
      <PageHeader
        back={<Link to="/orders" className="inline-flex items-center gap-2 text-sm font-semibold text-[#475467] hover:text-[#101828]"><ArrowLeft size={16} /> Back to orders</Link>}
        title={o.orderNo}
        description={`Placed ${fmtDateTime(o.createdAt)} · ${o.itemCount} item${o.itemCount === 1 ? '' : 's'} · ${formatMoney(o.total)}`}
        actions={
          <>
            <button className={btn.secondary} onClick={() => print('invoice')}><FileText size={16} /> Invoice</button>
            <button className={btn.secondary} onClick={() => print('slip')}><Printer size={16} /> Packing slip</button>
            {editable && next && (
              <button className={btn.primary} onClick={next.run} disabled={!!busy}>
                {busy === next.key ? <Loader2 size={16} className="animate-spin" /> : next.icon} {next.label}
              </button>
            )}
          </>
        }
      />

      {/* Progress */}
      <Card className="mb-6">
        {closed ? (
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone="gray">Cancelled</Badge>
            <p className="text-sm text-[#475467]">
              Cancelled{o.cancelledAt ? ` ${fmtDateTime(o.cancelledAt)}` : ''}{o.cancelReason ? ` — ${o.cancelReason}` : ''}. No further fulfilment actions are available.
            </p>
          </div>
        ) : o.stage === 'pending' ? (
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone="amber">Awaiting payment</Badge>
            <p className="text-sm text-[#475467]">
              Waiting for the customer to pay by {methodLabel[o.paymentMethod]}. It moves to “To pack” as soon as payment is confirmed.
              {can('payments', 'edit') && <> If they paid outside the app, <Link to="/payments" className="font-semibold text-brand-700 hover:underline">record the payment</Link>.</>}
            </p>
          </div>
        ) : (
          <ol className="grid grid-cols-5 gap-2" aria-label="Order progress">
            {flow.map((s, i) => {
              const done = i <= step;
              const current = i === step;
              const label = s === 'paid' && o.paymentMethod === 'cod' ? 'Confirmed' : flowLabel[s];
              return (
                <li key={s} className="flex flex-col gap-2">
                  <div className={`h-1.5 rounded-full ${done ? 'bg-brand-700' : 'bg-[#EAECF0]'}`} />
                  <div className="flex items-center gap-1.5">
                    {done && <Check size={14} className="text-brand-700" />}
                    <span className={`text-sm font-semibold ${current ? 'text-brand-700' : done ? 'text-[#101828]' : 'text-[#98A2B3]'}`}>{label}</span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      {(codUnpaid && o.stage === 'delivered') || (closed && o.paymentStatus === 'paid') ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p>
            {closed
              ? <>This order was cancelled after the customer paid {formatMoney(o.total)}. {canRefund ? 'Send the money back, then record the refund below.' : 'Ask Finance to refund the customer.'}</>
              : <>Delivered, but the {formatMoney(o.total)} cash hasn’t been recorded yet. {can('payments', 'edit') ? <Link to="/payments" className="font-semibold underline">Record it under Payments</Link> : 'Ask Finance to record it'} once the rider hands it in.</>}
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(0,1fr)_360px] items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <Card title="Items" padded={false} actions={<Badge tone={stageTone[o.stage]}>{stageLabel[o.stage]}</Badge>}>
            <ul className="divide-y divide-[#EAECF0]">
              {o.lines.map((l) => (
                <li key={l.id} className="flex items-center gap-4 px-5 py-4">
                  {l.image
                    ? <img src={l.image} alt="" className="w-14 h-14 shrink-0 rounded-lg object-contain bg-[#F9FAFB] border border-[#EAECF0]" />
                    : <span className="w-14 h-14 shrink-0 rounded-lg bg-[#F2F4F7] border border-[#EAECF0]" />}
                  <div className="flex-1 min-w-0">
                    {l.productId
                      ? <Link to={`/products/${l.productId}`} className="text-sm font-medium text-[#101828] hover:text-brand-700 line-clamp-2">{l.name}</Link>
                      : <p className="text-sm font-medium text-[#101828] line-clamp-2">{l.name}</p>}
                    <p className="text-xs text-[#667085]">SKU {l.sku}</p>
                  </div>
                  <p className="text-sm text-[#475467] whitespace-nowrap tabular-nums">
                    {l.compareAtPrice && l.compareAtPrice > l.unitPrice && <span className="mr-1.5 text-xs text-[#98A2B3] line-through">{formatMoney(l.compareAtPrice)}</span>}
                    {formatMoney(l.unitPrice)} × {l.quantity}
                  </p>
                  <p className="w-28 text-right text-sm font-semibold text-[#101828] tabular-nums">{formatMoney(l.lineTotal)}</p>
                </li>
              ))}
            </ul>
            {o.note && (
              <div className="border-t border-[#EAECF0] px-5 py-3 text-sm text-[#475467]"><span className="font-semibold text-[#344054]">Customer note:</span> {o.note}</div>
            )}
          </Card>

          <Card title="Payment" actions={<Badge tone={paymentTone[o.paymentStatus]}>{paymentLabel[o.paymentStatus]}</Badge>}>
            <dl className="flex flex-col gap-2 text-sm">
              {([
                ['Subtotal', formatMoney(o.subtotal, 2)],
                ...(o.discount ? [[`Discount${o.voucherCode ? ` (${o.voucherCode})` : ''}`, '− ' + formatMoney(o.discount, 2)]] : []),
                ['Shipping', o.shipping.fee ? formatMoney(o.shipping.fee, 2) : 'Free'],
                ...(o.vatAdded ? [[`VAT (${o.vatRate}%)`, formatMoney(o.vatAdded, 2)]] : []),
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className="flex justify-between text-[#475467]"><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>
              ))}
              <div className="flex justify-between border-t border-[#EAECF0] pt-3 mt-1 text-base font-semibold text-[#101828]"><dt>Total</dt><dd className="tabular-nums">{formatMoney(o.total, 2)}</dd></div>
              {o.vatIncluded > 0 && <div className="flex justify-between text-xs text-[#667085]"><dt>Includes VAT ({o.vatRate}%)</dt><dd className="tabular-nums">{formatMoney(o.vatIncluded, 2)}</dd></div>}
              {o.refundedAmount > 0 && <div className="flex justify-between text-[#B42318]"><dt>Refunded</dt><dd className="tabular-nums">− {formatMoney(o.refundedAmount, 2)}</dd></div>}
            </dl>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F9FAFB] px-4 py-3 text-sm">
              <span className="flex items-center gap-2 text-[#344054]"><MethodIcon method={o.paymentMethod} size={16} /> {methodLabel[o.paymentMethod]}</span>
              {o.paymentStatus === 'paid' && canRefund && refundable > 0 && (
                <button className="inline-flex items-center gap-1.5 font-semibold text-[#B42318] hover:underline"
                  onClick={() => { setFormError(''); setRefund({ amount: String(refundable), reference: '', reason: closed ? `Order cancelled — ${o.cancelReason}` : '', notify: true }); setModal('refund'); }}>
                  <RotateCcw size={14} /> Record refund
                </button>
              )}
            </div>

            {o.payments.length > 0 && (
              <ul className="mt-4 divide-y divide-[#EAECF0] text-sm">
                {o.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[#344054]">
                        {p.provider === 'refund' ? 'Refund' : p.provider === 'cash' ? 'Cash collected' : p.provider === 'mpesa_manual' ? 'M-Pesa (recorded)' : p.method === 'mpesa' ? 'M-Pesa prompt' : methodLabel[p.method]}
                        {p.reference && (
                          <span className="ml-1.5 font-mono text-xs">{p.reference}
                            <button onClick={() => copy(p.reference)} className="ml-1 align-middle text-[#98A2B3] hover:text-[#475467]" aria-label="Copy reference"><Copy size={12} /></button>
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#667085]">{fmtDateTime(p.paidAt ?? p.createdAt)}{p.recordedBy ? ` · ${p.recordedBy}` : ''}{p.message ? ` · ${p.message}` : ''}</p>
                    </div>
                    <span className="flex items-center gap-2">
                      <span className={`tabular-nums font-medium ${p.provider === 'refund' ? 'text-[#B42318]' : 'text-[#101828]'}`}>{p.provider === 'refund' ? '− ' : ''}{formatMoney(p.amount, 2)}</span>
                      <Badge tone={p.status === 'paid' ? 'green' : p.status === 'pending' ? 'amber' : p.status === 'failed' ? 'red' : 'gray'}>{p.status.charAt(0).toUpperCase() + p.status.slice(1)}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Activity" description="Order history and internal notes. Notes are only visible to staff.">
            {editable && (
              <form onSubmit={addNote} className="flex flex-col gap-2 mb-6">
                <textarea rows={2} maxLength={1000} className={textarea} placeholder="Add an internal note…" value={note} onChange={(e) => setNote(e.target.value)} />
                <button type="submit" className={btn.secondary + ' self-end h-9'} disabled={!note.trim() || busy === 'note'}>
                  {busy === 'note' ? <Loader2 size={15} className="animate-spin" /> : <MessageSquare size={15} />} Add note
                </button>
              </form>
            )}
            {o.events.length === 0 ? (
              <p className="text-sm text-[#667085]">No activity recorded yet.</p>
            ) : (
              <ol className="relative flex flex-col gap-5 pl-6 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#EAECF0]">
                {o.events.map((a, i) => (
                  <li key={a.id} className="relative">
                    <span className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 border-white ${a.kind === 'note' ? 'bg-accent-500' : a.kind === 'system' ? 'bg-[#F79009]' : i === 0 ? 'bg-brand-700' : 'bg-[#D0D5DD]'}`} />
                    <p className={`text-sm whitespace-pre-wrap ${a.kind === 'note' ? 'rounded-lg bg-accent-50 px-3 py-2 text-[#344054]' : 'text-[#101828]'}`}>{a.text}</p>
                    <p className="mt-0.5 text-xs text-[#98A2B3]">{fmtDateTime(a.at)} · {a.by}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card title="Customer">
            <div className="flex items-center gap-3 mb-4">
              <span className="flex items-center justify-center w-10 h-10 rounded-full bg-brand-50 text-brand-700"><User size={18} /></span>
              <div>
                <p className="text-sm font-semibold text-[#101828]">{o.customer.name}</p>
                <p className="text-xs text-[#475467]">
                  {o.customer.userId ? 'Registered' : 'Guest'} · {o.customerOrderCount} order{o.customerOrderCount === 1 ? '' : 's'} total
                </p>
              </div>
            </div>
            <ul className="flex flex-col gap-2 text-sm text-[#475467]">
              <li className="flex items-center gap-2 min-w-0"><Mail size={15} className="shrink-0" /> <a href={`mailto:${o.customer.email}`} className="truncate hover:text-brand-700">{o.customer.email}</a></li>
              <li className="flex items-center gap-2"><Phone size={15} /> <a href={`tel:${o.customer.phone.replace(/\s/g, '')}`} className="hover:text-brand-700">{o.customer.phone}</a></li>
            </ul>
            <Link to={`/orders?q=${encodeURIComponent(o.customer.email)}`} className="mt-4 inline-block text-sm font-semibold text-brand-700 hover:underline">View their orders</Link>
          </Card>

          {o.appointment && (() => {
            const a = o.appointment;
            const f = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: a.timeZone, hourCycle: 'h23', ...opts });
            const day = f({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(a.startsAt));
            const t = f({ hour: '2-digit', minute: '2-digit' });
            const stay = a.kind === 'stay';
            const d = (ymd: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${ymd}T12:00:00Z`));
            const where = { in_store: 'At the premises', at_customer: 'At the client’s place', online: 'Online', property: 'At the property' }[a.location];
            const tone = a.status === 'cancelled' || a.status === 'no_show' ? 'red' : a.status === 'requested' ? 'amber' : 'green';
            const label = { requested: 'Needs confirming', confirmed: 'Confirmed', checked_in: 'Checked in', completed: 'Completed', no_show: 'No-show', cancelled: 'Cancelled' }[a.status];
            const at = stay ? 'at check-in' : 'at the appointment';
            return (
              <Card title={stay ? 'Stay' : 'Appointment'} actions={<Badge tone={tone}>{label}</Badge>}>
                <div className="flex flex-col gap-2 text-sm text-[#475467]">
                  {stay && a.checkIn && a.checkOut ? (
                    <>
                      <p className="text-base font-semibold text-[#101828]">{d(a.checkIn)} → {d(a.checkOut)}</p>
                      <p className="text-[#101828]">{a.nights} night{a.nights === 1 ? '' : 's'} · {a.guests} guest{a.guests === 1 ? '' : 's'} · in from {t.format(new Date(a.startsAt))}, out by {t.format(new Date(a.endsAt))}</p>
                    </>
                  ) : (
                    <>
                      <p className="text-base font-semibold text-[#101828]">{day}</p>
                      <p className="text-[#101828]">{t.format(new Date(a.startsAt))}–{t.format(new Date(a.endsAt))} <span className="text-[#667085]">({a.timeZone})</span></p>
                    </>
                  )}
                  <p>{a.serviceName}{a.variant ? ` · ${a.variant}` : ''}</p>
                  {a.provider && <p>With <b className="text-[#101828]">{a.provider}</b></p>}
                  <p className="flex gap-2"><MapPin size={16} className="shrink-0 mt-0.5" /> <span>{where}{a.locationDetails ? ` — ${a.locationDetails}` : ''}</span></p>
                  {a.status !== 'cancelled' && (o.paymentMethod === 'cod' && o.paymentStatus !== 'paid' ? (
                    <p className="rounded-lg bg-[#FFFAEB] px-3 py-2 text-[#B54708]">Collect <b>{formatMoney(o.total)}</b> {at} (client chose to pay there).</p>
                  ) : a.balanceDue > 0 && (
                    <p className="rounded-lg bg-[#FFFAEB] px-3 py-2 text-[#B54708]">Collect <b>{formatMoney(a.balanceDue)}</b> {at} (deposit {formatMoney(a.deposit)}{o.paymentStatus === 'paid' ? ' paid' : ' not yet paid'}).</p>
                  ))}
                </div>
              </Card>
            );
          })()}

          {!o.appointment && <Card title="Delivery">
            <div className="flex flex-col gap-3 text-sm text-[#475467]">
              <p className="flex gap-2"><MapPin size={16} className="shrink-0 mt-0.5" /> <span>{o.customer.name}{addressLines.map((l) => <span key={l}><br />{l}</span>)}</span></p>
              <p className="flex gap-2"><Truck size={16} className="shrink-0 mt-0.5" /> <span>{o.shipping.name}{o.shipping.time && <span className="text-[#667085]"> · {o.shipping.time}</span>}</span></p>
              {o.trackingNumber && (
                <div className="rounded-lg bg-brand-50 px-3 py-2">
                  <p className="text-xs text-brand-700">{o.courier} tracking number</p>
                  <p className="flex items-center gap-2 font-mono font-semibold text-brand-900">{o.trackingNumber}
                    <button onClick={() => copy(o.trackingNumber)} className="text-brand-400 hover:text-brand-700" aria-label="Copy tracking number"><Copy size={14} /></button>
                  </p>
                  {o.shippedAt && <p className="mt-1 text-xs text-brand-700">Shipped {fmtDateTime(o.shippedAt)}{o.deliveredAt ? ` · Delivered ${fmtDateTime(o.deliveredAt)}` : ''}</p>}
                </div>
              )}
              {codUnpaid && !closed && <p className="rounded-lg bg-[#FFFAEB] px-3 py-2 text-[#B54708]">Collect <b>{formatMoney(o.total)}</b> cash on delivery.</p>}
            </div>
          </Card>}

          {o.returns.length > 0 && (
            <Card title="Returns">
              <ul className="flex flex-col gap-3 text-sm">
                {o.returns.map((r) => (
                  <li key={r.returnNo} className="flex items-center justify-between gap-2">
                    <span>
                      <Link to={`/returns?r=${encodeURIComponent(r.returnNo)}`} className="font-semibold text-brand-700 hover:underline">{r.returnNo}</Link>
                      <span className="block text-xs text-[#667085]">{fmtDateTime(r.createdAt)} · {formatMoney(r.itemsTotal)}</span>
                    </span>
                    <Badge tone={returnTone[r.status]}>{returnLabel[r.status]}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {editable && o.stage === 'to_pack' && (
            <button className={btn.secondary} onClick={() => { setFormError(''); setModal('ship'); }}>
              <Truck size={16} /> Pack &amp; ship now
            </button>
          )}
          {editable && (o.stage === 'pending' || o.stage === 'to_pack' || o.stage === 'packed') && (
            <button className="inline-flex items-center justify-center gap-2 h-10 rounded-lg border border-[#FDA29B] text-sm font-semibold text-[#B42318] hover:bg-[#FEF3F2]" onClick={() => { setFormError(''); setModal('cancel'); }}>
              <Ban size={16} /> Cancel order
            </button>
          )}
        </div>
      </div>

      <Modal
        open={modal === 'ship'}
        onClose={() => setModal(null)}
        title="Mark as shipped"
        description="Hand the parcel to the courier, then enter its tracking number."
        footer={<>
          <button className={btn.secondary} onClick={() => setModal(null)}>Cancel</button>
          <button className={btn.primary} type="submit" form="ship-form" disabled={!ship.trackingNumber.trim() || busy === 'ship'}>
            {busy === 'ship' && <Loader2 size={16} className="animate-spin" />} Mark as shipped
          </button>
        </>}
      >
        <form id="ship-form" onSubmit={submitShip} className="flex flex-col gap-4">
          <Field label="Courier">
            <select className={input} value={ship.courier} onChange={(e) => setShip({ ...ship, courier: e.target.value })}>
              {COURIERS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Tracking number" required error={formError || undefined}>
            <input className={input} value={ship.trackingNumber} maxLength={60} onChange={(e) => setShip({ ...ship, trackingNumber: e.target.value })} placeholder="e.g. BSX-88231-KE" autoFocus />
          </Field>
          <label className="flex items-center gap-2 text-sm text-[#344054]"><input type="checkbox" checked={ship.notify} onChange={(e) => setShip({ ...ship, notify: e.target.checked })} className="accent-brand-700" /> Send the customer the tracking number</label>
        </form>
      </Modal>

      <Modal
        open={modal === 'cancel'}
        onClose={() => setModal(null)}
        title="Cancel this order?"
        description={o.paymentStatus === 'paid' ? `The customer paid ${formatMoney(o.total)}. You’ll need to refund them after cancelling.` : 'No payment was received for this order.'}
        footer={<>
          <button className={btn.secondary} onClick={() => setModal(null)}>Keep order</button>
          <button className={btn.danger} onClick={submitCancel} disabled={busy === 'cancel'}>{busy === 'cancel' && <Loader2 size={16} className="animate-spin" />} Cancel order</button>
        </>}
      >
        <div className="flex flex-col gap-4">
          <Field label="Reason" error={formError || undefined}>
            <select className={input} value={cancel.reason} onChange={(e) => setCancel({ ...cancel, reason: e.target.value })}>
              {CANCEL_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          {cancel.reason === 'Other' && <Field label="Describe the reason" required><input className={input} maxLength={200} value={cancel.other} onChange={(e) => setCancel({ ...cancel, other: e.target.value })} autoFocus /></Field>}
          <label className="flex items-center gap-2 text-sm text-[#344054]"><input type="checkbox" checked={cancel.restock} onChange={(e) => setCancel({ ...cancel, restock: e.target.checked })} className="accent-brand-700" /> Put the items back in stock</label>
          <label className="flex items-center gap-2 text-sm text-[#344054]"><input type="checkbox" checked={cancel.notify} onChange={(e) => setCancel({ ...cancel, notify: e.target.checked })} className="accent-brand-700" /> Notify the customer</label>
        </div>
      </Modal>

      <Modal
        open={modal === 'refund'}
        onClose={() => setModal(null)}
        title="Record refund"
        description={`Send the money back first (${methodLabel[o.paymentMethod]} reversal, card refund or cash), then record it here so the order and reports stay correct.`}
        footer={<>
          <button className={btn.secondary} onClick={() => setModal(null)}>Cancel</button>
          <button className={btn.danger} onClick={submitRefund} disabled={!refundAmount || refundAmount > refundable || busy === 'refund'}>
            {busy === 'refund' && <Loader2 size={16} className="animate-spin" />} Record {formatMoney(refundAmount || 0, 2)} refund
          </button>
        </>}
      >
        <div className="flex flex-col gap-4">
          <Field label={`Amount (${currencySymbol()})`} hint={`Up to ${formatMoney(refundable, 2)}`} error={refundAmount > refundable ? 'Amount is more than what’s left to refund.' : undefined}>
            <input className={input} inputMode="decimal" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value.replace(/[^\d.]/g, '') })} />
          </Field>
          <Field label="Reference" hint="M-Pesa reversal code or card refund ID (optional)">
            <input className={input} maxLength={40} value={refund.reference} onChange={(e) => setRefund({ ...refund, reference: e.target.value })} />
          </Field>
          <Field label="Reason" required error={formError || undefined}>
            <textarea rows={2} maxLength={300} className={textarea} value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} placeholder="Visible to staff only" />
          </Field>
          <label className="flex items-center gap-2 text-sm text-[#344054]"><input type="checkbox" checked={refund.notify} onChange={(e) => setRefund({ ...refund, notify: e.target.checked })} className="accent-brand-700" /> Tell the customer about the refund</label>
        </div>
      </Modal>
      {toasts}
    </>
  );
}
