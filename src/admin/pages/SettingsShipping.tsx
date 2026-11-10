import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { KENYA_COUNTIES, ShippingConfig, ShippingMethod, shippingFee } from '../../config/shipping';
import { currencySymbol, formatMoney, loadStore } from '../../config/store';
import { ShippingSettingsAdmin, shippingApi } from '../settings';
import { Toggle, btn, input } from '../ui';
import { Row } from './SettingsPayments';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
type Errors = Record<string, string>;

/** Turns a typed amount into a number ('' → null for optional fields). */
const num = (v: string) => (v === '' ? null : Number(v));
const amount = (v: string) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');

function validate(c: ShippingConfig): Errors {
  const e: Errors = {};
  const names = new Map<string, number>();
  c.methods.forEach((m) => names.set(m.name.trim().toLowerCase(), (names.get(m.name.trim().toLowerCase()) ?? 0) + 1));
  c.methods.forEach((m) => {
    if (!m.name.trim()) e[`${m.id}.name`] = 'Name required';
    else if ((names.get(m.name.trim().toLowerCase()) ?? 0) > 1) e[`${m.id}.name`] = 'Duplicate name';
    if (!Number.isFinite(m.price) || m.price < 0) e[`${m.id}.price`] = 'Enter 0 or more';
    if (m.freeOver !== null && !(m.freeOver >= 0)) e[`${m.id}.freeOver`] = 'Enter 0 or more';
  });
  if (!c.methods.length) e.methods = 'Add at least one delivery method.';
  else if (!c.methods.some((m) => m.enabled)) e.methods = 'Turn on at least one method, or customers can’t check out.';
  c.surcharges.forEach((s) => { if (!(s.extra >= 0)) e[`county.${s.county}`] = 'Enter 0 or more'; });
  if (!(c.otherCountiesExtra >= 0)) e.other = 'Enter 0 or more';
  return e;
}

/** State for Settings → Shipping: loaded from and saved to the server. */
export function useShippingSettings() {
  const [view, setView] = useState<ShippingSettingsAdmin | null>(null);
  const [form, setForm] = useState<ShippingConfig | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const apply = useCallback((v: ShippingSettingsAdmin) => { setView(v); setForm(v.config); setErrors({}); }, []);
  const load = useCallback(() => {
    setLoadError(null);
    shippingApi.get().then(apply).catch((e) => setLoadError(apiErrorMessage(e, 'Couldn’t load shipping settings.')));
  }, [apply]);
  useEffect(load, [load]);

  const dirty = !!form && !!view && !same(form, view.config);

  const save = async () => {
    if (!dirty || !form) return;
    const e = validate(form);
    if (Object.keys(e).length) { setErrors(e); throw new Error(e.methods ?? 'Fix the highlighted shipping fields before saving.'); }
    try {
      apply(await shippingApi.save(form));
      void loadStore(); // checkout picks up the new methods
    } catch (err) {
      throw new Error(apiErrorMessage(err, 'Couldn’t save shipping settings.'));
    }
  };
  const discard = () => { if (view) { setForm(view.config); setErrors({}); } };
  const update = (fn: (c: ShippingConfig) => ShippingConfig) => setForm((c) => (c ? fn(c) : c));

  return { view, form, errors, setErrors, loadError, load, dirty, save, discard, update };
}

export type ShippingSettingsState = ReturnType<typeof useShippingSettings>;

const small = input + ' h-9';

