import { CalendarOff, Copy, Home, MapPin, Plus, Store, Trash2, Video } from 'lucide-react';
import type { ServiceLocation, ServiceSettings, TimeRange } from '../catalog';
import { Card, ChipInput, Field, Toggle, btn, input, textarea } from '../ui';
import { currencySymbol } from '../../config/store';

/**
 * Booking setup for appointment-based services (doctors, barbers, salons,
 * physios, tutors, trainers, mechanics…): how long, when, where, and the rules.
 */

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const DURATIONS = [15, 20, 30, 45, 60, 75, 90, 120, 180, 240];
const INTERVALS = [5, 10, 15, 20, 30, 45, 60, 90, 120];
const BUFFERS = [0, 5, 10, 15, 20, 30, 45, 60];
const NOTICE = [0, 1, 2, 4, 12, 24, 48, 72, 168];
const CANCEL = [0, 1, 2, 4, 12, 24, 48, 72];

const LOCATIONS: { value: ServiceLocation; label: string; hint: string; detail: string; placeholder: string; icon: typeof Store }[] = [
  { value: 'in_store', label: 'At our premises', hint: 'Clinic, salon, garage, studio', detail: 'Address', placeholder: 'e.g. 2nd floor, Kimathi House, Nairobi CBD', icon: Store },
  { value: 'at_customer', label: 'At the client’s place', hint: 'Home visits, mobile mechanic', detail: 'Area served', placeholder: 'e.g. Within 15 km of Westlands', icon: Home },
  { value: 'online', label: 'Online', hint: 'Video call or phone', detail: 'How it works', placeholder: 'e.g. A Google Meet link is emailed after booking', icon: Video },
];

const nineToFive = (): { ranges: TimeRange[] } => ({ ranges: [{ start: '09:00', end: '17:00' }] });

export const defaultService = (): ServiceSettings => ({
  durationMin: 60,
  bufferMin: 0,
  slotIntervalMin: 30,
  capacity: 1,
  location: 'in_store',
  locationDetails: '',
  weeklyHours: [nineToFive(), nineToFive(), nineToFive(), nineToFive(), nineToFive(), { ranges: [{ start: '09:00', end: '13:00' }] }, { ranges: [] }],
  blockedDates: [],
  minNoticeHours: 2,
  maxAdvanceDays: 60,
  cancellationHours: 24,
  deposit: null,
  requiresApproval: false,
  providers: [],
  instructions: '',
});

const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/** "45 min", "1 h", "1 h 30 min" */
export const duration = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const hoursLabel = (h: number) => (h === 0 ? 'No minimum' : h < 24 ? `${h} hour${h === 1 ? '' : 's'}` : `${h / 24} day${h === 24 ? '' : 's'}`);

/** First problem with the hours, as shown on the form (the server checks the same rules). */
export function serviceProblem(s: ServiceSettings): string | null {
  for (const [i, d] of s.weeklyHours.entries()) {
    const sorted = [...d.ranges].sort((a, b) => mins(a.start) - mins(b.start));
    for (const [j, r] of sorted.entries()) {
      if (!r.start || !r.end) return `${WEEKDAYS[i]}: enter both times.`;
      if (mins(r.end) <= mins(r.start)) return `${WEEKDAYS[i]}: closing time must be after opening time.`;
      if (j > 0 && mins(r.start) < mins(sorted[j - 1].end)) return `${WEEKDAYS[i]}: two periods overlap.`;
    }
  }
  const longest = Math.max(0, ...s.weeklyHours.flatMap((d) => d.ranges.map((r) => mins(r.end) - mins(r.start))));
  if (!longest) return 'Open at least one day of the week.';
  if (s.durationMin > longest) return `A ${duration(s.durationMin)} appointment doesn’t fit in any opening period.`;
  for (const b of s.blockedDates) {
    if (!b.from || !b.to) return 'Blocked dates: pick a start and end date.';
    if (b.to < b.from) return 'Blocked dates: the end date is before the start date.';
  }
  return null;
}

