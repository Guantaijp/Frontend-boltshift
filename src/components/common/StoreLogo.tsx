import { useId } from 'react';
import { useStore } from '../../config/store';
import { useTheme } from '../../config/theme';

/**
 * The store logo, in the theme (Admin → Content → Theme):
 * - no uploaded logo: the built-in logo drawn in the main colour;
 * - uploaded logo + "Theme colour": the logo's shape filled with the main colour (best for transparent PNG/SVG);
 * - uploaded logo + "Original colours": the image as uploaded.
 * `src` overrides the uploaded logo (e.g. Settings previewing an unsaved upload).
 */
export function StoreLogo({ className = 'h-10 w-10', alt = '', src, tint }: { className?: string; alt?: string; src?: string; tint?: boolean }) {
  const store = useStore();
  const theme = useTheme();
  const id = useId().replace(/:/g, '');
  const logo = src ?? store.logo;

  if (!logo) {
    return (
      <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className={`shrink-0 ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
        <defs>
          <linearGradient id={`lg${id}`} x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop style={{ stopColor: 'rgb(var(--brand-400))' }} />
            <stop offset="1" style={{ stopColor: 'rgb(var(--brand-700))' }} />
          </linearGradient>
        </defs>
        <rect width="44" height="44" rx="12" fill={`url(#lg${id})`} />
        <path d="M16.5 16V14.5a5.5 5.5 0 0 1 11 0V16" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="10" y="15" width="24" height="21" rx="4.5" fill="#FFFFFF" />
        <g style={{ stroke: 'rgb(var(--brand-700))' }} strokeWidth="2.2" strokeLinecap="round">
          <path d="M16 21v10M20 21v10M24 21v10M28 21v10" />
          <path d="M13.5 29.5L30.5 22.5" />
        </g>
      </svg>
    );
  }

  if (tint ?? theme.logo === 'tint') {
    const mask = `url("${logo.replace(/"/g, '%22')}") center / contain no-repeat`;
    return (
      <span role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}
        className={`theme-keep inline-block shrink-0 bg-brand-700 ${className}`} style={{ mask, WebkitMask: mask }} />
    );
  }

  return <img src={logo} alt={alt} className={`shrink-0 object-contain ${className}`} />;
}
