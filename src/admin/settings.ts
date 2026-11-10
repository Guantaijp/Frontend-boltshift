import type { ShippingConfig } from '../config/shipping';
import type { CurrencyInfo, FooterColumn, FooterConfig, FooterLayout, SocialLinks } from '../config/store';
import { adminClient as client, data } from './api';

/** Settings → Store, as stored on the server. */
export interface StoreSettings {
  storeName: string;
  logo: string;
  supportEmail: string;
  supportPhone: string;
  address: string;
  /** ISO 4217 code, e.g. "KES". */
  currency: string;
  timeZone: string;
  maintenance: boolean;
  maintenanceMessage: string;
  /** Footer social icons: platform → profile URL. */
  socialLinks: SocialLinks;
  /** Optional line under the footer copyright. */
  footerText: string;
  /** Footer design and link columns. */
  footer: FooterConfig;
}

export interface StoreSettingsAdmin {
  settings: StoreSettings & { updatedAt: string; updatedBy: string };
  currencies: CurrencyInfo[];
  timeZones: string[];
  /** Set after a save that converted prices. */
  converted?: { products: number; vouchers: number } | null;
}

export const settingsApi = {
  getStore: () => data(client.get<StoreSettingsAdmin>('admin/settings/store')),
  /** `conversionRate`: only when changing currency — 1 old unit = rate new units. */
  saveStore: (s: StoreSettings, conversionRate?: number) =>
    data(client.put<StoreSettingsAdmin>('admin/settings/store', conversionRate === undefined ? s : { ...s, conversionRate })),
};

export type FooterAiStatus = { available: true; provider: string; model: string } | { available: false; reason: string };
export interface FooterDraft { tagline: string; footerText: string; columns: FooterColumn[]; provider: string; model: string }

/** Footer: "Write with AI". Drafts only; nothing is saved until Settings is saved. */
export const footerAiApi = {
  status: () => data(client.get<FooterAiStatus>('admin/settings/footer/ai/status')),
  draft: (layout: FooterLayout, notes: string) =>
    data(client.post<FooterDraft>('admin/settings/footer/ai', { layout, notes }, { timeout: 120_000 })),
};

// ---------- Payments ----------

export type SecretField = 'mpesaConsumerKey' | 'mpesaConsumerSecret' | 'mpesaPasskey' | 'cardPublicKey' | 'cardSecretKey';
export type CardProvider = 'paystack' | 'flutterwave' | 'pesapal';

/** The non-secret payment settings (what the form edits directly). */
export interface PaymentForm {
  mpesaEnabled: boolean;
  mpesaMode: 'paybill' | 'till';
  mpesaShortcode: string;
  mpesaTillNumber: string;
  mpesaAccountReference: string;
  mpesaEnvironment: 'sandbox' | 'live';
  mpesaCallbackUrl: string;
  cardEnabled: boolean;
  cardProvider: CardProvider;
  cardEnvironment: 'test' | 'live';
  codEnabled: boolean;
  codMaxOrder: number | null;
}

export interface SecretState { set: boolean; hint: string; unreadable: boolean }

export interface PaymentSettingsAdmin extends PaymentForm {
  secrets: Record<SecretField, SecretState>;
  cardPublicKeyPlain: string;
  defaultCallbackUrl: string;
  updatedBy: string;
  updatedAt: string;
}

/** Credentials: omit to keep, '' to clear, a value to replace. */
export type PaymentPayload = PaymentForm & Partial<Record<SecretField, string>>;

export interface TestResult { ok: boolean; message: string }
export interface PushStatus { state: 'pending' | 'paid' | 'cancelled' | 'failed'; message: string }

export const paymentsApi = {
  get: () => data(client.get<PaymentSettingsAdmin>('admin/settings/payments')),
  save: (p: PaymentPayload) => data(client.put<PaymentSettingsAdmin>('admin/settings/payments', p)),
  testMpesa: (p: PaymentPayload) => data(client.post<TestResult>('admin/settings/payments/test/mpesa', p)),
  testCard: (p: PaymentPayload) => data(client.post<TestResult>('admin/settings/payments/test/card', p)),
  testPush: (p: PaymentPayload, phone: string) =>
    data(client.post<{ checkoutRequestId: string; message: string }>('admin/settings/payments/mpesa/test-push', { ...p, phone })),
  pushStatus: (p: PaymentPayload, checkoutRequestId: string) =>
    data(client.post<PushStatus>('admin/settings/payments/mpesa/test-push/status', { ...p, checkoutRequestId })),
};

