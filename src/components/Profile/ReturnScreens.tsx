import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AccountShell } from '../common/Shells';
import { EmptyState, btnLink, btnPrimary, btnSecondary, cardCls } from '../common/ui';
import { apiErrorMessage } from '../../config/apiClient';
import { currencyLocale, formatMoney } from '../../config/store';
import { toast } from '../common/toast';
import { type RefundRoute, type ReturnStatus, type Returnable, type ShopperReturn, returnApi, returnStatusLabel } from '../checkout/returnApi';

const ordersCrumb = [{ label: 'Orders', to: '/account/orders' }];
const fmtDate = (d: Date | string) =>
  new Date(d).toLocaleDateString(currencyLocale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const returnBadge: Record<ReturnStatus, string> = {
  requested: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89]',
  approved: 'bg-brand-50 text-brand-800 border-brand-200',
  picked_up: 'bg-brand-50 text-brand-800 border-brand-200',
  inspected: 'bg-brand-50 text-brand-800 border-brand-200',
  refunded: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]',
  rejected: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
  cancelled: 'bg-[#F9FAFB] text-[#344054] border-[#EAECF0]',
};

/** One return and where it stands, with a cancel link while it's still under review. */
export function ReturnCard({ r, onChanged }: { r: ShopperReturn; onChanged?: (r: ShopperReturn) => void }) {
  const [busy, setBusy] = useState(false);
  const cancel = async () => {
    setBusy(true);
    try {
      onChanged?.(await returnApi.cancel(r.returnNo));
      toast('Return request cancelled');
    } catch (err) {
      toast(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`${cardCls} p-4 flex flex-col gap-2 text-sm`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-[#101828]">{r.returnNo} <span className="font-normal text-[#667085]">· {fmtDate(r.createdAt)}</span></p>
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-medium ${returnBadge[r.status]}`}>{returnStatusLabel[r.status]}</span>
      </div>
      <ul className="flex flex-col gap-0.5 text-[#475467]">
        {r.lines.map((l) => <li key={l.orderLineId}>{l.quantity} × {l.name}</li>)}
      </ul>
      <p className="text-[#667085]">{r.reasonLabel}</p>
      {r.status === 'approved' && (
        <p className="text-[#344054]">
          {r.pickupDate ? `Our courier will collect the items on ${fmtDate(r.pickupDate)}.` : 'We’ll call you to arrange collection.'} Keep them in their original packaging.
        </p>
      )}
      {r.status === 'rejected' && r.rejectReason && <p className="text-[#B42318]">Reason: {r.rejectReason}</p>}
      {r.status === 'refunded' && r.refundAmount !== null && (
        <p className="text-[#067647]">
          {formatMoney(r.refundAmount)} refunded
          {r.refundRoute === 'voucher' && r.refundReference
            ? <> as store credit — use code <span className="font-mono font-semibold">{r.refundReference}</span> at checkout.</>
            : '.'}
        </p>
      )}
      {r.status === 'requested' && onChanged && (
        <button type="button" className={btnLink + ' self-start'} onClick={cancel} disabled={busy}>{busy ? 'Cancelling…' : 'Cancel this request'}</button>
      )}
    </div>
  );
}

/** Returns for one order, shown on the order page. Renders nothing when there are none. */
export function OrderReturns({ orderNo, delivered }: { orderNo: string; delivered: boolean }) {
  const [returns, setReturns] = useState<ShopperReturn[]>([]);
  useEffect(() => {
    if (!delivered) return;
    let live = true;
    returnApi.returnable(orderNo).then((d) => live && setReturns(d.returns)).catch(() => {});
    return () => { live = false; };
  }, [orderNo, delivered]);
  if (!returns.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-[#101828]">Returns</h2>
      {returns.map((r) => <ReturnCard key={r.id} r={r} onChanged={(n) => setReturns((l) => l.map((x) => (x.id === n.id ? n : x)))} />)}
    </section>
  );
}

/** /account/orders/:id/return — choose items, a reason and how to be refunded. */
export function ReturnRequest() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<Returnable | null>(null);
  const [error, setError] = useState('');
  const [qty, setQty] = useState<Record<number, number>>({});
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [route, setRoute] = useState<RefundRoute>('original');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let live = true;
    returnApi.returnable(id)
      .then((d) => live && setData(d))
      .catch((err) => live && setError(apiErrorMessage(err, 'We couldn’t load this order.')));
    return () => { live = false; };
  }, [id]);

  if (!data)
    return (
      <AccountShell page="Return items" extraCrumbs={ordersCrumb} title="Return items">
        {error
          ? <EmptyState title="We couldn’t open this order" message={error} actionLabel="Back to orders" actionTo="/account/orders" />
          : <p className="py-16 text-center text-sm text-[#475467]" aria-live="polite">Loading order…</p>}
      </AccountShell>
    );

  const crumbs = [...ordersCrumb, { label: data.orderNo, to: `/account/orders/${data.orderNo}` }];
  const chosen = data.lines.filter((l) => (qty[l.orderLineId] ?? 0) > 0);
  const total = chosen.reduce((n, l) => n + l.unitPrice * qty[l.orderLineId], 0);
  const originalLabel = data.paymentMethod === 'card' ? 'Back to my card' : 'Back to my M-Pesa';

  const addPhotos = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    try {
      for (const f of files.slice(0, 4 - photos.length)) {
        if (f.size > 5 * 1024 * 1024) { toast(`${f.name} is over 5 MB.`); continue; }
        const { url } = await returnApi.uploadPhoto(f);
        setPhotos((p) => [...p, url]);
      }
    } catch (err) {
      toast(apiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!chosen.length) return setFormError('Choose at least one item to return.');
    if (!reason) return setFormError('Choose a reason for the return.');
    setSubmitting(true);
    try {
      const r = await returnApi.create(data.orderNo, {
        lines: chosen.map((l) => ({ orderLineId: l.orderLineId, quantity: qty[l.orderLineId] })),
        reason,
        details: details.trim(),
        photos,
        refundRoute: route,
      });
      toast(`Return ${r.returnNo} requested. We’ll review it within 1–2 working days.`);
      navigate(`/account/orders/${data.orderNo}`);
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const refresh = () => returnApi.returnable(data.orderNo).then(setData).catch(() => {});

  return (
    <AccountShell page="Return items" extraCrumbs={crumbs} title="Return items">
      <div className="flex flex-col gap-6 pb-8 max-w-2xl">
        {data.returns.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-[#101828]">Your returns for this order</h2>
            {data.returns.map((r) => <ReturnCard key={r.id} r={r} onChanged={refresh} />)}
          </section>
        )}

        {!data.eligible ? (
          <EmptyState title="You can’t start a new return" message={data.reason ?? 'This order can’t be returned.'} actionLabel="Back to order" actionTo={`/account/orders/${data.orderNo}`} />
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5">
            <p className="text-sm text-[#475467]">
              Items can be returned within {data.windowDays} days of delivery in their original condition and packaging
              {data.deadline && <> — until <span className="font-semibold text-[#101828]">{fmtDate(data.deadline)}</span> for this order</>}.
              We collect them from your delivery address.
            </p>

            <section className={`${cardCls} divide-y divide-[#EAECF0]`}>
              <h2 className="px-4 py-3 text-sm font-semibold text-[#101828]">1. What are you returning?</h2>
              {data.lines.map((l) => {
                const n = qty[l.orderLineId] ?? 0;
                return (
                  <div key={l.orderLineId} className={`flex items-center gap-3 px-4 py-3 ${l.returnable ? '' : 'opacity-50'}`}>
                    <input id={`ret-${l.orderLineId}`} type="checkbox" className="accent-brand-700 w-4 h-4" disabled={!l.returnable} checked={n > 0}
                      onChange={(e) => setQty({ ...qty, [l.orderLineId]: e.target.checked ? 1 : 0 })} />
                    {l.image ? <img src={l.image} alt="" className="w-12 h-12 rounded-md object-contain bg-[#F9FAFB] border border-[#EAECF0]" /> : <span className="w-12 h-12 rounded-md bg-[#F2F4F7]" />}
                    <label htmlFor={`ret-${l.orderLineId}`} className={`flex-1 min-w-0 ${l.returnable ? 'cursor-pointer' : ''}`}>
                      <span className="block text-sm text-[#101828] line-clamp-2">{l.name}</span>
                      <span className="text-xs text-[#667085]">{formatMoney(l.unitPrice)} each · {l.returnable ? `${l.returnable} of ${l.quantity} can be returned` : 'Already in a return'}</span>
                    </label>
                    {n > 0 && l.returnable > 1 && (
                      <select aria-label={`How many ${l.name}`} className="h-9 rounded-lg border border-[#D0D5DD] px-2 text-sm" value={n}
                        onChange={(e) => setQty({ ...qty, [l.orderLineId]: Number(e.target.value) })}>
                        {Array.from({ length: l.returnable }, (_, i) => i + 1).map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    )}
                  </div>
                );
              })}
            </section>

            <section className={`${cardCls} p-4 flex flex-col gap-3`}>
              <h2 className="text-sm font-semibold text-[#101828]">2. Why are you returning it?</h2>
              <select className="h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason">
                <option value="">Choose a reason…</option>
                {Object.entries(data.reasons).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <textarea rows={3} maxLength={1000} className="rounded-lg border border-[#D0D5DD] px-3 py-2 text-sm" aria-label="Details"
                placeholder="Tell us more: what’s wrong, or what you expected" value={details} onChange={(e) => setDetails(e.target.value)} />
              <div className="flex flex-wrap items-center gap-3">
                {photos.map((p) => (
                  <span key={p} className="relative">
                    <img src={p} alt="" className="w-16 h-16 rounded-lg object-cover border border-[#EAECF0]" />
                    <button type="button" className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#101828] text-white text-xs leading-5" aria-label="Remove photo" onClick={() => setPhotos(photos.filter((x) => x !== p))}>×</button>
                  </span>
                ))}
                {photos.length < 4 && (
                  <label className={`${btnSecondary} cursor-pointer`}>
                    {uploading ? 'Uploading…' : 'Add photos'}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="sr-only" disabled={uploading}
                      onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; void addPhotos(f); }} />
                  </label>
                )}
                <span className="text-xs text-[#667085]">Up to 4 photos (5 MB each). They help with damaged or wrong items.</span>
              </div>
            </section>

            <section className={`${cardCls} p-4 flex flex-col gap-3`}>
              <h2 className="text-sm font-semibold text-[#101828]">3. How would you like your refund?</h2>
              {([
                ['original', originalLabel, 'Sent once we’ve collected and checked the items.'],
                ['voucher', 'Store credit voucher', 'A voucher code for your next order, issued once we’ve checked the items.'],
              ] as const).map(([v, label, hint]) => (
                <label key={v} className="flex items-start gap-2 text-sm cursor-pointer">
                  <input type="radio" name="route" className="accent-brand-700 mt-1" checked={route === v} onChange={() => setRoute(v)} />
                  <span><span className="font-medium text-[#101828]">{label}</span><span className="block text-xs text-[#667085]">{hint}</span></span>
                </label>
              ))}
            </section>

            {formError && <p role="alert" className="text-sm text-[#B42318]">{formError}</p>}
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className={btnPrimary} disabled={submitting || uploading || !chosen.length}>
                {submitting ? 'Sending…' : chosen.length ? `Request return · ${formatMoney(total)}` : 'Request return'}
              </button>
              <button type="button" className={btnSecondary} onClick={() => navigate(-1)}>Back</button>
            </div>
          </form>
        )}
      </div>
    </AccountShell>
  );
}
