import { useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import contentImage from '../../assets/Content.png';
import {
    dismiss, markAllRead, markRead, notificationIcon, notificationLink, selectNotificationsState, timeAgo,
} from '../../store/slices/notifications.slice';
import { apiErrorMessage } from '../../config/apiClient';
import { toast } from '../common/toast';
import type { RootState } from '../../store';

type Tab = 'unread' | 'all';

/** Navbar bell: unread badge + dropdown with the latest notifications. */
const Notification = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { items, unread, status, nextCursor } = useSelector(selectNotificationsState);
    const signedIn = useSelector((s: RootState) => !!s.auth.jwt);
    // Failed requests are rolled back by the slice; just say so.
    const run = (action: unknown) => (dispatch(action as never) as unknown as Promise<void>).catch((err) => toast(apiErrorMessage(err)));
    const [tab, setTab] = useState<Tab>('unread');
    const [open, setOpen] = useState(false);
    const shown = (tab === 'unread' ? items.filter((n) => !n.read) : items).slice(0, 6);

    const go = (to: string) => {
        setOpen(false);
        navigate(to);
    };

    return (
        <DropdownMenu.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) setTab(unread ? 'unread' : 'all'); }}>
            <DropdownMenu.Trigger asChild>
                <button
                    type="button"
                    aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
                    className="flex-grow-0 flex-shrink-0 w-10 h-10 relative rounded-full outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
                >
                    <svg className={`absolute left-1 top-1 p-1 w-8 h-8 rounded-2xl hover:bg-brand-100 ${open ? 'bg-brand-100' : ''}`} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
                        <path d="M9.354 21c.705.622 1.632 1 2.646 1s1.94-.378 2.646-1M18 8A6 6 0 1 0 6 8c0 3.09-.78 5.206-1.65 6.605-.735 1.18-1.102 1.771-1.089 1.936.015.182.054.252.2.36.133.099.732.099 1.928.099H18.61c1.197 0 1.795 0 1.927-.098.147-.11.186-.179.2-.361.014-.165-.353-.755-1.088-1.936C18.78 13.206 18 11.09 18 8Z" stroke={open ? '#1D4ED8' : 'black'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {unread > 0 && (
                        <span className="flex justify-center items-center min-w-[20px] h-5 px-1 absolute left-[19px] top-[-7px] rounded-2xl bg-accent-500 text-xs font-semibold text-white">
                            {unread > 99 ? '99+' : unread}
                        </span>
                    )}
                </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    style={{ boxShadow: '0px 24px 48px -12px rgba(16, 24, 40, 0.18)' }}
                    className="z-50 w-[min(420px,calc(100vw-24px))] my-2 bg-white border border-[#eaecf0] rounded-xl overflow-hidden"
                    sideOffset={5}
                    align="end"
                >
                    <div className="flex items-center justify-between px-4 pt-4 pb-2">
                        <p className="text-base font-semibold text-[#101828]">Notifications</p>
                        <button
                            type="button"
                            disabled={!unread}
                            onClick={() => run(markAllRead())}
                            className="text-sm font-semibold text-brand-700 hover:text-brand-800 disabled:text-[#98A2B3] disabled:cursor-default"
                        >
                            Mark all as read
                        </button>
                    </div>

                    <div className="flex gap-1 px-4 border-b border-[#eaecf0]" role="tablist">
                        {([['unread', 'Unread', unread], ['all', 'All', `${items.length}${nextCursor ? '+' : ''}`]] as const).map(([key, label, count]) => (
                            <button
                                key={key}
                                type="button"
                                role="tab"
                                aria-selected={tab === key}
                                onClick={() => setTab(key)}
                                className={`flex items-center gap-1.5 px-2 py-2.5 -mb-px border-b-2 text-sm font-semibold ${tab === key ? 'border-brand-700 text-brand-700' : 'border-transparent text-[#667085] hover:text-[#344054]'}`}
                            >
                                {label}
                                <span className={`px-1.5 rounded-md text-xs ${tab === key ? 'bg-brand-50' : 'bg-[#f2f4f7]'}`}>{count}</span>
                            </button>
                        ))}
                    </div>

                    {!signedIn ? (
                        <div className="flex flex-col items-center text-center gap-3 px-6 py-8">
                            <p className="text-base font-semibold text-[#101828]">Sign in to see your notifications</p>
                            <p className="text-sm text-[#475467]">Order updates, payments and vouchers show up here.</p>
                            <DropdownMenu.Item onSelect={() => go('/login')} className="px-4 py-2 rounded-lg bg-brand-700 text-white text-sm font-semibold cursor-pointer outline-none data-[highlighted]:bg-brand-800">
                                Sign in
                            </DropdownMenu.Item>
                        </div>
                    ) : status === 'loading' || status === 'idle' ? (
                        <div className="flex flex-col gap-3 px-4 py-4" aria-busy="true" aria-label="Loading notifications">
                            {[0, 1, 2].map((i) => (
                                <div key={i} className="flex gap-3 animate-pulse">
                                    <span className="w-9 h-9 rounded-full bg-[#EAECF0]" />
                                    <span className="flex-1 flex flex-col gap-2"><span className="h-3 w-1/2 rounded bg-[#EAECF0]" /><span className="h-3 w-4/5 rounded bg-[#EAECF0]" /></span>
                                </div>
                            ))}
                        </div>
                    ) : status === 'error' ? (
                        <p className="px-6 py-8 text-center text-sm text-[#475467]">We couldn’t load your notifications. Please try again shortly.</p>
                    ) : shown.length === 0 ? (
                        <div className="flex flex-col items-center text-center gap-2 px-6 py-8">
                            <img src={contentImage} alt="" className="w-36 h-36 object-contain" />
                            <p className="text-lg font-semibold text-brand-700">You’re all caught up!</p>
                            <p className="text-sm text-[#475467]">{tab === 'unread' && items.length ? 'No unread notifications.' : 'Check back later for new notifications.'}</p>
                        </div>
                    ) : (
                        <ul className="max-h-[60vh] overflow-y-auto divide-y divide-[#eaecf0]">
                            {shown.map((n) => (
                                <li key={n.id} className="group relative">
                                    <DropdownMenu.Item
                                        onSelect={() => { if (!n.read) run(markRead(n.id)); go(notificationLink(n)); }}
                                        className={`flex gap-3 px-4 py-3 pr-10 cursor-pointer outline-none data-[highlighted]:bg-[#f9fafb] ${n.read ? '' : 'bg-brand-50/40'}`}
                                    >
                                        <span className="flex items-center justify-center shrink-0 w-9 h-9 rounded-full bg-white border border-[#eaecf0]" aria-hidden>{notificationIcon[n.type]}</span>
                                        <span className="flex-1 min-w-0">
                                            <span className="flex items-center gap-2">
                                                <span className={`text-sm truncate ${n.read ? 'font-medium text-[#344054]' : 'font-semibold text-[#101828]'}`}>{n.title}</span>
                                                {!n.read && <span className="shrink-0 w-2 h-2 rounded-full bg-brand-700" aria-label="Unread" />}
                                            </span>
                                            <span className="block text-sm text-[#475467] line-clamp-2">{n.body}</span>
                                            <time dateTime={n.created_at} title={new Date(n.created_at).toLocaleString()} className="block mt-0.5 text-xs text-[#667085]">{timeAgo(n.created_at)}</time>
                                        </span>
                                    </DropdownMenu.Item>
                                    <button
                                        type="button"
                                        aria-label={`Dismiss “${n.title}”`}
                                        onClick={() => run(dismiss(n.id))}
                                        className="absolute top-3 right-3 w-6 h-6 rounded-md text-[#98A2B3] hover:bg-[#f2f4f7] hover:text-[#475467] opacity-0 group-hover:opacity-100 focus:opacity-100"
                                    >
                                        ✕
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    <DropdownMenu.Item
                        onSelect={() => go('/account/notifications')}
                        className="block px-4 py-3 text-center text-sm font-semibold text-brand-700 border-t border-[#eaecf0] cursor-pointer outline-none data-[highlighted]:bg-brand-50"
                    >
                        View all notifications
                    </DropdownMenu.Item>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
};

export default Notification;