// ---------- Shipping ----------

export interface ShippingSettingsAdmin {
  config: ShippingConfig;
  counties: string[];
  updatedBy: string;
  updatedAt: string;
}

export const shippingApi = {
  get: () => data(client.get<ShippingSettingsAdmin>('admin/settings/shipping')),
  save: (c: ShippingConfig) => data(client.put<ShippingSettingsAdmin>('admin/settings/shipping', c)),
};

// ---------- Taxes & invoices ----------

export type EtimsEnv = 'sandbox' | 'production';

/** The fields the Taxes tab edits. */
export interface TaxForm {
  vatRate: number;
  kraPin: string;
  pricesIncludeVat: boolean;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  etimsEnabled: boolean;
  etimsEnvironment: EtimsEnv;
  etimsBranchId: string;
  etimsDeviceSerial: string;
}

export interface TaxSettingsAdmin extends TaxForm {
  lastInvoiceNumber: number | null;
  nextInvoice: string;
  /** The device has a working communication key for the current PIN/branch/serial/environment. */
  etimsReady: boolean;
  etimsKeyHint: string;
  etimsDevice: Record<string, string> | null;
  etimsInitializedAt: string | null;
  etimsUrl: string;
  updatedBy: string;
  updatedAt: string;
}

export const taxesApi = {
  get: () => data(client.get<TaxSettingsAdmin>('admin/settings/taxes')),
  save: (f: TaxForm) => data(client.put<TaxSettingsAdmin>('admin/settings/taxes', f)),
  initEtims: (b: { etimsEnvironment: EtimsEnv; kraPin: string; etimsBranchId: string; etimsDeviceSerial: string; cmcKey?: string }) =>
    data(client.post<TaxSettingsAdmin & { message: string }>('admin/settings/taxes/etims/initialize', b)),
  testEtims: () => data(client.post<TestResult>('admin/settings/taxes/etims/test')),
  resetEtims: () => data(client.post<TaxSettingsAdmin>('admin/settings/taxes/etims/reset')),
};

// ---------- Notifications ----------

export type EmailProvider = 'none' | 'gmail' | 'smtp';
export type SmsProvider = 'none' | 'africastalking' | 'belio';
export type NotifySecret = 'gmailAppPassword' | 'smtpPassword' | 'atApiKey' | 'belioClientSecret';
export type TemplateKey = 'order_confirmed' | 'order_shipped' | 'order_delivered' | 'refund_issued' | 'password_reset' | 'staff_invite';

export interface MessageTemplate { sms: boolean; email: boolean; subject: string; body: string }

export interface TemplateInfo {
  name: string;
  audience: 'customer' | 'staff';
  trigger: string;
  smsAllowed: boolean;
  placeholders: string[];
  sample: Record<string, string>;
}

/** The non-secret notification settings (what the form edits directly). */
export interface NotificationForm {
  emailProvider: EmailProvider;
  emailFromName: string;
  emailReplyTo: string;
  gmailAddress: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecurity: 'ssl' | 'starttls' | 'none';
  smtpUsername: string;
  smtpFromEmail: string;
  smsProvider: SmsProvider;
  atEnvironment: 'sandbox' | 'live';
  atUsername: string;
  atSenderId: string;
  belioClientId: string;
  belioServiceId: string;
  templates: Record<TemplateKey, MessageTemplate>;
}

export interface NotificationSettingsAdmin extends NotificationForm {
  secrets: Record<NotifySecret, SecretState>;
  templateInfo: Record<TemplateKey, TemplateInfo>;
  updatedBy: string;
  updatedAt: string;
}

/** Credentials: omit to keep, '' to clear, a value to replace. */
export type NotificationPayload = NotificationForm & Partial<Record<NotifySecret, string>>;

export interface NotificationLogEntry {
  id: number;
  createdAt: string;
  event: string;
  channel: 'email' | 'sms';
  provider: string;
  recipient: string;
  status: 'sent' | 'failed';
  error: string;
}

