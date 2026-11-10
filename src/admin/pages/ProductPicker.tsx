import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import { fetchProducts, type ListedProduct } from '../../components/browse/storefront';
import { formatKsh } from '../../data/mock';
import { btn } from '../ui';

/**
 * Page builder field: pick items from the live catalogue (products, bookable services, stays).
 * Only active items in visible categories are listed, because those are what shoppers can buy or book.
 */

const KIND: Record<string, string> = { physical: 'Product', service: 'Service', stay: 'Stay' };

function useItems(ids: number[]) {
  const [items, setItems] = useState<ListedProduct[]>([]);
  const key = ids.join(',');
  useEffect(() => {
    if (!key) { setItems([]); return; }
    let live = true;
    fetchProducts({ ids: key, limit: ids.length }).then((r) => live && setItems(r.items)).catch(() => undefined);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return items;
}

function Row({ p, children }: { p: ListedProduct | undefined; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <span className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-[#EAECF0] bg-[#F9FAFB]">{p?.image && <img src={p.image} alt="" className="h-full w-full object-contain" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-[#101828]">{p?.name ?? 'Item not found (inactive or deleted)'}</span>
        {p && <span className="block text-xs text-[#667085]">{KIND[p.type ?? 'physical'] ?? 'Item'} · {formatKsh(p.price)}{p.type === 'stay' ? ' / night' : ''}{!p.inStock && ' · Out of stock'}</span>}
      </span>
      {children}
    </div>
  );
}

export function ProductPicker({ value, onChange, multiple, disabled }: {
  value: number[]; onChange: (ids: number[]) => void; multiple: boolean; disabled?: boolean;
}) {
  const chosen = useItems(value);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<ListedProduct[] | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = setTimeout(() => {
      fetchProducts({ q: q.trim() || undefined, limit: 20, sort: 'popular' })
        .then((r) => live && setResults(r.items))
        .catch(() => live && setResults([]));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q, open]);

  const pick = (id: number) => {
    if (multiple) { if (!value.includes(id)) onChange([...value, id]); }
    else { onChange([id]); setOpen(false); }
  };
  const move = (i: number, dir: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0]">
          {value.map((id, i) => (
            <li key={id}>
              <Row p={chosen.find((x) => x.id === id)}>
                {!disabled && <>
                  {multiple && <>
                    <button type="button" className={btn.icon + ' w-8 h-8'} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={14} /></button>
                    <button type="button" className={btn.icon + ' w-8 h-8'} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={14} /></button>
                  </>}
                  <button type="button" className={btn.icon + ' w-8 h-8 hover:text-[#B42318]'} onClick={() => onChange(value.filter((x) => x !== id))} aria-label="Remove"><X size={14} /></button>
                </>}
              </Row>
            </li>
          ))}
        </ul>
      )}
      {!disabled && (open ? (
        <div className="rounded-lg border border-brand-200">
          <div className="flex items-center gap-2 border-b border-[#EAECF0] px-3">
            <Search size={16} className="text-[#98A2B3]" />
            <input autoFocus className="h-10 flex-1 bg-transparent text-sm outline-none" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products, services and stays…" aria-label="Search the catalogue" />
            <button type="button" className={btn.icon + ' w-8 h-8'} onClick={() => setOpen(false)} aria-label="Close"><X size={14} /></button>
          </div>
          <ul className="max-h-64 overflow-y-auto">
            {results === null && <li className="px-3 py-3 text-sm text-[#667085]">Loading…</li>}
            {results?.length === 0 && <li className="px-3 py-3 text-sm text-[#667085]">Nothing found. Only active items in visible categories can be shown.</li>}
            {results?.map((p) => {
              const on = value.includes(p.id);
              return (
                <li key={p.id}>
                  <button type="button" disabled={on} onClick={() => pick(p.id)} className="w-full text-left hover:bg-brand-50/50 disabled:opacity-50">
                    <Row p={p}><span className="text-xs font-semibold text-brand-700">{on ? 'Added' : multiple ? 'Add' : 'Choose'}</span></Row>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <button type="button" className={btn.secondary + ' h-9 self-start'} onClick={() => { setOpen(true); setResults(null); }}>
          <Search size={16} /> {multiple ? (value.length ? 'Add more items' : 'Choose items') : value.length ? 'Change item' : 'Choose an item'}
        </button>
      ))}
    </div>
  );
}
