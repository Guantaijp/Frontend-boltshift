import { useCallback, useEffect, useState } from 'react';
import { Check, Eye, History, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { DEFAULT_THEME, applyTheme, type StoreTheme } from '../../config/theme';
import { PageBlocks } from '../../components/blocks/PageBlocks';
import { storefrontUrl } from '../AdminLayout';
import { presetsApi, type ContentBackupRow, type SampleSite, type SampleSiteDetail } from '../content';
import { Badge, Card, EmptyRows, Modal, btn } from '../ui';
import { ScaledPreview } from './PageBuilder';
import { ThemedBox, forgetSavedTheme, useSavedTheme } from './ThemeTab';

/**
 * Admin → Content → Sample sites: ready-made storefronts for every kind of business the
 * system supports (shop, stays, hotel, car hire, salon, clinic, home services, restaurant,
 * lessons, garage, company, marketplace). Preview one, apply it in a click, or go back
 * to an earlier version: every apply saves a backup first.
 */

const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function SampleSitesTab({ editable, onChanged, notify, fail }: {
  editable: boolean; onChanged: () => void; notify: (m: string) => void; fail: (e: unknown) => void;
}) {
  const [sites, setSites] = useState<SampleSite[] | null>(null);
  const [backups, setBackups] = useState<ContentBackupRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<SampleSite | null>(null);
  const [confirm, setConfirm] = useState<SampleSite | null>(null);
  const [restoring, setRestoring] = useState<ContentBackupRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const saved = useSavedTheme();

  const load = useCallback(() => {
    presetsApi.list().then(setSites).catch((e) => setError(apiErrorMessage(e)));
    presetsApi.backups().then(setBackups).catch(() => undefined);
  }, []);
  useEffect(load, [load]);

  const apply = async (s: SampleSite) => {
    setBusy(true);
    try {
      const r = await presetsApi.apply(s.id);
      applyTheme({ ...DEFAULT_THEME, ...r.theme });
      forgetSavedTheme();
      setConfirm(null); setPreviewing(null);
      notify(`“${s.name}” is live on your store. Undo it any time under Previous versions.`);
      load(); onChanged();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  const restore = async (b: ContentBackupRow) => {
    setBusy(true);
    try {
      const r = await presetsApi.restore(b.id);
      applyTheme({ ...DEFAULT_THEME, ...r.theme });
      forgetSavedTheme();
      setRestoring(null);
      notify('Restored. The content before that is saved as a new version, in case you change your mind.');
      load(); onChanged();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  if (error) return <Card><EmptyRows title="Couldn’t load the sample sites" message={error} /></Card>;
  if (!sites) return <Card><p className="py-10 text-center text-sm text-[#667085]">Loading…</p></Card>;

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = sites.filter((s) => words.every((w) => `${s.name} ${s.description} ${s.examples}`.toLowerCase().includes(w)));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAECF0] bg-white px-4 py-3 text-sm text-[#475467]">
        <span className="flex-1 min-w-[240px]">
          Ready-made websites for different kinds of business. Each one sets the home page and its own pages, the navbar, help-centre questions and colours, and shows your real products, services or stays.
          Your current content is saved first, so you can always go back.
        </span>
        <input className="h-9 w-64 rounded-lg border border-[#D0D5DD] px-3 text-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, e.g. hotel, car, salon" aria-label="Search sample sites" />
      </div>

      <div className="grid grid-cols-1 gap-4 tab:grid-cols-2 wide:grid-cols-3">
        {shown.map((s) => {
          const t = { ...DEFAULT_THEME, ...s.theme };
          const empty = s.listings === 0;
          return (
            <div key={s.id} className={`flex flex-col overflow-hidden rounded-xl border bg-white ${s.current ? 'border-brand-400 ring-2 ring-brand-100' : 'border-[#EAECF0]'}`}>
              <div className="flex h-20 items-center justify-between px-5" style={{ background: `linear-gradient(135deg, ${t.brand}, ${t.accent})` }}>
                <span className="text-4xl" aria-hidden>{s.emoji}</span>
                {s.current && <span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-[#101828]"><Check size={12} className="mr-1 inline" />In use</span>}
              </div>
              <div className="flex flex-1 flex-col gap-3 p-5">
                <div>
                  <p className="text-base font-semibold text-[#101828]">{s.name}</p>
                  <p className="mt-1 text-sm text-[#475467]">{s.description}</p>
                  <p className="mt-1 text-xs text-[#667085]">For: {s.examples}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {s.pages.map((p) => <span key={p.slug} className="rounded-md bg-[#F2F4F7] px-2 py-0.5 text-xs text-[#344054]">{p.slug === 'home' ? 'Home' : p.title}</span>)}
                </div>
                <p className="text-xs">
                  {s.listings === null
                    ? <span className="text-[#667085]">No shop or bookings: an information website.</span>
                    : empty
                      ? <span className="font-medium text-[#B54708]">No {s.listingNoun} in your catalogue yet. Add them in Products first, or the listings will be empty.</span>
                      : <span className="font-medium text-[#067647]">{s.listings} {s.listingNoun} ready to show</span>}
                </p>
                <div className="mt-auto flex gap-2 pt-1">
                  <button className={btn.secondary + ' h-9 flex-1 justify-center'} onClick={() => setPreviewing(s)}><Eye size={16} /> Preview</button>
                  {editable && <button className={btn.primary + ' h-9 flex-1 justify-center'} onClick={() => setConfirm(s)} disabled={busy}><Sparkles size={16} /> Use this site</button>}
                </div>
              </div>
            </div>
          );
        })}
        {!shown.length && <p className="col-span-full py-10 text-center text-sm text-[#667085]">No sample site matches “{q}”. Try “Build website with AI” on the Pages tab for anything else.</p>}
      </div>

      <Card title="Previous versions" description="Your content is saved here before each sample site or restore. Restoring brings back the pages, navbar, help-centre questions and theme from that moment." padded={false}>
        {!backups.length ? <EmptyRows title="No saved versions yet" message="One is saved automatically the first time you use a sample site." /> : (
          <ul className="divide-y divide-[#EAECF0]">
            {backups.map((b, i) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <History size={16} className="text-[#98A2B3]" />
                <span className="flex-1 min-w-[200px]">
                  <span className="block text-sm font-medium text-[#101828]"><span className="text-[#98A2B3]">#{b.id}</span> {b.label}{i === 0 && <span className="ml-2"><Badge tone="gray" dot={false}>Latest</Badge></span>}</span>
                  <span className="block text-xs text-[#667085]">{fmt(b.createdAt)} · {b.createdBy}</span>
                </span>
                {editable && <button className={btn.secondary + ' h-9'} onClick={() => setRestoring(b)} disabled={busy}><RotateCcw size={16} /> Restore</button>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <PreviewModal site={previewing} logo={saved.logo} onClose={() => setPreviewing(null)} onUse={editable ? () => setConfirm(previewing) : undefined} />

      <Modal open={!!confirm} onClose={() => !busy && setConfirm(null)} title={`Use “${confirm?.name}”?`}
        footer={<>
          <button className={btn.secondary} onClick={() => setConfirm(null)} disabled={busy}>Cancel</button>
          <button className={btn.primary} onClick={() => confirm && apply(confirm)} disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" /> Applying…</> : 'Use this site'}</button>
        </>}>
        {confirm && (
          <div className="flex flex-col gap-3 text-sm text-[#475467]">
            <p>This goes live on your store straight away. It will:</p>
            <ul className="list-disc pl-5 flex flex-col gap-1">
              <li>Replace and publish these pages: {confirm.pages.map((p) => (p.slug === 'home' ? 'Home' : p.title)).join(', ')}.</li>
              <li>Replace the navbar links and the announcement bar.</li>
              <li>Show its own help-centre questions and hide the others (not delete them).</li>
              <li>Change the colours, font and corners.</li>
              <li>Take pages from other sample sites off the store (they stay as drafts).</li>
            </ul>
            <p className="rounded-lg bg-[#F9FAFB] px-3 py-2">Your current content is saved first. To undo, restore it under <strong>Previous versions</strong>. Products, orders and bookings are never changed.</p>
            {confirm.listings === 0 && <p className="rounded-lg bg-[#FFFAEB] px-3 py-2 text-[#B54708]">You don’t have any {confirm.listingNoun} yet, so the listing sections will be empty until you add some in Products.</p>}
          </div>
        )}
      </Modal>

      <Modal open={!!restoring} onClose={() => !busy && setRestoring(null)} title="Restore this version?"
        footer={<>
          <button className={btn.secondary} onClick={() => setRestoring(null)} disabled={busy}>Cancel</button>
          <button className={btn.primary} onClick={() => restoring && restore(restoring)} disabled={busy}>{busy ? 'Restoring…' : 'Restore'}</button>
        </>}>
        {restoring && <p className="text-sm text-[#475467]">The pages, navbar, help-centre questions and theme go back to how they were at {fmt(restoring.createdAt)} (“{restoring.label}”). Pages added since are taken off the store but kept as drafts. What you have now is saved as a new version first.</p>}
      </Modal>
    </div>
  );
}

function PreviewModal({ site, logo, onClose, onUse }: { site: SampleSite | null; logo: StoreTheme['logo']; onClose: () => void; onUse?: () => void }) {
  const [detail, setDetail] = useState<SampleSiteDetail | null>(null);
  const [slug, setSlug] = useState('home');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!site) return;
    setDetail(null); setSlug('home'); setError(null);
    presetsApi.detail(site.id).then(setDetail).catch((e) => setError(apiErrorMessage(e)));
  }, [site]);
  const page = detail?.pages.find((p) => p.slug === slug);
  const theme: StoreTheme = { ...DEFAULT_THEME, ...(detail?.theme ?? site?.theme ?? {}), logo };
  return (
    <Modal open={!!site} onClose={onClose} width="max-w-6xl" title={`${site?.emoji ?? ''} ${site?.name ?? ''}`} description="A preview with your real products, services and stays. Nothing changes until you click Use this site."
      footer={<>
        <button className={btn.secondary} onClick={onClose}>Close</button>
        {onUse && <button className={btn.primary} onClick={onUse}><Sparkles size={16} /> Use this site</button>}
      </>}>
      {error ? <p className="text-sm text-[#B42318]">{error}</p> : !detail ? <p className="py-10 text-center text-sm text-[#667085]">Loading…</p> : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Pages">
            {detail.pages.map((p) => (
              <button key={p.slug} type="button" role="tab" aria-selected={slug === p.slug} onClick={() => setSlug(p.slug)}
                className={`rounded-lg px-3 h-8 text-sm font-semibold ${slug === p.slug ? 'bg-brand-50 text-brand-700' : 'text-[#475467] hover:bg-[#F9FAFB]'}`}>
                {p.slug === 'home' ? 'Home' : p.title}
              </button>
            ))}
          </div>
          {page && (
            <ScaledPreview address={`${storefrontUrl().replace(/^https?:\/\//, '')}${page.slug === 'home' ? '/' : `/${page.slug}`}`}>
              <ThemedBox theme={theme} className="py-4 pointer-events-none">
                <div className={page.slug === 'home' ? '' : 'mx-4'}>
                  <PageBlocks key={`${site?.id}-${page.slug}`} blocks={page.blocks} updatedAt={new Date().toISOString()} preview={{ storefrontUrl: storefrontUrl() }} />
                </div>
              </ThemedBox>
            </ScaledPreview>
          )}
        </div>
      )}
    </Modal>
  );
}
