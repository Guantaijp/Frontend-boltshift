import { createContext, FormEvent, Fragment, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Field, btnPrimary, cardCls, inputCls } from '../common/ui';
import { ProductGrid } from '../common/ProductGrid';
import { useStore } from '../../config/store';
import { getRequest } from '../../config/axiosConfig';
import { markdownHeadings, proseCls, renderMarkdown, type MarkdownVars, type RenderOptions } from '../info/markdown';
import { useStoreProducts } from '../browse/storefront';
import Category from '../homepage/Category';
import Hotdeals from '../homepage/Hotdeals';
import HomeBanners from '../homepage/HomeBanners';
import ProductShelf from '../homepage/ProductShelf';
import SpecialOfferSection from '../homepage/SpecialOfferSection';
import { bookingLink, fetchHomepage, type HomepageData } from '../homepage/homeData';
import { toShopProduct } from '../homepage/ProductShelf';
import { useShop } from '../common/useShop';
import { formatKsh } from '../../data/mock';
import type { ListedProduct } from '../browse/storefront';
import clipboard from '../../assets/Clipboard.svg';
import chart from '../../assets/Chart increasing.svg';
import heart from '../../assets/Red heart.svg';
import sparkles from '../../assets/Sparkles.svg';
import label from '../../assets/Label.svg';
import {
  embedUrl,
  type Background, type Block, type ContactBlockData, type CtaBlock, type FaqBlock, type FeaturesBlock, type GalleryBlock, type HeroBlock,
  type ColumnsBlock, type ImageBlock, type MapBlock, type SearchBlock, type StepsBlock,
  type ImageTextBlock, type LogosBlock, type PricingBlock, type ProductsBlock, type ShopBlock, type SpacerBlock, type StatsBlock,
  type TeamBlock, type TestimonialsBlock, type TextBlock, type VideoBlock,
} from './types';

/**
 * Renders a page's sections. Used by the storefront (home page and every content page) and by
 * the admin page builder's preview, which passes `preview` so links open the store in a new tab
 * and empty images show a placeholder.
 */

interface Ctx {
  preview?: { storefrontUrl: string };
  vars: MarkdownVars;
  md: RenderOptions;
  updatedAt?: string | null;
  timeZone: string;
}
const BlockCtx = createContext<Ctx>({ vars: {}, md: {}, timeZone: 'Africa/Nairobi' });
const useCtx = () => useContext(BlockCtx);

