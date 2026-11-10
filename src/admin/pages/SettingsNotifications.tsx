import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Mail, MessageSquare, Pencil, RefreshCw, Send, XCircle } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import {
  type MessageTemplate, type NotificationForm, type NotificationLogEntry, type NotificationPayload, type NotificationSettingsAdmin,
  type NotifySecret, type TemplateKey, type TestResult, notificationsApi,
} from '../settings';
import { Badge, Field, Modal, Toggle, btn, input, textarea } from '../ui';
import { Result, Row, SecretInput } from './SettingsPayments';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
type Errors = Partial<Record<keyof NotificationForm | NotifySecret, string>>;

const toForm = (v: NotificationSettingsAdmin): NotificationForm => ({
  emailProvider: v.emailProvider, emailFromName: v.emailFromName, emailReplyTo: v.emailReplyTo, gmailAddress: v.gmailAddress,
  smtpHost: v.smtpHost, smtpPort: v.smtpPort, smtpSecurity: v.smtpSecurity, smtpUsername: v.smtpUsername, smtpFromEmail: v.smtpFromEmail,
  smsProvider: v.smsProvider, atEnvironment: v.atEnvironment, atUsername: v.atUsername, atSenderId: v.atSenderId,
  belioClientId: v.belioClientId, belioServiceId: v.belioServiceId,
  // Fixed key order so "unsaved changes" isn't triggered by how the server orders JSON.
  templates: Object.fromEntries(Object.keys(v.templateInfo).map((k) => {
    const t = v.templates[k as TemplateKey];
    return [k, { sms: t.sms, email: t.email, subject: t.subject, body: t.body }];
  })) as Record<TemplateKey, MessageTemplate>,
});

