import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import * as api from './api';
import { resetCatalogCache } from './catalog';
import { Area, Level, StaffUser } from './data';

interface AdminAuth {
  user: StaffUser | null;
  /** "loading" until the startup session check (refresh cookie) has finished. */
  status: 'loading' | 'ready';
  /** Step 1. Resolves with a challenge token when two-step verification is on. */
  login: (email: string, password: string, remember: boolean) => Promise<api.LoginResult>;
  /** Step 2 (only with two-step verification). */
  verifyTwoFactor: (challengeToken: string, code: string) => Promise<void>;
  acceptInvite: (token: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Re-read the signed-in user (e.g. after turning on two-step verification). */
  reload: () => Promise<void>;
  /** Permissions come from the server; it enforces them too, so this only shapes the UI. */
  can: (area: Area, level?: Exclude<Level, 'none'>) => boolean;
}

const Ctx = createContext<AdminAuth | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');

  useEffect(() => {
    // Token refreshes carry the latest role/permissions; expiry signs the user out.
    const off = api.onSessionChange(setUser);
    api.restoreSession().then(setUser).finally(() => setStatus('ready'));
    return off;
  }, []);

  // A different person signed in (or out): drop cached catalog data from the previous session.
  useEffect(() => { resetCatalogCache(); }, [user?.id]);

  const can = useCallback(
    (area: Area, level: Exclude<Level, 'none'> = 'view') => {
      const have = user?.permissions[area] ?? 'none';
      return level === 'view' ? have !== 'none' : have === 'edit';
    },
    [user],
  );

  const value: AdminAuth = {
    user,
    status,
    can,
    login: async (email, password, remember) => {
      const r = await api.login(email, password, remember);
      if (!r.requiresTwoFactor) setUser(r.user);
      return r;
    },
    verifyTwoFactor: async (challengeToken, code) => setUser(await api.verifyTwoFactor(challengeToken, code)),
    acceptInvite: async (token, password) => setUser(await api.acceptInvite(token, password)),
    logout: async () => {
      await api.logout().catch(() => undefined);
      setUser(null);
    },
    reload: async () => setUser(await api.me()),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdmin() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdmin must be used inside AdminAuthProvider');
  return v;
}
