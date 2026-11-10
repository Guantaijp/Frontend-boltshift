/** Builds a CSV from rows and triggers a browser download. */
export type CsvColumn<T> = [header: string, value: (row: T) => string | number | undefined | null];

const escape = (v: string | number | undefined | null) => {
  const s = v === undefined || v === null ? '' : String(v);
  // Quote fields with separators/quotes/newlines; neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function downloadCsv<T>(filename: string, rows: T[], columns: CsvColumn<T>[]) {
  const lines = [columns.map(([h]) => escape(h)).join(','), ...rows.map((r) => columns.map(([, get]) => escape(get(r))).join(','))];
  // BOM so Excel opens UTF-8 (KSh, ’, é) correctly.
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const dateStamp = () => new Date().toISOString().slice(0, 10);

/**
 * Parses CSV text (RFC 4180: quoted fields, "" escapes, CRLF or LF) into objects keyed
 * by the header row. Undoes the formula-injection prefix `downloadCsv` adds, so an
 * exported file can be edited and imported again. Blank lines are skipped.
 */
export function parseCsv(text: string): Record<string, string>[] {
  const src = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }

  const unprefix = (s: string) => (/^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s);
  const [header, ...body] = rows.filter((r) => r.some((v) => v.trim() !== ''));
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, unprefix((r[i] ?? '').trim())])));
}
