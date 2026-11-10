import { ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { AiDetails, AiDetailsInput, AiStatus, ProductOption, catalogApi } from '../catalog';
import { Field, Modal, btn, textarea } from '../ui';
import { duration } from './ServiceBooking';

type Dims = { l: number | null; w: number | null; h: number | null } | null;

/** The parts of the form the AI can fill in. */
export interface AiFillable {
  categoryId: number | null;
  subcategory: string;
  brand: string;
  description: string;
  options: ProductOption[];
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  weightKg: number | null;
  dimensionsCm: Dims;
  placements: string[];
  instructions?: string;
  durationMin?: number;
}

/** One row in the dialog; some rows fill more than one field. */
type Row = 'category' | 'brand' | 'description' | 'options' | 'tags' | 'seoTitle' | 'seoDescription' | 'shipping' | 'placements' | 'instructions' | 'durationMin';
const ROWS: { key: Row; label: string }[] = [
  { key: 'category', label: 'Category' },
  { key: 'brand', label: 'Brand' },
  { key: 'description', label: 'Description' },
  { key: 'options', label: 'Variant options' },
  { key: 'tags', label: 'Tags' },
  { key: 'seoTitle', label: 'Search page title' },
  { key: 'seoDescription', label: 'Search meta description' },
  { key: 'shipping', label: 'Shipping size & weight' },
  { key: 'placements', label: 'Homepage sections' },
  { key: 'instructions', label: 'Booking instructions' },
  { key: 'durationMin', label: 'Appointment length' },
];

const dimsText = (d: Dims) => (d ? [d.l, d.w, d.h].map((x) => (x === null ? '?' : x)).join(' × ') + ' cm' : '');
const shippingText = (w: number | null | undefined, d: Dims | undefined) => [w ? `${w} kg` : '', dimsText(d ?? null)].filter(Boolean).join(' · ');
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Whether the draft has something for this row. */
function hasDraft(d: AiDetails, k: Row) {
  switch (k) {
    case 'category': return d.categoryId !== null;
    case 'shipping': return !!d.weightKg || !!d.dimensionsCm;
    case 'options': case 'tags': case 'placements': return d[k].length > 0;
    default: return d[k] !== undefined && d[k] !== '';
  }
}

/** Whether applying this row would overwrite something the user already has. */
function replaces(d: AiDetails, c: AiFillable, k: Row) {
  switch (k) {
    case 'category': return c.categoryId !== null && (c.categoryId !== d.categoryId || (!!c.subcategory && c.subcategory !== d.subcategory));
    case 'shipping': return (c.weightKg !== null || c.dimensionsCm !== null) && !(sameJson(c.weightKg, d.weightKg ?? null) && sameJson(c.dimensionsCm, d.dimensionsCm ?? null));
    case 'options': case 'placements': return c[k].length > 0 && !sameJson(c[k], d[k]);
    case 'tags': return false; // merged, never replaced
    default: { const now = c[k]; return now !== undefined && now !== '' && now !== d[k]; }
  }
}

// Fetched once per page load; the AI settings rarely change mid-session.
let statusCache: Promise<AiStatus> | null = null;
const loadStatus = () => (statusCache ??= catalogApi.aiStatus().catch((e) => { statusCache = null; return { available: false as const, reason: apiErrorMessage(e) }; }));

/**
 * "Generate with AI": drafts the listing — category, brand, copy, variant options,
 * tags, search text, shipping estimates and homepage sections (booking details for
 * services) — from the name and whatever else the form has. Nothing changes until
 * the user picks which suggestions to apply. Prices and the seller stay with the user.
 */
export function ProductAiAssist({ input, current, onApply, canOpenSettings }: {
  /** What the form knows now (without the optional notes typed in the dialog). */
  input: () => Omit<AiDetailsInput, 'notes'>;
  current: AiFillable;
  onApply: (patch: Partial<AiFillable>) => void;
  canOpenSettings: boolean;
}) {
  const [status, setStatus] = useState<AiStatus | null>(null);
  useEffect(() => { void loadStatus().then(setStatus); }, []);
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<AiDetails | null>(null);
  const [picked, setPicked] = useState<Set<Row>>(new Set());

  const base = input();
  const service = base.type === 'service';
  const noun = service ? 'service' : base.type === 'stay' ? 'stay' : 'product';
  const hasName = base.name.trim().length >= 2;

  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const d = await catalogApi.aiDetails({ ...input(), notes: notes.trim() });
      setDraft(d);
      // Pre-tick suggestions with content, except: homepage sections (a merchandising
      // choice), and options or shipping that would overwrite what's already there.
      setPicked(new Set(ROWS.map((r) => r.key).filter((k) =>
        hasDraft(d, k) && k !== 'placements' && !((k === 'options' || k === 'shipping') && replaces(d, current, k)))));
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t generate the details.'));
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    setOpen(true);
    if (!draft) void generate();
  };

  const apply = () => {
    if (!draft) return;
    const p: Partial<AiFillable> = {};
    for (const k of picked) {
      if (k === 'category') { p.categoryId = draft.categoryId; p.subcategory = draft.subcategory; }
      else if (k === 'shipping') { p.weightKg = draft.weightKg ?? null; p.dimensionsCm = draft.dimensionsCm ?? null; }
      else if (k === 'tags') p.tags = [...new Set([...current.tags, ...draft.tags])].slice(0, 30);
      else (p as Record<string, unknown>)[k] = draft[k];
    }
    onApply(p);
    setOpen(false);
  };

  const toggle = (k: Row) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  const preview = (d: AiDetails, k: Row): ReactNode => {
    const chips = (list: string[]) => <div className="mt-1.5 flex flex-wrap gap-1.5">{list.map((t) => <span key={t} className="px-2 py-0.5 rounded-md border border-[#D0D5DD] text-xs text-[#344054]">{t}</span>)}</div>;
    switch (k) {
      case 'category': return <p className="mt-1 text-sm text-[#101828]">{d.category}{d.subcategory && ` › ${d.subcategory}`}</p>;
      case 'options': return <div className="mt-1 flex flex-col gap-0.5">{d.options.map((o) => <p key={o.name} className="text-sm text-[#101828]"><b className="font-medium">{o.name}:</b> {o.values.join(', ')}</p>)}<p className="text-xs text-[#667085]">Set each variant’s price and stock after applying.</p></div>;
      case 'tags': case 'placements': return chips(d[k]);
      case 'shipping': return <p className="mt-1 text-sm text-[#101828]">{shippingText(d.weightKg, d.dimensionsCm)} <span className="text-xs text-[#B54708]">estimate — check before saving</span></p>;
      case 'durationMin': return <p className="mt-1 text-sm text-[#101828]">{duration(d.durationMin!)}</p>;
      default: return <p className="mt-1 whitespace-pre-line text-sm text-[#101828]">{d[k] as string}</p>;
    }
  };

  if (status && !status.available) {
    return (
      <p className="flex flex-wrap items-center gap-1.5 text-xs text-[#667085]">
        <Sparkles size={14} className="text-[#98A2B3]" /> Generate with AI is unavailable: {status.reason}
        {canOpenSettings && <Link to="/settings?tab=ai" className="font-semibold text-brand-700 hover:underline">Set up AI</Link>}
      </p>
    );
  }

  const rows = draft ? ROWS.filter((r) => hasDraft(draft, r.key)) : [];

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={start}
          disabled={!status || !hasName}
          title={!hasName ? `Enter the ${noun} name first` : undefined}
          className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-[#D9D6FE] bg-[#F4F3FF] text-sm font-semibold text-[#5925DC] hover:bg-[#EBE9FE] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Sparkles size={16} /> Fill in with AI
        </button>
        <span className="text-xs text-[#667085]">{hasName ? 'Suggests the category, brand, description, options, tags, search text and more. You review before anything changes.' : `Enter the ${noun} name to use AI.`}</span>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        width="max-w-2xl"
        title="Fill in with AI"
        description={`For “${base.name.trim()}”. Tick the suggestions you want, then apply. Prices and the seller stay as you set them.`}
        footer={(
          <>
            <button type="button" className={btn.secondary} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className={btn.primary} onClick={apply} disabled={busy || !draft || picked.size === 0}>
              Apply {picked.size ? `${picked.size} suggestion${picked.size === 1 ? '' : 's'}` : ''}
            </button>
          </>
        )}
      >
        <div className="flex flex-col gap-4">
          <Field label="Key facts (optional)" hint="The AI only states facts you give it. Add sizes, colours or storage options, what’s included, warranty, who performs it…">
            <textarea
              rows={2}
              className={textarea + ' resize-y'}
              value={notes}
              maxLength={1500}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={service ? 'e.g. Includes wash and blow-dry. Done by a senior stylist. 30 or 60 minute sessions.' : noun === 'stay' ? 'e.g. 2 bedrooms, sleeps 4, 10 minutes from Yaya Centre, rooftop pool, fast Wi-Fi' : 'e.g. 128GB or 256GB, Black or Blue, 5000mAh battery, 12-month warranty'}
            />
          </Field>
          <div className="flex items-center gap-3">
            <button type="button" className={btn.secondary + ' h-9'} onClick={() => void generate()} disabled={busy}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} {busy ? 'Writing…' : draft ? 'Regenerate' : 'Generate'}
            </button>
            {draft && !busy && <span className="text-xs text-[#667085]">{draft.provider} · {draft.model}</span>}
          </div>

          {error && <p className="text-sm text-[#B42318]" role="alert">{error}</p>}
          {busy && !draft && <p className="flex items-center gap-2 text-sm text-[#475467]"><Loader2 size={16} className="animate-spin" /> Writing suggestions… this can take a minute or two with larger models.</p>}

          {draft && (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#667085]">{picked.size} of {rows.length} selected</span>
                <span className="flex gap-3">
                  <button type="button" className="font-semibold text-brand-700 hover:underline" onClick={() => setPicked(new Set(rows.map((r) => r.key)))}>Select all</button>
                  <button type="button" className="font-semibold text-[#475467] hover:underline" onClick={() => setPicked(new Set())}>Clear</button>
                </span>
              </div>
              <ul className={`flex flex-col divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0] ${busy ? 'opacity-50' : ''}`}>
                {rows.map(({ key: k, label }) => (
                  <li key={k} className="flex gap-3 p-3">
                    <input type="checkbox" className="mt-1 w-4 h-4 accent-brand-700" checked={picked.has(k)} onChange={() => toggle(k)} aria-label={`Use the suggested ${label.toLowerCase()}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#344054]">
                        {label}
                        {replaces(draft, current, k) && <span className="ml-2 text-xs font-normal text-[#B54708]">replaces what you have</span>}
                        {k === 'tags' && current.tags.length > 0 && <span className="ml-2 text-xs font-normal text-[#667085]">added to your tags</span>}
                        {k === 'placements' && <span className="ml-2 text-xs font-normal text-[#667085]">optional — your call</span>}
                      </p>
                      {preview(draft, k)}
                    </div>
                  </li>
                ))}
              </ul>
              {draft.categoryId === null && <p className="text-xs text-[#667085]">None of your categories fits this {noun}. Pick one yourself, or add a new category.</p>}
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
