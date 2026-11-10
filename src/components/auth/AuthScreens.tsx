import { ClipboardEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell } from '../common/Shells';
import { Field, btnLink, btnPrimary, inputCls } from '../common/ui';
import { useSelector } from 'react-redux';
import { apiErrorMessage } from '../../config/apiClient';
import { requestPasswordReset, resetPassword } from '../../store/reducers/auth.reducer';
import type { RootState } from '../../store';
import { toast } from '../common/toast';

const ErrorBox = ({ message, children }: { message: string; children?: React.ReactNode }) => (
  <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
    {message}
    {children}
  </div>
);

const KeyIcon = () => (
  <svg width={28} height={28} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path d="M17 8.99994C17 8.48812 16.8047 7.9763 16.4142 7.58579C16.0237 7.19526 15.5118 7 15 7M15 15C18.3137 15 21 12.3137 21 9C21 5.68629 18.3137 3 15 3C11.6863 3 9 5.68629 9 9C9 9.27368 9.01832 9.54308 9.05381 9.80704C9.11218 10.2412 9.14136 10.4583 9.12172 10.5956C9.10125 10.7387 9.0752 10.8157 9.00469 10.9419C8.937 11.063 8.81771 11.1823 8.57913 11.4209L3.46863 16.5314C3.29568 16.7043 3.2092 16.7908 3.14736 16.8917C3.09253 16.9812 3.05213 17.0787 3.02763 17.1808C3 17.2959 3 17.4182 3 17.6627V19.4C3 19.9601 3 20.2401 3.10899 20.454C3.20487 20.6422 3.35785 20.7951 3.54601 20.891C3.75992 21 4.03995 21 4.6 21H7V19H9V17H11L12.5791 15.4209C12.8177 15.1823 12.937 15.063 13.0581 14.9953C13.1843 14.9248 13.2613 14.8987 13.4044 14.8783C13.5417 14.8586 13.7588 14.8878 14.193 14.9462C14.4569 14.9817 14.7263 15 15 15Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const MailIcon = () => (
  <svg width={28} height={28} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path d="M2 7l8.165 5.715c.661.463.992.695 1.351.784a2 2 0 0 0 .968 0c.36-.09.69-.32 1.351-.784L22 7M6.8 20h10.4c1.68 0 2.52 0 3.162-.327a3 3 0 0 0 1.311-1.311C22 17.72 22 16.88 22 15.2V8.8c0-1.68 0-2.52-.327-3.162a3 3 0 0 0-1.311-1.311C19.72 4 18.88 4 17.2 4H6.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C2 6.28 2 7.12 2 8.8v6.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C4.28 20 5.12 20 6.8 20Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const LockIcon = () => (
  <svg width={28} height={28} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path d="M17 11V8A5 5 0 0 0 7 8v3m1.8 10h6.4c1.68 0 2.52 0 3.162-.327a3 3 0 0 0 1.311-1.311C20 18.72 20 17.88 20 16.2v-.4c0-1.68 0-2.52-.327-3.162a3 3 0 0 0-1.311-1.311C17.72 11 16.88 11 15.2 11H8.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C4 13.28 4 14.12 4 15.8v.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C6.28 21 7.12 21 8.8 21Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const CheckIcon = () => (
  <svg width={28} height={28} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path d="M7.5 12l3 3 6-6m5.5 3c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * /auth/social?next=… or ?error=… — where the API sends shoppers after Google / Apple /
 * Facebook sign-in. The session cookie is already set; App's restoreSession() picks it up.
 */
export function SocialAuthComplete() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const error = params.get('error');
  const nextParam = params.get('next') ?? '/';
  const next = /^\/(?![/\\])/.test(nextParam) ? nextParam : '/';
  const { jwt, initialized, user } = useSelector((s: RootState) => s.auth);
  const done = useRef(false);

  useEffect(() => {
    if (error || !initialized || !jwt || done.current) return;
    done.current = true;
    const name = 'first_name' in user ? user.first_name : '';
    toast(name ? `Welcome, ${name}!` : 'You’re signed in');
    navigate(next, { replace: true });
  }, [error, initialized, jwt, user, next, navigate]);

  if (error || (initialized && !jwt)) {
    return (
      <AuthShell
        icon={<LockIcon />}
        title="We couldn’t sign you in"
        subtitle={error ?? 'Sign-in didn’t complete. Please try again.'}
        footer={
          <p className="text-sm text-[#475467]">
            Don’t have an account? <Link to="/signup" className={btnLink}>Sign up</Link>
          </p>
        }
      >
        <Link to="/login" className={btnPrimary}>Back to sign in</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell icon={<CheckIcon />} title="Signing you in…" subtitle="Just a moment.">
      <span role="status" className="mx-auto w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-700 animate-spin" />
    </AuthShell>
  );
}

/** /forgot-password — request a reset link, then show "check your email". */
export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [devLink, setDevLink] = useState<string | undefined>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await requestPasswordReset(email);
      setDevLink(res.devResetUrl);
      setSent(true);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthShell
        icon={<MailIcon />}
        title="Check your email"
        subtitle={<>We sent a password reset link to<br /><span className="font-medium text-[#101828]">{email}</span></>}
        footer={
          <p className="text-sm text-[#475467]">
            Didn’t receive the email?{' '}
            <button type="button" className={btnLink} onClick={() => setSent(false)}>Click to resend</button>
          </p>
        }
      >
        <a href="mailto:" className={btnPrimary}>Open email app</a>
        {devLink && (
          <p className="rounded-lg border border-dashed border-[#D0D5DD] p-3 text-left text-xs text-[#475467] break-all">
            <b>Dev only</b> (no email provider yet):{' '}
            <a href={devLink} className={btnLink}>open the reset link</a>
          </p>
        )}
      </AuthShell>
    );
  }

  return (
    <AuthShell icon={<KeyIcon />} title="Forgot password?" subtitle="No worries, we’ll send you reset instructions.">
      <form onSubmit={submit} className="flex flex-col gap-6">
        {error && <ErrorBox message={error} />}
        <Field label="Email">
          <input className={inputCls} type="email" required placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        <button type="submit" className={btnPrimary} disabled={busy}>{busy ? 'Sending…' : 'Reset password'}</button>
      </form>
    </AuthShell>
  );
}

