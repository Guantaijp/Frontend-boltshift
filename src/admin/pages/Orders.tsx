import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banknote, CreditCard, Download, FileText, Loader2, Package, Printer, RefreshCw, Smartphone, Truck } from 'lucide-react';
import { useAdmin } from '../auth';
import { apiErrorMessage } from '../../config/apiClient';
import { currencyLocale, formatMoney } from '../../config/store';
import { dateStamp, downloadCsv } from '../csv';
import {
  AdminOrder, BulkResult, OrderList, OrderListQuery, OrderPaymentStatus, OrderTab, PaymentMethod,
  methodLabel, ordersAdminApi, ordersChanged, paymentLabel, paymentTone, stageLabel, stageTone,
} from '../orders';
import { printOrders } from '../orderPrint';
import { Badge, Card, Checkbox, EmptyRows, PageHeader, Pagination, SearchInput, Select, Table, Tabs, btn, td, th, useToasts } from '../ui';

const PER_PAGE = 20;
const TABS: [OrderTab, string][] = [
  ['all', 'All'], ['pending', 'Awaiting payment'], ['to_pack', 'To pack'], ['packed', 'Packed'],
  ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['refunded', 'Refunded'],
];
const isTab = (v: string | null): v is OrderTab => TABS.some(([t]) => t === v);

