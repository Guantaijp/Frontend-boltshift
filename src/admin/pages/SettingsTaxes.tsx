import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, Loader2, RotateCcw, ShieldCheck, Wifi, XCircle } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { formatMoney, loadStore } from '../../config/store';
import { vatBreakdown } from '../../config/tax';
import { TaxForm, TaxSettingsAdmin, TestResult, taxesApi } from '../settings';
import { Badge, Field, Toggle, btn, input } from '../ui';
import { Row } from './SettingsPayments';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const KRA_PIN = /^[A-Z]\d{9}[A-Z]$/;
type Errors = Partial<Record<keyof TaxForm, string>>;

const toForm = (v: TaxSettingsAdmin): TaxForm => ({
  vatRate: v.vatRate,
  kraPin: v.kraPin,
  pricesIncludeVat: v.pricesIncludeVat,
  invoicePrefix: v.invoicePrefix,
  nextInvoiceNumber: v.nextInvoiceNumber,
  etimsEnabled: v.etimsEnabled,
  etimsEnvironment: v.etimsEnvironment,
  etimsBranchId: v.etimsBranchId,
  etimsDeviceSerial: v.etimsDeviceSerial,
});

/** The details a device key is tied to. */
const identity = (f: TaxForm) => [f.etimsEnvironment, f.kraPin, f.etimsBranchId, f.etimsDeviceSerial].join('|');

function validate(f: TaxForm, v: TaxSettingsAdmin | null): Errors {
  const e: Errors = {};
  if (!(f.vatRate >= 0 && f.vatRate <= 100)) e.vatRate = 'Enter 0–100';
  if (f.kraPin && !KRA_PIN.test(f.kraPin)) e.kraPin = 'A letter, 9 digits, a letter (e.g. P051234567Q)';
  if (!/^[A-Z0-9/-]*$/.test(f.invoicePrefix)) e.invoicePrefix = 'Capital letters, numbers, - and / only';
  if (!Number.isInteger(f.nextInvoiceNumber) || f.nextInvoiceNumber < 1) e.nextInvoiceNumber = 'Whole number, 1 or more';
  else if (v?.lastInvoiceNumber != null && f.nextInvoiceNumber <= v.lastInvoiceNumber) e.nextInvoiceNumber = `Must be above ${v.lastInvoiceNumber} (already issued)`;
  if (!/^\d{2}$/.test(f.etimsBranchId)) e.etimsBranchId = '2 digits (00 = head office)';
  if (f.etimsEnabled) {
    if (!f.kraPin) e.kraPin = 'Required for eTIMS';
    if (!v?.etimsReady || (v && identity(f) !== identity(toForm(v)))) e.etimsEnabled = 'Initialise the device for these details first';
  }
  return e;
}

