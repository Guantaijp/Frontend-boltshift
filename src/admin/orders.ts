import { useCallback, useEffect, useState } from 'react';
import { adminClient as client, data } from './api';
import type { AdminPayment } from './payments';
import type { ReturnStatus } from './returns';

/** Where an order is in fulfilment (admin tabs). "Packed" is a step inside "processing". */
export type OrderStage = 'pending' | 'to_pack' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
export type OrderTab = 'all' | OrderStage | 'refunded';
export type PaymentMethod = 'mpesa' | 'card' | 'cod';
export type OrderPaymentStatus = 'unpaid' | 'paid' | 'failed' | 'refunded';

export interface AdminOrderLine {
  id: number;
  productId: number | null;
  variant: string;
  name: string;
  sku: string;
  image: string;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
}

/** An order as returned by GET /api/admin/orders. */
export interface AdminOrder {
  id: number;
  orderNo: string;
  createdAt: string;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  stage: OrderStage;
  paymentMethod: PaymentMethod;
  paymentStatus: OrderPaymentStatus;
  customer: { userId: string | null; name: string; firstName: string; lastName: string; email: string; phone: string };
  address: { apartment: string; street: string; city: string; county: string; country: string };
  shipping: { methodId: string; name: string; time: string; fee: number };
  note: string;
  courier: string;
  trackingNumber: string;
  packedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string;
  currency: string;
  subtotal: number;
  voucherCode: string | null;
  discount: number;
  vatRate: number;
  vatIncluded: number;
  vatAdded: number;
  total: number;
  refundedAmount: number;
  itemCount: number;
  lines: AdminOrderLine[];
}

export interface OrderEvent { id: number; kind: 'status' | 'payment' | 'note' | 'system'; text: string; by: string; at: string }

export interface AdminAppointment {
  /** Booking id (Admin → Bookings). */
  id?: number;
  kind?: 'appointment' | 'stay';
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  guests?: number;
  bookedBy?: string;
  serviceName: string;
  variant: string;
  provider: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  location: 'in_store' | 'at_customer' | 'online' | 'property';
  locationDetails: string;
  status: 'requested' | 'confirmed' | 'checked_in' | 'completed' | 'no_show' | 'cancelled';
  price: number;
  deposit: number;
  balanceDue: number;
}

export interface AdminOrderDetail extends AdminOrder {
  /** Set when the order is a service booking. */
  appointment: AdminAppointment | null;
  customerOrderCount: number;
  payments: AdminPayment[];
  events: OrderEvent[];
  returns: { returnNo: string; status: ReturnStatus; itemsTotal: number; createdAt: string }[];
}

export interface OrderListQuery {
  tab?: OrderTab;
  method?: PaymentMethod;
  payment?: OrderPaymentStatus;
  search?: string;
  days?: number;
  page?: number;
  perPage?: number;
}

export interface OrderList {
  orders: AdminOrder[];
  total: number;
  page: number;
  perPage: number;
  counts: Record<OrderTab, number>;
  currency: string;
}

export interface BulkResult { updated: string[]; skipped: { orderNo: string; reason: string }[] }

const params = (q: OrderListQuery) => ({ ...q, tab: q.tab === 'all' ? undefined : q.tab });
const path = (orderNo: string) => `admin/orders/${encodeURIComponent(orderNo)}`;

export const ordersAdminApi = {
  list: (q: OrderListQuery) => data(client.get<OrderList>('admin/orders', { params: params(q) })),
  export: (q: OrderListQuery) => data(client.get<AdminOrder[]>('admin/orders/export', { params: { ...params(q), page: undefined, perPage: undefined } })),
  attention: () => data(client.get<{ toPack: number; packed: number; total: number }>('admin/orders/attention')),
  get: (orderNo: string) => data(client.get<AdminOrderDetail>(path(orderNo))),
  pack: (orderNos: string[]) => data(client.post<BulkResult>('admin/orders/pack', { orderNos })),
  deliver: (orderNos: string[], notify = true) => data(client.post<BulkResult>('admin/orders/deliver', { orderNos, notify })),
  ship: (orderNo: string, body: { courier: string; trackingNumber: string; notify: boolean }) =>
    data(client.post<AdminOrderDetail>(`${path(orderNo)}/ship`, body)),
  cancel: (orderNo: string, body: { reason: string; restock: boolean; notify: boolean }) =>
    data(client.post<AdminOrderDetail>(`${path(orderNo)}/cancel`, body)),
  refund: (orderNo: string, body: { amount: number; reference?: string; reason: string; notify: boolean }) =>
    data(client.post<AdminOrderDetail>(`${path(orderNo)}/refund`, body)),
  note: (orderNo: string, text: string) => data(client.post<AdminOrderDetail>(`${path(orderNo)}/notes`, { text })),
};

export const stageLabel: Record<OrderStage, string> = {
  pending: 'Awaiting payment',
  to_pack: 'To pack',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
export const stageTone: Record<OrderStage, 'amber' | 'brand' | 'violet' | 'green' | 'gray' | 'orange'> = {
  pending: 'amber',
  to_pack: 'orange',
  packed: 'violet',
  shipped: 'brand',
  delivered: 'green',
  cancelled: 'gray',
};
export const paymentLabel: Record<OrderPaymentStatus, string> = { unpaid: 'Unpaid', paid: 'Paid', failed: 'Failed', refunded: 'Refunded' };
export const paymentTone: Record<OrderPaymentStatus, 'amber' | 'green' | 'red' | 'gray'> = { unpaid: 'amber', paid: 'green', failed: 'red', refunded: 'gray' };
export const methodLabel: Record<PaymentMethod, string> = { mpesa: 'M-Pesa', card: 'Card', cod: 'Cash on delivery' };

/** Event other admin pages can fire after changing an order, so the sidebar badge refreshes. */
export const ORDERS_CHANGED = 'admin:orders-changed';
export const ordersChanged = () => window.dispatchEvent(new Event(ORDERS_CHANGED));

/** Orders waiting on staff (to pack + packed), for the sidebar badge. 0 when not allowed. */
export function useOrdersAttention(allowed: boolean) {
  const [n, setN] = useState(0);
  const load = useCallback(() => {
    if (!allowed) return;
    ordersAdminApi.attention().then((r) => setN(r.total)).catch(() => {});
  }, [allowed]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener(ORDERS_CHANGED, load);
    return () => { clearInterval(t); window.removeEventListener(ORDERS_CHANGED, load); };
  }, [load]);
  return allowed ? n : 0;
}
