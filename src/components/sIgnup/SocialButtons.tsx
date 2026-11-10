import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
// Note: the asset file names don't match their contents.
import googleButton from '../../assets/sigup/Social button groups.svg';
import appleButton from '../../assets/sigup/Social button.svg';
import facebookButton from '../../assets/sigup/Social button groups (1).svg';
import { apiEndpoint } from '../../config/enviroment';
import { getRequest } from '../../config/axiosConfig';
import { toast } from '../common/toast';

export type Provider = 'google' | 'apple' | 'facebook';

const BUTTONS: { id: Provider; label: string; img: string }[] = [
  { id: 'google', label: 'Google', img: googleButton },
  { id: 'apple', label: 'Apple', img: appleButton },
  { id: 'facebook', label: 'Facebook', img: facebookButton },
];

// Fetched once per page load and shared by the login and signup pages.
let statusPromise: Promise<Record<Provider, boolean>> | null = null;
export const loadStatus = () =>
  (statusPromise ??= getRequest('auth/oauth/providers').catch(() => {
    statusPromise = null;
    return { google: false, apple: false, facebook: false };
  }));

/** Sends the browser to the API's OAuth flow; it comes back to `next` signed in. */
export async function startOAuth(p: Provider, label: string, next: string) {
  const enabled = await loadStatus();
  if (!enabled[p]) {
    toast(`Sign in with ${label} isn’t available yet. Please use your email instead.`);
    return false;
  }
  window.location.assign(`${apiEndpoint}auth/oauth/${p}?next=${encodeURIComponent(next)}`);
  return true;
}

/**
 * "Continue with Google / Apple / Facebook". Sends the browser to the API, which
 * runs the OAuth flow and returns to /auth/social signed in.
 */
export default function SocialButtons({ next = '/', mode }: { next?: string; mode: 'signin' | 'signup' }) {
  const [enabled, setEnabled] = useState<Record<Provider, boolean> | null>(null);
  const [busy, setBusy] = useState<Provider | null>(null);

  useEffect(() => {
    let live = true;
    loadStatus().then((s) => live && setEnabled(s));
    return () => {
      live = false;
    };
  }, []);

  const go = (p: Provider, label: string) => {
    if (enabled && !enabled[p]) {
      toast(`Sign in with ${label} isn’t available yet. Please use your email instead.`);
      return;
    }
    setBusy(p);
    window.location.assign(`${apiEndpoint}auth/oauth/${p}?next=${encodeURIComponent(next)}`);
  };

  return (
    <div className="flex flex-col gap-3 self-stretch">
      <div className="flex justify-start items-start self-stretch gap-4">
        {BUTTONS.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => go(b.id, b.label)}
            disabled={busy !== null}
            aria-label={`${mode === 'signup' ? 'Sign up' : 'Sign in'} with ${b.label}`}
            title={enabled && !enabled[b.id] ? `${b.label} sign-in isn’t set up yet` : `Continue with ${b.label}`}
            className={`flex justify-center items-center flex-grow rounded-lg transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 hover:opacity-90 disabled:cursor-wait ${busy && busy !== b.id ? 'opacity-50' : ''}`}
          >
            <img src={b.img} alt="" className="max-w-full" />
          </button>
        ))}
      </div>
      <p className="text-xs text-center text-[#667085]">
        By continuing with Google, Apple or Facebook, you agree to our{' '}
        <Link to="/terms" target="_blank" className="font-semibold text-brand-800 hover:text-brand-700">Terms and Conditions</Link>{' '}
        and{' '}
        <Link to="/privacy" target="_blank" className="font-semibold text-brand-800 hover:text-brand-700">Privacy Policy</Link>.
      </p>
    </div>
  );
}
