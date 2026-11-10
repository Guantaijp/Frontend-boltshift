// Sample data for the admin UI. Replace with API calls when integrating.
import { categories as storeCategories, products as storeProducts } from '../data/mock';
import { currencySymbol, formatMoney } from '../config/store';

/** Money in the store's currency (Settings → Store → Currency), e.g. "KSh 1,250". */
export const ksh = (n: number) => formatMoney(n);
export const kshCompact = (n: number) => {
  const sym = currencySymbol();
  return n >= 1_000_000 ? `${sym} ${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${sym} ${(n / 1000).toFixed(0)}K` : `${sym} ${n}`;
};

// ---------- Roles & permissions ----------
export type Role = 'super_admin' | 'store_manager' | 'catalog_manager' | 'order_agent' | 'support_agent' | 'marketing' | 'finance';
export type Area =
  | 'dashboard' | 'products' | 'categories' | 'inventory' | 'orders' | 'returns'
  | 'customers' | 'payments' | 'marketing' | 'reports' | 'staff' | 'settings' | 'content' | 'sellers';

export const areaLabels: Record<Area, string> = {
  dashboard: 'Dashboard', products: 'Products', categories: 'Categories', inventory: 'Inventory', orders: 'Orders',
  returns: 'Returns', customers: 'Customers', payments: 'Payments', marketing: 'Marketing', reports: 'Reports',
  staff: 'Staff & Roles', settings: 'Settings', content: 'Content', sellers: 'Sellers',
};
export type Level = 'none' | 'view' | 'edit';

export const roleLabels: Record<Role, string> = {
  super_admin: 'Super Admin',
  store_manager: 'Store Manager',
  catalog_manager: 'Catalog Manager',
  order_agent: 'Order Agent',
  support_agent: 'Support Agent',
  marketing: 'Marketing',
  finance: 'Finance',
};

// The permission matrix itself lives in the database (backend/src/auth/permissions.ts
// has the defaults) and is edited on the Staff & Roles page.

/** The signed-in staff member, as returned by the API. */
export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleName: string;
  initials: string;
  permissions: Record<Area, Level>;
  twoFactorEnabled: boolean;
}

// ---------- Catalog ----------
// Products, categories and stock come from the API (see ./catalog.ts).

export type ProductStatus = 'active' | 'draft' | 'archived';

/** A product row as returned by GET /api/admin/products. */
/** physical = shipped goods; service = booked by appointment; stay = booked by the night (BnB, rental). */
export type ProductType = 'physical' | 'service' | 'stay';

export interface AdminProduct {
  id: number;
  name: string;
  /** "service" (by appointment) and "stay" (by the night) are booked: no stock or shipping. */
  type: ProductType;
  sku: string;
  /** Main image URL, or '' */
  image: string;
  categoryId: number | null;
  /** Category name, or "Uncategorised" */
  category: string;
  brand: string;
  /** Marketplace seller (null = sold by the store itself). */
  sellerId: number | null;
  price: number;
  salePrice: number | null;
  /** Cost per unit (staff only), or null if not entered. */
  cost: number | null;
  stock: number;
  lowStockAt: number;
  status: ProductStatus;
  sold: number;
  /** Stock is managed per variant in the product form. */
  hasVariants: boolean;
  /** ISO timestamp */
  updated: string;
}

/** Services and stays are booked, not stocked. */
export const isBookable = (t: ProductType | undefined) => t === 'service' || t === 'stay';

/** Services and stays aren't stocked, so they never count as low or out. */
export const stockState = (p: { stock: number; lowStockAt: number; type?: ProductType }) =>
  isBookable(p.type) ? 'in' : p.stock === 0 ? 'out' : p.stock <= p.lowStockAt ? 'low' : 'in';

/** "9 Nov 2026" */
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Sample products for screens that aren't connected to the API yet (Orders, Reports).
 * TODO(backend): remove once orders come from the API.
 */
