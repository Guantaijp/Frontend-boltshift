import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { type StayAvailability, addDays, nightsBetween } from './bookingApi';

/**
 * Check-in / check-out picker for stays: two months side by side (stacked on phones).
 * Tap a check-in date, then a check-out date. Booked nights are shown in red, nights the host has
 * closed in grey, nights with only a few rooms left in amber; a legend explains them.
 * Used on the storefront booking page and in Admin → Bookings → New booking.
 */

const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/** "2026-11-01" → first of the next month. */
export const nextMonth = (ym1: string, n = 1) => {
  const [y, m] = ym1.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
};
export const monthOf = (ymd: string) => `${ymd.slice(0, 7)}-01`;

const compact = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)));

export interface StayCalendarProps {
  avail: StayAvailability | null;
  /** First of the left-hand month, "YYYY-MM-01". */
  month: string;
  onMonth: (month: string) => void;
  checkIn: string | null;
  checkOut: string | null;
  onChange: (checkIn: string | null, checkOut: string | null) => void;
  /** Show the nightly price under each date. */
  showPrices?: boolean;
}

export default function StayCalendar({ avail, month, onMonth, checkIn, checkOut, onChange, showPrices = true }: StayCalendarProps) {
  const nights = useMemo(() => new Map((avail?.nights ?? []).map((n) => [n.date, n])), [avail]);
  const free = (d: string) => (nights.get(d)?.left ?? 0) > 0;
  const canIn = (d: string) => !!avail && d >= avail.firstCheckIn && d <= avail.lastCheckIn && free(d);
  /** Check-out on `d` after `ci`: every night between free and the length allowed. */
  const canOut = (ci: string, d: string) => {
    if (!avail || d <= ci) return false;
    const n = nightsBetween(ci, d);
    if (n < avail.minNights || n > avail.maxNights) return false;
    for (let i = 0; i < n; i++) if (!free(addDays(ci, i))) return false;
    return true;
  };
  const choosingOut = !!checkIn && !checkOut;

  const pick = (d: string) => {
    if (choosingOut && canOut(checkIn!, d)) onChange(checkIn, d);
    else if (canIn(d)) onChange(d, null);
  };

  const units = avail?.units ?? 1;
  /** First date a guest could check in, for the hint when nothing is chosen yet. */
  const nextFree = avail?.nights.find((n) => canIn(n.date))?.date ?? null;
  const fmtDay = (ymd: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${ymd}T12:00:00Z`));

  const todayMonth = avail ? monthOf(avail.today) : month;
  const lastMonth = avail ? monthOf(addDays(avail.lastCheckIn, avail.maxNights)) : month;

  const renderMonth = (m1: string) => {
    const [y, mo] = m1.split('-').map(Number);
    const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7;
    const title = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${m1}T12:00:00Z`));
    return (
      <div className="min-w-0">
        <p className="mb-2 text-center text-sm font-semibold text-[#101828]">{title}</p>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {WEEK.map((w) => <span key={w} className="pb-1 text-xs font-medium text-[#667085]">{w}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = `${m1.slice(0, 8)}${String(i + 1).padStart(2, '0')}`;
            const n = nights.get(d);
            const past = !!avail && d < avail.today;
            const enabled = choosingOut ? canOut(checkIn!, d) || canIn(d) : canIn(d);
            const isIn = d === checkIn;
            const isOut = d === checkOut;
            const inRange = !!checkIn && !!checkOut && d > checkIn && d < checkOut;
            const taken = !past && !!n && n.left === 0;
            const closedByHost = taken && !!n?.blocked;
            const booked = taken && !n?.blocked;
            /** A booked night can still be a check-out day (you leave that morning). */
            const outOnly = taken && enabled;
            const fewLeft = !past && !!n && !taken && units > 1 && n.left <= 2;
            const state = past ? '' : closedByHost ? ', closed by the host' : booked ? (outOnly ? ', booked, check-out only' : ', booked') : fewLeft ? `, only ${n!.left} left` : '';
            const label = `${d}${state}${isIn ? ', check-in' : ''}${isOut ? ', check-out' : ''}`;
            const look = isIn || isOut
              ? 'rounded-lg bg-brand-700 font-semibold text-white'
              : inRange
                ? 'bg-brand-50 text-brand-900'
                : outOnly
                  ? 'rounded-lg text-[#101828] hover:bg-[#F2F4F7] ring-1 ring-inset ring-[#FECDCA]'
                  : booked
                    ? 'rounded-lg bg-[#FEF3F2] text-[#F04438]'
                    : closedByHost
                      ? 'rounded-lg bg-[#F2F4F7] text-[#98A2B3]'
                      : enabled
                        ? 'rounded-lg text-[#101828] hover:bg-[#F2F4F7]'
                        : 'text-[#D0D5DD]';
            const sub = isIn || isOut || inRange
              ? (showPrices && n && !taken ? compact(n.price) : '')
              : outOnly ? 'Out only'
                : booked ? 'Booked'
                  : closedByHost ? 'Closed'
                    : fewLeft ? `${n!.left} left`
                      : showPrices && n && !past ? compact(n.price) : '';
            return (
              <button
                key={d}
                type="button"
                disabled={!enabled}
                onClick={() => pick(d)}
                aria-label={label}
                title={state ? state.slice(2).replace(/^./, (c) => c.toUpperCase()) : undefined}
                aria-pressed={isIn || isOut}
                className={`relative mx-auto flex h-11 w-full max-w-[52px] flex-col items-center justify-center text-sm transition disabled:cursor-not-allowed ${look}`}
              >
                <span className={`leading-none ${taken && !isOut && !outOnly ? 'line-through' : ''}`}>{i + 1}</span>
                {sub && (
                  <span className={`mt-0.5 text-[10px] leading-none ${
                    isIn || isOut ? 'text-brand-100'
                      : booked && !outOnly ? 'font-medium text-[#D92D20]'
                        : closedByHost ? 'text-[#98A2B3]'
                          : fewLeft ? 'font-semibold text-[#B54708]'
                            : outOnly ? 'text-[#667085]'
                              : 'text-[#667085]'}`}>{sub}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onMonth(nextMonth(month, -1))} disabled={month <= todayMonth} aria-label="Previous month"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0D5DD] disabled:opacity-30"><ChevronLeft size={18} /></button>
        <p className="text-sm text-[#475467]" aria-live="polite">
          {!checkIn ? 'Choose your check-in date' : !checkOut ? 'Now choose your check-out date' : `${nightsBetween(checkIn, checkOut)} night${nightsBetween(checkIn, checkOut) === 1 ? '' : 's'} selected`}
        </p>
        <button type="button" onClick={() => onMonth(nextMonth(month))} disabled={nextMonth(month) > lastMonth} aria-label="Next month"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0D5DD] disabled:opacity-30"><ChevronRight size={18} /></button>
      </div>
      <div className={`grid grid-cols-1 gap-6 tab:grid-cols-2 ${avail ? '' : 'animate-pulse opacity-60'}`}>
        {renderMonth(month)}
        {renderMonth(nextMonth(month))}
      </div>
      {avail && !checkIn && (
        <p className="text-sm text-[#475467]" role="status">
          {nextFree ? <>Next available check-in: <button type="button" className="font-semibold text-brand-700 hover:underline" onClick={() => { onMonth(monthOf(nextFree)); pick(nextFree); }}>{fmtDay(nextFree)}</button></> : 'No free dates in the next two months. Try later dates with the arrow.'}
        </p>
      )}
      {(checkIn || checkOut) && (
        <button type="button" className="self-start text-sm font-semibold text-brand-700 hover:underline" onClick={() => onChange(null, null)}>Clear dates</button>
      )}
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EAECF0] pt-3 text-xs text-[#475467]" aria-label="Calendar key">
        <li className="flex items-center gap-1.5"><span className="h-4 w-4 rounded border border-[#D0D5DD] bg-white" aria-hidden /> Available</li>
        <li className="flex items-center gap-1.5"><span className="h-4 w-4 rounded bg-brand-700" aria-hidden /> Your dates</li>
        <li className="flex items-center gap-1.5"><span className="flex h-4 w-4 items-center justify-center rounded bg-[#FEF3F2] text-[9px] font-semibold text-[#F04438] line-through" aria-hidden>9</span> Booked</li>
        <li className="flex items-center gap-1.5"><span className="h-4 w-4 rounded bg-[#F2F4F7]" aria-hidden /> Closed by host</li>
        {units > 1 && <li className="flex items-center gap-1.5"><span className="text-[10px] font-semibold text-[#B54708]">2 left</span> Almost full</li>}
      </ul>
    </div>
  );
}
