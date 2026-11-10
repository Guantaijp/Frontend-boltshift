import { FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { getStore } from '../../config/store';
import * as api from '../api';
import { useAdmin } from '../auth';
import { Field, btn, input } from '../ui';
import { AuthLayout, AuthLoading, ErrorBox } from './Login';

/** /accept-invite?token=… — an invited staff member sets their password. */
export default function AcceptInvite() {
  const { user, status, acceptInvite } = useAdmin();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';

  const [invite, setInvite] = useState<{ name: string; email: string } | null>(null);
  const [loadError, setLoadError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return setLoadError('This invite link is incomplete.');
    api.getInvite(token).then(setInvite).catch((err) => setLoadError(apiErrorMessage(err)));
  }, [token]);

  if (status === 'loading') return <AuthLoading />;
  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords don’t match.');
    setBusy(true);
    try {
      await acceptInvite(token, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      {loadError ? (
        <div className="flex flex-col gap-6">
          <h1 className="text-3xl font-semibold text-[#101828]">Invite not valid</h1>
          <ErrorBox>{loadError} Ask a Super Admin to send you a new invite.</ErrorBox>
          <Link to="/login" className={btn.secondary + ' self-start'}>Go to sign in</Link>
        </div>
      ) : !invite ? (
        <p className="text-[#475467]" role="status">Checking your invite…</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
          <div className="flex items-center justify-center w-12 h-12 rounded-xl border border-[#EAECF0] text-brand-700 shadow-sm"><MailCheck size={24} /></div>
          <div>
            <h1 className="text-3xl font-semibold text-[#101828]">Welcome, {invite.name.split(' ')[0] || 'there'}</h1>
            <p className="mt-2 text-[#475467]">Set a password for <b className="text-[#101828]">{invite.email}</b> to join the {getStore().storeName} admin.</p>
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <Field label="Password" hint="At least 8 characters.">
            <input className={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus />
          </Field>
          <Field label="Confirm password">
            <input className={input} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </Field>
          <button type="submit" className={btn.primary + ' h-11'} disabled={busy}>{busy ? 'Setting up…' : 'Set password and sign in'}</button>
          <p className="text-sm text-[#475467]">After signing in, turn on two-step verification from your profile menu.</p>
        </form>
      )}
    </AuthLayout>
  );
}