export const notificationsApi = {
  get: () => data(client.get<NotificationSettingsAdmin>('admin/settings/notifications')),
  save: (p: NotificationPayload) => data(client.put<NotificationSettingsAdmin>('admin/settings/notifications', p)),
  log: () => data(client.get<NotificationLogEntry[]>('admin/settings/notifications/log')),
  checkEmail: (p: NotificationPayload) => data(client.post<TestResult>('admin/settings/notifications/check/email', p)),
  testEmail: (p: NotificationPayload, to: string) => data(client.post<TestResult>('admin/settings/notifications/test/email', { ...p, to })),
  checkSms: (p: NotificationPayload) => data(client.post<TestResult>('admin/settings/notifications/check/sms', p)),
  testSms: (p: NotificationPayload, to: string) => data(client.post<TestResult>('admin/settings/notifications/test/sms', { ...p, to })),
  testTemplate: (key: TemplateKey, channel: 'email' | 'sms', to: string, template: MessageTemplate) =>
    data(client.post<TestResult>('admin/settings/notifications/test/template', { key, channel, to, template })),
};

// ---------- AI ----------

export type AiProvider = 'anthropic' | 'openai' | 'mistral';
export type AiKeyField = 'anthropicApiKey' | 'openaiApiKey' | 'mistralApiKey';

/** The non-secret AI settings (what the form edits directly). */
export interface AiForm {
  enabled: boolean;
  defaultProvider: AiProvider;
  anthropicEnabled: boolean;
  anthropicModel: string;
  openaiEnabled: boolean;
  openaiModel: string;
  mistralEnabled: boolean;
  mistralModel: string;
  /** Chat assistant in the admin (uses each staff member's own permissions). */
  adminAssistant: boolean;
  /** Shopping assistant on the storefront. */
  shopAssistant: boolean;
}

export interface AiSettingsAdmin {
  enabled: boolean;
  defaultProvider: AiProvider;
  providers: Record<AiProvider, { enabled: boolean; model: string; key: SecretState }>;
  /** Models offered for each provider; the first is recommended. */
  catalog: Record<AiProvider, { id: string; label: string; note: string }[]>;
  adminAssistant: boolean;
  shopAssistant: boolean;
  updatedBy: string;
  updatedAt: string;
}

/** API keys: omit to keep, '' to remove, a value to replace. */
export type AiPayload = AiForm & Partial<Record<AiKeyField, string>>;
export interface AiTestResult extends TestResult { models: string[] }
export interface AiTryResult { ok: boolean; text: string; message?: string; model: string; ms: number; inputTokens?: number; outputTokens?: number }

/** Totals for a group of AI calls. */
export interface AiUsageTotals {
  calls: number;
  succeeded: number;
  failed: number;
  /** Percent, one decimal; null when there were no calls. */
  successRate: number | null;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  /** Average time of successful calls, ms. */
  avgMs: number;
}

export interface AiUsageCall {
  id: number;
  at: string;
  feature: string;
  featureLabel: string;
  kind: 'text' | 'image';
  provider: AiProvider;
  model: string;
  status: 'success' | 'failed';
  error: string;
  attempt: number;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  prompt: string;
  promptChars: number;
  response: string;
  responseChars: number;
  actorName: string;
}

export interface AiUsageReport {
  days: number;
  totals: AiUsageTotals;
  byProvider: (AiUsageTotals & { provider: AiProvider; model: string })[];
  byFeature: (AiUsageTotals & { feature: string; label: string })[];
  byDay: (AiUsageTotals & { date: string })[];
  topErrors: { error: string; count: number; last: string }[];
  calls: AiUsageCall[];
  total: number;
  page: number;
  perPage: number;
  features: { value: string; label: string }[];
}

export interface AiUsageQuery {
  days?: number;
  provider?: AiProvider;
  status?: 'success' | 'failed';
  feature?: string;
  page?: number;
  perPage?: number;
}

export const aiApi = {
  get: () => data(client.get<AiSettingsAdmin>('admin/settings/ai')),
  save: (p: AiPayload) => data(client.put<AiSettingsAdmin>('admin/settings/ai', p)),
  test: (p: AiPayload, provider: AiProvider) => data(client.post<AiTestResult>('admin/settings/ai/test', { ...p, provider })),
  try: (p: AiPayload, provider: AiProvider, prompt: string) => data(client.post<AiTryResult>('admin/settings/ai/try', { ...p, provider, prompt })),
  usage: (q: AiUsageQuery) => data(client.get<AiUsageReport>('admin/settings/ai/usage', { params: q })),
};
