import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { apiErrorMessage } from '../../config/apiClient';
import { getRequest } from '../../config/axiosConfig';
import type { RootState } from '../../store';
import type { OrderAppointment } from '../booking/bookingApi';

/** An order as the API returns it (POST /orders, GET /orders/:orderNo). */
export interface PlacedOrder {
  id: number;
  orderNo: string;
  /** Only on the response to placing the order: lets a guest open it again. */
  accessKey?: string;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  /** Set on the account Orders page when the shopper has a return for this order. */
  hasReturn?: boolean;
  paymentMethod: 'mpesa' | 'card' | 'cod';
  paymentStatus: 'unpaid' | 'paid' | 'failed' | 'refunded';
  contact: { firstName: string; lastName: string; email: string; phone: string };
  address: { apartment: string; street: string; city: string; county: string; country: string };
  shipping: { methodId: string; name: string; time: string; fee: number };
  currency: string;
  subtotal: number;
  voucherCode: string | null;
  discount: number;
  vatRate: number;
  vatIncluded: number;
  vatAdded: number;
  total: number;
  lines: { productId: number | null; variant: string; name: string; image: string; unitPrice: number; compareAtPrice: number | null; quantity: number; lineTotal: number }[];
  /** Set when the order is a service booking. */
  appointment?: OrderAppointment | null;
  createdAt: string;
}

const LAST = 'lastOrder';

/** Keep the guest key for this tab, so a refresh of the confirmation page still works. */
export function rememberOrder(o: PlacedOrder) {
  try {
    sessionStorage.setItem(LAST, JSON.stringify({ orderNo: o.orderNo, key: o.accessKey ?? null }));
  } catch { /* storage unavailable */ }
}

function remembered(): { orderNo: string; key: string | null } | null {
  try {
    const raw = sessionStorage.getItem(LAST);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** The order named in ?order=&key= (or the last one placed in this tab). */
export function useOrderFromUrl() {
  const [params] = useSearchParams();
  const authReady = useSelector((s: RootState) => s.auth.initialized);
  const last = remembered();
  const orderNo = params.get('order') ?? last?.orderNo ?? null;
  const key = params.get('key') ?? (last?.orderNo === orderNo ? last?.key : null) ?? null;
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!orderNo) { setError('We couldn’t find that order.'); return; }
    if (!authReady) return; // wait for the session, so a signed-in shopper's order loads
    let live = true;
    getRequest(`orders/${encodeURIComponent(orderNo)}${key ? `?key=${encodeURIComponent(key)}` : ''}`)
      .then((o: PlacedOrder) => live && setOrder(o))
      .catch((err) => live && setError(apiErrorMessage(err, 'We couldn’t load your order.')));
    return () => { live = false; };
  }, [orderNo, key, authReady]);

  return { order, error, orderNo, key };
}

export const paymentLabel: Record<PlacedOrder['paymentMethod'], string> = {
  mpesa: 'M-Pesa',
  card: 'Debit / credit card',
  cod: 'Cash on delivery',
};

/** Tabs on the account Orders page. */
export type OrderTab = 'all' | 'ongoing' | 'completed' | 'pending' | 'cancelled' | 'returns';

export const inTab = (o: PlacedOrder, tab: OrderTab) => {
  switch (tab) {
    case 'all': return true;
    case 'ongoing': return o.status === 'processing' || o.status === 'shipped';
    case 'completed': return o.status === 'delivered';
    case 'pending': return o.status === 'pending';
    case 'cancelled': return o.status === 'cancelled';
    case 'returns': return o.paymentStatus === 'refunded' || !!o.hasReturn;
  }
};

/** Shopper-facing status word: an unpaid online order reads "awaiting payment". */
export const statusLabel = (o: PlacedOrder) =>
  o.status === 'pending' && o.paymentMethod !== 'cod' && o.paymentStatus === 'unpaid' ? 'awaiting payment' : o.status;

/** Latest expected delivery day, from the method's time ("3–5 days" → +5 days, "Same day" → +0). */
export function estimatedDelivery(o: PlacedOrder): Date | null {
  if (o.status === 'cancelled') return null;
  const t = o.shipping.time.toLowerCase();
  const nums = t.match(/\d+/g)?.map(Number) ?? [];
  const days = /same/.test(t) ? 0 : nums.length ? Math.max(...nums) : null;
  if (days === null) return null;
  const d = new Date(o.createdAt);
  d.setDate(d.getDate() + days);
  return d;
}

export const itemCount = (o: PlacedOrder) => o.lines.reduce((n, l) => n + l.quantity, 0);
