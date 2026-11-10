import { ReactNode, useEffect, useState } from 'react';
import { AlertTriangle, Check, Monitor, Moon, Sun } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import {
  DEFAULT_THEME, FONTS, SITE_WIDTHS, THEME_PRESETS, applyTheme, isDark, loadFont, themeClasses, themeVars, whiteContrast,
  type BarWidth, type SectionSpacing, type SiteWidth, type StoreTheme, type ThemeFont, type ThemeMode, type ThemeRadius,
} from '../../config/theme';
import { PageBlocks } from '../../components/blocks/PageBlocks';
import type { Block } from '../../components/blocks/types';
import { storefrontUrl } from '../AdminLayout';
import { StoreLogo } from '../../components/common/StoreLogo';
import { useStore } from '../../config/store';
import { contentApi, themeApi, type PageSummary, type ThemeAdmin } from '../content';
import { Card, EmptyRows, btn, input } from '../ui';

/**
 * Admin → Content → Theme: the storefront's colours, light/dark mode, font and corners.
 * Saving applies it to the whole store straight away.
 */

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const HEX = /^#[0-9a-fA-F]{6}$/;
const same = (a: StoreTheme, b: StoreTheme) => JSON.stringify(a) === JSON.stringify(b);

/** Wraps storefront content in a theme (used by the Theme tab and the page builder preview). */
export function ThemedBox({ theme, children, className = '', pageWidth }: { theme: StoreTheme; children: ReactNode; className?: string; pageWidth?: number }) {
  useEffect(() => loadFont(theme.font), [theme.font]);
  // In a preview the "window" is the preview canvas, so full-width sections stop at its edges.
  const vars = { ...themeVars(theme), ...(pageWidth ? { '--page-w': `${pageWidth}px` } : {}) };
  return (
    <div className={`theme-preview ${themeClasses(theme, isDark(theme))} ${isDark(theme) ? '' : 'bg-white'} ${className}`} style={vars as React.CSSProperties}>
      {pageWidth ? <div className="site-wrap">{children}</div> : children}
    </div>
  );
}

let themeCache: Promise<StoreTheme> | null = null;
/** The saved theme, for previews in the admin. */
export function useSavedTheme(version = 0) {
  const [t, setT] = useState<StoreTheme>(DEFAULT_THEME);
  useEffect(() => {
    let live = true;
    if (version) themeCache = null;
    themeCache ??= themeApi.get().then((r) => r.config).catch(() => { themeCache = null; return DEFAULT_THEME; });
    themeCache.then((x) => live && setT({ ...DEFAULT_THEME, ...x }));
    return () => { live = false; };
  }, [version]);
  return t;
}
export const forgetSavedTheme = () => { themeCache = null; };

function Choice({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} aria-label={label} onClick={onClick}
      className={`relative flex flex-col items-center gap-2 rounded-xl border p-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 ${on ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-[#EAECF0] text-[#344054] hover:border-[#D0D5DD]'}`}>
      {children}
      {on && <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-700 text-white"><Check size={12} /></span>}
    </button>
  );
}

function ColorField({ label, hint, value, onChange, disabled }: { label: string; hint: string; value: string; onChange: (v: string) => void; disabled: boolean }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-[#344054]">{label}</span>
      <div className="flex items-center gap-2">
        <input type="color" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={`${label} picker`}
          className="h-10 w-14 cursor-pointer rounded-lg border border-[#D0D5DD] bg-white p-1" />
        <input className={input + ' w-32 font-mono uppercase'} value={text} maxLength={7} disabled={disabled} aria-label={`${label} hex code`}
          onChange={(e) => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setText(v); if (HEX.test(v)) onChange(v.toUpperCase()); }} />
      </div>
      <span className="text-xs text-[#667085]">{hint}</span>
    </div>
  );
}

