import { createApiClient } from '../config/apiClient';
import type { Area, Level, Role, StaffUser } from './data';

/** Admin (staff) API client. The access token lives only in memory, in this module. */

export interface StaffSession {
  accessToken: string;
  user: StaffUser;
}

let accessToken: string | null = null;
const listeners = new Set<(user: StaffUser | null) => void>();

/** Notified when the session changes outside of an explicit call (token refresh, expiry). */
export const onSessionChange = (fn: (user: StaffUser | null) => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

const setSession = (s: StaffSession | null) => {
  accessToken = s?.accessToken ?? null;
  return s?.user ?? null;
};

const { client, refresh } = createApiClient<StaffSession>({
  refreshPath: 'admin/auth/refresh',
  getToken: () => accessToken,
  onRefreshed: (s) => listeners.forEach((l) => l(setSession(s))),
  onSessionExpired: () => listeners.forEach((l) => l(setSession(null))),
});

/** Authenticated admin HTTP client (used by ./catalog.ts). */
export const adminClient = client;

export const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

// ---------- Auth ----------

export type LoginResult =
  | { requiresTwoFactor: true; challengeToken: string }
  | ({ requiresTwoFactor: false } & StaffSession);

export async function restoreSession() {
  const s = await refresh();
  return s?.user ?? null;
}

export async function login(email: string, password: string, remember: boolean) {
  const r = await data(client.post<LoginResult>('admin/auth/login', { email, password, remember }));
  if (!r.requiresTwoFactor) setSession(r);
  return r;
}

export async function verifyTwoFactor(challengeToken: string, code: string) {
  return setSession(await data(client.post<StaffSession>('admin/auth/verify-2fa', { challengeToken, code })))!;
}

export async function logout() {
  try {
    await client.post('admin/auth/logout');
  } finally {
    setSession(null);
  }
}

export const me = () => data(client.get<StaffUser>('admin/auth/me'));

export const getInvite = (token: string) =>
  data(client.get<{ name: string; email: string }>('admin/auth/invite', { params: { token } }));

export async function acceptInvite(token: string, password: string) {
  return setSession(await data(client.post<StaffSession>('admin/auth/accept-invite', { token, password })))!;
}

export const setupTwoFactor = () =>
  data(client.post<{ secret: string; otpauthUrl: string; qrCode: string }>('admin/auth/2fa/setup'));
export const enableTwoFactor = (code: string) => data(client.post('admin/auth/2fa/enable', { code }));
export const disableTwoFactor = (code: string) => data(client.post('admin/auth/2fa/disable', { code }));

// ---------- Staff & roles ----------

export type StaffStatus = 'active' | 'invited' | 'disabled';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  initials: string;
  role: Role | null;
  status: StaffStatus;
  twoFactor: boolean;
  /** ISO timestamp, or null if they've never signed in. */
  lastActive: string | null;
}

export interface RoleInfo {
  key: Role;
  name: string;
  locked: boolean;
  permissions: Record<Area, Level>;
}

export interface AuditEntry {
  id: number;
  at: string;
  actorId: string | null;
  who: string;
  action: string;
  target: string;
  ip: string | null;
}

export const listStaff = () => data(client.get<StaffMember[]>('admin/staff'));

export const inviteStaff = (body: { name: string; email: string; role: Role }) =>
  data(client.post<{ member: StaffMember; inviteUrl?: string }>('admin/staff/invite', body));

export const resendInvite = (id: string) =>
  data(client.post<{ inviteUrl?: string }>(`admin/staff/${id}/resend-invite`));

export const updateStaff = (id: string, body: { role?: Role; status?: 'active' | 'disabled' }) =>
  data(client.patch<StaffMember>(`admin/staff/${id}`, body));

export const listRoles = () => data(client.get<RoleInfo[]>('admin/roles'));

export const updateRolePermissions = (key: Role, permissions: Partial<Record<Area, Level>>) =>
  data(client.put<RoleInfo[]>(`admin/roles/${key}`, { permissions }));

export const listAuditLog = (actor?: string) =>
  data(
    client.get<{ actors: { id: string; name: string }[]; entries: AuditEntry[] }>('admin/audit-logs', {
      params: actor ? { actor } : undefined,
    }),
  );
