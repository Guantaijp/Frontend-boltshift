import { ClipboardEvent, FormEvent, KeyboardEvent, ReactNode, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { StoreBrand } from '../../components/common/StoreBrand';
import { useStore } from '../../config/store';
import { apiErrorMessage } from '../../config/apiClient';
import { useAdmin } from '../auth';
import { Field, btn, input } from '../ui';

/** Accounts created by the backend when SEED_DEMO_STAFF=true (dev only). */
const DEV_ACCOUNTS = [
  ['john@tallyshop.co.ke', 'Super Admin'],
  ['mary@tallyshop.co.ke', 'Store Manager'],
  ['brian@tallyshop.co.ke', 'Catalog Manager'],
  ['faith@tallyshop.co.ke', 'Order Agent'],
  ['kevin@tallyshop.co.ke', 'Support Agent'],
  ['aisha@tallyshop.co.ke', 'Marketing'],
  ['peter@tallyshop.co.ke', 'Finance'],
];

export default function AdminLogin() {
  const { user, status, login, verifyTwoFactor } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/';

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState('');
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  if (status === 'loading') return <AuthLoading />;
  if (user) return <Navigate to={from} replace />;

  const submitCredentials = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) return setError('Enter your work email and password.');
    setLoading(true);
    try {
      const r = await login(email.trim(), password, remember);
      if (r.requiresTwoFactor) {
        setChallenge(r.challengeToken);
        setStep('otp');
        setTimeout(() => refs.current[0]?.focus(), 0);
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const submitOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (code.join('').length < 6) return;
    setError('');
    setLoading(true);
    try {
      await verifyTwoFactor(challenge, code.join(''));
      navigate(from, { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err));
      setCode(['', '', '', '', '', '']);
      refs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const backToCredentials = () => {
    setStep('credentials');
    setError('');
    setChallenge('');
    setCode(['', '', '', '', '', '']);
  };

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...code]; next[i] = d; setCode(next);
    if (d && i < 5) refs.current[i + 1]?.focus();
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !code[i] && i > 0) refs.current[i - 1]?.focus();
  };
  const onPaste = (e: ClipboardEvent) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!digits) return;
    e.preventDefault();
    setCode(Array.from({ length: 6 }, (_, i) => digits[i] ?? ''));
    refs.current[Math.min(digits.length, 5)]?.focus();
  };

  return (
    <AuthLayout>
      {step === 'credentials' ? (
        <form onSubmit={submitCredentials} className="flex flex-col gap-6" noValidate>
          <div>
            <h1 className="text-3xl font-semibold text-[#101828]">Staff sign in</h1>
            <p className="mt-2 text-[#475467]">Welcome back. Sign in to manage the store.</p>
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <Field label="Work email">
            <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@tallyshop.co.ke" autoComplete="username" required autoFocus />
          </Field>
          <Field label="Password">
            <div className="relative">
              <input className={input + ' pr-10'} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#667085] hover:text-[#344054]">
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>
          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-[#344054]"><input type="checkbox" className="accent-brand-700" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in</label>
            <a href="#forgot" onClick={(e) => { e.preventDefault(); setError('Ask a Super Admin to reset your password.'); }} className="font-semibold text-brand-700 hover:text-brand-800">Forgot password?</a>
          </div>
          <button type="submit" className={btn.primary + ' h-11'} disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>

          {import.meta.env.DEV && (
            <div className="rounded-xl border border-dashed border-[#D0D5DD] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">Seeded dev accounts</p>
              <p className="mt-1 text-xs text-[#667085]">One per role. The password is <code>SEED_STAFF_PASSWORD</code> in <code>backend/.env</code>.</p>
              <select className={input + ' mt-3'} value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Dev account">
                <option value="">Pick an account…</option>
                {DEV_ACCOUNTS.map(([e, role]) => <option key={e} value={e}>{role} — {e}</option>)}
              </select>
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={submitOtp} className="flex flex-col gap-6">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl border border-[#EAECF0] text-brand-700 shadow-sm"><ShieldCheck size={24} /></div>
          <div>
            <h1 className="text-3xl font-semibold text-[#101828]">Two-step verification</h1>
            <p className="mt-2 text-[#475467]">Enter the 6-digit code from your authenticator app for <b className="text-[#101828]">{email}</b>.</p>
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <div className="flex gap-2" onPaste={onPaste}>
            {code.map((d, i) => (
              <input
                key={i}
                ref={(el) => (refs.current[i] = el)}
                value={d}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => onKey(i, e)}
                inputMode="numeric"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                aria-label={`Digit ${i + 1}`}
                className={`w-full h-14 rounded-lg border text-center text-2xl font-semibold outline-none focus:ring-4 focus:ring-brand-100 ${d ? 'border-brand-600 text-brand-700' : 'border-[#D0D5DD] text-[#101828]'}`}
              />
            ))}
          </div>
          <button type="submit" className={btn.primary + ' h-11'} disabled={loading || code.join('').length < 6}>{loading ? 'Verifying…' : 'Verify and continue'}</button>
          <button type="button" className={btn.ghost + ' self-start'} onClick={backToCredentials}>
            <ArrowLeft size={16} /> Use a different account
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">{children}</div>;
}

/** Full-screen placeholder while the stored session is being checked. */
export function AuthLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white" role="status" aria-label="Loading">
      <span className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-700 animate-spin" />
    </div>
  );
}

/** Split layout shared by sign-in and accept-invite. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { storeName } = useStore();
  return (
    <div className="min-h-screen w-full grid desk:grid-cols-2 bg-white font-inter text-left">
      {/* Form side */}
      <div className="flex flex-col px-6 py-8 tab:px-16">
        <div className="flex items-center gap-2">
          <StoreBrand size="sm" textClassName="text-brand-800" />
          <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 text-xs font-semibold">Admin</span>
        </div>
        <div className="flex-1 flex items-center justify-center py-12">
          <div className="w-full max-w-[380px]">{children}</div>
        </div>
        <p className="flex items-center gap-2 text-xs text-[#667085]"><Lock size={14} /> Restricted area. All sign-ins and actions are logged.</p>
      </div>

      {/* Brand side */}
      <div className="hidden desk:flex flex-col justify-end p-12 bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/5" aria-hidden />
        <div className="absolute top-40 -left-16 w-64 h-64 rounded-full bg-white/5" aria-hidden />
        <div className="relative max-w-lg">
          <p className="text-sm font-semibold text-brand-200">{storeName} Admin</p>
          <h2 className="mt-3 text-4xl font-semibold leading-tight">Run your store from one place.</h2>
          <p className="mt-4 text-lg text-brand-100">Products, stock, orders and returns — with the right access for every member of your team.</p>
          <div className="mt-10 grid grid-cols-3 gap-4">
            {[['Orders today', '48'], ['Revenue today', 'KSh 296K'], ['Low stock', '9']].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white/10 p-4">
                <p className="text-xs text-brand-100">{k}</p>
                <p className="mt-1 text-xl font-semibold">{v}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
