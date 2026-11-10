import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronRight, Clock, Download, Minus, PackageCheck, RefreshCw, Undo2 } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { adminClient as client, data } from '../api';
import { useAdmin } from '../auth';
import { ksh, kshCompact, stockState } from '../data';
import { AreaChart, BarList, Sparkline, TableToggle } from '../charts';
import { useProducts } from '../catalog';
import { Card, PageHeader, StatusBadge, Table, btn, td, th } from '../ui';

/** GET /admin/dashboard — sections the role can't see come back null. */
interface Metric { value: number; previous: number; change: number | null }
interface DashboardData {
  currency: string;
  timeZone: string;
  sales: {
    from: string;
    to: string;
    revenue: Metric;
    orders: Metric;
    averageOrder: Metric;
    returnRate: Metric;
    awaitingPayment: number;
    byDay: { date: string; revenue: number; orders: number; averageOrder: number; returns: number }[];
    categories: { label: string; value: number }[];
  } | null;
  attention: { toPack: number | null; awaitingPayment: number | null; newReturns: number | null };
  recentOrders: { orderNo: string; createdAt: string; customer: string; stage: string; paymentStatus: string; booking: boolean; total: number }[] | null;
}

const dayLabel = (ymd: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(`${ymd}T12:00:00Z`));

/**
 * KPI card. `change` is % (or points for rates); null = nothing to compare with.
 * `goodWhenUp` false for things like the return rate.
 */
