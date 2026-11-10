import { useState, type ReactNode } from 'react';
import { apiEndpoint } from '../../config/enviroment';
import { apiErrorMessage } from '../../config/apiClient.ts';
import { toast } from '../common/toast.tsx';
import { getStore } from '../../config/store';
import { unlinkProvider, type SignInMethods, type SocialProvider } from '../../store/reducers/auth.reducer.ts';

const LOGOS: Record<SocialProvider | 'email', ReactNode> = {
  google: (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.28v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.37-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l3.99-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l3.99 3.1C6.22 6.88 8.87 4.77 12 4.77Z" />
    </svg>
  ),
  apple: (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden fill="#000">
      <path d="M16.37 12.73c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79a4.45 4.45 0 0 0-3.76 2.28c-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.78.74 2.99.72 1.24-.02 2.02-1.12 2.77-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66ZM14.1 5.98c.63-.77 1.06-1.83.94-2.89-.91.04-2.02.61-2.67 1.37-.58.68-1.1 1.77-.96 2.81 1.02.08 2.06-.52 2.7-1.3Z" />
    </svg>
  ),
  facebook: (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden>
      <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.88 11.85v-8.38H7.08V12h3.04V9.36c0-3 1.79-4.67 4.53-4.67 1.31 0 2.68.24 2.68.24v2.95h-1.51c-1.49 0-1.95.92-1.95 1.87V12h3.32l-.53 3.47h-2.79v8.38A12 12 0 0 0 24 12Z" />
    </svg>
  ),
  email: (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden className="text-brand-700">
      <path d="m2 7 8.165 5.715c.661.463.992.695 1.351.784a2 2 0 0 0 .968 0c.36-.09.69-.32 1.351-.784L22 7M6.8 20h10.4c1.68 0 2.52 0 3.162-.327a3 3 0 0 0 1.311-1.311C22 17.72 22 16.88 22 15.2V8.8c0-1.68 0-2.52-.327-3.162a3 3 0 0 0-1.311-1.311C19.72 4 18.88 4 17.2 4H6.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C2 6.28 2 7.12 2 8.8v6.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C4.28 20 5.12 20 6.8 20Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

function Row({ logo, title, status, children }: { logo: ReactNode; title: string; status: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg border border-[#eaecf0] bg-white">{logo}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#101828]">{title}</p>
        <p className="text-sm text-[#475467] truncate">{status}</p>
      </div>
      {children}
    </li>
  );
}

const btn = 'shrink-0 px-3.5 py-2 rounded-lg text-sm font-semibold border outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * Ways to sign in to this account: email + password, and each social provider.
 * "Connect" runs the provider's OAuth flow and comes back to /account/profile?linked=…
 */
export default function ConnectedAccounts({
  email,
  methods,
  failed,
  onRetry,
  onChange,
  onSetPassword,
}: {
  email: string;
  methods: SignInMethods | null;
  failed: boolean;
  onRetry: () => void;
  onChange: (m: SignInMethods) => void;
  /** Scrolls to the password fields. */
  onSetPassword: () => void;
}) {
  const [busy, setBusy] = useState<SocialProvider | null>(null);

  const connect = (p: SocialProvider) => {
    setBusy(p);
    window.location.assign(`${apiEndpoint}auth/oauth/${p}?link=1&next=${encodeURIComponent('/account/profile')}`);
  };

  const disconnect = async (p: SocialProvider, label: string) => {
    if (!window.confirm(`Disconnect ${label}? You won't be able to sign in with ${label} until you connect it again.`)) return;
    setBusy(p);
    try {
      onChange(await unlinkProvider(p));
      toast(`${label} disconnected`);
    } catch (err) {
      toast(apiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="sign-in-methods" className="w-full max-w-[848px] flex flex-col gap-3">
      <div>
        <h3 id="sign-in-methods" className="text-sm font-semibold text-black">Sign in with</h3>
        <p className="text-sm text-[#475467]">Connect accounts you can use to sign in to {getStore().storeName}.</p>
      </div>
      <ul className="rounded-xl border border-[#eaecf0] divide-y divide-[#eaecf0] bg-white">
        <Row
          logo={LOGOS.email}
          title="Email and password"
          status={!methods ? (failed ? 'Couldn’t load your sign-in options' : 'Loading…') : methods.password ? email : 'No password set yet'}
        >
          {!methods && failed && (
            <button type="button" onClick={onRetry} className={`${btn} bg-white border-[#d0d5dd] text-[#344054] hover:bg-[#f9fafb]`}>
              Retry
            </button>
          )}
          {methods && !methods.password && (
            <button type="button" onClick={onSetPassword} className={`${btn} bg-white border-[#d0d5dd] text-[#344054] hover:bg-[#f9fafb]`}>
              Set password
            </button>
          )}
          {methods?.password && <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#ECFDF3] text-[#067647] text-xs font-medium">Active</span>}
        </Row>
        {(methods?.providers ?? []).map((p) => (
          <Row
            key={p.provider}
            logo={LOGOS[p.provider]}
            title={p.label}
            status={p.linked ? `Connected${p.email ? ` · ${p.email}` : ''}` : p.available ? 'Not connected' : 'Not available on this store yet'}
          >
            {p.linked ? (
              <button type="button" disabled={busy !== null} onClick={() => disconnect(p.provider, p.label)} className={`${btn} bg-white border-[#d0d5dd] text-[#B42318] hover:bg-[#FEF3F2]`}>
                {busy === p.provider ? 'Disconnecting…' : 'Disconnect'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!p.available || busy !== null}
                title={p.available ? `Connect ${p.label}` : `${p.label} sign-in isn't set up yet`}
                onClick={() => connect(p.provider)}
                className={`${btn} bg-white border-brand-700 text-brand-700 hover:bg-brand-50`}
              >
                {busy === p.provider ? 'Redirecting…' : 'Connect'}
              </button>
            )}
          </Row>
        ))}
      </ul>
    </section>
  );
}
