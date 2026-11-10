import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bot, Loader2, Send, ShoppingBag, Sparkles, Wifi } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { AiForm, AiKeyField, AiPayload, AiProvider, AiSettingsAdmin, AiTestResult, AiTryResult, aiApi } from '../settings';
import { Badge, Field, Toggle, btn, input, textarea } from '../ui';
import { Result, Row, SecretInput } from './SettingsPayments';

export const PROVIDERS: Record<AiProvider, { name: string; console: string; keyPh: string; description: string }> = {
  anthropic: { name: 'Claude (Anthropic)', console: 'console.anthropic.com', keyPh: 'sk-ant-…', description: 'Strong at writing, reasoning and following store rules.' },
  openai: { name: 'OpenAI', console: 'platform.openai.com', keyPh: 'sk-…', description: 'GPT models.' },
  mistral: { name: 'Mistral', console: 'console.mistral.ai', keyPh: '', description: 'European provider; data stays in the EU.' },
};
const ORDER: AiProvider[] = ['anthropic', 'openai', 'mistral'];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const keyOf = (p: AiProvider) => `${p}ApiKey` as AiKeyField;
const enabledOf = (p: AiProvider) => `${p}Enabled` as const;
const modelOf = (p: AiProvider) => `${p}Model` as const;

const toForm = (v: AiSettingsAdmin): AiForm => ({
  enabled: v.enabled,
  defaultProvider: v.defaultProvider,
  anthropicEnabled: v.providers.anthropic.enabled,
  anthropicModel: v.providers.anthropic.model,
  openaiEnabled: v.providers.openai.enabled,
  openaiModel: v.providers.openai.model,
  mistralEnabled: v.providers.mistral.enabled,
  mistralModel: v.providers.mistral.model,
  adminAssistant: v.adminAssistant ?? false,
  shopAssistant: v.shopAssistant ?? false,
});

type Errors = Partial<Record<keyof AiForm | AiKeyField, string>>;

