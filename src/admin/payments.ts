import { useCallback, useEffect, useState } from 'react';
import { adminClient as client, data } from './api';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';

/** A payment as returned by GET /api/admin/payments. */
export interface AdminPayment {
  id: number;
  orderNo: string;
  method: 'mpesa' | 'card' | 'cod';
  /** "mpesa_paybill", "mpesa_till", "mpesa_manual", "cash"… */
  provider: string;
  status: PaymentStatus;
  amount: number;
  currency: string;
  phone: string;
  reference: string;
  message: string;
  createdAt: string;
  paidAt: string | null;
  payerName: string;
  environment: string;
  recordedBy: string;
  resultCode: number | null;
}

export interface PaymentsSummary {
  collected30d: number;
  paidCount30d: number;
  /** Refunds sent in the same 30 days (already taken off collected30d). */
  refunded30d: number;
  pending: number;
  failed30d: number;
  unpaidOrders: number;
  currency: string;
}

/** Money problems staff must sort out (refunds are recorded on the order page). */
export interface PaymentIssue {
  orderNo: string;
  kind: 'refund' | 'underpaid';
  /** Refund still owed, or (underpaid) the amount the prompt asked for. */
  amount: number;
  message: string;
  at: string;
}

/** An open order still waiting for money. */
export interface UnpaidOrder {
  orderNo: string;
  status: 'pending' | 'processing' | 'shipped';
  method: 'mpesa' | 'card' | 'cod';
  paymentStatus: 'unpaid' | 'failed';
  total: number;
  currency: string;
  customer: string;
  phone: string;
  createdAt: string;
  lastAttempt: { status: PaymentStatus; message: string; at: string } | null;
}

export const paymentsAdminApi = {
  list: (q: { status?: string; method?: string; search?: string }) =>
    data(client.get<{ summary: PaymentsSummary; issues: PaymentIssue[]; payments: AdminPayment[] }>('admin/payments', { params: q })),
  unpaid: () => data(client.get<UnpaidOrder[]>('admin/payments/unpaid')),
  attention: () => data(client.get<{ total: number }>('admin/payments/attention')),
  prompt: (body: { orderNo: string; phone?: string }) => data(client.post<AdminPayment>('admin/payments/prompt', body)),
  recheck: (id: number) => data(client.post<AdminPayment>(`admin/payments/${id}/recheck`)),
  record: (body: { orderNo: string; method: 'mpesa' | 'cod'; reference?: string }) =>
    data(client.post<AdminPayment>('admin/payments/record', body)),
};

/** Fired after a payment change so the sidebar badge refreshes. */
export const PAYMENTS_CHANGED = 'admin:payments-changed';
export const paymentsChanged = () => window.dispatchEvent(new Event(PAYMENTS_CHANGED));

/** Payment problems waiting on staff, for the sidebar badge. 0 when not allowed. */
export function usePaymentsAttention(allowed: boolean) {
  const [n, setN] = useState(0);
  const load = useCallback(() => {
    if (!allowed) return;
    paymentsAdminApi.attention().then((r) => setN(r.total)).catch(() => {});
  }, [allowed]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener(PAYMENTS_CHANGED, load);
    return () => { clearInterval(t); window.removeEventListener(PAYMENTS_CHANGED, load); };
  }, [load]);
  return allowed ? n : 0;
}
