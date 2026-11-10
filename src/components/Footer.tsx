import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { StoreLogo } from './common/StoreLogo';
import { DEFAULT_FOOTER, SOCIAL_PLATFORMS, type FooterConfig, type SocialLinks, type StoreInfo, useStore } from '../config/store';
import { useTheme } from '../config/theme';
import { SOCIAL_ICONS } from './socialIcons';

/** What the footer needs; the admin passes its unsaved form here for a live preview. */
export type FooterInfo = Pick<StoreInfo, 'storeName' | 'logo' | 'supportEmail' | 'supportPhone' | 'address' | 'footerText'> & {
  socialLinks: SocialLinks;
  footer: FooterConfig;
};

const muted = 'text-[#475467] hover:text-brand-700 transition-colors';

/** Same-site paths use the router; web, mailto: and tel: links are plain anchors. In preview, nothing navigates. */
function FooterLink({ url, children, className, preview }: { url: string; children: ReactNode; className?: string; preview?: boolean }) {
  if (preview) return <a href={url} onClick={(e) => e.preventDefault()} className={className}>{children}</a>;
  if (url.startsWith('/')) return <Link to={url} className={className}>{children}</Link>;
  const external = /^https?:/.test(url);
  return <a href={url} className={className} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
}

function Brand({ info, size = 'lg' }: { info: FooterInfo; size?: 'lg' | 'sm' }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <StoreLogo className={size === 'lg' ? 'w-12 h-12' : 'w-8 h-8'} />
      <span className={`${size === 'lg' ? 'text-2xl' : 'text-lg'} font-bold tracking-tight text-brand-700 truncate`}>{info.storeName}</span>
    </div>
  );
}

function Contact({ info, className = '' }: { info: FooterInfo; className?: string }) {
  if (!info.footer.showContact || (!info.supportEmail && !info.supportPhone && !info.address)) return null;
  return (
    <div className={`flex flex-col gap-0.5 text-sm text-[#475467] ${className}`}>
      {info.supportEmail && <a href={`mailto:${info.supportEmail}`} className={muted}>{info.supportEmail}</a>}
      {info.supportPhone && <a href={`tel:${info.supportPhone.replace(/\s/g, '')}`} className={muted}>{info.supportPhone}</a>}
      {info.address && <span className="whitespace-pre-line">{info.address}</span>}
    </div>
  );
}

function Socials({ info, preview, className = '' }: { info: FooterInfo; preview?: boolean; className?: string }) {
  const socials = SOCIAL_PLATFORMS.flatMap((p) => (info.socialLinks?.[p] ? [[p, info.socialLinks[p]!] as const] : []));
  if (!socials.length) return null;
  return (
    <div className={`flex items-center flex-wrap gap-5 ${className}`}>
      {socials.map(([p, url]) => (
        <a
          key={p} href={url} aria-label={SOCIAL_ICONS[p].label} title={SOCIAL_ICONS[p].label}
          className="text-[#98A2B3] hover:text-brand-700 transition-colors"
          {...(preview ? { onClick: (e: MouseEvent) => e.preventDefault() } : { target: '_blank', rel: 'noopener noreferrer' })}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {SOCIAL_ICONS[p].paths.map((d, i) => <path key={i} d={d} />)}
          </svg>
        </a>
      ))}
    </div>
  );
}

function Copyright({ info, className = '' }: { info: FooterInfo; className?: string }) {
  return (
    <div className={`flex flex-col gap-1 text-xs text-[#475467] ${className}`}>
      <p>© {new Date().getFullYear()} {info.storeName}. All rights reserved.</p>
      {info.footerText && <p className="whitespace-pre-line">{info.footerText}</p>}
    </div>
  );
}

const allLinks = (f: FooterConfig) => f.columns.flatMap((c) => c.links);

/** The storefront footer in the layout chosen in Admin → Settings → Store → Footer. */
export function FooterView({ info, preview }: { info: FooterInfo; preview?: boolean }) {
  const f = info.footer ?? DEFAULT_FOOTER;
  const links = allLinks(f);

  if (f.layout === 'minimal') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#EAECF0]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Brand info={info} size="sm" />
          <Copyright info={info} />
        </div>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {links.map((l, i) => <FooterLink key={i} url={l.url} preview={preview} className={muted}>{l.label}</FooterLink>)}
        </nav>
        <Socials info={info} preview={preview} />
      </div>
    );
  }

  if (f.layout === 'centered') {
    return (
      <div className="flex flex-col items-center gap-6 pt-8 border-t border-[#EAECF0] text-center">
        <Brand info={info} />
        {f.tagline && <p className="max-w-xl text-sm text-[#475467]">{f.tagline}</p>}
        <nav className="flex flex-wrap justify-center gap-x-8 gap-y-3 text-base font-medium">
          {links.map((l, i) => <FooterLink key={i} url={l.url} preview={preview} className={muted}>{l.label}</FooterLink>)}
        </nav>
        <Contact info={info} className="items-center" />
        <Socials info={info} preview={preview} className="justify-center" />
        <Copyright info={info} className="items-center pt-4 border-t border-[#EAECF0] self-stretch" />
      </div>
    );
  }

  if (f.layout === 'columns') {
    return (
      <div className="flex flex-col gap-10 pt-10 border-t border-[#EAECF0]">
        <div className="grid gap-10 grid-cols-1 tab:grid-cols-[minmax(220px,1.4fr)_repeat(auto-fit,minmax(140px,1fr))]">
          <div className="flex flex-col gap-4">
            <Brand info={info} />
            {f.tagline && <p className="max-w-xs text-sm text-[#475467]">{f.tagline}</p>}
            <Contact info={info} />
          </div>
          {f.columns.map((c, i) => (
            <div key={i} className="flex flex-col gap-3">
              {c.title && <h4 className="text-sm font-semibold text-[#101828]">{c.title}</h4>}
              <ul className="flex flex-col gap-2.5 text-sm">
                {c.links.map((l, j) => <li key={j}><FooterLink url={l.url} preview={preview} className={muted}>{l.label}</FooterLink></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#EAECF0]">
          <Copyright info={info} />
          <Socials info={info} preview={preview} />
        </div>
      </div>
    );
  }

  // simple
  return (
    <div className="flex flex-col gap-8 pt-6 border-t border-[#EAECF0]">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <Brand info={info} />
          <Contact info={info} className="text-xs" />
        </div>
        {f.tagline && <p className="max-w-sm text-sm text-[#475467]">{f.tagline}</p>}
      </div>
      <nav className="flex flex-wrap justify-between gap-x-8 gap-y-3 text-base font-medium">
        {links.map((l, i) => <FooterLink key={i} url={l.url} preview={preview} className={muted}>{l.label}</FooterLink>)}
      </nav>
      <Socials info={info} preview={preview} className="justify-center" />
      <Copyright info={info} className="items-center text-center pt-4 border-t border-[#EAECF0]" />
    </div>
  );
}

function Footer() {
  const store = useStore();
  // Admin → Content → Theme → Layout.
  const width = useTheme().footerWidth ?? 'site';
  if (width === 'site')
    return (
      <div className="mx-4 xs:mx-2 sm:mx-2 self-stretch px-4 pb-12 bg-white">
        <FooterView info={store} />
      </div>
    );
  return (
    <div className="bleed self-stretch bg-white px-4 pb-12 tab:px-8">
      <div className={width === 'full' ? 'site-inner' : 'w-full'}>
        <FooterView info={store} />
      </div>
    </div>
  );
}
export default Footer;
