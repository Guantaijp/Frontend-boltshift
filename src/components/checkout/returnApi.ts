import { getRequest, postRequest } from '../../config/axiosConfig';

export type ReturnStatus = 'requested' | 'approved' | 'picked_up' | 'inspected' | 'refunded' | 'rejected' | 'cancelled';
export type RefundRoute = 'original' | 'voucher';

/** A return as the shopper sees it. */
export interface ShopperReturn {
  id: number;
  returnNo: string;
  orderNo: string;
  status: ReturnStatus;
  reason: string;
  reasonLabel: string;
  details: string;
  photos: string[];
  refundRoute: RefundRoute;
  lines: { orderLineId: number; productId: number | null; name: string; sku: string; image: string; unitPrice: number; quantity: number }[];
  itemCount: number;
  itemsTotal: number;
  pickupDate: string | null;
  rejectReason: string;
  refundAmount: number | null;
  /** Store-credit voucher code, when refunded that way. */
  refundReference: string;
  createdAt: string;
  refundedAt: string | null;
}

export interface Returnable {
  orderNo: string;
  eligible: boolean;
  reason: string | null;
  deadline: string | null;
  windowDays: number;
  paymentMethod: 'mpesa' | 'card' | 'cod';
  reasons: Record<string, string>;
  lines: { orderLineId: number; productId: number | null; name: string; image: string; unitPrice: number; quantity: number; returnable: number }[];
  returns: ShopperReturn[];
}

const enc = encodeURIComponent;

export const returnApi = {
  returnable: (orderNo: string): Promise<Returnable> => getRequest(`orders/${enc(orderNo)}/returnable`),
  create: (orderNo: string, body: { lines: { orderLineId: number; quantity: number }[]; reason: string; details: string; photos: string[]; refundRoute: RefundRoute }): Promise<ShopperReturn> =>
    postRequest(`orders/${enc(orderNo)}/returns`, body),
  uploadPhoto: (file: File): Promise<{ url: string }> => {
    const form = new FormData();
    form.append('file', file);
    return postRequest('returns/photos', form);
  },
  mine: (): Promise<ShopperReturn[]> => getRequest('returns/mine'),
  cancel: (returnNo: string): Promise<ShopperReturn> => postRequest(`returns/${enc(returnNo)}/cancel`),
};

export const returnStatusLabel: Record<ReturnStatus, string> = {
  requested: 'Under review',
  approved: 'Approved — awaiting pickup',
  picked_up: 'Collected',
  inspected: 'Checked — refund on the way',
  refunded: 'Refunded',
  rejected: 'Not accepted',
  cancelled: 'Cancelled',
};
