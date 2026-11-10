import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowUp, Bell, ExternalLink, Eye, EyeOff, Heart, Home, Menu, Pencil, Plus, ShoppingCart, Sparkles, Trash2, User,
} from 'lucide-react';
import { useAdmin } from '../auth';
import { storefrontUrl } from '../AdminLayout';
import { apiErrorMessage } from '../../config/apiClient';
import { useStore } from '../../config/store';
import { StoreLogo } from '../../components/common/StoreLogo';
import { PageBuilder, type Confirm } from './PageBuilder';
import { WebsiteAiModal } from './ContentAi';
import { ThemeTab } from './ThemeTab';
import { SampleSitesTab } from './SampleSitesTab';
import {
  contentApi, MAX_NAV_LINKS, newLinkId, toSlug,
  type Faq, type FaqInput, type NavigationAdmin, type NavigationConfig, type NavLink, type PageDetail, type PageStatus, type PageSummary,
} from '../content';
import { Badge, Card, EmptyRows, Field, Modal, PageHeader, Table, Tabs, Toggle, btn, input, td, textarea, th, useToasts } from '../ui';

type Tab = 'pages' | 'samples' | 'faq' | 'nav' | 'theme';

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const STATUS: Record<PageStatus, { tone: 'green' | 'amber' | 'gray'; label: string }> = {
  published: { tone: 'green', label: 'Published' },
  changes: { tone: 'amber', label: 'Unpublished changes' },
  draft: { tone: 'gray', label: 'Draft' },
};


