import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BedDouble, CalendarCheck, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, DoorOpen, ExternalLink, List, LogOut, Mail, MessageCircle, Phone, Plus, Users } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { formatMoney } from '../../config/store';
import { useAdmin } from '../auth';
import {
  type AdminBooking, type BookingList, type BookingSummary, type BookingTab, type BookableListing,
  BOOKINGS_CHANGED, STATUS_LABEL, STATUS_TONE, bookingsApi,
} from '../bookings';
import { Badge, Card, Drawer, EmptyRows, Field, Modal, PageHeader, Pagination, SearchInput, Select, Table, Tabs, btn, td, textarea, th, useToasts } from '../ui';
import { LoadState } from './Products';
import NewBooking from './NewBooking';

const PER_PAGE = 25;
const nightsText = (n: number) => `${n} night${n === 1 ? '' : 's'}`;
const ymdIn = (iso: string, tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const timeIn = (iso: string, tz: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const dayText = (ymd: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(new Date(`${ymd}T12:00:00Z`));
const addDays = (ymd: string, n: number) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const monthStart = (ymd: string) => `${ymd.slice(0, 7)}-01`;
const shiftMonth = (m1: string, n: number) => { const [y, m] = m1.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); };

/** "Fri 20 Nov → Mon 23 Nov · 3 nights" or "Fri 20 Nov, 10:00–11:00". */
export function whenLabel(b: AdminBooking) {
  if (b.kind === 'stay') return `${dayText(b.checkIn)} → ${dayText(b.checkOut)} · ${nightsText(b.nights)}`;
  return `${dayText(ymdIn(b.startsAt, b.timeZone))}, ${timeIn(b.startsAt, b.timeZone)}–${timeIn(b.endsAt, b.timeZone)}`;
}

const payLabel = (b: AdminBooking) =>
  b.paymentStatus === 'paid'
    ? b.balanceDue > 0 ? `Deposit paid · ${formatMoney(b.balanceDue)} due` : 'Paid'
    : b.paymentStatus === 'refunded' ? 'Refunded'
    : b.paymentMethod === 'cod' ? `Pay ${b.kind === 'stay' ? 'at check-in' : 'on arrival'}` : 'Awaiting payment';

const TABS: { value: BookingTab; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'requested', label: 'Needs confirming' },
  { value: 'today', label: 'Today' },
  { value: 'past', label: 'Past' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
];

/** Admin → Bookings: appointments and stays, as a list or a month calendar. */
export default function Bookings() {
  const { can } = useAdmin();
  const editable = can('orders', 'edit');
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as BookingTab) || 'upcoming';
  const view = params.get('view') === 'calendar' ? 'calendar' : 'list';
  const kind = params.get('kind') ?? '';
  const productId = params.get('listing') ?? '';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<BookingList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<BookingSummary | null>(null);
  const [listings, setListings] = useState<BookableListing[]>([]);
  const [open, setOpen] = useState<AdminBooking | null>(null);
  const [creating, setCreating] = useState(false);
  const [month, setMonth] = useState(() => monthStart(new Date().toISOString().slice(0, 10)));
  const { notify, failMessage, toasts } = useToasts();

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
    setPage(1);
  };

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    const q = {
      kind: (kind || undefined) as 'appointment' | 'stay' | undefined,
      productId: productId ? Number(productId) : undefined,
      search: search.trim() || undefined,
      ...(view === 'calendar'
        ? { tab: 'all' as const, from: addDays(month, -7), to: addDays(shiftMonth(month, 1), 7), perPage: 500 }
        : { tab, page, perPage: PER_PAGE }),
    };
    bookingsApi.list(q)
      .then(setList)
      .catch((e) => setError(apiErrorMessage(e, 'Couldn’t load bookings.')))
      .finally(() => setLoading(false));
    bookingsApi.summary().then(setSummary).catch(() => {});
  }, [kind, productId, search, view, month, tab, page]);

  useEffect(() => { const t = setTimeout(load, search ? 300 : 0); return () => clearTimeout(t); }, [load, search]);
  useEffect(() => {
    window.addEventListener(BOOKINGS_CHANGED, load);
    return () => window.removeEventListener(BOOKINGS_CHANGED, load);
  }, [load]);
  useEffect(() => { bookingsApi.listings().then(setListings).catch(() => {}); }, []);

  const updated = (b: AdminBooking, msg: string) => { setOpen(b); notify(msg); };

  const tiles = [
    { label: 'Needs confirming', value: summary?.requested, icon: CalendarClock, onClick: () => { setParam('view', ''); setParam('tab', 'requested'); } },
    { label: 'Appointments today', value: summary?.appointmentsToday, icon: CalendarCheck, onClick: () => setParam('tab', 'today') },
    { label: 'Arrivals today', value: summary?.arrivalsToday, icon: DoorOpen, onClick: () => setParam('tab', 'today') },
    { label: 'Departures today', value: summary?.departuresToday, icon: LogOut, onClick: () => setParam('tab', 'today') },
    { label: 'Guests in house', value: summary?.inHouse, icon: BedDouble, onClick: () => setParam('tab', 'upcoming') },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Bookings"
        description="Appointments and stays booked online or by your team. Confirm, check guests in and out, and take new bookings."
        actions={editable ? <button type="button" className={btn.primary} onClick={() => setCreating(true)} disabled={!listings.length} title={listings.length ? undefined : 'Add an active service or stay first'}><Plus size={16} /> New booking</button> : undefined}
      />

      <div className="grid gap-3 grid-cols-2 tab:grid-cols-3 desk:grid-cols-5">
        {tiles.map((t) => (
          <button key={t.label} type="button" onClick={t.onClick} className="flex items-center gap-3 rounded-xl border border-[#EAECF0] bg-white p-4 text-left shadow-sm hover:border-brand-300">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><t.icon size={20} /></span>
            <span className="min-w-0">
              <span className="block text-2xl font-semibold tabular-nums text-[#101828]">{t.value ?? '—'}</span>
              <span className="block truncate text-xs text-[#475467]">{t.label}</span>
            </span>
          </button>
        ))}
      </div>

      {!listings.length && !loading && (
        <div className="rounded-lg border border-[#B2DDFF] bg-[#EFF8FF] px-4 py-3 text-sm text-[#175CD3]">
          To take bookings, add a <Link to="/products/new?type=stay" className="font-semibold underline">stay</Link> (BnB, apartment, room) or a <Link to="/products/new?type=service" className="font-semibold underline">service</Link> and set it to Active.
        </div>
      )}

      <Card padded={false}>
        <div className="flex flex-col gap-4 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search guest, phone, booking no." />
            <Select label="Type" value={kind} onChange={(v) => setParam('kind', v)} options={[['', 'All types'], ['stay', 'Stays'], ['appointment', 'Appointments']]} />
            <Select label="Listing" value={productId} onChange={(v) => setParam('listing', v)} options={[['', 'All listings'], ...listings.filter((l) => !kind || (kind === 'stay') === (l.type === 'stay')).map((l) => [String(l.id), l.name] as [string, string])]} />
            <div className="ml-auto inline-flex rounded-lg border border-[#D0D5DD] p-0.5" role="group" aria-label="View">
              {([['list', List, 'List'], ['calendar', CalendarDays, 'Calendar']] as const).map(([v, Icon, label]) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setParam('view', v === 'list' ? '' : v)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 h-8 text-sm font-semibold ${view === v ? 'bg-brand-50 text-brand-700' : 'text-[#475467] hover:text-[#101828]'}`}>
                  <Icon size={16} /> {label}
                </button>
              ))}
            </div>
          </div>
          {view === 'list' && <Tabs tabs={TABS.map((t) => ({ ...t, count: list?.counts[t.value] }))} value={tab} onChange={(v) => setParam('tab', v === 'upcoming' ? '' : v)} />}
        </div>

        {error || (loading && !list) ? (
          <LoadState loading={loading} error={error} onRetry={load} />
        ) : view === 'calendar' ? (
          <MonthView month={month} onMonth={setMonth} bookings={list?.bookings ?? []} onOpen={setOpen} />
        ) : (
          <>
            <Table
              head={<>
                <th className={th}>When</th>
                <th className={th}>Listing</th>
                <th className={th}>Guest</th>
                <th className={th}>Status</th>
                <th className={th}>Payment</th>
                <th className={th + ' text-right'}>Total</th>
              </>}
              empty={list && list.bookings.length === 0 ? <EmptyRows title="No bookings here" message={search ? 'Nothing matches your search.' : tab === 'requested' ? 'Nothing is waiting for confirmation.' : 'Bookings made online or by your team show up here.'} /> : undefined}
            >
              {list?.bookings.map((b) => (
                <tr key={b.id} className="cursor-pointer hover:bg-[#F9FAFB]" onClick={() => setOpen(b)}>
                  <td className={td + ' whitespace-nowrap'}>
                    <span className="flex items-center gap-2 font-medium text-[#101828]">
                      {b.kind === 'stay' ? <BedDouble size={15} className="text-[#175CD3]" /> : <CalendarClock size={15} className="text-[#5925DC]" />}
                      {whenLabel(b)}
                    </span>
                    <span className="block text-xs text-[#667085]">{b.orderNo}{b.bookedBy ? ` · by ${b.bookedBy}` : ''}</span>
                  </td>
                  <td className={td}>
                    <span className="block font-medium text-[#101828]">{b.listing}</span>
                    <span className="block text-xs text-[#667085]">{[b.variant, b.provider && `with ${b.provider}`, b.kind === 'stay' && `${b.guests} guest${b.guests === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                  </td>
                  <td className={td}>
                    <span className="block text-[#101828]">{b.customer.name}</span>
                    <span className="block text-xs text-[#667085]">{b.customer.phone}</span>
                  </td>
                  <td className={td}><Badge tone={STATUS_TONE[b.status]}>{STATUS_LABEL[b.status]}</Badge></td>
                  <td className={td + ' whitespace-nowrap text-xs'}>{payLabel(b)}</td>
                  <td className={td + ' text-right tabular-nums font-medium text-[#101828]'}>{formatMoney(b.price)}</td>
                </tr>
              ))}
            </Table>
            {list && list.total > PER_PAGE && <Pagination page={page} pages={Math.ceil(list.total / PER_PAGE)} total={list.total} onPage={setPage} />}
          </>
        )}
      </Card>

      {open && <BookingDrawer booking={open} editable={editable} onClose={() => setOpen(null)} onUpdated={updated} onError={failMessage} />}
      {creating && (
        <NewBooking
          listings={listings}
          onClose={() => setCreating(false)}
          onCreated={(b) => { setCreating(false); if (b) setOpen(b); notify('Booking created'); }}
        />
      )}
      {toasts}
    </div>
  );
}

