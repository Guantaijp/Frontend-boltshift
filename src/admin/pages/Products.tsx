import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BedDouble, CalendarClock, Copy, Download, Eye, FileSpreadsheet, MoreVertical, Pencil, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { useAdmin } from '../auth';
import { AdminProduct, ProductStatus, ksh, shortDate, stockState } from '../data';
import { ImportResult, catalogApi, categoryOptions, toSummary, upsertCachedProduct, useCategories, useProducts } from '../catalog';
import { dateStamp, downloadCsv, parseCsv } from '../csv';
import { Card, Checkbox, EmptyRows, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Tabs, btn, td, th, useToasts } from '../ui';
import { currencySymbol } from '../../config/store';

const PER_PAGE = 10;
const importColumns = () => ['SKU', 'Name', 'Category', 'Brand', `Price (${currencySymbol()})`, `Sale price (${currencySymbol()})`, 'Stock', 'Low stock at', 'Status'];

function RowMenu({ onEdit, onDuplicate, onDelete }: { onEdit: () => void; onDuplicate: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const item = 'w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-[#F9FAFB]';
  return (
    <div ref={ref} className="relative inline-block">
      <button className={btn.icon} aria-label="Row actions" onClick={() => setOpen((o) => !o)}><MoreVertical size={18} /></button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-44 rounded-lg border border-[#EAECF0] bg-white py-1 shadow-lg text-left">
          <button className={item + ' text-[#344054]'} onClick={() => { setOpen(false); onEdit(); }}><Pencil size={15} /> Edit</button>
          <button className={item + ' text-[#344054]'} onClick={() => { setOpen(false); onDuplicate(); }}><Copy size={15} /> Duplicate</button>
          <button className={item + ' text-[#B42318]'} onClick={() => { setOpen(false); onDelete(); }}><Trash2 size={15} /> Delete</button>
        </div>
      )}
    </div>
  );
}

