import { CalendarOff, Check, MapPin, Trash2 } from 'lucide-react';
import type { StaySettings } from '../catalog';
import { Card, ChipInput, Field, Toggle, btn, input, textarea } from '../ui';
import { currencySymbol, formatMoney } from '../../config/store';

/**
 * Booking setup for stays — BnBs, apartments, cottages, guest houses, rooms — booked
 * by the night: the space, check-in times, stay length, fees and rules.
 */

export const AMENITIES = [
  'Wi-Fi', 'Parking', 'Kitchen', 'Hot shower', 'Air conditioning', 'TV', 'Netflix', 'Washing machine',
  'Pool', 'Balcony', 'Garden', 'Workspace', 'Backup power', 'Security guard', 'Gym', 'Breakfast included',
];
const NOTICE_DAYS = [0, 1, 2, 3, 7, 14];
const CANCEL_DAYS = [0, 1, 2, 3, 5, 7, 14, 30];

export const defaultStay = (): StaySettings => ({
  units: 1,
  maxGuests: 2,
  bedrooms: 1,
  beds: 1,
  bathrooms: 1,
  checkInTime: '14:00',
  checkOutTime: '10:00',
  minNights: 1,
  maxNights: 30,
  minNoticeDays: 0,
  maxAdvanceDays: 365,
  weekendPrice: null,
  cleaningFee: 0,
  guestsIncluded: 2,
  extraGuestFee: 0,
  deposit: null,
  cancellationDays: 3,
  requiresApproval: false,
  address: '',
  amenities: ['Wi-Fi', 'Parking', 'Hot shower'],
  houseRules: '',
  instructions: '',
  blockedDates: [],
});

/** "2 guests · 1 bedroom · 1 bed · 1 bath" */
export const staySummary = (s: StaySettings) =>
  [
    `${s.maxGuests} guest${s.maxGuests === 1 ? '' : 's'}`,
    s.bedrooms ? `${s.bedrooms} bedroom${s.bedrooms === 1 ? '' : 's'}` : 'Studio',
    `${s.beds} bed${s.beds === 1 ? '' : 's'}`,
    `${s.bathrooms} bath${s.bathrooms === 1 ? '' : 's'}`,
  ].join(' · ');

/** First problem with the setup, as shown on the form (the server checks the same rules). */
export function stayProblem(s: StaySettings, nightly: number): string | null {
  if (!s.checkInTime || !s.checkOutTime) return 'Set the check-in and check-out times.';
  if (s.maxNights < s.minNights) return 'The longest stay can’t be shorter than the shortest stay.';
  if (s.maxAdvanceDays < s.minNoticeDays) return 'The booking window ends before the minimum notice — guests could never book.';
  if (s.deposit !== null && nightly > 0 && s.deposit > nightly * s.minNights) return 'The deposit can’t be more than the price of the shortest stay.';
  for (const b of s.blockedDates) {
    if (!b.from || !b.to) return 'Blocked dates: pick a start and end date.';
    if (b.to < b.from) return 'Blocked dates: the end date is before the start date.';
  }
  return null;
}

const int = (v: string, min: number, max: number) => Math.min(max, Math.max(min, parseInt(v, 10) || min));
const moneyOrNull = (v: string) => { const x = v.replace(/[^\d.]/g, ''); return x === '' ? null : Number(x); };

