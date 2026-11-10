import { KeyboardEvent as ReactKeyboardEvent, ReactNode, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';

// ---------- Styles ----------
export const btn = {
  primary: 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
  secondary: 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-white hover:bg-[#F9FAFB] border border-[#D0D5DD] text-[#344054] text-sm font-semibold shadow-sm transition-colors disabled:opacity-50',
  danger: 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#D92D20] hover:bg-[#B42318] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50',
  ghost: 'inline-flex items-center justify-center gap-2 h-9 px-3 rounded-lg text-[#475467] hover:bg-[#F2F4F7] hover:text-[#101828] text-sm font-semibold transition-colors',
  icon: 'inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#667085] hover:bg-[#F2F4F7] hover:text-[#101828] transition-colors',
};
export const input = 'w-full h-10 px-3 rounded-lg border border-[#D0D5DD] bg-white text-sm text-[#101828] placeholder:text-[#98A2B3] shadow-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:bg-[#F9FAFB]';
export const textarea = 'w-full px-3 py-2 rounded-lg border border-[#D0D5DD] bg-white text-sm text-[#101828] placeholder:text-[#98A2B3] shadow-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100';

// ---------- Layout pieces ----------
export function PageHeader({ title, description, actions, back }: { title: string; description?: string; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 mb-6">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-[#101828]">{title}</h1>
          {description && <p className="mt-1 text-sm text-[#475467]">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({ title, description, actions, children, className = '', padded = true }: {
  title?: ReactNode; description?: string; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean;
}) {
  return (
    <section className={`rounded-xl border border-[#EAECF0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-[#EAECF0]">
          <div className="min-w-0 max-w-full">
            <h2 className="text-base font-semibold text-[#101828]">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-[#475467]">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

export function Field({ label, hint, error, children, required }: { label: string; hint?: string; error?: string; children: ReactNode; required?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5 min-w-0">
      <span className="text-sm font-medium text-[#344054]">{label}{required && <span className="text-[#D92D20]"> *</span>}</span>
      {children}
      {error ? <span className="text-sm text-[#D92D20]">{error}</span> : hint && <span className="text-xs text-[#667085]">{hint}</span>}
    </label>
  );
}

// ---------- Badges ----------
type Tone = 'gray' | 'brand' | 'green' | 'amber' | 'red' | 'orange' | 'violet';
const tones: Record<Tone, string> = {
  gray: 'bg-[#F9FAFB] text-[#344054] border-[#EAECF0]',
  brand: 'bg-brand-50 text-brand-800 border-brand-200',
  green: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]',
  amber: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89]',
  red: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
  orange: 'bg-accent-50 text-accent-700 border-accent-200',
  violet: 'bg-[#F4F3FF] text-[#5925DC] border-[#D9D6FE]',
};

export function Badge({ tone = 'gray', children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${tones[tone]}`}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

const statusTone: Record<string, Tone> = {
  // orders
  pending: 'amber', paid: 'brand', packed: 'violet', shipped: 'brand', delivered: 'green', cancelled: 'gray', refunded: 'red',
  // products
  active: 'green', draft: 'gray', archived: 'amber',
  // stock
  in: 'green', low: 'amber', out: 'red',
  // returns
  requested: 'amber', approved: 'brand', picked_up: 'violet', inspected: 'violet', rejected: 'gray',
  failed: 'red',
};
const statusText: Record<string, string> = { in: 'In stock', low: 'Low stock', out: 'Out of stock', picked_up: 'Picked up' };

export function StatusBadge({ status }: { status: string }) {
  const label = statusText[status] ?? status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
  return <Badge tone={statusTone[status] ?? 'gray'}>{label}</Badge>;
}

// ---------- Table ----------
export function Table({ head, children, empty }: { head: ReactNode; children: ReactNode; empty?: ReactNode }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-[#F9FAFB] text-left text-xs font-medium text-[#475467] border-b border-[#EAECF0]">
          <tr>{head}</tr>
        </thead>
        <tbody className="divide-y divide-[#EAECF0]">{children}</tbody>
      </table>
      {empty}
    </div>
  );
}
export const th = 'px-4 py-3 font-medium whitespace-nowrap';
export const td = 'px-4 py-3 text-[#475467] align-middle';

export function Pagination({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[#EAECF0] text-sm text-[#475467]">
      <span>Page {page} of {Math.max(pages, 1)} · {total} results</span>
      <div className="flex gap-2">
        <button className={btn.secondary + ' h-9'} disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /> Previous</button>
        <button className={btn.secondary + ' h-9'} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <ChevronRight size={16} /></button>
      </div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full max-w-xs">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085]" aria-hidden />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={input + ' pl-9'} />
    </div>
  );
}

export function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={input.replace('w-full ', '') + ' w-auto pr-8'}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

/** Underlined tab bar with optional counts. */
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-[#EAECF0]" role="tablist">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={`flex items-center gap-2 px-3 pb-3 pt-1 border-b-2 text-sm font-semibold whitespace-nowrap ${active ? 'border-brand-700 text-brand-700' : 'border-transparent text-[#667085] hover:text-[#344054]'}`}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={`px-2 py-0.5 rounded-full text-xs ${active ? 'bg-brand-50 text-brand-700' : 'bg-[#F2F4F7] text-[#344054]'}`}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled, title }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} disabled={disabled} title={title}
      className={`relative w-9 h-5 shrink-0 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${checked ? 'bg-brand-700' : 'bg-[#EAECF0]'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
    </button>
  );
}

export function Checkbox({ checked, onChange, label, indeterminate = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; indeterminate?: boolean }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      ref={(el) => { if (el) el.indeterminate = indeterminate; }}
      onChange={(e) => onChange(e.target.checked)}
      className="w-4 h-4 rounded border-[#D0D5DD] accent-brand-700 cursor-pointer"
    />
  );
}

// ---------- Overlays ----------
function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
}

export function Modal({ open, onClose, title, description, children, footer, width = 'max-w-lg' }: {
  open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; width?: string;
}) {
  useEscape(onClose);
  if (!open) return null;
  // Rendered on <body>: inside the header (backdrop-blur) "fixed" would be relative to the header, not the window.
  return createPortal(
    <div className="fixed inset-0 z-[3000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#0C111D]/60 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={`relative w-full ${width} max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-xl`}>
        <div className="flex items-start justify-between gap-4 p-6 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#101828]">{title}</h2>
            {description && <p className="mt-1 text-sm text-[#475467]">{description}</p>}
          </div>
          <button className={btn.icon} onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="px-6 pb-6">{children}</div>
        {footer && <div className="flex justify-end gap-3 px-6 py-4 border-t border-[#EAECF0]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEscape(onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[3000] flex justify-end">
      <div className="absolute inset-0 bg-[#0C111D]/50" onClick={onClose} />
      <aside role="dialog" aria-modal="true" className="relative w-full max-w-md h-full flex flex-col bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#EAECF0]">
          <div className="min-w-0 text-lg font-semibold text-[#101828]">{title}</div>
          <button className={btn.icon} onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-3 px-6 py-4 border-t border-[#EAECF0]">{footer}</div>}
      </aside>
    </div>,
    document.body,
  );
}

export function EmptyRows({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center gap-2 py-14 px-4">
      <div className="flex items-center justify-center w-12 h-12 rounded-full bg-brand-50 text-brand-700 mb-2"><Search size={22} /></div>
      <p className="text-base font-semibold text-[#101828]">{title}</p>
      <p className="text-sm text-[#475467] max-w-sm">{message}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** Small transient confirmation, bottom-right. */
export function Toast({ message, onDone, tone = 'success' }: { message: string | null; onDone: () => void; tone?: 'success' | 'error' }) {
  useEffect(() => {
    if (!message) return;
    // Errors stay up longer so they can be read.
    const t = setTimeout(onDone, tone === 'error' ? 6000 : 2800);
    return () => clearTimeout(t);
  }, [message, onDone, tone]);
  if (!message) return null;
  const error = tone === 'error';
  return (
    <div role={error ? 'alert' : 'status'} className={`fixed bottom-6 right-6 z-[3100] flex items-center gap-3 max-w-md rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${error ? 'bg-[#B42318]' : 'bg-[#101828]'}`}>
      <span className={`flex items-center justify-center shrink-0 w-5 h-5 rounded-full text-xs ${error ? 'bg-white/20' : 'bg-[#17B26A]'}`}>{error ? '!' : '✓'}</span>
      {message}
      {error && <button onClick={onDone} className="ml-1 text-white/80 hover:text-white" aria-label="Dismiss">✕</button>}
    </div>
  );
}

/** Success + error toasts for a page: `notify('Saved')`, `fail(err)`. */
export function useToasts() {
  const [ok, setOk] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const clearOk = useCallback(() => setOk(null), []);
  const clearErr = useCallback(() => setErr(null), []);
  return {
    notify: setOk,
    failMessage: setErr,
    toasts: (
      <>
        <Toast message={ok} onDone={clearOk} />
        <Toast message={err} onDone={clearErr} tone="error" />
      </>
    ),
  };
}

/** Free-text chips: Enter or comma adds, Backspace on empty removes the last. */
export function ChipInput({ values, onChange, placeholder }: { values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [text, setText] = useState('');
  const add = () => {
    const v = text.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setText('');
  };
  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
    if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1));
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 min-h-10 px-2 py-1.5 rounded-lg border border-[#D0D5DD] bg-white shadow-sm focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
      {values.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md border border-[#D0D5DD] text-sm text-[#344054]">
          {v}
          <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="text-[#98A2B3] hover:text-[#475467]"><X size={14} /></button>
        </span>
      ))}
      <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} onBlur={add} placeholder={values.length ? '' : placeholder} className="flex-1 min-w-[120px] h-7 text-sm outline-none" />
    </div>
  );
}
