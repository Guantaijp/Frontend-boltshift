import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Download, Loader2, Package } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { useAdmin } from '../auth';
import { ksh, kshCompact } from '../data';
import { AreaChart, BarList, Point, TableToggle } from '../charts';
import { CsvColumn, dateStamp, downloadCsv } from '../csv';
import { Bucket, Report, ReportRange, reportsApi } from '../reports';
import { Card, EmptyRows, PageHeader, Select, Table, Tabs, btn, td, th } from '../ui';
import { ReportsAiPanel } from './ReportsAiPanel';

type Tab = 'sales' | 'products' | 'customers';

const RANGES: [ReportRange, string][] = [['30d', 'Last 30 days'], ['90d', 'Last 90 days'], ['12m', 'Last 12 months'], ['ytd', 'Year to date']];
const PREVIOUS: Record<ReportRange, string> = { '30d': 'previous 30 days', '90d': 'previous 13 weeks', '12m': 'previous 12 months', ytd: 'same period last year' };

const utc = (d: string) => new Date(`${d}T12:00:00Z`);
const fmtDay = (d: string, year = false) => utc(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }), timeZone: 'UTC' });
/** Chart label for one bucket. */
const bucketLabel = (d: string, b: Bucket) =>
  b === 'month' ? utc(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
    : b === 'week' ? `Week of ${fmtDay(d)}` : fmtDay(d);
const lastDay = (to: string) => { const x = utc(to); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); };
const pct = (r: number) => `${(r * 100).toFixed(r > 0 && r < 0.1 ? 1 : 0)}%`;
const axisMoney = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(Math.round(n)));

/** "+18.2% vs previous 12 months", or nothing to compare with. */
function change(cur: number, prev: number, range: ReportRange, what = 'sales') {
  if (!prev) return cur ? `No ${what} in the ${PREVIOUS[range]} to compare` : undefined;
  const d = ((cur - prev) / prev) * 100;
  return `${d >= 0 ? '+' : ''}${d.toFixed(1)}% vs ${PREVIOUS[range]}`;
}

function Kpis({ items }: { items: [string, string, string?][] }) {
  return (
    <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(200px,1fr))] mb-6">
      {items.map(([k, v, sub]) => (
        <div key={k} className="rounded-xl border border-[#EAECF0] bg-white p-5 min-w-0">
          <p className="text-sm text-[#475467]">{k}</p>
          <p className="mt-1 text-2xl font-semibold text-[#101828] tabular-nums truncate" title={v}>{v}</p>
          {sub && <p className="mt-1 text-xs text-[#667085]">{sub}</p>}
        </div>
      ))}
    </div>
  );
}

const Thumb = ({ src }: { src: string }) => src
  ? <img src={src} alt="" className="w-9 h-9 shrink-0 rounded-md object-contain bg-[#F9FAFB] border border-[#EAECF0]" />
  : <span className="flex items-center justify-center w-9 h-9 shrink-0 rounded-md bg-[#F9FAFB] border border-[#EAECF0] text-[#98A2B3]"><Package size={16} /></span>;