export function ThemeTab({ editable, pages, notify, fail }: { editable: boolean; pages: PageSummary[]; notify: (m: string) => void; fail: (e: unknown) => void }) {
  const store = useStore();
  const [saved, setSaved] = useState<ThemeAdmin | null>(null);
  const [t, setT] = useState<StoreTheme>(DEFAULT_THEME);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [home, setHome] = useState<Block[] | null>(null);

  useEffect(() => {
    themeApi.get().then((r) => { setSaved(r); setT({ ...DEFAULT_THEME, ...r.config }); }).catch((e) => setError(apiErrorMessage(e)));
  }, []);
  useEffect(() => {
    const h = pages.find((p) => p.home);
    if (h) contentApi.page(h.id).then((p) => setHome(p.blocks)).catch(() => setHome([]));
  }, [pages]);
  useEffect(() => { Object.keys(FONTS).forEach((f) => loadFont(f as ThemeFont)); }, []);

  // The whole admin previews the theme while you edit; leaving without saving puts the saved one back.
  useEffect(() => { if (saved) applyTheme(t); }, [t, saved]);
  useEffect(() => () => { void themeApi.get().then((r) => applyTheme({ ...DEFAULT_THEME, ...r.config })).catch(() => undefined); }, []);

  if (error) return <Card><EmptyRows title="Couldn’t load the theme" message={error} /></Card>;
  if (!saved) return <Card><p className="py-10 text-center text-sm text-[#667085]">Loading…</p></Card>;

  const set = (patch: Partial<StoreTheme>) => setT({ ...t, ...patch });
  const dirty = !same(t, { ...DEFAULT_THEME, ...saved.config });
  const lowContrast = whiteContrast(t.brand) < 3;

  const save = async () => {
    setSaving(true);
    try {
      const r = await themeApi.save(t);
      setSaved(r); setT({ ...DEFAULT_THEME, ...r.config });
      forgetSavedTheme();
      notify('Theme saved — it’s live on the store');
    } catch (e) { fail(e); } finally { setSaving(false); }
  };

  const MODES: [ThemeMode, string, ReactNode, string][] = [
    ['light', 'Light', <Sun size={20} />, 'White background'],
    ['dark', 'Dark', <Moon size={20} />, 'Dark background'],
    ['auto', 'Automatic', <Monitor size={20} />, 'Follows each visitor’s phone or computer setting'],
  ];
  const RADII: [ThemeRadius, string, string][] = [['sharp', 'Sharp', 'rounded-sm'], ['normal', 'Rounded', 'rounded-lg'], ['round', 'Extra round', 'rounded-2xl']];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAECF0] bg-white px-4 py-3 text-sm text-[#475467]">
        <span>Colours, light or dark look, font and corners for the store and this admin. The admin previews your changes as you click. {saved.updatedAt && <>Last saved {fmtDate(saved.updatedAt)} by {saved.updatedBy}.</>} Changes go live as soon as you save.</span>
        {editable && (
          <div className="flex gap-3">
            <button className={btn.secondary} disabled={!dirty || saving} onClick={() => setT({ ...DEFAULT_THEME, ...saved.config })}>Reset</button>
            <button className={btn.primary} disabled={!dirty || saving || (!HEX.test(t.brand) || !HEX.test(t.accent))} onClick={save}>{saving ? 'Saving…' : 'Save theme'}</button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(360px,2fr)_minmax(0,3fr)] items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <Card title="Colours" description="Pick a ready-made pair or choose your own.">
            <div className="flex flex-col gap-5">
              <div role="radiogroup" aria-label="Colour presets" className="grid grid-cols-2 gap-2 tab:grid-cols-3">
                {THEME_PRESETS.map((p) => {
                  const on = p.brand === t.brand.toUpperCase() && p.accent === t.accent.toUpperCase();
                  return (
                    <button key={p.name} type="button" role="radio" aria-checked={on} disabled={!editable} onClick={() => set({ brand: p.brand, accent: p.accent })}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm ${on ? 'border-brand-500 bg-brand-50 font-semibold text-brand-800' : 'border-[#EAECF0] text-[#344054] hover:border-[#D0D5DD]'}`}>
                      <span className="flex shrink-0 -space-x-1.5" aria-hidden>
                        <span className="h-6 w-6 rounded-full border-2 border-white" style={{ background: p.brand }} />
                        <span className="h-6 w-6 rounded-full border-2 border-white" style={{ background: p.accent }} />
                      </span>
                      <span className="truncate">{p.name}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 gap-4 tab:grid-cols-2">
                <ColorField label="Main colour" hint="Buttons, links, banners and headers." value={t.brand} onChange={(v) => set({ brand: v })} disabled={!editable} />
                <ColorField label="Highlight colour" hint="Sale badges and “Most popular” labels." value={t.accent} onChange={(v) => set({ accent: v })} disabled={!editable} />
              </div>
              {lowContrast && (
                <p className="flex gap-2 rounded-lg bg-[#FFFAEB] px-3 py-2 text-sm text-[#B54708]"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> White text on this main colour is hard to read. Pick a darker shade so buttons stay readable.</p>
              )}
            </div>
          </Card>

          <Card title="Logo colour" description={store.logo ? 'How your uploaded logo is shown on the store and in the admin.' : 'The built-in logo is drawn in your main colour, including the browser tab icon.'}>
            {store.logo ? (
              <>
                <div role="radiogroup" aria-label="Logo colour" className="grid grid-cols-2 gap-2">
                  <Choice on={t.logo === 'original'} label="Original colours" onClick={() => editable && set({ logo: 'original' })}>
                    <StoreLogo tint={false} className="h-12 w-12" />Original colours
                  </Choice>
                  <Choice on={t.logo === 'tint'} label="Theme colour" onClick={() => editable && set({ logo: 'tint' })}>
                    <StoreLogo tint className="h-12 w-12" />Main colour
                  </Choice>
                </div>
                <p className="mt-3 text-xs text-[#667085]">“Main colour” fills your logo’s shape with one colour. It works best with a logo on a transparent background (PNG or SVG); a logo on a solid background becomes a coloured square. Change the logo itself in Settings → Store.</p>
              </>
            ) : (
              <div className="flex items-center gap-4">
                <StoreLogo className="h-14 w-14" />
                <p className="text-sm text-[#475467]">Using the built-in logo. Upload your own in <a className="font-semibold text-brand-700" href="/settings">Settings → Store</a>; you can then show it in its own colours or in your main colour.</p>
              </div>
            )}
          </Card>

          <Card title="Light or dark">
            <div role="radiogroup" aria-label="Light or dark" className="grid grid-cols-3 gap-2">
              {MODES.map(([m, l, icon, hint]) => (
                <Choice key={m} on={t.mode === m} label={`${l}: ${hint}`} onClick={() => editable && set({ mode: m })}>{icon}{l}</Choice>
              ))}
            </div>
            <p className="mt-3 text-xs text-[#667085]">{MODES.find(([m]) => m === t.mode)?.[3]}.{t.mode === 'auto' && ' The preview shows how it looks on this computer right now.'}</p>
          </Card>

          <Card title="Font">
            <div role="radiogroup" aria-label="Font" className="flex flex-col gap-2">
              {(Object.keys(FONTS) as ThemeFont[]).map((f) => (
                <button key={f} type="button" role="radio" aria-checked={t.font === f} disabled={!editable} onClick={() => set({ font: f })}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left ${t.font === f ? 'border-brand-500 bg-brand-50' : 'border-[#EAECF0] hover:border-[#D0D5DD]'}`}>
                  <span style={{ fontFamily: FONTS[f].stack }}>
                    <span className="block text-base font-semibold text-[#101828]">{FONTS[f].label.split(' — ')[0]}</span>
                    <span className="block text-sm text-[#475467]">{FONTS[f].label.split(' — ')[1] ?? 'Uses each device’s own font'} · Aa Bb 123</span>
                  </span>
                  {t.font === f && <Check size={16} className="shrink-0 text-brand-700" />}
                </button>
              ))}
            </div>
          </Card>

          <Card title="Layout" description="How wide the site is, whether the top bars and footer stretch to the window edges, and the space between sections. Each section can also override its width and spacing in the page editor.">
            <div className="flex flex-col gap-6">
              <div>
                <p className="mb-2 text-sm font-medium text-[#344054]">Site width</p>
                <div role="radiogroup" aria-label="Site width" className="grid grid-cols-2 gap-2 tab:grid-cols-5">
                  {(Object.keys(SITE_WIDTHS) as SiteWidth[]).map((w) => {
                    const pct = SITE_WIDTHS[w].px ? Math.round((SITE_WIDTHS[w].px! / 1680) * 100) : 100;
                    return (
                      <Choice key={w} on={(t.siteWidth ?? 'standard') === w} label={SITE_WIDTHS[w].label} onClick={() => editable && set({ siteWidth: w })}>
                        <span className="flex h-8 w-full items-stretch rounded border border-[#D0D5DD] bg-[#F9FAFB] p-1" aria-hidden>
                          <span className="mx-auto rounded-sm bg-brand-500/70" style={{ width: `${pct}%` }} />
                        </span>
                        <span>{SITE_WIDTHS[w].label}</span>
                        <span className="text-center text-[11px] font-normal text-[#667085]">{SITE_WIDTHS[w].hint}</span>
                      </Choice>
                    );
                  })}
                </div>
              </div>
              {([
                ['headerWidth', 'Top bars (announcement, logo bar, menu)'],
                ['footerWidth', 'Footer'],
              ] as const).map(([key, label]) => (
                <div key={key}>
                  <p className="mb-2 text-sm font-medium text-[#344054]">{label}</p>
                  <div role="radiogroup" aria-label={label} className="grid grid-cols-1 gap-2 tab:grid-cols-3">
                    {([
                      ['site', 'Same as site', 'Inside the site column'],
                      ['full', 'Full-width background', 'Colour reaches the edges; content lines up with the site'],
                      ['edge', 'Edge to edge', 'Background and content use the whole window'],
                    ] as [BarWidth, string, string][]).map(([v, l, hint]) => (
                      <Choice key={v} on={(t[key] ?? 'site') === v} label={l} onClick={() => editable && set({ [key]: v } as Partial<StoreTheme>)}>
                        <span className="flex h-6 w-full items-center rounded border border-[#D0D5DD] bg-[#F9FAFB]" aria-hidden>
                          <span className={`h-full rounded-sm bg-brand-500/70 ${v === 'site' ? 'mx-auto w-2/3' : 'w-full'}`}>
                            {v === 'full' && <span className="mx-auto block h-full w-2/3 border-x border-dashed border-white/80" />}
                          </span>
                        </span>
                        <span>{l}</span>
                        <span className="text-center text-[11px] font-normal text-[#667085]">{hint}</span>
                      </Choice>
                    ))}
                  </div>
                </div>
              ))}
              <div>
                <p className="mb-2 text-sm font-medium text-[#344054]">Space between sections</p>
                <div role="radiogroup" aria-label="Space between sections" className="grid grid-cols-3 gap-2">
                  {([['compact', 'Compact', 'gap-0.5'], ['normal', 'Normal', 'gap-1.5'], ['spacious', 'Spacious', 'gap-3']] as [SectionSpacing, string, string][]).map(([v, l, gap]) => (
                    <Choice key={v} on={(t.sectionSpacing ?? 'normal') === v} label={l} onClick={() => editable && set({ sectionSpacing: v })}>
                      <span className={`flex w-12 flex-col ${gap}`} aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="h-2 rounded-sm bg-brand-500/70" />)}</span>
                      {l}
                    </Choice>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card title="Corners" description="Buttons, cards and banners.">
            <div role="radiogroup" aria-label="Corners" className="grid grid-cols-3 gap-2">
              {RADII.map(([r, l, cls]) => (
                <Choice key={r} on={t.radius === r} label={l} onClick={() => editable && set({ radius: r })}>
                  <span className={`h-8 w-14 border-2 border-brand-600 bg-brand-50 ${cls}`} aria-hidden />{l}
                </Choice>
              ))}
            </div>
          </Card>
        </div>

        <div className="wide:sticky wide:top-4 min-w-0">
          <Card title="Preview" description="Your home page with these settings. Unsaved until you click Save theme.">
            <ThemePreview theme={t} blocks={home} />
          </Card>
        </div>
      </div>
    </div>
  );
}

const CANVAS = 1280;

function ThemePreview({ theme, blocks }: { theme: StoreTheme; blocks: Block[] | null }) {
  const [scale, setScale] = useState(0.5);
  const [height, setHeight] = useState(600);
  const [outer, setOuter] = useState<HTMLDivElement | null>(null);
  const [inner, setInner] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!outer || !inner) return;
    const measure = () => { const s = Math.min(1, outer.clientWidth / CANVAS); setScale(s); setHeight(inner.scrollHeight * s); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(outer); ro.observe(inner);
    return () => ro.disconnect();
  }, [outer, inner]);
  const sample: Block[] = [
    { id: 'p1', type: 'hero', hidden: false, style: 'centered', eyebrow: 'Preview', heading: 'This is how your store looks', text: 'Buttons, links, cards and text all follow your theme.', buttonLabel: 'Main button', buttonLink: '/', secondaryLabel: 'Second button', secondaryLink: '/', background: 'tint' },
    { id: 'p2', type: 'features', hidden: false, heading: 'Cards', text: '', columns: 3, style: 'cards', items: [{ icon: '⭐', title: 'Card one', text: 'Some text in a card.' }, { icon: '🚀', title: 'Card two', text: 'Some text in a card.' }, { icon: '💬', title: 'Card three', text: 'Some text in a card.' }] },
    { id: 'p3', type: 'cta', hidden: false, heading: 'A call to action', text: 'On your main colour.', buttonLabel: 'Click me', buttonLink: '/', background: 'brand' },
  ];
  return (
    <div className="overflow-hidden rounded-lg border border-[#EAECF0]">
      <div className="flex items-center gap-2 border-b border-[#EAECF0] bg-[#F9FAFB] px-3 py-2" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full bg-[#FDA29B]" /><span className="h-2.5 w-2.5 rounded-full bg-[#FEC84B]" /><span className="h-2.5 w-2.5 rounded-full bg-[#6CE9A6]" />
        <span className="ml-2 flex-1 truncate rounded-md border border-[#EAECF0] bg-white px-3 py-1 text-xs text-[#667085]">{storefrontUrl().replace(/^https?:\/\//, '')}/</span>
      </div>
      <div ref={setOuter} className="max-h-[78vh] overflow-y-auto overflow-x-hidden">
        <div style={{ height }}>
          <div ref={setInner} style={{ width: CANVAS, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <ThemedBox theme={theme} className="py-4 pointer-events-none" pageWidth={CANVAS}>
              <PageBlocks blocks={blocks?.length ? blocks : sample} preview={{ storefrontUrl: storefrontUrl() }} />
            </ThemedBox>
          </div>
        </div>
      </div>
    </div>
  );
}