/** Month grid on wider screens, a day-by-day agenda on phones. Stays show on every night. */
function MonthView({ month, onMonth, bookings, onOpen }: { month: string; onMonth: (m: string) => void; bookings: AdminBooking[]; onOpen: (b: AdminBooking) => void }) {
  const live = bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'expired');
  const byDay = useMemo(() => {
    const map = new Map<string, AdminBooking[]>();
    const put = (d: string, b: AdminBooking) => map.set(d, [...(map.get(d) ?? []), b]);
    for (const b of live) {
      if (b.kind === 'stay') for (let d = b.checkIn; d < b.checkOut; d = addDays(d, 1)) put(d, b);
      else put(ymdIn(b.startsAt, b.timeZone), b);
    }
    return map;
  }, [live]);

  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const today = new Date().toLocaleDateString('en-CA');
  const dates = Array.from({ length: days }, (_, i) => `${month.slice(0, 8)}${String(i + 1).padStart(2, '0')}`);
  const title = dayText(month, { month: 'long', year: 'numeric' });

  const chip = (b: AdminBooking, d: string) => {
    const stay = b.kind === 'stay';
    const first = stay ? d === b.checkIn : true;
    return (
      <button key={`${b.id}-${d}`} type="button" onClick={() => onOpen(b)} title={`${b.customer.name} — ${b.listing}`}
        className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium ${stay ? 'bg-[#EFF8FF] text-[#175CD3]' : 'bg-[#F4F3FF] text-[#5925DC]'} ${b.status === 'requested' ? 'ring-1 ring-[#FEC84B]' : ''}`}>
        {stay ? (first ? `→ ${b.customer.name}` : b.customer.name) : `${timeIn(b.startsAt, b.timeZone)} ${b.customer.name}`}
      </button>
    );
  };

  return (
    <div className="border-t border-[#EAECF0] p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <button type="button" className={btn.icon} onClick={() => onMonth(shiftMonth(month, -1))} aria-label="Previous month"><ChevronLeft size={18} /></button>
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold text-[#101828]">{title}</h2>
          <button type="button" className={btn.ghost} onClick={() => onMonth(monthStart(today))}>Today</button>
        </div>
        <button type="button" className={btn.icon} onClick={() => onMonth(shiftMonth(month, 1))} aria-label="Next month"><ChevronRight size={18} /></button>
      </div>

      {/* Grid: tablets and up */}
      <div className="hidden tab:grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-[#EAECF0] bg-[#EAECF0]">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => <div key={w} className="bg-[#F9FAFB] px-2 py-1.5 text-xs font-medium text-[#475467]">{w}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={`l${i}`} className="bg-[#FCFCFD]" />)}
        {dates.map((d) => {
          const items = byDay.get(d) ?? [];
          return (
            <div key={d} className={`min-h-[104px] bg-white p-1.5 ${d === today ? 'ring-2 ring-inset ring-brand-300' : ''}`}>
              <p className={`mb-1 text-xs ${d === today ? 'font-bold text-brand-700' : 'text-[#475467]'}`}>{Number(d.slice(8))}</p>
              <div className="flex flex-col gap-0.5">
                {items.slice(0, 3).map((b) => chip(b, d))}
                {items.length > 3 && <p className="px-1 text-[11px] text-[#667085]">+{items.length - 3} more</p>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Agenda: phones */}
      <div className="flex flex-col gap-3 tab:hidden">
        {dates.filter((d) => byDay.has(d)).length === 0 && <p className="py-8 text-center text-sm text-[#667085]">No bookings this month.</p>}
        {dates.filter((d) => byDay.has(d)).map((d) => (
          <div key={d} className="rounded-lg border border-[#EAECF0]">
            <p className={`border-b border-[#EAECF0] px-3 py-2 text-sm font-semibold ${d === today ? 'text-brand-700' : 'text-[#101828]'}`}>{dayText(d, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <div className="flex flex-col gap-1 p-2">
              {byDay.get(d)!.map((b) => (
                <button key={b.id} type="button" onClick={() => onOpen(b)} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[#F9FAFB]">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-[#101828]">{b.customer.name}</span>
                    <span className="block truncate text-xs text-[#667085]">{b.kind === 'stay' ? (d === b.checkIn ? 'Arrives · ' : 'Staying · ') : `${timeIn(b.startsAt, b.timeZone)} · `}{b.listing}</span>
                  </span>
                  <Badge tone={STATUS_TONE[b.status]}>{STATUS_LABEL[b.status]}</Badge>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-[#667085]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#D1E9FF]" /> Stay (each night)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#EBE9FE]" /> Appointment</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm ring-1 ring-[#FEC84B]" /> Needs confirming</span>
      </p>
    </div>
  );
}

/** One booking: who, when, money, and the next step. */
function BookingDrawer({ booking: b, editable, onClose, onUpdated, onError }: {
  booking: AdminBooking; editable: boolean; onClose: () => void; onUpdated: (b: AdminBooking, msg: string) => void; onError: (m: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const stay = b.kind === 'stay';
  const started = new Date(b.startsAt).getTime() <= Date.now() + 24 * 3600_000;
  const live = b.status !== 'cancelled' && b.status !== 'expired';

  const act = async (status: 'confirmed' | 'checked_in' | 'completed' | 'no_show', msg: string) => {
    setBusy(true);
    try { onUpdated(await bookingsApi.setStatus(b.id, status), msg); }
    catch (e) { onError(apiErrorMessage(e, 'Couldn’t update the booking.')); }
    finally { setBusy(false); }
  };
  const cancel = async () => {
    if (!reason.trim()) return;
    setBusy(true);
    try { onUpdated(await bookingsApi.cancel(b.id, reason.trim()), 'Booking cancelled'); setCancelling(false); }
    catch (e) { onError(apiErrorMessage(e, 'Couldn’t cancel the booking.')); }
    finally { setBusy(false); }
  };

  const actions: [string, () => void, 'primary' | 'secondary'][] = [];
  if (editable && live) {
    if (b.status === 'requested') actions.push(['Confirm booking', () => void act('confirmed', 'Booking confirmed — the guest has been told'), 'primary']);
    if (stay && b.status === 'confirmed' && started) actions.push(['Check in', () => void act('checked_in', 'Guest checked in'), 'primary']);
    if (b.status === 'checked_in') actions.push(['Check out', () => void act('completed', 'Guest checked out'), 'primary']);
    if (!stay && b.status === 'confirmed' && started) actions.push(['Mark completed', () => void act('completed', 'Appointment completed'), 'primary']);
    if ((b.status === 'confirmed' || b.status === 'requested') && started) actions.push(['No-show', () => void act('no_show', 'Marked as a no-show'), 'secondary']);
  }
  const canCancel = editable && live && ['requested', 'confirmed'].includes(b.status);
  const phone = b.customer.phone.replace(/\s+/g, '');
  const wa = phone.replace(/^0/, '254').replace(/^\+/, '');

  const rows: [string, string][] = stay
    ? [
        ['Check-in', `${dayText(b.checkIn, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, from ${timeIn(b.startsAt, b.timeZone)}`],
        ['Check-out', `${dayText(b.checkOut, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, by ${timeIn(b.endsAt, b.timeZone)}`],
        ['Stay', `${nightsText(b.nights)} · ${b.guests} guest${b.guests === 1 ? '' : 's'}`],
      ]
    : [
        ['When', `${dayText(ymdIn(b.startsAt, b.timeZone), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${timeIn(b.startsAt, b.timeZone)}–${timeIn(b.endsAt, b.timeZone)}`],
        ...(b.provider ? [['With', b.provider] as [string, string]] : []),
      ];

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={<span className="flex flex-col gap-1"><span>{b.listing}{b.variant ? ` · ${b.variant}` : ''}</span><span className="flex items-center gap-2 text-sm font-normal text-[#475467]">{b.orderNo} <Badge tone={STATUS_TONE[b.status]}>{STATUS_LABEL[b.status]}</Badge></span></span>}
        footer={actions.length || canCancel ? (
          <div className="flex w-full flex-wrap justify-end gap-2">
            {canCancel && <button type="button" className={btn.secondary + ' text-[#B42318]'} disabled={busy} onClick={() => setCancelling(true)}>Cancel booking</button>}
            {actions.map(([label, fn, kind]) => <button key={label} type="button" className={btn[kind]} disabled={busy} onClick={fn}>{label}</button>)}
          </div>
        ) : undefined}
      >
        <div className="flex flex-col gap-6 text-sm">
          <dl className="flex flex-col gap-3">
            {rows.map(([k, v]) => <div key={k}><dt className="text-xs font-medium uppercase tracking-wide text-[#667085]">{k}</dt><dd className="mt-0.5 text-[#101828]">{v}</dd></div>)}
            {b.locationDetails && <div><dt className="text-xs font-medium uppercase tracking-wide text-[#667085]">Where</dt><dd className="mt-0.5 text-[#101828]">{b.locationDetails}</dd></div>}
          </dl>

          <div className="rounded-lg border border-[#EAECF0] p-4">
            <p className="flex items-center gap-2 font-semibold text-[#101828]"><Users size={16} /> {b.customer.name}</p>
            <ul className="mt-2 flex flex-col gap-1.5 text-[#475467]">
              <li><a className="inline-flex items-center gap-2 hover:text-brand-700" href={`tel:${phone}`}><Phone size={14} /> {b.customer.phone}</a></li>
              <li><a className="inline-flex items-center gap-2 hover:text-brand-700" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a></li>
              <li className="min-w-0"><a className="inline-flex items-center gap-2 break-all hover:text-brand-700" href={`mailto:${b.customer.email}`}><Mail size={14} /> {b.customer.email}</a></li>
            </ul>
            {b.note && <p className="mt-3 rounded-md bg-[#F9FAFB] px-3 py-2 text-[#344054]">“{b.note}”</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between"><span className="text-[#475467]">Booking total</span><span className="font-semibold text-[#101828]">{formatMoney(b.price)}</span></div>
            {b.deposit > 0 && <div className="flex justify-between"><span className="text-[#475467]">Deposit</span><span className="text-[#101828]">{formatMoney(b.deposit)}</span></div>}
            <div className="flex justify-between"><span className="text-[#475467]">Payment</span><span className="text-right text-[#101828]">{payLabel(b)}</span></div>
            {live && b.paymentStatus !== 'paid' && (
              <p className="mt-2 rounded-lg bg-[#FFFAEB] px-3 py-2 text-[#B54708]">
                Collect <b>{formatMoney(b.total)}</b>{b.balanceDue > 0 && b.paymentMethod !== 'cod' ? ` now, plus ${formatMoney(b.balanceDue)} ${stay ? 'at check-in' : 'on arrival'}` : ''}. Record cash or M-Pesa on the order.
              </p>
            )}
            {live && b.paymentStatus === 'paid' && b.balanceDue > 0 && (
              <p className="mt-2 rounded-lg bg-[#FFFAEB] px-3 py-2 text-[#B54708]">Collect the balance of <b>{formatMoney(b.balanceDue)}</b> {stay ? 'at check-in' : 'on arrival'}.</p>
            )}
          </div>

          <Link to={`/orders/${encodeURIComponent(b.orderNo)}`} className={btn.secondary + ' self-start'}><ExternalLink size={16} /> Open order {b.orderNo}</Link>
          <p className="text-xs text-[#667085]">{b.bookedBy ? `Booked by ${b.bookedBy}` : 'Booked online'} · {new Date(b.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>
        </div>
      </Drawer>

      <Modal
        open={cancelling}
        onClose={() => setCancelling(false)}
        title="Cancel this booking?"
        description={`${b.customer.name}’s ${stay ? 'dates' : 'time'} will be freed for others and they’ll be told.${b.paymentStatus === 'paid' ? ' They paid — record their refund on the order afterwards.' : ''}`}
        footer={<>
          <button type="button" className={btn.secondary} onClick={() => setCancelling(false)}>Keep booking</button>
          <button type="button" className={btn.danger} disabled={busy || !reason.trim()} onClick={() => void cancel()}>Cancel booking</button>
        </>}
      >
        <Field label="Reason" required hint="Saved on the order">
          <textarea className={textarea} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="e.g. Guest asked to cancel by phone" />
        </Field>
      </Modal>
    </>
  );
}
