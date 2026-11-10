import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ImagePlus, Loader2, X } from 'lucide-react';
import { StoreLogo } from '../../components/common/StoreLogo';
import { apiErrorMessage } from '../../config/apiClient';
import { CurrencyInfo, DEFAULT_FOOTER, SOCIAL_PLATFORMS, SocialPlatform, setStore } from '../../config/store';
import { useAdmin } from '../auth';
import { catalogApi } from '../catalog';
import { StoreSettings, StoreSettingsAdmin, settingsApi } from '../settings';
import { PaymentsTab, Row, usePaymentSettings } from './SettingsPayments';
import { FooterSettings, footerError } from './SettingsFooter';
import { ShippingTab, useShippingSettings } from './SettingsShipping';
import { TaxesTab, useTaxSettings } from './SettingsTaxes';
import { NotificationsTab, useNotificationSettings } from './SettingsNotifications';
import { AiTab, useAiSettings } from './SettingsAi';
import AiUsageTab from './SettingsAiUsage';
import { Badge, Field, Modal, PageHeader, Tabs, Toast, Toggle, btn, input, textarea } from '../ui';

type Tab = 'store' | 'payments' | 'shipping' | 'taxes' | 'notifications' | 'ai' | 'ai-usage';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s()-]{7,20}$/;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
type Errors = Partial<Record<keyof StoreSettings, string>> & { social?: Partial<Record<SocialPlatform, string>> };
const URL_RE = /^https?:\/\/\S+$/;

function validate(f: StoreSettings): Errors {
  const e: Errors = {};
  if (!f.storeName) e.storeName = 'Enter a store name';
  if (!EMAIL.test(f.supportEmail)) e.supportEmail = 'Enter a valid email';
  if (!PHONE.test(f.supportPhone)) e.supportPhone = 'Enter a valid phone number, e.g. +254 700 000 000';
  if (f.maintenance && !f.maintenanceMessage) e.maintenanceMessage = 'Tell customers why the store is closed';
  const social: Errors['social'] = {};
  for (const p of SOCIAL_PLATFORMS) {
    const v = f.socialLinks[p];
    if (v && !URL_RE.test(v)) social[p] = 'Enter a full link starting with https://';
  }
  if (Object.keys(social).length) e.social = social;
  const fe = footerError(f.footer);
  if (fe) e.footer = fe;
  return e;
}

/** An amount the way the given currency shows it, e.g. "$ 7.7". */
const fmt = (c: CurrencyInfo | undefined, n: number) =>
  c ? `${c.symbol} ${n.toLocaleString(c.locale, { maximumFractionDigits: 2 })}` : String(n);