export function StayBookingCard({ value: s, onChange, readOnly, error, price }: {
  value: StaySettings; onChange: (s: StaySettings) => void; readOnly: boolean; error?: string; price: number;
}) {
  const set = (patch: Partial<StaySettings>) => onChange({ ...s, ...patch });
  const problem = stayProblem(s, price);
  const today = new Date().toISOString().slice(0, 10);
  const sub = 'text-sm font-semibold text-[#101828]';
  const select = input + ' pr-8';
  const cur = currencySymbol();
  const custom = s.amenities.filter((a) => !AMENITIES.includes(a));

  return (
    <div id="f-stay">
      <Card title="Stay details & availability" description="The space, check-in times, how long guests can stay, extra fees and your booking rules. The price above is per night.">
        <div className="flex flex-col gap-8">
          {/* The place */}
          <section className="flex flex-col gap-4">
            <h3 className={sub}>The place</h3>
            <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
              <Field label="Guests (max)" required>
                <input className={input} type="number" min={1} max={50} value={s.maxGuests} onChange={(e) => { const g = int(e.target.value, 1, 50); set({ maxGuests: g, guestsIncluded: Math.min(s.guestsIncluded, g) }); }} />
              </Field>
              <Field label="Bedrooms" hint="0 = studio"><input className={input} type="number" min={0} max={50} value={s.bedrooms} onChange={(e) => set({ bedrooms: int(e.target.value, 0, 50) })} /></Field>
              <Field label="Beds"><input className={input} type="number" min={0} max={100} value={s.beds} onChange={(e) => set({ beds: int(e.target.value, 0, 100) })} /></Field>
              <Field label="Bathrooms"><input className={input} type="number" min={0} max={50} step={0.5} value={s.bathrooms} onChange={(e) => set({ bathrooms: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })} /></Field>
              <Field label="Identical units" hint={s.units > 1 ? `${s.units} can be booked at once` : 'The whole place, one booking at a time'}>
                <input className={input} type="number" min={1} max={500} value={s.units} onChange={(e) => set({ units: int(e.target.value, 1, 500) })} />
              </Field>
            </div>
            <Field label="Address" hint="Shown on the listing and sent to guests after booking">
              <div className="relative">
                <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#98A2B3]" />
                <input className={input + ' pl-9'} value={s.address} onChange={(e) => set({ address: e.target.value })} maxLength={300} placeholder="e.g. Kilimani, off Argwings Kodhek Rd, Nairobi" />
              </div>
            </Field>
          </section>

          {/* Check-in & length */}
          <section className="flex flex-col gap-4">
            <h3 className={sub}>Check-in & length of stay</h3>
            <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
              <Field label="Check-in from" required><input type="time" className={input} value={s.checkInTime} step={900} onChange={(e) => set({ checkInTime: e.target.value })} /></Field>
              <Field label="Check-out by" required><input type="time" className={input} value={s.checkOutTime} step={900} onChange={(e) => set({ checkOutTime: e.target.value })} /></Field>
              <Field label="Minimum nights"><input className={input} type="number" min={1} max={365} value={s.minNights} onChange={(e) => set({ minNights: int(e.target.value, 1, 365) })} /></Field>
              <Field label="Maximum nights"><input className={input} type="number" min={1} max={365} value={s.maxNights} onChange={(e) => set({ maxNights: int(e.target.value, 1, 365) })} /></Field>
            </div>
          </section>

          {/* Fees */}
          <section className="flex flex-col gap-4">
            <div>
              <h3 className={sub}>Fees</h3>
              <p className="text-xs text-[#667085]">Nightly price {price ? formatMoney(price) : '—'} (set in Pricing). Leave a field empty if it doesn’t apply.</p>
            </div>
            <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
              <Field label={`Weekend night (${cur})`} hint="Friday & Saturday nights. Empty = same price">
                <input className={input} inputMode="decimal" value={s.weekendPrice ?? ''} onChange={(e) => set({ weekendPrice: moneyOrNull(e.target.value) })} placeholder={price ? String(price) : '0'} />
              </Field>
              <Field label={`Cleaning fee (${cur})`} hint="Once per booking">
                <input className={input} inputMode="decimal" value={s.cleaningFee || ''} onChange={(e) => set({ cleaningFee: moneyOrNull(e.target.value) ?? 0 })} placeholder="0" />
              </Field>
              <Field label="Guests in the price" hint="Before extra-guest fees">
                <input className={input} type="number" min={1} max={s.maxGuests} value={s.guestsIncluded} onChange={(e) => set({ guestsIncluded: int(e.target.value, 1, s.maxGuests) })} />
              </Field>
              {s.guestsIncluded < s.maxGuests && (
                <Field label={`Extra guest / night (${cur})`}>
                  <input className={input} inputMode="decimal" value={s.extraGuestFee || ''} onChange={(e) => set({ extraGuestFee: moneyOrNull(e.target.value) ?? 0 })} placeholder="0" />
                </Field>
              )}
              <Field label={`Deposit (${cur})`} hint="Paid online to hold the dates. Empty = pay in full">
                <input className={input} inputMode="decimal" value={s.deposit ?? ''} onChange={(e) => set({ deposit: moneyOrNull(e.target.value) })} placeholder="0" />
              </Field>
            </div>
          </section>

          {/* Rules */}
          <section className="flex flex-col gap-4">
            <h3 className={sub}>Booking rules</h3>
            <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
              <Field label="Minimum notice" hint="How soon guests can arrive">
                <select className={select} value={s.minNoticeDays} onChange={(e) => set({ minNoticeDays: Number(e.target.value) })}>
                  {[...new Set([...NOTICE_DAYS, s.minNoticeDays])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{d === 0 ? 'Same day' : d === 1 ? '1 day ahead' : `${d} days ahead`}</option>)}
                </select>
              </Field>
              <Field label="Book up to (days ahead)"><input className={input} type="number" min={1} max={730} value={s.maxAdvanceDays} onChange={(e) => set({ maxAdvanceDays: int(e.target.value, 1, 730) })} /></Field>
              <Field label="Free cancellation" hint="Before check-in">
                <select className={select} value={s.cancellationDays} onChange={(e) => set({ cancellationDays: Number(e.target.value) })}>
                  {[...new Set([...CANCEL_DAYS, s.cancellationDays])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{d === 0 ? 'Any time' : `Up to ${d} day${d === 1 ? '' : 's'}`}</option>)}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-3 text-sm text-[#344054]">
              <Toggle checked={s.requiresApproval} onChange={(v) => set({ requiresApproval: v })} label="Confirm each booking manually" disabled={readOnly} />
              Confirm each booking manually <span className="text-xs text-[#667085]">(otherwise bookings are confirmed instantly)</span>
            </label>
          </section>

          {/* Amenities */}
          <section className="flex flex-col gap-3">
            <h3 className={sub}>Amenities</h3>
            <div className="flex flex-wrap gap-2">
              {AMENITIES.map((a) => {
                const on = s.amenities.includes(a);
                return (
                  <button key={a} type="button" aria-pressed={on} disabled={readOnly}
                    onClick={() => set({ amenities: on ? s.amenities.filter((x) => x !== a) : [...s.amenities, a] })}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${on ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-[#D0D5DD] text-[#344054] hover:border-brand-300'}`}>
                    {on && <Check size={14} />} {a}
                  </button>
                );
              })}
            </div>
            <Field label="Other amenities" hint="Type and press Enter">
              <ChipInput values={custom} onChange={(v) => set({ amenities: [...s.amenities.filter((a) => AMENITIES.includes(a)), ...v] })} placeholder="e.g. Ocean view, Fireplace" />
            </Field>
          </section>

          {/* Blocked dates */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className={sub}>Blocked dates</h3>
                <p className="text-xs text-[#667085]">Nights nobody can book: maintenance, private use, or bookings taken elsewhere.</p>
              </div>
              {!readOnly && s.blockedDates.length < 200 && (
                <button type="button" className={btn.secondary + ' h-9'} onClick={() => set({ blockedDates: [...s.blockedDates, { from: today, to: today, reason: '' }] })}>
                  <CalendarOff size={16} /> Block dates
                </button>
              )}
            </div>
            {s.blockedDates.length === 0 ? (
              <p className="text-sm text-[#667085]">No blocked dates.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {s.blockedDates.map((b, i) => {
                  const upd = (patch: Partial<typeof b>) => set({ blockedDates: s.blockedDates.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                  return (
                    <div key={i} className="grid grid-cols-1 tab:grid-cols-[150px_150px_minmax(0,1fr)_auto] gap-2 items-center rounded-lg border border-[#EAECF0] p-2">
                      <input type="date" className={input + ' h-9'} value={b.from} onChange={(e) => upd({ from: e.target.value, to: b.to < e.target.value ? e.target.value : b.to })} aria-label="Blocked from (night of)" />
                      <input type="date" className={input + ' h-9'} value={b.to} min={b.from} onChange={(e) => upd({ to: e.target.value })} aria-label="Blocked until (night of)" />
                      <input className={input + ' h-9'} value={b.reason} onChange={(e) => upd({ reason: e.target.value })} maxLength={100} placeholder="Reason (optional), e.g. Booked on Airbnb" aria-label="Reason" />
                      {!readOnly && <button type="button" className={btn.icon} onClick={() => set({ blockedDates: s.blockedDates.filter((_, j) => j !== i) })} aria-label="Remove blocked dates"><Trash2 size={16} /></button>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Guest info */}
          <section className="flex flex-col gap-4">
            <h3 className={sub}>Guest info</h3>
            <Field label="House rules" hint={`Shown on the listing · ${s.houseRules.length}/2000`}>
              <textarea rows={3} className={textarea + ' resize-y'} value={s.houseRules} onChange={(e) => set({ houseRules: e.target.value })} maxLength={2000} placeholder="e.g. No smoking indoors. No parties. Quiet hours after 10 pm." />
            </Field>
            <Field label="Check-in instructions" hint={`Sent after booking · ${s.instructions.length}/1000`}>
              <textarea rows={3} className={textarea + ' resize-y'} value={s.instructions} onChange={(e) => set({ instructions: e.target.value })} maxLength={1000} placeholder="e.g. Collect keys from the caretaker at Gate B. Wi-Fi password is on the fridge." />
            </Field>
          </section>

          {problem ? <p className="text-sm text-[#D92D20]">{problem}</p> : <p className="text-xs text-[#667085]">{staySummary(s)} · check-in {s.checkInTime}, check-out {s.checkOutTime} · {s.minNights}–{s.maxNights} nights{s.units > 1 ? ` · ${s.units} units` : ''}.</p>}
          {error && error !== problem && <p className="text-sm text-[#D92D20]">{error}</p>}
        </div>
      </Card>
    </div>
  );
}
