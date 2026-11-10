import { useCallback, useEffect, useState } from 'react';
import { adminClient as client, data } from './api';
import type { ServiceSettings, StaySettings } from './catalog';
import type { OrderPaymentStatus, PaymentMethod } from './orders';
import type { Availability } from '../components/booking/bookingApi';
import type { StayAvailability, StayQuoteResult } from '../components/booking/bookingApi';

/** Admin → Bookings: appointments and stays. */

export type BookingKind = 'appointment' | 'stay';
export type BookingStatus = 'requested' | 'confirmed' | 'checked_in' | 'completed' | 'no_show' | 'cancelled' | 'expired';
export type BookingTab = 'upcoming' | 'requested' | 'today' | 'past' | 'cancelled' | 'all';

export interface AdminBooking {
  id: number;
  orderNo: string;
  kind: BookingKind;
  productId: number | null;
  listing: string;
  variant: string;
  provider: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  location: string;
  locationDetails: string;
  status: BookingStatus;
  customer: { userId: string | null; name: string; email: string; phone: string };
  note: string;
  price: number;
  deposit: number;
  balanceDue: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: OrderPaymentStatus;
  bookedBy: string;
  createdAt: string;
}

export interface BookingList {
  bookings: AdminBooking[];
  total: number;
  page: number;
  perPage: number;
  counts: Record<BookingTab, number>;
  timeZone: string;
}

export interface BookingQuery {
  tab?: BookingTab;
  kind?: BookingKind;
  productId?: number;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  perPage?: number;
}

export interface BookingSummary {
  requested: number;
  appointmentsToday: number;
  arrivalsToday: number;
  departuresToday: number;
  inHouse: number;
}

export interface BookableListing {
  id: number;
  name: string;
  type: 'service' | 'stay';
  image: string;
  price: number;
  options: { name: string; values: string[] }[];
  variants: { key: string; price: number }[];
  service: ServiceSettings | null;
  stay: StaySettings | null;
}

export type StaffAvailability = ({ kind: 'appointment' } & Availability) | ({ kind: 'stay' } & StayAvailability);

export interface GuestDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  note?: string;
  paymentMethod: PaymentMethod;
}

export const BOOKINGS_CHANGED = 'admin:bookings-changed';
const changed = <T,>(x: T) => { window.dispatchEvent(new Event(BOOKINGS_CHANGED)); return x; };

export const bookingsApi = {
  list: (q: BookingQuery) => data(client.get<BookingList>('admin/bookings', { params: q })),
  summary: () => data(client.get<BookingSummary>('admin/bookings/summary')),
  listings: () => data(client.get<BookableListing[]>('admin/bookings/listings')),
  availability: (productId: number, q: { from?: string; days?: number; variant?: string }) =>
    data(client.get<StaffAvailability>(`admin/bookings/availability/${productId}`, { params: q })),
  quote: (productId: number, q: { checkIn: string; checkOut: string; guests: number; variant?: string }) =>
    data(client.get<StayQuoteResult>(`admin/bookings/quote/${productId}`, { params: q })),
  bookService: (body: GuestDetails & { productId: number; variant?: string; start: string; provider?: string; address?: string }) =>
    data(client.post<AdminBooking>('admin/bookings/services', body)).then(changed),
  bookStay: (body: GuestDetails & { productId: number; variant?: string; checkIn: string; checkOut: string; guests: number }) =>
    data(client.post<AdminBooking>('admin/bookings/stays', body)).then(changed),
  setStatus: (id: number, status: 'confirmed' | 'checked_in' | 'completed' | 'no_show', notify = true) =>
    data(client.post<AdminBooking>(`admin/bookings/${id}/status`, { status, notify })).then(changed),
  cancel: (id: number, reason: string, notify = true) =>
    data(client.post<AdminBooking>(`admin/bookings/${id}/cancel`, { reason, notify })).then(changed),
};

/** Sidebar badge: bookings waiting for confirmation. */
export function useBookingsAttention(allowed: boolean) {
  const [n, setN] = useState(0);
  const load = useCallback(() => {
    if (!allowed) return;
    bookingsApi.summary().then((r) => setN(r.requested)).catch(() => {});
  }, [allowed]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener(BOOKINGS_CHANGED, load);
    return () => { clearInterval(t); window.removeEventListener(BOOKINGS_CHANGED, load); };
  }, [load]);
  return allowed ? n : 0;
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  requested: 'Needs confirming',
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  completed: 'Completed',
  no_show: 'No-show',
  cancelled: 'Cancelled',
  expired: 'Unpaid — released',
};

export const STATUS_TONE: Record<BookingStatus, 'amber' | 'brand' | 'violet' | 'green' | 'red' | 'gray'> = {
  requested: 'amber',
  confirmed: 'brand',
  checked_in: 'violet',
  completed: 'green',
  no_show: 'red',
  cancelled: 'gray',
  expired: 'gray',
};