/** State for the Notifications tab; saved together with the other tabs by the page's save bar. */
export function useNotificationSettings() {
  const [view, setView] = useState<NotificationSettingsAdmin | null>(null);
  const [saved, setSaved] = useState<NotificationForm | null>(null);
  const [form, setForm] = useState<NotificationForm | null>(null);
  const [secrets, setSecrets] = useState<Partial<Record<NotifySecret, string>>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const apply = useCallback((v: NotificationSettingsAdmin) => {
    setView(v); setSaved(toForm(v)); setForm(toForm(v)); setSecrets({}); setErrors({});
  }, []);
  const load = useCallback(() => {
    setLoadError(null);
    notificationsApi.get().then(apply).catch((e) => setLoadError(apiErrorMessage(e, 'Couldn’t load notification settings.')));
  }, [apply]);
  useEffect(load, [load]);

  const set = <K extends keyof NotificationForm>(k: K, v: NotificationForm[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const setSecret = (k: NotifySecret, v: string) => { setSecrets((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const setTemplate = (k: TemplateKey, t: MessageTemplate) => setForm((f) => (f ? { ...f, templates: { ...f.templates, [k]: t } } : f));

  const dirty = !!form && !!saved && (!same(form, saved) || Object.keys(secrets).length > 0);
  const payload = (): NotificationPayload | null =>
    form ? { ...form, ...Object.fromEntries(Object.entries(secrets).map(([k, v]) => [k, v.trim()])) } : null;
  const has = (k: NotifySecret) => (k in secrets ? !!secrets[k]?.trim() : !!view?.secrets[k].set && !view.secrets[k].unreadable);

  const validate = (): Errors => {
    if (!form) return {};
    const e: Errors = {};
    if (form.emailReplyTo && !EMAIL.test(form.emailReplyTo)) e.emailReplyTo = 'Enter a valid email';
    if (form.emailProvider === 'gmail') {
      if (!EMAIL.test(form.gmailAddress)) e.gmailAddress = 'Enter the Gmail address to send from';
      if (!has('gmailAppPassword')) e.gmailAppPassword = 'Required to send with Gmail';
    }
    if (form.emailProvider === 'smtp') {
      if (!form.smtpHost.trim()) e.smtpHost = 'Required';
      if (!(form.smtpPort >= 1 && form.smtpPort <= 65535)) e.smtpPort = '1–65535';
      if (!EMAIL.test(form.smtpFromEmail)) e.smtpFromEmail = 'Enter the address emails come from';
      if (form.smtpUsername && !has('smtpPassword')) e.smtpPassword = 'Required when a username is set';
    }
    if (form.smsProvider === 'africastalking') {
      if (!form.atUsername.trim()) e.atUsername = 'Required';
      if (!has('atApiKey')) e.atApiKey = 'Required to send with Africa’s Talking';
      if (form.atSenderId && !/^[A-Za-z0-9 ]{1,11}$/.test(form.atSenderId)) e.atSenderId = 'Up to 11 letters, numbers and spaces';
    }
    if (form.smsProvider === 'belio') {
      if (!form.belioClientId.trim()) e.belioClientId = 'Required';
      if (!has('belioClientSecret')) e.belioClientSecret = 'Required to send with Belio';
      if (!form.belioServiceId.trim()) e.belioServiceId = 'Required';
    }
    return e;
  };

  const save = async (): Promise<boolean> => {
    if (!dirty) return true;
    const e = validate();
    if (Object.values(e).some(Boolean)) { setErrors(e); throw new Error('Fix the highlighted notification fields before saving.'); }
    try { apply(await notificationsApi.save(payload()!)); return true; }
    catch (err) { throw new Error(apiErrorMessage(err, 'Couldn’t save notification settings.')); }
  };
  const discard = () => { if (saved) { setForm(saved); setSecrets({}); setErrors({}); } };

  return { view, form, secrets, errors, loadError, load, set, setSecret, setTemplate, dirty, save, discard, payload };
}
export type NotificationSettingsState = ReturnType<typeof useNotificationSettings>;

// =============================================================================

function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-lg border border-[#D0D5DD] bg-white p-0.5 shadow-sm w-fit">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`px-3 h-8 rounded-md text-sm font-semibold transition-colors ${value === v ? 'bg-brand-50 text-brand-700' : 'text-[#475467] hover:text-[#101828]'}`}>{l}</button>
      ))}
    </div>
  );
}

/** "Check connection" + "send a test to …" for one channel. */
function TestBox({ kind, n }: { kind: 'email' | 'sms'; n: NotificationSettingsState }) {
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState<'check' | 'send' | null>(null);
  const [res, setRes] = useState<TestResult | null>(null);
  const f = n.form!;
  const sig = JSON.stringify(kind === 'email'
    ? [f.emailProvider, f.gmailAddress, f.smtpHost, f.smtpPort, f.smtpSecurity, f.smtpUsername, f.smtpFromEmail, n.secrets.gmailAppPassword, n.secrets.smtpPassword]
    : [f.smsProvider, f.atEnvironment, f.atUsername, f.atSenderId, f.belioClientId, f.belioServiceId, n.secrets.atApiKey, n.secrets.belioClientSecret]);
  useEffect(() => setRes(null), [sig]);

  const run = async (what: 'check' | 'send') => {
    const p = n.payload();
    if (!p) return;
    setBusy(what); setRes(null);
    try {
      setRes(await (kind === 'email'
        ? (what === 'check' ? notificationsApi.checkEmail(p) : notificationsApi.testEmail(p, to.trim()))
        : (what === 'check' ? notificationsApi.checkSms(p) : notificationsApi.testSms(p, to.trim()))));
    } catch (e) { setRes({ ok: false, message: apiErrorMessage(e, 'The test couldn’t run.') }); }
    finally { setBusy(null); }
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-4">
      <p className="text-sm font-medium text-[#344054]">Test {kind === 'email' ? 'email' : 'SMS'}</p>
      <p className="text-xs text-[#667085]">Uses the values above, even before you save.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn.secondary} disabled={!!busy} onClick={() => void run('check')}>
          {busy === 'check' ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Check connection
        </button>
        <input className={input + ' flex-1 min-w-[180px]'} value={to} onChange={(e) => setTo(e.target.value)} aria-label={kind === 'email' ? 'Send a test email to' : 'Send a test SMS to'}
          placeholder={kind === 'email' ? 'you@example.com' : '0712 345 678'} type={kind === 'email' ? 'email' : 'tel'} />
        <button type="button" className={btn.primary} disabled={!!busy || !to.trim()} onClick={() => void run('send')}>
          {busy === 'send' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Send test
        </button>
      </div>
      <Result r={res} />
    </div>
  );
}

const fill = (text: string, vars: Record<string, string>) => text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
const smsParts = (len: number) => (len <= 160 ? 1 : Math.ceil(len / 153));

export function NotificationsTab({ n, editable, storeName }: { n: NotificationSettingsState; editable: boolean; storeName: string }) {
  const { view, form, secrets, errors, set, setSecret } = n;
  const [editing, setEditing] = useState<TemplateKey | null>(null);
  const [log, setLog] = useState<NotificationLogEntry[] | null>(null);
  const [logError, setLogError] = useState<string | null>(null);

  const loadLog = useCallback(() => {
    setLogError(null);
    notificationsApi.log().then(setLog).catch((e) => setLogError(apiErrorMessage(e, 'Couldn’t load recent messages.')));
  }, []);
  useEffect(loadLog, [loadLog]);

  if (!form || !view) {
    return (
      <div className="py-16 flex flex-col items-center gap-3 text-sm text-[#475467]">
        {n.loadError ? (
          <><p className="flex items-center gap-2 text-[#B42318]"><AlertTriangle size={16} /> {n.loadError}</p><button type="button" className={btn.secondary} onClick={n.load}>Try again</button></>
        ) : <p className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading notification settings…</p>}
      </div>
    );
  }

  const info = view.templateInfo;
  const keys = Object.keys(info) as TemplateKey[];
  const emailOn = form.emailProvider !== 'none';
  const smsOn = form.smsProvider !== 'none';
  const secretProps = (k: NotifySecret) => ({ field: k, state: view.secrets[k], value: secrets[k], onChange: (v: string) => setSecret(k, v), error: errors[k] });

  return (
    <>
      <Row title="Email" description="Order updates, password resets and staff invitations. Gmail works for low volume; use your own SMTP server (or a service like Brevo, Mailgun or Amazon SES) for more.">
        <Segmented label="Email provider" value={form.emailProvider} onChange={(v) => set('emailProvider', v)} options={[['none', 'Off'], ['gmail', 'Gmail'], ['smtp', 'SMTP server']]} />
        {form.emailProvider === 'none' && <p className="text-sm text-[#667085]">No emails are sent. Password-reset and invite links are written to the server log instead.</p>}
        {form.emailProvider === 'gmail' && (
          <>
            <div className="rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-[#344054]">
              Turn on 2-Step Verification for the Google account, then create an App Password at{' '}
              <a className="font-semibold text-brand-700" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">myaccount.google.com/apppasswords</a>{' '}
              and paste it below. Your normal Gmail password won’t work. Gmail allows about 500 emails a day (2,000 on Google Workspace).
            </div>
            <Field label="Gmail address" error={errors.gmailAddress}><input className={input} type="email" value={form.gmailAddress} placeholder="shop@gmail.com" onChange={(e) => set('gmailAddress', e.target.value)} /></Field>
            <SecretInput label="App Password" placeholder="abcd efgh ijkl mnop" {...secretProps('gmailAppPassword')} />
          </>
        )}
        {form.emailProvider === 'smtp' && (
          <>
            <div className="grid gap-4 grid-cols-1 tab:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Field label="SMTP host" error={errors.smtpHost}><input className={input} value={form.smtpHost} placeholder="smtp-relay.brevo.com" onChange={(e) => set('smtpHost', e.target.value.trim())} /></Field>
              <Field label="Port" error={errors.smtpPort}><input className={input} type="number" min={1} max={65535} value={form.smtpPort} onChange={(e) => set('smtpPort', Number(e.target.value))} /></Field>
            </div>
            <Field label="Security" hint="SSL is usually port 465; STARTTLS port 587. Use “None” only for a local test server.">
              <Segmented label="SMTP security" value={form.smtpSecurity} onChange={(v) => { set('smtpSecurity', v); set('smtpPort', v === 'ssl' ? 465 : v === 'starttls' ? 587 : 25); }} options={[['starttls', 'STARTTLS'], ['ssl', 'SSL/TLS'], ['none', 'None']]} />
            </Field>
            <div className="grid gap-4 grid-cols-1 tab:grid-cols-2">
              <Field label="Username" hint="Leave empty if the server doesn’t need a login."><input className={input} autoComplete="off" value={form.smtpUsername} onChange={(e) => set('smtpUsername', e.target.value)} /></Field>
              <SecretInput label="Password" {...secretProps('smtpPassword')} />
            </div>
            <Field label="From email" error={errors.smtpFromEmail} hint="Must be an address your server is allowed to send as."><input className={input} type="email" value={form.smtpFromEmail} placeholder="orders@tallyshop.co.ke" onChange={(e) => set('smtpFromEmail', e.target.value)} /></Field>
          </>
        )}
        {emailOn && (
          <>
            <div className="grid gap-4 grid-cols-1 tab:grid-cols-2">
              <Field label="From name" hint={`Defaults to “${storeName}”.`}><input className={input} value={form.emailFromName} maxLength={80} placeholder={storeName} onChange={(e) => set('emailFromName', e.target.value)} /></Field>
              <Field label="Reply-to (optional)" error={errors.emailReplyTo}><input className={input} type="email" value={form.emailReplyTo} placeholder="support@tallyshop.co.ke" onChange={(e) => set('emailReplyTo', e.target.value)} /></Field>
            </div>
            {editable && <TestBox kind="email" n={n} />}
          </>
        )}
      </Row>

      <Row title="SMS" description="Text messages to Kenyan numbers (07…, 01…) and international numbers with a + country code.">
        <Segmented label="SMS provider" value={form.smsProvider} onChange={(v) => set('smsProvider', v)} options={[['none', 'Off'], ['africastalking', 'Africa’s Talking'], ['belio', 'Belio']]} />
        {form.smsProvider === 'none' && <p className="text-sm text-[#667085]">No SMS are sent.</p>}
        {form.smsProvider === 'africastalking' && (
          <>
            <Field label="Environment" hint={form.atEnvironment === 'sandbox' ? 'Sandbox messages appear in the Africa’s Talking simulator, not on real phones. Username must be “sandbox”.' : 'Live messages are charged to your Africa’s Talking balance.'}>
              <Segmented label="Africa’s Talking environment" value={form.atEnvironment} onChange={(v) => { set('atEnvironment', v); if (v === 'sandbox') set('atUsername', 'sandbox'); else if (form.atUsername === 'sandbox') set('atUsername', ''); }} options={[['sandbox', 'Sandbox'], ['live', 'Live']]} />
            </Field>
            <div className="grid gap-4 grid-cols-1 tab:grid-cols-2">
              <Field label="Username" error={errors.atUsername} hint="Your app’s username (top of the AT dashboard)."><input className={input} value={form.atUsername} onChange={(e) => set('atUsername', e.target.value.trim())} /></Field>
              <SecretInput label="API key" placeholder="atsk_…" {...secretProps('atApiKey')} />
            </div>
            <Field label="Sender ID (optional)" error={errors.atSenderId} hint="An alphanumeric sender ID or shortcode approved on your account, e.g. TALLYSHOP. Leave empty to use the default. Ignored in sandbox.">
              <input className={input} value={form.atSenderId} maxLength={11} placeholder="TALLYSHOP" onChange={(e) => set('atSenderId', e.target.value)} />
            </Field>
          </>
        )}
        {form.smsProvider === 'belio' && (
          <>
            <div className="rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-[#344054]">
              Create an API key at <a className="font-semibold text-brand-700" href="https://cloud.belio.co.ke/team-overview/api-access-keys" target="_blank" rel="noreferrer">cloud.belio.co.ke → API Access Keys</a> with the <code className="text-xs">message.sms.send.oneway</code> scope. The service ID is on the <a className="font-semibold text-brand-700" href="https://cloud.belio.co.ke/services" target="_blank" rel="noreferrer">Services</a> page (copy icon on your SMS sender).
            </div>
            <div className="grid gap-4 grid-cols-1 tab:grid-cols-2">
              <Field label="Client ID" error={errors.belioClientId}><input className={input} autoComplete="off" value={form.belioClientId} onChange={(e) => set('belioClientId', e.target.value.trim())} /></Field>
              <SecretInput label="Client secret" {...secretProps('belioClientSecret')} />
            </div>
            <Field label="Service ID" error={errors.belioServiceId}><input className={input + ' font-mono'} value={form.belioServiceId} onChange={(e) => set('belioServiceId', e.target.value.trim())} /></Field>
          </>
        )}
        {smsOn && editable && <TestBox kind="sms" n={n} />}
      </Row>

      <Row title="Messages" description="What’s sent at each step, and on which channels. Use {placeholders} for details.">
        {(!emailOn || !smsOn) && (
          <p className="flex items-start gap-2 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-xs text-[#B54708]">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            {!emailOn && !smsOn ? 'Email and SMS are both off, so nothing is sent yet.' : !emailOn ? 'Email is off, so the email switches below have no effect.' : 'SMS is off, so the SMS switches below have no effect.'}
          </p>
        )}
        <ul className="flex flex-col divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0]">
          {keys.map((k) => {
            const t = form.templates[k];
            const i = info[k];
            const upd = (p: Partial<MessageTemplate>) => n.setTemplate(k, { ...t, ...p });
            return (
              <li key={k} className="flex flex-wrap items-center gap-4 px-4 py-3">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-semibold text-[#101828]">{i.name} {i.audience === 'staff' && <Badge dot={false}>Staff</Badge>}</p>
                  <p className="text-xs text-[#667085] line-clamp-1">{t.body}</p>
                  <p className="text-[11px] text-[#98A2B3]">{i.trigger}</p>
                </div>
                <label className={`flex items-center gap-2 text-xs ${i.smsAllowed ? 'text-[#344054]' : 'text-[#98A2B3]'}`} title={i.smsAllowed ? undefined : 'Email only'}>
                  <MessageSquare size={14} /> SMS <Toggle label={`${i.name} SMS`} checked={t.sms && i.smsAllowed} disabled={!i.smsAllowed} onChange={(v) => upd({ sms: v })} />
                </label>
                <label className="flex items-center gap-2 text-xs text-[#344054]"><Mail size={14} /> Email <Toggle label={`${i.name} email`} checked={t.email} onChange={(v) => upd({ email: v })} /></label>
                <button type="button" className={btn.icon} onClick={() => setEditing(k)} aria-label={`Edit ${i.name}`}><Pencil size={16} /></button>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-[#667085]">Order messages go out once orders are processed through the API. Password-reset and staff-invite messages are live now.</p>
      </Row>

      <Row title="Recent messages" description={`The last 30 messages and tests, kept for 90 days. Failed messages show why.`}>
        <div className="flex justify-end"><button type="button" className={btn.ghost} onClick={loadLog}><RefreshCw size={16} /> Refresh</button></div>
        {logError ? <p className="text-sm text-[#B42318]">{logError}</p> : !log ? (
          <p className="text-sm text-[#667085]">Loading…</p>
        ) : !log.length ? (
          <p className="rounded-lg border border-dashed border-[#D0D5DD] px-4 py-6 text-center text-sm text-[#667085]">Nothing sent yet. Send a test above.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0] text-sm">
            {log.map((l) => {
              const [key, sample] = l.event.split(':');
              const name = key === 'test' ? 'Test' : `${info[key as TemplateKey]?.name ?? key}${sample ? ' (sample)' : ''}`;
              return (
                <li key={l.id} className="flex flex-wrap items-start gap-3 px-4 py-2.5">
                  {l.status === 'sent' ? <CheckCircle2 size={16} className="mt-0.5 text-[#067647]" aria-label="Sent" /> : <XCircle size={16} className="mt-0.5 text-[#B42318]" aria-label="Failed" />}
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-[#101828]"><span className="font-medium">{name}</span> · {l.channel === 'sms' ? 'SMS' : 'Email'} to {l.recipient}</p>
                    {l.error && <p className="text-xs text-[#B42318]">{l.error}</p>}
                  </div>
                  <span className="text-xs text-[#667085] whitespace-nowrap">{new Date(l.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Row>

      {editing && (
        <TemplateModal
          key={editing} k={editing} n={n} storeName={storeName} editable={editable} emailOn={emailOn} smsOn={smsOn}
          onClose={() => setEditing(null)} onSent={loadLog}
        />
      )}
    </>
  );
}

function TemplateModal({ k, n, storeName, editable, emailOn, smsOn, onClose, onSent }: {
  k: TemplateKey; n: NotificationSettingsState; storeName: string; editable: boolean; emailOn: boolean; smsOn: boolean; onClose: () => void; onSent: () => void;
}) {
  const i = n.view!.templateInfo[k];
  const [t, setT] = useState<MessageTemplate>(n.form!.templates[k]);
  const [to, setTo] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>(emailOn || !i.smsAllowed ? 'email' : 'sms');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<TestResult | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const vars = { store_name: storeName, ...i.sample };
  const preview = fill(t.body, vars);
  const unknown = [...new Set([...t.body.matchAll(/\{(\w+)\}/g), ...t.subject.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].filter((x) => x !== 'store_name' && !i.placeholders.includes(x));

  const insert = (ph: string) => {
    const el = bodyRef.current;
    const token = `{${ph}}`;
    if (!el) { setT({ ...t, body: t.body + token }); return; }
    const { selectionStart: s, selectionEnd: e } = el;
    setT({ ...t, body: t.body.slice(0, s) + token + t.body.slice(e) });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + token.length, s + token.length); });
  };

  const send = async () => {
    setBusy(true); setRes(null);
    try { setRes(await notificationsApi.testTemplate(k, channel, to.trim(), t)); onSent(); }
    catch (e) { setRes({ ok: false, message: apiErrorMessage(e, 'Couldn’t send the sample.') }); }
    finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} width="max-w-2xl" title={`Edit “${i.name}”`} description={i.trigger}
      footer={<><button type="button" className={btn.secondary} onClick={onClose}>Cancel</button>
        {editable && <button type="button" className={btn.primary} disabled={!t.body.trim() || (t.email && !t.subject.trim())} onClick={() => { n.setTemplate(k, t); onClose(); }}>Done</button>}</>}>
      <div className="flex flex-col gap-4">
        <Field label="Email subject" hint={t.email ? undefined : 'Only used when email is on for this message.'}>
          <input className={input} value={t.subject} maxLength={200} onChange={(e) => setT({ ...t, subject: e.target.value })} />
        </Field>
        <Field label="Message" hint={`${preview.length} characters with sample values${i.smsAllowed ? ` · ${smsParts(preview.length)} SMS` : ''}. Blank lines become paragraphs in email.`}>
          <textarea ref={bodyRef} rows={6} className={textarea} value={t.body} maxLength={1000} onChange={(e) => setT({ ...t, body: e.target.value })} />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {['store_name', ...i.placeholders].map((v) => (
            <button key={v} type="button" onClick={() => insert(v)} className="px-2 py-1 rounded-md border border-[#D0D5DD] font-mono text-xs text-[#344054] hover:border-brand-300 hover:text-brand-700">{`{${v}}`}</button>
          ))}
        </div>
        {unknown.length > 0 && <p className="text-xs text-[#B42318]">Not filled in for this message: {unknown.map((u) => `{${u}}`).join(', ')}</p>}
        <div className="rounded-lg bg-[#F9FAFB] p-3 text-sm text-[#344054]">
          <p className="text-xs font-semibold text-[#667085] mb-1">Preview</p>
          {t.email && <p className="mb-1 font-semibold text-[#101828]">{fill(t.subject, vars)}</p>}
          <p className="whitespace-pre-line">{preview}</p>
        </div>
        {editable && (
          <div className="flex flex-col gap-2 rounded-lg border border-[#EAECF0] p-3">
            <p className="text-sm font-medium text-[#344054]">Send a sample</p>
            <div className="flex flex-wrap gap-2">
              {i.smsAllowed && (
                <select className={input + ' w-auto'} value={channel} onChange={(e) => { setChannel(e.target.value as 'email' | 'sms'); setRes(null); }} aria-label="Channel">
                  <option value="email" disabled={!emailOn}>Email{emailOn ? '' : ' (off)'}</option>
                  <option value="sms" disabled={!smsOn}>SMS{smsOn ? '' : ' (off)'}</option>
                </select>
              )}
              <input className={input + ' flex-1 min-w-[180px]'} value={to} onChange={(e) => setTo(e.target.value)} placeholder={channel === 'email' ? 'you@example.com' : '0712 345 678'} aria-label="Send the sample to" />
              <button type="button" className={btn.secondary} disabled={busy || !to.trim() || (channel === 'email' ? !emailOn : !smsOn)} onClick={() => void send()}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Send
              </button>
            </div>
            <p className="text-xs text-[#667085]">Uses sample values and your <em>saved</em> email/SMS provider.</p>
            <Result r={res} />
          </div>
        )}
      </div>
    </Modal>
  );
}