/** State for Settings → Taxes & invoices. */
export function useTaxSettings() {
  const [view, setView] = useState<TaxSettingsAdmin | null>(null);
  const [saved, setSaved] = useState<TaxForm | null>(null);
  const [form, setForm] = useState<TaxForm | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const apply = useCallback((v: TaxSettingsAdmin, keepEdits = false) => {
    setView(v);
    setSaved(toForm(v));
    // After initialising eTIMS, keep unsaved edits to the other fields.
    setForm((f) => (keepEdits && f ? { ...f, etimsEnvironment: v.etimsEnvironment, kraPin: v.kraPin, etimsBranchId: v.etimsBranchId, etimsDeviceSerial: v.etimsDeviceSerial, etimsEnabled: f.etimsEnabled && v.etimsReady } : toForm(v)));
    setErrors({});
  }, []);

  const load = useCallback(() => {
    setLoadError(null);
    taxesApi.get().then((v) => apply(v)).catch((e) => setLoadError(apiErrorMessage(e, 'Couldn’t load tax settings.')));
  }, [apply]);
  useEffect(load, [load]);

  const set = <K extends keyof TaxForm>(k: K, val: TaxForm[K]) => {
    setForm((f) => (f ? { ...f, [k]: val } : f));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const dirty = !!form && !!saved && !same(form, saved);

  const save = async () => {
    if (!dirty || !form) return;
    const e = validate(form, view);
    if (Object.values(e).some(Boolean)) { setErrors(e); throw new Error('Fix the highlighted tax fields before saving.'); }
    try {
      apply(await taxesApi.save(form));
      void loadStore(); // checkout uses the new VAT rate
    } catch (err) {
      throw new Error(apiErrorMessage(err, 'Couldn’t save tax settings.'));
    }
  };
  const discard = () => { if (saved) { setForm(saved); setErrors({}); } };

  return { view, form, errors, setErrors, loadError, load, set, dirty, save, discard, apply };
}

export type TaxSettingsState = ReturnType<typeof useTaxSettings>;

const DEVICE_LABELS: Record<string, string> = {
  taxprNm: 'Taxpayer',
  bhfNm: 'Branch',
  bhfOpenDt: 'Branch opened',
  sdcId: 'SDC id',
  mrcNo: 'MRC number',
  prvncNm: 'County',
  dstrtNm: 'District',
  locDesc: 'Location',
};

export function TaxesTab({ t, editable }: { t: TaxSettingsState; editable: boolean }) {
  const { view, form, errors, set, setErrors } = t;
  const [busy, setBusy] = useState<'init' | 'test' | 'reset' | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);
  const [manual, setManual] = useState(false);
  const [cmcKey, setCmcKey] = useState('');

  if (!form || !view) {
    return (
      <div className="py-16 flex flex-col items-center gap-3 text-sm text-[#475467]">
        {t.loadError ? (
          <>
            <p className="flex items-center gap-2 text-[#B42318]"><AlertTriangle size={16} /> {t.loadError}</p>
            <button type="button" className={btn.secondary} onClick={t.load}>Try again</button>
          </>
        ) : <p className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading tax settings…</p>}
      </div>
    );
  }

  const example = vatBreakdown(form.pricesIncludeVat ? 1000 * (1 + form.vatRate / 100) : 1000, form.vatRate || 0, form.pricesIncludeVat);
  const changedIdentity = identity(form) !== identity(toForm(view));
  const ready = view.etimsReady && !changedIdentity;
  const canInit = KRA_PIN.test(form.kraPin) && /^\d{2}$/.test(form.etimsBranchId) && /^[\w-]{1,100}$/.test(form.etimsDeviceSerial);

  const initialise = async () => {
    if (!canInit) {
      setErrors((e) => ({
        ...e,
        kraPin: KRA_PIN.test(form.kraPin) ? undefined : 'Enter a valid KRA PIN',
        etimsDeviceSerial: form.etimsDeviceSerial ? undefined : 'Enter the device serial from KRA',
      }));
      return;
    }
    setBusy('init');
    setResult(null);
    try {
      const r = await taxesApi.initEtims({
        etimsEnvironment: form.etimsEnvironment,
        kraPin: form.kraPin,
        etimsBranchId: form.etimsBranchId,
        etimsDeviceSerial: form.etimsDeviceSerial,
        ...(manual && cmcKey.trim() ? { cmcKey: cmcKey.trim() } : {}),
      });
      t.apply(r, true);
      setCmcKey('');
      setManual(false);
      setResult({ ok: true, message: r.message });
    } catch (e) {
      setResult({ ok: false, message: apiErrorMessage(e, 'Initialisation failed.') });
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setBusy('test');
    setResult(null);
    try { setResult(await taxesApi.testEtims()); } catch (e) { setResult({ ok: false, message: apiErrorMessage(e, 'The test couldn’t run.') }); } finally { setBusy(null); }
  };

  const reset = async () => {
    if (!window.confirm('Forget this eTIMS device key and turn eTIMS off? You’ll need to initialise again (KRA may have to reset the device).')) return;
    setBusy('reset');
    try { t.apply(await taxesApi.resetEtims(), true); set('etimsEnabled', false); setResult(null); } catch (e) { setResult({ ok: false, message: apiErrorMessage(e, 'Couldn’t reset.') }); } finally { setBusy(null); }
  };

  return (
    <>
      <Row title="VAT" description="Kenya standard VAT is 16%. Used at checkout and on invoices.">
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          <Field label="VAT rate (%)" error={errors.vatRate}>
            <input className={input} inputMode="decimal" value={String(form.vatRate)} onChange={(e) => set('vatRate', Number(e.target.value.replace(/[^\d.]/g, '') || 0))} />
          </Field>
          <Field label="KRA PIN" hint={errors.kraPin ? undefined : 'Printed on invoices'} error={errors.kraPin}>
            <input className={input + ' font-mono uppercase'} value={form.kraPin} maxLength={11} placeholder="P051234567Q" onChange={(e) => set('kraPin', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          </Field>
        </div>
        <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle label="Prices include VAT" checked={form.pricesIncludeVat} onChange={(v) => set('pricesIncludeVat', v)} disabled={!editable} /> Product prices include VAT</label>
        <p className="text-xs text-[#667085]">
          {form.pricesIncludeVat
            ? `A ${formatMoney(example.gross)} price shows as ${formatMoney(example.net)} + ${formatMoney(example.vat)} VAT on the invoice.`
            : `VAT is added at checkout: a ${formatMoney(example.net)} price costs ${formatMoney(example.gross)} with ${formatMoney(example.vat)} VAT.`}
          {' '}This is the default for new products; each product can override it.
        </p>
      </Row>

      <Row title="Invoices" description="Numbering for invoices issued with orders.">
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          <Field label="Invoice prefix" error={errors.invoicePrefix}>
            <input className={input + ' uppercase'} value={form.invoicePrefix} maxLength={12} onChange={(e) => set('invoicePrefix', e.target.value.toUpperCase())} />
          </Field>
          <Field label="Next invoice number" hint={errors.nextInvoiceNumber ? undefined : view.lastInvoiceNumber != null ? `Last issued: ${view.invoicePrefix}${view.lastInvoiceNumber}` : 'No invoices issued yet'} error={errors.nextInvoiceNumber}>
            <input className={input} inputMode="numeric" value={String(form.nextInvoiceNumber)} onChange={(e) => set('nextInvoiceNumber', Number(e.target.value.replace(/\D/g, '') || 0))} />
          </Field>
        </div>
        <p className="text-sm text-[#475467]">Next invoice: <span className="font-mono font-semibold text-[#101828]">{form.invoicePrefix}{form.nextInvoiceNumber}</span></p>
      </Row>

      <Row title="KRA eTIMS" description="Send invoices to KRA through an eTIMS OSCU device. Register the device on the KRA eTIMS portal first to get its serial number.">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck size={18} className="text-brand-700" /><span className="text-sm font-semibold text-[#101828]">eTIMS OSCU</span>
          <Badge tone={view.etimsEnabled ? 'green' : ready ? 'brand' : 'gray'}>{view.etimsEnabled ? 'Sending invoices' : ready ? 'Device ready' : 'Not set up'}</Badge>
          <Badge tone={form.etimsEnvironment === 'production' ? 'brand' : 'amber'} dot={false}>{form.etimsEnvironment === 'production' ? 'Production' : 'Sandbox'}</Badge>
        </div>
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
          <Field label="Environment">
            <select className={input} value={form.etimsEnvironment} onChange={(e) => set('etimsEnvironment', e.target.value as 'sandbox' | 'production')}><option value="sandbox">Sandbox (testing)</option><option value="production">Production</option></select>
          </Field>
          <Field label="Branch id" hint={errors.etimsBranchId ? undefined : '00 = head office'} error={errors.etimsBranchId}>
            <input className={input + ' font-mono'} inputMode="numeric" maxLength={2} value={form.etimsBranchId} onChange={(e) => set('etimsBranchId', e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Device serial number" error={errors.etimsDeviceSerial}>
            <input className={input + ' font-mono'} value={form.etimsDeviceSerial} maxLength={100} placeholder="From the KRA eTIMS portal" onChange={(e) => set('etimsDeviceSerial', e.target.value.replace(/[^\w-]/g, ''))} />
          </Field>
        </div>

        {view.etimsReady && changedIdentity && (
          <p className="flex items-start gap-2 rounded-lg bg-[#FFFAEB] border border-[#FEDF89] px-3 py-2 text-sm text-[#B54708]"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> The device was initialised for different details. Initialise again for the new PIN, branch, serial or environment.</p>
        )}

        {ready && view.etimsDevice && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border border-[#EAECF0] bg-white p-3 text-sm">
            {Object.entries(view.etimsDevice).filter(([k]) => DEVICE_LABELS[k]).map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-[#667085]">{DEVICE_LABELS[k]}</dt><dd className="text-[#101828]">{v}</dd></div>
            ))}
            <dt className="text-[#667085]">Key</dt><dd className="font-mono text-[#101828]">{view.etimsKeyHint}</dd>
          </dl>
        )}
        {ready && !view.etimsDevice && <p className="text-sm text-[#475467]">Communication key saved ({view.etimsKeyHint}).</p>}

        {!ready && (
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm text-[#344054]"><input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} /> KRA already initialised this device and gave me the communication key</label>
            {manual && (
              <Field label="Communication key (cmcKey)" hint="Checked with KRA before it’s saved. Stored encrypted.">
                <input className={input + ' font-mono'} type="password" autoComplete="off" value={cmcKey} onChange={(e) => setCmcKey(e.target.value)} />
              </Field>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {!ready && (
            <button type="button" className={btn.primary} disabled={!editable || busy !== null || (manual && !cmcKey.trim())} onClick={() => void initialise()}>
              {busy === 'init' ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />} {manual ? 'Save key' : 'Initialise device'}
            </button>
          )}
          {ready && (
            <>
              <button type="button" className={btn.secondary} disabled={!editable || busy !== null} onClick={() => void test()}>{busy === 'test' ? <Loader2 size={16} className="animate-spin" /> : <Wifi size={16} />} Test connection</button>
              <button type="button" className={btn.secondary} disabled={!editable || busy !== null} onClick={() => void reset()}><RotateCcw size={16} /> Reset device</button>
            </>
          )}
        </div>
        {result && (
          <p className={`flex items-start gap-1.5 text-sm ${result.ok ? 'text-[#067647]' : 'text-[#B42318]'}`} role="status">
            {result.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />} {result.message}
          </p>
        )}

        <label className="flex items-center gap-3 text-sm text-[#344054]">
          <Toggle label="eTIMS" checked={form.etimsEnabled} onChange={(v) => set('etimsEnabled', v)} disabled={!editable || (!ready && !form.etimsEnabled)} title={ready ? undefined : 'Initialise the device first'} /> Send invoices to KRA eTIMS
        </label>
        {errors.etimsEnabled && <p className="text-sm text-[#D92D20]">{errors.etimsEnabled}</p>}
        <p className="text-xs text-[#667085]">The KRA sandbox and production APIs only answer servers whose IP address KRA has whitelisted for your device. Endpoint: <span className="font-mono">{view.etimsUrl}</span></p>
      </Row>

      <p className="pt-4 text-xs text-[#667085]">Last saved by {view.updatedBy || 'System'} · {new Date(view.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
    </>
  );
}
