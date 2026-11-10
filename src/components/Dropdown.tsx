import { useState } from 'react';
import { Bell, Heart, LogOut, Receipt, ShoppingBag, User, Wallet } from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getStore } from '../config/store';
import LogoutDialog from './Popover.tsx'
import { selectUnreadCount } from '../store/slices/notifications.slice';

const itemCls =
  'flex items-center gap-2 px-2.5 py-3 rounded-lg text-sm font-medium text-[#344054] cursor-pointer select-none outline-none data-[highlighted]:bg-brand-50 data-[highlighted]:text-brand-800';

/** Picture URL from the Strapi user, if any (string or media object). */
function pictureOf(user: any): string | null {
  const pic = user?.avatar_url || user?.profile_picture;
  if (!pic) return null;
  if (typeof pic === 'string') return pic;
  return pic.url ?? pic.formats?.thumbnail?.url ?? null;
}

function Avatar({ user, size }: { user: any; size: number }) {
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || '';
  const pic = pictureOf(user);
  if (pic) return <img src={pic} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  if (name) {
    const initials = name.split(/\s+/).map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();
    return (
      <span className="flex items-center justify-center rounded-full bg-brand-100 text-brand-700 font-semibold" style={{ width: size, height: size, fontSize: size * 0.38 }}>
        {initials}
      </span>
    );
  }
  // Signed out / no name yet: a neutral outline icon, matching the navbar's other icons.
  return (
    <span className="flex items-center justify-center rounded-full text-[#344054]" style={{ width: size, height: size }}>
      <svg width={size * 0.75} height={size * 0.75} viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M20 21c0-1.396 0-2.093-.172-2.661a4 4 0 0 0-2.667-2.667C16.593 15.5 15.896 15.5 14.5 15.5h-5c-1.396 0-2.093 0-2.661.172a4 4 0 0 0-2.667 2.667C4 18.907 4 19.604 4 21M16.5 7.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** Navbar profile menu: account links when signed in, sign-in options when not. */
function Dropdown() {
  const navigate = useNavigate();
  const token = useSelector((state: any) => state.auth?.jwt);
  const user = useSelector((state: any) => state.auth?.user);
  const unread = useSelector(selectUnreadCount);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const signedIn = Boolean(token);
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || 'My account';

  const links = [
    { to: '/account/profile', label: 'Personal Info', Icon: User },
    { to: '/account/orders', label: 'Orders', Icon: ShoppingBag },
    { to: '/account/payment', label: 'Payments', Icon: Wallet },
    { to: '/account/voucher', label: 'Vouchers', Icon: Receipt },
  ];

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            className="rounded-full w-10 h-10 inline-flex items-center justify-center bg-white outline-none focus-visible:ring-4 focus-visible:ring-brand-100 data-[state=open]:ring-2 data-[state=open]:ring-brand-200"
            aria-label={signedIn ? `Account menu for ${name}` : 'Account menu'}
          >
            <Avatar user={signedIn ? user : null} size={32} />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            style={{ boxShadow: '0px 24px 48px -12px rgba(16, 24, 40, 0.18)' }}
            className="z-50 w-64 my-2 p-2 bg-white border border-[#eaecf0] rounded-xl"
            sideOffset={5}
            align="end"
          >
            {signedIn ? (
              <>
                <div className="flex items-center gap-3 px-2 py-3">
                  <Avatar user={user} size={40} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#344054] truncate">{name}</p>
                    {user?.email && <p className="text-sm text-[#475467] truncate">{user.email}</p>}
                  </div>
                </div>
                <DropdownMenu.Separator className="h-px my-1 bg-[#f2f4f7]" />
                {links.map((l) => (
                  <DropdownMenu.Item key={l.to} className={itemCls} onSelect={() => navigate(l.to)}>
                    <l.Icon size={18} strokeWidth={1.75} aria-hidden className="shrink-0" />
                    {l.label}
                  </DropdownMenu.Item>
                ))}
                <DropdownMenu.Item className={itemCls} onSelect={() => navigate('/account/notifications')}>
                  <Bell size={18} strokeWidth={1.75} aria-hidden className="shrink-0" />
                  <span className="flex-1">Notifications</span>
                  {unread > 0 && <span className="px-1.5 rounded-full bg-accent-500 text-white text-xs font-semibold">{unread}</span>}
                </DropdownMenu.Item>
                <DropdownMenu.Separator className="h-px my-1 bg-[#f2f4f7]" />
                <DropdownMenu.Item className={itemCls + ' data-[highlighted]:bg-[#fef3f2] data-[highlighted]:text-[#b42318]'} onSelect={() => setLogoutOpen(true)}>
                  <LogOut size={18} strokeWidth={1.75} aria-hidden className="shrink-0" />
                  Log Out
                </DropdownMenu.Item>
              </>
            ) : (
              <>
                <div className="px-2 py-3">
                  <p className="text-sm font-semibold text-[#101828]">Welcome to {getStore().storeName}</p>
                  <p className="text-sm text-[#475467]">Sign in to track orders, save addresses and use vouchers.</p>
                </div>
                <DropdownMenu.Item
                  className="flex justify-center px-3 py-2.5 rounded-lg bg-brand-700 text-sm font-semibold text-white cursor-pointer outline-none data-[highlighted]:bg-brand-800"
                  onSelect={() => navigate('/login')}
                >
                  Sign in
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className="flex justify-center mt-2 px-3 py-2.5 rounded-lg border border-[#d0d5dd] text-sm font-semibold text-[#344054] cursor-pointer outline-none data-[highlighted]:bg-[#f9fafb]"
                  onSelect={() => navigate('/signup')}
                >
                  Create account
                </DropdownMenu.Item>
                <DropdownMenu.Separator className="h-px my-2 bg-[#f2f4f7]" />
                <DropdownMenu.Item className={itemCls} onSelect={() => navigate('/wishlist')}>
                  <Heart size={18} strokeWidth={1.75} aria-hidden className="shrink-0" /> Wishlist
                </DropdownMenu.Item>
                <DropdownMenu.Item className={itemCls} onSelect={() => navigate('/shopping')}>
                  <ShoppingBag size={18} strokeWidth={1.75} aria-hidden className="shrink-0" /> Cart
                </DropdownMenu.Item>
              </>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <LogoutDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
    </>
  )
}

export default Dropdown
