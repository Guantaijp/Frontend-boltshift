import { FormEvent, useEffect, useState } from 'react';
import { apiErrorMessage } from '../config/apiClient';
import * as api from './api';
import { useAdmin } from './auth';
import { Field, Modal, btn, input } from './ui';

/** Turn two-step verification (TOTP authenticator app) on or off for the signed-in staff member. */
export default function TwoFactorModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const { user, reload } = useAdmin();
  const enabled = !!user?.twoFactorEnabled;
  const [setup, setSetup] = useState<{ secret: string; qrCode: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setError('');
    setSetup(null);
    if (!enabled) {
      api.setupTwoFactor().then(setSetup).catch((err) => setError(apiErrorMessage(err)));
    }
  }, [open, enabled]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from your app.');
    setBusy(true);
    setError('');
    try {
      if (enabled) await api.disableTwoFactor(code);
      else await api.enableTwoFactor(code);
      await reload();
      onDone(enabled ? 'Two-step verification turned off' : 'Two-step verification is on');
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={enabled ? 'Turn off two-step verification' : 'Set up two-step verification'}
      description={
        enabled
          ? 'Enter a code from your authenticator app to confirm.'
          : 'Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…), then enter the 6-digit code it shows.'
      }
      footer={
        <>
          <button className={btn.secondary} onClick={onClose}>Cancel</button>
          <button className={enabled ? btn.danger : btn.primary} type="submit" form="twofa-form" disabled={busy || (!enabled && !setup)}>
            {busy ? 'Checking…' : enabled ? 'Turn off' : 'Turn on'}
          </button>
        </>
      }
    >
      <form id="twofa-form" onSubmit={submit} className="flex flex-col gap-4">
        {error && <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{error}</div>}
        {!enabled && setup && (
          <div className="flex flex-col items-center gap-3 rounded-lg bg-[#F9FAFB] p-4">
            <img src={setup.qrCode} alt="QR code for your authenticator app" width={180} height={180} className="rounded-md bg-white p-2" />
            <p className="text-xs text-[#475467] text-center">
              Can’t scan? Enter this key manually:<br />
              <code className="font-mono text-sm text-[#101828] break-all select-all">{setup.secret}</code>
            </p>
          </div>
        )}
        {!enabled && !setup && !error && <p className="text-sm text-[#475467]" role="status">Generating your key…</p>}
        <Field label="6-digit code">
          <input
            className={input + ' tracking-[0.4em] text-center text-lg'}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            autoFocus
          />
        </Field>
      </form>
    </Modal>
  );
}