export default function Content() {
  const { can } = useAdmin();
  const editable = can('content', 'edit');
  const { notify, failMessage, toasts } = useToasts();
  const fail = useCallback((e: unknown) => failMessage(apiErrorMessage(e)), [failMessage]);

  const [tab, setTab] = useState<Tab>('pages');
  const [pages, setPages] = useState<PageSummary[] | null>(null);
  const [faqs, setFaqs] = useState<Faq[] | null>(null);
  const [nav, setNav] = useState<NavigationAdmin | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);
  const [buildingSite, setBuildingSite] = useState(false);

  const load = useCallback(() => {
    setLoadError(null);
    Promise.all([contentApi.pages(), contentApi.faqs(), contentApi.navigation()])
      .then(([p, f, n]) => { setPages(p); setFaqs(f); setNav(n); })
      .catch((e) => setLoadError(apiErrorMessage(e)));
  }, []);
  useEffect(load, [load]);

  const refreshPages = () => contentApi.pages().then(setPages).catch(fail);

  /** Adds or removes a page's navbar link (Pages tab toggle). */
  const setInNavbar = async (p: PageSummary, show: boolean) => {
    if (!nav) return;
    const links = nav.config.links;
    if (show && links.length >= MAX_NAV_LINKS) {
      failMessage(`The navbar can hold ${MAX_NAV_LINKS} links. Remove one in the Navbar tab first.`);
      return;
    }
    const next: NavigationConfig = {
      ...nav.config,
      links: show
        ? [...links, { id: newLinkId(), label: p.title.slice(0, 30), kind: 'page', slug: p.slug, url: '', newTab: false, visible: true }]
        : links.filter((l) => !(l.kind === 'page' && l.slug === p.slug)),
    };
    try {
      setNav(await contentApi.saveNavigation(next));
      setPages((l) => l && l.map((x) => (x.id === p.id ? { ...x, inNavbar: show } : x)));
      notify(show ? `“${p.title}” added to the navbar` : `“${p.title}” removed from the navbar`);
    } catch (e) { fail(e); }
  };

  const runConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await confirm.run(); setConfirm(null); } catch (e) { fail(e); } finally { setBusy(false); }
  };

  if (editingId !== null) {
    return (
      <>
        <PageBuilder
          id={editingId}
          editable={editable}
          faqGroups={[...new Set((faqs ?? []).map((f) => f.group))]}
          onBack={() => { setEditingId(null); refreshPages(); contentApi.navigation().then(setNav).catch(() => undefined); }}
          notify={notify}
          fail={fail}
          askConfirm={setConfirm}
        />
        <ConfirmModal confirm={confirm} busy={busy} onClose={() => setConfirm(null)} onConfirm={runConfirm} />
        {toasts}
      </>
    );
  }

  return (
    <>
      <PageHeader title="Content" description="Build the storefront’s home page and other pages from templates and sections, edit the help-centre FAQs and navbar, and choose the store’s colours and look." />
      <div className="mb-6">
        <Tabs value={tab} onChange={setTab} tabs={[
          { value: 'pages', label: 'Pages', count: pages?.length },
          { value: 'samples', label: 'Sample sites' },
          { value: 'faq', label: 'FAQs', count: faqs?.length },
          { value: 'nav', label: 'Navbar', count: nav?.config.links.length },
          { value: 'theme', label: 'Theme' },
        ]} />
      </div>

      {loadError ? (
        <Card><EmptyRows title="Couldn’t load content" message={loadError} action={<button className={btn.secondary} onClick={load}>Try again</button>} /></Card>
      ) : !pages || !faqs || !nav ? (
        <Card><p className="py-10 text-center text-sm text-[#667085]">Loading…</p></Card>
      ) : tab === 'pages' ? (
        <PagesTab
          pages={pages} editable={editable} onEdit={setEditingId} onToggleNav={setInNavbar} onBuildSite={() => setBuildingSite(true)}
          onCreated={(p) => { setPages((l) => l && [...l, p]); setEditingId(p.id); }}
          onDelete={(p) => setConfirm({
            title: `Delete “${p.title}”?`,
            message: `The page and its address ${p.path} will be removed from the store${p.inNavbar ? ' and the navbar' : ''}. This can’t be undone.`,
            action: 'Delete page',
            run: async () => {
              await contentApi.deletePage(p.id);
              setPages((l) => l && l.filter((x) => x.id !== p.id));
              contentApi.navigation().then(setNav).catch(() => undefined);
              notify('Page deleted');
            },
          })}
          fail={fail}
        />
      ) : tab === 'samples' ? (
        <SampleSitesTab editable={editable} notify={notify} fail={fail} onChanged={load} />
      ) : tab === 'theme' ? (
        <ThemeTab editable={editable} pages={pages} notify={notify} fail={fail} />
      ) : tab === 'faq' ? (
        <FaqTab faqs={faqs} setFaqs={setFaqs} editable={editable} notify={notify} fail={fail} askConfirm={setConfirm} />
      ) : (
        <NavbarTab nav={nav} setNav={setNav} pages={pages} editable={editable} notify={notify} fail={fail}
          onSaved={(n) => setPages((l) => l && l.map((p) => ({ ...p, inNavbar: n.config.links.some((x) => x.kind === 'page' && x.slug === p.slug) })))} />
      )}

      <ConfirmModal confirm={confirm} busy={busy} onClose={() => setConfirm(null)} onConfirm={runConfirm} />
      {pages && nav && (
        <WebsiteAiModal open={buildingSite} onClose={() => setBuildingSite(false)} pages={pages} nav={nav}
          onDone={() => { refreshPages(); contentApi.navigation().then(setNav).catch(() => undefined); }} />
      )}
      {toasts}
    </>
  );
}

function ConfirmModal({ confirm, busy, onClose, onConfirm }: { confirm: Confirm | null; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal open={!!confirm} onClose={onClose} title={confirm?.title ?? ''} footer={<>
      <button className={btn.secondary} onClick={onClose}>Cancel</button>
      <button className={btn.danger} disabled={busy} onClick={onConfirm}>{busy ? 'Working…' : confirm?.action}</button>
    </>}>
      <p className="text-sm text-[#475467]">{confirm?.message}</p>
    </Modal>
  );
}

// =============================================================================
// Pages
// =============================================================================

