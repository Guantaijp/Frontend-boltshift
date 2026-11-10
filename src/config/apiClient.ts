import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { apiEndpoint } from './enviroment';

/**
 * Auth model shared by the storefront and the admin:
 * - a short-lived access token (JWT) kept in memory and sent as `Authorization: Bearer …`
 * - a long-lived refresh token in an httpOnly cookie that only the API can read
 * When a request gets 401, the client refreshes once and retries it.
 */
export interface ApiClientOptions<Session> {
  /** e.g. "auth/refresh" or "admin/auth/refresh" */
  refreshPath: string;
  getToken: () => string | null;
  onRefreshed: (session: Session) => void;
  /** Refresh failed: the user must sign in again. */
  onSessionExpired: () => void;
}

/** Requests that must never trigger a refresh-and-retry. */
const NO_RETRY = /auth\/(login|register|refresh|logout|verify-2fa|accept-invite|forgot-password|reset-password)$/;

type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean };

export function createApiClient<Session>(opts: ApiClientOptions<Session>) {
  const client: AxiosInstance = axios.create({ baseURL: apiEndpoint, withCredentials: true });

  // One refresh at a time, shared by every request that hits a 401 together.
  let inflight: Promise<Session | null> | null = null;
  const refresh = (): Promise<Session | null> => {
    inflight ??= client
      .post<Session>(opts.refreshPath)
      .then((r) => {
        opts.onRefreshed(r.data);
        return r.data;
      })
      .catch(() => null)
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };

  client.interceptors.request.use((config) => {
    const token = opts.getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  client.interceptors.response.use(undefined, async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined;
    if (error.response?.status === 401 && config && !config._retried && !NO_RETRY.test(config.url ?? '')) {
      config._retried = true;
      if (await refresh()) return client(config);
      opts.onSessionExpired();
    }
    throw error;
  });

  return { client, refresh };
}

/** Human-readable message from an API error (Nest returns `message` as a string or string[]). */
export function apiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'Can’t reach the server. Check your connection and try again.';
    if (err.response.status === 429) return 'Too many attempts. Please wait a minute and try again.';
    const m = (err.response.data as { message?: unknown } | undefined)?.message;
    if (Array.isArray(m) && typeof m[0] === 'string') return m[0];
    if (typeof m === 'string') return m;
  }
  return fallback;
}
