import { useEffect, useState } from 'react';
import { adminClient as client, data } from './api';

export type SellerStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type DocumentKey = 'business_permit' | 'kra_pin' | 'owner_id' | 'payout_details';
export type PayoutMethod = 'mpesa' | 'bank';
export type PayoutStatus = 'scheduled' | 'paid' | 'cancelled';

export interface SellerDocument { key: DocumentKey; name: string; verified: boolean; url: string }

/** A seller as returned by GET /api/admin/sellers. Money is in the store currency. */
export interface Seller {
  id: number;
  store: string;
  owner: string;
  email: string;
  phone: string;
  county: string;
  kraPin: string;
  category: string;
  /** Store's cut of each sale, percent. */
  commission: number;
  status: SellerStatus;
  /** Why they were last rejected or suspended. */
  statusReason: string;
  payoutMethod: PayoutMethod;
  payoutAccount: string;
  note: string;
  documents: SellerDocument[];
  documentsComplete: boolean;
  products: number;
  liveProducts: number;
  orders: number;
  /** Gross sales on paid orders. */
  sales: number;
  paidOut: number;
  /** What a payout created now would pay (delivered sales not yet paid out, less commission). */
  available: number;
  availableGross: number;
  /** available + scheduled payouts. */
  balance: number;
  appliedAt: string;
  approvedAt: string | null;
  statusChangedAt: string | null;
}

export interface SellerProduct { id: number; name: string; sku: string; image: string; price: number; stock: number; status: string; sold: number }

export interface Payout {
  id: number;
  ref: string;
  sellerId: number;
  store: string;
  gross: number;
  commission: number;
  commissionRate: number;
  net: number;
  status: PayoutStatus;
  /** YYYY-MM-DD */
  scheduledFor: string;
  paidAt: string | null;
  reference: string;
  createdBy: string;
  createdAt: string;
}

export interface SellerDetail extends Seller { productList: SellerProduct[]; payouts: Payout[] }

export type SellerInput = Partial<Pick<Seller,
  'store' | 'owner' | 'email' | 'phone' | 'county' | 'kraPin' | 'category' | 'commission' | 'payoutMethod' | 'payoutAccount' | 'note'>> & {
  documents?: { key: DocumentKey; verified: boolean; url?: string }[];
};

interface ActionResult { seller: SellerDetail; hiddenProducts: number; restoredProducts: number }

const base = 'admin/sellers';
export const sellersApi = {
  list: () => data(client.get<Seller[]>(base)),
  get: (id: number) => data(client.get<SellerDetail>(`${base}/${id}`)),
  pendingCount: () => data(client.get<{ pending: number }>(`${base}/pending-count`)),
  options: () => data(client.get<{ id: number; store: string; status: SellerStatus }[]>(`${base}/options`)),
  create: (body: SellerInput) => data(client.post<SellerDetail>(base, body)),
  update: (id: number, body: SellerInput) => data(client.patch<SellerDetail>(`${base}/${id}`, body)),
  remove: (id: number) => data(client.delete<{ deleted: boolean }>(`${base}/${id}`)),
  approve: (id: number) => data(client.post<ActionResult>(`${base}/${id}/approve`)),
  reject: (id: number, reason: string) => data(client.post<ActionResult>(`${base}/${id}/reject`, { reason })),
  suspend: (id: number, reason: string) => data(client.post<ActionResult>(`${base}/${id}/suspend`, { reason })),
  reactivate: (id: number) => data(client.post<ActionResult>(`${base}/${id}/reactivate`)),
  reopen: (id: number) => data(client.post<ActionResult>(`${base}/${id}/reopen`)),
  payouts: () => data(client.get<Payout[]>(`${base}/payouts`)),
  createPayout: (id: number, scheduledFor?: string) => data(client.post<Payout>(`${base}/${id}/payouts`, { scheduledFor })),
  payPayout: (id: number, reference: string) => data(client.post<Payout>(`${base}/payouts/${id}/pay`, { reference })),
  cancelPayout: (id: number) => data(client.post<Payout>(`${base}/payouts/${id}/cancel`)),
};

// ---------- Sidebar badge: applications waiting for review ----------

let pending: number | null = null;
const listeners = new Set<(n: number) => void>();

/** Called by the Sellers page whenever it knows the latest count. */
export const setPendingSellers = (n: number) => {
  pending = n;
  listeners.forEach((l) => l(n));
};

export function usePendingSellers(allowed: boolean) {
  const [n, setN] = useState(pending ?? 0);
  useEffect(() => {
    if (!allowed) return;
    listeners.add(setN);
    if (pending === null) sellersApi.pendingCount().then((r) => setPendingSellers(r.pending)).catch(() => {});
    return () => void listeners.delete(setN);
  }, [allowed]);
  return allowed ? n : 0;
}