export default function Settings() {
  const { can } = useAdmin();
  const editable = can('settings', 'edit');
  // ?tab=payments opens a tab directly (e.g. from Admin → Payments).
  const [tab, setTab] = useState<Tab>(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    return (['store', 'payments', 'shipping', 'taxes', 'notifications', 'ai', 'ai-usage'] as const).find((x) => x === t) ?? 'store';
  });
  const [toast, setToast] = useState<{ message: string; tone?: 'success' | 'error' } | null>(null);

  // ---------- Store tab (saved on the server) ----------
  const [meta, setMeta] = useState<StoreSettingsAdmin | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saved, setSaved] = useState<StoreSettings | null>(null);
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  /** When changing currency: convert prices at `rate`, or keep the numbers as they are. */
  const [convert, setConvert] = useState(false);
  const [rate, setRate] = useState('');
  const [confirmCurrency, setConfirmCurrency] = useState(false);

  const apply = useCallback((r: StoreSettingsAdmin) => {
    const { storeName, logo, supportEmail, supportPhone, address, currency, timeZone, maintenance, maintenanceMessage } = r.settings;
    const socialLinks = r.settings.socialLinks ?? {};
    const footerText = r.settings.footerText ?? '';
    const footer = r.settings.footer ?? DEFAULT_FOOTER;
    const s: StoreSettings = { storeName, logo, supportEmail, supportPhone, address, currency, timeZone, maintenance, maintenanceMessage, socialLinks, footerText, footer };
    setMeta(r);
    setSaved(s);
    setForm(s);
    setErrors({});
    setConvert(false);
    setRate('');
    // The whole admin (prices, sidebar name/logo) switches over immediately.
    const info = r.currencies.find((c) => c.code === currency);
    setStore({ storeName, logo, supportEmail, supportPhone, address, socialLinks, footerText, footer, timeZone, maintenance, maintenanceMessage: maintenance ? maintenanceMessage : '', ...(info ? { currency: info } : {}) });
  }, []);

  const load = useCallback(() => {
    setLoadError(null);
    settingsApi.getStore().then(apply).catch((e) => setLoadError(apiErrorMessage(e, 'Couldn’t load store settings.')));
  }, [apply]);
  useEffect(load, [load]);

  const storeDirty = !!form && !!saved && !same(form, saved);
  const currencyChanged = !!form && !!saved && form.currency !== saved.currency;
  const oldCur = meta?.currencies.find((c) => c.code === saved?.currency);
  const newCur = meta?.currencies.find((c) => c.code === form?.currency);
  const rateNum = Number(rate);
  const rateValid = rate.trim() !== '' && Number.isFinite(rateNum) && rateNum > 0;
  const converted1000 = Math.round(1000 * rateNum * 100) / 100;
  const set = <K extends keyof StoreSettings>(k: K, v: StoreSettings[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const setSocial = (p: SocialPlatform, v: string) => {
    setForm((f) => {
      if (!f) return f;
      const socialLinks = { ...f.socialLinks, [p]: v };
      if (!v) delete socialLinks[p]; // so clearing a link doesn't leave the form "dirty"
      return { ...f, socialLinks };
    });
    setErrors((e) => ({ ...e, social: { ...e.social, [p]: undefined } }));
  };

  const uploadLogo = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setToast({ message: 'The logo must be 5 MB or smaller.', tone: 'error' }); return; }
    setUploading(true);
    try {
      set('logo', await catalogApi.uploadImage(file));
    } catch (e) {
      setToast({ message: apiErrorMessage(e, 'Couldn’t upload the logo.'), tone: 'error' });
    } finally {
      setUploading(false);
    }
  };

  /** Saves the Store tab. Returns a summary for the toast, or null if it failed/was blocked. */
  const saveStore = async (): Promise<string | null> => {
    if (!form || !storeDirty) return '';
    const clean: StoreSettings = {
      ...form,
      storeName: form.storeName.trim(),
      supportEmail: form.supportEmail.trim(),
      supportPhone: form.supportPhone.trim(),
      address: form.address.trim(),
      maintenanceMessage: form.maintenanceMessage.trim(),
      footerText: form.footerText.trim(),
      socialLinks: Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p, (form.socialLinks[p] ?? '').trim()]).filter(([, v]) => v)),
      footer: {
        ...form.footer,
        tagline: form.footer.tagline.trim(),
        columns: form.footer.columns
          .map((c) => ({ title: c.title.trim(), links: c.links.map((l) => ({ label: l.label.trim(), url: l.url.trim() })).filter((l) => l.label || l.url !== '/') }))
          .filter((c) => c.title || c.links.length),
      },
    };
    const errs = validate(clean);
    if (Object.values(errs).some(Boolean)) {
      setErrors(errs);
      setConfirmCurrency(false);
      setTab('store');
      setToast({ message: 'Fix the highlighted fields before saving.', tone: 'error' });
      return null;
    }
    if (currencyChanged && convert && !rateValid) {
      setConfirmCurrency(false);
      setTab('store');
      setToast({ message: 'Enter the exchange rate to convert prices.', tone: 'error' });
      return null;
    }
    try {
      const r = await settingsApi.saveStore(clean, currencyChanged && convert ? rateNum : undefined);
      apply(r);
      setConfirmCurrency(false);
      const c = r.converted;
      return c ? ` · ${c.products} product${c.products === 1 ? '' : 's'} and ${c.vouchers} voucher${c.vouchers === 1 ? '' : 's'} re-priced` : '';
    } catch (e) {
      setToast({ message: apiErrorMessage(e, 'Couldn’t save store settings.'), tone: 'error' });
      return null;
    }
  };

  const pay = usePaymentSettings();
  const ship = useShippingSettings();
  const taxes = useTaxSettings();
  const notes = useNotificationSettings();
  const ai = useAiSettings();

  /** Saves every tab that changed: Store, then Payments. */
  const saveAll = async () => {
    setSaving(true);
    try {
      const storeNote = await saveStore();
      if (storeNote === null) return;
      try {
        await pay.save();
      } catch (e) {
        setTab('payments');
        setToast({ message: (e as Error).message, tone: 'error' });
        return;
      }
      try {
        await ship.save();
      } catch (e) {
        setTab('shipping');
        setToast({ message: (e as Error).message, tone: 'error' });
        return;
      }
      try {
        await taxes.save();
      } catch (e) {
        setTab('taxes');
        setToast({ message: (e as Error).message, tone: 'error' });
        return;
      }
      try {
        await notes.save();
      } catch (e) {
        setTab('notifications');
        setToast({ message: (e as Error).message, tone: 'error' });
        return;
      }
      try {
        await ai.save();
      } catch (e) {
        setTab('ai');
        setToast({ message: (e as Error).message, tone: 'error' });
        return;
      }
      setToast({ message: `Settings saved${storeNote}` });
    } finally {
      setSaving(false);
    }
  };

  const onSave = () => {
    if (storeDirty && currencyChanged) setConfirmCurrency(true);
    else void saveAll();
  };
  const onDiscard = () => {
    if (saved) { setForm(saved); setErrors({}); setConvert(false); setRate(''); }
    pay.discard();
    ship.discard();
    taxes.discard();
    notes.discard();
    ai.discard();
  };
  const anyDirty = storeDirty || pay.dirty || ship.dirty || taxes.dirty || notes.dirty || ai.dirty;

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!anyDirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [anyDirty]);

  return (
    <div className="pb-24">
      <PageHeader title="Settings" description="Store details, payment providers, shipping, taxes, customer messages and AI." />
      {!editable && <div className="mb-6 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">You have view-only access to settings.</div>}
      <div className="mb-2"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'store', label: 'Store' }, { value: 'payments', label: 'Payments' }, { value: 'shipping', label: 'Shipping' }, { value: 'taxes', label: 'Taxes & invoices' }, { value: 'notifications', label: 'Notifications' }, { value: 'ai', label: 'AI' }, { value: 'ai-usage', label: 'AI usage' }]} /></div>

      <fieldset disabled={!editable}>
        {tab === 'store' && !form && (
          <div className="py-16 flex flex-col items-center gap-3 text-sm text-[#475467]">
            {loadError ? (
              <>
                <p className="flex items-center gap-2 text-[#B42318]"><AlertTriangle size={16} /> {loadError}</p>
                <button type="button" className={btn.secondary} onClick={load}>Try again</button>
              </>
            ) : (
              <p className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading store settings…</p>
            )}
          </div>
        )}
        {tab === 'store' && form && meta && (
          <>
            <Row title="Store details" description="Shown on invoices, emails, the admin and the storefront header and footer.">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex w-16 h-16 items-center justify-center rounded-xl border border-[#EAECF0] p-2 bg-white"><StoreLogo src={form.logo} tint={false} alt="Store logo" className="w-full h-full" /></span>
                <label className={btn.secondary + ' cursor-pointer' + (uploading ? ' opacity-60 pointer-events-none' : '')}>
                  {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />} {uploading ? 'Uploading…' : 'Change logo'}
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" className="sr-only" onChange={(e) => { void uploadLogo(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                {form.logo && <button type="button" className={btn.secondary} onClick={() => set('logo', '')}><X size={16} /> Use default</button>}
              </div>
              <Field label="Store name" required error={errors.storeName}><input className={input} value={form.storeName} maxLength={80} onChange={(e) => set('storeName', e.target.value)} /></Field>
              <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
                <Field label="Support email" required error={errors.supportEmail}><input className={input} type="email" value={form.supportEmail} maxLength={200} onChange={(e) => set('supportEmail', e.target.value)} /></Field>
                <Field label="Support phone" required error={errors.supportPhone}><input className={input} type="tel" value={form.supportPhone} maxLength={40} onChange={(e) => set('supportPhone', e.target.value)} /></Field>
              </div>
              <Field label="Business address"><textarea rows={2} className={textarea} value={form.address} maxLength={300} onChange={(e) => set('address', e.target.value)} /></Field>
            </Row>
            <FooterSettings
              form={form}
              set={set}
              setSocial={setSocial}
              socialErrors={errors.social}
              footerErr={errors.footer}
              onToast={setToast}
            />
            <Row title="Regional" description="Currency and time zone for prices, reports and order times.">
              <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
                <Field label="Currency" hint={currencyChanged ? undefined : 'Prices are shown and charged in this currency'}>
                  <select className={input} value={form.currency} onChange={(e) => set('currency', e.target.value)}>
                    {meta.currencies.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>)}
                  </select>
                </Field>
                <Field label="Time zone" hint="Used for voucher start/end days">
                  <select className={input} value={form.timeZone} onChange={(e) => set('timeZone', e.target.value)}>
                    {meta.timeZones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
                  </select>
                </Field>
              </div>
              {currencyChanged && oldCur && newCur && (
                <div className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] p-4 flex flex-col gap-3 text-sm">
                  <p className="flex items-start gap-2 font-semibold text-[#B54708]"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> Changing currency from {oldCur.code} to {newCur.code}</p>
                  <p className="text-[#475467]">What should happen to existing product prices, sale prices, costs and voucher amounts?</p>
                  <label className="flex items-start gap-2 text-[#344054]">
                    <input type="radio" name="convert" className="mt-1" checked={!convert} onChange={() => setConvert(false)} />
                    <span><span className="font-medium">Keep the numbers</span> — a {fmt(oldCur, 1000)} price becomes {fmt(newCur, 1000)}. You re-price products yourself.</span>
                  </label>
                  <label className="flex items-start gap-2 text-[#344054]">
                    <input type="radio" name="convert" className="mt-1" checked={convert} onChange={() => setConvert(true)} />
                    <span><span className="font-medium">Convert all prices</span> at an exchange rate</span>
                  </label>
                  {convert && (
                    <div className="pl-6 flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[#344054]">
                        1 {oldCur.code} =
                        <input className={input + ' h-9 w-36'} inputMode="decimal" value={rate} placeholder="e.g. 0.0077" onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ''))} aria-label="Exchange rate" />
                        {newCur.code}
                      </div>
                      <p className="text-xs text-[#667085]">{rateValid ? `A ${fmt(oldCur, 1000)} price becomes ${fmt(newCur, converted1000)}.` : 'How much one unit of the old currency is worth in the new one.'}</p>
                    </div>
                  )}
                </div>
              )}
            </Row>
            <Row title="Maintenance mode" description="Temporarily close the storefront. Staff can still use the admin.">
              <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle label="Maintenance mode" checked={form.maintenance} onChange={(v) => set('maintenance', v)} disabled={!editable} /> {form.maintenance ? 'Store is closed to customers' : 'Store is open'}</label>
              {form.maintenance && <Field label="Message to customers" required error={errors.maintenanceMessage}><input className={input} value={form.maintenanceMessage} maxLength={200} onChange={(e) => set('maintenanceMessage', e.target.value)} /></Field>}
              {saved?.maintenance && <div><Badge tone="amber">The storefront is closed right now</Badge></div>}
            </Row>
            <p className="pt-2 text-xs text-[#667085]">Last saved by {meta.settings.updatedBy || 'System'} · {new Date(meta.settings.updatedAt).toLocaleString(undefined, { timeZone: saved?.timeZone, dateStyle: 'medium', timeStyle: 'short' })}</p>
          </>
        )}

        {tab === 'payments' && <PaymentsTab p={pay} editable={editable} />}

        {tab === 'shipping' && <ShippingTab s={ship} editable={editable} />}

        {tab === 'taxes' && <TaxesTab t={taxes} editable={editable} />}

        {tab === 'notifications' && <NotificationsTab n={notes} editable={editable} storeName={form?.storeName || saved?.storeName || 'TallyShop'} />}

        {tab === 'ai' && <AiTab a={ai} editable={editable} />}
      </fieldset>

      {/* Read-only report: outside the fieldset so view-only staff can still filter it. */}
      {tab === 'ai-usage' && <AiUsageTab />}

      {editable && (
        <div className="fixed bottom-0 right-0 left-0 desk:left-[272px] z-30 border-t border-[#EAECF0] bg-white/95 backdrop-blur">
          <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-3 px-4 tab:px-8 py-3">
            <p className="text-sm text-[#475467]">{anyDirty ? <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-accent-500" /> Unsaved changes</span> : 'All changes saved'}</p>
            <div className="flex gap-3">
              <button className={btn.secondary} disabled={!anyDirty || saving} onClick={onDiscard}>Discard</button>
              <button className={btn.primary} disabled={!anyDirty || saving || uploading} onClick={onSave}>{saving ? 'Saving…' : 'Save settings'}</button>
            </div>
          </div>
        </div>
      )}

      <Modal open={confirmCurrency} onClose={() => { if (!saving) setConfirmCurrency(false); }} title={`Change currency to ${newCur?.code ?? ''}?`}
        footer={<><button className={btn.secondary} disabled={saving} onClick={() => setConfirmCurrency(false)}>Cancel</button><button className={btn.primary} disabled={saving} onClick={() => void saveAll()}>{saving ? 'Saving…' : 'Change currency'}</button></>}>
        {oldCur && newCur && (
          <div className="flex flex-col gap-3 text-sm text-[#475467]">
            <p>All prices on the storefront and in the admin will be shown and charged in <span className="font-semibold text-[#101828]">{newCur.name} ({newCur.symbol})</span>.</p>
            {convert && rateValid
              ? <p>Every product price, sale price, cost, variant price and voucher amount will be multiplied by <span className="font-mono font-semibold text-[#101828]">{rateNum}</span>, e.g. {fmt(oldCur, 1000)} → {fmt(newCur, converted1000)}. This can’t be undone automatically.</p>
              : <p>Existing prices keep their numbers: {fmt(oldCur, 1000)} becomes <span className="font-semibold text-[#101828]">{fmt(newCur, 1000)}</span>. Re-price your products before customers see them.</p>}
          </div>
        )}
      </Modal>
      <Toast message={toast?.message ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}