export function ShippingTab({ s, editable }: { s: ShippingSettingsState; editable: boolean }) {
  const { form, view, errors, update, setErrors } = s;
  const [addCounty, setAddCounty] = useState('');
  const [preview, setPreview] = useState({ method: '', county: 'Mombasa', subtotal: '5000' });

  const listed = useMemo(() => new Set(form?.surcharges.map((x) => x.county)), [form]);

  if (!form || !view) {
    return (
      <div className="py-16 flex flex-col items-center gap-3 text-sm text-[#475467]">
        {s.loadError ? (
          <>
            <p className="flex items-center gap-2 text-[#B42318]"><AlertTriangle size={16} /> {s.loadError}</p>
            <button type="button" className={btn.secondary} onClick={s.load}>Try again</button>
          </>
        ) : <p className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading shipping settings…</p>}
      </div>
    );
  }

  const sym = currencySymbol();
  const clearErr = (...keys: string[]) => setErrors((e) => { const n = { ...e }; keys.forEach((k) => delete n[k]); delete n.methods; return n; });
  const upd = (id: string, p: Partial<ShippingMethod>) => {
    update((c) => ({ ...c, methods: c.methods.map((m) => (m.id === id ? { ...m, ...p } : m)) }));
    clearErr(...Object.keys(p).map((k) => `${id}.${k}`));
  };
  const move = (i: number, d: -1 | 1) => update((c) => {
    const methods = [...c.methods];
    [methods[i], methods[i + d]] = [methods[i + d], methods[i]];
    return { ...c, methods };
  });
  const addMethod = () => update((c) => ({
    ...c,
    methods: [...c.methods, { id: `m${Date.now().toString(36)}`, name: '', time: '', price: 0, freeOver: null, enabled: false, countySurcharge: true }],
  }));
  const remaining = KENYA_COUNTIES.filter((c) => !listed.has(c));

  const enabled = form.methods.filter((m) => m.enabled);
  const pMethod = enabled.find((m) => m.id === preview.method) ?? enabled[0];
  const q = pMethod ? shippingFee(form, pMethod.id, preview.county, Number(preview.subtotal) || 0) : null;

  return (
    <>
      <Row title="Delivery methods" description="Options customers choose from at checkout, in this order. A method’s price is waived when the order subtotal reaches “Free over”.">
        <ul className="flex flex-col gap-3">
          {form.methods.map((m, i) => (
            <li key={m.id} className={`rounded-lg border p-3 flex flex-col gap-3 ${m.enabled ? 'border-[#EAECF0] bg-white' : 'border-dashed border-[#D0D5DD] bg-[#F9FAFB]'}`}>
              <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(130px,1fr))]">
                <label className="flex flex-col gap-1 col-span-full sm:col-span-1 min-w-0">
                  <span className="text-xs font-medium text-[#475467]">Method</span>
                  <input className={small} value={m.name} maxLength={40} placeholder="e.g. Express Shipping" onChange={(e) => upd(m.id, { name: e.target.value })} aria-invalid={!!errors[`${m.id}.name`]} />
                  {errors[`${m.id}.name`] && <span className="text-xs text-[#D92D20]">{errors[`${m.id}.name`]}</span>}
                </label>
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-medium text-[#475467]">Delivery time</span>
                  <input className={small} value={m.time} maxLength={30} placeholder="e.g. 1–2 days" onChange={(e) => upd(m.id, { time: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-medium text-[#475467]">Price ({sym})</span>
                  <input className={small} inputMode="decimal" value={String(m.price)} onChange={(e) => upd(m.id, { price: Number(amount(e.target.value) || 0) })} />
                  {errors[`${m.id}.price`] && <span className="text-xs text-[#D92D20]">{errors[`${m.id}.price`]}</span>}
                </label>
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-medium text-[#475467]">Free over ({sym})</span>
                  <input className={small} inputMode="decimal" value={m.freeOver ?? ''} placeholder="Never" onChange={(e) => upd(m.id, { freeOver: num(amount(e.target.value)) })} />
                  {errors[`${m.id}.freeOver`] && <span className="text-xs text-[#D92D20]">{errors[`${m.id}.freeOver`]}</span>}
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <label className="flex items-center gap-2 text-sm text-[#344054]"><Toggle label={`${m.name || 'Method'} enabled`} checked={m.enabled} onChange={(v) => upd(m.id, { enabled: v })} disabled={!editable} /> {m.enabled ? 'Shown at checkout' : 'Hidden'}</label>
                  <label className="flex items-center gap-2 text-sm text-[#344054]" title="Off: customers pay only this method’s price, whatever their county.">
                    <Toggle label={`Add county surcharge to ${m.name || 'method'}`} checked={m.countySurcharge !== false} onChange={(v) => upd(m.id, { countySurcharge: v })} disabled={!editable} />
                    {m.countySurcharge !== false ? 'Adds county surcharge' : 'No county surcharge'}
                  </label>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" className={btn.icon} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={15} /></button>
                  <button type="button" className={btn.icon} disabled={i === form.methods.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={15} /></button>
                  <button type="button" className={btn.icon} disabled={form.methods.length === 1} onClick={() => update((c) => ({ ...c, methods: c.methods.filter((x) => x.id !== m.id) }))} aria-label={`Remove ${m.name || 'method'}`}><Trash2 size={15} /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {errors.methods && <p className="text-sm text-[#D92D20]">{errors.methods}</p>}
        <button type="button" className={btn.secondary + ' self-start h-9'} disabled={form.methods.length >= 12} onClick={addMethod}><Plus size={16} /> Add method</button>
      </Row>

      <Row title="County surcharges" description="Extra fee added to delivery in these counties, for every method that has “Adds county surcharge” on. Turn it off on a method (e.g. Free Shipping) to make it the same price everywhere.">
        <ul className="flex flex-col divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0] bg-white">
          {form.surcharges.map((z) => (
            <li key={z.county} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="text-[#101828] min-w-[120px]">{z.county}</span>
              <span className="flex items-center gap-2 text-[#475467]">
                <span className="whitespace-nowrap">+ {sym}</span>
                <input className={small + ' w-28'} inputMode="decimal" value={String(z.extra)} aria-label={`${z.county} surcharge`}
                  onChange={(e) => update((c) => ({ ...c, surcharges: c.surcharges.map((x) => (x.county === z.county ? { ...x, extra: Number(amount(e.target.value) || 0) } : x)) }))} />
                <button type="button" className={btn.icon} onClick={() => update((c) => ({ ...c, surcharges: c.surcharges.filter((x) => x.county !== z.county) }))} aria-label={`Remove ${z.county}`}><Trash2 size={15} /></button>
              </span>
            </li>
          ))}
          <li className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm bg-[#F9FAFB]">
            <span className="font-medium text-[#344054]">All other counties</span>
            <span className="flex items-center gap-2 text-[#475467] pr-10">
              <span className="whitespace-nowrap">+ {sym}</span>
              <input className={small + ' w-28'} inputMode="decimal" value={String(form.otherCountiesExtra)} aria-label="Other counties surcharge"
                onChange={(e) => update((c) => ({ ...c, otherCountiesExtra: Number(amount(e.target.value) || 0) }))} />
            </span>
          </li>
        </ul>
        {remaining.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select className={small + ' w-auto min-w-[200px]'} value={addCounty} onChange={(e) => setAddCounty(e.target.value)} aria-label="County to add">
              <option value="">Choose a county…</option>
              {remaining.map((c) => <option key={c}>{c}</option>)}
            </select>
            <button type="button" className={btn.secondary + ' h-9'} disabled={!addCounty} onClick={() => {
              update((c) => ({ ...c, surcharges: [...c.surcharges, { county: addCounty, extra: c.otherCountiesExtra }].sort((a, b) => a.county.localeCompare(b.county)) }));
              setAddCounty('');
            }}><Plus size={16} /> Add county</button>
          </div>
        )}
      </Row>

      <Row title="Price check" description="What a customer pays for delivery, using the values above (saved or not).">
        {pMethod ? (
          <div className="rounded-lg border border-[#EAECF0] bg-white p-4 flex flex-col gap-3">
            <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
              <label className="flex flex-col gap-1"><span className="text-xs font-medium text-[#475467]">Method</span>
                <select className={small} value={pMethod.id} onChange={(e) => setPreview((p) => ({ ...p, method: e.target.value }))}>{enabled.map((m) => <option key={m.id} value={m.id}>{m.name || 'Untitled'}</option>)}</select>
              </label>
              <label className="flex flex-col gap-1"><span className="text-xs font-medium text-[#475467]">County</span>
                <select className={small} value={preview.county} onChange={(e) => setPreview((p) => ({ ...p, county: e.target.value }))}>{KENYA_COUNTIES.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
              <label className="flex flex-col gap-1"><span className="text-xs font-medium text-[#475467]">Order subtotal ({sym})</span>
                <input className={small} inputMode="decimal" value={preview.subtotal} onChange={(e) => setPreview((p) => ({ ...p, subtotal: amount(e.target.value) }))} />
              </label>
            </div>
            {q && (
              <p className="text-sm text-[#344054]">
                {pMethod.name || 'This method'}: {q.base === 0 && pMethod.price > 0 ? <span className="text-[#067647]">free (over {formatMoney(pMethod.freeOver ?? 0)})</span> : formatMoney(q.base)}
                {pMethod.countySurcharge === false
                  ? <> (no county surcharge) = <span className="font-semibold text-[#101828]">{formatMoney(q.fee)}</span></>
                  : <>{' '}+ {preview.county} surcharge {formatMoney(q.surcharge)} = <span className="font-semibold text-[#101828]">{formatMoney(q.fee)}</span></>}
              </p>
            )}
          </div>
        ) : <p className="text-sm text-[#B54708]">Turn on a delivery method to preview prices.</p>}
      </Row>

      <p className="pt-4 text-xs text-[#667085]">Last saved by {view.updatedBy || 'System'} · {new Date(view.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
    </>
  );
}
