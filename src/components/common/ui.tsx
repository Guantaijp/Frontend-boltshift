import React from 'react';
import { Link } from 'react-router-dom';

// Shared class strings so every new screen uses the same button/input styles.
export const btnPrimary =
  'inline-flex justify-center items-center gap-2 px-[18px] py-2.5 rounded-lg bg-brand-700 hover:bg-brand-800 border border-brand-700 text-white text-base font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const btnSecondary =
  'inline-flex justify-center items-center gap-2 px-[18px] py-2.5 rounded-lg bg-white hover:bg-[#F9FAFB] border border-[#d0d5dd] text-[#344054] text-base font-semibold shadow-sm transition-colors';
export const btnLink = 'text-sm font-semibold text-brand-700 hover:text-brand-800';
export const inputCls =
  'put appearance-none w-full border border-[#d0d5dd] rounded-lg py-2.5 px-3.5 text-[#101828] placeholder:text-[#667085] focus:outline-none';
export const labelCls = 'text-sm font-medium text-[#344054]';
export const cardCls = 'rounded-xl border border-[#eaecf0] bg-white';

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 w-full">
      <span className={labelCls}>{label}</span>
      {children}
      {hint && <span className="text-sm text-[#475467]">{hint}</span>}
    </label>
  );
}

export interface Crumb {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-3 p-4 text-sm font-medium">
      <Link to="/" aria-label="Home" className="text-[#475467] hover:text-brand-700">
        <svg width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden>
          <path d="M6.667 14.167h6.666M9.181 2.303 3.53 6.7c-.378.294-.567.44-.703.625a1.667 1.667 0 0 0-.265.542c-.062.22-.062.46-.062.938v6.03c0 .933 0 1.4.182 1.756.16.314.415.569.728.729.357.181.824.181 1.757.181h9.666c.934 0 1.4 0 1.757-.181.314-.16.569-.415.728-.729.182-.356.182-.823.182-1.756v-6.03c0-.479 0-.718-.062-.938a1.667 1.667 0 0 0-.265-.542c-.136-.184-.325-.331-.703-.625L10.82 2.303c-.293-.227-.44-.341-.6-.385a.833.833 0 0 0-.436 0c-.162.044-.308.158-.601.385Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
      {items.map((c, i) => {
        const last = i === items.length - 1;
        return (
          <span key={i} className="flex items-center gap-3">
            <svg width={16} height={16} viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M6 12l4-4-4-4" stroke="#D0D5DD" strokeWidth={1.33} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {c.to && !last ? (
              <Link to={c.to} className="text-[#475467] hover:text-brand-700">{c.label}</Link>
            ) : (
              <span className={last ? 'font-semibold text-brand-700' : 'text-[#475467]'}>{c.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function PageTitle({ icon, title, subtitle, action }: { icon?: React.ReactNode; title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between items-center gap-4 px-4 py-3">
      <div className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-black">
          {icon}
          {title}
        </h1>
        {subtitle && <p className="text-base text-[#475467]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon, title, message, actionLabel, actionTo,
}: { icon?: React.ReactNode; title: string; message: string; actionLabel?: string; actionTo?: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-4 py-16 px-4">
      <div className="flex items-center justify-center w-14 h-14 rounded-full bg-brand-50 border-8 border-brand-50/50 text-brand-700 text-2xl">
        {icon ?? (
          <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="m21 21-4.35-4.35M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <div className="flex flex-col gap-1 max-w-sm">
        <p className="text-lg font-semibold text-[#101828]">{title}</p>
        <p className="text-sm text-[#475467]">{message}</p>
      </div>
      {actionLabel && actionTo && (
        <Link to={actionTo} className={btnPrimary}>{actionLabel}</Link>
      )}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-[#EAECF0] ${className}`} aria-hidden />;
}

export function ProductCardSkeleton() {
  return (
    <div className={`${cardCls} p-3 flex flex-col gap-3`}>
      <Skeleton className="h-44 w-full rounded-lg" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-2/5" />
      <Skeleton className="h-9 w-full rounded-lg" />
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <div className="flex items-center justify-center w-12 h-12 rounded-full bg-[#FEE4E2] text-[#D92D20] font-bold">!</div>
      <p className="text-base font-semibold text-[#101828]">Something went wrong</p>
      <p className="text-sm text-[#475467]">{message}</p>
      {onRetry && <button onClick={onRetry} className={btnSecondary}>Try again</button>}
    </div>
  );
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={14} height={14} viewBox="0 0 20 20" aria-hidden>
          <path
            d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z"
            fill={rating >= i ? '#FDB022' : rating >= i - 0.5 ? 'url(#half)' : '#EAECF0'}
          />
          <defs>
            <linearGradient id="half"><stop offset="50%" stopColor="#FDB022" /><stop offset="50%" stopColor="#EAECF0" /></linearGradient>
          </defs>
        </svg>
      ))}
    </span>
  );
}

const statusStyles: Record<string, string> = {
  pending: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89]',
  processing: 'bg-brand-50 text-brand-800 border-brand-200',
  shipped: 'bg-brand-50 text-brand-800 border-brand-200',
  delivered: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]',
  cancelled: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-medium capitalize ${statusStyles[status] ?? statusStyles.pending}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
