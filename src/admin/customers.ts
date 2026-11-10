import { adminClient as client, data } from './api';

export type Segment = 'vip' | 'returning' | 'new' | 'none';
export type CustomerSort = 'spent' | 'orders' | 'name' | 'recent' | 'last_order';

export const segmentLabel: Record<Segment, string> = { vip: 'VIP', returning: 'Returning', new: 'New', none: 'No orders' };

export const BLOCK_REASONS = ['Fraud / chargebacks', 'Abusive behaviour', 'Fake orders', 'Other'] as const;

/** A row on the Customers page (GET /api/admin/customers). */
export interface CustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  county: string;
  status: 'active' | 'blocked';
  segment: Segment;
  orders: number;
  /** Money received, less refunds (store currency). */
  spent: number;
  lastOrderAt: string | null;
  joinedAt: string;
}

export interface CustomerList {
  counts: Record<Segment | 'all', number>;
  counties: string[];
  currency: string;
  vipMinSpend: number;
  total: number;
  page: number;
  perPage: number;
  customers: CustomerRow[];
}

export interface CustomerListQuery {
  segment?: Segment;
  county?: string;
  status?: 'active' | 'blocked';
  sort?: CustomerSort;
  search?: string;
  page?: number;
  perPage?: number;
}

export interface CustomerAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  apartment: string;
  street: string;
  city: string;
  county: string;
  isDefault: boolean;
}

export interface CustomerOrder {
  orderNo: string;
  status: string;
  paymentStatus: string;
  paymentMethod: 'mpesa' | 'card' | 'cod';
  total: number;
  refunded: number;
  createdAt: string;
}

export interface CustomerDetail extends CustomerRow {
  firstName: string;
  lastName: string;
  avatarUrl: string;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  notes: string;
  marketing: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  averageOrder: number;
  currency: string;
  addresses: CustomerAddress[];
  profileAddress: string;
  orderList: CustomerOrder[];
}

export const customersApi = {
  list: (q: CustomerListQuery) => data(client.get<CustomerList>('admin/customers', { params: q })),
  get: (id: string) => data(client.get<CustomerDetail>(`admin/customers/${id}`)),
  update: (id: string, body: { notes?: string; marketing?: boolean }) =>
    data(client.patch<CustomerDetail>(`admin/customers/${id}`, body)),
  block: (id: string, reason: string) => data(client.post<CustomerDetail>(`admin/customers/${id}/block`, { reason })),
  unblock: (id: string) => data(client.post<CustomerDetail>(`admin/customers/${id}/unblock`)),
  message: (id: string, body: { channel: 'sms' | 'email'; subject?: string; body: string }) =>
    data(client.post<{ ok: true; to: string }>(`admin/customers/${id}/message`, body)),
};