export const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString(currencyLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function MethodIcon({ method, size = 15 }: { method: PaymentMethod; size?: number }) {
  if (method === 'mpesa') return <Smartphone size={size} className="text-[#067647]" aria-hidden />;
  if (method === 'card') return <CreditCard size={size} className="text-brand-700" aria-hidden />;
  return <Banknote size={size} className="text-[#B54708]" aria-hidden />;
}

/** "3 orders marked as packed · 1 skipped (ORD-100041: Not paid yet.)" */
const bulkMessage = (r: BulkResult, verb: string) => {
  const done = `${r.updated.length} order${r.updated.length === 1 ? '' : 's'} ${verb}`;
  if (!r.skipped.length) return done;
  const first = r.skipped[0];
  return `${done} · ${r.skipped.length} skipped (${first.orderNo}: ${first.reason}${r.skipped.length > 1 ? ' …' : ''})`;
};

export default function Orders() {
  const { can } = useAdmin();
  const editable = can('orders', 'edit');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab: OrderTab = isTab(params.get('status')) ? (params.get('status') as OrderTab) : 'all';
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);
  const [method, setMethod] = useState<'all' | PaymentMethod>('all');
  const [payment, setPayment] = useState<'all' | OrderPaymentStatus>('all');
  const [days, setDays] = useState('all');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<OrderList | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  /** Selected orders by number; kept across pages so slips can be printed for a mixed batch. */
  const [selected, setSelected] = useState<Map<string, AdminOrder>>(new Map());
  const [busy, setBusy] = useState<string | null>(null);
  const { notify, failMessage, toasts } = useToasts();
  const seq = useRef(0);

  const setParam = (key: string, value: string) =>
    setParams((p) => { const n = new URLSearchParams(p); if (value) n.set(key, value); else n.delete(key); return n; }, { replace: true });

  // The header search box navigates here with ?q=…; keep the input in step.
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    const t = setTimeout(() => { if (search.trim() !== q) setParam('q', search.trim()); }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const query: OrderListQuery = {
    tab,
    search: q || undefined,
    method: method === 'all' ? undefined : method,
    payment: payment === 'all' ? undefined : payment,
    days: days === 'all' ? undefined : Number(days),
  };
  const queryKey = JSON.stringify(query);

  useEffect(() => setPage(1), [queryKey]);

  const load = useCallback(() => {
    const id = ++seq.current;
    setLoading(true);
    setLoadError('');
    ordersAdminApi
      .list({ ...JSON.parse(queryKey), page, perPage: PER_PAGE })
      .then((r) => { if (id === seq.current) setList(r); })
      .catch((err) => { if (id === seq.current) setLoadError(apiErrorMessage(err)); })
      .finally(() => { if (id === seq.current) setLoading(false); });
  }, [queryKey, page]);

  useEffect(load, [load]);

  const rows = list?.orders ?? [];
  const pageNos = rows.map((r) => r.orderNo);
  const allOnPage = pageNos.length > 0 && pageNos.every((n) => selected.has(n));
  const someOnPage = pageNos.some((n) => selected.has(n));
  const chosen = [...selected.values()];
  const canPack = chosen.filter((o) => o.stage === 'to_pack');
  const canDeliver = chosen.filter((o) => o.stage === 'shipped');

  const toggle = (o: AdminOrder, on: boolean) =>
    setSelected((s) => { const n = new Map(s); if (on) n.set(o.orderNo, o); else n.delete(o.orderNo); return n; });
  const togglePage = (on: boolean) =>
    setSelected((s) => { const n = new Map(s); rows.forEach((o) => (on ? n.set(o.orderNo, o) : n.delete(o.orderNo))); return n; });

  const bulk = async (kind: 'pack' | 'deliver') => {
    const targets = kind === 'pack' ? canPack : canDeliver;
    if (!targets.length) return;
    setBusy(kind);
    try {
      const nos = targets.map((o) => o.orderNo);
      const r = kind === 'pack' ? await ordersAdminApi.pack(nos) : await ordersAdminApi.deliver(nos);
      (r.updated.length ? notify : failMessage)(bulkMessage(r, kind === 'pack' ? 'marked as packed' : 'marked as delivered'));
      setSelected(new Map());
      ordersChanged();
      load();
    } catch (err) {
      failMessage(apiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const print = (orders: AdminOrder[], kind: 'invoice' | 'slip') => {
    if (!printOrders(orders, kind)) failMessage('Your browser blocked the print window. Allow pop-ups for this site and try again.');
  };

  const exportCsv = async () => {
    setBusy('export');
    try {
      const all = await ordersAdminApi.export(query);
      if (!all.length) return failMessage('No orders match these filters.');
      downloadCsv(`orders-${dateStamp()}.csv`, all, [
        ['Order', (o) => o.orderNo],
        ['Placed', (o) => new Date(o.createdAt).toISOString()],
        ['Status', (o) => stageLabel[o.stage]],
        ['Customer', (o) => o.customer.name],
        ['Email', (o) => o.customer.email],
        ['Phone', (o) => o.customer.phone],
        ['County', (o) => o.address.county],
        ['City', (o) => o.address.city],
        ['Address', (o) => [o.address.apartment, o.address.street].filter(Boolean).join(', ')],
        ['Delivery', (o) => o.shipping.name],
        ['Courier', (o) => o.courier],
        ['Tracking', (o) => o.trackingNumber],
        ['Payment method', (o) => methodLabel[o.paymentMethod]],
        ['Payment status', (o) => paymentLabel[o.paymentStatus]],
        ['Items', (o) => o.itemCount],
        ['Products', (o) => o.lines.map((l) => `${l.quantity} × ${l.name}`).join('; ')],
        ['Subtotal', (o) => o.subtotal],
        ['Discount', (o) => o.discount],
        ['Voucher', (o) => o.voucherCode],
        ['Shipping', (o) => o.shipping.fee],
        ['VAT', (o) => o.vatIncluded + o.vatAdded],
        ['Total', (o) => o.total],
        ['Refunded', (o) => o.refundedAmount],
        ['Currency', (o) => o.currency],
      ]);
      notify(`Exported ${all.length} order${all.length === 1 ? '' : 's'}${all.length >= 5000 ? ' (first 5,000 — narrow the filters for the rest)' : ''}.`);
    } catch (err) {
      failMessage(apiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const filtersOn = !!(q || method !== 'all' || payment !== 'all' || days !== 'all');

  return (
    <>
      <PageHeader
        title="Orders"
        description="View, fulfil and track customer orders."
        actions={
          <>
            <button className={btn.secondary} onClick={load} disabled={loading} aria-label="Refresh"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
            <button className={btn.secondary} onClick={exportCsv} disabled={busy === 'export'}>
              {busy === 'export' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Export
            </button>
          </>
        }
      />

      <Card padded={false}>
        <div className="px-4 pt-4">
          <Tabs value={tab} onChange={(t) => setParam('status', t === 'all' ? '' : t)} tabs={TABS.map(([value, label]) => ({ value, label, count: list?.counts[value] }))} />
        </div>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Order no, customer, email, phone" />
          <Select label="Payment method" value={method} onChange={(v) => setMethod(v as typeof method)} options={[['all', 'All methods'], ['mpesa', 'M-Pesa'], ['card', 'Card'], ['cod', 'Cash on delivery']]} />
          <Select label="Payment status" value={payment} onChange={(v) => setPayment(v as typeof payment)} options={[['all', 'Any payment status'], ['unpaid', 'Unpaid'], ['paid', 'Paid'], ['refunded', 'Refunded']]} />
          <Select label="Date range" value={days} onChange={setDays} options={[['all', 'All time'], ['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']]} />
          {filtersOn && (
            <button className="text-sm font-semibold text-brand-700 hover:underline" onClick={() => { setSearch(''); setParam('q', ''); setMethod('all'); setPayment('all'); setDays('all'); }}>
              Clear filters
            </button>
          )}
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mx-4 mb-3 rounded-lg bg-brand-50 border border-brand-200 px-4 py-2.5 text-sm">
            <span className="font-semibold text-brand-900">{selected.size} selected</span>
            {editable && (
              <>
                <button className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline disabled:opacity-40 disabled:no-underline" disabled={!canPack.length || !!busy} onClick={() => bulk('pack')}
                  title={canPack.length ? undefined : 'Only orders in “To pack” can be packed'}>
                  {busy === 'pack' ? <Loader2 size={14} className="animate-spin" /> : <Package size={14} />} Mark as packed{canPack.length && canPack.length < selected.size ? ` (${canPack.length})` : ''}
                </button>
                <button className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline disabled:opacity-40 disabled:no-underline" disabled={!canDeliver.length || !!busy} onClick={() => bulk('deliver')}
                  title={canDeliver.length ? undefined : 'Only shipped orders can be marked as delivered'}>
                  {busy === 'deliver' ? <Loader2 size={14} className="animate-spin" /> : <Truck size={14} />} Mark as delivered{canDeliver.length && canDeliver.length < selected.size ? ` (${canDeliver.length})` : ''}
                </button>
              </>
            )}
            <button className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline" onClick={() => print(chosen, 'slip')}><Printer size={14} /> Packing slips</button>
            <button className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline" onClick={() => print(chosen, 'invoice')}><FileText size={14} /> Invoices</button>
            <button className="ml-auto text-[#475467] hover:underline" onClick={() => setSelected(new Map())}>Clear</button>
          </div>
        )}

        {loadError && (
          <div className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
            <span>Couldn’t load orders: {loadError}</span>
            <button className="font-semibold hover:underline" onClick={load}>Try again</button>
          </div>
        )}

        <div className={loading && list ? 'opacity-60 transition-opacity' : ''}>
          <Table
            head={
              <>
                <th className={th + ' w-10'}>
                  <Checkbox label="Select all on page" checked={allOnPage} indeterminate={!allOnPage && someOnPage} onChange={togglePage} />
                </th>
                <th className={th}>Order</th>
                <th className={th}>Customer</th>
                <th className={th}>Payment</th>
                <th className={th}>Status</th>
                <th className={th}>Delivery</th>
                <th className={th + ' text-right'}>Items</th>
                <th className={th + ' text-right'}>Total</th>
              </>
            }
            empty={
              !list && loading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#667085]"><Loader2 size={18} className="animate-spin" /> Loading orders…</div>
              ) : list && rows.length === 0 ? (
                <EmptyRows
                  title={filtersOn || tab !== 'all' ? 'No orders found' : 'No orders yet'}
                  message={filtersOn || tab !== 'all' ? 'Try another status, search or date range.' : 'Orders placed on the storefront will show up here.'}
                />
              ) : null
            }
          >
            {rows.map((o) => {
              const isSel = selected.has(o.orderNo);
              return (
                <tr key={o.id} onClick={() => navigate(`/orders/${encodeURIComponent(o.orderNo)}`)} className={`cursor-pointer hover:bg-[#F9FAFB] ${isSel ? 'bg-brand-50/50' : ''}`}>
                  <td className={td} onClick={(e) => e.stopPropagation()}>
                    <Checkbox label={`Select ${o.orderNo}`} checked={isSel} onChange={(v) => toggle(o, v)} />
                  </td>
                  <td className={td + ' whitespace-nowrap'}>
                    <Link to={`/orders/${encodeURIComponent(o.orderNo)}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-[#101828] hover:text-brand-700">{o.orderNo}</Link>
                    <p className="text-xs">{fmtDateTime(o.createdAt)}</p>
                  </td>
                  <td className={td + ' whitespace-nowrap'}>
                    <p className="font-medium text-[#101828]">{o.customer.name}</p>
                    <p className="text-xs">{o.customer.phone}{!o.customer.userId && <span className="ml-1.5 text-[#98A2B3]">· Guest</span>}</p>
                  </td>
                  <td className={td + ' whitespace-nowrap'}>
                    <span className="flex items-center gap-2">
                      <MethodIcon method={o.paymentMethod} />
                      <span>{o.paymentMethod === 'cod' ? 'Cash' : methodLabel[o.paymentMethod]}</span>
                      <Badge tone={paymentTone[o.paymentStatus]}>{paymentLabel[o.paymentStatus]}</Badge>
                    </span>
                    {o.refundedAmount > 0 && o.paymentStatus !== 'refunded' && <p className="text-xs text-[#B42318]">{formatMoney(o.refundedAmount)} refunded</p>}
                  </td>
                  <td className={td}><Badge tone={stageTone[o.stage]}>{stageLabel[o.stage]}</Badge></td>
                  <td className={td + ' whitespace-nowrap'}>
                    <p>{o.shipping.name}</p>
                    <p className="text-xs">{o.address.county}{o.trackingNumber && <span className="ml-1.5 font-mono">· {o.trackingNumber}</span>}</p>
                  </td>
                  <td className={td + ' text-right tabular-nums'}>{o.itemCount}</td>
                  <td className={td + ' text-right font-semibold text-[#101828] tabular-nums whitespace-nowrap'}>{formatMoney(o.total)}</td>
                </tr>
              );
            })}
          </Table>
        </div>
        {list && list.total > 0 && <Pagination page={page} pages={Math.ceil(list.total / PER_PAGE)} total={list.total} onPage={setPage} />}
      </Card>
      {toasts}
    </>
  );
}