/** Back-to-back appointments one provider could take in a week (a quick sense check while editing). */
const slotsPerWeek = (s: ServiceSettings) => {
  const step = Math.ceil((s.durationMin + s.bufferMin) / s.slotIntervalMin) * s.slotIntervalMin;
  return s.weeklyHours.reduce((n, d) => n + d.ranges.reduce((k, r) => {
    const len = mins(r.end) - mins(r.start);
    return k + (len >= s.durationMin ? Math.floor((len - s.durationMin) / step) + 1 : 0);
  }, 0), 0);
};

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** A new period after the day's last one, e.g. after lunch. */
const nextPeriod = (last: TimeRange): TimeRange => {
  const start = Math.min(mins(last.end) + 60, 22 * 60);
  return { start: hhmm(start), end: hhmm(Math.min(start + 4 * 60, 23 * 60 + 59)) };
};

/** "Mon–Fri 09:00–17:00 · Sat 09:00–13:00" */
export function hoursSummary(s: ServiceSettings) {
  const label = (d: { ranges: TimeRange[] }) => d.ranges.map((r) => `${r.start}–${r.end}`).join(', ');
  const groups: { from: number; to: number; text: string }[] = [];
  s.weeklyHours.forEach((d, i) => {
    const text = label(d);
    const last = groups[groups.length - 1];
    if (last && last.text === text && last.to === i - 1) last.to = i;
    else groups.push({ from: i, to: i, text });
  });
  return groups.filter((g) => g.text).map((g) => `${SHORT[g.from]}${g.to > g.from ? `–${SHORT[g.to]}` : ''} ${g.text}`).join(' · ') || 'Closed every day';
}

const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, parseInt(v, 10) || min));