/** State for Settings → AI: loaded from and saved to the server. */
export function useAiSettings() {
  const [view, setView] = useState<AiSettingsAdmin | null>(null);
  const [saved, setSaved] = useState<AiForm | null>(null);
  const [form, setForm] = useState<AiForm | null>(null);
  /** Keys typed in this session ('' = remove). Untouched keys aren't sent. */
  const [secrets, setSecrets] = useState<Partial<Record<AiKeyField, string>>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const apply = useCallback((v: AiSettingsAdmin) => {
    setView(v);
    setSaved(toForm(v));
    setForm(toForm(v));
    setSecrets({});
    setErrors({});
  }, []);

  const load = useCallback(() => {
    setLoadError(null);
    aiApi.get().then(apply).catch((e) => setLoadError(apiErrorMessage(e, 'Couldn’t load AI settings.')));
  }, [apply]);
  useEffect(load, [load]);

  const set = <K extends keyof AiForm>(k: K, v: AiForm[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const setSecret = (k: AiKeyField, v: string) => {
    setSecrets((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const dirty = !!form && !!saved && (!same(form, saved) || Object.keys(secrets).length > 0);
  const payload = (): AiPayload | null => (form ? { ...form, ...Object.fromEntries(Object.entries(secrets).map(([k, v]) => [k, v.trim()])) } : null);

  /** Whether a key will be present after saving (typed now, or stored and not removed). */
  const has = (p: AiProvider) => {
    const k = keyOf(p);
    return k in secrets ? !!secrets[k]?.trim() : !!view?.providers[p].key.set && !view.providers[p].key.unreadable;
  };

  const validate = (): Errors => {
    if (!form) return {};
    const e: Errors = {};
    for (const p of ORDER) {
      if (!form[enabledOf(p)]) continue;
      if (!has(p)) e[keyOf(p)] = `Required to turn on ${PROVIDERS[p].name}`;
      if (!form[modelOf(p)].trim()) e[modelOf(p)] = 'Choose a model';
    }
    if (form.enabled && !form[enabledOf(form.defaultProvider)]) e.defaultProvider = 'Turn this provider on, or pick another default';
    return e;
  };

  /** Returns true when saved (or nothing to save). Throws an error message on failure. */
  const save = async (): Promise<boolean> => {
    if (!dirty) return true;
    const e = validate();
    if (Object.values(e).some(Boolean)) { setErrors(e); throw new Error('Fix the highlighted AI fields before saving.'); }
    try {
      apply(await aiApi.save(payload()!));
      return true;
    } catch (err) {
      throw new Error(apiErrorMessage(err, 'Couldn’t save AI settings.'));
    }
  };

  const discard = () => { if (saved) { setForm(saved); setSecrets({}); setErrors({}); } };

  return { view, form, secrets, errors, loadError, load, set, setSecret, dirty, save, discard, payload, has };
}

export type AiSettingsState = ReturnType<typeof useAiSettings>;

export function AiTab({ a, editable }: { a: AiSettingsState; editable: boolean }) {
  const { view, form, secrets, errors, set, setSecret } = a;
  const [tests, setTests] = useState<Partial<Record<AiProvider, AiTestResult>>>({});
  /** Models each key can use, from the last successful test. */
  const [live, setLive] = useState<Partial<Record<AiProvider, string[]>>>({});
  const [busy, setBusy] = useState<AiProvider | 'try' | null>(null);
  const [tryWith, setTryWith] = useState<AiProvider>('anthropic');
  const [prompt, setPrompt] = useState('Write a two-sentence product description for a stainless steel water bottle.');
  const [answer, setAnswer] = useState<AiTryResult | null>(null);

  // A test result describes the key and model it ran with; clear it when they change.
  const sig = (p: AiProvider) => JSON.stringify([secrets[keyOf(p)], form?.[modelOf(p)]]);
  const sigs = ORDER.map(sig).join('|');
  useEffect(() => setTests({}), [sigs]);

  if (!form || !view) {
    return (
      <div className="py-16 flex flex-col items-center gap-3 text-sm text-[#475467]">
        {a.loadError ? (
          <>
            <p className="flex items-center gap-2 text-[#B42318]"><AlertTriangle size={16} /> {a.loadError}</p>
            <button type="button" className={btn.secondary} onClick={a.load}>Try again</button>
          </>
        ) : <p className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading AI settings…</p>}
      </div>
    );
  }

  const test = async (p: AiProvider) => {
    const body = a.payload();
    if (!body) return;
    setBusy(p);
    try {
      const r = await aiApi.test(body, p);
      setTests((t) => ({ ...t, [p]: r }));
      if (r.models.length) {
        setLive((l) => ({ ...l, [p]: r.models }));
        // No model chosen yet: pick the first catalog model this key can use.
        if (!form[modelOf(p)]) set(modelOf(p), view.catalog[p].find((m) => r.models.includes(m.id))?.id ?? view.catalog[p][0].id);
      }
    } catch (e) {
      setTests((t) => ({ ...t, [p]: { ok: false, message: apiErrorMessage(e, 'The test couldn’t run.'), models: [] } }));
    } finally {
      setBusy(null);
    }
  };

  const tryIt = async () => {
    const body = a.payload();
    if (!body) return;
    setBusy('try');
    setAnswer(null);
    try {
      setAnswer(await aiApi.try(body, tryWith, prompt));
    } catch (e) {
      setAnswer({ ok: false, text: '', message: apiErrorMessage(e, 'Couldn’t send the prompt.'), model: form[modelOf(tryWith)], ms: 0 });
    } finally {
      setBusy(null);
    }
  };

  const ready = (p: AiProvider) => a.has(p) && !!form[modelOf(p)].trim();
  const on = ORDER.filter((p) => form[enabledOf(p)]);

  return (
    <>
      <Row title="AI features" description="Connect one or more AI providers. You choose later which parts of the store use AI.">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles size={18} className="text-[#7F56D9]" /><span className="text-sm font-semibold text-[#101828]">AI assistant</span>
          <Badge tone={view.enabled ? 'green' : 'gray'}>{view.enabled ? 'On' : 'Off'}</Badge>
        </div>
        <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle label="AI features" checked={form.enabled} onChange={(v) => set('enabled', v)} disabled={!editable} /> Allow AI features to call these providers</label>
        <Field label="Default provider" hint={errors.defaultProvider ? undefined : 'Used unless a feature asks for a specific provider'} error={errors.defaultProvider}>
          <select className={input + ' max-w-sm'} value={form.defaultProvider} onChange={(e) => set('defaultProvider', e.target.value as AiProvider)}>
            {ORDER.map((p) => <option key={p} value={p}>{PROVIDERS[p].name}{form[enabledOf(p)] ? '' : ' (off)'}</option>)}
          </select>
        </Field>
      </Row>

      <Row title="Chat assistants" description="Chatbots that use the default provider above. Every message costs tokens; see AI usage.">
        <label className="flex items-start gap-3">
          <span className="mt-0.5"><Toggle label="Admin assistant" checked={form.adminAssistant} onChange={(v) => set('adminAssistant', v)} disabled={!editable} /></span>
          <span>
            <span className="flex items-center gap-2 text-sm font-medium text-[#101828]"><Bot size={16} className="text-brand-700" /> Admin assistant</span>
            <span className="block text-xs text-[#667085]">Answers staff questions about products, orders, bookings, customers, returns and sales. It only sees what each person’s role allows, and it only reads — it never changes anything.</span>
          </span>
        </label>
        <label className="flex items-start gap-3">
          <span className="mt-0.5"><Toggle label="Shopping assistant" checked={form.shopAssistant} onChange={(v) => set('shopAssistant', v)} disabled={!editable} /></span>
          <span>
            <span className="flex items-center gap-2 text-sm font-medium text-[#101828]"><ShoppingBag size={16} className="text-brand-700" /> Shopping assistant</span>
            <span className="block text-xs text-[#667085]">A chat on the store: finds products, checks stock, fills the cart, places orders, sends M-Pesa prompts, and shows customers their orders. Prices and stock always come from your catalogue.</span>
          </span>
        </label>
        {(form.adminAssistant || form.shopAssistant) && !form.enabled && <p className="text-xs text-[#B54708]">Turn on “Allow AI features” above too, or the assistants stay hidden.</p>}
      </Row>

      {ORDER.map((p) => {
        const info = PROVIDERS[p];
        const state = view.providers[p];
        const catalog = view.catalog[p];
        const current = form[modelOf(p)];
        // Other chat models this key can use (after a test), plus a saved model not in the catalog.
        const extra = [...new Set([...(live[p] ?? []), ...(current ? [current] : [])])].filter((m) => !catalog.some((c) => c.id === m));
        const picked = catalog.find((c) => c.id === current);
        const unavailable = live[p] && current && !live[p]!.includes(current);
        return (
          <Row key={p} title={info.name} description={`${info.description} Get an API key at ${info.console}.`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-[#101828]">{info.name}</span>
              <Badge tone={state.enabled ? 'green' : 'gray'}>{state.enabled ? 'On' : 'Off'}</Badge>
              {view.defaultProvider === p && view.enabled && <Badge tone="violet" dot={false}>Default</Badge>}
            </div>
            <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle label={info.name} checked={form[enabledOf(p)]} onChange={(v) => set(enabledOf(p), v)} disabled={!editable} /> Use {info.name}</label>
            <SecretInput label="API key" field={keyOf(p)} state={state.key} value={secrets[keyOf(p)]} onChange={(v) => setSecret(keyOf(p), v)} placeholder={info.keyPh} error={errors[keyOf(p)]} />
            <Field
              label="Model"
              error={errors[modelOf(p)] ?? (unavailable ? 'This key can’t use this model. Pick another.' : undefined)}
              hint={picked ? picked.note : live[p] ? `${live[p]!.length} models available to this key` : undefined}
            >
              <select className={input + ' max-w-md'} value={current} onChange={(e) => set(modelOf(p), e.target.value)}>
                {!current && <option value="">Choose a model</option>}
                <optgroup label="Recommended models">
                  {catalog.map((m) => <option key={m.id} value={m.id}>{m.label} — {m.note}</option>)}
                </optgroup>
                {extra.length > 0 && (
                  <optgroup label={live[p] ? 'Other models this key can use' : 'Saved model'}>
                    {extra.map((m) => <option key={m} value={m}>{m}</option>)}
                  </optgroup>
                )}
              </select>
            </Field>
            <div className="flex flex-col gap-2">
              <div><button type="button" className={btn.secondary} onClick={() => void test(p)} disabled={busy !== null || !editable || !a.has(p)}>{busy === p ? <Loader2 size={16} className="animate-spin" /> : <Wifi size={16} />} {busy === p ? 'Testing…' : 'Test connection'}</button></div>
              <Result r={tests[p] ?? null} />
            </div>
          </Row>
        );
      })}

      <Row title="Try it" description="Send one prompt to check the whole setup. Uses the values on this page, saved or not. Costs a few tokens.">
        <Field label="Provider">
          <select className={input + ' max-w-sm'} value={tryWith} onChange={(e) => { setTryWith(e.target.value as AiProvider); setAnswer(null); }}>
            {ORDER.map((p) => <option key={p} value={p} disabled={!ready(p)}>{PROVIDERS[p].name}{ready(p) ? ` · ${form[modelOf(p)]}` : ' (needs a key and model)'}</option>)}
          </select>
        </Field>
        <Field label="Prompt" hint={`${prompt.length}/2000`}>
          <textarea rows={3} className={textarea + ' resize-y'} value={prompt} maxLength={2000} onChange={(e) => setPrompt(e.target.value)} />
        </Field>
        <div><button type="button" className={btn.secondary} onClick={() => void tryIt()} disabled={busy !== null || !editable || !ready(tryWith) || !prompt.trim()}>{busy === 'try' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} {busy === 'try' ? 'Waiting for the answer…' : 'Send prompt'}</button></div>
        {answer && (answer.ok ? (
          <div className="rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-4">
            <p className="whitespace-pre-wrap text-sm text-[#101828]">{answer.text}</p>
            <p className="mt-2 text-xs text-[#667085]">{PROVIDERS[tryWith].name} · {answer.model} · {(answer.ms / 1000).toFixed(1)} s{answer.inputTokens !== undefined ? ` · ${answer.inputTokens.toLocaleString()} tokens in, ${(answer.outputTokens ?? 0).toLocaleString()} out` : ''}</p>
          </div>
        ) : <Result r={{ ok: false, message: answer.message ?? 'No answer.' }} />)}
        {!on.length && <p className="text-xs text-[#667085]">Tip: you can try a provider before turning it on.</p>}
      </Row>

      <p className="pt-4 text-xs text-[#667085]">API keys are encrypted on the server and never sent back to the browser. Last saved by {view.updatedBy || 'System'} · {new Date(view.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
    </>
  );
}
