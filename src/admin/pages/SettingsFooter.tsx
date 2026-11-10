import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { FooterView } from '../../components/Footer';
import { apiErrorMessage } from '../../config/apiClient';
import { FOOTER_LAYOUTS, SOCIAL_PLATFORMS, type FooterColumn, type FooterConfig, type FooterLayout, type SocialPlatform } from '../../config/store';
import { type FooterAiStatus, type StoreSettings, footerAiApi } from '../settings';
import { Field, Toggle, btn, input, textarea } from '../ui';
import { Row } from './SettingsPayments';

export const SOCIAL_LABELS: Record<SocialPlatform, { label: string; placeholder: string }> = {
  facebook: { label: 'Facebook', placeholder: 'https://facebook.com/yourstore' },
  instagram: { label: 'Instagram', placeholder: 'https://instagram.com/yourstore' },
  x: { label: 'X (Twitter)', placeholder: 'https://x.com/yourstore' },
  tiktok: { label: 'TikTok', placeholder: 'https://tiktok.com/@yourstore' },
  youtube: { label: 'YouTube', placeholder: 'https://youtube.com/@yourstore' },
  linkedin: { label: 'LinkedIn', placeholder: 'https://linkedin.com/company/yourstore' },
  whatsapp: { label: 'WhatsApp', placeholder: 'https://wa.me/254700000000' },
  snapchat: { label: 'Snapchat', placeholder: 'https://snapchat.com/add/yourstore' },
};

/** A page path like /about, a full web link, or mailto:/tel:. Matches the server's rule. */
export const FOOTER_URL = /^(\/[\w\-./?=&#%]*|https?:\/\/\S+|mailto:\S+|tel:[\d+\s()-]+)$/;

/** First problem with the footer links, or undefined. */
export function footerError(f: FooterConfig): string | undefined {
  for (const c of f.columns)
    for (const l of c.links) {
      if (!l.label.trim()) return 'Every footer link needs a label.';
      if (!FOOTER_URL.test(l.url.trim())) return `“${l.label}” needs a page path like /about, or a full https:// link.`;
    }
  return undefined;
}

const LAYOUTS: Record<FooterLayout, { name: string; hint: string }> = {
  simple: { name: 'Simple', hint: 'Logo and contact, one row of links' },
  columns: { name: 'Columns', hint: 'Logo and tagline beside grouped links' },
  centered: { name: 'Centered', hint: 'Everything stacked in the middle' },
  minimal: { name: 'Minimal', hint: 'One slim row' },
};

/** Tiny schematic of each layout for the picker. */
function LayoutSketch({ layout }: { layout: FooterLayout }) {
  const bar = (w: string, dark = false) => <span className={`block h-1.5 rounded-full ${dark ? 'bg-brand-600' : 'bg-[#D0D5DD]'}`} style={{ width: w }} />;
  if (layout === 'columns')
    return (
      <div className="grid grid-cols-4 gap-2 w-full">
        <div className="flex flex-col gap-1">{bar('80%', true)}{bar('100%')}{bar('70%')}</div>
        {[0, 1, 2].map((i) => <div key={i} className="flex flex-col gap-1">{bar('60%', true)}{bar('90%')}{bar('75%')}{bar('85%')}</div>)}
      </div>
    );
  if (layout === 'centered')
    return <div className="flex flex-col items-center gap-1.5 w-full">{bar('35%', true)}{bar('60%')}{bar('80%')}{bar('25%')}</div>;
  if (layout === 'minimal')
    return <div className="flex items-center justify-between gap-2 w-full">{bar('25%', true)}{bar('40%')}{bar('15%')}</div>;
  return (
    <div className="flex flex-col gap-2 w-full">
      <div className="flex items-center gap-2">{bar('30%', true)}{bar('25%')}</div>
      <div className="flex justify-between gap-1">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="block h-1.5 w-[14%] rounded-full bg-[#D0D5DD]" />)}</div>
    </div>
  );
}

interface Props {
  form: StoreSettings;
  set: <K extends keyof StoreSettings>(k: K, v: StoreSettings[K]) => void;
  setSocial: (p: SocialPlatform, v: string) => void;
  socialErrors?: Partial<Record<SocialPlatform, string>>;
  footerErr?: string;
  onToast: (t: { message: string; tone?: 'success' | 'error' }) => void;
}

