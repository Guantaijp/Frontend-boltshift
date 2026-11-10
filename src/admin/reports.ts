import { adminClient as client, data } from './api';

export type ReportRange = '30d' | '90d' | '12m' | 'ytd';
export type Bucket = 'day' | 'week' | 'month';

interface Bar { label: string; value: number }

/** GET /api/admin/reports. Revenue = money received (paid, or delivered COD), net of refunds. */
export interface Report {
  range: ReportRange;
  bucket: Bucket;
  /** YYYY-MM-DD, first day included. */
  from: string;
  /** YYYY-MM-DD, day after the last one included. */
  to: string;
  timeZone: string;
  sales: {
    revenue: number;
    prevRevenue: number;
    orders: number;
    prevOrders: number;
    awaitingPayment: number;
    averageOrder: number;
    refunds: number;
    refundRate: number;
    byPeriod: { date: string; revenue: number; orders: number }[];
    byMethod: (Bar & { orders: number })[];
    byCounty: (Bar & { orders: number })[];
    countyCount: number;
  };
  products: {
    unitsSold: number;
    sales: number;
    activeProducts: number;
    unsold: number;
    best: ReportProduct | null;
    top: ReportProduct[];
    byCategory: (Bar & { units: number })[];
    slow: { id: number; name: string; image: string; stock: number; units: number }[];
  };
  customers: {
    newCustomers: number;
    prevNewCustomers: number;
    totalCustomers: number;
    optInRate: number;
    buyers: number;
    returningRate: number;
    lifetimeValue: number;
    byPeriod: { date: string; value: number }[];
    top: { key: string; userId: string | null; name: string; email: string; county: string; orders: number; spent: number }[];
  };
}

export interface ReportProduct { id: number | null; name: string; image: string; units: number; revenue: number }

export type InsightLink = 'none' | 'products' | 'inventory' | 'orders' | 'customers' | 'vouchers' | 'flash-deals' | 'homepage';

/** POST /api/admin/reports/ai/insights. The AI's read of the report; customer names and emails are never sent to it. */
export interface ReportInsights {
  headline: string;
  summary: string;
  findings: { tone: 'good' | 'warning' | 'bad' | 'info'; title: string; detail: string }[];
  actions: { title: string; detail: string; link: InsightLink }[];
  provider: string;
  model: string;
  generatedAt: string;
  cached: boolean;
}

export type ReportsAiStatus = { available: true; provider: string; model: string } | { available: false; reason: string };

export const reportsApi = {
  get: (range: ReportRange) => data(client.get<Report>('admin/reports', { params: { range } })),
  aiStatus: () => data(client.get<ReportsAiStatus>('admin/reports/ai/status')),
  insights: (range: ReportRange, fresh = false) => data(client.post<ReportInsights>('admin/reports/ai/insights', { range, fresh })),
};
