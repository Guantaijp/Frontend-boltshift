// Sample data for Customers, Payments, Marketing, Content, Staff, Settings.
// Replace with API calls when integrating.
import { adminOrders, orderTotal } from './data';

// ---------- Customers ----------
export type CustomerStatus = 'active' | 'blocked';
export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  county: string;
  joined: string;
  orders: number;
  spent: number;
  lastOrder: string;
  status: CustomerStatus;
  segment: 'New' | 'Returning' | 'VIP' | 'At risk';
  marketing: boolean;
  notes: string;
}

const people = [
  ['Evelyne Atieno', 'Nairobi'], ['Paul Muindi', 'Machakos'], ['Marion Ngayi', 'Kisumu'], ['James Kiprop', 'Uasin Gishu'],
  ['Grace Njeri', 'Kiambu'], ['Samuel Odhiambo', 'Mombasa'], ['Lucy Wambui', 'Nairobi'], ['Daniel Mwangi', 'Nakuru'],
  ['Mercy Chebet', 'Kericho'], ['Brian Kiptoo', 'Nairobi'], ['Esther Akinyi', 'Kisumu'], ['Joseph Kariuki', 'Nyeri'],
  ['Ann Mueni', 'Machakos'], ['Victor Ochieng', 'Mombasa'], ['Sharon Wairimu', 'Kiambu'], ['Collins Kibet', 'Nairobi'],
  ['Purity Nyambura', 'Murang’a'], ['Dennis Omondi', 'Kisumu'], ['Faith Jeptoo', 'Uasin Gishu'], ['Kevin Maina', 'Nairobi'],
];

export const customers: Customer[] = people.map(([name, county], i) => {
  const orders = [12, 4, 7, 1, 23, 3, 9, 2, 0, 15, 5, 1, 8, 2, 31, 6, 1, 3, 11, 0][i];
  const spent = orders * [3200, 4100, 2800, 5600, 3900][i % 5];
  return {
    id: `c${100 + i}`,
    name,
    email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@gmail.com',
    phone: `+254 7${String(10 + i * 3).padStart(2, '0')} ${String(100 + i * 37).slice(0, 3)} ${String(400 + i * 21).slice(0, 3)}`,
    county,
    joined: `${(i % 27) + 1} ${['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Oct'][i % 6]} 2026`,
    orders,
    spent,
    lastOrder: orders ? `${(i % 9) + 1} Nov 2026` : '—',
    status: i === 13 ? 'blocked' : 'active',
    segment: orders >= 15 ? 'VIP' : orders === 0 ? 'At risk' : orders <= 1 ? 'New' : 'Returning',
    marketing: i % 3 !== 0,
    notes: i === 13 ? 'Blocked after 3 chargebacks. Review before unblocking.' : '',
  };
});

/** Orders for a customer — sample: reuse store orders by index. */
export const customerOrders = (c: Customer) => adminOrders.slice(0, Math.min(c.orders, 6)).map((o) => ({ ...o, customer: { ...o.customer, name: c.name } }));

// ---------- Payments ----------
export type TxStatus = 'completed' | 'pending' | 'failed' | 'refunded' | 'unmatched';
export interface Transaction {
  id: string;
  date: string;
  method: 'M-Pesa' | 'Card';
  ref: string;
  payer: string;
  phone: string;
  amount: number;
  fee: number;
  orderNumber?: string;
  orderId?: string;
  status: TxStatus;
}

export const transactions: Transaction[] = [
  ...adminOrders.slice(0, 22).map((o, i): Transaction => ({
    id: `tx${500 + i}`,
    date: o.date,
    method: o.payment.method,
    ref: o.payment.ref,
    payer: o.customer.name,
    phone: o.customer.phone,
    amount: orderTotal(o),
    fee: Math.round(orderTotal(o) * (o.payment.method === 'Card' ? 0.029 : 0.005)),
    orderNumber: o.number,
    orderId: o.id,
    status: o.payment.status === 'paid' ? 'completed' : o.payment.status === 'pending' ? 'pending' : o.payment.status === 'refunded' ? 'refunded' : 'failed',
  })),
  // M-Pesa payments that arrived without a matching order (reconciliation)
  { id: 'tx900', date: '9 Nov 2026, 11:42', method: 'M-Pesa', ref: 'SKJ8H2LQ4P', payer: 'Ann Mueni', phone: '+254 731 544 589', amount: 24434, fee: 122, status: 'unmatched' },
  { id: 'tx901', date: '8 Nov 2026, 19:05', method: 'M-Pesa', ref: 'SKH3K9TR2M', payer: 'Collins Kibet', phone: '+254 755 692 715', amount: 3999, fee: 20, status: 'unmatched' },
  { id: 'tx902', date: '7 Nov 2026, 08:17', method: 'M-Pesa', ref: 'SKG7P1WE8Z', payer: 'Unknown', phone: '+254 700 112 233', amount: 1500, fee: 8, status: 'unmatched' },
];

export type RefundStatus = 'requested' | 'approved' | 'paid' | 'declined';
export interface Refund {
  id: string;
  date: string;
  orderNumber: string;
  orderId: string;
  customer: string;
  amount: number;
  method: 'M-Pesa' | 'Card' | 'Voucher';
  reason: string;
  requestedBy: string;
  status: RefundStatus;
}

export const refunds: Refund[] = [
  { id: 'RF-3021', date: '9 Nov 2026', orderNumber: adminOrders[3].number, orderId: adminOrders[3].id, customer: adminOrders[3].customer.name, amount: 24434, method: 'M-Pesa', reason: 'Return RET-20874 — damaged item', requestedBy: 'Faith Achieng', status: 'requested' },
  { id: 'RF-3020', date: '9 Nov 2026', orderNumber: adminOrders[9].number, orderId: adminOrders[9].id, customer: adminOrders[9].customer.name, amount: 12999, method: 'M-Pesa', reason: 'Order cancelled — out of stock', requestedBy: 'Mary Wanjiku', status: 'requested' },
  { id: 'RF-3019', date: '8 Nov 2026', orderNumber: adminOrders[10].number, orderId: adminOrders[10].id, customer: adminOrders[10].customer.name, amount: 3999, method: 'Voucher', reason: 'Return RET-20876 — changed mind', requestedBy: 'Kevin Mutua', status: 'approved' },
  { id: 'RF-3018', date: '6 Nov 2026', orderNumber: adminOrders[21].number, orderId: adminOrders[21].id, customer: adminOrders[21].customer.name, amount: 45999, method: 'Card', reason: 'Wrong item delivered', requestedBy: 'Faith Achieng', status: 'paid' },
  { id: 'RF-3017', date: '4 Nov 2026', orderNumber: adminOrders[30].number, orderId: adminOrders[30].id, customer: adminOrders[30].customer.name, amount: 2499, method: 'M-Pesa', reason: 'Late delivery goodwill', requestedBy: 'Kevin Mutua', status: 'declined' },
];

// ---------- Marketing ----------
