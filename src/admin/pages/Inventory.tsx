import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Boxes, Download, Minus, PackageX, Plus, RefreshCw, Wallet } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { useAdmin } from '../auth';
import { AdminProduct, ksh, kshCompact, stockState } from '../data';
import { StockMovement, catalogApi, categoryOptions, upsertCachedProduct, useCategories, useProducts } from '../catalog';
import { dateStamp, downloadCsv } from '../csv';
import { Card, EmptyRows, Field, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Tabs, btn, input, td, textarea, th, useToasts } from '../ui';
import { LoadState } from './Products';
import { currencySymbol } from '../../config/store';

const PER_PAGE = 10;
type Filter = 'all' | 'low' | 'out';
const reasons = ['Restock from supplier', 'Customer return', 'Damaged / expired', 'Stock count correction', 'Lost or stolen', 'Other'];
const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Stat({ icon, label, value, tone, hint }: { icon: React.ReactNode; label: string; value: string; tone: string; hint?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-[#EAECF0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
      <span className={`flex items-center justify-center w-11 h-11 rounded-lg ${tone}`}>{icon}</span>
      <div>
        <p className="text-sm text-[#475467]">{label}</p>
        <p className="text-2xl font-semibold text-[#101828] tabular-nums">{value}</p>
        {hint && <p className="text-xs text-[#667085]">{hint}</p>}
      </div>
    </div>
  );
}

export default function Inventory() {
  const { can } = useAdmin();
  const editable = can('inventory', 'edit');
  const [params] = useSearchParams();
  const { products, loading, error, reload } = useProducts();
  // Services are booked by time slot, not stocked.
  const items = useMemo(() => products.filter((p) => p.type === 'physical'), [products]);
  const { categories } = useCategories();
  const { notify, failMessage, toasts } = useToasts();

  const [moves, setMoves] = useState<StockMovement[] | null>(null);
  const [movesError, setMovesError] = useState('');
  const [filter, setFilter] = useState<Filter>((params.get('filter') as Filter) || 'all');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  // Follow ?filter= when it changes (e.g. clicking a notification while already on this page).
  useEffect(() => { const f = params.get('filter') as Filter | null; if (f) { setFilter(f); setPage(1); } }, [params]);
  const [adjust, setAdjust] = useState<AdminProduct | null>(null);
  const [mode, setMode] = useState<'add' | 'remove' | 'set'>('add');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState(reasons[0]);
  const [note, setNote] = useState('');
  const [adjustError, setAdjustError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadMoves = useCallback(() => {
    setMovesError('');
    catalogApi.movements({ limit: 50 }).then(setMoves).catch((e) => setMovesError(apiErrorMessage(e)));
  }, []);
  useEffect(loadMoves, [loadMoves]);

  const low = items.filter((p) => stockState(p) === 'low');
  const out = items.filter((p) => stockState(p) === 'out');
  const units = items.reduce((s, p) => s + p.stock, 0);
  const value = items.reduce((s, p) => s + p.stock * (p.cost ?? 0), 0);
  const missingCost = items.filter((p) => p.stock > 0 && p.cost === null).length;

  const filtered = useMemo(() => items
    .filter((p) =>
      (filter === 'all' || (filter === 'low' ? stockState(p) !== 'in' : stockState(p) === 'out')) &&
      (category === 'all' || p.category === category) &&
      (!q || `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (filter === 'all' ? a.name.localeCompare(b.name) : a.stock - b.stock)), [items, filter, category, q]);

  useEffect(() => setPage(1), [filter, category, q]);
  const rows = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const n = Math.max(0, parseInt(qty, 10) || 0);
  const newStock = adjust ? (mode === 'add' ? adjust.stock + n : mode === 'remove' ? Math.max(0, adjust.stock - n) : n) : 0;
  const unitCost = adjust?.cost ?? null;

  /** Calls the API, then updates the product list and history from its answer. */
  const apply = async (p: AdminProduct, body: { mode: 'add' | 'remove' | 'set'; quantity: number; reason: string; note?: string }) => {
    const r = await catalogApi.adjustStock({ productId: p.id, ...body });
    upsertCachedProduct(r.product);
    if (r.movement) setMoves((m) => [r.movement!, ...(m ?? [])].slice(0, 50));
    return r.product;
  };

  const openAdjust = (p: AdminProduct) => {
    setAdjust(p);
    setMode('add');
    setQty('');
    setReason(reasons[0]);
    setNote('');
    setAdjustError('');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjust || (mode !== 'set' && !n) || qty === '') return;
    if (mode === 'remove' && n > adjust.stock) return setAdjustError(`Only ${adjust.stock} in stock.`);
    setSaving(true);
    setAdjustError('');
    try {
      const updated = await apply(adjust, { mode, quantity: n, reason, note: note.trim() || undefined });
      notify(`Stock updated: ${updated.sku} → ${updated.stock}`);
      setAdjust(null);
    } catch (ex) {
      setAdjustError(apiErrorMessage(ex));
    } finally {
      setSaving(false);
    }
  };

  const quick = async (p: AdminProduct, d: 1 | -1) => {
    if (d < 0 && p.stock === 0) return;
    setBusyId(p.id);
    try {
      await apply(p, { mode: d > 0 ? 'add' : 'remove', quantity: 1, reason: 'Quick adjustment' });
    } catch (ex) {
      failMessage(apiErrorMessage(ex));
    } finally {
      setBusyId(null);
    }
  };

  const stockLabel = { in: 'In stock', low: 'Low stock', out: 'Out of stock' } as const;
  const exportStock = () => {
    if (!filtered.length) {
      notify('Nothing to export — no products match the current filters');
      return;
    }
    downloadCsv(`inventory-${filter}-${dateStamp()}.csv`, filtered, [
      ['SKU', (p) => p.sku],
      ['Product', (p) => p.name],
      ['Category', (p) => p.category],
      ['Brand', (p) => p.brand],
      ['Stock', (p) => p.stock],
      ['Low stock at', (p) => p.lowStockAt],
      ['Stock status', (p) => stockLabel[stockState(p)]],
      [`Unit price (${currencySymbol()})`, (p) => p.salePrice ?? p.price],
      [`Unit cost (${currencySymbol()})`, (p) => p.cost],
      [`Stock value (${currencySymbol()})`, (p) => (p.cost === null ? '' : p.stock * p.cost)],
      ['Product status', (p) => p.status],
    ]);
    notify(`Exported ${filtered.length} product${filtered.length === 1 ? '' : 's'} to CSV`);
  };

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Track stock levels and record every stock change."
        actions={<button className={btn.secondary} onClick={exportStock} disabled={!items.length}><Download size={16} /> Export stock</button>}
      />

      <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(220px,1fr))] mb-6">
        <Stat icon={<Boxes size={20} />} label="Units in stock" value={units.toLocaleString()} tone="bg-brand-50 text-brand-700" />
        <Stat
          icon={<Wallet size={20} />}
          label="Stock value (at cost)"
          value={kshCompact(value)}
          tone="bg-[#ECFDF3] text-[#067647]"
          hint={missingCost ? `${missingCost} product${missingCost === 1 ? '' : 's'} with no cost entered` : undefined}
        />
        <Stat icon={<AlertTriangle size={20} />} label="Low stock" value={String(low.length)} tone="bg-[#FFFAEB] text-[#B54708]" />
        <Stat icon={<PackageX size={20} />} label="Out of stock" value={String(out.length)} tone="bg-[#FEF3F2] text-[#B42318]" />
      </div>

      <div className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(0,1fr)_360px] items-start">
        <Card padded={false}>
          <div className="px-4 pt-4">
            <Tabs value={filter} onChange={setFilter} tabs={[
              { value: 'all', label: 'All products', count: items.length },
              { value: 'low', label: 'Needs restock', count: low.length + out.length },
              { value: 'out', label: 'Out of stock', count: out.length },
            ]} />
          </div>
          <div className="flex flex-wrap gap-3 p-4">
            <SearchInput value={q} onChange={setQ} placeholder="Search name or SKU" />
            <Select label="Category" value={category} onChange={setCategory} options={[['all', 'All categories'], ...categoryOptions(categories)]} />
          </div>
          {!items.length && (loading || error) ? (
            <LoadState loading={loading} error={error} onRetry={reload} />
          ) : (
            <>
              <Table
                head={<><th className={th}>Product</th><th className={th}>Status</th><th className={th + ' text-right'}>Alert at</th><th className={th + ' text-center'}>In stock</th>{editable && <th className={th}><span className="sr-only">Actions</span></th>}</>}
                empty={rows.length === 0 && <EmptyRows title="Nothing here" message={filter === 'out' ? 'Great — nothing is out of stock.' : 'No products match your filters.'} />}
              >
                {rows.map((p) => {
                  const busy = busyId === p.id;
                  const canQuick = editable && !p.hasVariants;
                  return (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className={td}>
                        <Link to={`/products/${p.id}`} className="flex items-center gap-3 min-w-[240px] group">
                          {p.image
                            ? <img src={p.image} alt="" className="w-10 h-10 rounded-lg object-contain bg-[#F9FAFB] border border-[#EAECF0]" />
                            : <span className="w-10 h-10 rounded-lg bg-[#F2F4F7] border border-[#EAECF0]" aria-hidden />}
                          <span className="min-w-0">
                            <span className="block font-medium text-[#101828] truncate max-w-[260px] group-hover:text-brand-700">{p.name}</span>
                            <span className="block text-xs text-[#667085]">{p.sku}{p.hasVariants && ' · stock per variant'}</span>
                          </span>
                        </Link>
                      </td>
                      <td className={td}><StatusBadge status={stockState(p)} /></td>
                      <td className={td + ' text-right tabular-nums'}>{p.lowStockAt}</td>
                      <td className={td}>
                        <div className="flex items-center justify-center gap-1">
                          {canQuick && <button className={btn.icon + ' w-7 h-7 border border-[#D0D5DD]'} onClick={() => quick(p, -1)} disabled={p.stock === 0 || busy} aria-label={`Decrease ${p.sku}`}><Minus size={14} /></button>}
                          <span className={`w-12 text-center font-semibold tabular-nums ${busy ? 'opacity-50' : ''} ${p.stock === 0 ? 'text-[#B42318]' : p.stock <= p.lowStockAt ? 'text-[#B54708]' : 'text-[#101828]'}`}>{p.stock}</span>
                          {canQuick && <button className={btn.icon + ' w-7 h-7 border border-[#D0D5DD]'} onClick={() => quick(p, 1)} disabled={busy} aria-label={`Increase ${p.sku}`}><Plus size={14} /></button>}
                        </div>
                      </td>
                      {editable && (
                        <td className={td + ' text-right'}>
                          {p.hasVariants ? (
                            <Link to={`/products/${p.id}`} className="text-sm font-semibold text-brand-700 hover:text-brand-800 whitespace-nowrap" title="This product has variants; stock is set per variant">Edit variants</Link>
                          ) : (
                            <button className="text-sm font-semibold text-brand-700 hover:text-brand-800 whitespace-nowrap" onClick={() => openAdjust(p)}>Adjust</button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </Table>
              {rows.length > 0 && <Pagination page={page} pages={Math.ceil(filtered.length / PER_PAGE)} total={filtered.length} onPage={setPage} />}
            </>
          )}
        </Card>

        <Card title="Recent stock changes" padded={false} actions={<button className={btn.icon} onClick={loadMoves} aria-label="Refresh stock changes"><RefreshCw size={16} /></button>}>
          {movesError ? (
            <p className="px-5 py-4 text-sm text-[#B42318]">{movesError}</p>
          ) : !moves ? (
            <p className="px-5 py-4 text-sm text-[#475467]" role="status">Loading…</p>
          ) : !moves.length ? (
            <p className="px-5 py-4 text-sm text-[#475467]">No stock changes yet.</p>
          ) : (
            <ul className="divide-y divide-[#EAECF0] max-h-[640px] overflow-y-auto">
              {moves.map((m) => (
                <li key={m.id} className="flex gap-3 px-5 py-3">
                  <span className={`mt-0.5 flex items-center justify-center shrink-0 w-14 h-7 rounded-md text-sm font-semibold tabular-nums ${m.change > 0 ? 'bg-[#ECFDF3] text-[#067647]' : 'bg-[#FEF3F2] text-[#B42318]'}`}>
                    {m.change > 0 ? '+' : ''}{m.change}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#101828] truncate">{m.productId ? <Link to={`/products/${m.productId}`} className="hover:text-brand-700">{m.product}</Link> : m.product}</p>
                    <p className="text-xs text-[#475467]">{m.reason}{m.note && ` · ${m.note}`} · now {m.stockAfter}</p>
                    <p className="text-xs text-[#98A2B3]">{when.format(new Date(m.date))} · {m.by}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal
        open={!!adjust}
        onClose={() => !saving && setAdjust(null)}
        title="Adjust stock"
        description={adjust ? `${adjust.name} · ${adjust.sku}` : ''}
        footer={<><button className={btn.secondary} onClick={() => setAdjust(null)} disabled={saving}>Cancel</button><button className={btn.primary} form="adjust-form" type="submit" disabled={saving || qty === '' || (mode !== 'set' && !n)}>{saving ? 'Saving…' : 'Save adjustment'}</button></>}
      >
        {adjust && (
          <form id="adjust-form" onSubmit={submit} className="flex flex-col gap-5">
            {adjustError && <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{adjustError}</div>}
            <div className="grid grid-cols-3 rounded-lg border border-[#D0D5DD] overflow-hidden text-sm font-semibold" role="radiogroup" aria-label="Adjustment type">
              {([['add', 'Add'], ['remove', 'Remove'], ['set', 'Set to']] as const).map(([v, l], i) => (
                <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => setMode(v)} className={`h-10 ${i ? 'border-l border-[#D0D5DD]' : ''} ${mode === v ? 'bg-brand-50 text-brand-700' : 'bg-white text-[#344054] hover:bg-[#F9FAFB]'}`}>{l}</button>
              ))}
            </div>
            <Field label={mode === 'set' ? 'New quantity' : 'Quantity'}>
              <input className={input} type="number" min={0} max={mode === 'remove' ? adjust.stock : undefined} step={1} value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
            </Field>
            <div className="flex items-center justify-between rounded-lg bg-[#F9FAFB] px-4 py-3 text-sm">
              <span className="text-[#475467]">Current: <b className="text-[#101828]">{adjust.stock}</b></span>
              <span className="text-[#475467]">After: <b className="text-brand-700">{newStock}</b></span>
            </div>
            <Field label="Reason">
              <select className={input} value={reason} onChange={(e) => setReason(e.target.value)}>{reasons.map((r) => <option key={r}>{r}</option>)}</select>
            </Field>
            <Field label="Note (optional)"><textarea rows={2} className={textarea} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Supplier invoice #INV-2231" /></Field>
            <p className="text-xs text-[#667085]">
              {unitCost === null
                ? 'No cost entered for this product, so stock value isn’t tracked. Add a cost in the product form.'
                : <>Unit cost {ksh(unitCost)} · change in stock value {ksh((newStock - adjust.stock) * unitCost)}</>}
            </p>
          </form>
        )}
      </Modal>
      {toasts}
    </>
  );
}
