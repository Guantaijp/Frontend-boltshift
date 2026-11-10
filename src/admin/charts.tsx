import { MouseEvent, useRef, useState } from 'react';

// Single-series charts in the brand hue. Text uses ink tokens, never the series color.
const INK = '#475467';
const MUTED = '#98A2B3';
const GRID = '#F2F4F7';
const SERIES = 'rgb(var(--brand-600))';

export interface Point { label: string; value: number }

function niceMax(v: number) {
  if (!(v > 0)) return 1; // all zeros: draw a flat line at the bottom
  const pow = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / pow) * pow;
}

export function TableToggle({ showTable, onToggle }: { showTable: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} className="text-xs font-semibold text-brand-700 hover:text-brand-800">
      {showTable ? 'View as chart' : 'View as table'}
    </button>
  );
}

function DataTable({ data, format, valueLabel }: { data: Point[]; format: (n: number) => string; valueLabel: string }) {
  return (
    <div className="max-h-72 overflow-y-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-[#475467] border-b border-[#EAECF0]"><tr><th className="py-2">Label</th><th className="py-2 text-right">{valueLabel}</th></tr></thead>
        <tbody className="divide-y divide-[#EAECF0]">
          {data.map((d, i) => <tr key={`${d.label}-${i}`}><td className="py-2 text-[#344054]">{d.label}</td><td className="py-2 text-right font-medium text-[#101828]">{format(d.value)}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}

/** Area/line chart with crosshair + tooltip on hover (and keyboard focus). */
export function AreaChart({ data, format, formatAxis, showTable, valueLabel = 'Value', height = 260 }: {
  data: Point[]; format: (n: number) => string; formatAxis: (n: number) => string; showTable: boolean; valueLabel?: string; height?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  if (showTable) return <DataTable data={data} format={format} valueLabel={valueLabel} />;

  const W = 720, H = height, padL = 56, padR = 16, padT = 16, padB = 28;
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  if (!data.length) return <p className="py-14 text-center text-sm text-[#667085]">No data for this period.</p>;
  const x = (i: number) => padL + (data.length === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (data.length - 1));
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.value)}`).join(' ');
  const area = `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelStep = Math.max(1, Math.ceil(data.length / 8));

  const onMove = (e: MouseEvent<SVGSVGElement>) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - padL) / (W - padL - padR)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  const h = hover !== null ? data[hover] : null;
  const tipLeft = hover !== null ? (x(hover) / W) * 100 : 0;

  return (
    <div className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto outline-none"
        role="img"
        aria-label={`${valueLabel}, ${data[0].label} to ${data[data.length - 1].label}`}
        tabIndex={0}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setHover((v) => Math.min(data.length - 1, (v ?? -1) + 1));
          if (e.key === 'ArrowLeft') setHover((v) => Math.max(0, (v ?? data.length) - 1));
        }}
        onBlur={() => setHover(null)}
      >
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SERIES} stopOpacity={0.18} />
            <stop offset="100%" stopColor={SERIES} stopOpacity={0} />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
            <text x={padL - 10} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill={MUTED}>{formatAxis(t)}</text>
          </g>
        ))}
        {data.map((d, i) => (i % labelStep === 0 || i === data.length - 1) && (i === data.length - 1 || data.length - 1 - i >= labelStep / 2) && (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill={MUTED}>{d.label}</text>
        ))}
        <path d={area} fill="url(#areaFill)" />
        <path d={line} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={y(0)} stroke="#D0D5DD" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(data[hover].value)} r={5} fill={SERIES} stroke="#fff" strokeWidth={2} />
          </g>
        )}
        {/* last-point direct label */}
        <circle cx={x(data.length - 1)} cy={y(data[data.length - 1].value)} r={4} fill={SERIES} stroke="#fff" strokeWidth={2} />
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-lg border border-[#EAECF0] bg-white px-3 py-2 shadow-lg text-xs whitespace-nowrap"
          style={{ left: `clamp(70px, ${tipLeft}%, calc(100% - 70px))` }}
        >
          <p className="text-[#667085]">{h.label}</p>
          <p className="text-sm font-semibold text-[#101828]">{format(h.value)}</p>
        </div>
      )}
    </div>
  );
}

/** Horizontal bars, sorted, with value labels and per-bar hover. */
export function BarList({ data, format, showTable, valueLabel = 'Value', shareOf = 'total' }: {
  data: Point[]; format: (n: number) => string; showTable: boolean; valueLabel?: string;
  /** Hover text: "12.5% of {shareOf}". */
  shareOf?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  if (!data.length) return <p className="py-10 text-center text-sm text-[#667085]">No sales in this period.</p>;
  if (showTable) return <DataTable data={data} format={format} valueLabel={valueLabel} />;
  const max = Math.max(...data.map((d) => d.value)) || 1;
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ul className="flex flex-col gap-3" aria-label={valueLabel}>
      {data.map((d, i) => (
        <li
          key={`${d.label}-${i}`}
          className="relative flex flex-col gap-1.5 rounded-md -mx-2 px-2 py-1 hover:bg-[#F9FAFB]"
          onMouseEnter={() => setHover(i)}
          onMouseLeave={() => setHover(null)}
        >
          <div className="flex justify-between gap-3 text-sm">
            <span className="text-[#344054] font-medium">{d.label}</span>
            <span className="text-[#101828] font-semibold tabular-nums">{format(d.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-[#F2F4F7] overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${(d.value / max) * 100}%`, background: SERIES, opacity: hover === null || hover === i ? 1 : 0.45 }} />
          </div>
          {hover === i && (
            <span className="absolute right-2 -top-6 rounded-md bg-[#101828] px-2 py-1 text-[11px] text-white whitespace-nowrap">
              {total ? ((d.value / total) * 100).toFixed(1) : '0'}% of {shareOf}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Tiny trend line for KPI tiles (decorative; the number carries the meaning). */
export function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  const W = 96, H = 32;
  const min = Math.min(...values), max = Math.max(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${H - 2 - ((v - min) / (max - min || 1)) * (H - 4)}`).join(' ');
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <polyline points={pts} fill="none" stroke={up ? '#17B26A' : '#F04438'} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export { INK };