const fill = (s: string | undefined, vars: MarkdownVars) =>
  (s ?? '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => (k in vars ? vars[k] : m));

/** Fills in {{storeName}} and friends. */
function useText() {
  const { vars } = useCtx();
  return (s: string | undefined) => fill(s, vars);
}

export function PageBlocks({ blocks, updatedAt, preview, wrap }: {
  blocks: Block[];
  updatedAt?: string | null;
  preview?: { storefrontUrl: string };
  /** Admin preview: wraps each section (to make it clickable). */
  wrap?: (b: Block, node: ReactNode) => ReactNode;
}) {
  const store = useStore();
  const ctx = useMemo<Ctx>(() => {
    const vars = {
      storeName: store.storeName,
      supportEmail: store.supportEmail,
      supportPhone: store.supportPhone,
      address: store.address.split('\n').join(', '),
    };
    return {
      preview,
      vars,
      md: { vars, internalHref: preview ? (path) => `${preview.storefrontUrl}${path}` : undefined },
      updatedAt,
      timeZone: store.timeZone,
    };
  }, [store, preview, updatedAt]);
  return (
    <BlockCtx.Provider value={ctx}>
      {blocks.filter((b) => !b.hidden).map((b) => {
        const laid = <Laid block={b} />;
        if (wrap) return wrap(b, laid);
        return b.anchor
          ? <div key={b.id} id={b.anchor} className="scroll-mt-24">{laid}</div>
          : <Fragment key={b.id}>{laid}</Fragment>;
      })}
    </BlockCtx.Provider>
  );
}

/**
 * A section with its layout options: width (contained / wide / full / edge) and the
 * space around it. The sizes themselves are in storeTheme.css, so they also follow the
 * theme's site width and default spacing.
 */
function Laid({ block: b }: { block: Block }) {
  const width = b.sectionWidth && b.sectionWidth !== 'contained' ? b.sectionWidth : undefined;
  return (
    <div className="blk" data-type={b.type} data-bg={b.background ?? 'none'} data-w={width} data-sp={b.sectionSpacing}>
      <BlockView block={b} />
    </div>
  );
}

export function BlockView({ block: b }: { block: Block }) {
  switch (b.type) {
    case 'hero': return <Hero b={b} />;
    case 'text': return <Text b={b} />;
    case 'features': return <Features b={b} />;
    case 'imageText': return <ImageText b={b} />;
    case 'image': return <WideImage b={b} />;
    case 'steps': return <Steps b={b} />;
    case 'columns': return <TextColumns b={b} />;
    case 'map': return <MapView b={b} />;
    case 'stats': return <Stats b={b} />;
    case 'testimonials': return <Testimonials b={b} />;
    case 'team': return <Team b={b} />;
    case 'logos': return <Logos b={b} />;
    case 'gallery': return <Gallery b={b} />;
    case 'pricing': return <Pricing b={b} />;
    case 'faq': return <Faq b={b} />;
    case 'cta': return <Cta b={b} />;
    case 'video': return <Video b={b} />;
    case 'contact': return <Contact b={b} />;
    case 'spacer': return <Spacer b={b} />;
    case 'banners': return <Banners />;
    case 'shop': return <Shop b={b} />;
    case 'products': return <Products b={b} />;
    case 'search': return <SearchBar b={b} />;
    default: return null;
  }
}

// =============================================================================
// Building blocks
// =============================================================================

interface Tone { wrap: string; h: string; p: string; eyebrow: string; card: string; dark: boolean }
const TONES: Record<Background, Tone> = {
  none: { wrap: '', h: 'text-[#101828]', p: 'text-[#475467]', eyebrow: 'text-brand-700', card: 'bg-white border border-[#EAECF0]', dark: false },
  light: { wrap: 'bg-[#F9FAFB]', h: 'text-[#101828]', p: 'text-[#475467]', eyebrow: 'text-brand-700', card: 'bg-white border border-[#EAECF0]', dark: false },
  tint: { wrap: 'bg-brand-50', h: 'text-[#101828]', p: 'text-[#475467]', eyebrow: 'text-brand-700', card: 'bg-white border border-brand-100', dark: false },
  brand: { wrap: 'bg-gradient-to-br from-brand-700 to-brand-950', h: 'text-white', p: 'text-brand-100', eyebrow: 'text-brand-200', card: 'bg-white/10 border border-white/15', dark: true },
  dark: { wrap: 'bg-[#101828]', h: 'text-white', p: 'text-[#D0D5DD]', eyebrow: 'text-brand-300', card: 'bg-white/5 border border-white/10', dark: true },
};
const toneOf = (bg?: Background) => TONES[bg ?? 'none'] ?? TONES.none;

const COLS: Record<number, string> = {
  1: '',
  2: 'tab:grid-cols-2',
  3: 'tab:grid-cols-2 desk:grid-cols-3',
  4: 'tab:grid-cols-2 desk:grid-cols-4',
};

/** One section: background, spacing and a centred content column. */
function Section({ bg, children, label: aria, className = '' }: { bg?: Background; children: ReactNode; label?: string; className?: string }) {
  const t = toneOf(bg);
  const coloured = (bg ?? 'none') !== 'none';
  return (
    <section aria-label={aria} className={`my-6 ${coloured ? `rounded-2xl ${t.wrap} px-6 py-12 tab:px-10 tab:py-16` : 'px-4 py-8'} ${className}`}>
      <div className="blk-inner mx-auto max-w-6xl">{children}</div>
    </section>
  );
}

/** Section heading and intro. */
function Heading({ tone, heading, text, eyebrow, align = 'center' }: { tone: Tone; heading?: string; text?: string; eyebrow?: string; align?: 'left' | 'center' }) {
  const t = useText();
  if (!heading && !text && !eyebrow) return null;
  return (
    <div className={`mb-10 flex flex-col gap-3 ${align === 'center' ? 'items-center text-center mx-auto max-w-2xl' : 'items-start text-left max-w-3xl'}`}>
      {eyebrow && <p className={`text-sm font-semibold uppercase tracking-wide ${tone.eyebrow}`}>{t(eyebrow)}</p>}
      {heading && <h2 className={`text-3xl font-semibold tracking-tight ${tone.h}`}>{t(heading)}</h2>}
      {text && <p className={`text-lg leading-7 whitespace-pre-line ${tone.p}`}>{t(text)}</p>}
    </div>
  );
}

/** Same-site paths route inside the store; other links open normally. In the admin preview, both open the store in a new tab. */
export function SmartLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const { preview } = useCtx();
  if (!to) return <span className={className}>{children}</span>;
  if (to.startsWith('#')) return <a href={to} className={className}>{children}</a>;
  const internal = to.startsWith('/') && !to.startsWith('//');
  if (preview) return <a href={internal ? `${preview.storefrontUrl}${to}` : to} target="_blank" rel="noreferrer" className={className}>{children}</a>;
  if (internal) return <Link to={to} className={className}>{children}</Link>;
  const external = /^https?:/.test(to);
  return <a href={to} className={className} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
}

function Buttons({ tone, primary, secondary, center }: { tone: Tone; primary?: [string?, string?]; secondary?: [string?, string?]; center?: boolean }) {
  const t = useText();
  const [pl, pk] = primary ?? [];
  const [sl, sk] = secondary ?? [];
  if (!pl && !sl) return null;
  const base = 'inline-flex items-center justify-center rounded-lg px-5 py-3 text-base font-semibold transition-colors focus:outline-none focus-visible:ring-4';
  return (
    <div className={`mt-8 flex flex-wrap gap-3 ${center ? 'justify-center' : ''}`}>
      {pl && (
        <SmartLink to={pk || ''} className={`${base} ${tone.dark ? 'theme-keep bg-white text-brand-800 hover:bg-brand-50 focus-visible:ring-white/40' : 'bg-brand-700 text-white hover:bg-brand-800 focus-visible:ring-brand-100'}`}>{t(pl)}</SmartLink>
      )}
      {sl && (
        <SmartLink to={sk || ''} className={`${base} ${tone.dark ? 'border border-white/40 text-white hover:bg-white/10 focus-visible:ring-white/30' : 'border border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F9FAFB] focus-visible:ring-brand-100'}`}>{t(sl)}</SmartLink>
      )}
    </div>
  );
}

/** An image, or (admin preview only) a placeholder asking for one. */
function Img({ src, alt = '', className = '', placeholder = 'Add an image' }: { src?: string; alt?: string; className?: string; placeholder?: string }) {
  const { preview } = useCtx();
  if (src) return <img src={src} alt={alt} loading="lazy" className={className} />;
  if (!preview) return null;
  return (
    <div className={`${className} flex items-center justify-center rounded-xl border-2 border-dashed border-[#D0D5DD] bg-[#F9FAFB] text-sm font-medium text-[#667085] min-h-[160px]`}>
      {placeholder}
    </div>
  );
}