const sampleBrands = ['Generic', 'Dior', 'TEVISE', 'Nike', 'Sony', 'Apple', 'HP', 'Ramtons', 'Adidas', 'Pandora', 'Zara', 'Nature’s Way'];
export const adminProducts = Array.from({ length: 24 }, (_, i) => {
  const p = storeProducts[i % storeProducts.length];
  const variant = i >= storeProducts.length ? ` (${['Black', 'Blue', 'Large', 'Pack of 2'][i % 4]})` : '';
  return {
    id: 1000 + i,
    name: p.name + variant,
    sku: `BS-${String(p.category).slice(0, 3).toUpperCase()}-${String(1000 + i)}`,
    image: p.image,
    category: storeCategories.find((c) => c.slug === p.category)?.name ?? 'Uncategorised',
    brand: sampleBrands[i % sampleBrands.length],
    price: p.oldPrice ?? p.price,
    salePrice: p.oldPrice ? p.price : undefined,
    stock: [42, 3, 0, 18, 7, 120, 2, 55, 0, 9, 31, 4, 64, 1, 22, 0, 13, 88, 5, 36, 0, 17, 6, 49][i],
    status: (i % 9 === 4 ? 'draft' : i % 11 === 10 ? 'archived' : 'active') as ProductStatus,
    sold: [214, 88, 301, 45, 120, 512, 76, 33, 19, 140, 61, 230, 98, 12, 77, 54, 160, 205, 39, 81, 7, 66, 150, 92][i],
  };
});