export function ServiceBookingCard({ value: s, onChange, readOnly, error, price }: {
  value: ServiceSettings; onChange: (s: ServiceSettings) => void; readOnly: boolean; error?: string; price: number;
}) {
  const set = (patch: Partial<ServiceSettings>) => onChange({ ...s, ...patch });
  const setDay = (i: number, ranges: TimeRange[]) => set({ weeklyHours: s.weeklyHours.map((d, j) => (j === i ? { ranges } : d)) });
  const loc = LOCATIONS.find((l) => l.value === s.location)!;
  const problem = serviceProblem(s);
  const today = new Date().toISOString().slice(0, 10);

  const sub = 'text-sm font-semibold text-[#101828]';
  const select = input + ' pr-8';

  return (
    <div id="f-service">
      <Card
        title="Booking & availability"
        description="How long an appointment takes, when clients can book, and your booking rules."
      >
        <div className="flex flex-col gap-8">
          {/* Appointment */}
          <section className="flex flex-col gap-4">
            <h3 className={sub}>Appointment</h3>
            <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
              <Field label="Duration" required>
                <select className={select} value={s.durationMin} onChange={(e) => set({ durationMin: Number(e.target.value) })}>
                  {[...new Set([...DURATIONS, s.durationMin])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{duration(d)}</option>)}
                </select>
              </Field>
              <Field label="Break after each" hint="Clean-up, notes or travel">
                <select className={select} value={s.bufferMin} onChange={(e) => set({ bufferMin: Number(e.target.value) })}>
                  {[...new Set([...BUFFERS, s.bufferMin])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{d === 0 ? 'None' : duration(d)}</option>)}
                </select>
              </Field>
              <Field label="Offer start times every" hint="e.g. 09:00, 09:30, 10:00…">
                <select className={select} value={s.slotIntervalMin} onChange={(e) => set({ slotIntervalMin: Number(e.target.value) })}>
                  {INTERVALS.map((d) => <option key={d} value={d}>{duration(d)}</option>)}
                </select>
              </Field>
              <Field label="Clients per slot" hint={s.capacity > 1 ? 'Group session or class' : 'One-on-one'}>
                <input className={input} type="number" min={1} max={500} value={s.capacity} onChange={(e) => set({ capacity: num(e.target.value, 1, 500) })} />
              </Field>
            </div>
          </section>

          {/* Location */}
          <section className="flex flex-col gap-4">
            <h3 className={sub}>Where it happens</h3>
            <div className="grid gap-3 grid-cols-1 tab:grid-cols-3" role="radiogroup" aria-label="Where it happens">
              {LOCATIONS.map((l) => {
                const on = s.location === l.value;
                return (
                  <button
                    key={l.value} type="button" role="radio" aria-checked={on} onClick={() => set({ location: l.value })}
                    className={`flex items-start gap-3 rounded-lg border p-3 text-left transition ${on ? 'border-brand-600 ring-2 ring-brand-100 bg-brand-50/40' : 'border-[#EAECF0] hover:border-[#D0D5DD]'}`}
                  >
                    <l.icon size={18} className={on ? 'text-brand-700 mt-0.5' : 'text-[#667085] mt-0.5'} />
                    <span>
                      <span className="block text-sm font-medium text-[#101828]">{l.label}</span>
                      <span className="block text-xs text-[#667085]">{l.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <Field label={loc.detail}>
              <div className="relative">
                <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#98A2B3]" />
                <input className={input + ' pl-9'} value={s.locationDetails} onChange={(e) => set({ locationDetails: e.target.value })} maxLength={300} placeholder={loc.placeholder} />
              </div>
            </Field>
          </section>

          {/* Weekly hours */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className={sub}>Weekly hours</h3>
                <p className="text-xs text-[#667085]">When clients can book. Add a second period for a lunch break.</p>
              </div>
              {!readOnly && (
                <button type="button" className={btn.ghost} onClick={() => set({ weeklyHours: s.weeklyHours.map((d, i) => (i < 5 ? { ranges: s.weeklyHours[0].ranges.map((r) => ({ ...r })) } : d)) })}>
                  <Copy size={14} /> Copy Monday to weekdays
                </button>
              )}
            </div>
            <div className="divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0]">
              {s.weeklyHours.map((d, i) => {
                const open = d.ranges.length > 0;
                return (
                  <div key={i} className="grid grid-cols-[110px_minmax(0,1fr)] items-start gap-3 px-3 py-2.5">
                    <div className="flex items-center gap-2 h-9">
                      <Toggle checked={open} onChange={(v) => setDay(i, v ? [{ start: '09:00', end: '17:00' }] : [])} label={`Open on ${WEEKDAYS[i]}`} disabled={readOnly} />
                      <span className={`text-sm ${open ? 'font-medium text-[#101828]' : 'text-[#98A2B3]'}`}>{SHORT[i]}</span>
                    </div>
                    {open ? (
                      <div className="flex flex-col gap-2">
                        {d.ranges.map((r, j) => (
                          <div key={j} className="flex flex-wrap items-center gap-2">
                            <input type="time" className={input + ' h-9 w-[120px]'} value={r.start} step={300} onChange={(e) => setDay(i, d.ranges.map((x, k) => (k === j ? { ...x, start: e.target.value } : x)))} aria-label={`${WEEKDAYS[i]} opens`} />
                            <span className="text-sm text-[#667085]">to</span>
                            <input type="time" className={input + ' h-9 w-[120px]'} value={r.end} step={300} onChange={(e) => setDay(i, d.ranges.map((x, k) => (k === j ? { ...x, end: e.target.value } : x)))} aria-label={`${WEEKDAYS[i]} closes`} />
                            {!readOnly && j > 0 && <button type="button" className={btn.icon} onClick={() => setDay(i, d.ranges.filter((_, k) => k !== j))} aria-label="Remove period"><Trash2 size={16} /></button>}
                            {!readOnly && j === d.ranges.length - 1 && d.ranges.length < 6 && (
                              <button type="button" className={btn.icon} title="Add another period" aria-label={`Add another period on ${WEEKDAYS[i]}`}
                                onClick={() => setDay(i, [...d.ranges, nextPeriod(d.ranges[d.ranges.length - 1])])}>
                                <Plus size={16} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="h-9 flex items-center text-sm text-[#98A2B3]">Closed</p>
                    )}
                  </div>
                );
              })}
            </div>
            {problem ? (
              <p className="text-sm text-[#D92D20]">{problem}</p>
            ) : (
              <p className="text-xs text-[#667085]">{hoursSummary(s)} · up to {slotsPerWeek(s)} appointments a week per provider{s.capacity > 1 ? `, ${s.capacity} clients each` : ''}.</p>
            )}
          </section>

          {/* Blocked dates */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className={sub}>Blocked dates</h3>
                <p className="text-xs text-[#667085]">Holidays, leave or closures. Nobody can book on these days.</p>
              </div>
              {!readOnly && s.blockedDates.length < 100 && (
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
                      <input type="date" className={input + ' h-9'} value={b.from} onChange={(e) => upd({ from: e.target.value, to: b.to < e.target.value ? e.target.value : b.to })} aria-label="Blocked from" />
                      <input type="date" className={input + ' h-9'} value={b.to} min={b.from} onChange={(e) => upd({ to: e.target.value })} aria-label="Blocked until" />
                      <input className={input + ' h-9'} value={b.reason} onChange={(e) => upd({ reason: e.target.value })} maxLength={100} placeholder="Reason (optional), e.g. Christmas" aria-label="Reason" />
                      {!readOnly && <button type="button" className={btn.icon} onClick={() => set({ blockedDates: s.blockedDates.filter((_, j) => j !== i) })} aria-label="Remove blocked dates"><Trash2 size={16} /></button>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Rules */}
          <section className="flex flex-col gap-4">
            <h3 className={sub}>Booking rules</h3>
            <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
              <Field label="Minimum notice" hint="Latest a client can book before the start">
                <select className={select} value={s.minNoticeHours} onChange={(e) => set({ minNoticeHours: Number(e.target.value) })}>
                  {[...new Set([...NOTICE, s.minNoticeHours])].sort((a, b) => a - b).map((h) => <option key={h} value={h}>{hoursLabel(h)}</option>)}
                </select>
              </Field>
              <Field label="Book up to (days ahead)">
                <input className={input} type="number" min={1} max={730} value={s.maxAdvanceDays} onChange={(e) => set({ maxAdvanceDays: num(e.target.value, 1, 730) })} />
              </Field>
              <Field label="Free cancellation" hint="Before the appointment">
                <select className={select} value={s.cancellationHours} onChange={(e) => set({ cancellationHours: Number(e.target.value) })}>
                  {[...new Set([...CANCEL, s.cancellationHours])].sort((a, b) => a - b).map((h) => <option key={h} value={h}>{h === 0 ? 'Any time' : `Up to ${hoursLabel(h)}`}</option>)}
                </select>
              </Field>
              <Field label={`Deposit (${currencySymbol()})`} hint="Paid upfront to hold the slot. Empty = none" error={s.deposit !== null && price > 0 && s.deposit > price ? 'Can’t be more than the price.' : undefined}>
                <input className={input} inputMode="decimal" value={s.deposit ?? ''} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); set({ deposit: v === '' ? null : Number(v) }); }} placeholder="0" />
              </Field>
            </div>
            <label className="flex items-center gap-3 text-sm text-[#344054]">
              <Toggle checked={s.requiresApproval} onChange={(v) => set({ requiresApproval: v })} label="Confirm each booking manually" disabled={readOnly} />
              Confirm each booking manually <span className="text-xs text-[#667085]">(otherwise bookings are confirmed instantly)</span>
            </label>
          </section>

          {/* Providers & instructions */}
          <section className="flex flex-col gap-4">
            <h3 className={sub}>Staff & client info</h3>
            <Field label="Who provides it" hint="Doctors, stylists, trainers… Clients can choose one. Leave empty if anyone can.">
              <ChipInput values={s.providers} onChange={(providers) => set({ providers })} placeholder="e.g. Dr. Wanjiru, Kevin (barber)" />
            </Field>
            <Field label="Booking instructions" hint={`Shown after booking · ${s.instructions.length}/1000`}>
              <textarea rows={3} className={textarea + ' resize-y'} value={s.instructions} onChange={(e) => set({ instructions: e.target.value })} maxLength={1000} placeholder="e.g. Please arrive 10 minutes early and bring any previous medical reports." />
            </Field>
          </section>

          {error && <p className="text-sm text-[#D92D20]">{error}</p>}
        </div>
      </Card>
    </div>
  );
}
