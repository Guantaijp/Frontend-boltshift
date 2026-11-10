import { adminClient as client, data } from './api';

export type VoucherType = 'percent' | 'fixed' | 'shipping';
export type VoucherScope = 'all' | 'categories' | 'new_customers' | 'customer';
export type VoucherState = 'live' | 'scheduled' | 'expired' | 'used_up' | 'disabled';

/** A voucher as returned by GET /api/admin/vouchers. */
export interface Voucher {
  id: number;
  code: string;
  type: VoucherType;
  value: number;
  maxDiscount: number | null;
  minSpend: number;
  /** YYYY-MM-DD, inclusive, Kenya time */
  startsOn: string;
  endsOn: string;
  usageLimit: number | null;
  perCustomer: number | null;
  usedCount: number;
  scope: VoucherScope;
  categoryIds: number[];
  customerEmail: string | null;
  note: string;
  active: boolean;
  /** Worked out on the server from today's date. */
  state: VoucherState;
  description: string;
  appliesTo: string;
  createdAt: string;
}

export type VoucherInput = Partial<Pick<Voucher,
  'code' | 'type' | 'value' | 'maxDiscount' | 'minSpend' | 'startsOn' | 'endsOn' | 'usageLimit' |
  'perCustomer' | 'scope' | 'categoryIds' | 'customerEmail' | 'note' | 'active'>>;

export const vouchersApi = {
  list: () => data(client.get<Voucher[]>('admin/vouchers')),
  create: (body: VoucherInput) => data(client.post<Voucher>('admin/vouchers', body)),
  update: (id: number, body: VoucherInput) => data(client.patch<Voucher>(`admin/vouchers/${id}`, body)),
  remove: (id: number) => data(client.delete<{ deleted: boolean }>(`admin/vouchers/${id}`)),
};
