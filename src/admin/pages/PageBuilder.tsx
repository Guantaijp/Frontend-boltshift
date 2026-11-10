import { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Copy, ExternalLink, Eye, EyeOff, ImagePlus, LayoutTemplate, Plus, RotateCcw, Sparkles, Trash2,
} from 'lucide-react';
import { AiPageModal, AiSectionBox, ImageSourceButtons } from './ContentAi';
import { ProductPicker } from './ProductPicker';
import { ThemedBox, useSavedTheme } from './ThemeTab';
import { storefrontUrl } from '../AdminLayout';
import { apiErrorMessage } from '../../config/apiClient';
import { catalogApi } from '../catalog';
import { contentApi, type PageDetail, type PageFields, type PageStatus } from '../content';
import { BLOCK_GROUPS, BLOCKS, TEMPLATES, blockDef, cloneBlock, createBlock, type FieldDef, type Template } from '../blocks';
import { PageBlocks } from '../../components/blocks/PageBlocks';
import type { Block, BlockType } from '../../components/blocks/types';
import { fetchCategories, type StoreCategory } from '../../components/browse/storefront';
import { Badge, Card, EmptyRows, Field, Modal, PageHeader, Toggle, btn, input, textarea } from '../ui';

/**
 * Admin → Content → (a page): the page builder. Pick a template, then add, reorder, hide and
 * edit sections; the preview on the right is the storefront renderer with the unsaved draft.
 */

export interface Confirm { title: string; message: string; action: string; run: () => Promise<void> }