// ---------- Orders ----------
export type OrderStatus = 'pending' | 'paid' | 'packed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
export const orderStatuses: OrderStatus[] = ['pending', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'];

export interface AdminOrderLine { productId: number; name: string; image: string; sku: string; qty: number; price: number }
export interface AdminOrder {
  id: string;
  number: string;
  date: string;
  customer: { name: string; email: string; phone: string; orders: number };
  lines: AdminOrderLine[];
  shipping: number;
  discount: number;
  status: OrderStatus;
  payment: { method: 'M-Pesa' | 'Card'; ref: string; status: 'paid' | 'pending' | 'failed' | 'refunded' };
  delivery: { method: string; address: string; county: string; tracking?: string };
}

const customers = [
  ['Evelyne Atieno', 'evelyne@gmail.com', '+254 711 223 344'],
  ['Paul Muindi', 'paul.m@yahoo.com', '+254 722 334 455'],
  ['Marion Ngayi', 'marion@gmail.com', '+254 733 445 566'],
  ['James Kiprop', 'jkiprop@gmail.com', '+254 701 556 677'],
  ['Grace Njeri', 'gnjeri@outlook.com', '+254 712 667 788'],
  ['Samuel Odhiambo', 'sam.o@gmail.com', '+254 798 778 899'],
  ['Lucy Wambui', 'lucyw@gmail.com', '+254 745 889 900'],
  ['Daniel Mwangi', 'dmwangi@gmail.com', '+254 723 990 011'],
];
const statusCycle: OrderStatus[] = ['pending', 'paid', 'paid', 'packed', 'shipped', 'shipped', 'delivered', 'delivered', 'delivered', 'cancelled', 'refunded'];
const counties = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu', 'Eldoret', 'Machakos', 'Meru'];

export const adminOrders: AdminOrder[] = Array.from({ length: 36 }, (_, i) => {
  const c = customers[i % customers.length];
  const n = (i % 3) + 1;
  const lines = Array.from({ length: n }, (_, j) => {
    const p = adminProducts[(i * 3 + j * 5) % adminProducts.length];
    return { productId: p.id, name: p.name, image: p.image, sku: p.sku, qty: ((i + j) % 2) + 1, price: p.salePrice ?? p.price };
  });
  const status = statusCycle[i % statusCycle.length];
  const day = 9 - Math.floor(i / 5);
  return {
    id: `o${1000 + 36 - i}`,
    number: `ODR-${String(231 - i).padStart(10, '0')}`,
    date: `${day > 0 ? day : day + 31} ${day > 0 ? 'Nov' : 'Oct'} 2026, ${String(8 + (i % 12)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`,
    customer: { name: c[0], email: c[1], phone: c[2], orders: (i % 7) + 1 },
    lines,
    shipping: [0, 500, 1000][i % 3],
    discount: i % 4 === 0 ? 500 : 0,
    status,
    payment: {
      method: i % 4 === 3 ? 'Card' : 'M-Pesa',
      ref: i % 4 === 3 ? `CH_${(948213 + i * 17).toString(36).toUpperCase()}` : `SK${(7350000 + i * 913).toString(36).toUpperCase()}`,
      status: status === 'pending' ? 'pending' : status === 'refunded' ? 'refunded' : status === 'cancelled' ? 'failed' : 'paid',
    },
    delivery: {
      method: ['Free Shipping (5-7 days)', 'Standard Shipping (3-5 days)', 'Express Shipping (1-2 days)'][i % 3],
      address: `${['Kenyatta Ave', 'Moi Ave', 'Ngong Rd', 'Thika Rd', 'Waiyaki Way'][i % 5]}, Bldg ${(i % 20) + 1}`,
      county: counties[i % counties.length],
      tracking: ['shipped', 'delivered'].includes(status) ? `BSX-${88200 + i}-KE` : undefined,
    },
  };
});

export const orderSubtotal = (o: AdminOrder) => o.lines.reduce((s, l) => s + l.qty * l.price, 0);
export const orderTotal = (o: AdminOrder) => orderSubtotal(o) + o.shipping - o.discount;

// ---------- Returns ----------
export type ReturnStatus = 'requested' | 'approved' | 'picked_up' | 'inspected' | 'refunded' | 'rejected';
export interface AdminReturn {
  id: string;
  orderId: string;
  orderNumber: string;
  customer: string;
  date: string;
  items: { name: string; image: string; qty: number; price: number }[];
  reason: string;
  note: string;
  refundMethod: 'M-Pesa' | 'Voucher';
  status: ReturnStatus;
}

const reasons = ['Item is damaged or defective', 'Wrong item delivered', 'Item doesn’t match description', 'Wrong size or fit', 'Changed my mind'];
const returnStatuses: ReturnStatus[] = ['requested', 'requested', 'approved', 'picked_up', 'inspected', 'refunded', 'rejected', 'requested', 'refunded'];

export const adminReturns: AdminReturn[] = returnStatuses.map((status, i) => {
  const o = adminOrders.filter((x) => x.status === 'delivered' || x.status === 'refunded')[i % 12] ?? adminOrders[i];
  return {
    id: `RET-${20871 + i}`,
    orderId: o.id,
    orderNumber: o.number,
    customer: o.customer.name,
    date: `${9 - i > 0 ? 9 - i : 30} ${9 - i > 0 ? 'Nov' : 'Oct'} 2026`,
    items: o.lines.slice(0, 1).map((l) => ({ name: l.name, image: l.image, qty: 1, price: l.price })),
    reason: reasons[i % reasons.length],
    note: i % 2 ? 'The screen has a crack on the left corner, noticed when unboxing.' : 'Please collect from reception, I am available after 5pm.',
    refundMethod: i % 3 === 0 ? 'Voucher' : 'M-Pesa',
    status,
  };
});

// ---------- Dashboard ----------
export const revenueByDay = [
  { label: '27 Oct', value: 182000 }, { label: '28 Oct', value: 214500 }, { label: '29 Oct', value: 198200 },
  { label: '30 Oct', value: 256900 }, { label: '31 Oct', value: 301400 }, { label: '1 Nov', value: 288700 },
  { label: '2 Nov', value: 241300 }, { label: '3 Nov', value: 233800 }, { label: '4 Nov', value: 262100 },
  { label: '5 Nov', value: 279500 }, { label: '6 Nov', value: 318200 }, { label: '7 Nov', value: 352600 },
  { label: '8 Nov', value: 337900 }, { label: '9 Nov', value: 296400 },
];

export const salesByCategory = [
  { label: 'Mobile', value: 1248000 },
  { label: 'Laptop', value: 986500 },
  { label: 'Home & Living', value: 642300 },
  { label: 'Watches', value: 418900 },
  { label: 'Women Clothes', value: 301200 },
  { label: 'Men Clothes', value: 254800 },
];