function PagesTab({ pages, editable, onEdit, onToggleNav, onCreated, onDelete, fail, onBuildSite }: {
  pages: PageSummary[]; editable: boolean; onEdit: (id: number) => void; onToggleNav: (p: PageSummary, show: boolean) => void; onBuildSite: () => void;
  onCreated: (p: PageDetail) => void; onDelete: (p: PageSummary) => void; fail: (e: unknown) => void;
}) {
  const [creating, setCreating] = useState<{ title: string; slug: string; slugTouched: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  const create = async () => {
    if (!creating) return;
    setSaving(true);
    try { onCreated(await contentApi.createPage(creating.title.trim(), creating.slug)); setCreating(null); } catch (e) { fail(e); } finally { setSaving(false); }
  };

  return (
    <>
      <Card padded={false} title="Pages" description="Each page is built from sections. Open one to pick a template or change its sections. Switch “In navbar” on to link a page from the top menu."
        actions={editable && <div className="flex flex-wrap gap-2">
          <button className={btn.secondary} onClick={onBuildSite}><Sparkles size={16} /> Build website with AI</button>
          <button className={btn.primary} onClick={() => setCreating({ title: '', slug: '', slugTouched: false })}><Plus size={16} /> New page</button>
        </div>}>
        <Table head={<><th className={th}>Page</th><th className={th}>Status</th><th className={th}>In navbar</th><th className={th}>Last updated</th><th className={th} /></>}
          empty={!pages.length && <EmptyRows title="No pages yet" message="Create a page for anything shoppers should know." />}>
          {pages.map((p) => (
            <tr key={p.id} className="hover:bg-[#F9FAFB]">
              <td className={td}>
                <button className="flex items-center gap-3 text-left" onClick={() => onEdit(p.id)}>
                  {p.home && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700" aria-hidden><Home size={16} /></span>}
                  <span>
                    <span className="block font-medium text-[#101828] hover:text-brand-700">{p.title}</span>
                    <span className="block text-xs">{p.path}{p.home ? <span className="ml-2 text-brand-700">Home page</span> : p.system && <span className="ml-2 text-[#98A2B3]">Built-in</span>}</span>
                  </span>
                </button>
              </td>
              <td className={td}><Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge></td>
              <td className={td}>
                <div className="flex items-center gap-2">
                  <Toggle label={`Show ${p.title} in the navbar`} checked={p.inNavbar} disabled={!editable} onChange={(v) => onToggleNav(p, v)} />
                  {p.inNavbar && p.status === 'draft' && <span className="text-xs text-[#B54708]" title="Links to unpublished pages are hidden from shoppers">Hidden until published</span>}
                </div>
              </td>
              <td className={td + ' whitespace-nowrap'}>{fmtDate(p.updatedAt)} · {p.updatedBy}</td>
              <td className={td + ' text-right whitespace-nowrap'}>
                {p.status !== 'draft' && (
                  <a href={`${storefrontUrl()}${p.path}`} target="_blank" rel="noreferrer" className={btn.icon} aria-label={`View ${p.title} on the store`} title="View on store"><ExternalLink size={16} /></a>
                )}
                <button className={btn.icon} onClick={() => onEdit(p.id)} aria-label={`Edit ${p.title}`} title={editable ? 'Edit' : 'View'}><Pencil size={16} /></button>
                {editable && !p.system && (
                  <button className={btn.icon + ' hover:text-[#B42318]'} onClick={() => onDelete(p)} aria-label={`Delete ${p.title}`} title="Delete"><Trash2 size={16} /></button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Card>

      <Modal open={!!creating} onClose={() => setCreating(null)} title="New page" description="Next you’ll pick a template and edit its sections. It stays a draft until you publish it."
        footer={<>
          <button className={btn.secondary} onClick={() => setCreating(null)}>Cancel</button>
          <button className={btn.primary} disabled={saving || !creating?.title.trim() || !creating?.slug} onClick={create}>{saving ? 'Creating…' : 'Create page'}</button>
        </>}>
        {creating && (
          <div className="flex flex-col gap-4">
            <Field label="Title" required>
              <input autoFocus className={input} value={creating.title} maxLength={120} placeholder="Gift cards"
                onChange={(e) => setCreating({ ...creating, title: e.target.value, slug: creating.slugTouched ? creating.slug : toSlug(e.target.value) })} />
            </Field>
            <Field label="Address" hint="Lower-case letters, numbers and dashes.">
              <div className="flex items-center rounded-lg border border-[#D0D5DD] shadow-sm focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
                <span className="pl-3 text-sm text-[#667085] whitespace-nowrap">{storefrontUrl().replace(/^https?:\/\//, '')}/</span>
                <input className="flex-1 min-w-0 h-10 pr-3 bg-transparent text-sm text-[#101828] outline-none" value={creating.slug} maxLength={60}
                  onChange={(e) => setCreating({ ...creating, slug: toSlug(e.target.value.replace(/\s/g, '-')) || e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''), slugTouched: true })} />
              </div>
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}

// =============================================================================
// FAQs
// =============================================================================

function FaqTab({ faqs, setFaqs, editable, notify, fail, askConfirm }: {
  faqs: Faq[]; setFaqs: (f: Faq[]) => void; editable: boolean; notify: (m: string) => void; fail: (e: unknown) => void; askConfirm: (c: Confirm) => void;
}) {
  const [draft, setDraft] = useState<(FaqInput & { id: number }) | null>(null);
  const [saving, setSaving] = useState(false);
  const groups = [...new Set(faqs.map((f) => f.group))];

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const { id, ...body } = draft;
      if (id) {
        const f = await contentApi.updateFaq(id, body);
        setFaqs(faqs.map((x) => (x.id === id ? f : x)));
      } else {
        setFaqs([...faqs, await contentApi.createFaq(body)]);
      }
      setDraft(null);
      notify('Question saved');
    } catch (e) { fail(e); } finally { setSaving(false); }
  };

  const setVisible = async (f: Faq, visible: boolean) => {
    setFaqs(faqs.map((x) => (x.id === f.id ? { ...x, visible } : x)));
    try { await contentApi.updateFaq(f.id, { group: f.group, question: f.question, answer: f.answer, visible }); }
    catch (e) { setFaqs(faqs); fail(e); }
  };

  /** Swaps a question with its neighbour in the same section. */
  const move = async (f: Faq, dir: -1 | 1) => {
    const inGroup = faqs.filter((x) => x.group === f.group);
    const j = inGroup.findIndex((x) => x.id === f.id) + dir;
    if (j < 0 || j >= inGroup.length) return;
    const other = inGroup[j];
    const order = faqs.map((x) => (x.id === f.id ? other : x.id === other.id ? f : x));
    setFaqs(order);
    try { setFaqs(await contentApi.reorderFaqs(order.map((x) => x.id))); } catch (e) { setFaqs(faqs); fail(e); }
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#475467]">Shown on the storefront’s <a className="font-semibold text-brand-700" href={`${storefrontUrl()}/help`} target="_blank" rel="noreferrer">Help &amp; FAQ</a> page, in this order. Hidden questions stay here.</p>
        {editable && <button className={btn.primary} onClick={() => setDraft({ id: 0, group: groups[0] ?? 'General', question: '', answer: '', visible: true })}><Plus size={16} /> Add question</button>}
      </div>
      {!faqs.length && <Card><EmptyRows title="No questions yet" message="Add the questions shoppers ask most often." /></Card>}
      <div className="flex flex-col gap-6">
        {groups.map((g) => {
          const items = faqs.filter((f) => f.group === g);
          return (
            <Card key={g} title={g} padded={false}>
              <ul className="divide-y divide-[#EAECF0]">
                {items.map((f, i) => (
                  <li key={f.id} className="flex items-start gap-4 px-5 py-4">
                    <div className={`flex-1 min-w-0 ${f.visible ? '' : 'opacity-60'}`}>
                      <p className="text-sm font-semibold text-[#101828]">{f.question}{!f.visible && <span className="ml-2"><Badge dot={false}>Hidden</Badge></span>}</p>
                      <p className="mt-1 text-sm text-[#475467] whitespace-pre-line">{f.answer}</p>
                    </div>
                    {editable && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Toggle label={`Show “${f.question}” on the store`} title="Visible on the store" checked={f.visible} onChange={(v) => setVisible(f, v)} />
                        <button className={btn.icon} disabled={i === 0} onClick={() => move(f, -1)} aria-label="Move up" title="Move up"><ArrowUp size={16} /></button>
                        <button className={btn.icon} disabled={i === items.length - 1} onClick={() => move(f, 1)} aria-label="Move down" title="Move down"><ArrowDown size={16} /></button>
                        <button className={btn.icon} onClick={() => setDraft({ id: f.id, group: f.group, question: f.question, answer: f.answer, visible: f.visible })} aria-label="Edit question" title="Edit"><Pencil size={16} /></button>
                        <button className={btn.icon + ' hover:text-[#B42318]'} aria-label="Delete question" title="Delete" onClick={() => askConfirm({
                          title: 'Delete this question?', message: `“${f.question}” will be removed from the help page.`, action: 'Delete',
                          run: async () => { await contentApi.deleteFaq(f.id); setFaqs(faqs.filter((x) => x.id !== f.id)); notify('Question deleted'); },
                        })}><Trash2 size={16} /></button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit question' : 'Add question'} footer={<>
        <button className={btn.secondary} onClick={() => setDraft(null)}>Cancel</button>
        <button className={btn.primary} disabled={saving || !draft?.group.trim() || !draft?.question.trim() || !draft?.answer.trim()} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
      </>}>
        {draft && (
          <div className="flex flex-col gap-4">
            <Field label="Section" hint="Pick one or type a new section name.">
              <input className={input} list="faq-groups" value={draft.group} maxLength={80} onChange={(e) => setDraft({ ...draft, group: e.target.value })} />
              <datalist id="faq-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
            </Field>
            <Field label="Question"><input className={input} value={draft.question} maxLength={200} onChange={(e) => setDraft({ ...draft, question: e.target.value })} /></Field>
            <Field label="Answer"><textarea rows={5} className={textarea} value={draft.answer} maxLength={2000} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} /></Field>
            <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle label="Visible on the store" checked={draft.visible} onChange={(v) => setDraft({ ...draft, visible: v })} /> Visible on the store</label>
          </div>
        )}
      </Modal>
    </>
  );
}

// =============================================================================
// Navbar
// =============================================================================

function Segmented<T extends string>({ value, onChange, options, label, disabled }: {
  value: T; onChange: (v: T) => void; options: [T, string][]; label: string; disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-lg border border-[#D0D5DD] bg-white p-0.5 shadow-sm">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} disabled={disabled} onClick={() => onChange(v)}
          className={`px-3 h-8 rounded-md text-sm font-semibold transition-colors disabled:cursor-not-allowed ${value === v ? 'bg-brand-50 text-brand-700' : 'text-[#475467] hover:text-[#101828]'}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

function SettingRow({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 max-w-md">
        <p className="text-sm font-medium text-[#344054]">{title}</p>
        {hint && <p className="text-xs text-[#667085]">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function NavbarTab({ nav, setNav, pages, editable, notify, fail, onSaved }: {
  nav: NavigationAdmin; setNav: (n: NavigationAdmin) => void; pages: PageSummary[]; editable: boolean;
  notify: (m: string) => void; fail: (e: unknown) => void; onSaved: (n: NavigationAdmin) => void;
}) {
  const [cfg, setCfg] = useState<NavigationConfig>(nav.config);
  const [saving, setSaving] = useState(false);
  useEffect(() => setCfg(nav.config), [nav]);
  const dirty = !sameJson(cfg, nav.config);
  const bySlug = useMemo(() => new Map(pages.map((p) => [p.slug, p])), [pages]);

  const set = (patch: Partial<NavigationConfig>) => setCfg({ ...cfg, ...patch });
  const setLink = (id: string, patch: Partial<NavLink>) => set({ links: cfg.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const moveLink = (i: number, dir: -1 | 1) => {
    const links = [...cfg.links];
    [links[i], links[i + dir]] = [links[i + dir], links[i]];
    set({ links });
  };
  const unused = pages.filter((p) => !cfg.links.some((l) => l.kind === 'page' && l.slug === p.slug));
  const full = cfg.links.length >= MAX_NAV_LINKS;

  const save = async () => {
    setSaving(true);
    try {
      const n = await contentApi.saveNavigation(cfg);
      setNav(n); onSaved(n);
      notify('Navbar saved — it’s live on the store');
    } catch (e) { fail(e); } finally { setSaving(false); }
  };

  return (
    <div className="flex flex-col gap-6">
      <Card title="Preview" description="Desktop view. On phones the links scroll sideways in their own row."
        actions={editable && <div className="flex gap-3">
          <button className={btn.secondary} disabled={!dirty || saving} onClick={() => setCfg(nav.config)}>Reset</button>
          <button className={btn.primary} disabled={!dirty || saving} onClick={save}>{saving ? 'Saving…' : 'Save navbar'}</button>
        </div>}>
        <NavPreview cfg={cfg} bySlug={bySlug} />
        <p className="mt-3 text-xs text-[#667085]">Last saved {fmtDate(nav.updatedAt)} by {nav.updatedBy}. Changes go live as soon as you save.</p>
      </Card>

      <div className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start">
        <Card title="Links" description={`Up to ${MAX_NAV_LINKS}. Links to unpublished pages are hidden from shoppers.`}
          actions={editable && <div className="flex flex-wrap gap-2">
            <select className={input + ' w-auto h-9'} value="" disabled={full || !unused.length} aria-label="Add a page"
              onChange={(e) => {
                const p = bySlug.get(e.target.value);
                if (p) set({ links: [...cfg.links, { id: newLinkId(), label: p.title.slice(0, 30), kind: 'page', slug: p.slug, url: '', newTab: false, visible: true }] });
              }}>
              <option value="">+ Add a page…</option>
              {unused.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
            </select>
            <button className={btn.secondary + ' h-9'} disabled={full} onClick={() => set({ links: [...cfg.links, { id: newLinkId(), label: '', kind: 'custom', slug: '', url: '/', newTab: false, visible: true }] })}><Plus size={16} /> Custom link</button>
          </div>}>
          {!cfg.links.length ? (
            <EmptyRows title="No links" message="Add pages or custom links (like a category) to show them in the navbar." />
          ) : (
            <ul className="flex flex-col gap-3">
              {cfg.links.map((l, i) => {
                const page = l.kind === 'page' ? bySlug.get(l.slug) : undefined;
                return (
                  <li key={l.id} className={`rounded-lg border p-3 ${l.visible ? 'border-[#EAECF0]' : 'border-dashed border-[#D0D5DD] bg-[#F9FAFB]'}`}>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex-[1_1_140px]">
                        <Field label="Label"><input className={input} value={l.label} maxLength={30} disabled={!editable} onChange={(e) => setLink(l.id, { label: e.target.value })} /></Field>
                      </div>
                      <div className="flex-[2_1_200px]">
                        {l.kind === 'page' ? (
                          <Field label="Page">
                            <select className={input} value={l.slug} disabled={!editable} onChange={(e) => setLink(l.id, { slug: e.target.value })}>
                              {!page && <option value={l.slug}>Missing page /{l.slug}</option>}
                              {pages.map((p) => <option key={p.slug} value={p.slug}>{p.title} ({p.path})</option>)}
                            </select>
                          </Field>
                        ) : (
                          <Field label="Link to"><input className={input} value={l.url} maxLength={300} disabled={!editable} placeholder="/category/mobile or https://…" onChange={(e) => setLink(l.id, { url: e.target.value.trim() })} /></Field>
                        )}
                      </div>
                      {editable && (
                        <div className="flex items-center">
                          <button className={btn.icon} onClick={() => setLink(l.id, { visible: !l.visible })} aria-label={l.visible ? `Hide ${l.label || 'link'}` : `Show ${l.label || 'link'}`} title={l.visible ? 'Hide (keeps the link here)' : 'Show'} aria-pressed={!l.visible}>
                            {l.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                          </button>
                          <button className={btn.icon} disabled={i === 0} onClick={() => moveLink(i, -1)} aria-label="Move up" title="Move up"><ArrowUp size={16} /></button>
                          <button className={btn.icon} disabled={i === cfg.links.length - 1} onClick={() => moveLink(i, 1)} aria-label="Move down" title="Move down"><ArrowDown size={16} /></button>
                          <button className={btn.icon + ' hover:text-[#B42318]'} onClick={() => set({ links: cfg.links.filter((x) => x.id !== l.id) })} aria-label="Remove link" title="Remove"><Trash2 size={16} /></button>
                        </div>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#667085]">
                      <label className="inline-flex items-center gap-2"><input type="checkbox" className="accent-brand-700" checked={l.newTab} disabled={!editable} onChange={(e) => setLink(l.id, { newTab: e.target.checked })} /> Open in a new tab</label>
                      {!l.visible && <span className="font-medium text-[#475467]">Hidden from shoppers</span>}
                      {page && page.status === 'draft' && <span className="text-[#B54708]">Hidden: this page isn’t published</span>}
                      {l.kind === 'custom' && l.url && !/^(\/(?![/\\])\S*|https?:\/\/\S+|mailto:\S+|tel:[+\d\s-]+)$/.test(l.url) && <span className="text-[#B42318]">Use a path starting with / or an https:// link</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Items" description="Switch off anything you don’t want in the navbar.">
            <div className="divide-y divide-[#EAECF0] -my-3">
              {NAV_ITEMS.map(([key, title, hint]) => (
                <SettingRow key={key} title={title} hint={hint}>
                  <Toggle label={`Show ${title.toLowerCase()}`} checked={cfg[key]} disabled={!editable} onChange={(v) => set({ [key]: v } as Partial<NavigationConfig>)} />
                </SettingRow>
              ))}
            </div>
          </Card>

          <Card title="Look">
            <div className="divide-y divide-[#EAECF0] -my-3">
              <SettingRow title="Position" hint="Next to the logo on desktop; phones always get their own row.">
                <Segmented label="Position" value={cfg.placement} disabled={!editable} onChange={(v) => set({ placement: v })} options={[['below', 'Own row'], ['inline', 'Next to logo']]} />
              </SettingRow>
              <SettingRow title="Alignment">
                <Segmented label="Alignment" value={cfg.align} disabled={!editable} onChange={(v) => set({ align: v })} options={[['left', 'Left'], ['center', 'Centre'], ['right', 'Right']]} />
              </SettingRow>
              <SettingRow title="Links row colour" hint={cfg.placement === 'inline' ? 'Used on phones, where the links have their own row.' : undefined}>
                <Segmented label="Links row colour" value={cfg.theme} disabled={!editable} onChange={(v) => set({ theme: v })} options={[['light', 'White'], ['brand', 'Brand'], ['dark', 'Dark']]} />
              </SettingRow>
              <SettingRow title="Stay at the top when scrolling">
                <Toggle label="Sticky navbar" checked={cfg.sticky} disabled={!editable} onChange={(v) => set({ sticky: v })} />
              </SettingRow>
            </div>
          </Card>

          <Card title="Announcement bar" description="A thin strip above the navbar on every page."
            actions={<Toggle label="Show announcement bar" checked={cfg.announcement.enabled} disabled={!editable} onChange={(v) => set({ announcement: { ...cfg.announcement, enabled: v } })} />}>
            <div className="flex flex-col gap-4">
              <Field label="Text"><input className={input} value={cfg.announcement.text} maxLength={140} disabled={!editable} onChange={(e) => set({ announcement: { ...cfg.announcement, text: e.target.value } })} /></Field>
              <Field label="Link (optional)" hint="Makes the whole bar clickable."><input className={input} value={cfg.announcement.link} maxLength={300} placeholder="/category/mobile" disabled={!editable} onChange={(e) => set({ announcement: { ...cfg.announcement, link: e.target.value.trim() } })} /></Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-[#344054]">Colour</span>
                <Segmented label="Announcement colour" value={cfg.announcement.theme} disabled={!editable} onChange={(v) => set({ announcement: { ...cfg.announcement, theme: v } })} options={[['brand', 'Brand'], ['dark', 'Dark'], ['accent', 'Orange']]} />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

type NavItemKey = 'showCatalog' | 'showLogo' | 'showStoreName' | 'showLinks' | 'showWishlist' | 'showCart' | 'showNotifications' | 'showAccount';
const NAV_ITEMS: [NavItemKey, string, string?][] = [
  ['showCatalog', 'Catalog menu'],
  ['showLogo', 'Logo'],
  ['showStoreName', 'Store name', 'Next to the logo; hidden on phones either way.'],
  ['showLinks', 'Links', 'Hides every link at once without deleting them. Use the eye on a link to hide just that one.'],
  ['showWishlist', 'Wishlist'],
  ['showCart', 'Cart'],
  ['showNotifications', 'Notifications'],
  ['showAccount', 'Account menu', 'Shoppers can still sign in at /login.'],
];

const PREVIEW_ROW: Record<NavigationConfig['theme'], { bar: string; link: string }> = {
  light: { bar: 'bg-white border-t border-[#EAECF0]', link: 'text-[#344054]' },
  brand: { bar: 'bg-brand-700', link: 'text-brand-100' },
  dark: { bar: 'bg-[#101828]', link: 'text-[#D0D5DD]' },
};
const PREVIEW_ANNOUNCE = { brand: 'bg-brand-700 text-white', dark: 'bg-[#101828] text-white', accent: 'bg-accent-500 text-white' };
const JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' };

/** A static picture of the storefront navbar with the unsaved settings. */
function NavPreview({ cfg, bySlug }: { cfg: NavigationConfig; bySlug: Map<string, PageSummary> }) {
  const store = useStore();
  const links = cfg.showLinks ? cfg.links.filter((l) => l.visible && l.label.trim() && (l.kind === 'custom' || bySlug.get(l.slug)?.status !== 'draft')) : [];
  const inline = cfg.placement === 'inline' && links.length > 0;
  const linkList = (cls: string) => links.map((l) => (
    <span key={l.id} className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${cls}`}>{l.label}</span>
  ));
  return (
    <div className="overflow-hidden rounded-lg border border-[#EAECF0] bg-white" aria-label="Navbar preview">
      {cfg.announcement.enabled && cfg.announcement.text.trim() && (
        <div className={`px-4 py-2 text-center text-sm font-medium ${PREVIEW_ANNOUNCE[cfg.announcement.theme]}`}>{cfg.announcement.text}{cfg.announcement.link && ' →'}</div>
      )}
      <div className="flex h-16 items-center gap-4 px-5">
        {cfg.showCatalog && <span className="inline-flex items-center gap-1 text-sm text-black"><Menu size={20} /> Catalog</span>}
        {(cfg.showLogo || cfg.showStoreName) && (
          <span className="flex items-center gap-2 shrink-0">
            {cfg.showLogo && <StoreLogo className="h-8 w-8" />}
            {cfg.showStoreName && <span className="text-xl font-bold tracking-tight text-brand-700">{store.storeName}</span>}
          </span>
        )}
        <div className={`flex flex-1 min-w-0 items-center gap-1 overflow-hidden ${JUSTIFY[cfg.align]}`}>
          {inline && linkList(PREVIEW_ROW.light.link)}
        </div>
        <span className="flex items-center gap-3 text-[#667085]" aria-hidden>
          {cfg.showWishlist && <Heart size={20} />}
          {cfg.showCart && <ShoppingCart size={20} />}
          {cfg.showNotifications && <Bell size={20} />}
          {cfg.showAccount && <User size={20} />}
        </span>
      </div>
      {!inline && links.length > 0 && (
        <div className={`flex items-center gap-1 overflow-hidden px-5 py-2 ${PREVIEW_ROW[cfg.theme].bar} ${JUSTIFY[cfg.align]}`}>
          {linkList(PREVIEW_ROW[cfg.theme].link)}
        </div>
      )}
      {cfg.showLinks && cfg.links.length > 0 && !links.length && <p className="border-t border-[#EAECF0] px-5 py-2 text-xs text-[#667085]">No visible links yet.</p>}
    </div>
  );
}