function Markdown({ src, tone }: { src: string; tone: Tone }) {
  const { md } = useCtx();
  const nodes = useMemo(() => renderMarkdown(src ?? '', md), [src, md]);
  return <div className={`${proseCls} ${tone.dark ? '!text-brand-100 [&_h2]:!text-white [&_h3]:!text-white [&_a]:!text-white [&_strong]:text-white' : ''}`}>{nodes}</div>;
}

/** Shown in the admin preview when a section has nothing to show yet; shoppers never see it. */
function PreviewNote({ children }: { children: ReactNode }) {
  const { preview } = useCtx();
  if (!preview) return null;
  return <div className="mx-4 my-6 rounded-xl border-2 border-dashed border-[#D0D5DD] bg-[#F9FAFB] px-6 py-8 text-center text-sm text-[#667085]">{children}</div>;
}

const longDate = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone }).format(new Date(iso));

// =============================================================================
// Sections
// =============================================================================

function Hero({ b }: { b: HeroBlock }) {
  const t = useText();
  const center = (b.align ?? 'left') === 'center';
  const buttons = (tone: Tone, c = center) => (
    <Buttons tone={tone} center={c} primary={[b.buttonLabel, b.buttonLink]} secondary={[b.secondaryLabel, b.secondaryLink]} />
  );

  switch (b.style) {
    case 'banner': {
      const tone = TONES.brand;
      return (
        <section className={`mx-4 my-6 rounded-2xl ${tone.wrap} px-8 py-14 ${center ? 'text-center' : ''}`}>
          {b.eyebrow && <p className={`text-sm font-semibold ${tone.eyebrow}`}>{t(b.eyebrow)}</p>}
          {b.heading && <h1 className={`mt-3 text-4xl font-semibold ${tone.h} ${center ? 'mx-auto' : ''} max-w-2xl`}>{t(b.heading)}</h1>}
          {b.text && <p className={`mt-4 text-lg ${tone.p} ${center ? 'mx-auto' : ''} max-w-2xl whitespace-pre-line`}>{t(b.text)}</p>}
          {buttons(tone)}
        </section>
      );
    }
    case 'centered': {
      const tone = toneOf(b.background);
      return (
        <Section bg={b.background}>
          <div className="mx-auto flex max-w-3xl flex-col items-center py-8 text-center">
            {b.eyebrow && <p className={`rounded-full px-3 py-1 text-sm font-semibold ${tone.dark ? 'bg-white/10 text-white' : 'bg-brand-50 text-brand-700'}`}>{t(b.eyebrow)}</p>}
            <h1 className={`mt-5 text-5xl sm:text-4xl xs:text-3xl font-semibold tracking-tight ${tone.h}`}>{t(b.heading)}</h1>
            {b.text && <p className={`mt-5 text-xl leading-8 ${tone.p} whitespace-pre-line`}>{t(b.text)}</p>}
            {buttons(tone, true)}
          </div>
          {b.image && <img src={b.image} alt="" className="mx-auto mt-12 max-h-[480px] w-full rounded-2xl object-cover shadow-lg" />}
        </Section>
      );
    }
    case 'split': {
      const tone = toneOf(b.background);
      return (
        <Section bg={b.background}>
          <div className="grid grid-cols-1 items-center gap-10 desk:grid-cols-2">
            <div>
              {b.eyebrow && <p className={`text-sm font-semibold uppercase tracking-wide ${tone.eyebrow}`}>{t(b.eyebrow)}</p>}
              <h1 className={`mt-3 text-5xl sm:text-4xl xs:text-3xl font-semibold tracking-tight ${tone.h}`}>{t(b.heading)}</h1>
              {b.text && <p className={`mt-5 text-lg leading-8 ${tone.p} whitespace-pre-line`}>{t(b.text)}</p>}
              {buttons(tone, false)}
            </div>
            <Img src={b.image} className="w-full max-h-[460px] rounded-2xl object-cover aspect-[4/3]" />
          </div>
        </Section>
      );
    }
    case 'cover': {
      const tone = TONES.dark;
      return (
        <section className="relative mx-4 my-6 overflow-hidden rounded-2xl bg-[#101828]">
          {b.image && <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/50 to-black/20" aria-hidden />
          <div className={`relative flex min-h-[460px] flex-col justify-center px-8 py-16 tab:px-14 ${center ? 'items-center text-center' : 'items-start'}`}>
            {b.eyebrow && <p className="text-sm font-semibold uppercase tracking-wide text-white/80">{t(b.eyebrow)}</p>}
            <h1 className="mt-3 max-w-3xl text-5xl sm:text-4xl xs:text-3xl font-semibold tracking-tight text-white">{t(b.heading)}</h1>
            {b.text && <p className="mt-5 max-w-2xl text-lg leading-8 text-white/85 whitespace-pre-line">{t(b.text)}</p>}
            {buttons(tone)}
            {!b.image && <PreviewNoteInline>Add a background photo</PreviewNoteInline>}
          </div>
        </section>
      );
    }
    default: {
      // simple: a page title and intro.
      return (
        <div className={`flex flex-col gap-1 px-4 py-3 ${center ? 'items-center text-center' : ''}`}>
          {b.eyebrow && <p className="text-sm font-semibold text-brand-700">{t(b.eyebrow)}</p>}
          <h1 className="text-2xl font-semibold text-black">{t(b.heading) || 'Untitled page'}</h1>
          {b.text && <p className="text-base text-[#475467] whitespace-pre-line">{t(b.text)}</p>}
          {(b.buttonLabel || b.secondaryLabel) && buttons(TONES.none)}
        </div>
      );
    }
  }
}

function PreviewNoteInline({ children }: { children: ReactNode }) {
  const { preview } = useCtx();
  return preview ? <p className="mt-6 rounded-lg border border-dashed border-white/40 px-3 py-1.5 text-sm text-white/80">{children}</p> : null;
}

function Text({ b }: { b: TextBlock }) {
  const { updatedAt, timeZone, md } = useCtx();
  const t = useText();
  const tone = toneOf(b.background);
  const updated = b.showUpdated && updatedAt && (
    <p className={`text-sm ${tone.dark ? 'text-white/70' : 'text-[#667085]'}`}>Last updated: {longDate(updatedAt, timeZone)}</p>
  );
  const coloured = (b.background ?? 'none') !== 'none';
  const body = (
    <>
      {b.heading && <h2 className={`text-2xl font-semibold ${tone.h}`}>{t(b.heading)}</h2>}
      {updated}
      <Markdown src={b.body} tone={tone} />
    </>
  );
  if (b.toc) return <LegalBody body={b.body} vars={md.vars}>{body}</LegalBody>;
  if (!coloured) return <article className={`px-4 py-2 ${b.width === 'wide' ? 'max-w-6xl' : 'max-w-3xl'} flex flex-col gap-4`}>{body}</article>;
  return (
    <Section bg={b.background}>
      <article className={`${b.width === 'wide' ? '' : 'max-w-3xl'} flex flex-col gap-4`}>{body}</article>
    </Section>
  );
}

/** "On this page" menu built from the ## headings, next to the text (policies). */
function LegalBody({ body, vars, children }: { body: string; vars?: MarkdownVars; children: ReactNode }) {
  const sections = useMemo(() => markdownHeadings(body, vars), [body, vars]);
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    // After the page shell's scroll-to-top, so links like /privacy#data-deletion land on the section.
    const t = setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' }), 50);
    return () => clearTimeout(t);
  }, [hash]);
  return (
    <div className="px-4 py-2 flex flex-col desk:flex-row gap-10 items-start">
      {sections.length > 0 && (
        <nav aria-label="On this page" className="w-full desk:w-64 desk:sticky desk:top-24 shrink-0 rounded-xl border border-[#EAECF0] p-4 text-left">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">On this page</p>
          <ol className="mt-3 flex flex-col gap-2 text-sm">
            {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="text-[#475467] hover:text-brand-700">{s.title}</a></li>)}
          </ol>
        </nav>
      )}
      <article className="flex-1 min-w-0 max-w-3xl flex flex-col gap-4">{children}</article>
    </div>
  );
}

