import { useEffect, useMemo, useState } from 'react';
import { apiErrorMessage } from '../../config/apiClient';
import { formatMoney } from '../../config/store';
import StayCalendar, { monthOf } from '../../components/booking/StayCalendar';
import type { Slot, StayAvailability, StayQuoteResult } from '../../components/booking/bookingApi';
import { type AdminBooking, type BookableListing, type StaffAvailability, bookingsApi } from '../bookings';
import { Field, Modal, btn, input, textarea } from '../ui';

const addDays = (ymd: string, n: number) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const dayParts = (ymd: string) => {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(new Date(`${ymd}T12:00:00Z`));
  return { dow: f({ weekday: 'short' }), day: f({ day: 'numeric' }), month: f({ month: 'short' }) };
};

type Pay = 'cod' | 'mpesa';

/**
 * Staff take a booking for a guest (phone, walk-in, WhatsApp). Today's times and
 * same-day check-ins are open whatever the online notice; staff bookings are confirmed.
 */
export default function NewBooking({ listings, onClose, onCreated }: {
  listings: BookableListing[]; onClose: () => void; onCreated: (b: AdminBooking | null) => void;
}) {
  const [listingId, setListingId] = useState(String(listings[0]?.id ?? ''));
  const l = listings.find((x) => String(x.id) === listingId) ?? null;
  const [variant, setVariant] = useState('');
  const [avail, setAvail] = useState<StaffAvailability | null>(null);
  const [availError, setAvailError] = useState('');
  // Services
  const [from, setFrom] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [provider, setProvider] = useState('');
  const [address, setAddress] = useState('');
  // Stays
  const [month, setMonth] = useState<string | null>(null);
  const [checkIn, setCheckIn] = useState<string | null>(null);
  const [checkOut, setCheckOut] = useState<string | null>(null);
  const [guests, setGuests] = useState(1);
  const [quote, setQuote] = useState<StayQuoteResult | null>(null);
  // Guest
  const [g, setG] = useState({ firstName: '', lastName: '', email: '', phone: '', note: '' });
  const [pay, setPay] = useState<Pay>('cod');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Reset the picks when the listing changes.
  useEffect(() => {
    setVariant(l?.variants[0]?.key ?? '');
    setAvail(null); setFrom(null); setDate(null); setSlot(null); setProvider('');
    setMonth(null); setCheckIn(null); setCheckOut(null); setGuests(1); setQuote(null);
  }, [listingId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!l) return;
    let live = true;
    setAvailError('');
    const q = l.type === 'stay' ? { from: month ?? undefined, days: 62, variant: variant || undefined } : { from: from ?? undefined, days: 14 };
    bookingsApi.availability(l.id, q)
      .then((a) => {
        if (!live) return;
        setAvail(a);
        if (a.kind === 'stay') setMonth((m) => m ?? monthOf(a.firstCheckIn));
        else setDate((d) => (d && a.days.some((x) => x.date === d) ? d : a.days.find((x) => x.slots.length)?.date ?? a.days[0]?.date ?? null));
      })
      .catch((e) => live && setAvailError(apiErrorMessage(e, 'Couldn’t load availability.')));
    return () => { live = false; };
  }, [l, month, from, variant]);

  useEffect(() => {
    if (!l || l.type !== 'stay' || !checkIn || !checkOut) { setQuote(null); return; }
    let live = true;
    bookingsApi.quote(l.id, { checkIn, checkOut, guests, variant: variant || undefined })
      .then((q) => live && setQuote(q))
      .catch((e) => live && setQuote({ available: false, problem: apiErrorMessage(e), quote: null, deposit: 0 }));
    return () => { live = false; };
  }, [l, checkIn, checkOut, guests, variant]);

  const svc = avail?.kind === 'appointment' ? avail : null;
  const stayAvail: StayAvailability | null = avail?.kind === 'stay' ? avail : null;
  const daySlots = useMemo(() => (svc && date ? (svc.days.find((d) => d.date === date)?.slots ?? []).filter((s) => !provider || s.providers.includes(provider)) : []), [svc, date, provider]);
  useEffect(() => { if (slot && !daySlots.some((s) => s.start === slot.start)) setSlot(null); }, [daySlots, slot]);

  const price = l?.type === 'stay' ? quote?.quote?.total ?? 0 : (l?.variants.find((v) => v.key === variant)?.price ?? l?.price ?? 0);
  const ready =
    !!l &&
    (l.type === 'stay' ? !!quote?.available : !!slot && (l.service?.location !== 'at_customer' || !!address.trim())) &&
    g.firstName.trim() && g.lastName.trim() && /\S+@\S+\.\S+/.test(g.email) && g.phone.replace(/\D/g, '').length >= 9;

  const submit = async () => {
    if (!l || !ready) return;
    setBusy(true);
    setError('');
    const guest = { firstName: g.firstName, lastName: g.lastName, email: g.email, phone: g.phone, note: g.note || undefined, paymentMethod: pay };
    try {
      const b = l.type === 'stay'
        ? await bookingsApi.bookStay({ ...guest, productId: l.id, variant: variant || undefined, checkIn: checkIn!, checkOut: checkOut!, guests })
        : await bookingsApi.bookService({ ...guest, productId: l.id, variant: variant || undefined, start: slot!.start, provider: provider || undefined, address: address || undefined });
      onCreated(b);
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t create the booking.'));
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof g) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setG((x) => ({ ...x, [k]: e.target.value }));
  const sub = 'text-sm font-semibold text-[#101828]';
  const firstShown = svc?.days[0]?.date;

  return (
    <Modal
      open
      onClose={onClose}
      width="max-w-3xl"
      title="New booking"
      description="For bookings taken by phone, WhatsApp or walk-in. It’s confirmed straight away."
      footer={<>
        <button type="button" className={btn.secondary} onClick={onClose}>Cancel</button>
        <button type="button" className={btn.primary} disabled={!ready || busy} onClick={() => void submit()}>{busy ? 'Booking…' : `Create booking${price ? ` · ${formatMoney(price)}` : ''}`}</button>
      </>}
    >
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          <Field label="Listing" required>
            <select className={input + ' pr-8'} value={listingId} onChange={(e) => setListingId(e.target.value)}>
              <optgroup label="Stays">{listings.filter((x) => x.type === 'stay').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
              <optgroup label="Services">{listings.filter((x) => x.type === 'service').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
            </select>
          </Field>
          {l && l.variants.length > 0 && (
            <Field label={l.options.map((o) => o.name).join(' / ') || 'Option'}>
              <select className={input + ' pr-8'} value={variant} onChange={(e) => setVariant(e.target.value)}>
                {l.variants.map((v) => <option key={v.key} value={v.key}>{v.key} — {formatMoney(v.price)}{l.type === 'stay' ? ' / night' : ''}</option>)}
              </select>
            </Field>
          )}
          {l?.type === 'stay' && l.stay && (
            <Field label="Guests" hint={`Up to ${l.stay.maxGuests}`}>
              <input className={input} type="number" min={1} max={l.stay.maxGuests} value={guests} onChange={(e) => setGuests(Math.min(l.stay!.maxGuests, Math.max(1, parseInt(e.target.value, 10) || 1)))} />
            </Field>
          )}
          {l?.type === 'service' && l.service && l.service.providers.length > 0 && (
            <Field label="With">
              <select className={input + ' pr-8'} value={provider} onChange={(e) => setProvider(e.target.value)}>
                <option value="">Anyone available</option>
                {l.service.providers.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h3 className={sub}>{l?.type === 'stay' ? 'Dates' : 'Time'}</h3>
          {availError ? <p className="text-sm text-[#B42318]">{availError}</p> : l?.type === 'stay' ? (
            <>
              {month ? (
                <StayCalendar avail={stayAvail} month={month} onMonth={setMonth} checkIn={checkIn} checkOut={checkOut} onChange={(a, b) => { setCheckIn(a); setCheckOut(b); }} />
              ) : <p className="text-sm text-[#667085]">Loading dates…</p>}
              {quote?.problem && <p className="text-sm text-[#B42318]">{quote.problem}</p>}
              {quote?.quote && (
                <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-lg bg-[#F9FAFB] px-3 py-2 text-sm text-[#475467]">
                  <span>{quote.quote.nights} night{quote.quote.nights === 1 ? '' : 's'}: <b className="text-[#101828]">{formatMoney(quote.quote.nightsTotal)}</b></span>
                  {quote.quote.extraGuestTotal > 0 && <span>Extra guests: <b className="text-[#101828]">{formatMoney(quote.quote.extraGuestTotal)}</b></span>}
                  {quote.quote.cleaningFee > 0 && <span>Cleaning: <b className="text-[#101828]">{formatMoney(quote.quote.cleaningFee)}</b></span>}
                  <span>Total: <b className="text-[#101828]">{formatMoney(quote.quote.total)}</b></span>
                </div>
              )}
            </>
          ) : !svc ? <p className="text-sm text-[#667085]">Loading times…</p> : (
            <>
              <div className="flex items-center gap-2">
                <button type="button" className={btn.icon + ' border border-[#D0D5DD] shrink-0'} disabled={!firstShown || firstShown <= svc.today} onClick={() => setFrom(addDays(firstShown!, -14) <= svc.today ? null : addDays(firstShown!, -14))} aria-label="Earlier dates">‹</button>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {svc.days.map((d) => {
                    const n = d.slots.filter((s) => !provider || s.providers.includes(provider)).length;
                    const p = dayParts(d.date);
                    const on = d.date === date;
                    return (
                      <button key={d.date} type="button" disabled={!n} onClick={() => setDate(d.date)}
                        className={`shrink-0 flex w-14 flex-col items-center rounded-lg border py-1.5 text-xs ${on ? 'border-brand-700 bg-brand-700 text-white' : n ? 'border-[#D0D5DD] text-[#344054] hover:border-brand-700' : 'border-[#EAECF0] text-[#98A2B3] line-through'}`}>
                        <span>{p.dow}</span><span className="text-base font-semibold leading-tight">{p.day}</span><span>{p.month}</span>
                      </button>
                    );
                  })}
                </div>
                <button type="button" className={btn.icon + ' border border-[#D0D5DD] shrink-0'} disabled={svc.days[svc.days.length - 1].date >= svc.lastBookableDay} onClick={() => setFrom(addDays(firstShown!, 14))} aria-label="Later dates">›</button>
              </div>
              {daySlots.length ? (
                <div className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(76px,1fr))]">
                  {daySlots.map((s) => (
                    <button key={s.start} type="button" onClick={() => setSlot(s)}
                      className={`rounded-lg border py-2 text-sm font-semibold ${slot?.start === s.start ? 'border-brand-700 bg-brand-700 text-white' : 'border-[#D0D5DD] text-[#344054] hover:border-brand-700'}`}>{s.time}</button>
                  ))}
                </div>
              ) : <p className="text-sm text-[#667085]">No free times on this day.</p>}
              {l?.service?.location === 'at_customer' && (
                <Field label="Client’s address" required><input className={input} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={255} placeholder="Estate, street, house number" /></Field>
              )}
            </>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h3 className={sub}>Guest</h3>
          <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
            <Field label="First name" required><input className={input} value={g.firstName} onChange={set('firstName')} maxLength={100} /></Field>
            <Field label="Last name" required><input className={input} value={g.lastName} onChange={set('lastName')} maxLength={100} /></Field>
            <Field label="Phone" required><input className={input} type="tel" value={g.phone} onChange={set('phone')} maxLength={20} placeholder="0712 345 678" /></Field>
            <Field label="Email" required hint="Confirmation is sent here; links to their account if they have one"><input className={input} type="email" value={g.email} onChange={set('email')} maxLength={255} /></Field>
          </div>
          <Field label="Note (optional)"><textarea className={textarea} rows={2} value={g.note} onChange={set('note')} maxLength={500} placeholder="e.g. Late arrival around 9 pm" /></Field>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className={sub}>Payment</h3>
          <div className="grid gap-3 grid-cols-1 tab:grid-cols-2" role="radiogroup" aria-label="Payment">
            {([
              ['cod', `Pay ${l?.type === 'stay' ? 'at check-in' : 'on arrival'}`, 'Cash or M-Pesa — record it on the order when you receive it.'],
              ['mpesa', 'M-Pesa prompt', 'Send the guest a payment prompt from the order page.'],
            ] as const).map(([v, title, hint]) => (
              <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${pay === v ? 'border-brand-600 bg-brand-50/40 ring-2 ring-brand-100' : 'border-[#EAECF0]'}`}>
                <input type="radio" name="pay" className="mt-1" checked={pay === v} onChange={() => setPay(v)} />
                <span><span className="block text-sm font-medium text-[#101828]">{title}</span><span className="block text-xs text-[#667085]">{hint}</span></span>
              </label>
            ))}
          </div>
        </section>

        {error && <p className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
