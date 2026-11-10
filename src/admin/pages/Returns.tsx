import { FormEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Loader2, MessageSquare, RefreshCw, RotateCcw, Truck, X } from 'lucide-react';
import { useAdmin } from '../auth';
import { apiErrorMessage } from '../../config/apiClient';
import { currencyLocale, currencySymbol, formatMoney } from '../../config/store';
import {
  AdminReturnDetail, ItemCondition, RefundRoute, ReturnList, ReturnStatus, ReturnTab,
  returnLabel, returnTone, returnsAdminApi, returnsChanged,
} from '../returns';
import { Badge, Card, Drawer, EmptyRows, Field, Modal, PageHeader, Pagination, SearchInput, Table, Tabs, btn, input, td, textarea, th, useToasts } from '../ui';

const PER_PAGE = 20;
const TABS: [ReturnTab, string][] = [
  ['all', 'All'], ['requested', 'New'], ['approved', 'Approved'], ['picked_up', 'Picked up'],
  ['inspected', 'Inspected'], ['refunded', 'Refunded'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled'],
];
const isTab = (v: string | null): v is ReturnTab => TABS.some(([t]) => t === v);
const steps: ReturnStatus[] = ['requested', 'approved', 'picked_up', 'inspected', 'refunded'];
const stepLabel: Record<string, string> = { requested: 'Requested', approved: 'Approved', picked_up: 'Picked up', inspected: 'Inspected', refunded: 'Refunded' };
const REJECT_REASONS = ['Outside the return window', 'Item is non-returnable', 'Item shows signs of use', 'Missing original packaging', 'Item doesn’t match what was sold', 'Other'];

const fmtDate = (d: string) => new Date(d).toLocaleDateString(currencyLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
const fmtDateTime = (d: string) => new Date(d).toLocaleString(currencyLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

export default function Returns() {
  const { can, user } = useAdmin();
  const editable = can('returns', 'edit');
  const canRefund = can('payments', 'edit');
  const [params, setParams] = useSearchParams();
  const tab: ReturnTab = isTab(params.get('status')) ? (params.get('status') as ReturnTab) : 'all';
  const openNo = params.get('r');
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [q, setQ] = useState(search.trim());
  const [page, setPage] = useState(1);
  const [list, setList] = useState<ReturnList | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const seq = useRef(0);

  const [open, setOpen] = useState<AdminReturnDetail | null>(null);
  const [openError, setOpenError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [modal, setModal] = useState<'approve' | 'reject' | null>(null);
  const [approve, setApprove] = useState({ pickupDate: tomorrow(), note: '' });
  const [reject, setReject] = useState({ reason: REJECT_REASONS[0], other: '', message: '' });
  const [conditions, setConditions] = useState<Record<number, ItemCondition>>({});
  const [inspectNotes, setInspectNotes] = useState('');
  const [refund, setRefund] = useState({ amount: '', reference: '', route: 'original' as RefundRoute });
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const { notify, failMessage, toasts } = useToasts();

  const setParam = (key: string, value: string | null) =>
    setParams((p) => { const n = new URLSearchParams(p); if (value) n.set(key, value); else n.delete(key); return n; }, { replace: key !== 'r' });

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [tab, q]);

  const load = useCallback(() => {
    const id = ++seq.current;
    setLoading(true);
    setLoadError('');
    returnsAdminApi
      .list({ tab, search: q || undefined, page, perPage: PER_PAGE })
      .then((r) => { if (id === seq.current) setList(r); })
      .catch((err) => { if (id === seq.current) setLoadError(apiErrorMessage(err)); })
      .finally(() => { if (id === seq.current) setLoading(false); });
  }, [tab, q, page]);
  useEffect(load, [load]);

  /** Fresh form state for a return that was just opened or moved to a new step. */
  const prime = (r: AdminReturnDetail) => {
    setOpen(r);
    setConditions(Object.fromEntries(r.lines.map((l) => [l.orderLineId, l.condition ?? 'resellable'])));
    setRefund({ amount: String(Math.min(r.itemsTotal, r.order.refundable)), reference: '', route: r.refundRoute });
    setFormError('');
    setInspectNotes('');
  };

  useEffect(() => {
    if (!openNo) { setOpen(null); return; }
    let live = true;
    setOpenError('');
    if (open?.returnNo !== openNo) setOpen(null);
    returnsAdminApi.get(openNo)
      .then((r) => { if (live) prime(r); })
      .catch((err) => { if (live) setOpenError(apiErrorMessage(err)); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNo]);

  const run = async (key: string, fn: () => Promise<AdminReturnDetail>, done: string) => {
    setBusy(key);
    setFormError('');
    try {
      const r = await fn();
      prime(r);
      setModal(null);
      notify(done);
      returnsChanged();
      load();
      return true;
    } catch (err) {
      const msg = apiErrorMessage(err);
      if (modal) setFormError(msg);
      else failMessage(msg);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const rows = list?.returns ?? [];
  const o = open;

  const submitApprove = (e: FormEvent) => {
    e.preventDefault();
    if (!o) return;
    void run('approve', () => returnsAdminApi.approve(o.returnNo, { pickupDate: approve.pickupDate || undefined, note: approve.note.trim() || undefined }), 'Return approved. Customer notified.');
  };
  const submitReject = () => {
    if (!o) return;
    const reason = reject.reason === 'Other' ? reject.other.trim() : reject.reason;
    if (!reason) return setFormError('Give a reason.');
    void run('reject', () => returnsAdminApi.reject(o.returnNo, { reason, message: reject.message.trim() || undefined }), 'Return rejected. Customer notified.');
  };
  const refundAmount = Number(refund.amount);
  const maxRefund = o ? o.order.refundable : 0;

  let action: ReactNode = null;
  if (o && editable) {
    const rejectBtn = <button className={btn.secondary} onClick={() => { setFormError(''); setModal('reject'); }} disabled={!!busy}><X size={16} /> Reject</button>;
    if (o.status === 'requested') action = (
      <>{rejectBtn}<button className={btn.primary} onClick={() => { setFormError(''); setApprove({ pickupDate: tomorrow(), note: '' }); setModal('approve'); }} disabled={!!busy}><Check size={16} /> Approve return</button></>
    );
    else if (o.status === 'approved') action = (
      <>{rejectBtn}<button className={btn.primary} disabled={!!busy} onClick={() => run('pickup', () => returnsAdminApi.pickup(o.returnNo), 'Marked as picked up.')}>
        {busy === 'pickup' ? <Loader2 size={16} className="animate-spin" /> : <Truck size={16} />} Mark as picked up</button></>
    );
    else if (o.status === 'picked_up') action = (
      <>{rejectBtn}<button className={btn.primary} disabled={!!busy}
        onClick={() => run('inspect', () => returnsAdminApi.inspect(o.returnNo, { lines: o.lines.map((l) => ({ orderLineId: l.orderLineId, condition: conditions[l.orderLineId] ?? 'resellable' })), notes: inspectNotes.trim() || undefined }), 'Inspection recorded. Stock updated.')}>
        {busy === 'inspect' ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Complete inspection</button></>
    );
    else if (o.status === 'inspected') action = canRefund ? (
      <>{rejectBtn}<button className={btn.primary} disabled={!!busy || !refundAmount || refundAmount > maxRefund}
        onClick={() => run('refund', () => returnsAdminApi.refund(o.returnNo, { amount: refundAmount, reference: refund.reference.trim() || undefined, route: refund.route }), refund.route === 'voucher' ? 'Store credit voucher issued.' : 'Refund recorded. Customer notified.')}>
        {busy === 'refund' ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />} {refund.route === 'voucher' ? 'Issue' : 'Record'} {formatMoney(refundAmount || 0)} refund</button></>
    ) : <>{rejectBtn}<p className="text-sm text-[#667085]">Waiting for Finance to refund.</p></>;
  }

  return (
    <>
      <PageHeader
        title="Returns & refunds"
        description="Review return requests, schedule pickups, inspect items and refund customers."
        actions={<button className={btn.secondary} onClick={load} disabled={loading} aria-label="Refresh"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>}
      />

      <Card padded={false}>
        <div className="px-4 pt-4">
          <Tabs value={tab} onChange={(t) => setParam('status', t === 'all' ? null : t)} tabs={TABS.map(([value, label]) => ({ value, label, count: list?.counts[value] }))} />
        </div>
        <div className="p-4"><SearchInput value={search} onChange={setSearch} placeholder="Return no, order no, customer, phone" /></div>

        {loadError && (
          <div className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
            <span>Couldn’t load returns: {loadError}</span>
            <button className="font-semibold hover:underline" onClick={load}>Try again</button>
          </div>
        )}

        <div className={loading && list ? 'opacity-60 transition-opacity' : ''}>
          <Table
            head={<><th className={th}>Return</th><th className={th}>Order</th><th className={th}>Customer</th><th className={th}>Reason</th><th className={th}>Refund to</th><th className={th}>Status</th><th className={th + ' text-right'}>Amount</th></>}
            empty={
              !list && loading ? <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#667085]"><Loader2 size={18} className="animate-spin" /> Loading returns…</div>
              : list && rows.length === 0 ? <EmptyRows title={q || tab !== 'all' ? 'No returns found' : 'No returns yet'} message={q || tab !== 'all' ? 'Try another status or search.' : 'Return requests from customers will appear in this list.'} />
              : null
            }
          >
            {rows.map((r) => (
              <tr key={r.id} className={`cursor-pointer hover:bg-[#F9FAFB] ${openNo === r.returnNo ? 'bg-brand-50/50' : ''}`} onClick={() => setParam('r', r.returnNo)}>
                <td className={td + ' whitespace-nowrap'}>
                  <button className="font-semibold text-[#101828] hover:text-brand-700">{r.returnNo}</button>
                  <p className="text-xs">{fmtDate(r.createdAt)}</p>
                </td>
                <td className={td + ' whitespace-nowrap'}><Link to={`/orders/${encodeURIComponent(r.orderNo)}`} onClick={(e) => e.stopPropagation()} className="text-brand-700 hover:underline">{r.orderNo}</Link></td>
                <td className={td + ' whitespace-nowrap'}>
                  <p className="text-[#101828]">{r.customer.name}</p>
                  <p className="text-xs">{r.customer.phone}</p>
                </td>
                <td className={td}><span className="line-clamp-1 max-w-[220px]">{r.reasonLabel}</span><p className="text-xs">{r.itemCount} item{r.itemCount === 1 ? '' : 's'}</p></td>
                <td className={td + ' whitespace-nowrap'}>{r.refundRoute === 'voucher' ? 'Store credit' : 'Original payment'}</td>
                <td className={td}><Badge tone={returnTone[r.status]}>{returnLabel[r.status]}</Badge></td>
                <td className={td + ' text-right font-semibold text-[#101828] tabular-nums whitespace-nowrap'}>
                  {formatMoney(r.refundAmount ?? r.itemsTotal)}
                </td>
              </tr>
            ))}
          </Table>
        </div>
        {list && list.total > 0 && <Pagination page={page} pages={Math.ceil(list.total / PER_PAGE)} total={list.total} onPage={setPage} />}
      </Card>

      <Drawer
        open={!!openNo}
        onClose={() => setParam('r', null)}
        title={o ? <span className="flex flex-col gap-1">{o.returnNo}<span className="flex items-center gap-2 text-sm font-normal text-[#475467]">Requested {fmtDate(o.createdAt)} · <Badge tone={returnTone[o.status]}>{returnLabel[o.status]}</Badge></span></span> : openNo}
        footer={action}
      >
        {!o ? (
          <div className="flex flex-col items-center gap-3 py-16 text-sm text-[#667085]">
            {openError ? <><p className="text-[#B42318]">{openError}</p><button className={btn.secondary} onClick={() => setParam('r', null)}>Close</button></> : <><Loader2 size={18} className="animate-spin" /> Loading…</>}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {o.status === 'rejected' || o.status === 'cancelled' ? (
              <p className={`rounded-lg px-3 py-2 text-sm ${o.status === 'rejected' ? 'bg-[#FEF3F2] text-[#B42318]' : 'bg-[#F9FAFB] text-[#475467]'}`}>
                {o.status === 'rejected' ? `Rejected — ${o.rejectReason}. The customer was notified.` : 'The customer cancelled this request.'}
              </p>
            ) : (
              <ol className="flex flex-col gap-3" aria-label="Return progress">
                {steps.map((s, i) => {
                  const idx = steps.indexOf(o.status);
                  const done = i <= idx;
                  const when = { requested: o.createdAt, approved: o.approvedAt, picked_up: o.pickedUpAt, inspected: o.inspectedAt, refunded: o.refundedAt }[s as 'requested'];
                  return (
                    <li key={s} className="flex items-center gap-3">
                      <span className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold ${done ? 'bg-brand-700 text-white' : 'bg-[#F2F4F7] text-[#98A2B3]'}`}>{done ? <Check size={13} /> : i + 1}</span>
                      <span className={`text-sm ${i === idx ? 'font-semibold text-brand-700' : done ? 'text-[#101828]' : 'text-[#98A2B3]'}`}>{stepLabel[s]}</span>
                      {done && when && <span className="text-xs text-[#98A2B3]">{fmtDateTime(when)}</span>}
                      {s === 'approved' && o.status === 'approved' && o.pickupDate && <span className="text-xs text-brand-700">· pickup {fmtDate(o.pickupDate)}</span>}
                    </li>
                  );
                })}
              </ol>
            )}

            <section>
              <h3 className="text-sm font-semibold text-[#101828] mb-2">Items</h3>
              <div className="flex flex-col gap-2">
                {o.lines.map((l) => (
                  <div key={l.orderLineId} className="flex flex-col gap-2 rounded-lg border border-[#EAECF0] p-3">
                    <div className="flex items-center gap-3">
                      {l.image ? <img src={l.image} alt="" className="w-12 h-12 rounded-md object-contain bg-[#F9FAFB]" /> : <span className="w-12 h-12 rounded-md bg-[#F2F4F7]" />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-[#101828] line-clamp-2">{l.name}</p>
                        <p className="text-xs text-[#667085]">SKU {l.sku} · {formatMoney(l.unitPrice)} × {l.quantity}</p>
                      </div>
                      <p className="text-sm font-semibold tabular-nums">{formatMoney(l.unitPrice * l.quantity)}</p>
                    </div>
                    {l.condition && <p className={`text-xs font-medium ${l.condition === 'resellable' ? 'text-[#067647]' : 'text-[#B42318]'}`}>{l.condition === 'resellable' ? 'Good condition — returned to stock' : 'Damaged — written off'}</p>}
                    {o.status === 'picked_up' && editable && (
                      <div className="flex flex-wrap gap-4 text-sm text-[#344054]">
                        {(['resellable', 'damaged'] as const).map((c) => (
                          <label key={c} className="flex items-center gap-2">
                            <input type="radio" name={`cond-${l.orderLineId}`} checked={conditions[l.orderLineId] === c} onChange={() => setConditions({ ...conditions, [l.orderLineId]: c })} className="accent-brand-700" />
                            {c === 'resellable' ? 'Good — restock' : 'Damaged — write off'}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {o.status === 'picked_up' && editable && (
                <textarea rows={2} maxLength={1000} className={textarea + ' mt-2'} placeholder="Inspection notes (optional)" value={inspectNotes} onChange={(e) => setInspectNotes(e.target.value)} />
              )}
              {o.inspectionNotes && <p className="mt-2 text-sm text-[#475467]"><span className="font-medium text-[#344054]">Inspection notes:</span> {o.inspectionNotes}</p>}
            </section>

            <section className="flex flex-col gap-1 text-sm">
              <h3 className="font-semibold text-[#101828] mb-1">Reason</h3>
              <p className="text-[#344054]">{o.reasonLabel}</p>
              {o.details && <p className="rounded-lg bg-[#F9FAFB] px-3 py-2 text-[#475467] whitespace-pre-wrap">“{o.details}”</p>}
            </section>

            {o.photos.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-[#101828] mb-2">Customer photos</h3>
                <div className="grid grid-cols-3 gap-2">
                  {o.photos.map((p) => (
                    <a key={p} href={p} target="_blank" rel="noreferrer" className="block aspect-square rounded-lg overflow-hidden border border-[#EAECF0] bg-[#F9FAFB]">
                      <img src={p} alt="Customer photo" className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </section>
            )}

            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-[#667085]">Customer</dt><dd className="font-medium text-[#101828]">{o.customer.name}</dd><dd className="text-xs text-[#475467]">{o.customer.phone}</dd></div>
              <div><dt className="text-[#667085]">Order</dt><dd><Link to={`/orders/${encodeURIComponent(o.orderNo)}`} className="font-medium text-brand-700 hover:underline">{o.orderNo}</Link></dd>
                <dd className="text-xs text-[#475467]">{o.order.deliveredAt ? `Delivered ${fmtDate(o.order.deliveredAt)}` : o.order.status}</dd></div>
              <div><dt className="text-[#667085]">Customer wants</dt><dd className="font-medium text-[#101828]">{o.refundRouteLabel}</dd></div>
              <div><dt className="text-[#667085]">{o.status === 'refunded' ? 'Refunded' : 'Items value'}</dt>
                <dd className="font-semibold text-[#101828]">{formatMoney(o.refundAmount ?? o.itemsTotal)}</dd>
                {o.refundReference && <dd className="text-xs font-mono text-[#475467]">{o.refundReference}</dd>}</div>
              <div className="col-span-2"><dt className="text-[#667085]">Pickup address</dt>
                <dd className="text-[#344054]">{[o.order.address.apartment, o.order.address.street, `${o.order.address.city}, ${o.order.address.county}`].filter(Boolean).join(', ')}</dd></div>
            </dl>

            {o.status === 'inspected' && canRefund && editable && (
              <section className="flex flex-col gap-3 rounded-lg border border-[#EAECF0] p-4">
                <h3 className="text-sm font-semibold text-[#101828]">Refund</h3>
                <Field label="Refund as">
                  <select className={input} value={refund.route} onChange={(e) => setRefund({ ...refund, route: e.target.value as RefundRoute })}>
                    <option value="original">{o.order.paymentMethod === 'card' ? 'Card refund' : 'M-Pesa reversal'} (send the money first, then record it)</option>
                    <option value="voucher">Store credit voucher (issued automatically)</option>
                  </select>
                </Field>
                <Field label={`Amount (${currencySymbol()})`} hint={`Items ${formatMoney(o.itemsTotal)} · up to ${formatMoney(maxRefund)} left on the order`}
                  error={refundAmount > maxRefund ? 'More than what’s left to refund on this order.' : undefined}>
                  <input className={input} inputMode="decimal" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value.replace(/[^\d.]/g, '') })} />
                </Field>
                {refund.route === 'original' && (
                  <Field label="Reference" hint="M-Pesa reversal code or card refund ID (optional)">
                    <input className={input} maxLength={40} value={refund.reference} onChange={(e) => setRefund({ ...refund, reference: e.target.value })} />
                  </Field>
                )}
              </section>
            )}

            <section>
              <h3 className="text-sm font-semibold text-[#101828] mb-3">History</h3>
              {editable && (
                <form className="flex gap-2 mb-4" onSubmit={async (e) => { e.preventDefault(); if (note.trim() && await run('note', () => returnsAdminApi.note(o.returnNo, note.trim()), 'Note added.')) setNote(''); }}>
                  <input className={input} maxLength={1000} placeholder="Add an internal note…" value={note} onChange={(e) => setNote(e.target.value)} />
                  <button type="submit" className={btn.secondary} disabled={!note.trim() || busy === 'note'} aria-label="Add note"><MessageSquare size={15} /></button>
                </form>
              )}
              <ol className="relative flex flex-col gap-4 pl-6 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#EAECF0]">
                {o.history.map((h, i) => (
                  <li key={i} className="relative">
                    <span className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 border-white ${h.note ? 'bg-accent-500' : i === 0 ? 'bg-brand-700' : 'bg-[#D0D5DD]'}`} />
                    <p className={`text-sm whitespace-pre-wrap ${h.note ? 'rounded-lg bg-accent-50 px-3 py-2 text-[#344054]' : 'text-[#101828]'}`}>{h.text}</p>
                    <p className="mt-0.5 text-xs text-[#98A2B3]">{fmtDateTime(h.at)} · {h.by}</p>
                  </li>
                ))}
              </ol>
            </section>

            {!editable && <p className="text-xs text-[#667085]">You have view-only access to returns · signed in as {user?.name}</p>}
          </div>
        )}
      </Drawer>

      <Modal
        open={modal === 'approve'}
        onClose={() => setModal(null)}
        title="Approve return"
        description="The customer is told when the courier will collect the items."
        footer={<><button className={btn.secondary} onClick={() => setModal(null)}>Cancel</button>
          <button className={btn.primary} type="submit" form="approve-form" disabled={busy === 'approve'}>{busy === 'approve' && <Loader2 size={16} className="animate-spin" />} Approve return</button></>}
      >
        <form id="approve-form" onSubmit={submitApprove} className="flex flex-col gap-4">
          <Field label="Pickup date" hint="Leave empty to arrange it by phone." error={formError || undefined}>
            <input type="date" className={input} min={new Date().toISOString().slice(0, 10)} value={approve.pickupDate} onChange={(e) => setApprove({ ...approve, pickupDate: e.target.value })} />
          </Field>
          <Field label="Internal note (optional)"><textarea rows={2} maxLength={1000} className={textarea} value={approve.note} onChange={(e) => setApprove({ ...approve, note: e.target.value })} /></Field>
        </form>
      </Modal>

      <Modal
        open={modal === 'reject'}
        onClose={() => setModal(null)}
        title="Reject return request?"
        description={o && !['requested', 'approved'].includes(o.status) ? 'The items were already collected — arrange to send them back to the customer.' : 'The customer is told the reason below.'}
        footer={<><button className={btn.secondary} onClick={() => setModal(null)}>Cancel</button>
          <button className={btn.danger} onClick={submitReject} disabled={busy === 'reject'}>{busy === 'reject' && <Loader2 size={16} className="animate-spin" />} Reject return</button></>}
      >
        <div className="flex flex-col gap-4">
          <Field label="Reason" error={formError || undefined}>
            <select className={input} value={reject.reason} onChange={(e) => setReject({ ...reject, reason: e.target.value })}>
              {REJECT_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          {reject.reason === 'Other' && <Field label="Describe the reason" required><input className={input} maxLength={200} value={reject.other} onChange={(e) => setReject({ ...reject, other: e.target.value })} autoFocus /></Field>}
          <Field label="Message to customer (optional)"><textarea rows={3} maxLength={1000} className={textarea} value={reject.message} onChange={(e) => setReject({ ...reject, message: e.target.value })} /></Field>
        </div>
      </Modal>
      {toasts}
    </>
  );
}