export default function Reports() {
  const { can } = useAdmin();
  const [tab, setTab] = useState<Tab>('sales');
  const [range, setRange] = useState<ReportRange>('12m');
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tables, setTables] = useState<Record<string, boolean>>({});
  const [attempt, setAttempt] = useState(0);
  const tog = (k: string) => setTables((t) => ({ ...t, [k]: !t[k] }));

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    reportsApi.get(range)
      .then((r) => { if (live) setReport(r); })
      .catch((e) => { if (live) setError(apiErrorMessage(e, 'Couldn’t load the report. Please try again.')); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [range, attempt]);

  const r = report;
  const revenueSeries: Point[] = r ? r.sales.byPeriod.map((p) => ({ label: bucketLabel(p.date, r.bucket), value: p.revenue })) : [];
  const customerSeries: Point[] = r ? r.customers.byPeriod.map((p) => ({ label: bucketLabel(p.date, r.bucket), value: p.value })) : [];

  const exportCsv = () => {
    if (!r) return;
    const name = (what: string) => `report-${what}-${r.range}-${dateStamp()}.csv`;
    if (tab === 'sales') {
      downloadCsv(name('sales'), r.sales.byPeriod, [
        [r.bucket === 'month' ? 'Month' : r.bucket === 'week' ? 'Week starting' : 'Day', (p) => p.date],
        ['Orders', (p) => p.orders],
        ['Revenue', (p) => p.revenue],
      ] as CsvColumn<Report['sales']['byPeriod'][number]>[]);
    } else if (tab === 'products') {
      downloadCsv(name('products'), r.products.top, [
        ['Rank', (p) => r.products.top.indexOf(p) + 1], ['Product', (p) => p.name], ['Units sold', (p) => p.units], ['Sales', (p) => p.revenue],
      ]);
    } else {
      downloadCsv(name('customers'), r.customers.top, [
        ['Customer', (c) => c.name], ['Email', (c) => c.email], ['County', (c) => c.county], ['Orders', (c) => c.orders], ['Spent', (c) => c.spent],
      ]);
    }
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description={r ? `Understand what’s selling, where, and to whom · ${fmtDay(r.from, true)} – ${fmtDay(lastDay(r.to), true)}` : 'Understand what’s selling, where, and to whom.'}
        actions={
          <>
            <Select label="Date range" value={range} onChange={(v) => setRange(v as ReportRange)} options={RANGES} />
            <button className={btn.secondary} onClick={exportCsv} disabled={!r || loading} title={`Download the ${tab} table for this period`}><Download size={16} /> Export CSV</button>
          </>
        }
      />
      <ReportsAiPanel range={range} rangeLabel={RANGES.find(([v]) => v === range)![1]} />
      <div className="mb-6"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'sales', label: 'Sales' }, { value: 'products', label: 'Products' }, { value: 'customers', label: 'Customers' }]} /></div>

      {error && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
          <span className="flex items-center gap-2"><AlertTriangle size={16} /> {error}</span>
          <button className={btn.secondary} onClick={() => setAttempt((a) => a + 1)}>Try again</button>
        </div>
      )}

      {!r ? (
        !error && <div className="flex justify-center py-24"><Loader2 className="animate-spin text-brand-700" /></div>
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity pointer-events-none' : 'transition-opacity'} aria-busy={loading}>
          {tab === 'sales' && (
            <>
              <Kpis items={[
                ['Revenue', kshCompact(r.sales.revenue), change(r.sales.revenue, r.sales.prevRevenue, r.range)],
                ['Orders', r.sales.orders.toLocaleString(), r.sales.awaitingPayment ? `+ ${r.sales.awaitingPayment.toLocaleString()} awaiting payment` : 'Paid or delivered'],
                ['Average order value', ksh(r.sales.averageOrder)],
                ['Refunds', ksh(r.sales.refunds), r.sales.refunds ? `${pct(r.sales.refundRate)} of takings` : undefined],
              ]} />
              <Card title={`Revenue by ${r.bucket}`} description="Money received, after refunds" className="mb-6" actions={<TableToggle showTable={!!tables.rev} onToggle={() => tog('rev')} />}>
                <AreaChart data={revenueSeries} format={ksh} formatAxis={axisMoney} showTable={!!tables.rev} valueLabel="Revenue" />
              </Card>
              <div className="grid grid-cols-1 gap-6 wide:grid-cols-2">
                <Card title="Revenue by payment method" actions={<TableToggle showTable={!!tables.pay} onToggle={() => tog('pay')} />}>
                  <BarList data={r.sales.byMethod} format={kshCompact} showTable={!!tables.pay} valueLabel="Revenue" shareOf="revenue" />
                </Card>
                <Card
                  title="Revenue by county"
                  description={r.sales.countyCount > 6 ? `Top 6 of ${r.sales.countyCount} counties` : 'Delivery county'}
                  actions={<TableToggle showTable={!!tables.county} onToggle={() => tog('county')} />}
                >
                  <BarList data={r.sales.byCounty} format={kshCompact} showTable={!!tables.county} valueLabel="Revenue" shareOf="top counties" />
                </Card>
              </div>
            </>
          )}

          {tab === 'products' && (
            <>
              <Kpis items={[
                ['Units sold', r.products.unitsSold.toLocaleString(), r.products.sales ? `${ksh(r.products.sales)} in sales after refunds` : undefined],
                ['Active products', r.products.activeProducts.toLocaleString()],
                ['Best seller', r.products.best ? r.products.best.name : '—', r.products.best ? `${r.products.best.units.toLocaleString()} sold · ${kshCompact(r.products.best.revenue)}` : 'No sales in this period'],
                ['Not sold in this period', r.products.unsold.toLocaleString(), r.products.activeProducts ? `${pct(r.products.unsold / r.products.activeProducts)} of active products` : undefined],
              ]} />
              <div className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] mb-6">
                <Card title="Top products by sales" padded={false}>
                  <Table
                    head={<><th className={th}>#</th><th className={th}>Product</th><th className={th + ' text-right'}>Units</th><th className={th + ' text-right'}>Sales</th></>}
                    empty={!r.products.top.length && <EmptyRows title="No products sold" message="Nothing was sold in this period. Try a longer date range." />}
                  >
                    {r.products.top.map((p, i) => (
                      <tr key={`${p.id}-${p.name}`} className="hover:bg-[#F9FAFB]">
                        <td className={td + ' tabular-nums'}>{i + 1}</td>
                        <td className={td}>
                          {p.id !== null && can('products') ? (
                            <Link to={`/products/${p.id}`} className="flex items-center gap-3 hover:text-brand-700"><Thumb src={p.image} /><span className="font-medium text-[#101828] line-clamp-1">{p.name}</span></Link>
                          ) : (
                            <span className="flex items-center gap-3"><Thumb src={p.image} /><span className="font-medium text-[#101828] line-clamp-1">{p.name}</span>{p.id === null && <span className="text-xs text-[#98A2B3] whitespace-nowrap">(deleted)</span>}</span>
                          )}
                        </td>
                        <td className={td + ' text-right tabular-nums'}>{p.units.toLocaleString()}</td>
                        <td className={td + ' text-right tabular-nums font-semibold text-[#101828] whitespace-nowrap'}>{ksh(p.revenue)}</td>
                      </tr>
                    ))}
                  </Table>
                </Card>
                <Card title="Sales by category" actions={<TableToggle showTable={!!tables.cat} onToggle={() => tog('cat')} />}>
                  <BarList data={r.products.byCategory} format={kshCompact} showTable={!!tables.cat} valueLabel="Sales" shareOf="product sales" />
                </Card>
              </div>
              <Card title="Slow movers" description="Active products with the fewest sales in this period — consider a promotion or price review." padded={false}>
                <Table
                  head={<><th className={th}>Product</th><th className={th + ' text-right'}>Units sold</th><th className={th + ' text-right'}>In stock</th>{can('marketing') && <th className={th} />}</>}
                  empty={!r.products.slow.length && <EmptyRows title="No active products" message="Publish products to see how they sell." />}
                >
                  {r.products.slow.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className={td}>
                        {can('products')
                          ? <Link to={`/products/${p.id}`} className="flex items-center gap-3 hover:text-brand-700"><Thumb src={p.image} /><span className="font-medium text-[#101828] line-clamp-1">{p.name}</span></Link>
                          : <span className="flex items-center gap-3"><Thumb src={p.image} /><span className="font-medium text-[#101828] line-clamp-1">{p.name}</span></span>}
                      </td>
                      <td className={td + ' text-right tabular-nums'}>{p.units.toLocaleString()}</td>
                      <td className={td + ' text-right tabular-nums'}>{p.stock.toLocaleString()}</td>
                      {can('marketing') && <td className={td + ' text-right'}><Link to="/marketing/flash-deals" className="text-sm font-semibold text-brand-700 whitespace-nowrap">Add to flash deal</Link></td>}
                    </tr>
                  ))}
                </Table>
              </Card>
            </>
          )}

          {tab === 'customers' && (
            <>
              <Kpis items={[
                ['New customers', r.customers.newCustomers.toLocaleString(), change(r.customers.newCustomers, r.customers.prevNewCustomers, r.range, 'sign-ups') ?? 'Accounts created'],
                ['Returning rate', r.customers.buyers ? pct(r.customers.returningRate) : '—', r.customers.buyers ? `of ${r.customers.buyers.toLocaleString()} buyers have ordered 2+ times` : 'No buyers in this period'],
                ['Customer lifetime value', ksh(r.customers.lifetimeValue), 'Average spend per buyer, all time'],
                ['Marketing opt-in', r.customers.totalCustomers ? pct(r.customers.optInRate) : '—', `of ${r.customers.totalCustomers.toLocaleString()} customer accounts`],
              ]} />
              <Card title={`New customers by ${r.bucket}`} description="Customer accounts created" className="mb-6" actions={<TableToggle showTable={!!tables.new} onToggle={() => tog('new')} />}>
                <AreaChart data={customerSeries} format={(n) => `${n.toLocaleString()} customer${n === 1 ? '' : 's'}`} formatAxis={(n) => (Number.isInteger(n) ? String(n) : '')} showTable={!!tables.new} valueLabel="New customers" />
              </Card>
              <Card title="Top customers" description="By money spent in this period" padded={false}>
                <Table
                  head={<><th className={th}>Customer</th><th className={th}>County</th><th className={th + ' text-right'}>Orders</th><th className={th + ' text-right'}>Spent</th></>}
                  empty={!r.customers.top.length && <EmptyRows title="No buyers yet" message="No paid or delivered orders in this period." />}
                >
                  {r.customers.top.map((c) => (
                    <tr key={c.key} className="hover:bg-[#F9FAFB]">
                      <td className={td}>
                        {c.userId && can('customers')
                          ? <Link to={`/customers/${c.userId}`} className="font-medium text-[#101828] hover:text-brand-700">{c.name}</Link>
                          : <span className="font-medium text-[#101828]">{c.name}</span>}
                        <span className="block text-xs">{c.userId ? c.email : `${c.email} · guest`}</span>
                      </td>
                      <td className={td}>{c.county || '—'}</td>
                      <td className={td + ' text-right tabular-nums'}>{c.orders.toLocaleString()}</td>
                      <td className={td + ' text-right tabular-nums font-semibold text-[#101828]'}>{ksh(c.spent)}</td>
                    </tr>
                  ))}
                </Table>
              </Card>
            </>
          )}
        </div>
      )}
    </>
  );
}