function Features({ b }: { b: FeaturesBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const center = (b.align ?? 'left') === 'center';
  const cards = (b.style ?? 'cards') === 'cards';
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <div className={`grid grid-cols-1 gap-6 ${COLS[b.columns ?? 3]}`}>
        {(b.items ?? []).map((it, i) => {
          const inner = (
            <>
              {it.icon && (
                /^(https?:\/\/|\/)/.test(it.icon)
                  ? <img src={it.icon} alt="" className="h-12 w-12 object-contain" />
                  : <span className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${tone.dark ? 'bg-white/10' : 'bg-brand-50'}`} aria-hidden>{it.icon}</span>
              )}
              <h3 className={`text-lg font-semibold ${tone.h}`}>{t(it.title)}</h3>
              {it.text && <p className={`text-base leading-7 whitespace-pre-line ${tone.p}`}>{t(it.text)}</p>}
              {it.link && <span className={`mt-auto text-sm font-semibold ${tone.dark ? 'text-white' : 'text-brand-700'}`}>Learn more →</span>}
            </>
          );
          const cls = `flex h-full flex-col gap-3 ${center ? 'items-center text-center' : 'items-start text-left'} ${cards ? `rounded-2xl p-6 ${tone.card}` : ''} ${it.link ? 'transition-shadow hover:shadow-md' : ''}`;
          return it.link
            ? <SmartLink key={i} to={it.link} className={cls}>{inner}</SmartLink>
            : <div key={i} className={cls}>{inner}</div>;
        })}
      </div>
    </Section>
  );
}

function ImageText({ b }: { b: ImageTextBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const imageLeft = b.imageSide === 'left';
  return (
    <Section bg={b.background}>
      <div className="grid grid-cols-1 items-center gap-10 desk:grid-cols-2">
        <div className={imageLeft ? 'desk:order-2' : ''}>
          {b.eyebrow && <p className={`text-sm font-semibold uppercase tracking-wide ${tone.eyebrow}`}>{t(b.eyebrow)}</p>}
          {b.heading && <h2 className={`mt-2 mb-4 text-3xl font-semibold tracking-tight ${tone.h}`}>{t(b.heading)}</h2>}
          <Markdown src={b.body} tone={tone} />
          <Buttons tone={tone} primary={[b.buttonLabel, b.buttonLink]} />
        </div>
        <Img src={b.image} className={`w-full rounded-2xl object-cover aspect-[4/3] ${imageLeft ? 'desk:order-1' : ''}`} />
      </div>
    </Section>
  );
}

function WideImage({ b }: { b: ImageBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const img = <Img src={b.image} className={`w-full rounded-2xl object-cover ${b.width === 'full' ? 'max-h-[620px]' : 'max-h-[520px]'}`} placeholder="Add a photo" />;
  const inner = (
    <figure className="flex flex-col gap-3">
      {b.link ? <SmartLink to={b.link} className="block hover:opacity-95">{img}</SmartLink> : img}
      {b.caption && <figcaption className={`text-center text-sm ${tone.p}`}>{t(b.caption)}</figcaption>}
    </figure>
  );
  if (b.width === 'full') return <div className="mx-4 my-6">{inner}</div>;
  return <Section bg={b.background}>{inner}</Section>;
}

function Steps({ b }: { b: StepsBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const items = b.items ?? [];
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <ol className={`grid grid-cols-1 gap-8 ${COLS[Math.min(4, Math.max(1, items.length))]}`}>
        {items.map((s, i) => (
          <li key={i} className="flex flex-col gap-3">
            <span className={`flex h-11 w-11 items-center justify-center rounded-full text-lg font-semibold ${tone.dark ? 'theme-keep bg-white text-brand-800' : 'bg-brand-700 text-white'}`} aria-hidden>{i + 1}</span>
            <h3 className={`text-lg font-semibold ${tone.h}`}>{t(s.title)}</h3>
            {s.text && <p className={`text-base leading-7 whitespace-pre-line ${tone.p}`}>{t(s.text)}</p>}
          </li>
        ))}
      </ol>
    </Section>
  );
}

function TextColumns({ b }: { b: ColumnsBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const cols = b.columns ?? [];
  return (
    <Section bg={b.background}>
      {b.heading && <h2 className={`mb-8 text-3xl font-semibold tracking-tight ${tone.h}`}>{t(b.heading)}</h2>}
      <div className={`grid grid-cols-1 gap-10 ${COLS[Math.min(3, Math.max(1, cols.length))]}`}>
        {cols.map((c, i) => (
          <div key={i} className="flex flex-col gap-3">
            {c.heading && <h3 className={`text-xl font-semibold ${tone.h}`}>{t(c.heading)}</h3>}
            <Markdown src={c.body} tone={tone} />
          </div>
        ))}
      </div>
    </Section>
  );
}

function MapView({ b }: { b: MapBlock }) {
  const store = useStore();
  const tone = toneOf(b.background);
  const address = (b.address || store.address.split(/\n/).join(', ')).trim();
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      {address
        ? <iframe title={`Map: ${address}`} src={`https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=15&output=embed`} className="h-[420px] w-full rounded-2xl border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        : <PreviewNote>Add an address here, or in Settings → Store.</PreviewNote>}
    </Section>
  );
}

function Stats({ b }: { b: StatsBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const n = Math.min(4, Math.max(1, (b.items ?? []).length));
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <dl className={`grid grid-cols-2 gap-8 ${n >= 3 ? 'desk:grid-cols-4' : ''}`}>
        {(b.items ?? []).map((s, i) => (
          <div key={i} className="flex flex-col items-center gap-1 text-center">
            <dt className={`order-2 text-base ${tone.p}`}>{t(s.label)}</dt>
            <dd className={`order-1 text-4xl font-semibold tracking-tight ${tone.dark ? 'text-white' : 'text-brand-700'}`}>{t(s.value)}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Initials({ name, dark }: { name: string; dark: boolean }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  return <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${dark ? 'bg-white/15 text-white' : 'bg-brand-100 text-brand-700'}`} aria-hidden>{ini || '•'}</span>;
}

function Testimonials({ b }: { b: TestimonialsBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const items = b.items ?? [];
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <div className={`grid grid-cols-1 gap-6 ${COLS[Math.min(3, Math.max(1, items.length))]}`}>
        {items.map((q, i) => (
          <figure key={i} className={`flex flex-col gap-5 rounded-2xl p-6 ${tone.card}`}>
            {!!q.rating && <p className={tone.dark ? 'text-[#FDB022]' : 'text-[#F79009]'} aria-label={`${q.rating} out of 5 stars`}>{'★'.repeat(Math.min(5, Math.max(0, Math.round(q.rating))))}</p>}
            <blockquote className={`flex-1 text-lg leading-7 ${tone.h}`}>“{t(q.quote)}”</blockquote>
            <figcaption className="flex items-center gap-3">
              {q.avatar ? <img src={q.avatar} alt="" className="h-11 w-11 rounded-full object-cover" /> : <Initials name={q.name} dark={tone.dark} />}
              <span className="flex flex-col text-left">
                <span className={`font-semibold ${tone.h}`}>{t(q.name)}</span>
                {q.role && <span className={`text-sm ${tone.p}`}>{t(q.role)}</span>}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

function Team({ b }: { b: TeamBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <div className={`grid grid-cols-1 gap-8 ${COLS[4]}`}>
        {(b.members ?? []).map((m, i) => (
          <div key={i} className="flex flex-col items-center gap-2 text-center">
            {m.photo
              ? <img src={m.photo} alt="" className="mb-2 h-32 w-32 rounded-full object-cover" />
              : <span className={`mb-2 flex h-32 w-32 items-center justify-center rounded-full text-3xl font-semibold ${tone.dark ? 'bg-white/10 text-white' : 'bg-brand-50 text-brand-700'}`} aria-hidden>{m.name.trim()[0]?.toUpperCase() || '•'}</span>}
            <p className={`text-lg font-semibold ${tone.h}`}>{t(m.name)}</p>
            {m.role && <p className={`text-sm font-medium ${tone.eyebrow}`}>{t(m.role)}</p>}
            {m.bio && <p className={`text-sm leading-6 ${tone.p}`}>{t(m.bio)}</p>}
          </div>
        ))}
      </div>
    </Section>
  );
}

function Logos({ b }: { b: LogosBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const items = (b.items ?? []).filter((l) => l.logo || l.name);
  return (
    <Section bg={b.background}>
      {b.heading && <p className={`mb-8 text-center text-sm font-semibold uppercase tracking-wide ${tone.p}`}>{t(b.heading)}</p>}
      <ul className="flex flex-wrap items-center justify-center gap-x-12 gap-y-8">
        {items.map((l, i) => {
          const inner = l.logo
            ? <img src={l.logo} alt={l.name} className={`h-10 max-w-[160px] object-contain ${tone.dark ? 'brightness-0 invert opacity-80' : 'opacity-70 grayscale hover:grayscale-0 hover:opacity-100'} transition`} />
            : <span className={`text-xl font-semibold ${tone.p}`}>{t(l.name)}</span>;
          return <li key={i}>{l.link ? <SmartLink to={l.link}>{inner}</SmartLink> : inner}</li>;
        })}
      </ul>
    </Section>
  );
}

function Gallery({ b }: { b: GalleryBlock }) {
  const t = useText();
  const { preview } = useCtx();
  const tone = toneOf(b.background);
  const items = (b.items ?? []).filter((g) => g.image || preview);
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <div className={`grid grid-cols-1 gap-4 ${COLS[b.columns ?? 3]}`}>
        {items.map((g, i) => {
          const inner = (
            <figure className="flex flex-col gap-2">
              <Img src={g.image} className="aspect-[4/3] w-full rounded-xl object-cover" />
              {g.caption && <figcaption className={`text-sm ${tone.p}`}>{t(g.caption)}</figcaption>}
            </figure>
          );
          return g.link ? <SmartLink key={i} to={g.link} className="block hover:opacity-90">{inner}</SmartLink> : <div key={i}>{inner}</div>;
        })}
      </div>
    </Section>
  );
}

function Pricing({ b }: { b: PricingBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const plans = b.plans ?? [];
  const ids = plans.map((p) => p.productId ?? 0).filter((n) => n > 0);
  const { data } = useStoreProducts({ ids: ids.join(','), limit: Math.max(1, ids.length) }, ids.length > 0);
  const productOf = (id?: number) => (id ? data?.items.find((x) => x.id === id) : undefined);
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <div className={`grid grid-cols-1 items-stretch gap-6 ${COLS[Math.min(4, Math.max(1, plans.length))]}`}>
        {plans.map((p, i) => {
          const hl = p.highlighted;
          const pt = hl ? TONES.brand : tone;
          return (
            <div key={i} className={`relative flex flex-col gap-5 rounded-2xl p-7 ${hl ? `${TONES.brand.wrap} shadow-xl` : tone.card}`}>
              {hl && <span className="absolute -top-3 left-7 rounded-full bg-accent-500 px-3 py-1 text-xs font-semibold text-white">Most popular</span>}
              <div>
                <p className={`text-lg font-semibold ${pt.h}`}>{t(p.name)}</p>
                {p.description && <p className={`mt-1 text-sm ${pt.p}`}>{t(p.description)}</p>}
              </div>
              <p className={pt.h}><span className="text-4xl font-semibold tracking-tight">{t(p.price) || (productOf(p.productId) ? formatKsh(productOf(p.productId)!.price) : '')}</span>{p.period && <span className={`ml-1 text-sm ${pt.p}`}>{t(p.period)}</span>}</p>
              <ul className={`flex flex-1 flex-col gap-2 text-sm ${pt.p}`}>
                {(p.features ?? '').split('\n').map((f) => f.trim()).filter(Boolean).map((f, j) => (
                  <li key={j} className="flex gap-2"><span className={hl || tone.dark ? 'text-white' : 'text-brand-700'} aria-hidden>✓</span>{t(f)}</li>
                ))}
              </ul>
              <PlanButton label={t(p.buttonLabel)} link={p.buttonLink} productId={p.productId} product={productOf(p.productId)}
                className={`rounded-lg px-4 py-2.5 text-center text-sm font-semibold disabled:opacity-50 ${hl || tone.dark ? 'theme-keep bg-white text-brand-800 hover:bg-brand-50' : 'bg-brand-700 text-white hover:bg-brand-800'}`} />
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/**
 * A pricing plan's button. Linked to a catalogue item it books it (services, stays) or adds it to
 * the cart and opens the cart, so the visitor can pay at checkout; otherwise it's a plain link.
 */
function PlanButton({ label, link, productId, product, className }: { label: string; link: string; productId?: number; product?: ListedProduct; className: string }) {
  const { preview } = useCtx();
  const { add } = useShop();
  const navigate = useNavigate();
  if (productId && product) {
    const booking = bookingLink(product);
    if (booking) return <SmartLink to={booking.to} className={className}>{label || booking.label}</SmartLink>;
    return (
      <button type="button" className={className} disabled={!product.inStock}
        onClick={() => { if (preview) return; add(toShopProduct(product)); navigate('/shopping'); }}>
        {product.inStock ? label || 'Buy now' : 'Sold out'}
      </button>
    );
  }
  if (productId && preview) return <span className={className}>{label || 'Buy now'} (item not found or not active)</span>;
  return label ? <SmartLink to={link} className={className}>{label}</SmartLink> : null;
}

interface FaqGroup { group: string; items: { question: string; answer: string }[] }
let faqRequest: Promise<FaqGroup[]> | null = null;
const fetchFaqs = () => {
  faqRequest ??= (getRequest('faqs') as Promise<FaqGroup[]>).catch((e) => { faqRequest = null; throw e; });
  return faqRequest;
};

function Faq({ b }: { b: FaqBlock }) {
  const t = useText();
  const tone = toneOf(b.background);
  const [help, setHelp] = useState<FaqGroup[] | null>(null);
  useEffect(() => {
    if (b.source !== 'help') return;
    let live = true;
    fetchFaqs().then((g) => live && setHelp(g)).catch(() => live && setHelp([]));
    return () => { live = false; };
  }, [b.source]);
  const items = b.source === 'help'
    ? (help ?? []).filter((g) => !b.group || g.group === b.group).flatMap((g) => g.items)
    : (b.items ?? []).filter((i) => i.question.trim());
  if (b.source === 'help' && help && !items.length) return <PreviewNote>No visible questions{b.group ? ` in “${b.group}”` : ''} yet. Add them in the FAQs tab.</PreviewNote>;
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        {items.map((q, i) => (
          <details key={i} className={`group rounded-xl px-5 py-4 text-left ${tone.card}`}>
            <summary className={`flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium ${tone.h}`}>
              {t(q.question)}
              <span className={`text-xl transition-transform group-open:rotate-45 ${tone.dark ? 'text-white' : 'text-brand-700'}`} aria-hidden>+</span>
            </summary>
            <p className={`mt-3 text-sm leading-6 whitespace-pre-line ${tone.p}`}>{t(q.answer)}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

function Cta({ b }: { b: CtaBlock }) {
  const t = useText();
  const bg = b.background ?? 'brand';
  const tone = toneOf(bg);
  return (
    <Section bg={bg === 'none' ? 'light' : bg}>
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <h2 className={`text-3xl font-semibold tracking-tight ${tone.h}`}>{t(b.heading)}</h2>
        {b.text && <p className={`mt-4 text-lg ${tone.p} whitespace-pre-line`}>{t(b.text)}</p>}
        <Buttons tone={bg === 'none' ? TONES.light : tone} center primary={[b.buttonLabel, b.buttonLink]} secondary={[b.secondaryLabel, b.secondaryLink]} />
      </div>
    </Section>
  );
}

function Video({ b }: { b: VideoBlock }) {
  const tone = toneOf(b.background);
  const src = embedUrl(b.videoUrl ?? '');
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      {src
        ? <div className="mx-auto aspect-video w-full max-w-4xl overflow-hidden rounded-2xl bg-black shadow-lg"><iframe src={src} title={b.heading || 'Video'} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" /></div>
        : <PreviewNote>Paste a YouTube or Vimeo link to show the video.</PreviewNote>}
    </Section>
  );
}

function Contact({ b }: { b: ContactBlockData }) {
  const tone = toneOf(b.background);
  return (
    <Section bg={b.background}>
      <Heading tone={tone} heading={b.heading} text={b.text} align="left" />
      <ContactDetails showDetails={b.showDetails !== false} showForm={b.showForm !== false} />
    </Section>
  );
}

/** Contact details from Settings → Store, and a message form. */
function ContactDetails({ showDetails, showForm }: { showDetails: boolean; showForm: boolean }) {
  const [sent, setSent] = useState(false);
  const store = useStore();
  const submit = (e: FormEvent) => { e.preventDefault(); setSent(true); };
  const cards = [
    ['💬', 'Chat to support', 'Mon–Sat, 8 AM – 8 PM', store.supportEmail],
    ['📞', 'Call us', 'Mon–Fri, 8 AM – 5 PM', store.supportPhone],
    ['📍', 'Visit us', 'Head office', store.address.split('\n').join(', ')],
  ].filter(([, , , v]) => v);
  return (
    <div className="flex flex-wrap gap-8 items-start text-left">
      {showDetails && (
        <div className="flex-[1_1_260px] flex flex-col gap-4">
          {cards.map(([i, t, d, v]) => (
            <div key={t} className={`${cardCls} p-5 flex gap-4`}>
              <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-brand-50 text-lg" aria-hidden>{i}</span>
              <div><p className="font-semibold text-[#101828]">{t}</p><p className="text-sm text-[#475467]">{d}</p><p className="text-sm font-semibold text-brand-700 mt-1 break-words">{v}</p></div>
            </div>
          ))}
        </div>
      )}
      {showForm && (
        <div className={`${cardCls} flex-[2_1_380px] p-6`}>
          {sent ? (
            <div className="py-12 text-center">
              <p className="text-xl font-semibold text-[#101828]">Message sent ✓</p>
              <p className="text-[#475467] mt-2">Thanks for reaching out — we’ll get back to you shortly.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-5">
              <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
                <Field label="Name"><input required className={inputCls} /></Field>
                <Field label="Email"><input required type="email" className={inputCls} /></Field>
              </div>
              <Field label="Order number (optional)"><input className={inputCls} placeholder="ODR-0000000000" /></Field>
              <Field label="Message"><textarea required rows={5} className={inputCls} /></Field>
              <button type="submit" className={btnPrimary}>Send message</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function Spacer({ b }: { b: SpacerBlock }) {
  const h = { sm: 'h-6', md: 'h-12', lg: 'h-24' }[b.size ?? 'md'];
  return <div className={`${h} mx-4 flex items-center`} aria-hidden>{b.line && <hr className="w-full border-[#EAECF0]" />}</div>;
}

// ---------- Shop ----------

let homeRequest: { at: number; p: Promise<HomepageData> } | null = null;
/** The shop data behind the home page (Marketing → Homepage), shared by every shop section on the page. */
function useHomepageData() {
  const [state, setState] = useState<{ data: HomepageData | null; failed: boolean }>({ data: null, failed: false });
  useEffect(() => {
    let live = true;
    if (!homeRequest || Date.now() - homeRequest.at > 60_000) {
      const p = fetchHomepage();
      homeRequest = { at: Date.now(), p };
      p.catch(() => { homeRequest = null; });
    }
    homeRequest.p.then((data) => live && setState({ data, failed: false })).catch(() => live && setState({ data: null, failed: true }));
    return () => { live = false; };
  }, []);
  return state;
}

function Banners() {
  const { data, failed } = useHomepageData();
  if (failed) return <PreviewNote>Couldn’t load the banners.</PreviewNote>;
  if (!data) return <div className="mx-8 mt-6 mb-4 h-[260px] animate-pulse rounded-2xl bg-[#F2F4F7]" aria-hidden />;
  if (!data.banners.length) return <PreviewNote>No active banners. Add them in Marketing → Homepage.</PreviewNote>;
  return <HomeBanners banners={data.banners} />;
}

const SHELF_ICON = { featured: clipboard, trending: chart, popular: heart, brands: sparkles, special: label } as const;
export const SHOP_SECTION_NAMES: Record<ShopBlock['section'], string> = {
  categories: 'Popular Categories',
  hot: 'Hot Deals Today',
  featured: 'Featured Products',
  special: 'Special Offer',
  trending: 'Trending',
  popular: 'Popular Products',
  brands: 'Top Brands',
};

function Shop({ b }: { b: ShopBlock }) {
  const { data, failed } = useHomepageData();
  const t = useText();
  if (failed) return <PreviewNote>Couldn’t load the shop sections.</PreviewNote>;
  if (!data) return <div className="mx-8 my-12 h-40 animate-pulse rounded-2xl bg-[#F2F4F7]" aria-hidden />;
  const s = data.sections.find((x) => x.key === b.section);
  const name = SHOP_SECTION_NAMES[b.section] ?? b.section;
  if (!s) return <PreviewNote>“{name}” has nothing to show right now. It’s switched off or empty in Marketing → Homepage{b.section === 'hot' ? ', or no flash deal is live' : ''}.</PreviewNote>;
  const title = t(b.heading) || s.title;
  switch (s.key) {
    case 'categories': return <Category title={title} categories={s.categories} />;
    case 'hot': return <Hotdeals />;
    case 'special': return <SpecialOfferSection title={title} products={s.products} />;
    default: return <ProductShelf title={title} icon={SHELF_ICON[s.key]} products={s.products} />;
  }
}

function Products({ b }: { b: ProductsBlock }) {
  const t = useText();
  const picked = (b.productIds ?? []).filter((n) => Number.isInteger(n) && n > 0);
  const limit = picked.length ? picked.length : Math.min(48, Math.max(1, b.limit || 8));
  const { data, loading, error } = useStoreProducts(
    picked.length
      ? { ids: picked.join(','), limit }
      : { category: b.category || undefined, sort: b.sort || 'popular', limit, type: b.kind || undefined },
  );
  const tone = toneOf(b.background);
  const all = b.category ? `/category/${b.category}` : '/catalog';
  return (
    <Section bg={b.background}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        {b.heading && <h2 className={`text-2xl font-semibold ${tone.h}`}>{t(b.heading)}</h2>}
        {!picked.length && <SmartLink to={all} className={`text-sm font-semibold ${tone.dark ? 'text-white' : 'text-brand-700'} hover:underline`}>View all →</SmartLink>}
      </div>
      <ProductGrid items={(data?.items ?? []).slice(0, limit)} loading={loading} error={error}
        emptyTitle={b.kind === 'stay' ? 'No rooms or rentals yet' : b.kind === 'service' ? 'No services yet' : 'No products yet'}
        emptyMessage={`Add ${b.kind === 'stay' ? 'stays' : b.kind === 'service' ? 'services' : 'products'} in Products and they show here.`} />
    </Section>
  );
}

function SearchBar({ b }: { b: SearchBlock }) {
  const t = useText();
  const { preview } = useCtx();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const tone = toneOf(b.background ?? 'tint');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (preview || !q.trim()) return;
    navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  };
  const links = (b.links ?? []).filter((l) => l.label.trim());
  return (
    <Section bg={b.background ?? 'tint'}>
      <Heading tone={tone} heading={b.heading} text={b.text} />
      <form role="search" onSubmit={submit} className="mx-auto flex max-w-2xl gap-2 rounded-2xl bg-white p-2 shadow-lg">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(b.placeholder) || 'Search…'} aria-label={t(b.placeholder) || 'Search'}
          className="min-w-0 flex-1 rounded-xl px-4 py-3 text-base text-[#101828] outline-none placeholder:text-[#98A2B3]" />
        <button type="submit" className="rounded-xl bg-brand-700 px-6 py-3 text-base font-semibold text-white hover:bg-brand-800">{t(b.buttonLabel) || 'Search'}</button>
      </form>
      {links.length > 0 && (
        <div className="mx-auto mt-5 flex max-w-2xl flex-wrap items-center justify-center gap-2">
          <span className={`text-sm ${tone.p}`}>Popular:</span>
          {links.map((l, i) => (
            <SmartLink key={i} to={l.link || `/search?q=${encodeURIComponent(l.label)}`} className={`rounded-full px-3 py-1 text-sm font-medium ${tone.dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white text-[#344054] border border-[#EAECF0] hover:border-brand-300'}`}>{t(l.label)}</SmartLink>
          ))}
        </div>
      )}
    </Section>
  );
}
