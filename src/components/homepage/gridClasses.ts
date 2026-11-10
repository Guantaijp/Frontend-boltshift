/**
 * Shared responsive grid for homepage card shelves (categories, hot deals, product shelves).
 * Columns auto-fill at >=130px each, so the row never overflows: 2 cols on a 320px phone,
 * 3 on ~480px, and up to 8 on desktop — no fixed per-breakpoint column counts.
 */
export const shelfGrid =
  'grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3 tab:gap-4 px-2 tab:px-4 my-8'

/** Outer section spacing: tighter on phones so two cards fit side by side. */
export const shelfSection = 'mx-2 tab:mx-4 my-12'

/** Card wrapper: fills its grid cell instead of a fixed 135–160px width. */
export const shelfTile =
  'w-full min-w-0 hover:bg-gradient-to-r from-brand-200 to-brand-500 p-0.5 hover:rounded-2xl border border-[#eaecf0] rounded-xl'
