/** Storefront service booking: types and helpers shared by the product page, booking page and order pages. */

export type ServiceLocation = 'in_store' | 'at_customer' | 'online';

/** The booking setup a service listing exposes (GET /products/:id → service). */
export interface StoreServiceSettings {
  durationMin: number;
  bufferMin: number;
  capacity: number;
  location: ServiceLocation;
  locationDetails: string;
  minNoticeHours: number;
  maxAdvanceDays: number;
  cancellationHours: number;
  deposit: number | null;
  requiresApproval: boolean;
  providers: string[];
  instructions: string;
}

export interface Slot {
  start: string;
  end: string;
  time: string;
  left: number;
  providers: string[];
}

/** GET /services/:id/availability */
export interface Availability {
  timeZone: string;
  today: string;
  lastBookableDay: string;
  days: { date: string; slots: Slot[] }[];
}

/** The booking setup a stay listing exposes (GET /products/:id → stay). */
export interface StoreStaySettings {
  units: number;
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  checkInTime: string;
  checkOutTime: string;
  minNights: number;
  maxNights: number;
  minNoticeDays: number;
  maxAdvanceDays: number;
  weekendPrice: number | null;
  cleaningFee: number;
  guestsIncluded: number;
  extraGuestFee: number;
  deposit: number | null;
  cancellationDays: number;
  requiresApproval: boolean;
  address: string;
  amenities: string[];
  houseRules: string;
  instructions: string;
}

export interface StayNight {
  date: string;
  /** Units still free that night. */
  left: number;
  price: number;
  blocked: boolean;
}

/** GET /stays/:id/availability */
export interface StayAvailability {
  timeZone: string;
  today: string;
  firstCheckIn: string;
  lastCheckIn: string;
  checkInTime: string;
  checkOutTime: string;
  minNights: number;
  maxNights: number;
  /** Identical units in total (older APIs leave it out). */
  units?: number;
  nights: StayNight[];
}

export interface StayQuote {
  nights: number;
  nightly: { date: string; price: number }[];
  nightsTotal: number;
  extraGuests: number;
  extraGuestTotal: number;
  cleaningFee: number;
  total: number;
}

/** GET /stays/:id/quote */
export interface StayQuoteResult {
  available: boolean;
  problem: string | null;
  quote: StayQuote | null;
  deposit: number;
}

/** On an order that is a booking (service appointment or stay). */
export interface OrderAppointment {
  /** "appointment" or "stay" (older bookings may not send it: treat as appointment). */
  kind?: 'appointment' | 'stay';
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  guests?: number;
  serviceName: string;
  variant: string;
  provider: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  location: ServiceLocation | 'property';
  locationDetails: string;
  status: 'requested' | 'confirmed' | 'checked_in' | 'completed' | 'no_show' | 'cancelled';
  price: number;
  deposit: number;
  balanceDue: number;
  cancellationHours: number;
  instructions: string;
}

/** "45 min", "1 h", "1 h 30 min" */
export const durationText = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

export const locationLabel: Record<ServiceLocation | 'property', string> = {
  in_store: 'At our premises',
  at_customer: 'At your place',
  online: 'Online',
  property: 'At the property',
};

/** "Fri 20 Nov 2026" for a YYYY-MM-DD date. */
export const dateText = (ymd: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...opts }).format(new Date(`${ymd}T12:00:00Z`));

export const addDays = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

export const nightsBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);

export const nightsText = (n: number) => `${n} night${n === 1 ? '' : 's'}`;

/** "Free cancellation up to 3 days before check-in." */
export const stayCancellationText = (days: number) =>
  days === 0 ? 'Free cancellation any time before check-in.' : `Free cancellation up to ${days} day${days === 1 ? '' : 's'} before check-in.`;

/** "4 guests · 2 bedrooms · 3 beds · 1 bath" */
export const stayFacts = (s: Pick<StoreStaySettings, 'maxGuests' | 'bedrooms' | 'beds' | 'bathrooms'>) =>
  [
    `${s.maxGuests} guest${s.maxGuests === 1 ? '' : 's'}`,
    s.bedrooms ? `${s.bedrooms} bedroom${s.bedrooms === 1 ? '' : 's'}` : 'Studio',
    `${s.beds} bed${s.beds === 1 ? '' : 's'}`,
    `${s.bathrooms} bath${s.bathrooms === 1 ? '' : 's'}`,
  ].join(' · ');

/** "Sat 15 Nov 2026, 10:00" in the store's time zone. */
export const whenText = (iso: string, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));

/** "10:00–10:45" in the store's time zone. */
export const timeRange = (startIso: string, endIso: string, tz: string) => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${f.format(new Date(startIso))}–${f.format(new Date(endIso))}`;
};

/** "Up to 24 hours before" etc. */
export const cancellationText = (h: number) =>
  h === 0 ? 'Free cancellation any time before the appointment.' : `Free cancellation up to ${h >= 24 && h % 24 === 0 ? `${h / 24} day${h === 24 ? '' : 's'}` : `${h} hour${h === 1 ? '' : 's'}`} before.`;
