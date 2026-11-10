import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Clock, Coins, Loader2, RefreshCw, Send, XCircle } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { type AiProvider, type AiUsageQuery, type AiUsageReport, type AiUsageTotals, aiApi } from '../settings';
import { Badge, Pagination, Select, Table, btn, td, th } from '../ui';
import { PROVIDERS } from './SettingsAi';

/**
 * Settings → AI usage: every call the store made to an AI provider — tokens, how many
 * worked or failed and why, how long they took, and which feature and person asked.
 */

const PER_PAGE = 20;
const num = (n: number) => n.toLocaleString('en-GB');
/** 1234567 → "1.2M", 45210 → "45.2k" */
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}k` : num(n));
const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s` : '—');
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const dayLabel = (s: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(`${s}T12:00:00Z`));
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const SUCCESS = 'rgb(var(--brand-600))';
const FAILED = '#D92D20';

export default function AiUsageTab() {
  const [q, setQ] = useState<AiUsageQuery>({ days: 30, page: 1, perPage: PER_PAGE });
  const [r, setR] = useState<AiUsageReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    aiApi.usage(q).then(setR).catch((e) => setError(apiErrorMessage(e, 'Couldn’t load AI usage.'))).finally(() => setLoading(false));
  }, [q]);
  useEffect(load, [load]);

  const set = (patch: AiUsageQuery) => setQ((x) => ({ ...x, page: 1, ...patch }));
  const t = r?.totals;

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-wrap items-center gap-3">
        <Select label="Period" value={String(q.days)} onChange={(v) => set({ days: Number(v) })} options={[['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months']]} />
        <Select label="Provider" value={q.provider ?? ''} onChange={(v) => set({ provider: (v || undefined) as AiProvider | undefined })} options={[['', 'All providers'], ...(Object.keys(PROVIDERS) as AiProvider[]).map((p) => [p, PROVIDERS[p].name] as [string, string])]} />
        <Select label="Feature" value={q.feature ?? ''} onChange={(v) => set({ feature: v || undefined })} options={[['', 'All features'], ...(r?.features ?? []).map((f) => [f.value, f.label] as [string, string])]} />
        <button type="button" className={btn.ghost + ' ml-auto'} onClick={load} disabled={loading}>{loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Refresh</button>
      </div>

      {error ? (
        <div className="flex flex-col items-center gap-3 py-12 text-sm text-[#B42318]"><p className="flex items-center gap-2"><AlertTriangle size={16} /> {error}</p><button type="button" className={btn.secondary} onClick={load}>Try again</button></div>
      ) : !r || !t ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-[#475467]"><Loader2 size={16} className="animate-spin" /> Loading AI usage…</p>
      ) : t.calls === 0 && !q.provider && !q.feature ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#D0D5DD] py-14 text-center">
          <Send size={22} className="text-brand-700" />
          <p className="font-semibold text-[#101828]">No AI calls in this period</p>
          <p className="max-w-md text-sm text-[#475467]">Calls appear here as soon as anyone uses “Fill in with AI”, writes a page with AI, or sends a prompt from Settings → AI → Try it.</p>
        </div>
      ) : (
        <>
          {/* Headline numbers */}
          <div className="grid gap-3 grid-cols-2 tab:grid-cols-3 desk:grid-cols-5">
            <Tile icon={Send} label="Prompts sent" value={num(t.calls)} />
            <Tile icon={CheckCircle2} label="Succeeded" value={num(t.succeeded)} sub={t.successRate !== null ? `${t.successRate}% success rate` : undefined} />
            <Tile icon={XCircle} label="Failed" value={num(t.failed)} sub={t.calls ? `${Math.round((t.failed / t.calls) * 1000) / 10}% of calls` : undefined} warn={t.failed > 0} />
            <Tile icon={Coins} label="Tokens used" value={short(t.totalTokens)} sub={`${short(t.inputTokens)} in · ${short(t.outputTokens)} out`} />
            <Tile icon={Clock} label="Avg. answer time" value={secs(t.avgMs)} sub="successful calls" />
          </div>

          <DailyChart report={r} />

          <div className="grid gap-6 desk:grid-cols-2">
            <Breakdown title="By provider & model" rows={r.byProvider.map((x) => ({ key: `${x.provider}-${x.model}`, name: PROVIDERS[x.provider]?.name ?? x.provider, detail: x.model, ...x }))} />
            <Breakdown title="By feature" rows={r.byFeature.map((x) => ({ key: x.feature, name: x.label, detail: '', ...x }))} />
          </div>

          {r.topErrors.length > 0 && (
            <section className="rounded-xl border border-[#EAECF0] bg-white">
              <h3 className="border-b border-[#EAECF0] px-4 py-3 text-sm font-semibold text-[#101828]">Most common failures</h3>
              <ul className="divide-y divide-[#EAECF0]">
                {r.topErrors.map((e) => (
                  <li key={e.error} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm">
                    <span className="flex min-w-0 items-start gap-2 text-[#344054]"><XCircle size={16} className="mt-0.5 shrink-0 text-[#D92D20]" /> <span className="break-words">{e.error || 'Unknown error'}</span></span>
                    <span className="shrink-0 text-xs text-[#667085]">{num(e.count)}× · last {when(e.last)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Every call */}
          <section className="rounded-xl border border-[#EAECF0] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECF0] px-4 py-3">
              <h3 className="text-sm font-semibold text-[#101828]">Calls</h3>
              <Select label="Result" value={q.status ?? ''} onChange={(v) => set({ status: (v || undefined) as 'success' | 'failed' | undefined })} options={[['', 'All results'], ['success', 'Succeeded'], ['failed', 'Failed']]} />
            </div>
            <Table
              head={<>
                <th className={th + ' w-8'} aria-label="Expand" />
                <th className={th}>When</th>
                <th className={th}>Feature</th>
                <th className={th}>Model</th>
                <th className={th}>Result</th>
                <th className={th + ' text-right'}>Tokens in / out</th>
                <th className={th + ' text-right'}>Time</th>
                <th className={th}>By</th>
              </>}
              empty={r.calls.length === 0 ? <p className="py-10 text-center text-sm text-[#667085]">No calls match these filters.</p> : undefined}
            >
              {r.calls.map((c) => {
                const isOpen = open === c.id;
                return (
                  <Fragment key={c.id}>
                    <tr className="cursor-pointer hover:bg-[#F9FAFB]" onClick={() => setOpen(isOpen ? null : c.id)} aria-expanded={isOpen}>
                      <td className={td}>{isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</td>
                      <td className={td + ' whitespace-nowrap'}>{when(c.at)}</td>
                      <td className={td}>
                        <span className="block text-[#101828]">{c.featureLabel}</span>
                        {c.attempt > 1 && <span className="block text-xs text-[#667085]">Retry #{c.attempt - 1}</span>}
                      </td>
                      <td className={td}>
                        <span className="block whitespace-nowrap text-[#101828]">{PROVIDERS[c.provider]?.name ?? c.provider}</span>
                        <span className="block text-xs text-[#667085]">{c.model}{c.kind === 'image' ? ' · picture' : ''}</span>
                      </td>
                      <td className={td}>{c.status === 'success' ? <Badge tone="green">Succeeded</Badge> : <Badge tone="red">Failed</Badge>}</td>
                      <td className={td + ' whitespace-nowrap text-right tabular-nums'}>{num(c.inputTokens)} / {num(c.outputTokens)}</td>
                      <td className={td + ' whitespace-nowrap text-right tabular-nums'}>{secs(c.durationMs)}</td>
                      <td className={td + ' whitespace-nowrap'}>{c.actorName || '—'}</td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-[#F9FAFB]">
                        <td colSpan={8} className="px-4 py-4">
                          <div className="grid gap-4 desk:grid-cols-2">
                            <div className="min-w-0">
                              <p className="text-xs font-medium uppercase tracking-wide text-[#667085]">Prompt <span className="normal-case tracking-normal">({num(c.promptChars)} characters{c.promptChars > c.prompt.length ? ', start shown' : ''})</span></p>
                              <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#EAECF0] bg-white p-3 text-xs text-[#344054]">{c.prompt || '—'}</pre>
                            </div>
                            <div className="min-w-0">
                              {c.status === 'failed' ? (
                                <>
                                  <p className="text-xs font-medium uppercase tracking-wide text-[#B42318]">Why it failed</p>
                                  <p className="mt-1 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] p-3 text-sm text-[#B42318]">{c.error || 'Unknown error'}</p>
                                  {c.response && <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#EAECF0] bg-white p-3 text-xs text-[#344054]">{c.response}</pre>}
                                </>
                              ) : (
                                <>
                                  <p className="text-xs font-medium uppercase tracking-wide text-[#667085]">Answer <span className="normal-case tracking-normal">({c.kind === 'image' ? 'picture' : `${num(c.responseChars)} characters${c.responseChars > c.response.length ? ', start shown' : ''}`})</span></p>
                                  <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#EAECF0] bg-white p-3 text-xs text-[#344054]">{c.kind === 'image' ? 'Picture saved to the media library.' : c.response || '—'}</pre>
                                </>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </Table>
            {r.total > PER_PAGE && <Pagination page={r.page} pages={Math.ceil(r.total / PER_PAGE)} total={r.total} onPage={(page) => setQ((x) => ({ ...x, page }))} />}
          </section>
          <p className="text-xs text-[#667085]">Token counts are what each provider reports; check your provider’s dashboard for billing. Prompts and answers are kept (first 600 characters) for 12 months.</p>
        </>
      )}
    </div>
  );
}

function Tile({ icon: Icon, label, value, sub, warn }: { icon: typeof Send; label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#EAECF0] bg-white p-4 shadow-sm">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${warn ? 'bg-[#FEF3F2] text-[#D92D20]' : 'bg-brand-50 text-brand-700'}`}><Icon size={20} /></span>
      <span className="min-w-0">
        <span className="block text-2xl font-semibold tabular-nums text-[#101828]">{value}</span>
        <span className="block text-xs font-medium text-[#344054]">{label}</span>
        {sub && <span className="block truncate text-xs text-[#667085]">{sub}</span>}
      </span>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: (AiUsageTotals & { key: string; name: string; detail: string })[] }) {
  return (
    <section className="min-w-0 rounded-xl border border-[#EAECF0] bg-white">
      <h3 className="border-b border-[#EAECF0] px-4 py-3 text-sm font-semibold text-[#101828]">{title}</h3>
      <Table
        head={<>
          <th className={th}>Name</th>
          <th className={th + ' text-right'}>Calls</th>
          <th className={th + ' text-right'}>Failed</th>
          <th className={th + ' text-right'}>Tokens</th>
          <th className={th + ' text-right'}>Avg time</th>
        </>}
        empty={rows.length === 0 ? <p className="py-8 text-center text-sm text-[#667085]">Nothing yet.</p> : undefined}
      >
        {rows.map((x) => (
          <tr key={x.key}>
            <td className={td}>
              <span className="block text-[#101828]">{x.name}</span>
              {x.detail && <span className="block text-xs text-[#667085]">{x.detail}</span>}
            </td>
            <td className={td + ' text-right tabular-nums'}>{num(x.calls)}</td>
            <td className={td + ` text-right tabular-nums ${x.failed ? 'font-medium text-[#B42318]' : ''}`}>{num(x.failed)}</td>
            <td className={td + ' whitespace-nowrap text-right tabular-nums'} title={`${num(x.inputTokens)} in · ${num(x.outputTokens)} out`}>{short(x.totalTokens)}</td>
            <td className={td + ' text-right tabular-nums'}>{secs(x.avgMs)}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

/** Calls per day (per week for long periods), split into succeeded and failed. */
function DailyChart({ report }: { report: AiUsageReport }) {
  const [hover, setHover] = useState<number | null>(null);
  const bars = useMemo(() => {
    const by = new Map(report.byDay.map((d) => [d.date, d]));
    const step = report.days > 90 ? 7 : 1;
    const today = new Date();
    const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (report.days - 1)));
    const out: { label: string; succeeded: number; failed: number; tokens: number }[] = [];
    for (let i = 0; i < report.days; i += step) {
      const b = { label: '', succeeded: 0, failed: 0, tokens: 0 };
      for (let j = 0; j < step && i + j < report.days; j++) {
        const d = ymd(new Date(first.getTime() + (i + j) * 86400_000));
        if (j === 0) b.label = step > 1 ? `Week of ${dayLabel(d)}` : dayLabel(d);
        const x = by.get(d);
        if (x) { b.succeeded += x.succeeded; b.failed += x.failed; b.tokens += x.totalTokens; }
      }
      out.push(b);
    }
    return out;
  }, [report]);

  const max = Math.max(1, ...bars.map((b) => b.succeeded + b.failed));
  const H = 160;
  const h = hover !== null ? bars[hover] : null;

  return (
    <section className="rounded-xl border border-[#EAECF0] bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#101828]">Prompts {report.days > 90 ? 'per week' : 'per day'}</h3>
        <div className="flex gap-4 text-xs text-[#475467]">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: SUCCESS }} /> Succeeded</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: FAILED }} /> Failed</span>
        </div>
      </div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[160px] flex-col justify-between" aria-hidden>
          {[max, Math.round(max / 2), 0].map((v, i) => (
            <div key={i} className="flex items-center gap-2"><span className="w-6 text-right text-[10px] text-[#98A2B3]">{v}</span><span className="h-px flex-1 bg-[#F2F4F7]" /></div>
          ))}
        </div>
        <div className="ml-8 flex items-end gap-[2px]" style={{ height: H }} role="img" aria-label={`Prompts ${report.days > 90 ? 'per week' : 'per day'}: ${report.totals.calls} in total, ${report.totals.failed} failed`} onMouseLeave={() => setHover(null)}>
          {bars.map((b, i) => {
            const total = b.succeeded + b.failed;
            const okH = (b.succeeded / max) * H;
            const failH = (b.failed / max) * H;
            return (
              <div key={i} className="relative flex h-full min-w-0 flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${b.label}: ${total} prompts, ${b.failed} failed`}>
                {hover === i && <span className="absolute inset-0 rounded bg-[#F2F4F7]" aria-hidden />}
                {b.failed > 0 && <span className="relative mx-auto w-full max-w-[28px] rounded-t" style={{ height: Math.max(failH, 3), background: FAILED, marginBottom: b.succeeded ? 2 : 0 }} />}
                {b.succeeded > 0 && <span className={`relative mx-auto w-full max-w-[28px] ${b.failed ? '' : 'rounded-t'}`} style={{ height: Math.max(okH, 3), background: SUCCESS }} />}
              </div>
            );
          })}
        </div>
        {h && hover !== null && (
          <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-[#EAECF0] bg-white px-3 py-2 text-xs shadow-lg"
            style={{ left: `calc(2rem + ${((hover + 0.5) / bars.length) * 100}% - ${((hover + 0.5) / bars.length) * 2}rem)` }}>
            <p className="font-semibold text-[#101828]">{h.label}</p>
            <p className="text-[#475467]">{h.succeeded + h.failed} prompts · <span className="text-[#B42318]">{h.failed} failed</span></p>
            <p className="text-[#475467]">{num(h.tokens)} tokens</p>
          </div>
        )}
        <div className="ml-8 mt-1 flex justify-between text-[10px] text-[#98A2B3]">
          <span>{bars[0]?.label.replace('Week of ', '')}</span>
          <span>{bars[bars.length - 1]?.label.replace('Week of ', '')}</span>
        </div>
      </div>
    </section>
  );
}