/** Loading / error placeholder shared by the catalog pages. */
export function LoadState({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  if (error) {
    return (
      <div className="flex flex-col items-center text-center gap-3 py-16 px-4">
        <AlertTriangle size={28} className="text-[#B42318]" />
        <p className="text-[#B42318]">{error}</p>
        <button className={btn.secondary} onClick={onRetry}><RefreshCw size={16} /> Try again</button>
      </div>
    );
  }
  return loading ? <p className="py-16 text-center text-[#475467]" role="status">Loading…</p> : null;
}

export default function Products() {
  const { can } = useAdmin();
  const editable = can('products', 'edit');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { notify, failMessage, toasts } = useToasts();
  const fail = (e: unknown) => failMessage(apiErrorMessage(e));

  const { products: items, loading, error, reload, set } = useProducts();
  const { categories } = useCategories();
  const [tab, setTab] = useState<'all' | ProductStatus>('all');
  const [q, setQ] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState('all');
  const [stock, setStock] = useState('all');
  const [sort, setSort] = useState('updated');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<{ name: string; rows: Record<string, string>[] } | null>(null);
  const [importError, setImportError] = useState('');
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const filtered = useMemo(() => {
    let list = items.filter((p) =>
      (tab === 'all' || p.status === tab) &&
      (category === 'all' || p.category === category) &&
      (stock === 'all' || stockState(p) === stock) &&
      (!q || `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(q.toLowerCase())),
    );
    const effective = (p: AdminProduct) => p.salePrice ?? p.price;
    if (sort === 'updated') list = [...list].sort((a, b) => b.updated.localeCompare(a.updated));
    if (sort === 'price-asc') list = [...list].sort((a, b) => effective(a) - effective(b));
    if (sort === 'price-desc') list = [...list].sort((a, b) => effective(b) - effective(a));
    if (sort === 'stock') list = [...list].sort((a, b) => a.stock - b.stock);
    if (sort === 'sold') list = [...list].sort((a, b) => b.sold - a.sold);
    return list;
  }, [items, tab, category, stock, q, sort]);

  useEffect(() => setPage(1), [tab, category, stock, q, sort]);

  // Messages passed from the product form after create/delete.
  const location = useLocation();
  useEffect(() => {
    const msg = (location.state as { toast?: string } | null)?.toast;
    if (msg) {
      notify(msg);
      navigate('.', { replace: true, state: null });
    }
  }, [location.state, navigate, notify]);
  // Drop selections for products that no longer exist.
  useEffect(() => setSelected((s) => s.filter((id) => items.some((p) => p.id === id))), [items]);

  /** Exports the selected rows, or every row matching the current tab/filters. */
  const exportCsv = () => {
    const rows = selected.length ? filtered.filter((p) => selected.includes(p.id)) : filtered;
    if (!rows.length) {
      notify('Nothing to export — no products match the current filters');
      return;
    }
    downloadCsv(`products-${tab}-${dateStamp()}.csv`, rows, [
      ['SKU', (p) => p.sku],
      ['Name', (p) => p.name],
      ['Category', (p) => p.category],
      ['Brand', (p) => p.brand],
      [`Price (${currencySymbol()})`, (p) => p.price],
      [`Sale price (${currencySymbol()})`, (p) => p.salePrice],
      ['Stock', (p) => p.stock],
      ['Low stock at', (p) => p.lowStockAt],
      ['Status', (p) => p.status],
      ['Sold', (p) => p.sold],
      ['Updated', (p) => shortDate(p.updated)],
    ]);
    notify(`Exported ${rows.length} product${rows.length === 1 ? '' : 's'} to CSV`);
  };
  const pages = Math.ceil(filtered.length / PER_PAGE);
  const rows = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const pageIds = rows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const someOnPage = pageIds.some((id) => selected.includes(id));

  const count = (s: ProductStatus) => items.filter((p) => p.status === s).length;
  const plural = (n: number) => `${n} product${n === 1 ? '' : 's'}`;

  const setStatus = async (ids: number[], status: ProductStatus) => {
    setBusy(true);
    try {
      await catalogApi.setProductStatus(ids, status);
      const now = new Date().toISOString();
      set((l) => l.map((p) => (ids.includes(p.id) ? { ...p, status, updated: now } : p)));
      setSelected([]);
      notify(`${plural(ids.length)} set to ${status}`);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (ids: number[]) => {
    setBusy(true);
    try {
      const { deleted } = await catalogApi.deleteProducts(ids);
      set((l) => l.filter((p) => !ids.includes(p.id)));
      setSelected((s) => s.filter((id) => !ids.includes(id)));
      notify(`${plural(deleted)} deleted`);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      setConfirmDelete(null);
    }
  };
  const duplicate = async (p: AdminProduct) => {
    try {
      const copy = await catalogApi.duplicateProduct(p.id);
      upsertCachedProduct(toSummary(copy));
      notify(`Duplicated as draft “${copy.name}” (${copy.sku})`);
    } catch (e) {
      fail(e);
    }
  };

  // ---------- Import ----------
  const openImport = () => { setImportFile(null); setImportError(''); setImportResult(null); setImportOpen(true); };

  const pickImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setImportError('');
    setImportResult(null);
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) return setImportError('Please choose a .csv file. In Excel, use File → Save As → CSV UTF-8.');
    if (file.size > 10 * 1024 * 1024) return setImportError('That file is larger than 10 MB.');
    const rows = parseCsv(await file.text());
    if (!rows.length) return setImportError('That file has no product rows.');
    if (!Object.keys(rows[0]).some((k) => k.trim().toLowerCase() === 'sku')) return setImportError('The first row must contain column headings, including “SKU”. Download the template to see the format.');
    if (rows.length > 5000) return setImportError('Import up to 5,000 rows at a time.');
    setImportFile({ name: file.name, rows });
  };

  const runImport = async () => {
    if (!importFile) return;
    setBusy(true);
    try {
      const r = await catalogApi.importProducts(importFile.rows);
      setImportResult(r);
      if (r.created || r.updated) await reload();
      if (!r.errors.length) {
        setImportOpen(false);
        notify(`Import finished: ${r.created} created, ${r.updated} updated`);
      }
    } catch (e) {
      setImportError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = () =>
    downloadCsv('product-import-template.csv', [
      { SKU: 'BS-MOB-2001', Name: 'Example phone 128GB', Category: categories[0]?.name ?? 'Mobile', Brand: 'Generic', [`Price (${currencySymbol()})`]: 25999, [`Sale price (${currencySymbol()})`]: '', Stock: 10, 'Low stock at': 5, Status: 'draft' },
    ] as Record<string, string | number>[], importColumns().map((h) => [h, (r) => r[h]]));

  return (
    <>
      <PageHeader
        title="Products"
        description={loading && !items.length ? 'Loading your catalog…' : `${items.length} products in your catalog`}
        actions={
          <>
            {editable && <button className={btn.secondary} onClick={openImport}><Upload size={16} /> Import</button>}
            <button className={btn.secondary} onClick={exportCsv} disabled={!items.length}><Download size={16} /> Export</button>
            {editable && <Link to="/products/new?type=service" className={btn.secondary}><CalendarClock size={16} /> Add service</Link>}
            {editable && <Link to="/products/new?type=stay" className={btn.secondary}><BedDouble size={16} /> Add stay</Link>}
            {editable && <Link to="/products/new" className={btn.primary}><Plus size={16} /> Add product</Link>}
          </>
        }
      />

      <Card padded={false}>
        <div className="px-4 pt-4">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'all', label: 'All', count: items.length },
              { value: 'active', label: 'Active', count: count('active') },
              { value: 'draft', label: 'Draft', count: count('draft') },
              { value: 'archived', label: 'Archived', count: count('archived') },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchInput value={q} onChange={setQ} placeholder="Search name, SKU or brand" />
          <Select label="Category" value={category} onChange={setCategory} options={[['all', 'All categories'], ...categoryOptions(categories)]} />
          <Select label="Stock" value={stock} onChange={setStock} options={[['all', 'Any stock'], ['in', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock']]} />
          <Select label="Sort" value={sort} onChange={setSort} options={[['updated', 'Recently updated'], ['sold', 'Best selling'], ['price-asc', 'Price: low → high'], ['price-desc', 'Price: high → low'], ['stock', 'Stock: low → high']]} />
        </div>

        {editable && selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 mx-4 mb-3 rounded-lg bg-brand-50 border border-brand-200 px-4 py-2.5 text-sm">
            <span className="font-semibold text-brand-900">{selected.length} selected</span>
            <span className="text-brand-200">|</span>
            <button className="font-semibold text-brand-700 hover:underline disabled:opacity-50" disabled={busy} onClick={() => setStatus(selected, 'active')}>Publish</button>
            <button className="font-semibold text-brand-700 hover:underline disabled:opacity-50" disabled={busy} onClick={() => setStatus(selected, 'draft')}>Move to draft</button>
            <button className="font-semibold text-brand-700 hover:underline disabled:opacity-50" disabled={busy} onClick={() => setStatus(selected, 'archived')}>Archive</button>
            <button className="font-semibold text-[#B42318] hover:underline disabled:opacity-50" disabled={busy} onClick={() => setConfirmDelete(selected)}>Delete</button>
            <button className="ml-auto text-[#475467] hover:underline" onClick={() => setSelected([])}>Clear</button>
          </div>
        )}

        {!items.length && (loading || error) ? (
          <LoadState loading={loading} error={error} onRetry={reload} />
        ) : (
          <>
            <Table
              head={
                <>
                  {editable && (
                    <th className={th + ' w-10'}>
                      <Checkbox
                        label="Select all on page"
                        checked={allOnPage}
                        indeterminate={!allOnPage && someOnPage}
                        onChange={(v) => setSelected((s) => (v ? [...new Set([...s, ...pageIds])] : s.filter((id) => !pageIds.includes(id))))}
                      />
                    </th>
                  )}
                  <th className={th}>Product</th>
                  <th className={th}>Category</th>
                  <th className={th + ' text-right'}>Price</th>
                  <th className={th}>Stock</th>
                  <th className={th}>Status</th>
                  <th className={th + ' text-right'}>Sold</th>
                  <th className={th + ' w-12'}><span className="sr-only">Actions</span></th>
                </>
              }
              empty={rows.length === 0 && (
                items.length ? (
                  <EmptyRows
                    title="No products found"
                    message="Try a different search or clear the filters."
                    action={<button className={btn.secondary} onClick={() => { setQ(''); setCategory('all'); setStock('all'); setTab('all'); }}>Clear filters</button>}
                  />
                ) : (
                  <EmptyRows
                    title="No products yet"
                    message="Add your first product, or import a CSV."
                    action={editable ? <Link to="/products/new" className={btn.primary}><Plus size={16} /> Add product</Link> : undefined}
                  />
                )
              )}
            >
              {rows.map((p) => {
                const st = stockState(p);
                return (
                  <tr key={p.id} className={`hover:bg-[#F9FAFB] ${selected.includes(p.id) ? 'bg-brand-50/50' : ''}`}>
                    {editable && (
                      <td className={td}>
                        <Checkbox label={`Select ${p.name}`} checked={selected.includes(p.id)} onChange={(v) => setSelected((s) => (v ? [...s, p.id] : s.filter((x) => x !== p.id)))} />
                      </td>
                    )}
                    <td className={td}>
                      <Link to={`/products/${p.id}`} className="flex items-center gap-3 min-w-[260px] group">
                        {p.image
                          ? <img src={p.image} alt="" className="w-11 h-11 rounded-lg object-contain bg-[#F9FAFB] border border-[#EAECF0]" />
                          : <span className="w-11 h-11 rounded-lg bg-[#F2F4F7] border border-[#EAECF0]" aria-hidden />}
                        <span className="min-w-0">
                          <span className="block font-medium text-[#101828] truncate max-w-[280px] group-hover:text-brand-700">{p.name}</span>
                          <span className="block text-xs text-[#667085]">{p.sku}{p.brand && ` · ${p.brand}`}</span>
                        </span>
                      </Link>
                    </td>
                    <td className={td + ' whitespace-nowrap'}>{p.category}</td>
                    <td className={td + ' text-right whitespace-nowrap tabular-nums'}>
                      <span className="font-medium text-[#101828]">{ksh(p.salePrice ?? p.price)}</span>
                      {p.salePrice !== null && <span className="block text-xs text-[#98A2B3] line-through">{ksh(p.price)}</span>}
                    </td>
                    <td className={td + ' whitespace-nowrap'}>
                      {p.type === 'service' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F4F3FF] text-xs font-medium text-[#5925DC]"><CalendarClock size={12} /> Service</span>
                      ) : p.type === 'stay' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF8FF] text-xs font-medium text-[#175CD3]"><BedDouble size={12} /> Stay</span>
                      ) : (
                        <>
                          <span className={`font-medium tabular-nums ${st === 'out' ? 'text-[#B42318]' : st === 'low' ? 'text-[#B54708]' : 'text-[#101828]'}`}>{p.stock}</span>
                          <span className="ml-2"><StatusBadge status={st} /></span>
                        </>
                      )}
                    </td>
                    <td className={td}><StatusBadge status={p.status} /></td>
                    <td className={td + ' text-right tabular-nums'}>{p.sold}</td>
                    <td className={td + ' text-right'}>
                      {editable ? (
                        <RowMenu onEdit={() => navigate(`/products/${p.id}`)} onDuplicate={() => duplicate(p)} onDelete={() => setConfirmDelete([p.id])} />
                      ) : (
                        <Link to={`/products/${p.id}`} className={btn.icon} aria-label="View"><Eye size={18} /></Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </Table>
            {rows.length > 0 && <Pagination page={page} pages={pages} total={filtered.length} onPage={setPage} />}
          </>
        )}
      </Card>

      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.length === 1 ? 'product' : `${confirmDelete?.length} products`}?`}
        description="This permanently removes the product from your store. Its stock history is kept. This can’t be undone."
        footer={<><button className={btn.secondary} onClick={() => setConfirmDelete(null)}>Cancel</button><button className={btn.danger} disabled={busy} onClick={() => confirmDelete && remove(confirmDelete)}>{busy ? 'Deleting…' : 'Delete'}</button></>}
      >
        <p className="text-sm text-[#475467]">Tip: archive instead if you might sell it again.</p>
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => !busy && setImportOpen(false)}
        title="Import products"
        description="Upload a CSV file. Rows with an existing SKU update that product; new SKUs are created as drafts. Blank cells leave a field unchanged (enter 0 as the sale price to end a sale)."
        footer={
          <>
            <button className={btn.secondary} onClick={() => setImportOpen(false)} disabled={busy}>{importResult ? 'Close' : 'Cancel'}</button>
            {!importResult && <button className={btn.primary} disabled={!importFile || busy} onClick={runImport}>{busy ? 'Importing…' : importFile ? `Import ${importFile.rows.length} rows` : 'Upload and import'}</button>}
          </>
        }
      >
        {importResult ? (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-[#344054]"><b>{importResult.created}</b> created · <b>{importResult.updated}</b> updated · <b className={importResult.errors.length ? 'text-[#B42318]' : ''}>{importResult.errors.length}</b> rows skipped</p>
            {importResult.errors.length > 0 && (
              <ul className="max-h-60 overflow-y-auto rounded-lg border border-[#FECDCA] bg-[#FEF3F2] divide-y divide-[#FECDCA]">
                {importResult.errors.map((e) => (
                  <li key={e.row} className="px-3 py-2 text-[#B42318]">Row {e.row}{e.sku && ` (${e.sku})`}: {e.message}</li>
                ))}
              </ul>
            )}
            <p className="text-xs text-[#667085]">Fix the skipped rows and import the file again; rows that already went in will simply update.</p>
          </div>
        ) : (
          <>
            {importError && <div role="alert" className="mb-4 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{importError}</div>}
            <label className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-[#D0D5DD] px-6 py-10 text-center cursor-pointer hover:border-brand-300 hover:bg-brand-50/40">
              <span className="flex items-center justify-center w-10 h-10 rounded-lg border border-[#EAECF0] text-[#475467]"><FileSpreadsheet size={20} /></span>
              {importFile ? (
                <span className="text-sm"><span className="font-semibold text-[#101828]">{importFile.name}</span> · {importFile.rows.length} rows ready<span className="block text-xs text-brand-700 mt-1">Choose a different file</span></span>
              ) : (
                <>
                  <span className="text-sm"><span className="font-semibold text-brand-700">Click to choose a CSV file</span></span>
                  <span className="text-xs text-[#667085]">CSV (UTF-8), up to 10MB. Saving from Excel: File → Save As → CSV UTF-8.</span>
                </>
              )}
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={pickImportFile} />
            </label>
            <p className="mt-3 text-xs text-[#667085]">Columns: {importColumns().join(', ')}. Category must match an existing category name. A file exported from this page can be imported back.</p>
            <button type="button" className="mt-3 text-sm font-semibold text-brand-700 hover:text-brand-800" onClick={downloadTemplate}>Download template</button>
          </>
        )}
      </Modal>

      {toasts}
    </>
  );
}
