import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

/** Lightweight app-wide toast. Call `toast(...)` from anywhere; `<Toaster />` is mounted once in App. */
export interface ToastOptions {
  message: string;
  image?: string;
  actionLabel?: string;
  actionTo?: string;
}

interface ToastEntry extends ToastOptions {
  id: number;
}

let nextId = 1;
const listeners = new Set<(t: ToastEntry) => void>();

export function toast(opts: ToastOptions | string) {
  const entry = { id: nextId++, ...(typeof opts === 'string' ? { message: opts } : opts) };
  listeners.forEach((l) => l(entry));
}

const DURATION = 3000;

export function Toaster() {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  useEffect(() => {
    const add = (t: ToastEntry) => {
      // Keep at most 3 on screen; newest at the bottom.
      setToasts((list) => [...list.slice(-2), t]);
      window.setTimeout(() => setToasts((list) => list.filter((x) => x.id !== t.id)), DURATION);
    };
    listeners.add(add);
    return () => {
      listeners.delete(add);
    };
  }, []);

  const dismiss = (id: number) => setToasts((list) => list.filter((x) => x.id !== id));

  return (
    <div
      aria-live="polite"
      role="status"
      className="fixed z-[1000] bottom-4 right-4 left-4 sm:left-auto flex flex-col items-end gap-2 pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-3 w-full max-w-sm p-3 pr-2 rounded-xl bg-white border border-[#eaecf0] shadow-[0px_12px_16px_-4px_rgba(16,24,40,0.08),0px_4px_6px_-2px_rgba(16,24,40,0.03)] animate-[toastIn_200ms_ease-out]"
        >
          {t.image ? (
            <img src={t.image} alt="" className="w-10 h-10 rounded-lg object-cover border border-[#eaecf0] shrink-0" />
          ) : (
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-[#ecfdf3] text-[#039855] shrink-0" aria-hidden>
              ✓
            </span>
          )}
          <p className="flex-1 min-w-0 text-sm font-medium text-[#101828] line-clamp-2">{t.message}</p>
          {t.actionLabel && t.actionTo && (
            <Link
              to={t.actionTo}
              onClick={() => dismiss(t.id)}
              className="shrink-0 px-2.5 py-1.5 rounded-md text-sm font-semibold text-brand-700 hover:bg-brand-50"
            >
              {t.actionLabel}
            </Link>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismiss(t.id)}
            className="shrink-0 w-7 h-7 rounded-md text-[#98A2B3] hover:bg-[#f2f4f7] hover:text-[#475467]"
          >
            ✕
          </button>
        </div>
      ))}
      <style>{`@keyframes toastIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
    </div>
  );
}
