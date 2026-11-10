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
import { type Availability, type Slot, cancellationText, durationText, locationLabel, whenText } from './bookingApi';

type PayMethod = 'mpesa' | 'card' | 'cod';
const DAYS = 14;

/** "Mon" / "16" / "Nov" for a YYYY-MM-DD date. */
const dayParts = (ymd: string) => {
  const d = new Date(`${ymd}T12:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(d);
  return { dow: f({ weekday: 'short' }), day: f({ day: 'numeric' }), month: f({ month: 'short' }), long: f({ weekday: 'long', day: 'numeric', month: 'long' }) };
};
const addDays = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** /book/:id — pick a time, enter your details, pay (or pay at the appointment). */
export default function BookService() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { payments } = useStore();
  const user = useSelector((s: RootState) => s.auth.user);

  const [p, setP] = useState<CatalogProduct | null | undefined>(undefined);
  const [variantKey, setVariantKey] = useState(params.get('variant') ?? '');
  const [provider, setProvider] = useState('');
  const [from, setFrom] = useState<string | null>(null);
  const [avail, setAvail] = useState<Availability | null>(null);
  const [availError, setAvailError] = useState('');
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', address: '', note: '' });
  const [method, setMethod] = useState<PayMethod | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** Set after "Book" is pressed with something missing. */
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

  // Fill in the signed-in shopper's details once.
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

  const loadSlots = useCallback(() => {
    if (!p || p.type !== 'service') return;
    setAvailError('');
    getRequest(`services/${p.id}/availability?days=${DAYS}${from ? `&from=${from}` : ''}`)
      .then((a: Availability) => {
        setAvail(a);
        // Keep the chosen day if it's in view, else jump to the first day with times.
        setDate((d) => (d && a.days.some((x) => x.date === d) ? d : a.days.find((x) => x.slots.length)?.date ?? a.days[0]?.date ?? null));
      })
      .catch((e) => setAvailError(apiErrorMessage(e, 'Couldn’t load available times.')));
  }, [p, from]);
  useEffect(loadSlots, [loadSlots]);

  const s = p?.service ?? null;
  const variant = p?.variants.find((v) => v.key === variantKey);
  const price = variant?.price ?? p?.price ?? 0;
  const deposit = s?.deposit ? Math.min(s.deposit, price) : 0;
  const tz = avail?.timeZone ?? 'Africa/Nairobi';

  /** Slots for a day, limited to the chosen provider. */
  const slotsFor = useCallback((d: string) => {
    const day = avail?.days.find((x) => x.date === d);
    return (day?.slots ?? []).filter((x) => !provider || x.providers.includes(provider));
  }, [avail, provider]);
  const daySlots = date ? slotsFor(date) : [];

  // Drop a chosen time that's no longer offered (provider changed, slots reloaded).
  useEffect(() => { if (slot && !daySlots.some((x) => x.start === slot.start)) setSlot(null); }, [daySlots, slot]);

  // Payment options: a deposit must be paid online; otherwise online or at the appointment.
  const methods = useMemo(() => {
    const list: { id: PayMethod; title: string; detail: string }[] = [];
    const now = deposit || price;
    if (payments.mpesa) list.push({ id: 'mpesa', title: 'M-Pesa', detail: `Pay ${formatMoney(now)} now with a prompt on your phone` });
    if (payments.card) list.push({ id: 'card', title: 'Debit / credit card', detail: `Pay ${formatMoney(now)} now, secured by ${payments.card.name}` });
    if (!deposit && payments.cod) list.push({ id: 'cod', title: 'Pay at the appointment', detail: `Pay ${formatMoney(price)} when you arrive` });
    return list;
  }, [payments, deposit, price]);
  useEffect(() => { if (!method || !methods.some((m) => m.id === method)) setMethod(methods[0]?.id ?? null); }, [methods, method]);

  if (p === undefined) {
    return (
      <PageShell crumbs={[{ label: 'Book' }]}>
        <div className="flex flex-wrap gap-8 px-4 py-6" aria-busy="true"><Skeleton className="h-[480px] flex-[1_1_480px] rounded-xl" /><Skeleton className="h-[320px] flex-[1_1_320px] rounded-xl" /></div>
      </PageShell>
    );
  }
  if (!p || p.type !== 'service' || !s) {
    return (
      <PageShell crumbs={[{ label: 'Book' }]}>
        <EmptyState title="This service can’t be booked" message="It may have been removed, or it isn’t a bookable service." actionLabel="Browse all categories" actionTo="/categories" />
      </PageShell>
    );
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const atCustomer = s.location === 'at_customer';
  /** What's still needed, in page order, with the section to scroll to. */
  const missing: [string, string][] = [
    ...(!slot ? [['a time — tap one of the times above', 'book-time'] as [string, string]] : []),
    ...(!form.firstName.trim() || !form.lastName.trim() ? [['your first and last name', 'book-details'] as [string, string]] : []),
    ...(!/\S+@\S+\.\S+/.test(form.email) ? [['a valid email', 'book-details'] as [string, string]] : []),
    ...(form.phone.replace(/\D/g, '').length < 9 ? [['your phone number', 'book-details'] as [string, string]] : []),
    ...(atCustomer && !form.address.trim() ? [['the address where we should come', 'book-details'] as [string, string]] : []),
    ...(!method ? [['a way to pay', 'book-pay'] as [string, string]] : []),
  ];

  const book = async () => {
    if (missing.length) {
      setShowMissing(true);
      document.getElementById(missing[0][1])?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (!slot || !method) return;
    setBusy(true);
    setError('');
    try {
      const order: PlacedOrder = await postRequest('services/book', {
        productId: p.id,
        variant: variant?.key,
        start: slot.start,
        provider: provider || undefined,
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        address: atCustomer ? form.address : undefined,
        note: form.note || undefined,
        paymentMethod: method,
      });
      rememberOrder(order);
      const q = `order=${encodeURIComponent(order.orderNo)}${order.accessKey ? `&key=${order.accessKey}` : ''}`;
      navigate(method === 'cod' ? `/order/success?${q}` : `/checkout/payment?${q}&method=${method}`, { replace: true });
    } catch (e) {
      const code = (e as { response?: { data?: { code?: string } } }).response?.data?.code;
      setError(apiErrorMessage(e, 'Couldn’t make the booking.'));
      if (code === 'slot_taken') { setSlot(null); loadSlots(); }
    } finally {
      setBusy(false);
    }
  };

  const first = avail?.days[0]?.date;
  const canBack = !!avail && !!first && first > avail.today;
  const canNext = !!avail && avail.days[avail.days.length - 1].date < avail.lastBookableDay;
  const step = (n: number) => <span className="flex items-center justify-center w-7 h-7 rounded-full bg-brand-700 text-white text-sm font-semibold">{n}</span>;

  return (
    <PageShell crumbs={[...(p.category ? [{ label: p.category.name, to: `/category/${p.category.slug}` }] : []), { label: p.name, to: `/detail/${p.id}` }, { label: 'Book' }]}>
      <div className="flex flex-wrap gap-8 px-4 py-6 items-start">
        <div className="flex-[1_1_520px] flex flex-col gap-6 min-w-0">
          {/* 1. Time */}
          <section id="book-time" className={`${cardCls} p-5 flex flex-col gap-5 scroll-mt-6 ${showMissing && !slot ? 'ring-2 ring-[#FDA29B]' : ''}`}>
            <h2 className="flex items-center gap-3 text-lg font-semibold text-[#101828]">{step(1)} Choose a time</h2>
            <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
              {p.variants.length > 0 && (
                <Field label={p.options.map((o) => o.name).join(' / ') || 'Option'}>
                  <select className={inputCls} value={variantKey} onChange={(e) => setVariantKey(e.target.value)}>
                    {p.variants.map((v) => <option key={v.key} value={v.key}>{v.key} — {formatMoney(v.price)}</option>)}
                  </select>
                </Field>
              )}
              {s.providers.length > 0 && (
                <Field label="With">
                  <select className={inputCls} value={provider} onChange={(e) => setProvider(e.target.value)}>
                    <option value="">Anyone available</option>
                    {s.providers.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </Field>
              )}
            </div>

            {availError ? (
              <p className="text-sm text-[#B42318]">{availError} <button type="button" className="font-semibold underline" onClick={loadSlots}>Try again</button></p>
            ) : !avail ? (
              <Skeleton className="h-20 w-full rounded-lg" />
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setFrom(addDays(first!, -DAYS) < avail.today ? null : addDays(first!, -DAYS))} disabled={!canBack} aria-label="Earlier dates" className="shrink-0 w-9 h-9 rounded-lg border border-[#D0D5DD] disabled:opacity-30">‹</button>
                  <div className="flex gap-2 overflow-x-auto pb-1" role="listbox" aria-label="Date">
                    {avail.days.map((d) => {
                      const n = slotsFor(d.date).length;
                      const parts = dayParts(d.date);
                      const on = d.date === date;
                      return (
                        <button key={d.date} type="button" role="option" aria-selected={on} disabled={!n} onClick={() => setDate(d.date)} title={n ? `${n} times` : 'No times available'}
                          className={`shrink-0 flex flex-col items-center w-16 py-2 rounded-lg border text-sm ${on ? 'border-brand-700 bg-brand-700 text-white' : n ? 'border-[#D0D5DD] hover:border-brand-700 text-[#344054]' : 'border-[#EAECF0] text-[#98A2B3] line-through'}`}>
                          <span className="text-xs">{parts.dow}</span>
                          <span className="text-lg font-semibold leading-tight">{parts.day}</span>
                          <span className="text-xs">{parts.month}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" onClick={() => setFrom(addDays(first!, DAYS))} disabled={!canNext} aria-label="Later dates" className="shrink-0 w-9 h-9 rounded-lg border border-[#D0D5DD] disabled:opacity-30">›</button>
                </div>

                {date && (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-[#344054]">{dayParts(date).long}</p>
                    {daySlots.length ? (
                      <div className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(88px,1fr))]" role="listbox" aria-label="Time">
                        {daySlots.map((x) => {
                          const on = slot?.start === x.start;
                          return (
                            <button key={x.start} type="button" role="option" aria-selected={on} onClick={() => setSlot(x)}
                              className={`flex flex-col items-center py-2 rounded-lg border text-sm font-semibold ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-[#D0D5DD] text-[#344054] hover:border-brand-700'}`}>
                              {x.time}
                              {s.capacity > 1 && <span className={`text-[11px] font-normal ${on ? 'text-brand-100' : 'text-[#667085]'}`}>{x.left} left</span>}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-[#667085]">No times left on this day{provider ? ` with ${provider}` : ''}. Try another date.</p>
                    )}
                  </div>
                )}
                {!avail.days.some((d) => slotsFor(d.date).length) && (
                  <p className="text-sm text-[#667085]">No free times in these dates{canNext ? ' — try later dates' : ''}.</p>
                )}
              </>
            )}
          </section>

          {/* 2. Details */}
          <section id="book-details" className={`${cardCls} p-5 flex flex-col gap-4 scroll-mt-6`}>
            <h2 className="flex items-center gap-3 text-lg font-semibold text-[#101828]">{step(2)} Your details</h2>
            {!user || !('id' in user) || !user.id ? (
              <p className="rounded-lg bg-[#F9FAFB] px-3 py-2 text-sm text-[#475467]">
                No account needed — book as a guest and we’ll email your confirmation.{' '}
                <Link to="/login" state={{ from: `/book/${p.id}` }} className="font-semibold text-brand-700 hover:underline">Sign in</Link> to keep it in your account.
              </p>
            ) : null}
            <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
              <Field label="First name"><input className={inputCls} value={form.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={100} /></Field>
              <Field label="Last name"><input className={inputCls} value={form.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={100} /></Field>
              <Field label="Email" hint="We’ll send your booking confirmation here"><input className={inputCls} type="email" value={form.email} onChange={set('email')} autoComplete="email" maxLength={255} /></Field>
              <Field label="Phone"><input className={inputCls} type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="0712 345 678" maxLength={20} /></Field>
            </div>
            {atCustomer && (
              <Field label="Where should we come?" hint={s.locationDetails || undefined}>
                <input className={inputCls} value={form.address} onChange={set('address')} autoComplete="street-address" placeholder="Estate, street, building, house number" maxLength={255} />
              </Field>
            )}
            <Field label="Anything we should know? (optional)">
              <textarea className={inputCls + ' resize-y'} rows={2} value={form.note} onChange={set('note')} maxLength={500} placeholder={s.location === 'online' ? 'e.g. what you’d like to cover' : 'e.g. allergies, access instructions, what you’d like done'} />
            </Field>
          </section>

          {/* 3. Payment */}
          <section id="book-pay" className={`${cardCls} p-5 flex flex-col gap-4 scroll-mt-6`}>
            <h2 className="flex items-center gap-3 text-lg font-semibold text-[#101828]">{step(3)} Payment</h2>
            {deposit > 0 && <p className="text-sm text-[#475467]">A deposit of <b className="text-[#101828]">{formatMoney(deposit)}</b> holds your slot. Pay the remaining <b className="text-[#101828]">{formatMoney(price - deposit)}</b> at the appointment.</p>}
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
            <p className="text-xs text-[#667085]">{cancellationText(s.cancellationHours)}</p>
          </section>

          {error && <p className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} disabled={busy || !methods.length} onClick={() => void book()}>
              {busy ? 'Booking…' : method === 'cod' ? 'Confirm booking' : `Book & pay ${formatMoney(deposit || price)}`}
            </button>
            <Link to={`/detail/${p.id}`} className={btnSecondary}>Back</Link>
          </div>
          {showMissing && missing.length > 0 && (
            <p className="-mt-3 text-sm text-[#B42318]" role="alert">To book, add {missing.map((m) => m[0]).join(', ')}.</p>
          )}
          {!showMissing && !slot && <p className="-mt-3 text-sm text-[#667085]">Pick a time in step 1 to continue.</p>}
        </div>

        {/* Summary */}
        <aside className={`${cardCls} p-5 flex flex-col gap-4 flex-[1_1_300px] max-w-[420px] lg:sticky lg:top-6`}>
          <div className="flex gap-3">
            {p.images[0] ? <img src={p.images[0]} alt="" className="w-16 h-16 rounded-lg border border-[#EAECF0] object-cover" /> : <span className="w-16 h-16 rounded-lg bg-[#F2F4F7]" />}
            <div className="min-w-0">
              <p className="font-semibold text-[#101828]">{p.name}</p>
              <p className="text-sm text-[#475467]">{[variant?.key, durationText(s.durationMin)].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <dl className="flex flex-col gap-2 text-sm">
            {[
              ['When', slot ? whenText(slot.start, tz) : 'Choose a time'],
              ...(s.providers.length ? [['With', provider || (slot ? 'Anyone available' : '—')]] : []),
              ['Where', `${locationLabel[s.location]}${s.location !== 'at_customer' && s.locationDetails ? ` — ${s.locationDetails}` : ''}`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="text-[#667085]">{k}</dt><dd className="text-right font-medium text-[#101828]">{v}</dd></div>
            ))}
          </dl>
          <div className="flex flex-col gap-2 border-t border-[#EAECF0] pt-4 text-sm">
            <div className="flex justify-between"><span className="text-[#475467]">Price</span><span className="text-[#101828]">{formatMoney(price)}</span></div>
            {deposit > 0 && <div className="flex justify-between"><span className="text-[#475467]">At the appointment</span><span className="text-[#101828]">{formatMoney(price - deposit)}</span></div>}
            <div className="flex justify-between text-base font-bold text-[#101828]"><span>{method === 'cod' ? 'Pay at the appointment' : deposit ? 'Deposit due now' : 'Due now'}</span><span>{formatMoney(method === 'cod' ? price : deposit || price)}</span></div>
          </div>
          {s.requiresApproval && <p className="text-xs text-[#667085]">We’ll confirm your time by email shortly after you book.</p>}
        </aside>
      </div>
    </PageShell>
  );
}