function Kpi({ label, value, change, unit = '%', series, goodWhenUp = true, compareText }: {
  label: string; value: string; change: number | null; unit?: string; series: number[]; goodWhenUp?: boolean; compareText: string;
}) {
  const up = (change ?? 0) >= 0;
  const good = change === null || change === 0 ? null : up === goodWhenUp;
  return (
    <div className="rounded-xl border border-[#EAECF0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
      <p className="text-sm font-medium text-[#475467]">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-3xl font-semibold text-[#101828] tabular-nums">{value}</p>
          {change === null ? (
            <p className="mt-2 text-sm text-[#667085]">No data for the {compareText} before</p>
          ) : (
            <p className={`mt-2 flex items-center gap-1 text-sm font-medium ${good === null ? 'text-[#475467]' : good ? 'text-[#067647]' : 'text-[#B42318]'}`}>
              {change === 0 ? <Minus size={16} /> : up ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
              {Math.abs(change)}{unit} <span className="font-normal text-[#475467]">vs {compareText} before</span>
            </p>
          )}
        </div>
        {series.some((v) => v > 0) && <Sparkline values={series} up={good !== false} />}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, can } = useAdmin();
  const [range, setRange] = useState<7 | 14>(14);
  const [revTable, setRevTable] = useState(false);
  const [catTable, setCatTable] = useState(false);
  const [d, setD] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    data(client.get<DashboardData>('admin/dashboard'))
      .then(setD)
      .catch((e) => setError(apiErrorMessage(e, 'Couldn’t load the dashboard.')))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  // Live catalog data, only for roles that can read products / inventory.
  const { products } = useProducts(can('inventory') || can('products'));
  const lowStock = products.filter((p) => p.type === 'physical' && p.status !== 'archived' && stockState(p) !== 'in').sort((a, b) => a.stock - b.stock);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const s = d?.sales ?? null;
  const days = s?.byDay ?? [];
  const rev = days.slice(-range).map((x) => ({ label: dayLabel(x.date), value: x.revenue }));
  const revTotal = rev.reduce((t, x) => t + x.value, 0);
  const a = d?.attention;

  const exportCsv = () => {
    if (!s) return;
    const rows = [['Date', 'Revenue', 'Paid orders', 'Average order', 'Return requests'], ...s.byDay.map((x) => [x.date, x.revenue, x.orders, x.averageOrder, x.returns])];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `dashboard-${s.from}-to-${s.to}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        title={`${greeting}, ${user?.name.split(' ')[0] ?? ''}`}
        description={`Here’s what’s happening in your store · ${user?.roleName ?? ''}`}
        actions={
          <div className="flex gap-2">
            <button type="button" className={btn.ghost} onClick={load} disabled={loading} aria-label="Refresh"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
            {s && <button type="button" className={btn.secondary} onClick={exportCsv}><Download size={16} /> Export report</button>}
          </div>
        }
      />

      {error && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
          <span className="flex items-center gap-2"><AlertTriangle size={16} /> {error}</span>
          <button type="button" className={btn.secondary + ' h-9'} onClick={load}>Try again</button>
        </div>
      )}

      {!d && loading && (
        <div className="mb-6 grid gap-5 grid-cols-[repeat(auto-fit,minmax(240px,1fr))]" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-[132px] animate-pulse rounded-xl border border-[#EAECF0] bg-[#F9FAFB]" />)}
        </div>
      )}

      {s && (
        <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(240px,1fr))] mb-6">
          <Kpi label="Revenue (14 days)" value={kshCompact(s.revenue.value)} change={s.revenue.change} series={days.map((x) => x.revenue)} compareText="14 days" />
          <Kpi label="Paid orders (14 days)" value={s.orders.value.toLocaleString('en-GB')} change={s.orders.change} series={days.map((x) => x.orders)} compareText="14 days" />
          <Kpi label="Average order value" value={ksh(s.averageOrder.value)} change={s.averageOrder.change} series={days.map((x) => x.averageOrder)} compareText="14 days" />
          <Kpi label="Return rate" value={`${s.returnRate.value}%`} change={s.returnRate.change} unit=" pts" goodWhenUp={false} series={days.map((x) => x.returns)} compareText="14 days" />
        </div>
      )}

      {/* Needs attention */}
      {a && (
        <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(220px,1fr))] mb-6">
          {a.toPack !== null && <AttentionTile to="/orders?status=to_pack" icon={<PackageCheck size={20} />} count={a.toPack} label="Paid orders to pack" tone="brand" />}
          {a.awaitingPayment !== null && <AttentionTile to="/orders?status=pending" icon={<Clock size={20} />} count={a.awaitingPayment} label="Awaiting payment" tone="amber" />}
          {can('inventory') && <AttentionTile to="/inventory?filter=low" icon={<AlertTriangle size={20} />} count={lowStock.length} label="Low or out of stock" tone="red" />}
          {a.newReturns !== null && <AttentionTile to="/returns?status=requested" icon={<Undo2 size={20} />} count={a.newReturns} label="New return requests" tone="orange" />}
        </div>
      )}

      {s && (
        <div className="grid grid-cols-1 gap-5 wide:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] mb-6">
          <Card
            title="Revenue"
            description={`${ksh(revTotal)} received in the last ${range} days`}
            actions={
              <div className="flex flex-wrap items-center gap-3">
                <TableToggle showTable={revTable} onToggle={() => setRevTable((v) => !v)} />
                <div className="flex rounded-lg border border-[#D0D5DD] overflow-hidden text-sm font-semibold" role="group" aria-label="Date range">
                  {([7, 14] as const).map((r) => (
                    <button key={r} type="button" onClick={() => setRange(r)} aria-pressed={range === r} className={`px-3 h-9 ${range === r ? 'bg-[#F9FAFB] text-[#101828]' : 'bg-white text-[#475467] hover:bg-[#F9FAFB]'} ${r === 14 ? 'border-l border-[#D0D5DD]' : ''}`}>
                      {r} days
                    </button>
                  ))}
                </div>
              </div>
            }
          >
            <AreaChart data={rev} format={ksh} formatAxis={(n) => (n >= 1e6 ? `${Math.round(n / 1e5) / 10}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n))} showTable={revTable} valueLabel="Revenue" />
            {revTotal === 0 && <p className="mt-2 text-sm text-[#667085]">No payments received in this period yet. Revenue counts paid orders and delivered cash-on-delivery orders.</p>}
          </Card>
          <Card title="Sales by category" description="Top categories, last 30 days" actions={s.categories.length ? <TableToggle showTable={catTable} onToggle={() => setCatTable((v) => !v)} /> : undefined}>
            {s.categories.length
              ? <BarList data={s.categories} format={kshCompact} showTable={catTable} valueLabel="Sales" />
              : <p className="py-8 text-center text-sm text-[#667085]">No sales in the last 30 days.</p>}
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 wide:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {d?.recentOrders && (
          <Card title="Recent orders" padded={false} actions={<Link to="/orders" className="text-sm font-semibold text-brand-700 hover:text-brand-800">View all</Link>}>
            {d.recentOrders.length ? (
              <Table head={<><th className={th}>Order</th><th className={th}>Customer</th><th className={th}>Status</th><th className={th + ' text-right'}>Total</th></>}>
                {d.recentOrders.map((o) => (
                  <tr key={o.orderNo} className="hover:bg-[#F9FAFB]">
                    <td className={td}>
                      <Link to={`/orders/${encodeURIComponent(o.orderNo)}`} className="font-semibold text-[#101828] hover:text-brand-700">{o.orderNo}</Link>
                      <p className="text-xs">{new Date(o.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{o.booking ? ' · booking' : ''}</p>
                    </td>
                    <td className={td}>{o.customer}</td>
                    <td className={td}>{o.stage === 'to_pack' ? <StatusBadge status="paid" /> : <StatusBadge status={o.stage} />}</td>
                    <td className={td + ' text-right font-medium text-[#101828] tabular-nums'}>{ksh(o.total)}</td>
                  </tr>
                ))}
              </Table>
            ) : <p className="px-5 py-8 text-center text-sm text-[#667085]">No orders yet.</p>}
          </Card>
        )}
        {can('inventory') && (
          <Card title="Low stock" padded={false} actions={<Link to="/inventory?filter=low" className="text-sm font-semibold text-brand-700 hover:text-brand-800">Manage</Link>}>
            {lowStock.length ? (
              <ul className="divide-y divide-[#EAECF0]">
                {lowStock.slice(0, 6).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                    {p.image ? <img src={p.image} alt="" className="w-10 h-10 rounded-lg object-contain bg-[#F9FAFB] border border-[#EAECF0]" /> : <span className="w-10 h-10 rounded-lg bg-[#F2F4F7] border border-[#EAECF0]" aria-hidden />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#101828] truncate">{p.name}</p>
                      <p className="text-xs text-[#667085]">{p.sku}</p>
                    </div>
                    <p className={`text-sm font-semibold tabular-nums ${p.stock === 0 ? 'text-[#B42318]' : 'text-[#B54708]'}`}>{p.stock} left</p>
                  </li>
                ))}
              </ul>
            ) : <p className="px-5 py-8 text-center text-sm text-[#667085]">Everything is well stocked.</p>}
          </Card>
        )}
        {!can('orders') && can('products') && (
          <Card title="Top selling products" padded={false} actions={<Link to="/products" className="text-sm font-semibold text-brand-700">View all</Link>}>
            <ul className="divide-y divide-[#EAECF0]">
              {[...products].sort((x, y) => y.sold - x.sold).slice(0, 6).map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                  {p.image ? <img src={p.image} alt="" className="w-10 h-10 rounded-lg object-contain bg-[#F9FAFB] border border-[#EAECF0]" /> : <span className="w-10 h-10 rounded-lg bg-[#F2F4F7] border border-[#EAECF0]" aria-hidden />}
                  <p className="flex-1 min-w-0 text-sm font-medium text-[#101828] truncate">{p.name}</p>
                  <p className="text-sm text-[#475467] tabular-nums">{p.sold} sold</p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

const toneCls = {
  brand: 'bg-brand-50 text-brand-700',
  amber: 'bg-[#FFFAEB] text-[#B54708]',
  red: 'bg-[#FEF3F2] text-[#B42318]',
  orange: 'bg-accent-50 text-accent-700',
};

function AttentionTile({ to, icon, count, label, tone }: { to: string; icon: React.ReactNode; count: number; label: string; tone: keyof typeof toneCls }) {
  return (
    <Link to={to} className="group flex items-center gap-4 rounded-xl border border-[#EAECF0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:border-brand-200 hover:shadow-md transition">
      <span className={`flex items-center justify-center w-11 h-11 rounded-lg ${toneCls[tone]}`}>{icon}</span>
      <span className="flex-1">
        <span className="block text-2xl font-semibold text-[#101828] tabular-nums">{count}</span>
        <span className="block text-sm text-[#475467]">{label}</span>
      </span>
      <ChevronRight size={18} className="text-[#98A2B3] group-hover:text-brand-700" />
    </Link>
  );
}
