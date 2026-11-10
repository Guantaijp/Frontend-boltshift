import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { apiErrorMessage } from '../../config/apiClient';
import { getRequest, postRequest } from '../../config/axiosConfig';
import { formatMoney, useStore } from '../../config/store';
import type { RootState } from '../../store';
import { PageShell } from '../common/Shells';
import { EmptyState, Field, Skeleton, btnPrimary, btnSecondary, cardCls, inputCls } from '../common/ui';
import { pageTitle } from '../common/StoreBrand';
import { rememberOrder, type PlacedOrder } from '../checkout/orderApi';
import type { CatalogProduct } from '../productdetail/CatalogProductView';
import StayCalendar, { monthOf } from './StayCalendar';
import { type StayAvailability, type StayQuoteResult, dateText, nightsText, stayCancellationText, stayFacts } from './bookingApi';

type PayMethod = 'mpesa' | 'card' | 'cod';
const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** /stay/:id — pick dates and guests, enter your details, pay (or pay at check-in). */
export default function BookStay() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { payments } = useStore();
  const user = useSelector((s: RootState) => s.auth.user);

  const [p, setP] = useState<CatalogProduct | null | undefined>(undefined);
  const [variantKey, setVariantKey] = useState(params.get('variant') ?? '');
  const initialIn = params.get('checkIn');
  const initialOut = params.get('checkOut');
  const [checkIn, setCheckIn] = useState<string | null>(initialIn && YMD.test(initialIn) ? initialIn : null);
  const [checkOut, setCheckOut] = useState<string | null>(initialOut && YMD.test(initialOut) ? initialOut : null);
  const [guests, setGuests] = useState(Math.max(1, Number(params.get('guests')) || 1));
  const [month, setMonth] = useState<string | null>(checkIn ? monthOf(checkIn) : null);
  const [avail, setAvail] = useState<StayAvailability | null>(null);
  const [availError, setAvailError] = useState('');
  const [quote, setQuote] = useState<StayQuoteResult | null>(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', note: '' });
  const [method, setMethod] = useState<PayMethod | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showMissing, setShowMissing] = useState(false);
  const prefilled = useRef(false);

  useEffect(() => {
    let live = true;
    getRequest(`products/${id}`)
      .then((x: CatalogProduct) => {
        if (!live) return;
        setP(x);
        document.title = pageTitle(`Book ${x.name}`);
        if (x.variants.length && !x.variants.some((v) => v.key === params.get('variant'))) setVariantKey(x.variants[0].key);
      })
      .catch(() => live && setP(null));
    return () => { live = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (prefilled.current || !user || !('id' in user) || !user.id) return;
    prefilled.current = true;
    setForm((f) => ({
      ...f,
      firstName: f.firstName || user.first_name || '',
      lastName: f.lastName || user.last_name || '',
      email: f.email || user.email || '',
      phone: f.phone || user.phone_number || '',
    }));
  }, [user]);

  const s = p?.type === 'stay' ? p.stay ?? null : null;

  const loadNights = useCallback(() => {
    if (!p || !s) return;
    setAvailError('');
    const from = month ?? '';
    getRequest(`stays/${p.id}/availability?days=62${from ? `&from=${from}` : ''}${variantKey ? `&variant=${encodeURIComponent(variantKey)}` : ''}`)
      .then((a: StayAvailability) => {
        setAvail(a);
        setMonth((m) => m ?? monthOf(a.firstCheckIn));
      })
      .catch((e) => setAvailError(apiErrorMessage(e, 'Couldn’t load available dates.')));
  }, [p, s, month, variantKey]);
  useEffect(loadNights, [loadNights]);

  // Price for the chosen dates (the server re-checks it when booking).
  useEffect(() => {
    if (!p || !checkIn || !checkOut) { setQuote(null); return; }
    let live = true;
    getRequest(`stays/${p.id}/quote?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}${variantKey ? `&variant=${encodeURIComponent(variantKey)}` : ''}`)
      .then((q: StayQuoteResult) => live && setQuote(q))
      .catch((e) => live && setQuote({ available: false, problem: apiErrorMessage(e, 'Couldn’t price these dates.'), quote: null, deposit: 0 }));
    return () => { live = false; };
  }, [p, checkIn, checkOut, guests, variantKey]);

  const total = quote?.quote?.total ?? 0;
  const deposit = quote?.deposit ?? 0;
  const methods = useMemo(() => {
    const list: { id: PayMethod; title: string; detail: string }[] = [];
    const now = deposit || total;
    if (payments.mpesa) list.push({ id: 'mpesa', title: 'M-Pesa', detail: total ? `Pay ${formatMoney(now)} now with a prompt on your phone` : 'Pay now with a prompt on your phone' });
    if (payments.card) list.push({ id: 'card', title: 'Debit / credit card', detail: total ? `Pay ${formatMoney(now)} now, secured by ${payments.card.name}` : `Pay now, secured by ${payments.card.name}` });
    if (!deposit && payments.cod) list.push({ id: 'cod', title: 'Pay at check-in', detail: total ? `Pay ${formatMoney(total)} when you arrive` : 'Pay when you arrive' });
    return list;
  }, [payments, deposit, total]);
  useEffect(() => { if (!method || !methods.some((m) => m.id === method)) setMethod(methods[0]?.id ?? null); }, [methods, method]);

  if (p === undefined) {
    return (
      <PageShell crumbs={[{ label: 'Book' }]}>
        <div className="flex flex-wrap gap-8 px-4 py-6" aria-busy="true"><Skeleton className="h-[480px] flex-[1_1_480px] rounded-xl" /><Skeleton className="h-[320px] flex-[1_1_300px] rounded-xl" /></div>
      </PageShell>
    );
  }
  if (!p || !s) {
    return (
      <PageShell crumbs={[{ label: 'Book' }]}>
        <EmptyState title="This place can’t be booked" message="It may have been removed, or it isn’t a place to stay." actionLabel="Browse all categories" actionTo="/categories" />
      </PageShell>
    );
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const datesOk = !!checkIn && !!checkOut && !!quote?.available;
  const missing: [string, string][] = [
    ...(!checkIn || !checkOut ? [['your check-in and check-out dates', 'stay-dates'] as [string, string]] : !datesOk ? [['dates that are available', 'stay-dates'] as [string, string]] : []),
    ...(!form.firstName.trim() || !form.lastName.trim() ? [['your first and last name', 'stay-details'] as [string, string]] : []),
    ...(!/\S+@\S+\.\S+/.test(form.email) ? [['a valid email', 'stay-details'] as [string, string]] : []),
    ...(form.phone.replace(/\D/g, '').length < 9 ? [['your phone number', 'stay-details'] as [string, string]] : []),
    ...(!method ? [['a way to pay', 'stay-pay'] as [string, string]] : []),
  ];

  const book = async () => {
    if (missing.length) {
      setShowMissing(true);
      document.getElementById(missing[0][1])?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setBusy(true);
    setError('');
    try {
      const order: PlacedOrder = await postRequest('stays/book', {
        productId: p.id,
        variant: variantKey || undefined,
        checkIn,
        checkOut,
        guests,
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        note: form.note || undefined,
        paymentMethod: method,
      });
      rememberOrder(order);
      const q = `order=${encodeURIComponent(order.orderNo)}${order.accessKey ? `&key=${order.accessKey}` : ''}`;
      navigate(method === 'cod' ? `/order/success?${q}` : `/checkout/payment?${q}&method=${method}`, { replace: true });
    } catch (e) {
      const code = (e as { response?: { data?: { code?: string } } }).response?.data?.code;
      setError(apiErrorMessage(e, 'Couldn’t make the booking.'));
      if (code === 'dates_taken') { setCheckOut(null); loadNights(); }
    } finally {
      setBusy(false);
    }
  };

  const step = (n: number) => <span className="flex items-center justify-center w-7 h-7 rounded-full bg-brand-700 text-white text-sm font-semibold shrink-0">{n}</span>;
  const q = quote?.quote;

  return (
    <PageShell crumbs={[...(p.category ? [{ label: p.category.name, to: `/category/${p.category.slug}` }] : []), { label: p.name, to: `/detail/${p.id}` }, { label: 'Book' }]}>
      <div className="flex flex-wrap gap-6 tab:gap-8 px-2 tab:px-4 py-6 items-start">
        <div className="flex-[1_1_520px] flex flex-col gap-6 min-w-0">
          {/* 1. Dates */}
          <section id="stay-dates" className={`${cardCls} p-4 tab:p-5 flex flex-col gap-5 scroll-mt-6 ${showMissing && !datesOk ? 'ring-2 ring-[#FDA29B]' : ''}`}>
            <h2 className="flex items-center gap-3 text-lg font-semibold text-[#101828]">{step(1)} Choose your dates</h2>
            <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
              {p.variants.length > 0 && (
                <Field label={p.options.map((o) => o.name).join(' / ') || 'Option'}>
                  <select className={inputCls} value={variantKey} onChange={(e) => setVariantKey(e.target.value)}>
                    {p.variants.map((v) => <option key={v.key} value={v.key}>{v.key} — {formatMoney(v.price)} / night</option>)}
                  </select>
                </Field>
              )}
              <Field label="Guests" hint={`Up to ${s.maxGuests}`}>
                <div className="flex items-center justify-between h-11 rounded-lg border border-[#D0D5DD] px-2">
                  <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1} aria-label="Fewer guests" className="w-9 h-9 text-lg disabled:opacity-30">−</button>
                  <span className="font-semibold tabular-nums text-[#101828]" aria-live="polite">{guests} guest{guests === 1 ? '' : 's'}</span>
                  <button type="button" onClick={() => setGuests((g) => Math.min(s.maxGuests, g + 1))} disabled={guests >= s.maxGuests} aria-label="More guests" className="w-9 h-9 text-lg disabled:opacity-30">+</button>
                </div>
              </Field>
            </div>

            {availError ? (
              <p className="text-sm text-[#B42318]">{availError} <button type="button" className="font-semibold underline" onClick={loadNights}>Try again</button></p>
            ) : !month ? (
              <Skeleton className="h-72 w-full rounded-lg" />
            ) : (
              <StayCalendar
                avail={avail}
                month={month}
                onMonth={setMonth}
                checkIn={checkIn}
                checkOut={checkOut}
                onChange={(ci, co) => { setCheckIn(ci); setCheckOut(co); }}
              />
            )}
            <p className="text-xs text-[#667085]">
              Check-in from {s.checkInTime} · check-out by {s.checkOutTime} · {s.minNights === s.maxNights ? nightsText(s.minNights) : `${s.minNights}–${s.maxNights} nights`}
            </p>
            {quote && !quote.available && quote.problem && <p className="text-sm text-[#B42318]" role="alert">{quote.problem}</p>}
          </section>

          {/* 2. Details */}
          <section id="stay-details" className={`${cardCls} p-4 tab:p-5 flex flex-col gap-4 scroll-mt-6`}>
            <h2 className="flex items-center gap-3 text-lg font-semibold text-[#101828]">{step(2)} Your details</h2>
            {!user || !('id' in user) || !user.id ? (
              <p className="rounded-lg bg-[#F9FAFB] px-3 py-2 text-sm text-[#475467]">
                No account needed — book as a guest and we’ll email your confirmation.{' '}
                <Link to="/login" state={{ from: `/stay/${p.id}` }} className="font-semibold text-brand-700 hover:underline">Sign in</Link> to keep it in your account.
              </p>
            ) : null}
            <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
              <Field label="First name"><input className={inputCls} value={form.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={100} /></Field>
              <Field label="Last name"><input className={inputCls} value={form.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={100} /></Field>
              <Field label="Email" hint="We’ll send your booking confirmation here"><input className={inputCls} type="email" value={form.email} onChange={set('email')} autoComplete="email" maxLength={255} /></Field>
              <Field label="Phone"><input className={inputCls} type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="0712 345 678" maxLength={20} /></Field>
            </div>
            <Field label="Anything the host should know? (optional)">
              <textarea className={inputCls + ' resize-y'} rows={2} value={form.note} onChange={set('note')} maxLength={500} placeholder="e.g. arrival time, special requests" />
            </Field>
          </section>

          {/* 3. Payment */}
          <section id="stay-pay" className={`${cardCls} p-4 tab:p-5 flex flex-col gap-4 scroll-mt-6`}>
            <h2 className="flex items-center gap-3 text-lg font-semibold text-[#101828]">{step(3)} Payment</h2>
            {deposit > 0 && total > 0 && <p className="text-sm text-[#475467]">A deposit of <b className="text-[#101828]">{formatMoney(deposit)}</b> holds your dates. Pay the remaining <b className="text-[#101828]">{formatMoney(total - deposit)}</b> at check-in.</p>}
            {methods.length ? (
              <div className="flex flex-col gap-3 max-w-xl" role="radiogroup" aria-label="Payment method">
                {methods.map((m) => (
                  <label key={m.id} className={`flex items-start gap-3 rounded-xl border px-4 py-3 cursor-pointer hover:border-brand-700 ${method === m.id ? 'border-brand-700 bg-brand-50' : 'border-[#D0D5DD]'}`}>
                    <input type="radio" name="payMethod" className="mt-1" checked={method === m.id} onChange={() => setMethod(m.id)} />
                    <span className="flex flex-col"><span className="text-base font-semibold text-[#101828]">{m.title}</span><span className="text-sm text-[#475467]">{m.detail}</span></span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">Online booking isn’t available right now. Please contact us to book.</p>
            )}
            <p className="text-xs text-[#667085]">{stayCancellationText(s.cancellationDays)}</p>
          </section>

          {error && <p className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} disabled={busy || !methods.length} onClick={() => void book()}>
              {busy ? 'Booking…' : method === 'cod' || !total ? 'Confirm booking' : `Book & pay ${formatMoney(deposit || total)}`}
            </button>
            <Link to={`/detail/${p.id}`} className={btnSecondary}>Back</Link>
          </div>
          {showMissing && missing.length > 0 && <p className="-mt-3 text-sm text-[#B42318]" role="alert">To book, add {missing.map((m) => m[0]).join(', ')}.</p>}
        </div>

        {/* Summary */}
        <aside className={`${cardCls} p-4 tab:p-5 flex flex-col gap-4 flex-[1_1_300px] w-full max-w-[440px] desk:sticky desk:top-6`}>
          <div className="flex gap-3">
            {p.images[0] ? <img src={p.images[0]} alt="" className="w-16 h-16 rounded-lg border border-[#EAECF0] object-cover" /> : <span className="w-16 h-16 rounded-lg bg-[#F2F4F7]" />}
            <div className="min-w-0">
              <p className="font-semibold text-[#101828]">{p.name}</p>
              <p className="text-sm text-[#475467]">{[variantKey, stayFacts(s)].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <dl className="flex flex-col gap-2 text-sm">
            {[
              ['Check-in', checkIn ? `${dateText(checkIn)}, from ${s.checkInTime}` : 'Choose a date'],
              ['Check-out', checkOut ? `${dateText(checkOut)}, by ${s.checkOutTime}` : '—'],
              ['Guests', `${guests}`],
              ...(s.address ? [['Where', s.address]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="text-[#667085] shrink-0">{k}</dt><dd className="text-right font-medium text-[#101828]">{v}</dd></div>
            ))}
          </dl>
          {q && (
            <div className="flex flex-col gap-2 border-t border-[#EAECF0] pt-4 text-sm">
              <div className="flex justify-between gap-4"><span className="text-[#475467]">{nightsText(q.nights)}</span><span className="text-[#101828]">{formatMoney(q.nightsTotal)}</span></div>
              {q.extraGuestTotal > 0 && <div className="flex justify-between gap-4"><span className="text-[#475467]">{q.extraGuests} extra guest{q.extraGuests === 1 ? '' : 's'}</span><span className="text-[#101828]">{formatMoney(q.extraGuestTotal)}</span></div>}
              {q.cleaningFee > 0 && <div className="flex justify-between gap-4"><span className="text-[#475467]">Cleaning fee</span><span className="text-[#101828]">{formatMoney(q.cleaningFee)}</span></div>}
              <div className="flex justify-between gap-4 font-semibold text-[#101828]"><span>Total</span><span>{formatMoney(q.total)}</span></div>
              {deposit > 0 && method !== 'cod' && <div className="flex justify-between gap-4"><span className="text-[#475467]">At check-in</span><span className="text-[#101828]">{formatMoney(q.total - deposit)}</span></div>}
              <div className="flex justify-between gap-4 text-base font-bold text-[#101828]"><span>{method === 'cod' ? 'Pay at check-in' : deposit ? 'Deposit due now' : 'Due now'}</span><span>{formatMoney(method === 'cod' ? q.total : deposit || q.total)}</span></div>
            </div>
          )}
          {s.requiresApproval && <p className="text-xs text-[#667085]">The host confirms each booking — we’ll email you shortly after you book.</p>}
        </aside>
      </div>
    </PageShell>
  );
}
