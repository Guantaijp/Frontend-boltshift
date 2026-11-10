import { useEffect, useState } from 'react';
import { Check, FolderOpen, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { BLOCKS, TEMPLATES, createBlock, newBlockId } from '../blocks';
import {
  MAX_NAV_LINKS, contentAiApi, contentApi, loadBrief, newLinkId, saveBrief, toSlug,
  type ContentAiStatus, type LibraryImage, type NavigationAdmin, type PageSummary,
} from '../content';
import type { Block } from '../../components/blocks/types';
import { Field, Modal, Toggle, btn, input, textarea } from '../ui';

/**
 * "Write with AI" for Admin → Content: whole pages, single sections, pictures, and a whole
 * website at once. Uses the provider set up in Settings → AI. Nothing is saved until the admin saves.
 */

type Obj = Record<string, unknown>;

let statusCache: Promise<ContentAiStatus> | null = null;
const fallbackImages = { available: false as const, reason: 'Couldn’t check AI settings.' };
export function useContentAi() {
  const [status, setStatus] = useState<ContentAiStatus | null>(null);
  useEffect(() => {
    let live = true;
    statusCache ??= contentAiApi.status().catch((e) => {
      statusCache = null;
      return { available: false as const, reason: apiErrorMessage(e), images: fallbackImages };
    });
    statusCache.then((s) => live && setStatus(s));
    return () => { live = false; };
  }, []);
  return status;
}

const MEDIA = /^(image|src|photo|avatar|logo|backgroundImage|videoUrl)$/;
const SHOP = new Set(['banners', 'shop', 'products']);
export const aiCanWrite = (type: string) => !SHOP.has(type) && type !== 'spacer';

/** A section from the AI, filled out with the editor's defaults so every field has a value. */
const withDefaults = (ai: Block): Block => {
  const base = BLOCKS.some((d) => d.type === ai.type) ? createBlock(ai.type) : ({} as Block);
  return { ...base, ...ai, id: newBlockId(ai.type), hidden: false } as Block;
};

/** Keeps photos, ids and anchors from the old section when the AI rewrote the same kind of section. */
const keepMedia = (old: Block | undefined, next: Block): Block => {
  if (!old || old.type !== next.type) return next;
  const o = old as unknown as Obj;
  const n: Obj = { ...(next as unknown as Obj), id: old.id, hidden: old.hidden, anchor: (next as unknown as Obj).anchor || old.anchor };
  for (const [k, v] of Object.entries(o)) {
    if (MEDIA.test(k) && v) n[k] = v;
    if (Array.isArray(v) && Array.isArray(n[k])) {
      n[k] = (n[k] as Obj[]).map((item, i) => {
        const was = v[i] as Obj | undefined;
        if (!was || typeof item !== 'object') return item;
        const media = Object.fromEntries(Object.entries(was).filter(([mk, mv]) => MEDIA.test(mk) && mv));
        return { ...item, ...media };
      });
    }
  }
  return n as unknown as Block;
};

/** The current sections without media, to send to the AI. */
const forAi = (blocks: Block[]) =>
  blocks.map((b) => Object.fromEntries(Object.entries(b).filter(([k]) => !MEDIA.test(k) && k !== 'id')));

/** What to tell the admin when the AI fell back to a standard layout or starter text. */
export function starterNote(r: { fallbackIds: string[]; planned: boolean; blocks: unknown[] }) {
  if (r.fallbackIds.length === r.blocks.length) return 'The AI was too slow or unreachable, so a standard layout with starter text was used. Open a section and use “Rewrite with AI”, or edit it yourself.';
  const parts = [
    !r.planned && 'a standard layout was used',
    r.fallbackIds.length > 0 && `${r.fallbackIds.length} section${r.fallbackIds.length === 1 ? '' : 's'} got starter text (the AI was slow); use “Rewrite with AI” on ${r.fallbackIds.length === 1 ? 'it' : 'them'}`,
  ].filter(Boolean);
  return parts.length ? `Done, but ${parts.join(' and ')}.` : '';
}

const TONES = ['Friendly', 'Professional', 'Warm and caring', 'Bold and energetic', 'Luxury', 'Playful', 'Formal'];

function Unavailable({ reason }: { reason: string }) {
  return <p className="rounded-lg bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">AI isn’t available: {reason} An admin can set it up in Settings → AI.</p>;
}

function Working({ label }: { label: string }) {
  return (
    <p className="flex items-center gap-2 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800" role="status">
      <Loader2 size={16} className="animate-spin" /> {label}
    </p>
  );
}

// =============================================================================
// Whole page
// =============================================================================

export function AiPageModal({ open, onClose, title, home, blocks, onApply }: {
  open: boolean; onClose: () => void; title: string; home: boolean; blocks: Block[];
  onApply: (blocks: Block[], summary: string, mode: 'replace' | 'append', note: string) => void;
}) {
  const status = useContentAi();
  const [brief, setBrief] = useState('');
  const [about, setAbout] = useState('');
  const [tone, setTone] = useState('Friendly');
  const [layout, setLayout] = useState<'ai' | 'current' | string>('ai');
  const [shop, setShop] = useState(home);
  const [mode, setMode] = useState<'replace' | 'append'>('replace');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setBrief(loadBrief()); setAbout(''); setError(null);
    setLayout(blocks.length ? 'current' : 'ai');
    setShop(home || blocks.some((b) => SHOP.has(b.type)));
    setMode('replace');
  }, [open, home, blocks]);

  const run = async () => {
    setBusy(true); setError(null);
    saveBrief(brief.trim());
    try {
      const tpl = TEMPLATES.find((t) => t.id === layout);
      const keep = layout === 'current' && mode === 'replace';
      const r = await contentAiApi.page({
        brief: [brief.trim(), about.trim() && `This page: ${about.trim()}`].filter(Boolean).join('\n\n'),
        pageTitle: title,
        home,
        shop,
        tone,
        types: keep ? blocks.map((b) => b.type) : tpl ? tpl.blocks().map((b) => b.type) : undefined,
        current: keep ? forAi(blocks) : undefined,
      });
      let next = r.blocks.map(withDefaults);
      if (keep) {
        // Same kinds of sections in the same order: keep their photos; shop sections the AI skipped stay put.
        const out: Block[] = [];
        let j = 0;
        for (const old of blocks) {
          if (!aiCanWrite(old.type)) { out.push(old); continue; }
          const n = next[j];
          if (n && n.type === old.type) { out.push(keepMedia(old, n)); j++; } else out.push(old);
        }
        next = [...out, ...next.slice(j)];
      }
      onApply(next, r.summary, mode, starterNote(r));
      onClose();
    } catch (e) { setError(apiErrorMessage(e)); } finally { setBusy(false); }
  };

  const siteTemplates = TEMPLATES.filter((t) => t.kind === (home ? 'site' : 'page') && t.id !== 'blank');
  return (
    <Modal open={open} onClose={busy ? () => undefined : onClose} width="max-w-2xl" title={`Write “${title || 'this page'}” with AI`}
      description="The AI drafts the sections and text; you review and change anything before publishing. It leaves [placeholders] for facts it doesn’t know, and never adds photos."
      footer={<>
        <button className={btn.secondary} onClick={onClose} disabled={busy}>Cancel</button>
        <button className={btn.primary} onClick={run} disabled={busy || !status?.available || brief.trim().length < 3}>
          {busy ? <><Loader2 size={16} className="animate-spin" /> Writing…</> : <><Sparkles size={16} /> Write page</>}
        </button>
      </>}>
      <div className="flex flex-col gap-4">
        {status && !status.available && <Unavailable reason={status.reason} />}
        <Field label="About your business or organisation" required hint="Saved in this browser and reused for every page. The more real detail (services, prices, location, hours, audience), the better.">
          <textarea className={textarea} rows={4} value={brief} maxLength={3000} onChange={(e) => setBrief(e.target.value)}
            placeholder="e.g. Mama Ngina Bakery is a family bakery in Nakuru since 2012. We bake fresh bread, cakes for weddings and birthdays, and deliver across Nakuru. Open Mon–Sat 6am–8pm." />
        </Field>
        <Field label="What should this page do? (optional)">
          <input className={input} value={about} maxLength={500} onChange={(e) => setAbout(e.target.value)}
            placeholder={home ? 'e.g. Get people to order a custom cake' : 'e.g. List our three cleaning packages with prices'} />
        </Field>
        <div className="grid grid-cols-1 gap-4 tab:grid-cols-2">
          <Field label="Tone">
            <select className={input} value={tone} onChange={(e) => setTone(e.target.value)}>{TONES.map((t) => <option key={t}>{t}</option>)}</select>
          </Field>
          <Field label="Sections">
            <select className={input} value={layout} onChange={(e) => setLayout(e.target.value)}>
              {blocks.length > 0 && <option value="current">Keep my sections, rewrite the text</option>}
              <option value="ai">Let the AI choose</option>
              <optgroup label="Use a template’s layout">
                {siteTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </optgroup>
            </select>
          </Field>
        </div>
        <label className="flex items-start gap-3 text-sm text-[#344054]">
          <Toggle label="Include shop and booking sections" checked={shop} onChange={setShop} />
          <span>Include shop and booking sections<span className="block text-xs text-[#667085]">Products, bookable services, rooms and rentals from your catalogue, plus search and promo banners. Turn off for a website that doesn’t sell or take bookings.</span></span>
        </label>
        {blocks.length > 0 && layout !== 'current' && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-[#344054]">The new sections should</span>
            <div className="inline-flex self-start rounded-lg border border-[#D0D5DD] p-0.5">
              {([['replace', 'Replace this page’s sections'], ['append', 'Be added at the end']] as const).map(([v, l]) => (
                <button key={v} type="button" onClick={() => setMode(v)} className={`px-3 h-8 rounded-md text-sm font-semibold ${mode === v ? 'bg-brand-50 text-brand-700' : 'text-[#475467]'}`}>{l}</button>
              ))}
            </div>
          </div>
        )}
        {busy && <Working label="Writing your page… this usually takes 20–60 seconds." />}
        {error && <p className="text-sm text-[#B42318]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}

// =============================================================================
// One section
// =============================================================================

const QUICK = ['Make it shorter', 'Make it more persuasive', 'More professional', 'Add more items', 'Simpler words', 'Translate to Swahili'];

export function AiSectionBox({ block, pageTitle, onApply }: { block: Block; pageTitle: string; onApply: (b: Block) => void }) {
  const status = useContentAi();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!aiCanWrite(block.type)) return null;
  const run = async (instruction: string) => {
    if (instruction.trim().length < 2) return;
    setBusy(true); setError(null);
    try {
      const r = await contentAiApi.section({ block, instruction: instruction.trim(), pageTitle, brief: loadBrief() || undefined });
      onApply(keepMedia(block, { ...r.block, id: block.id, hidden: block.hidden } as Block));
      setText('');
    } catch (e) { setError(apiErrorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <div className="mb-4 rounded-lg border border-brand-100 bg-brand-50/50 p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-brand-800"><Wand2 size={14} /> Rewrite with AI</p>
      {status && !status.available ? (
        <p className="text-xs text-[#B54708]">Unavailable: {status.reason}</p>
      ) : (
        <>
          <div className="flex gap-2">
            <input className={input + ' h-9'} value={text} maxLength={1500} disabled={busy} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void run(text); } }}
              placeholder="e.g. Write it for a bakery in Nakuru, with 4 items" aria-label="What should the AI change?" />
            <button type="button" className={btn.primary + ' h-9 shrink-0'} disabled={busy || text.trim().length < 2} onClick={() => run(text)}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}<span className="sr-only">Rewrite</span>
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {QUICK.map((q) => (
              <button key={q} type="button" disabled={busy} onClick={() => run(q)} className="rounded-full border border-brand-200 bg-white px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-50">{q}</button>
            ))}
          </div>
          {busy && <p className="mt-2 text-xs text-brand-800" role="status">Writing… (Photos are kept.)</p>}
          {error && <p className="mt-2 text-xs text-[#B42318]" role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}

// =============================================================================
// Pictures
// =============================================================================

export function ImageLibraryModal({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (url: string) => void }) {
  const [items, setItems] = useState<LibraryImage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setItems(null); setError(null);
    contentAiApi.library().then(setItems).catch((e) => setError(apiErrorMessage(e)));
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} width="max-w-4xl" title="Image library" description="Every picture uploaded to the store (products, banners, pages), newest first.">
      {error ? <p className="text-sm text-[#B42318]">{error}</p>
        : !items ? <Working label="Loading pictures…" />
          : !items.length ? <p className="py-10 text-center text-sm text-[#667085]">No pictures uploaded yet.</p>
            : (
              <div className="grid max-h-[62vh] grid-cols-3 gap-3 overflow-y-auto tab:grid-cols-4 desk:grid-cols-5">
                {items.map((i) => (
                  <button key={i.url} type="button" onClick={() => { onPick(i.url); onClose(); }}
                    className="group aspect-square overflow-hidden rounded-lg border border-[#EAECF0] bg-[#F9FAFB] hover:border-brand-400 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100">
                    <img src={i.url} alt="" loading="lazy" className="h-full w-full object-contain transition-transform group-hover:scale-105" />
                  </button>
                ))}
              </div>
            )}
    </Modal>
  );
}

export function AiImageModal({ open, onClose, onPick, suggestion }: { open: boolean; onClose: () => void; onPick: (url: string) => void; suggestion?: string }) {
  const status = useContentAi();
  const [prompt, setPrompt] = useState('');
  const [shape, setShape] = useState<'landscape' | 'square' | 'portrait'>('landscape');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  useEffect(() => { if (open) { setPrompt(suggestion ?? ''); setResult(null); setError(null); } }, [open, suggestion]);
  const images = status?.images;
  const run = async () => {
    setBusy(true); setError(null);
    try { setResult((await contentAiApi.image(prompt.trim(), shape)).url); } catch (e) { setError(apiErrorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={busy ? () => undefined : onClose} width="max-w-2xl" title="Create a picture with AI"
      description="Describe the photo you want. It’s saved to the image library, so you can reuse it."
      footer={<>
        <button className={btn.secondary} onClick={onClose} disabled={busy}>Cancel</button>
        {result
          ? <button className={btn.primary} onClick={() => { onPick(result); onClose(); }}><Check size={16} /> Use this picture</button>
          : <button className={btn.primary} disabled={busy || !images?.available || prompt.trim().length < 3} onClick={run}>{busy ? <><Loader2 size={16} className="animate-spin" /> Creating…</> : <><Sparkles size={16} /> Create</>}</button>}
      </>}>
      <div className="flex flex-col gap-4">
        {images && !images.available && <p className="rounded-lg bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">{images.reason}</p>}
        <Field label="Describe the picture">
          <textarea className={textarea} rows={3} value={prompt} maxLength={1000} onChange={(e) => setPrompt(e.target.value)} disabled={busy}
            placeholder="e.g. A bright, modern bakery counter with fresh bread and cakes, morning light" />
        </Field>
        <div className="inline-flex self-start rounded-lg border border-[#D0D5DD] p-0.5" role="radiogroup" aria-label="Shape">
          {([['landscape', 'Wide'], ['square', 'Square'], ['portrait', 'Tall']] as const).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={shape === v} onClick={() => setShape(v)} disabled={busy}
              className={`px-3 h-8 rounded-md text-sm font-semibold ${shape === v ? 'bg-brand-50 text-brand-700' : 'text-[#475467]'}`}>{l}</button>
          ))}
        </div>
        {busy && <Working label="Creating the picture… this can take up to a minute." />}
        {error && <p className="text-sm text-[#B42318]" role="alert">{error}</p>}
        {result && (
          <div className="flex flex-col gap-2">
            <img src={result} alt="" className="max-h-80 w-full rounded-lg object-contain bg-[#F9FAFB]" />
            <button type="button" className={btn.ghost + ' self-start h-9'} onClick={run} disabled={busy}>Try again</button>
          </div>
        )}
      </div>
    </Modal>
  );
}

/** Upload / library / AI buttons for an image field. */
export function ImageSourceButtons({ onPick, suggestion }: { onPick: (url: string) => void; suggestion?: string }) {
  const [lib, setLib] = useState(false);
  const [ai, setAi] = useState(false);
  return (
    <>
      <button type="button" className={btn.ghost + ' h-9'} onClick={() => setLib(true)}><FolderOpen size={16} /> Library</button>
      <button type="button" className={btn.ghost + ' h-9'} onClick={() => setAi(true)}><Sparkles size={16} /> Create with AI</button>
      <ImageLibraryModal open={lib} onClose={() => setLib(false)} onPick={onPick} />
      <AiImageModal open={ai} onClose={() => setAi(false)} onPick={onPick} suggestion={suggestion} />
    </>
  );
}

// =============================================================================
// Whole website
// =============================================================================

interface PlanPage { key: string; title: string; slug: string; on: boolean; about: string }
const PRESETS: Omit<PlanPage, 'on'>[] = [
  { key: 'home', title: 'Home', slug: 'home', about: 'The home page: what we do, why choose us, and a clear next step.' },
  { key: 'about', title: 'About us', slug: 'about', about: 'Our story, mission, values and team.' },
  { key: 'services', title: 'Services', slug: 'services', about: 'What we offer, in detail, and how to get started.' },
  { key: 'pricing', title: 'Pricing', slug: 'pricing', about: 'Packages or price list and what each includes.' },
  { key: 'gallery', title: 'Gallery', slug: 'gallery', about: 'Photos of our work with short captions.' },
  { key: 'faq', title: 'FAQ', slug: 'faq', about: 'Common questions and answers.' },
  { key: 'contact', title: 'Contact us', slug: 'contact', about: 'How to reach us, opening hours, a map and a message form.' },
];
const DEFAULT_ON = new Set(['home', 'about', 'services', 'contact']);

type Step = { title: string; state: 'waiting' | 'working' | 'done' | 'failed'; note?: string };

export function WebsiteAiModal({ open, onClose, pages, nav, onDone }: {
  open: boolean; onClose: () => void; pages: PageSummary[]; nav: NavigationAdmin; onDone: () => void;
}) {
  const status = useContentAi();
  const [brief, setBrief] = useState('');
  const [tone, setTone] = useState('Friendly');
  const [shop, setShop] = useState(false);
  const [plan, setPlan] = useState<PlanPage[]>([]);
  const [extra, setExtra] = useState('');
  const [toNav, setToNav] = useState(true);
  const [steps, setSteps] = useState<Step[] | null>(null);
  /** The pages of the current run (kept so failed ones can be retried). */
  const [runList, setRunList] = useState<PlanPage[]>([]);
  const running = !!steps && steps.some((s) => s.state === 'working' || s.state === 'waiting');

  useEffect(() => {
    if (!open) return;
    setBrief(loadBrief()); setSteps(null); setExtra('');
    setPlan(PRESETS.map((p) => ({ ...p, on: DEFAULT_ON.has(p.key) })));
  }, [open]);

  const bySlug = new Map(pages.map((p) => [p.slug, p]));
  const chosen = plan.filter((p) => p.on);

  const addExtra = () => {
    const title = extra.trim();
    const slug = toSlug(title);
    if (!title || !slug || plan.some((p) => p.slug === slug)) return;
    setPlan([...plan, { key: slug, title, slug, on: true, about: '' }]);
    setExtra('');
  };

  /** Builds the chosen pages one by one; `only` re-runs just those (after a failure). */
  const run = async (only?: number[]) => {
    saveBrief(brief.trim());
    const list = only ? runList : chosen;
    if (!only) setRunList(list);
    const todo = only ?? list.map((_, i) => i);
    const set = (i: number, s: Partial<Step>) => setSteps((all) => all && all.map((x, j) => (j === i ? { ...x, ...s } : x)));
    if (only) setSteps((all) => all && all.map((x, i) => (todo.includes(i) ? { ...x, state: 'waiting', note: undefined } : x)));
    else setSteps(list.map((p) => ({ title: p.title, state: 'waiting' })));
    const pagesNow = only ? await contentApi.pages().catch(() => pages) : pages;
    const existing = new Map(pagesNow.map((p) => [p.slug, p]));
    const created: PageSummary[] = [];
    for (const i of todo) {
      const p = list[i];
      set(i, { state: 'working', note: undefined });
      const ask = () => contentAiApi.page({
        brief: `${brief.trim()}\n\nThe website will have these pages: ${list.map((x) => `${x.title} (/${x.slug === 'home' ? '' : x.slug})`).join(', ')}. Link between them where useful.\n\nThis page: ${p.about || p.title}`,
        pageTitle: p.title, home: p.slug === 'home', shop, tone,
      });
      try {
        // One automatic retry for network hiccups; the server already falls back per section.
        const r = await ask().catch(async () => { set(i, { note: 'Retrying…' }); return ask(); });
        let page = existing.get(p.slug);
        if (!page) {
          const made = await contentApi.createPage(p.title, p.slug);
          page = made; created.push(made); existing.set(made.slug, made);
        }
        await contentApi.savePage(page.id, { title: page.home ? page.title : p.title, summary: r.summary, blocks: r.blocks.map(withDefaults), slug: page.system ? undefined : page.slug });
        const base = bySlug.has(p.slug) ? 'Draft replaced' : 'New page (draft)';
        const extra = starterNote(r);
        set(i, { state: 'done', note: extra ? `${base}. ${extra}` : base });
      } catch (e) {
        set(i, { state: 'failed', note: apiErrorMessage(e) });
      }
    }
    if (toNav && created.length) {
      const navNow = await contentApi.navigation().catch(() => nav);
      const have = new Set(navNow.config.links.filter((l) => l.kind === 'page').map((l) => l.slug));
      const room = MAX_NAV_LINKS - navNow.config.links.length;
      const add = created.filter((p) => !have.has(p.slug) && !p.home).slice(0, Math.max(0, room));
      if (add.length) {
        await contentApi.saveNavigation({
          ...navNow.config,
          links: [...navNow.config.links, ...add.map((p) => ({ id: newLinkId(), label: p.title.slice(0, 30), kind: 'page' as const, slug: p.slug, url: '', newTab: false, visible: true }))],
        }).catch(() => undefined);
      }
    }
    onDone();
  };

  const finished = !!steps && !running;
  return (
    <Modal open={open} onClose={running ? () => undefined : onClose} width="max-w-2xl" title="Build your website with AI"
      description="Describe your business once; the AI drafts every page you pick. Pages are saved as drafts: review them, add photos, then publish each one."
      footer={finished
        ? <>
          {steps.some((x) => x.state === 'failed') && <button className={btn.secondary} onClick={() => run(steps.flatMap((x, i) => (x.state === 'failed' ? [i] : [])))}>Retry failed pages</button>}
          <button className={btn.primary} onClick={onClose}>Done</button>
        </>
        : <>
          <button className={btn.secondary} onClick={onClose} disabled={running}>Cancel</button>
          <button className={btn.primary} onClick={() => run()} disabled={running || !status?.available || brief.trim().length < 3 || !chosen.length}>
            {running ? <><Loader2 size={16} className="animate-spin" /> Building…</> : <><Sparkles size={16} /> Build {chosen.length} page{chosen.length === 1 ? '' : 's'}</>}
          </button>
        </>}>
      {steps ? (
        <ul className="flex flex-col gap-2">
          {steps.map((s, i) => (
            <li key={i} className="flex items-start gap-3 rounded-lg border border-[#EAECF0] px-4 py-3 text-sm">
              <span className="mt-0.5">
                {s.state === 'working' ? <Loader2 size={16} className="animate-spin text-brand-700" />
                  : s.state === 'done' ? <Check size={16} className="text-[#079455]" />
                    : s.state === 'failed' ? <X size={16} className="text-[#B42318]" />
                      : <span className="block h-4 w-4 rounded-full border-2 border-[#D0D5DD]" />}
              </span>
              <span className="flex-1"><span className="font-semibold text-[#101828]">{s.title}</span>{s.note && <span className={`block text-xs ${s.state === 'failed' ? 'text-[#B42318]' : 'text-[#667085]'}`}>{s.note}</span>}</span>
            </li>
          ))}
          {finished && <p className="mt-2 text-sm text-[#475467]">Open each page to check the text, replace any [placeholders], add photos, and publish.</p>}
        </ul>
      ) : (
        <div className="flex flex-col gap-4">
          {status && !status.available && <Unavailable reason={status.reason} />}
          <Field label="About your business or organisation" required hint="What you do, who for, where, services or products, prices, hours. Real details make better pages.">
            <textarea className={textarea} rows={5} value={brief} maxLength={3000} onChange={(e) => setBrief(e.target.value)}
              placeholder="e.g. Sparkle Cleaners offers home and office cleaning in Nairobi and Kiambu. Packages: Basic KSh 2,500, Deep clean KSh 6,000, Office contracts from KSh 15,000/month. Eco-friendly products. Open Mon–Sat." />
          </Field>
          <div className="grid grid-cols-1 gap-4 tab:grid-cols-2">
            <Field label="Tone"><select className={input} value={tone} onChange={(e) => setTone(e.target.value)}>{TONES.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <label className="flex items-start gap-3 pt-7 text-sm text-[#344054]">
              <Toggle label="We sell or take bookings online" checked={shop} onChange={setShop} />
              <span>We sell or take bookings online<span className="block text-xs text-[#667085]">Adds product, service, room or rental listings people can buy or book.</span></span>
            </label>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-[#344054]">Pages</span>
            <ul className="flex flex-col gap-1">
              {plan.map((p) => {
                const exists = bySlug.get(p.slug);
                return (
                  <li key={p.key}>
                    <label className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-[#F9FAFB]">
                      <input type="checkbox" className="h-4 w-4 accent-brand-700" checked={p.on} onChange={(e) => setPlan(plan.map((x) => (x.key === p.key ? { ...x, on: e.target.checked } : x)))} />
                      <span className="font-medium text-[#101828]">{p.title}</span>
                      <span className="text-xs text-[#667085]">{p.slug === 'home' ? '/' : `/${p.slug}`}{exists && ' · exists: its draft will be replaced, the live page stays until you publish'}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="flex gap-2">
              <input className={input + ' h-9'} value={extra} maxLength={60} onChange={(e) => setExtra(e.target.value)} placeholder="Another page, e.g. Menu, Rooms, Programmes"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExtra(); } }} />
              <button type="button" className={btn.secondary + ' h-9 shrink-0'} onClick={addExtra} disabled={!extra.trim()}>Add</button>
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm text-[#344054]">
            <Toggle label="Add new pages to the navbar" checked={toNav} onChange={setToNav} /> Add new pages to the navbar
          </label>
        </div>
      )}
    </Modal>
  );
}
