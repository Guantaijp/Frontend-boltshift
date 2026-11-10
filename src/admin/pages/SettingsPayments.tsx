import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, Eye, EyeOff, Loader2, Send, Smartphone, Truck, Wifi, XCircle } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { currencySymbol, getStore, loadStore } from '../../config/store';
import { CardProvider, PaymentForm, PaymentPayload, PaymentSettingsAdmin, PushStatus, SecretField, SecretState, TestResult, paymentsApi } from '../settings';
import { Badge, Field, Toggle, btn, input } from '../ui';

export function Row({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 lap:grid-cols-[280px_minmax(0,1fr)] py-6 border-b border-[#EAECF0] last:border-0">
      <div><h3 className="text-sm font-semibold text-[#344054]">{title}</h3><p className="mt-1 text-sm text-[#475467]">{description}</p></div>
      <div className="flex flex-col gap-4 max-w-2xl">{children}</div>
    </div>
  );
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const DIGITS = /^\d{5,7}$/;

const PROVIDERS: Record<CardProvider, { name: string; pub: string; sec: string; pubPh: string; secPh: string; secretPublic: boolean }> = {
  paystack: { name: 'Paystack', pub: 'Public key', sec: 'Secret key', pubPh: 'pk_test_…', secPh: 'sk_test_…', secretPublic: false },
  flutterwave: { name: 'Flutterwave', pub: 'Public key', sec: 'Secret key', pubPh: 'FLWPUBK_TEST-…', secPh: 'FLWSECK_TEST-…', secretPublic: false },
  pesapal: { name: 'Pesapal', pub: 'Consumer key', sec: 'Consumer secret', pubPh: '', secPh: '', secretPublic: true },
};

const toForm = (v: PaymentSettingsAdmin): PaymentForm => ({
  mpesaEnabled: v.mpesaEnabled,
  mpesaMode: v.mpesaMode,
  mpesaShortcode: v.mpesaShortcode,
  mpesaTillNumber: v.mpesaTillNumber,
  mpesaAccountReference: v.mpesaAccountReference,
  mpesaEnvironment: v.mpesaEnvironment,
  mpesaCallbackUrl: v.mpesaCallbackUrl,
  cardEnabled: v.cardEnabled,
  cardProvider: v.cardProvider,
  cardEnvironment: v.cardEnvironment,
  codEnabled: v.codEnabled,
  codMaxOrder: v.codMaxOrder,
});

/** "pk_test_…" → "pk_live_…", "FLWSECK_TEST-…" → "FLWSECK-…" for live keys. */
const keyPlaceholder = (ph: string, env: 'test' | 'live') => (env === 'test' ? ph : ph.replace('_test_', '_live_').replace('_TEST', ''));

type Errors = Partial<Record<keyof PaymentForm | SecretField, string>>;

/** State for Settings → Payments: loaded from and saved to the server. */
export function usePaymentSettings() {
  const [view, setView] = useState<PaymentSettingsAdmin | null>(null);
  const [saved, setSaved] = useState<PaymentForm | null>(null);
  const [form, setForm] = useState<PaymentForm | null>(null);
  /** Credentials typed in this session ('' = remove). Untouched credentials aren't sent. */
  const [secrets, setSecrets] = useState<Partial<Record<SecretField, string>>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const apply = useCallback((v: PaymentSettingsAdmin) => {
    setView(v);
    setSaved(toForm(v));
    setForm(toForm(v));
    setSecrets({});
    setErrors({});
  }, []);

  const load = useCallback(() => {
    setLoadError(null);
    paymentsApi.get().then(apply).catch((e) => setLoadError(apiErrorMessage(e, 'Couldn’t load payment settings.')));
  }, [apply]);
  useEffect(load, [load]);

  const set = <K extends keyof PaymentForm>(k: K, v: PaymentForm[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const setSecret = (k: SecretField, v: string) => {
    setSecrets((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const dirty = !!form && !!saved && (!same(form, saved) || Object.keys(secrets).length > 0);
  const payload = (): PaymentPayload | null => (form ? { ...form, ...Object.fromEntries(Object.entries(secrets).map(([k, v]) => [k, v.trim()])) } : null);

  /** Whether a credential will be present after saving (typed now, or stored and not removed). */
  const has = (k: SecretField) => (k in secrets ? !!secrets[k]?.trim() : !!view?.secrets[k].set && !view.secrets[k].unreadable);

  const validate = (): Errors => {
    if (!form) return {};
    const e: Errors = {};
    const till = form.mpesaMode === 'till';
    if (form.mpesaShortcode && !DIGITS.test(form.mpesaShortcode)) e.mpesaShortcode = 'Must be 5–7 digits';
    if (form.mpesaTillNumber && !DIGITS.test(form.mpesaTillNumber)) e.mpesaTillNumber = 'Must be 5–7 digits';
    if (form.mpesaCallbackUrl && !/^https:\/\/\S+$/.test(form.mpesaCallbackUrl)) e.mpesaCallbackUrl = 'Must start with https://';
    if (form.mpesaEnabled) {
      if (!form.mpesaShortcode) e.mpesaShortcode = till ? 'Required (the store number your passkey belongs to)' : 'Required';
      if (till && !form.mpesaTillNumber) e.mpesaTillNumber = 'Required';
      if (!has('mpesaConsumerKey')) e.mpesaConsumerKey = 'Required to turn on M-Pesa';
      if (!has('mpesaConsumerSecret')) e.mpesaConsumerSecret = 'Required to turn on M-Pesa';
      if (!has('mpesaPasskey')) e.mpesaPasskey = 'Required to turn on M-Pesa';
    }
    if (form.cardEnabled) {
      if (!has('cardPublicKey')) e.cardPublicKey = 'Required to turn on cards';
      if (!has('cardSecretKey')) e.cardSecretKey = 'Required to turn on cards';
    }
    if (form.codEnabled && form.codMaxOrder !== null && !(form.codMaxOrder >= 1)) e.codMaxOrder = 'Enter at least 1, or leave empty for no limit';
    return e;
  };

  /** Returns true when saved (or nothing to save). Throws an error message on failure. */
  const save = async (): Promise<boolean> => {
    if (!dirty) return true;
    const e = validate();
    if (Object.values(e).some(Boolean)) { setErrors(e); throw new Error('Fix the highlighted payment fields before saving.'); }
    try {
      apply(await paymentsApi.save(payload()!));
      void loadStore(); // refresh which methods checkout offers
      return true;
    } catch (err) {
      throw new Error(apiErrorMessage(err, 'Couldn’t save payment settings.'));
    }
  };

  const discard = () => { if (saved) { setForm(saved); setSecrets({}); setErrors({}); } };

  return { view, form, secrets, errors, loadError, load, set, setSecret, dirty, save, discard, payload, has };
}

export type PaymentSettingsState = ReturnType<typeof usePaymentSettings>;

/** Credential input: shows "Saved · …abcd" until replaced; never displays the stored value. */
export function SecretInput({ label, field, state, value, onChange, placeholder, error, showPlain }: {
  label: string; field: SecretField | string; state?: SecretState; value: string | undefined; onChange: (v: string) => void;
  placeholder?: string; error?: string; showPlain?: string;
}) {
  const [show, setShow] = useState(false);
  const editing = value !== undefined;
  const stored = state?.set && !state.unreadable;
  const hint = state?.unreadable
    ? 'Stored value can’t be decrypted (the encryption key changed). Enter it again.'
    : editing
      ? value === '' && stored ? 'Will be removed when you save' : undefined
      : stored ? `Saved · ${showPlain || state!.hint}. Type to replace.` : 'Not set';
  return (
    <Field label={label} hint={error ? undefined : hint} error={error}>
      <div className="relative flex gap-2">
        <div className="relative flex-1">
          <input
            className={input + ' pr-10 font-mono'}
            type={show ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            name={field}
            value={value ?? ''}
            placeholder={stored && !editing ? '••••••••••••' + state!.hint.replace('…', '') : placeholder}
            onChange={(e) => onChange(e.target.value)}
          />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#667085]" aria-label={show ? 'Hide' : 'Show'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </div>
        {stored && value !== '' && <button type="button" className={btn.secondary + ' h-10'} onClick={() => onChange('')}>Remove</button>}
      </div>
    </Field>
  );
}

export function Result({ r }: { r: TestResult | null }) {
  if (!r) return null;
  return (
    <p className={`flex items-start gap-1.5 text-sm ${r.ok ? 'text-[#067647]' : 'text-[#B42318]'}`} role="status">
      {r.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />} {r.message}
    </p>
  );
}

export function PaymentsTab({ p, editable }: { p: PaymentSettingsState; editable: boolean }) {
  const { view, form, secrets, errors, set, setSecret } = p;
  const [mpesaTest, setMpesaTest] = useState<TestResult | null>(null);
  const [cardTest, setCardTest] = useState<TestResult | null>(null);
  const [busy, setBusy] = useState<'mpesa' | 'card' | 'push' | null>(null);
  const [phone, setPhone] = useState('');
  const [push, setPush] = useState<{ id: string; message: string; status: PushStatus | null; error?: string } | null>(null);
  const poll = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (poll.current) clearTimeout(poll.current); }, []);

  // Results describe the values they were run with; clear them when those change.
  const mpesaSig = JSON.stringify([form?.mpesaEnvironment, form?.mpesaShortcode, form?.mpesaTillNumber, form?.mpesaMode, secrets.mpesaConsumerKey, secrets.mpesaConsumerSecret, secrets.mpesaPasskey]);
  const cardSig = JSON.stringify([form?.cardProvider, form?.cardEnvironment, secrets.cardPublicKey, secrets.cardSecretKey]);
  useEffect(() => setMpesaTest(null), [mpesaSig]);
  useEffect(() => setCardTest(null), [cardSig]);

  if (!form || !view) {
    return (
      <div className="py-16 flex flex-col items-center gap-3 text-sm text-[#475467]">
        {p.loadError ? (
          <>
            <p className="flex items-center gap-2 text-[#B42318]"><AlertTriangle size={16} /> {p.loadError}</p>
            <button type="button" className={btn.secondary} onClick={p.load}>Try again</button>
          </>
        ) : <p className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading payment settings…</p>}
      </div>
    );
  }

  const run = async (kind: 'mpesa' | 'card') => {
    const body = p.payload();
    if (!body) return;
    setBusy(kind);
    try {
      const r = await (kind === 'mpesa' ? paymentsApi.testMpesa(body) : paymentsApi.testCard(body));
      (kind === 'mpesa' ? setMpesaTest : setCardTest)(r);
    } catch (e) {
      (kind === 'mpesa' ? setMpesaTest : setCardTest)({ ok: false, message: apiErrorMessage(e, 'The test couldn’t run.') });
    } finally {
      setBusy(null);
    }
  };

  const checkStatus = async (id: string, attempt = 0) => {
    const body = p.payload();
    if (!body) return;
    try {
      const s = await paymentsApi.pushStatus(body, id);
      setPush((x) => (x && x.id === id ? { ...x, status: s, error: undefined } : x));
      // Keep checking while the prompt is open (up to ~2 minutes).
      if (s.state === 'pending' && attempt < 24) poll.current = setTimeout(() => void checkStatus(id, attempt + 1), 5000);
    } catch (e) {
      setPush((x) => (x && x.id === id ? { ...x, error: apiErrorMessage(e, 'Couldn’t check the payment.') } : x));
    }
  };

  const sendPush = async () => {
    const body = p.payload();
    if (!body) return;
    if (poll.current) clearTimeout(poll.current);
    setBusy('push');
    setPush(null);
    try {
      const r = await paymentsApi.testPush(body, phone);
      setPush({ id: r.checkoutRequestId, message: r.message, status: { state: 'pending', message: 'Waiting for the PIN…' } });
      poll.current = setTimeout(() => void checkStatus(r.checkoutRequestId), 8000);
    } catch (e) {
      setPush({ id: '', message: '', status: null, error: apiErrorMessage(e, 'Couldn’t send the prompt.') });
    } finally {
      setBusy(null);
    }
  };

  const till = form.mpesaMode === 'till';
  const prov = PROVIDERS[form.cardProvider];
  const store = getStore();
  const notKes = store.currency.code !== 'KES';
  const live = form.mpesaEnvironment === 'live';
  const callbackHttps = /^https:\/\//.test(form.mpesaCallbackUrl || view.defaultCallbackUrl);

  return (
    <>
      <Row title="M-Pesa (Daraja)" description="STK push at checkout. Get credentials from the Safaricom Daraja portal (developer.safaricom.co.ke).">
        <div className="flex flex-wrap items-center gap-2">
          <Smartphone size={18} className="text-[#067647]" /><span className="text-sm font-semibold text-[#101828]">M-Pesa Express</span>
          <Badge tone={view.mpesaEnabled ? 'green' : 'gray'}>{view.mpesaEnabled ? 'On at checkout' : 'Off'}</Badge>
          <Badge tone={live ? 'brand' : 'amber'} dot={false}>{live ? 'Live' : 'Sandbox'}</Badge>
        </div>
        <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle label="M-Pesa" checked={form.mpesaEnabled} onChange={(v) => set('mpesaEnabled', v)} disabled={!editable} /> Offer M-Pesa at checkout</label>
        {notKes && <p className="flex items-start gap-2 rounded-lg bg-[#FFFAEB] border border-[#FEDF89] px-3 py-2 text-sm text-[#B54708]"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> M-Pesa charges in KES. It’s hidden at checkout while the store currency is {store.currency.code}.</p>}
        <div className="grid grid-cols-2 rounded-lg border border-[#D0D5DD] overflow-hidden text-sm font-semibold max-w-sm">
          {(['paybill', 'till'] as const).map((m, i) => <button key={m} type="button" onClick={() => set('mpesaMode', m)} className={`h-10 ${i ? 'border-l border-[#D0D5DD]' : ''} ${form.mpesaMode === m ? 'bg-brand-50 text-brand-700' : 'bg-white text-[#344054]'}`}>{m === 'paybill' ? 'Paybill' : 'Buy Goods (Till)'}</button>)}
        </div>
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          <Field label={till ? 'Store number' : 'Paybill number'} hint={errors.mpesaShortcode ? undefined : till ? 'Head-office number the passkey was issued for' : live ? undefined : 'Sandbox paybill: 174379'} error={errors.mpesaShortcode}>
            <input className={input} inputMode="numeric" value={form.mpesaShortcode} maxLength={7} onChange={(e) => set('mpesaShortcode', e.target.value.replace(/\D/g, ''))} />
          </Field>
          {till ? (
            <Field label="Till number" hint={errors.mpesaTillNumber ? undefined : 'The number customers pay'} error={errors.mpesaTillNumber}>
              <input className={input} inputMode="numeric" value={form.mpesaTillNumber} maxLength={7} onChange={(e) => set('mpesaTillNumber', e.target.value.replace(/\D/g, ''))} />
            </Field>
          ) : (
            <Field label="Account reference" hint="Customers see this on the prompt (max 12)">
              <input className={input} value={form.mpesaAccountReference} maxLength={12} onChange={(e) => set('mpesaAccountReference', e.target.value.replace(/[^\w -]/g, ''))} />
            </Field>
          )}
        </div>
        <SecretInput label="Consumer key" field="mpesaConsumerKey" state={view.secrets.mpesaConsumerKey} value={secrets.mpesaConsumerKey} onChange={(v) => setSecret('mpesaConsumerKey', v)} error={errors.mpesaConsumerKey} />
        <SecretInput label="Consumer secret" field="mpesaConsumerSecret" state={view.secrets.mpesaConsumerSecret} value={secrets.mpesaConsumerSecret} onChange={(v) => setSecret('mpesaConsumerSecret', v)} error={errors.mpesaConsumerSecret} />
        <SecretInput label="Passkey" field="mpesaPasskey" state={view.secrets.mpesaPasskey} value={secrets.mpesaPasskey} onChange={(v) => setSecret('mpesaPasskey', v)} error={errors.mpesaPasskey} />
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          <Field label="Environment">
            <select className={input} value={form.mpesaEnvironment} onChange={(e) => set('mpesaEnvironment', e.target.value as 'sandbox' | 'live')}><option value="sandbox">Sandbox (testing)</option><option value="live">Live (real money)</option></select>
          </Field>
          <Field label="Callback URL" hint={errors.mpesaCallbackUrl ? undefined : `Optional. Default: ${view.defaultCallbackUrl}`} error={errors.mpesaCallbackUrl}>
            <input className={input} value={form.mpesaCallbackUrl} placeholder="https://…" onChange={(e) => set('mpesaCallbackUrl', e.target.value.trim())} />
          </Field>
        </div>
        {live && !callbackHttps && <p className="flex items-start gap-2 text-sm text-[#B54708]"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> Live M-Pesa needs a public https callback URL (set API_PUBLIC_URL on the server, or enter one above).</p>}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <button type="button" className={btn.secondary} onClick={() => void run('mpesa')} disabled={busy !== null || !editable}>{busy === 'mpesa' ? <Loader2 size={16} className="animate-spin" /> : <Wifi size={16} />} {busy === 'mpesa' ? 'Testing…' : 'Test connection'}</button>
          </div>
          <Result r={mpesaTest} />
        </div>
        <div className="rounded-lg border border-[#EAECF0] p-4 flex flex-col gap-3">
          <p className="text-sm font-semibold text-[#344054]">Send a test prompt</p>
          <p className="text-xs text-[#667085]">Sends a real STK push for {live ? 'KSh 1 (real money)' : 'KSh 1 (sandbox)'} to a phone, to check the {till ? 'store/till numbers' : 'paybill'} and passkey end to end. Uses the values on this page, saved or not.</p>
          <div className="flex flex-wrap items-center gap-2">
            <input className={input + ' h-10 max-w-[200px]'} type="tel" value={phone} placeholder="0712 345 678" onChange={(e) => setPhone(e.target.value)} aria-label="Phone number for test prompt" />
            <button type="button" className={btn.secondary} onClick={() => void sendPush()} disabled={busy !== null || !editable || phone.replace(/\D/g, '').length < 9}>{busy === 'push' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Send prompt</button>
            {push?.id && push.status?.state !== 'pending' && <button type="button" className={btn.secondary} onClick={() => void checkStatus(push.id, 24)}>Check status</button>}
          </div>
          {push?.message && <p className="text-sm text-[#475467]">{push.message}</p>}
          {push?.status && (
            <p className={`flex items-center gap-1.5 text-sm ${push.status.state === 'paid' ? 'text-[#067647]' : push.status.state === 'pending' ? 'text-[#475467]' : 'text-[#B54708]'}`} role="status">
              {push.status.state === 'pending' ? <Loader2 size={16} className="animate-spin" /> : push.status.state === 'paid' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />} {push.status.message}
            </p>
          )}
          {push?.error && <Result r={{ ok: false, message: push.error }} />}
        </div>
      </Row>

      <Row title="Card payments" description="Visa and Mastercard via your card payment provider.">
        <div className="flex flex-wrap items-center gap-2">
          <CreditCard size={18} className="text-brand-700" /><span className="text-sm font-semibold text-[#101828]">{PROVIDERS[view.cardProvider].name}</span>
          <Badge tone={view.cardEnabled ? 'green' : 'gray'}>{view.cardEnabled ? 'On at checkout' : 'Off'}</Badge>
          <Badge tone={view.cardEnvironment === 'live' ? 'brand' : 'amber'} dot={false}>{view.cardEnvironment === 'live' ? 'Live' : 'Test'}</Badge>
        </div>
        <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle label="Card payments" checked={form.cardEnabled} onChange={(v) => set('cardEnabled', v)} disabled={!editable} /> Accept cards</label>
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          <Field label="Provider">
            <select className={input} value={form.cardProvider} onChange={(e) => set('cardProvider', e.target.value as CardProvider)}>
              {(Object.keys(PROVIDERS) as CardProvider[]).map((k) => <option key={k} value={k}>{PROVIDERS[k].name}</option>)}
            </select>
          </Field>
          <Field label="Environment">
            <select className={input} value={form.cardEnvironment} onChange={(e) => set('cardEnvironment', e.target.value as 'test' | 'live')}><option value="test">Test</option><option value="live">Live (real money)</option></select>
          </Field>
        </div>
        {form.cardProvider !== view.cardProvider && (view.secrets.cardPublicKey.set || view.secrets.cardSecretKey.set) && !('cardPublicKey' in secrets) && (
          <p className="flex items-start gap-2 text-sm text-[#B54708]"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> The saved keys are for {PROVIDERS[view.cardProvider].name}. Enter {prov.name} keys.</p>
        )}
        <SecretInput label={prov.pub} field="cardPublicKey" state={view.secrets.cardPublicKey} value={secrets.cardPublicKey} onChange={(v) => setSecret('cardPublicKey', v)} placeholder={keyPlaceholder(prov.pubPh, form.cardEnvironment)} error={errors.cardPublicKey} showPlain={prov.secretPublic ? undefined : view.cardPublicKeyPlain} />
        <SecretInput label={prov.sec} field="cardSecretKey" state={view.secrets.cardSecretKey} value={secrets.cardSecretKey} onChange={(v) => setSecret('cardSecretKey', v)} placeholder={keyPlaceholder(prov.secPh, form.cardEnvironment)} error={errors.cardSecretKey} />
        <div className="flex flex-col gap-2">
          <div><button type="button" className={btn.secondary} onClick={() => void run('card')} disabled={busy !== null || !editable}>{busy === 'card' ? <Loader2 size={16} className="animate-spin" /> : <Wifi size={16} />} {busy === 'card' ? 'Testing…' : `Test ${prov.name} connection`}</button></div>
          <Result r={cardTest} />
        </div>
      </Row>

      <Row title="Cash on delivery" description="Let customers pay the rider when the order arrives.">
        <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle label="Cash on delivery" checked={form.codEnabled} onChange={(v) => set('codEnabled', v)} disabled={!editable} /><Truck size={16} /> {form.codEnabled ? 'Enabled' : 'Disabled'}</label>
        {form.codEnabled && (
          <Field label={`Maximum order value for COD (${currencySymbol()})`} hint={errors.codMaxOrder ? undefined : 'Leave empty for no limit. Larger orders must pay online.'} error={errors.codMaxOrder}>
            <input className={input} inputMode="decimal" value={form.codMaxOrder ?? ''} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); set('codMaxOrder', v === '' ? null : Number(v)); }} />
          </Field>
        )}
      </Row>

      <p className="pt-4 text-xs text-[#667085]">Keys are encrypted on the server and never sent back to the browser or to the storefront. Last saved by {view.updatedBy || 'System'} · {new Date(view.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
    </>
  );
}
