import { Fragment, ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * The small Markdown dialect used for content pages (Admin → Content). Rendered as React
 * elements — never as HTML — so page text can't inject markup or scripts.
 *
 *   ## Section heading            (### for a smaller one; add {#anchor} to fix its link id)
 *   - bullet / 1. numbered item
 *   > highlighted note
 *   | Table | Header |            (second row | --- | --- |)
 *   **bold**, *italic*, [link text](/path or https://… or mailto:…)
 *   {{storeName}} {{supportEmail}} {{supportPhone}} {{address}}  (from Settings → Store)
 *
 * Blank lines separate paragraphs; a single line break stays a line break.
 */

export type MarkdownVars = Record<string, string>;

export interface RenderOptions {
  vars?: MarkdownVars;
  /** Admin preview: open same-site links on the storefront in a new tab instead of routing. */
  internalHref?: (path: string) => string;
}

export const headingId = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60) || 'section';

const HEADING = /^(#{2,3})\s+(.+?)(?:\s+\{#([a-z0-9-]+)\})?\s*$/;

const fillVars = (src: string, vars: MarkdownVars = {}) =>
  src.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => (k in vars ? vars[k] : m));

/** The ## headings, for an "On this page" menu. */
export function markdownHeadings(src: string, vars?: MarkdownVars) {
  return fillVars(src, vars)
    .split('\n')
    .map((l) => HEADING.exec(l))
    .filter((m): m is RegExpExecArray => !!m && m[1] === '##')
    .map((m) => ({ id: m[3] ?? headingId(m[2]), title: m[2] }));
}

// ---------- inline ----------

const SAFE_HREF = /^(\/(?![/\\])|#|https?:\/\/|mailto:|tel:)/i;
const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*\s][^*]*?)\*/g;

function inline(text: string, opts: RenderOptions, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    const key = `${keyBase}-${i++}`;
    if (m[1] !== undefined) out.push(<strong key={key} className="font-semibold text-[#101828]">{inline(m[1], opts, key)}</strong>);
    else if (m[4] !== undefined) out.push(<em key={key}>{m[4]}</em>);
    else out.push(<MdLink key={key} href={m[3]} opts={opts}>{m[2]}</MdLink>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function MdLink({ href, opts, children }: { href: string; opts: RenderOptions; children: ReactNode }) {
  if (!SAFE_HREF.test(href)) return <>{children}</>;
  if (href.startsWith('/')) {
    return opts.internalHref
      ? <a href={opts.internalHref(href)} target="_blank" rel="noreferrer">{children}</a>
      : <Link to={href}>{children}</Link>;
  }
  if (/^https?:/i.test(href)) return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
  return <a href={href}>{children}</a>;
}

/** Text with single line breaks kept. */
const lines = (text: string, opts: RenderOptions, key: string) =>
  text.split('\n').map((l, i, all) => (
    <Fragment key={i}>{inline(l, opts, `${key}-${i}`)}{i < all.length - 1 && <br />}</Fragment>
  ));

// ---------- blocks ----------

const cells = (row: string) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const isTableSep = (row: string) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/.test(row.trim());

export function renderMarkdown(src: string, opts: RenderOptions = {}): ReactNode[] {
  const rows = fillVars(src, opts.vars).replace(/\r\n/g, '\n').split('\n');
  const out: ReactNode[] = [];
  let i = 0;
  const key = () => `b${out.length}`;

  while (i < rows.length) {
    const row = rows[i];
    if (!row.trim()) { i++; continue; }

    const h = HEADING.exec(row);
    if (h) {
      const k = key();
      out.push(h[1] === '##'
        ? <h2 key={k} id={h[3] ?? headingId(h[2])}>{inline(h[2], opts, k)}</h2>
        : <h3 key={k}>{inline(h[2], opts, k)}</h3>);
      i++;
      continue;
    }

    // Bullets / numbered list
    const listItem = /^\s*([-*]|\d+\.)\s+(.*)$/;
    if (listItem.test(row)) {
      const ordered = /^\s*\d+\./.test(row);
      const items: string[] = [];
      while (i < rows.length && listItem.test(rows[i]) && /^\s*\d+\./.test(rows[i]) === ordered) {
        items.push(listItem.exec(rows[i])![2]);
        i++;
      }
      const k = key();
      const lis = items.map((t, j) => <li key={j}>{inline(t, opts, `${k}-${j}`)}</li>);
      out.push(ordered ? <ol key={k}>{lis}</ol> : <ul key={k}>{lis}</ul>);
      continue;
    }

    // Note
    if (row.startsWith('>')) {
      const text: string[] = [];
      while (i < rows.length && rows[i].startsWith('>')) text.push(rows[i++].replace(/^>\s?/, ''));
      const k = key();
      out.push(<blockquote key={k} className="rounded-xl border border-brand-100 bg-brand-50 px-5 py-4 text-[#344054]">{lines(text.join('\n'), opts, k)}</blockquote>);
      continue;
    }

    // Table
    if (row.trim().startsWith('|') && i + 1 < rows.length && isTableSep(rows[i + 1])) {
      const head = cells(row);
      i += 2;
      const body: string[][] = [];
      while (i < rows.length && rows[i].trim().startsWith('|')) body.push(cells(rows[i++]));
      const k = key();
      out.push(
        <div key={k} className="overflow-x-auto">
          <table className="w-full text-sm border border-[#EAECF0] rounded-lg">
            <thead className="bg-[#F9FAFB] text-left text-[#475467]"><tr>{head.map((c, j) => <th key={j} className="p-3 font-medium">{inline(c, opts, `${k}-h${j}`)}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#EAECF0] text-[#101828]">
              {body.map((r, ri) => <tr key={ri}>{head.map((_, j) => <td key={j} className="p-3">{inline(r[j] ?? '', opts, `${k}-${ri}-${j}`)}</td>)}</tr>)}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Paragraph: runs until a blank line or another block starts.
    const para: string[] = [];
    while (
      i < rows.length && rows[i].trim() && !HEADING.test(rows[i]) && !listItem.test(rows[i]) && !rows[i].startsWith('>') &&
      !(rows[i].trim().startsWith('|') && i + 1 < rows.length && isTableSep(rows[i + 1]))
    ) para.push(rows[i++]);
    const k = key();
    out.push(<p key={k}>{lines(para.join('\n'), opts, k)}</p>);
  }
  return out;
}

/** Shared typography for rendered pages (storefront and admin preview). */
export const proseCls =
  'flex flex-col gap-4 text-base leading-7 text-[#475467] [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#101828] [&_h2]:mt-6 [&_h2]:scroll-mt-24 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#101828] [&_h3]:mt-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-brand-700 [&_a]:font-semibold hover:[&_a]:underline';