/** /reset-password?code=... — choose a new password, then confirm success. */
export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);

  const rules = [
    { ok: password.length >= 8, label: 'Must be at least 8 characters' },
    { ok: /[^A-Za-z0-9]/.test(password), label: 'Must contain one special character' },
    { ok: password.length > 0 && password === confirm, label: 'Passwords match' },
  ];
  const valid = rules.every((r) => r.ok);
  const code = params.get('code');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(code ? '' : 'This reset link is incomplete. Request a new one from “Forgot password”.');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || !code) return;
    setBusy(true);
    setError('');
    try {
      await resetPassword(code, password);
      setDone(true);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthShell icon={<CheckIcon />} title="Password reset" subtitle="Your password has been successfully reset. Log in with your new password.">
        <button className={btnPrimary} onClick={() => navigate('/login')}>Continue to log in</button>
      </AuthShell>
    );
  }

  return (
    <AuthShell icon={<LockIcon />} title="Set new password" subtitle="Your new password must be different to previously used passwords.">
      <form onSubmit={submit} className="flex flex-col gap-5">
        {error && (
          <ErrorBox message={error}>
            {' '}<Link to="/forgot-password" className={btnLink}>Request a new link</Link>
          </ErrorBox>
        )}
        <Field label="Password">
          <input className={inputCls} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
        </Field>
        <Field label="Confirm password">
          <input className={inputCls} type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
        </Field>
        <label className="flex items-center gap-2 text-sm text-[#344054]">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-brand-700" /> Show passwords
        </label>
        <ul className="flex flex-col gap-2">
          {rules.map((r) => (
            <li key={r.label} className={`flex items-center gap-2 text-sm ${r.ok ? 'text-[#067647]' : 'text-[#475467]'}`}>
              <span className={`flex items-center justify-center w-5 h-5 rounded-full text-[11px] ${r.ok ? 'bg-[#17B26A] text-white' : 'bg-[#D0D5DD] text-white'}`}>✓</span>
              {r.label}
            </li>
          ))}
        </ul>
        <button type="submit" className={btnPrimary} disabled={!valid || !code || busy}>{busy ? 'Saving…' : 'Reset password'}</button>
      </form>
    </AuthShell>
  );
}

/** /verify?to=... — 4-digit OTP entry for phone/email verification. */
export function VerifyOtp() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const destination = params.get('to') || 'your phone';
  const [digits, setDigits] = useState(['', '', '', '']);
  const [seconds, setSeconds] = useState(60);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[i] = d;
    setDigits(next);
    if (d && i < 3) refs.current[i + 1]?.focus();
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };
  const onPaste = (e: ClipboardEvent) => {
    const code = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (code.length) {
      e.preventDefault();
      setDigits(code.padEnd(4, ' ').split('').map((c) => c.trim()));
      refs.current[Math.min(code.length, 3)]?.focus();
    }
  };

  const complete = digits.every(Boolean);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // TODO(backend): verify digits.join('')
    navigate('/');
  };

  return (
    <AuthShell
      icon={<MailIcon />}
      title="Verify your account"
      subtitle={<>We sent a 4-digit code to <span className="font-medium text-[#101828]">{destination}</span></>}
      footer={
        <p className="text-sm text-[#475467]">
          Didn’t get a code?{' '}
          {seconds > 0 ? (
            <span>Resend in 0:{String(seconds).padStart(2, '0')}</span>
          ) : (
            <button type="button" className={btnLink} onClick={() => setSeconds(60)}>Click to resend</button>
          )}
        </p>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-8">
        <div className="flex justify-center gap-3" onPaste={onPaste}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (refs.current[i] = el)}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => onKey(i, e)}
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              aria-label={`Digit ${i + 1}`}
              className={`put w-16 h-16 sm:w-20 sm:h-20 text-center text-4xl font-medium rounded-lg border ${d ? 'border-brand-700 text-brand-700' : 'border-[#d0d5dd] text-[#101828]'} focus:outline-none`}
              placeholder="0"
            />
          ))}
        </div>
        <button type="submit" className={btnPrimary} disabled={!complete}>Verify</button>
      </form>
      <p className="text-center text-sm text-[#475467]">
        Wrong number? <Link to="/signup" className={btnLink}>Change it</Link>
      </p>
    </AuthShell>
  );
}
