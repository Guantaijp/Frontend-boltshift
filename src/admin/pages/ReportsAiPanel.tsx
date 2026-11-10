import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Info, Loader2, RefreshCw, Sparkles, TrendingDown, X } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { useAdmin } from '../auth';
import { InsightLink, ReportInsights, ReportRange, ReportsAiStatus, reportsApi } from '../reports';
import { btn } from '../ui';
import type { Area } from '../data';

/** Where each suggested action leads, and the permission needed to open it. */
const LINKS: Record<Exclude<InsightLink, 'none'>, { to: string; label: string; perm: Area }> = {
  products: { to: '/products', label: 'Products', perm: 'products' },
  inventory: { to: '/inventory', label: 'Inventory', perm: 'inventory' },
  orders: { to: '/orders', label: 'Orders', perm: 'orders' },
  customers: { to: '/customers', label: 'Customers', perm: 'customers' },
  vouchers: { to: '/marketing/vouchers', label: 'Vouchers', perm: 'marketing' },
  'flash-deals': { to: '/marketing/flash-deals', label: 'Flash deals', perm: 'marketing' },
  homepage: { to: '/marketing/homepage', label: 'Homepage', perm: 'marketing' },
};

const TONE = {
  good: { icon: CheckCircle2, cls: 'text-[#067647] bg-[#ECFDF3]' },
  warning: { icon: AlertTriangle, cls: 'text-[#B54708] bg-[#FFFAEB]' },
  bad: { icon: TrendingDown, cls: 'text-[#B42318] bg-[#FEF3F2]' },
  info: { icon: Info, cls: 'text-[#175CD3] bg-[#EFF8FF]' },
} as const;

let statusCache: Promise<ReportsAiStatus> | null = null;
const loadStatus = () => (statusCache ??= reportsApi.aiStatus().catch((e) => { statusCache = null; return { available: false as const, reason: apiErrorMessage(e) }; }));

const fmtTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * "AI analysis" at the top of Reports: a plain-language read of the period with
 * suggested next steps. Only runs when asked (each run is a paid AI call); the
 * result for each range is kept while the admin flips between ranges.
 */
export function ReportsAiPanel({ range, rangeLabel }: { range: ReportRange; rangeLabel: string }) {
  const { can } = useAdmin();
  const [status, setStatus] = useState<ReportsAiStatus | null>(null);
  const [byRange, setByRange] = useState<Partial<Record<ReportRange, ReportInsights>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState(false);

  useEffect(() => { void loadStatus().then(setStatus); }, []);
  useEffect(() => { setError(''); }, [range]);

  const insights = byRange[range];

  const run = async (fresh = false) => {
    setBusy(true);
    setError('');
    setHidden(false);
    const forRange = range;
    try {
      const r = await reportsApi.insights(forRange, fresh);
      setByRange((m) => ({ ...m, [forRange]: r }));
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t analyse the report. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (!status) return null;

  if (!status.available) {
    return (
      <p className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-[#667085]">
        <Sparkles size={14} className="text-[#98A2B3]" /> AI analysis is unavailable: {status.reason}
        {can('settings') && <Link to="/settings?tab=ai" className="font-semibold text-brand-700 hover:underline">Set up AI</Link>}
      </p>
    );
  }

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[#F4F3FF] text-[#6938EF]"><Sparkles size={16} /></span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#101828]">AI analysis</p>
          <p className="text-xs text-[#667085]">
            {insights
              ? `${rangeLabel} · ${fmtTime(insights.generatedAt)} · ${status.provider}`
              : `What stands out in ${rangeLabel.toLowerCase()}, and what to do next.`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {insights ? (
          <>
            <button type="button" className={btn.secondary} onClick={() => run(true)} disabled={busy} title="Ask the AI again with the latest numbers">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Regenerate
            </button>
            <button type="button" className="p-2 rounded-lg text-[#667085] hover:bg-[#F2F4F7]" onClick={() => setHidden((h) => !h)} aria-label={hidden ? 'Show analysis' : 'Hide analysis'} title={hidden ? 'Show' : 'Hide'}>
              {hidden ? <Sparkles size={16} /> : <X size={16} />}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => run()}
            disabled={busy}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[#D9D6FE] bg-[#F4F3FF] text-sm font-semibold text-[#5925DC] hover:bg-[#EBE9FE] disabled:opacity-60 disabled:cursor-wait"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {busy ? 'Analysing…' : 'Analyse with AI'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <section className="mb-6 rounded-xl border border-[#D9D6FE] bg-gradient-to-br from-[#FAFAFF] to-white p-5" aria-busy={busy}>
      {header}

      {error && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">
          <span className="flex items-center gap-2"><AlertTriangle size={16} /> {error}</span>
          <button type="button" className="font-semibold hover:underline" onClick={() => run(!!insights)}>Try again</button>
        </div>
      )}

      {busy && !insights && (
        <p className="mt-4 text-sm text-[#667085]">Reading your sales, products and customers… this can take up to a minute.</p>
      )}

      {insights && !hidden && (
        <div className={busy ? 'mt-5 opacity-60 transition-opacity' : 'mt-5 transition-opacity'}>
          <p className="text-base font-semibold text-[#101828]">{insights.headline}</p>
          {insights.summary && <p className="mt-1.5 text-sm leading-6 text-[#475467]">{insights.summary}</p>}

          <div className="mt-5 grid grid-cols-1 gap-6 wide:grid-cols-2">
            {insights.findings.length > 0 && (
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#667085]">What stands out</h3>
                <ul className="flex flex-col gap-3">
                  {insights.findings.map((f, i) => {
                    const t = TONE[f.tone] ?? TONE.info;
                    const Icon = t.icon;
                    return (
                      <li key={i} className="flex gap-3">
                        <span className={`flex items-center justify-center w-7 h-7 shrink-0 rounded-full ${t.cls}`}><Icon size={14} /></span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#101828]">{f.title}</p>
                          <p className="text-sm text-[#475467]">{f.detail}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {insights.actions.length > 0 && (
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#667085]">Suggested next steps</h3>
                <ol className="flex flex-col gap-3">
                  {insights.actions.map((a, i) => {
                    const link = a.link !== 'none' ? LINKS[a.link] : undefined;
                    return (
                      <li key={i} className="flex gap-3 rounded-lg border border-[#EAECF0] bg-white p-3">
                        <span className="flex items-center justify-center w-6 h-6 shrink-0 rounded-full bg-[#F4F3FF] text-xs font-semibold text-[#5925DC]">{i + 1}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#101828]">{a.title}</p>
                          <p className="text-sm text-[#475467]">{a.detail}</p>
                          {link && can(link.perm) && (
                            <Link to={link.to} className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
                              Go to {link.label} <ArrowRight size={14} />
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>

          <p className="mt-4 text-xs text-[#98A2B3]">
            Written by AI from the numbers on this page — check before acting. Customer names and emails are not shared with the AI provider.
          </p>
        </div>
      )}
    </section>
  );
}
