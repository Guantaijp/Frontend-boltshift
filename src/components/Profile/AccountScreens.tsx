import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { AccountShell } from '../common/Shells';
import { useDispatch, useSelector } from 'react-redux';
import {
  dismiss, fetchMoreNotifications, fetchNotifications, markAllRead, markRead, markUnread,
  notificationIcon, notificationLink, selectNotificationsState, timeAgo, type AppNotification,
} from '../../store/slices/notifications.slice';
import { EmptyState, ErrorState, Field, Skeleton, btnPrimary, btnSecondary, cardCls, inputCls } from '../common/ui';
import { pageTitle } from '../common/StoreBrand';
import { getRequest, patchRequest, postRequest } from '../../config/axiosConfig';
import { clearSession } from '../../store/slices/auth.slice';
import type { AppDispatch, RootState } from '../../store';
import { apiErrorMessage } from '../../config/apiClient';
import { toast } from '../common/toast';
import { changePassword as changePasswordRequest, getSignInMethods } from '../../store/reducers/auth.reducer';

export { Addresses } from './Addresses';

function Toggle({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 shrink-0 rounded-full transition-colors disabled:opacity-60 ${checked ? 'bg-brand-700' : 'bg-[#EAECF0]'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  );
}

type NotificationPrefs = { orders: boolean; promos: boolean; sms: boolean; newsletter: boolean };

const getNotificationPrefs = (): Promise<NotificationPrefs> => getRequest('users/me/notification-preferences');
const saveNotificationPrefs = (p: Partial<NotificationPrefs>): Promise<NotificationPrefs> => patchRequest('users/me/notification-preferences', p);
const deleteAccountRequest = (body: { password?: string; confirm?: string }) => postRequest('auth/delete-account', body);

const PREF_ROWS: [keyof NotificationPrefs, string, string][] = [
  ['orders', 'Order updates', 'Emails when your order is confirmed, shipped or delivered. They always appear under Notifications too.'],
  ['promos', 'Deals & promotions', 'Flash sales, vouchers and price drops, in your notifications and by email.'],
  ['sms', 'SMS alerts', 'Also get order updates by text message.'],
  ['newsletter', 'Weekly newsletter', 'New arrivals and editor picks by email every Friday.'],
];

/** /account/settings — password, notification preferences, delete account. All saved to the server. */
export function AccountSettings() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const phone = useSelector((s: RootState) => (s.auth.user as { phone_number?: string }).phone_number ?? '');

  // ----- Password -----
  // null = still checking; false = social sign-in account with no password yet.
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwDone, setPwDone] = useState('');
  useEffect(() => {
    document.title = pageTitle('Settings');
    getSignInMethods().then((m) => setHasPassword(m.password)).catch(() => setHasPassword(true));
  }, []);

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwDone('');
    if (hasPassword && !pw.current) return setPwError('Enter your current password.');
    if (pw.next.length < 8) return setPwError('Your new password must be at least 8 characters.');
    if (pw.next !== pw.confirm) return setPwError('New passwords don’t match.');
    if (hasPassword && pw.next === pw.current) return setPwError('Choose a password different from your current one.');
    setPwBusy(true);
    try {
      await changePasswordRequest(hasPassword ? pw.current : '', pw.next);
      setPw({ current: '', next: '', confirm: '' });
      setPwDone(hasPassword ? 'Password updated. Your other devices were signed out.' : 'Password set. You can now also sign in with your email.');
      setHasPassword(true);
    } catch (err) {
      setPwError(apiErrorMessage(err));
    } finally {
      setPwBusy(false);
    }
  };

  // ----- Notifications (each switch saves immediately) -----
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [prefsError, setPrefsError] = useState('');
  const [savingKey, setSavingKey] = useState<keyof NotificationPrefs | null>(null);
  const loadPrefs = () => {
    setPrefsError('');
    getNotificationPrefs().then(setPrefs).catch((e) => setPrefsError(apiErrorMessage(e, 'Couldn’t load your notification settings.')));
  };
  useEffect(loadPrefs, []);

  const togglePref = async (k: keyof NotificationPrefs, v: boolean) => {
    if (!prefs) return;
    const before = prefs;
    setPrefs({ ...prefs, [k]: v });
    setSavingKey(k);
    try {
      setPrefs(await saveNotificationPrefs({ [k]: v }));
      toast('Notification settings saved');
    } catch (e) {
      setPrefs(before);
      toast(apiErrorMessage(e, 'Couldn’t save that change.'));
    } finally {
      setSavingKey(null);
    }
  };

  // ----- Delete account -----
  const [deleting, setDeleting] = useState(false);
  const [del, setDel] = useState({ password: '', confirm: '' });
  const [delError, setDelError] = useState('');
  const [delBusy, setDelBusy] = useState(false);
  const deleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    setDelError('');
    if (hasPassword && !del.password) return setDelError('Enter your password to confirm.');
    if (!hasPassword && del.confirm.trim().toUpperCase() !== 'DELETE') return setDelError('Type DELETE to confirm.');
    setDelBusy(true);
    try {
      await deleteAccountRequest(hasPassword ? { password: del.password } : { confirm: del.confirm.trim() });
      dispatch(clearSession());
      setDeleting(false);
      toast('Your account has been deleted.');
      navigate('/', { replace: true });
    } catch (err) {
      setDelError(apiErrorMessage(err));
    } finally {
      setDelBusy(false);
    }
  };

  const row = 'flex flex-wrap gap-6 py-6 border-b border-[#EAECF0]';
  const side = 'w-full max-w-[280px] flex flex-col gap-1';

  return (
    <AccountShell page="Settings" title="Settings">
      <div className="max-w-4xl pb-8">
        <form onSubmit={changePassword} className={row} noValidate>
          <div className={side}>
            <h2 className="text-sm font-semibold text-[#344054]">Password</h2>
            <p className="text-sm text-[#475467]">
              {hasPassword === false
                ? 'You signed up with a social account. Set a password to also sign in with your email.'
                : 'Change your password. You’ll stay signed in here; other devices will be signed out.'}
            </p>
          </div>
          <div className="flex-1 min-w-[260px] flex flex-col gap-4">
            {pwError && <p role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">{pwError}</p>}
            {pwDone && <p role="status" className="rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-3 text-sm text-[#067647]">✓ {pwDone}</p>}
            {hasPassword !== false && (
              <Field label="Current password">
                <input type="password" className={inputCls} autoComplete="current-password" value={pw.current} disabled={hasPassword === null}
                  onChange={(e) => setPw({ ...pw, current: e.target.value })} />
              </Field>
            )}
            <Field label="New password" hint="At least 8 characters.">
              <input type="password" className={inputCls} autoComplete="new-password" maxLength={128} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </Field>
            <Field label="Confirm new password">
              <input type="password" className={inputCls} autoComplete="new-password" maxLength={128} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className={btnPrimary} disabled={pwBusy || hasPassword === null}>
                {pwBusy ? 'Saving…' : hasPassword === false ? 'Set password' : 'Update password'}
              </button>
              {hasPassword && <Link to="/forgot-password" className="text-sm font-semibold text-brand-700 hover:text-brand-800">Forgot your current password?</Link>}
            </div>
          </div>
        </form>

        <div className={row}>
          <div className={side}>
            <h2 className="text-sm font-semibold text-[#344054]">Notifications</h2>
            <p className="text-sm text-[#475467]">Choose what we contact you about. Changes save automatically.</p>
          </div>
          <div className="flex-1 min-w-[260px] flex flex-col gap-5">
            {prefsError ? (
              <ErrorState message={prefsError} onRetry={loadPrefs} />
            ) : !prefs ? (
              PREF_ROWS.map(([k]) => <Skeleton key={k} className="h-10 w-full" />)
            ) : (
              PREF_ROWS.map(([k, t, d]) => (
                <div key={k} className="flex items-start gap-4">
                  <Toggle label={t} checked={prefs[k]} disabled={savingKey !== null} onChange={(v) => togglePref(k, v)} />
                  <div>
                    <p className="text-sm font-medium text-[#344054]">{t}</p>
                    <p className="text-sm text-[#475467]">{d}</p>
                    {k === 'sms' && prefs.sms && !phone && (
                      <p className="mt-1 text-xs text-[#B54708]">
                        Add a phone number in <Link to="/account/profile" className="font-semibold underline">Personal Info</Link> to receive texts.
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className={row}>
          <div className={side}>
            <h2 className="text-sm font-semibold text-[#B42318]">Delete account</h2>
            <p className="text-sm text-[#475467]">
              Permanently delete your account, saved addresses, vouchers and notifications. Past orders are kept for our records but are no longer linked to you.
            </p>
          </div>
          <div className="flex-1 min-w-[260px]">
            <button
              type="button"
              className="inline-flex px-[18px] py-2.5 rounded-lg border border-[#FDA29B] text-[#B42318] font-semibold hover:bg-[#FEF3F2] disabled:opacity-60"
              disabled={hasPassword === null}
              onClick={() => { setDel({ password: '', confirm: '' }); setDelError(''); setDeleting(true); }}
            >
              Delete my account
            </button>
          </div>
        </div>
      </div>

      <Dialog.Root open={deleting} onOpenChange={(o) => !delBusy && setDeleting(o)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0c111d]/40" />
          <Dialog.Content className={`${cardCls} fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90vw] max-w-[440px] p-6 shadow-xl`}>
            <form onSubmit={deleteAccount} className="flex flex-col gap-4" noValidate>
              <Dialog.Title className="text-lg font-semibold text-[#101828]">Delete your account?</Dialog.Title>
              <Dialog.Description className="text-sm text-[#475467]">
                This can’t be undone. You’ll be signed out, and your addresses, saved vouchers and notifications will be deleted.
                You can’t delete your account while an order is still on its way.
              </Dialog.Description>
              {delError && <p role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">{delError}</p>}
              {hasPassword ? (
                <Field label="Your password">
                  <input type="password" autoFocus className={inputCls} autoComplete="current-password" value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} />
                </Field>
              ) : (
                <Field label="Type DELETE to confirm">
                  <input autoFocus className={inputCls} autoComplete="off" value={del.confirm} onChange={(e) => setDel({ ...del, confirm: e.target.value })} />
                </Field>
              )}
              <div className="flex justify-end gap-2">
                <Dialog.Close type="button" className={btnSecondary} disabled={delBusy}>Cancel</Dialog.Close>
                <button type="submit" disabled={delBusy} className="px-4 py-2.5 rounded-lg bg-[#D92D20] hover:bg-[#B42318] text-white text-sm font-semibold disabled:opacity-60">
                  {delBusy ? 'Deleting…' : 'Delete account'}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AccountShell>
  );
}

const TYPE_FILTERS = [
  { key: 'all', label: 'All types' },
  { key: 'order', label: 'Orders' },
  { key: 'payment', label: 'Payments' },
  { key: 'promo', label: 'Deals & vouchers' },
  { key: 'account', label: 'Account' },
] as const;

/** /account/notifications — every notification, with read/unread, delete and paging. */
export function NotificationsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, unread, status, nextCursor, loadingMore } = useSelector(selectNotificationsState);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [type, setType] = useState<(typeof TYPE_FILTERS)[number]['key']>('all');
  const shown = items.filter((n) => (filter === 'all' || !n.read) && (type === 'all' || n.type === type));
  const run = (action: unknown) =>
    (dispatch(action as never) as unknown as Promise<void>).catch((err) => toast(apiErrorMessage(err)));

  useEffect(() => {
    document.title = 'TallyShop | Notifications';
    dispatch(fetchNotifications() as never);
  }, [dispatch]);

  const open = (n: AppNotification) => {
    if (!n.read) run(markRead(n.id));
    navigate(notificationLink(n));
  };

  return (
    <AccountShell
      page="Notifications"
      title="Notifications"
      action={unread > 0 && <button className={btnSecondary} onClick={() => run(markAllRead())}>Mark all as read</button>}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex gap-2" role="tablist" aria-label="Show">
          {(['all', 'unread'] as const).map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
              className={`px-3 py-2 rounded-lg text-sm font-semibold capitalize ${filter === f ? 'bg-brand-50 text-brand-700' : 'text-[#667085] hover:text-[#344054]'}`}>
              {f}{f === 'unread' && unread > 0 && <span className="ml-2 px-2 py-0.5 rounded-full bg-accent-500 text-white text-xs">{unread}</span>}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-[#475467]">
          <span className="sr-only">Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className="rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-sm text-[#344054]">
            {TYPE_FILTERS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </label>
      </div>

      {status === 'idle' || status === 'loading' ? (
        <ul className={`${cardCls} divide-y divide-[#EAECF0] mb-8`} aria-busy="true" aria-label="Loading notifications">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex gap-4 p-4 animate-pulse">
              <span className="w-10 h-10 rounded-full bg-[#EAECF0]" />
              <span className="flex-1 flex flex-col gap-2"><span className="h-3 w-1/3 rounded bg-[#EAECF0]" /><span className="h-3 w-2/3 rounded bg-[#EAECF0]" /></span>
            </li>
          ))}
        </ul>
      ) : status === 'error' ? (
        <ErrorState message="We couldn’t load your notifications." onRetry={() => dispatch(fetchNotifications() as never)} />
      ) : shown.length === 0 && !nextCursor ? (
        <EmptyState
          icon={<span aria-hidden>🔔</span>}
          title="You’re all caught up"
          message={items.length ? 'Nothing matches this filter.' : 'Order updates, payments and vouchers will show up here.'}
        />
      ) : (
        <>
          <ul className={`${cardCls} divide-y divide-[#EAECF0]`}>
            {shown.map((n) => (
              <li key={n.id} className={`group flex gap-4 p-4 ${n.read ? '' : 'bg-brand-50/40'}`}>
                <span className="flex items-center justify-center shrink-0 w-10 h-10 rounded-full bg-white border border-[#EAECF0] text-lg" aria-hidden>{notificationIcon[n.type]}</span>
                <button type="button" onClick={() => open(n)} className="flex-1 min-w-0 text-left outline-none focus-visible:ring-4 focus-visible:ring-brand-100 rounded-md">
                  <span className="flex items-center gap-2">
                    <span className={`text-sm ${n.read ? 'font-medium text-[#344054]' : 'font-semibold text-[#101828]'}`}>{n.title}</span>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-brand-700" aria-label="Unread" />}
                  </span>
                  <span className="block text-sm text-[#475467] mt-0.5">{n.body}</span>
                  <time dateTime={n.created_at} title={new Date(n.created_at).toLocaleString()} className="block mt-1 text-xs text-[#667085]">{timeAgo(n.created_at)}</time>
                </button>
                <span className="flex flex-col items-end gap-1 shrink-0">
                  <button type="button" onClick={() => run(n.read ? markUnread(n.id) : markRead(n.id))} className="text-xs font-semibold text-brand-700 hover:text-brand-800 whitespace-nowrap">
                    {n.read ? 'Mark as unread' : 'Mark as read'}
                  </button>
                  <button
                    type="button"
                    onClick={() => run(dismiss(n.id))}
                    aria-label={`Delete “${n.title}”`}
                    className="text-xs font-semibold text-[#667085] hover:text-[#B42318]"
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
          {nextCursor && (
            <div className="flex justify-center py-4">
              <button
                type="button"
                className={btnSecondary}
                disabled={loadingMore}
                onClick={() => run(fetchMoreNotifications())}
              >
                {loadingMore ? 'Loading…' : 'Load older notifications'}
              </button>
            </div>
          )}
          <div className="h-8" />
        </>
      )}
    </AccountShell>
  );
}