export function FooterSettings({ form, set, setSocial, socialErrors, footerErr, onToast }: Props) {
  const f = form.footer;
  const setFooter = (patch: Partial<FooterConfig>) => set('footer', { ...f, ...patch });
  const setColumns = (columns: FooterColumn[]) => setFooter({ columns });
  const editColumn = (i: number, patch: Partial<FooterColumn>) => setColumns(f.columns.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const moveColumn = (i: number, d: -1 | 1) => {
    const next = [...f.columns];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setColumns(next);
  };

  // ---------- AI ----------
  const [ai, setAi] = useState<FooterAiStatus | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [undo, setUndo] = useState<Pick<StoreSettings, 'footer' | 'footerText'> | null>(null);
  useEffect(() => {
    footerAiApi.status().then(setAi).catch(() => setAi({ available: false, reason: 'Couldn’t check the AI setup.' }));
  }, []);

  const draft = async () => {
    setDrafting(true);
    try {
      const r = await footerAiApi.draft(f.layout, notes.trim());
      setUndo({ footer: f, footerText: form.footerText });
      set('footer', { ...f, tagline: r.tagline || f.tagline, columns: r.columns.length ? r.columns : f.columns });
      if (r.footerText) set('footerText', r.footerText);
      setAiOpen(false);
      onToast({ message: `Footer drafted with ${r.provider}. Review it, then save.` });
    } catch (e) {
      onToast({ message: apiErrorMessage(e, 'Couldn’t draft the footer.'), tone: 'error' });
    } finally {
      setDrafting(false);
    }
  };
  const undoDraft = () => {
    if (!undo) return;
    set('footer', undo.footer);
    set('footerText', undo.footerText);
    setUndo(null);
  };

  const columnsShown = f.layout === 'columns';

  return (
    <>
      <Row title="Footer layout" description="Choose how the footer at the bottom of every storefront page looks. The preview below updates as you edit.">
        <div role="radiogroup" aria-label="Footer layout" className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
          {FOOTER_LAYOUTS.map((l) => {
            const on = f.layout === l;
            return (
              <button
                key={l} type="button" role="radio" aria-checked={on} onClick={() => setFooter({ layout: l })}
                className={`flex flex-col gap-3 rounded-xl border p-3 text-left transition-colors ${on ? 'border-brand-600 ring-2 ring-brand-100 bg-brand-50' : 'border-[#EAECF0] hover:border-[#D0D5DD] bg-white'}`}
              >
                <div className="h-14 rounded-lg bg-[#F9FAFB] border border-[#EAECF0] px-3 flex items-center"><LayoutSketch layout={l} /></div>
                <span>
                  <span className="block text-sm font-semibold text-[#344054]">{LAYOUTS[l].name}</span>
                  <span className="block text-xs text-[#475467]">{LAYOUTS[l].hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Row>

      <Row title="Footer content" description="Tagline, contact details, the line under the copyright, and the links. The copyright line (© year and store name) is added for you.">
        <div className="rounded-xl border border-[#E9D7FE] bg-[#F9F5FF] p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#53389E]"><Sparkles size={16} /> Write with AI</p>
            {!aiOpen && (
              <button
                type="button" className={btn.secondary} onClick={() => setAiOpen(true)}
                disabled={!ai?.available} title={ai && !ai.available ? ai.reason : undefined}
              >
                {ai === null ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Draft footer
              </button>
            )}
          </div>
          {ai && !ai.available && <p className="text-xs text-[#6941C6]">{ai.reason} Set it up in the AI tab.</p>}
          {ai?.available && !aiOpen && <p className="text-xs text-[#6941C6]">Drafts a tagline, footer line and link groups from your published pages and categories. Nothing is saved until you click Save.</p>}
          {aiOpen && (
            <>
              <Field label="About your store (optional)" hint="What you sell, who for, anything to mention, e.g. free delivery in Nairobi over KSh 5,000">
                <textarea rows={3} className={textarea} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btn.primary} onClick={() => void draft()} disabled={drafting}>
                  {drafting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {drafting ? 'Drafting…' : 'Generate'}
                </button>
                <button type="button" className={btn.ghost} onClick={() => setAiOpen(false)} disabled={drafting}>Cancel</button>
              </div>
            </>
          )}
          {undo && !aiOpen && (
            <button type="button" className={btn.ghost + ' self-start'} onClick={undoDraft}><X size={16} /> Undo AI draft</button>
          )}
        </div>

        <Field label="Tagline" hint="One sentence under your logo. Not shown in the Minimal layout.">
          <textarea rows={2} className={textarea} value={f.tagline} maxLength={300} onChange={(e) => setFooter({ tagline: e.target.value })} />
        </Field>
        <label className="flex items-center gap-3 text-sm text-[#344054]">
          <Toggle checked={f.showContact} onChange={(v) => setFooter({ showContact: v })} label="Show contact details" />
          Show support email, phone and address
        </label>
        <Field label="Line under the copyright" hint="Optional, e.g. a company registration number">
          <textarea rows={2} className={textarea} value={form.footerText} maxLength={300} onChange={(e) => set('footerText', e.target.value)} />
        </Field>

        <div className="flex flex-col gap-3">
          <div>
            <p className="text-sm font-medium text-[#344054]">Links</p>
            <p className="text-xs text-[#475467]">
              Use a page path like <code>/about</code> or a full <code>https://</code> link.
              {!columnsShown && ' This layout shows every link in one row; group titles only appear in the Columns layout.'}
            </p>
          </div>
          {f.columns.map((c, i) => (
            <div key={i} className="rounded-xl border border-[#EAECF0] p-3 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <input className={input} value={c.title} maxLength={60} placeholder="Group title, e.g. Help" aria-label="Group title" onChange={(e) => editColumn(i, { title: e.target.value })} />
                <button type="button" className={btn.icon} aria-label="Move group up" disabled={i === 0} onClick={() => moveColumn(i, -1)}><ArrowUp size={16} /></button>
                <button type="button" className={btn.icon} aria-label="Move group down" disabled={i === f.columns.length - 1} onClick={() => moveColumn(i, 1)}><ArrowDown size={16} /></button>
                <button type="button" className={btn.icon} aria-label="Remove group" onClick={() => setColumns(f.columns.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
              </div>
              {c.links.map((l, j) => (
                <div key={j} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] gap-2">
                  <input className={input} value={l.label} maxLength={60} placeholder="Label" aria-label="Link label"
                    onChange={(e) => editColumn(i, { links: c.links.map((x, k) => (k === j ? { ...x, label: e.target.value } : x)) })} />
                  <input className={input} value={l.url} maxLength={300} placeholder="/about" aria-label="Link address"
                    onChange={(e) => editColumn(i, { links: c.links.map((x, k) => (k === j ? { ...x, url: e.target.value } : x)) })} />
                  <button type="button" className={btn.icon} aria-label="Remove link" onClick={() => editColumn(i, { links: c.links.filter((_, k) => k !== j) })}><X size={16} /></button>
                </div>
              ))}
              {c.links.length < 10 && (
                <button type="button" className={btn.ghost + ' self-start'} onClick={() => editColumn(i, { links: [...c.links, { label: '', url: '/' }] })}><Plus size={16} /> Add link</button>
              )}
            </div>
          ))}
          {f.columns.length < 5 && (
            <button type="button" className={btn.secondary + ' self-start'} onClick={() => setColumns([...f.columns, { title: '', links: [{ label: '', url: '/' }] }])}><Plus size={16} /> Add link group</button>
          )}
          {footerErr && <p className="text-sm text-[#D92D20]">{footerErr}</p>}
        </div>
      </Row>

      <Row title="Social links" description="An icon appears in the footer for each link you fill in. Leave a field empty to hide that icon.">
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
          {SOCIAL_PLATFORMS.map((p) => (
            <Field key={p} label={SOCIAL_LABELS[p].label} error={socialErrors?.[p]}>
              <input className={input} type="url" value={form.socialLinks[p] ?? ''} maxLength={300} placeholder={SOCIAL_LABELS[p].placeholder} onChange={(e) => setSocial(p, e.target.value)} />
            </Field>
          ))}
        </div>
      </Row>

      <div className="py-6 border-b border-[#EAECF0]">
        <h3 className="text-sm font-semibold text-[#344054]">Footer preview</h3>
        <p className="mt-1 mb-4 text-sm text-[#475467]">How the footer will look on the storefront once you save. Links don't open here.</p>
        <div className="rounded-xl border border-[#EAECF0] bg-white px-6 pb-6 overflow-hidden">
          <FooterView info={form} preview />
        </div>
      </div>
    </>
  );
}
