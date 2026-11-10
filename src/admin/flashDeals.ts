import { adminClient as client, data } from './api';
import type { ProductStatus } from './data';

export type DealState = 'scheduled' | 'live' | 'ended';

export interface FlashDealItem {
  productId: number;
  name: string;
  sku: string;
  image: string;
  stock: number;
  productStatus: ProductStatus;
  /** Current selling price (sale price if on sale). */
  price: number;
  dealPrice: number;
  discountPercent: number;
  unitsCap: number;
  unitsSold: number;
}

/** A flash deal as returned by GET /api/admin/flash-deals. */
export interface FlashDeal {
  id: number;
  title: string;
  /** ISO instants, for countdowns. */
  startsAt: string;
  endsAt: string;
  /** Kenya time, "YYYY-MM-DDTHH:mm", for display and the form. */
  startsLocal: string;
  endsLocal: string;
  state: DealState;
  items: FlashDealItem[];
  unitsSold: number;
  unitsCap: number;
}

export interface FlashDealInput {
  title: string;
  startsLocal: string;
  endsLocal: string;
  items: { productId: number; discountPercent: number; unitsCap: number }[];
}

export const flashDealsApi = {
  list: () => data(client.get<FlashDeal[]>('admin/flash-deals')),
  create: (body: FlashDealInput) => data(client.post<FlashDeal>('admin/flash-deals', body)),
  update: (id: number, body: FlashDealInput) => data(client.put<FlashDeal>(`admin/flash-deals/${id}`, body)),
  remove: (id: number) => data(client.delete<{ deleted: boolean }>(`admin/flash-deals/${id}`)),
};

/** State from the real clock (re-evaluated every second by the countdown). */
export const stateAt = (d: Pick<FlashDeal, 'startsAt' | 'endsAt'>, now = Date.now()): DealState =>
  now < Date.parse(d.startsAt) ? 'scheduled' : now >= Date.parse(d.endsAt) ? 'ended' : 'live';

/** Kenya-time "YYYY-MM-DDTHH:mm" for a moment `ms`. */
export const kenyaLocal = (ms: number) => new Date(ms + 3 * 3_600_000).toISOString().slice(0, 16);
/** Kenya-time "YYYY-MM-DDTHH:mm" → epoch ms. */
export const fromKenyaLocal = (local: string) => Date.parse(`${local}:00+03:00`);
