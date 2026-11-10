import { useCallback, useEffect, useState } from 'react';
import { adminClient as client, data } from './api';
import type { PaymentMethod } from './orders';

export type ReturnStatus = 'requested' | 'approved' | 'picked_up' | 'inspected' | 'refunded' | 'rejected' | 'cancelled';
export type ReturnTab = 'all' | ReturnStatus;
export type RefundRoute = 'original' | 'voucher';
export type ItemCondition = 'resellable' | 'damaged';

export interface AdminReturnLine {
  orderLineId: number;
  productId: number | null;
  name: string;
  sku: string;
  image: string;
  unitPrice: number;
  quantity: number;
  condition: ItemCondition | null;
}

/** A return as returned by GET /api/admin/returns. */
export interface AdminReturn {
  id: number;
  returnNo: string;
  orderNo: string;
  status: ReturnStatus;
  reason: string;
  reasonLabel: string;
  details: string;
  photos: string[];
  refundRoute: RefundRoute;
  lines: AdminReturnLine[];
  itemCount: number;
  itemsTotal: number;
  pickupDate: string | null;
  rejectReason: string;
  refundAmount: number | null;
  refundReference: string;
  createdAt: string;
  approvedAt: string | null;
  pickedUpAt: string | null;
  inspectedAt: string | null;
  refundedAt: string | null;
  closedAt: string | null;
  customer: { userId: string | null; name: string; email: string; phone: string };
  inspectionNotes: string;
  history: { at: string; text: string; by: string; note?: boolean }[];
}

export interface AdminReturnDetail extends AdminReturn {
  order: {
    orderNo: string;
    status: string;
    paymentMethod: PaymentMethod;
    paymentStatus: 'unpaid' | 'paid' | 'failed' | 'refunded';
    total: number;
    refundedAmount: number;
    refundable: number;
    deliveredAt: string | null;
    address: { apartment: string; street: string; city: string; county: string };
  };
  refundRouteLabel: string;
}

export interface ReturnList {
  returns: AdminReturn[];
  total: number;
  page: number;
  perPage: number;
  counts: Record<ReturnTab, number>;
}

const path = (no: string) => `admin/returns/${encodeURIComponent(no)}`;

export const returnsAdminApi = {
  list: (q: { tab?: ReturnTab; search?: string; page?: number; perPage?: number }) =>
    data(client.get<ReturnList>('admin/returns', { params: { ...q, tab: q.tab === 'all' ? undefined : q.tab } })),
  attention: () => data(client.get<{ requested: number }>('admin/returns/attention')),
  get: (no: string) => data(client.get<AdminReturnDetail>(path(no))),
  approve: (no: string, body: { pickupDate?: string; note?: string }) => data(client.post<AdminReturnDetail>(`${path(no)}/approve`, body)),
  reject: (no: string, body: { reason: string; message?: string }) => data(client.post<AdminReturnDetail>(`${path(no)}/reject`, body)),
  pickup: (no: string) => data(client.post<AdminReturnDetail>(`${path(no)}/pickup`)),
  inspect: (no: string, body: { lines: { orderLineId: number; condition: ItemCondition }[]; notes?: string }) =>
    data(client.post<AdminReturnDetail>(`${path(no)}/inspect`, body)),
  refund: (no: string, body: { amount: number; reference?: string; route: RefundRoute }) => data(client.post<AdminReturnDetail>(`${path(no)}/refund`, body)),
  note: (no: string, text: string) => data(client.post<AdminReturnDetail>(`${path(no)}/notes`, { text })),
};

export const returnLabel: Record<ReturnStatus, string> = {
  requested: 'New',
  approved: 'Approved',
  picked_up: 'Picked up',
  inspected: 'Inspected',
  refunded: 'Refunded',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};
export const returnTone: Record<ReturnStatus, 'amber' | 'brand' | 'violet' | 'green' | 'gray' | 'red'> = {
  requested: 'amber',
  approved: 'brand',
  picked_up: 'violet',
  inspected: 'violet',
  refunded: 'green',
  rejected: 'red',
  cancelled: 'gray',
};

export const RETURNS_CHANGED = 'admin:returns-changed';
export const returnsChanged = () => window.dispatchEvent(new Event(RETURNS_CHANGED));

/** New return requests, for the sidebar badge. 0 when not allowed. */
export function useReturnsAttention(allowed: boolean) {
  const [n, setN] = useState(0);
  const load = useCallback(() => {
    if (!allowed) return;
    returnsAdminApi.attention().then((r) => setN(r.requested)).catch(() => {});
  }, [allowed]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener(RETURNS_CHANGED, load);
    return () => { clearInterval(t); window.removeEventListener(RETURNS_CHANGED, load); };
  }, [load]);
  return allowed ? n : 0;
}