type Obj = Record<string, unknown>;
type Form = PageFields & { slug: string };

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** JSON with sorted keys, so key order doesn't count as a change. */
const canon = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canon).join(',')}]`
    : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon((v as Obj)[k])}`).join(',')}}`
      : JSON.stringify(v ?? null);

/** “[Customer name]”-style text left by templates and the AI (not Markdown links like [text](/path)). */
const PLACEHOLDER = /\[[A-Z0-9][^\]\n]{0,60}\](?!\()/;

const STATUS: Record<PageStatus, { tone: 'green' | 'amber' | 'gray'; label: string }> = {
  published: { tone: 'green', label: 'Published' },
  changes: { tone: 'amber', label: 'Unpublished changes' },
  draft: { tone: 'gray', label: 'Draft' },
};

const fieldsOf = (p: PageDetail): Form => ({ title: p.title, slug: p.slug, summary: p.summary, blocks: p.blocks ?? [] });

export function PageBuilder({ id, editable, faqGroups, onBack, notify, fail, askConfirm }: {
  id: number; editable: boolean; faqGroups: string[]; onBack: () => void;
  notify: (m: string) => void; fail: (e: unknown) => void; askConfirm: (c: Confirm) => void;
}) {
  const [page, setPage] = useState<PageDetail | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState<null | 'save' | 'publish'>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [writing, setWriting] = useState(false);
  const theme = useSavedTheme();
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const cardRefs = useRef(new Map<string, HTMLLIElement>());

  useEffect(() => {
    contentApi.page(id).then((p) => {
      setPage(p); setForm(fieldsOf(p));
      // A new, empty page starts with the template picker.
      if (!p.blocks?.length && editable) setTemplates(true);
    }).catch((e) => setLoadError(apiErrorMessage(e)));
    fetchCategories().then(setCategories).catch(() => undefined);
  }, [id, editable]);

  const dirty = !!page && !!form && canon(form) !== canon(fieldsOf(page));

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const back = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    onBack();
  };

  if (loadError) {
    return (
      <>
        <PageHeader back={<BackButton onClick={onBack} />} title="Page" />
        <Card><EmptyRows title="Couldn’t load this page" message={loadError} /></Card>
      </>
    );
  }
  if (!page || !form) return <PageHeader back={<BackButton onClick={onBack} />} title="Loading…" />;

  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch });
  const setBlocks = (blocks: Block[]) => set({ blocks });
  const payload = () => ({ ...form, slug: page.system ? undefined : form.slug });
  const address = `${storefrontUrl().replace(/^https?:\/\//, '')}${page.home ? '/' : `/${form.slug}`}`;

  const save = async () => {
    setSaving('save');
    try {
      const p = await contentApi.savePage(id, payload());
      setPage(p); setForm(fieldsOf(p));
      notify(p.status === 'draft' ? 'Draft saved' : 'Changes saved — publish them to update the store');
    } catch (e) { fail(e); } finally { setSaving(null); }
  };

  const publish = async () => {
    setSaving('publish');
    try {
      if (dirty) await contentApi.savePage(id, payload());
      const p = await contentApi.publish(id);
      setPage(p); setForm(fieldsOf(p));
      notify('Published — shoppers can see it now');
    } catch (e) { fail(e); } finally { setSaving(null); }
  };

  const unpublish = () => askConfirm({
    title: `Unpublish “${page.title}”?`,
    message: `Shoppers will get a “page not found” at /${page.slug}${page.inNavbar ? ', and its navbar link will be hidden' : ''}. You can publish it again at any time.`,
    action: 'Unpublish',
    run: async () => { const p = await contentApi.unpublish(id); setPage(p); setForm(fieldsOf(p)); notify('Page unpublished'); },
  });

  const discard = () => askConfirm({
    title: 'Discard unpublished changes?',
    message: 'The editor goes back to the version shoppers can see now.',
    action: 'Discard changes',
    run: async () => { const p = await contentApi.discard(id); setPage(p); setForm(fieldsOf(p)); notify('Changes discarded'); },
  });

  // ---------- Sections ----------
  const blocks = form.blocks;
  const update = (bid: string, patch: Obj) => setBlocks(blocks.map((b) => (b.id === bid ? ({ ...b, ...patch } as Block) : b)));
  const move = (i: number, dir: -1 | 1) => {
    const next = [...blocks];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    setBlocks(next);
  };
  const insert = (b: Block) => {
    const at = openId ? blocks.findIndex((x) => x.id === openId) + 1 : blocks.length;
    setBlocks([...blocks.slice(0, at), b, ...blocks.slice(at)]);
    select(b.id);
  };
  const remove = (b: Block) => {
    setBlocks(blocks.filter((x) => x.id !== b.id));
    if (openId === b.id) setOpenId(null);
  };
  const select = (bid: string) => {
    setOpenId(bid);
    requestAnimationFrame(() => cardRefs.current.get(bid)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };

  const applyTemplate = (t: Template) => {
    const run = async () => { setBlocks(t.blocks()); setOpenId(null); setTemplates(false); notify(`“${t.name}” template applied — save or publish to keep it`); };
    if (!blocks.length) { void run(); return; }
    askConfirm({
      title: `Use the “${t.name}” template?`,
      message: `It replaces the ${blocks.length} section${blocks.length === 1 ? '' : 's'} on this page. Nothing changes on the store until you publish, and “Discard changes” brings the published version back.`,
      action: 'Replace sections',
      run,
    });
  };

  /** Sections that still contain “[placeholder]” text from a template or the AI. */
  const placeholders = blocks.filter((b) => !b.hidden && PLACEHOLDER.test(JSON.stringify(b)));

  const status = dirty ? (page.published ? 'changes' : 'draft') : page.status;
  const live = page.published;
  const liveUrl = `${storefrontUrl()}${page.path}`;

  return (
    <>
      <PageHeader
        back={<BackButton onClick={back} />}
        title={form.title || 'Untitled page'}
        description={address}
        actions={<>
          {live && <a className={btn.secondary} href={liveUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} /> View live</a>}
          {editable && <>
            <button className={btn.secondary} disabled={!dirty || !!saving} onClick={save}>{saving === 'save' ? 'Saving…' : 'Save draft'}</button>
            <button className={btn.primary} disabled={(!dirty && page.status === 'published') || !!saving || !form.title.trim()} onClick={publish}>
              {saving === 'publish' ? 'Publishing…' : live ? 'Publish changes' : 'Publish'}
            </button>
          </>}
        </>}
      />

      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-[#EAECF0] bg-white px-4 py-3 text-sm text-[#475467]">
        <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>
        <span className="flex-1 min-w-[200px]">
          {live
            ? <>Live on the store since {fmtDate(page.publishedAt!)}.{status === 'changes' && ' Shoppers see the published version until you publish your changes.'}</>
            : 'Not on the store yet. Shoppers can’t see this page until you publish it.'}
          {' '}Last edited {fmtDate(page.updatedAt)} by {page.updatedBy}.
        </span>
        {editable && page.status === 'changes' && !dirty && <button className={btn.ghost} onClick={discard}><RotateCcw size={16} /> Discard changes</button>}
        {editable && live && !page.home && <button className={btn.ghost} onClick={unpublish}>Unpublish</button>}
      </div>

      {placeholders.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]" role="status">
          <AlertTriangle size={16} />
          <span className="flex-1 min-w-[200px]">{placeholders.length} section{placeholders.length === 1 ? ' has' : 's have'} text in [square brackets] to replace with your real details before publishing.</span>
          <button className={btn.ghost + ' h-8'} onClick={() => select(placeholders[0].id)}>Show me</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(380px,2fr)_minmax(0,3fr)] items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <Card title="Page">
            <div className="flex flex-col gap-4">
              <Field label="Title" required hint={page.home ? 'Used in the admin. The browser tab shows the store name.' : 'Shown in the browser tab and breadcrumbs.'}>
                <input className={input} value={form.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} disabled={!editable} />
              </Field>
              {!page.home && (
                <Field label="Address" hint={page.system ? 'Built-in pages keep their address because the store links to it.' : 'Changing it breaks links people have saved.'}>
                  <div className={`flex items-center rounded-lg border border-[#D0D5DD] shadow-sm ${!editable || page.system ? 'bg-[#F9FAFB]' : 'bg-white'}`}>
                    <span className="pl-3 text-sm text-[#667085]">/</span>
                    <input className="flex-1 min-w-0 h-10 pr-3 bg-transparent text-sm text-[#101828] outline-none" value={form.slug} maxLength={60}
                      disabled={!editable || page.system} onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
                  </div>
                </Field>
              )}
              <Field label="Description" hint="Shown by Google and when the link is shared. One or two sentences.">
                <textarea rows={2} className={textarea} value={form.summary} maxLength={300} onChange={(e) => set({ summary: e.target.value })} disabled={!editable} />
              </Field>
            </div>
          </Card>

          <Card title="Sections" description="Click a section to edit it. Use the arrows to reorder and the eye to hide one without deleting it." padded={false}
            actions={editable && <div className="flex flex-wrap gap-2">
              <button className={btn.secondary + ' h-9'} onClick={() => setWriting(true)}><Sparkles size={16} /> Write with AI</button>
              <button className={btn.secondary + ' h-9'} onClick={() => setTemplates(true)}><LayoutTemplate size={16} /> Templates</button>
            </div>}>
            {!blocks.length ? (
              <EmptyRows title="No sections yet" message="Start from a template, or add sections one at a time."
                action={editable && <div className="flex flex-wrap justify-center gap-2">
                  <button className={btn.primary} onClick={() => setWriting(true)}><Sparkles size={16} /> Write with AI</button>
                  <button className={btn.secondary} onClick={() => setTemplates(true)}><LayoutTemplate size={16} /> Choose a template</button>
                  <button className={btn.secondary} onClick={() => setAdding(true)}><Plus size={16} /> Add section</button>
                </div>} />
            ) : (
              <ul className="divide-y divide-[#EAECF0]">
                {blocks.map((b, i) => {
                  const def = blockDef(b.type);
                  const Icon = def?.icon ?? LayoutTemplate;
                  const open = openId === b.id;
                  return (
                    <li key={b.id} ref={(el) => { if (el) cardRefs.current.set(b.id, el); else cardRefs.current.delete(b.id); }} className={open ? 'bg-[#F9FAFB]' : ''}>
                      <div className="flex items-center gap-2 px-4 py-3">
                        <button type="button" className="flex flex-1 min-w-0 items-center gap-3 text-left" onClick={() => setOpenId(open ? null : b.id)} aria-expanded={open}>
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${b.hidden ? 'bg-[#F2F4F7] text-[#98A2B3]' : 'bg-brand-50 text-brand-700'}`}><Icon size={18} /></span>
                          <span className={`min-w-0 ${b.hidden ? 'opacity-60' : ''}`}>
                            <span className="block text-sm font-semibold text-[#101828]">{def?.label ?? b.type}{b.hidden && <span className="ml-2 font-normal text-[#667085]">· Hidden</span>}</span>
                            <span className="block truncate text-xs text-[#667085]">{def?.summary(b as unknown as Obj)}</span>
                          </span>
                          <ChevronDown size={16} className={`ml-auto shrink-0 text-[#98A2B3] transition-transform ${open ? 'rotate-180' : ''}`} />
                        </button>
                        {editable && (
                          <div className="flex shrink-0 items-center">
                            <button className={btn.icon} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" title="Move up"><ArrowUp size={16} /></button>
                            <button className={btn.icon} disabled={i === blocks.length - 1} onClick={() => move(i, 1)} aria-label="Move down" title="Move down"><ArrowDown size={16} /></button>
                            <button className={btn.icon} onClick={() => update(b.id, { hidden: !b.hidden })} aria-pressed={b.hidden} aria-label={b.hidden ? 'Show section' : 'Hide section'} title={b.hidden ? 'Show' : 'Hide (keeps it here)'}>{b.hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                          </div>
                        )}
                      </div>
                      {open && def && (
                        <div className="px-4 pb-5">
                          <div className="rounded-xl border border-[#EAECF0] bg-white p-4">
                            <p className="mb-4 text-xs text-[#667085]">{def.description}</p>
                            {editable && <AiSectionBox block={b} pageTitle={form.title} onApply={(nb) => setBlocks(blocks.map((x) => (x.id === b.id ? nb : x)))} />}
                            {def.fields.length ? (
                              <FieldList fields={def.fields} value={b as unknown as Obj} onChange={(patch) => update(b.id, patch)} disabled={!editable} ctx={{ categories, faqGroups }} />
                            ) : <p className="text-sm text-[#475467]">Nothing to set here.</p>}
                            <div className="mt-4 border-t border-[#EAECF0] pt-4">
                              <Field label="Link name (optional)" hint={b.anchor ? `Buttons and navbar links to “#${b.anchor}” jump to this section.` : 'Lets a button or navbar link jump to this section, e.g. “pricing” → #pricing.'}>
                                <div className="flex items-center rounded-lg border border-[#D0D5DD] bg-white shadow-sm">
                                  <span className="pl-3 text-sm text-[#667085]">#</span>
                                  <input className="flex-1 min-w-0 h-10 pr-3 bg-transparent text-sm outline-none" value={b.anchor ?? ''} maxLength={40} disabled={!editable}
                                    onChange={(e) => update(b.id, { anchor: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
                                </div>
                              </Field>
                              <SectionLayout block={b} disabled={!editable} onChange={(patch) => update(b.id, patch)} />
                            </div>
                            {editable && (
                              <div className="mt-4 flex flex-wrap gap-2">
                                <button className={btn.secondary + ' h-9'} onClick={() => { const c = cloneBlock(b); setBlocks([...blocks.slice(0, i + 1), c, ...blocks.slice(i + 1)]); select(c.id); }}><Copy size={16} /> Duplicate</button>
                                <button className={btn.secondary + ' h-9 hover:text-[#B42318]'} onClick={() => remove(b)}><Trash2 size={16} /> Delete section</button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {editable && blocks.length > 0 && (
              <div className="border-t border-[#EAECF0] p-4">
                <button className={btn.secondary + ' w-full justify-center'} onClick={() => setAdding(true)}><Plus size={16} /> Add section{openId ? ' below the open one' : ''}</button>
              </div>
            )}
          </Card>
        </div>

        <div className="wide:sticky wide:top-4 min-w-0">
          <Card title="Preview" description="Your unsaved draft, as shoppers will see it once published. Click a section to edit it.">
            <ScaledPreview address={address}>
              <ThemedBox theme={theme} className="py-4" pageWidth={CANVAS}><div className={page.home ? '' : 'mx-4'}>
                {blocks.filter((b) => !b.hidden).length ? (
                  <PageBlocks
                    blocks={blocks}
                    updatedAt={page.publishedAt ?? new Date().toISOString()}
                    preview={{ storefrontUrl: storefrontUrl() }}
                    wrap={(b, node) => (
                      <div key={b.id} role="button" tabIndex={-1} onClickCapture={(e) => { e.preventDefault(); e.stopPropagation(); select(b.id); }}
                        className={`relative cursor-pointer outline-offset-4 ${openId === b.id ? 'outline outline-2 outline-brand-500 rounded-lg' : 'hover:outline hover:outline-2 hover:outline-brand-200 rounded-lg'}`}>
                        {node}
                      </div>
                    )}
                  />
                ) : <p className="py-24 text-center text-lg text-[#98A2B3]">Add a section to see it here.</p>}
              </div></ThemedBox>
            </ScaledPreview>
          </Card>
        </div>
      </div>

      <AddSectionModal open={adding} onClose={() => setAdding(false)} onPick={(t) => { insert(createBlock(t)); setAdding(false); }} />
      <AiPageModal open={writing} onClose={() => setWriting(false)} title={form.title} home={page.home} blocks={blocks}
        onApply={(next, summary, mode, note) => {
          set({ blocks: mode === 'append' ? [...blocks, ...next] : next, summary: form.summary.trim() && mode === 'append' ? form.summary : summary || form.summary });
          setOpenId(null);
          notify(note || 'AI draft added — review it, add photos, then save or publish');
        }} />
      <TemplateModal open={templates} home={page.home} onClose={() => setTemplates(false)} onPick={applyTemplate} hasBlocks={blocks.length > 0} />
    </>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return <button onClick={onClick} className="inline-flex items-center gap-2 text-sm font-semibold text-[#475467] hover:text-[#101828]"><ArrowLeft size={16} /> Back to content</button>;
}

// =============================================================================
// Preview
// =============================================================================

const CANVAS = 1280;

/** Draws the page at desktop width and shrinks it to fit the card. */
export function ScaledPreview({ address, children }: { address: string; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [height, setHeight] = useState(600);
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const measure = () => { const s = Math.min(1, o.clientWidth / CANVAS); setScale(s); setHeight(i.scrollHeight * s); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o); ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="overflow-hidden rounded-lg border border-[#EAECF0]">
      <div className="flex items-center gap-2 border-b border-[#EAECF0] bg-[#F9FAFB] px-3 py-2" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full bg-[#FDA29B]" /><span className="h-2.5 w-2.5 rounded-full bg-[#FEC84B]" /><span className="h-2.5 w-2.5 rounded-full bg-[#6CE9A6]" />
        <span className="ml-2 flex-1 truncate rounded-md bg-white px-3 py-1 text-xs text-[#667085] border border-[#EAECF0]">{address}</span>
      </div>
      <div ref={outer} className="max-h-[78vh] overflow-y-auto overflow-x-hidden bg-white">
        <div style={{ height }}>
          <div ref={inner} style={{ width: CANVAS, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Section fields
// =============================================================================

interface FieldCtx { categories: StoreCategory[]; faqGroups: string[] }

function FieldList({ fields, value, onChange, disabled, ctx }: { fields: FieldDef[]; value: Obj; onChange: (patch: Obj) => void; disabled: boolean; ctx: FieldCtx }) {
  return (
    <div className="flex flex-col gap-4">
      {fields.filter((f) => !f.showIf || f.showIf(value)).map((f) => (
        <FieldInput key={f.key} f={f} value={value[f.key]} onChange={(v) => onChange({ [f.key]: v })} disabled={disabled} ctx={ctx} />
      ))}
    </div>
  );
}

const str = (v: unknown) => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));
const LINK_OK = /^$|^(\/(?![/\\])\S*|https?:\/\/\S+|mailto:\S+|tel:[+\d\s-]+|#[a-z0-9-]{1,40})$/;
const EMOJIS = ['⭐', '🚀', '✅', '💡', '🛡️', '💬', '🚚', '🔒', '↩️', '❤️', '📞', '📍', '🕗', '💳', '🎯', '📈', '🤝', '🛠️', '🎨', '🍽️', '☕', '📚', '🌱', '🏆'];

function FieldInput({ f, value, onChange, disabled, ctx }: { f: FieldDef; value: unknown; onChange: (v: unknown) => void; disabled: boolean; ctx: FieldCtx }) {
  switch (f.kind) {
    case 'text':
      return <Field label={f.label} hint={f.hint}><input className={input} value={str(value)} maxLength={f.max} placeholder={f.placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} /></Field>;
    case 'textarea':
      return <Field label={f.label} hint={f.hint}><textarea className={textarea} rows={f.rows ?? 3} value={str(value)} maxLength={f.max} placeholder={f.placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} /></Field>;
    case 'markdown':
      return (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-[#344054]">{f.label}</span>
          <textarea className={textarea + ' font-mono text-[13px] leading-6'} rows={f.rows ?? 8} value={str(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label={f.label} />
          <details className="text-xs text-[#667085]">
            <summary className="cursor-pointer font-medium text-[#475467]">Formatting help</summary>
            <ul className="mt-2 flex flex-col gap-1 list-disc pl-5">
              <li>Leave a blank line between paragraphs.</li>
              <li><code>## Heading</code> starts a section (<code>### Heading</code> for a smaller one). Add <code>{'{#anchor}'}</code> at the end to fix its link.</li>
              <li><code>- item</code> or <code>1. item</code> for lists, <code>&gt; text</code> for a highlighted note, <code>| a | b |</code> rows for a table.</li>
              <li><code>**bold**</code>, <code>*italic*</code>, <code>[text](/path)</code> or <code>[text](https://…)</code>.</li>
              <li><code>{'{{storeName}}'}</code>, <code>{'{{supportEmail}}'}</code>, <code>{'{{supportPhone}}'}</code> and <code>{'{{address}}'}</code> come from Settings → Store.</li>
            </ul>
          </details>
        </div>
      );
    case 'link': {
      const v = str(value);
      return (
        <Field label={f.label} hint={f.hint} error={LINK_OK.test(v.trim()) ? undefined : 'Use a path like /contact, a #section, or an https:// link'}>
          <input className={input} value={v} maxLength={300} placeholder={f.placeholder ?? '/contact, #pricing or https://…'} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
    }
    case 'image':
      return <ImageField label={f.label} hint={f.hint} value={str(value)} onChange={onChange} disabled={disabled} />;
    case 'icon':
      return (
        <Field label={f.label} hint="An emoji, or the address of a small image.">
          <div className="flex flex-col gap-2">
            <input className={input + ' w-32'} value={str(value)} maxLength={300} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
            {!disabled && (
              <div className="flex flex-wrap gap-1">
                {EMOJIS.map((e) => <button key={e} type="button" onClick={() => onChange(e)} className={`h-8 w-8 rounded-md text-lg hover:bg-[#F2F4F7] ${value === e ? 'bg-brand-50 ring-1 ring-brand-300' : ''}`} aria-label={`Use ${e}`}>{e}</button>)}
              </div>
            )}
          </div>
        </Field>
      );
    case 'select':
      return (
        <Field label={f.label} hint={f.hint}>
          <select className={input} value={str(value)} disabled={disabled} onChange={(e) => onChange(f.options.find(([v]) => String(v) === e.target.value)?.[0] ?? e.target.value)}>
            {f.options.map(([v, l]) => <option key={String(v)} value={String(v)}>{l}</option>)}
          </select>
        </Field>
      );
    case 'segmented':
      return (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-[#344054]">{f.label}</span>
          <div role="radiogroup" aria-label={f.label} className="inline-flex flex-wrap self-start rounded-lg border border-[#D0D5DD] bg-white p-0.5 shadow-sm">
            {f.options.map(([v, l]) => {
              const on = String(value ?? f.options[0][0]) === String(v);
              return (
                <button key={String(v)} type="button" role="radio" aria-checked={on} disabled={disabled} onClick={() => onChange(v)}
                  className={`px-3 h-8 rounded-md text-sm font-semibold transition-colors disabled:cursor-not-allowed ${on ? 'bg-brand-50 text-brand-700' : 'text-[#475467] hover:text-[#101828]'}`}>{l}</button>
              );
            })}
          </div>
          {f.hint && <span className="text-xs text-[#667085]">{f.hint}</span>}
        </div>
      );
    case 'toggle':
      return (
        <div className="flex items-start gap-3">
          <Toggle label={f.label} checked={value === true || (value === undefined && ['showDetails', 'showForm'].includes(f.key))} disabled={disabled} onChange={onChange} />
          <span className="text-sm text-[#344054]">{f.label}{f.hint && <span className="block text-xs text-[#667085]">{f.hint}</span>}</span>
        </div>
      );
    case 'number':
      return (
        <Field label={f.label} hint={f.hint}>
          <input type="number" className={input + ' w-32'} min={f.min} max={f.max} value={typeof value === 'number' ? value : ''} disabled={disabled}
            onChange={(e) => { const n = Number(e.target.value); onChange(Number.isFinite(n) ? Math.min(f.max, Math.max(f.min, Math.round(n))) : f.min); }} />
        </Field>
      );
    case 'category':
      return (
        <Field label={f.label} hint={f.hint}>
          <select className={input} value={str(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
            <option value="">All categories</option>
            {ctx.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            {str(value) && !ctx.categories.some((c) => c.slug === value) && <option value={str(value)}>{str(value)} (hidden or deleted)</option>}
          </select>
        </Field>
      );
    case 'faqGroup':
      return (
        <Field label={f.label} hint={f.hint}>
          <select className={input} value={str(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
            <option value="">Every section</option>
            {ctx.faqGroups.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </Field>
      );
    case 'products': {
      const ids = f.multiple
        ? (Array.isArray(value) ? value : []).map(Number).filter((n) => n > 0)
        : Number(value) > 0 ? [Number(value)] : [];
      return (
        <Field label={f.label} hint={f.hint}>
          <ProductPicker value={ids} multiple={f.multiple} disabled={disabled} onChange={(next) => onChange(f.multiple ? next : next[0] ?? 0)} />
        </Field>
      );
    }
    case 'list':
      return <ListField f={f} value={Array.isArray(value) ? (value as Obj[]) : []} onChange={onChange} disabled={disabled} ctx={ctx} />;
    default:
      return null;
  }
}

function ListField({ f, value, onChange, disabled, ctx }: { f: Extract<FieldDef, { kind: 'list' }>; value: Obj[]; onChange: (v: Obj[]) => void; disabled: boolean; ctx: FieldCtx }) {
  const [open, setOpen] = useState<number | null>(null);
  const setItem = (i: number, patch: Obj) => onChange(value.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i: number, dir: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    onChange(next);
    if (open === i) setOpen(i + dir);
  };
  const full = value.length >= (f.max ?? 50);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-[#344054]">{f.label}</span>
      <ul className="flex flex-col gap-2">
        {value.map((it, i) => (
          <li key={i} className="rounded-lg border border-[#EAECF0]">
            <div className="flex items-center gap-1 pl-3 pr-1">
              <button type="button" className="flex-1 min-w-0 py-2 text-left text-sm text-[#344054]" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                <span className="truncate block">{str(it[f.titleKey]) || <span className="text-[#98A2B3]">Untitled {f.itemLabel}</span>}</span>
              </button>
              {!disabled && <>
                <button type="button" className={btn.icon + ' w-8 h-8'} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${f.itemLabel} up`}><ArrowUp size={14} /></button>
                <button type="button" className={btn.icon + ' w-8 h-8'} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${f.itemLabel} down`}><ArrowDown size={14} /></button>
                <button type="button" className={btn.icon + ' w-8 h-8 hover:text-[#B42318]'} onClick={() => { onChange(value.filter((_, j) => j !== i)); setOpen(null); }} aria-label={`Remove ${f.itemLabel}`}><Trash2 size={14} /></button>
              </>}
              <ChevronDown size={14} className={`mx-1 text-[#98A2B3] transition-transform ${open === i ? 'rotate-180' : ''}`} />
            </div>
            {open === i && (
              <div className="border-t border-[#EAECF0] p-3">
                <FieldList fields={f.fields} value={it} onChange={(p) => setItem(i, p)} disabled={disabled} ctx={ctx} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {!disabled && (
        <button type="button" className={btn.ghost + ' self-start h-9'} disabled={full} onClick={() => { onChange([...value, f.newItem()]); setOpen(value.length); }}>
          <Plus size={16} /> Add {f.itemLabel}
        </button>
      )}
    </div>
  );
}

function ImageField({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: string; onChange: (v: string) => void; disabled: boolean }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Choose an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Images can be up to 5 MB'); return; }
    setError(null); setUploading(true);
    try { onChange(await catalogApi.uploadImage(file)); } catch (e) { setError(apiErrorMessage(e)); } finally { setUploading(false); }
  };
  return (
    <Field label={label} hint={hint} error={error ?? undefined}>
      <div className="flex items-start gap-3">
        <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#EAECF0] bg-[#F9FAFB]">
          {uploading ? <span className="text-xs text-[#475467]" role="status">Uploading…</span>
            : value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={20} className="text-[#98A2B3]" />}
        </div>
        <div className="flex flex-1 min-w-0 flex-col gap-2">
          {!disabled && (
            <div className="flex flex-wrap gap-2">
              <label className={btn.secondary + ' h-9 cursor-pointer'}>
                {value ? 'Replace' : 'Upload'}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              <ImageSourceButtons onPick={onChange} />
              {value && <button type="button" className={btn.ghost + ' h-9'} onClick={() => onChange('')}>Remove</button>}
            </div>
          )}
          <input className={input + ' h-9 text-xs'} value={value} placeholder="…or paste an image address" disabled={disabled} onChange={(e) => onChange(e.target.value.trim())} aria-label={`${label} address`} />
        </div>
      </div>
    </Field>
  );
}

// =============================================================================
// Pickers
// =============================================================================

function AddSectionModal({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (t: BlockType) => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Add a section" description="It’s added below the section you have open, or at the end." width="max-w-3xl">
      <div className="flex flex-col gap-6 max-h-[65vh] overflow-y-auto -mx-1 px-1">
        {BLOCK_GROUPS.map((g) => (
          <div key={g}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#667085]">{g}</p>
            <div className="grid grid-cols-1 gap-2 tab:grid-cols-2">
              {BLOCKS.filter((d) => d.group === g).map((d) => (
                <button key={d.type} type="button" onClick={() => onPick(d.type)}
                  className="flex items-start gap-3 rounded-xl border border-[#EAECF0] p-3 text-left hover:border-brand-300 hover:bg-brand-50/40 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><d.icon size={18} /></span>
                  <span><span className="block text-sm font-semibold text-[#101828]">{d.label}</span><span className="block text-xs text-[#667085]">{d.description}</span></span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function TemplateModal({ open, home, hasBlocks, onClose, onPick }: { open: boolean; home: boolean; hasBlocks: boolean; onClose: () => void; onPick: (t: Template) => void }) {
  const [kind, setKind] = useState<Template['kind']>(home ? 'site' : 'page');
  const [q, setQ] = useState('');
  useEffect(() => { if (open) { setKind(home ? 'site' : 'page'); setQ(''); } }, [open, home]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = TEMPLATES.filter((t) => (words.length ? true : t.kind === kind) && words.every((w) => `${t.name} ${t.description}`.toLowerCase().includes(w)));
  return (
    <Modal open={open} onClose={onClose} width="max-w-5xl" title="Choose a template"
      description={`A ready-made set of sections with sample text to replace. ${hasBlocks ? 'It replaces this page’s sections; nothing changes on the store until you publish.' : 'You can change everything afterwards.'}`}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
      <input className={input + ' h-9 w-64'} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, e.g. hotel, salon, rental" aria-label="Search templates" />
      <div className="inline-flex rounded-lg border border-[#D0D5DD] p-0.5" role="tablist">
        {([['site', 'Whole websites'], ['page', 'Inner pages']] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
            className={`px-3 h-8 rounded-md text-sm font-semibold ${kind === k && !words.length ? 'bg-brand-50 text-brand-700' : 'text-[#475467]'}`}>{l}</button>
        ))}
      </div>
      </div>
      {!list.length && <p className="py-10 text-center text-sm text-[#667085]">No template matches “{q}”. Try “Write with AI” instead: it can lay out a page for any kind of business.</p>}
      <div className="grid grid-cols-1 gap-4 tab:grid-cols-2 desk:grid-cols-3 max-h-[62vh] overflow-y-auto -mx-1 px-1 pb-1">
        {list.map((t) => (
          <button key={t.id} type="button" onClick={() => onPick(t)}
            className="group flex flex-col overflow-hidden rounded-xl border border-[#EAECF0] text-left hover:border-brand-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100">
            <TemplateThumb t={t} />
            <span className="flex flex-col gap-1 p-4">
              <span className="text-sm font-semibold text-[#101828]"><span aria-hidden className="mr-1.5">{t.emoji}</span>{t.name}</span>
              <span className="text-xs leading-5 text-[#667085]">{t.description}</span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/** A tiny wireframe of the template's sections. */
function TemplateThumb({ t }: { t: Template }) {
  const blocks = useMemo(() => t.blocks().slice(0, 7), [t]);
  const bar = (w: string, c = 'bg-[#D0D5DD]') => <span className={`block h-1 rounded ${w} ${c}`} />;
  const BG: Record<string, string> = { brand: 'bg-brand-600', dark: 'bg-[#344054]', tint: 'bg-brand-50', light: 'bg-[#F2F4F7]', none: 'bg-white' };
  return (
    <span className="flex h-40 flex-col gap-1 overflow-hidden border-b border-[#EAECF0] bg-[#F9FAFB] p-3 group-hover:bg-brand-50/30" aria-hidden>
      {!blocks.length && <span className="m-auto text-xs text-[#98A2B3]">Empty page</span>}
      {blocks.map((b) => {
        const bg = BG[(b as { background?: string }).background ?? 'none'] ?? 'bg-white';
        switch (b.type) {
          case 'hero': {
            const style = (b as { style: string }).style;
            if (style === 'cover' || style === 'banner') return <span key={b.id} className="flex h-9 shrink-0 flex-col justify-center gap-1 rounded bg-gradient-to-r from-brand-700 to-brand-900 px-2">{bar('w-1/2', 'bg-white/90')}{bar('w-1/3', 'bg-white/50')}</span>;
            if (style === 'split') return <span key={b.id} className={`flex h-9 shrink-0 items-center gap-2 rounded px-2 ${bg}`}><span className="flex flex-1 flex-col gap-1">{bar('w-3/4', 'bg-[#475467]')}{bar('w-1/2')}</span><span className="h-7 w-10 rounded bg-brand-200" /></span>;
            if (style === 'simple') return <span key={b.id} className="flex h-4 shrink-0 items-center px-1">{bar('w-1/3', 'bg-[#475467]')}</span>;
            return <span key={b.id} className={`flex h-9 shrink-0 flex-col items-center justify-center gap-1 rounded ${bg}`}>{bar('w-1/2', 'bg-[#475467]')}{bar('w-1/3')}</span>;
          }
          case 'banners': return <span key={b.id} className="h-9 shrink-0 rounded bg-gradient-to-r from-brand-600 to-brand-900" />;
          case 'features': case 'pricing': case 'team': case 'testimonials': case 'gallery': case 'shop': case 'products': {
            const n = b.type === 'shop' || b.type === 'products' ? 6 : 3;
            return <span key={b.id} className={`flex h-6 shrink-0 gap-1 rounded p-1 ${bg}`}>{Array.from({ length: n }, (_, i) => <span key={i} className={`flex-1 rounded ${b.type === 'gallery' ? 'bg-brand-200' : 'bg-white border border-[#EAECF0]'}`} />)}</span>;
          }
          case 'imageText': return <span key={b.id} className={`flex h-7 shrink-0 items-center gap-2 rounded px-1 ${bg}`}><span className="flex flex-1 flex-col gap-1">{bar('w-2/3', 'bg-[#475467]')}{bar('w-full')}</span><span className="h-5 w-9 rounded bg-brand-200" /></span>;
          case 'stats': return <span key={b.id} className={`flex h-5 shrink-0 items-center justify-around rounded ${bg === 'bg-white' ? 'bg-brand-50' : bg}`}>{[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 w-5 rounded bg-brand-500" />)}</span>;
          case 'cta': return <span key={b.id} className={`flex h-6 shrink-0 items-center justify-center rounded ${BG[(b as { background?: string }).background ?? 'brand']}`}><span className="h-2 w-10 rounded bg-white/80" /></span>;
          case 'logos': return <span key={b.id} className="flex h-3 shrink-0 items-center justify-center gap-2">{[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 w-6 rounded bg-[#D0D5DD]" />)}</span>;
          default: return <span key={b.id} className={`flex h-5 shrink-0 flex-col justify-center gap-1 rounded px-1 ${bg}`}>{bar('w-full')}{bar('w-4/5')}</span>;
        }
      })}
    </span>
  );
}


/** Width and spacing every section has (the sizes follow Content → Theme → Layout). */
function SectionLayout({ block: b, disabled, onChange }: { block: Block; disabled: boolean; onChange: (patch: Partial<Block>) => void }) {
  const seg = (on: boolean) =>
    `flex-1 min-w-0 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${on ? 'bg-white text-brand-800 shadow-sm' : 'text-[#475467] hover:text-[#101828]'}`;
  const width = b.sectionWidth ?? 'contained';
  const spacing = b.sectionSpacing ?? '';
  const WIDTHS: [NonNullable<Block['sectionWidth']>, string, string][] = [
    ['contained', 'Contained', 'Inside the site column, content kept to a comfortable reading width.'],
    ['wide', 'Wide', 'Uses the whole site column.'],
    ['full', 'Full background', 'Background reaches the window edges; content lines up with the site.'],
    ['edge', 'Edge to edge', 'Background and content use the whole window.'],
  ];
  const SPACES: [string, string][] = [['', 'Theme default'], ['none', 'None'], ['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']];
  return (
    <div className="mt-4 flex flex-col gap-4">
      <Field label="Section width" hint={WIDTHS.find((w) => w[0] === width)?.[2]}>
        <div role="radiogroup" aria-label="Section width" className="flex flex-wrap gap-1 rounded-lg bg-[#F2F4F7] p-1">
          {WIDTHS.map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={width === v} disabled={disabled} className={seg(width === v)}
              onClick={() => onChange({ sectionWidth: v === 'contained' ? undefined : v })}>{l}</button>
          ))}
        </div>
      </Field>
      <Field label="Space above and below" hint={spacing ? undefined : 'Follows Content → Theme → Layout.'}>
        <div role="radiogroup" aria-label="Space above and below" className="flex flex-wrap gap-1 rounded-lg bg-[#F2F4F7] p-1">
          {SPACES.map(([v, l]) => (
            <button key={v || 'auto'} type="button" role="radio" aria-checked={spacing === v} disabled={disabled} className={seg(spacing === v)}
              onClick={() => onChange({ sectionSpacing: (v || undefined) as Block['sectionSpacing'] })}>{l}</button>
          ))}
        </div>
      </Field>
    </div>
  );
}
