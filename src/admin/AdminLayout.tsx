import { ReactNode, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, Boxes, CalendarDays, ChevronDown, CreditCard, ExternalLink, FileText, FolderTree, LayoutDashboard, LayoutTemplate, LogOut,
  Menu, Package, Search, Settings, ShieldCheck, ShoppingCart, Store, Ticket, Undo2, Users, X, Lock, Zap,
} from 'lucide-react';
import { StoreLogo } from '../components/common/StoreLogo';
import { useStore } from '../config/store';
import { useAdmin } from './auth';
import { Area, stockState } from './data';
import { useReturnsAttention } from './returns';
import { useOrdersAttention } from './orders';
import { useBookingsAttention } from './bookings';
import { useProducts } from './catalog';
import { usePaymentsAttention } from './payments';
import { usePendingSellers } from './sellers';
import { AuthLoading } from './pages/Login';
import TwoFactorModal from './TwoFactorModal';
import AdminAssistant from './AdminAssistant';
import { Toast, btn } from './ui';

interface NavItem { to: string; label: string; icon: typeof Package; area: Area; badge?: number; soon?: boolean }

/** Products at or below their low-stock level (live), for roles that can see inventory. */
function useLowStockCount() {
  const { can } = useAdmin();
  const allowed = can('inventory');
  const { products } = useProducts(allowed);
  return allowed ? products.filter((p) => stockState(p) !== 'in').length : 0;
}

const nav: { group: string; items: NavItem[] }[] = [
  { group: '', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, area: 'dashboard' }] },
  {
    group: 'Catalog',
    items: [
      { to: '/products', label: 'Products', icon: Package, area: 'products' },
      { to: '/categories', label: 'Categories', icon: FolderTree, area: 'categories' },
      { to: '/inventory', label: 'Inventory', icon: Boxes, area: 'inventory' },
    ],
  },
  {
    group: 'Sales',
    items: [
      { to: '/orders', label: 'Orders', icon: ShoppingCart, area: 'orders' },
      { to: '/bookings', label: 'Bookings', icon: CalendarDays, area: 'orders' },
      { to: '/returns', label: 'Returns', icon: Undo2, area: 'returns' },
      { to: '/customers', label: 'Customers', icon: Users, area: 'customers' },
      { to: '/payments', label: 'Payments', icon: CreditCard, area: 'payments' },
      { to: '/sellers', label: 'Sellers', icon: Store, area: 'sellers' },
    ],
  },
  {
    group: 'Marketing',
    items: [
      { to: '/marketing/vouchers', label: 'Vouchers', icon: Ticket, area: 'marketing' },
      { to: '/marketing/flash-deals', label: 'Flash deals', icon: Zap, area: 'marketing' },
      { to: '/marketing/homepage', label: 'Homepage', icon: LayoutTemplate, area: 'marketing' },
      { to: '/content', label: 'Content', icon: FileText, area: 'content' },
      { to: '/reports', label: 'Reports', icon: BarChart3, area: 'reports' },
    ],
  },
  {
    group: 'Admin',
    items: [
      { to: '/staff', label: 'Staff & Roles', icon: ShieldCheck, area: 'staff' },
      { to: '/settings', label: 'Settings', icon: Settings, area: 'settings' },
    ],
  },
];

/** URL of the customer storefront (admin.localhost:5173 -> localhost:5173). */
export const storefrontUrl = () => `${window.location.protocol}//${window.location.host.replace(/^admin\./, '')}`;

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = useAdmin();
  const lowStock = useLowStockCount();
  const ordersToShip = useOrdersAttention(can('orders'));
  const pendingSellers = usePendingSellers(can('sellers'));
  const paymentIssues = usePaymentsAttention(can('payments'));
  const newReturns = useReturnsAttention(can('returns'));
  const bookingsWaiting = useBookingsAttention(can('orders'));
  const live: Partial<Record<Area, number>> = { inventory: lowStock, orders: ordersToShip, sellers: pendingSellers, payments: paymentIssues, returns: newReturns };
  /** Badge for a nav item (Bookings shares the Orders permission but has its own count). */
  const badgeFor = (i: NavItem) => (i.to === '/bookings' ? bookingsWaiting : live[i.area] ?? i.badge);
  return (
    <nav className="flex flex-col gap-6 px-4 py-5" aria-label="Admin">
      {nav.map((g) => {
        const items = g.items.filter((i) => can(i.area));
        if (!items.length) return null;
        return (
          <div key={g.group || 'main'} className="flex flex-col gap-1">
            {g.group && <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-[#98A2B3]">{g.group}</p>}
            {items.map((i) => (
              <NavLink
                key={i.to}
                to={i.to}
                end={i.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group flex items-center gap-3 h-10 px-3 rounded-lg text-sm font-semibold transition-colors ${
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-[#344054] hover:bg-[#F9FAFB] hover:text-[#101828]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <i.icon size={20} className={isActive ? 'text-brand-700' : 'text-[#667085] group-hover:text-[#344054]'} aria-hidden />
                    <span className="flex-1">{i.label}</span>
                    {i.soon && <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-[#F2F4F7] text-[#667085]">Soon</span>}
                    {!!badgeFor(i) && <span className="min-w-[22px] px-1.5 py-0.5 rounded-full text-xs text-center bg-accent-500 text-white">{badgeFor(i)}</span>}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

/** Close a dropdown on outside click or Escape. */
function useClickOutside(onOut: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const click = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onOut(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onOut(); };
    document.addEventListener('mousedown', click);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', click); document.removeEventListener('keydown', key); };
  }, [onOut]);
  return ref;
}

function UserMenu() {
  const { user, logout } = useAdmin();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const ref = useClickOutside(() => setOpen(false));
  if (!user) return null;
  return (
    <>
    <TwoFactorModal open={twoFactor} onClose={() => setTwoFactor(false)} onDone={setToast} />
    <Toast message={toast} onDone={() => setToast(null)} />
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-3 rounded-lg p-1 pr-2 hover:bg-[#F9FAFB]" aria-haspopup="menu" aria-expanded={open}>
        <span className="flex items-center justify-center w-9 h-9 rounded-full bg-brand-100 text-brand-800 text-sm font-semibold">{user.initials}</span>
        <span className="hidden lap:flex flex-col items-start leading-tight">
          <span className="text-sm font-semibold text-[#101828]">{user.name}</span>
          <span className="text-xs text-[#475467]">{user.roleName}</span>
        </span>
        <ChevronDown size={16} className="text-[#667085]" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-72 rounded-xl border border-[#EAECF0] bg-white shadow-lg py-2 z-50">
          <div className="px-4 py-2 border-b border-[#EAECF0]">
            <p className="text-sm font-semibold text-[#101828]">{user.name}</p>
            <p className="text-xs text-[#475467]">{user.email}</p>
          </div>
          <button role="menuitem" onClick={() => { setOpen(false); setTwoFactor(true); }} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#344054] hover:bg-[#F9FAFB]">
            <ShieldCheck size={16} />
            <span className="flex-1 text-left">Two-step verification</span>
            <span className={`text-xs font-semibold ${user.twoFactorEnabled ? 'text-[#067647]' : 'text-[#B54708]'}`}>{user.twoFactorEnabled ? 'On' : 'Off'}</span>
          </button>
          <a href={storefrontUrl()} target="_blank" rel="noreferrer" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 text-sm text-[#344054] hover:bg-[#F9FAFB]"><ExternalLink size={16} /> View storefront</a>
          <button role="menuitem" onClick={async () => { setOpen(false); await logout(); navigate('/login'); }} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#B42318] hover:bg-[#FEF3F2]"><LogOut size={16} /> Log out</button>
        </div>
      )}
    </div>
    </>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const lowStock = useLowStockCount();
  const { can } = useAdmin();
  const ordersToShip = useOrdersAttention(can('orders'));
  const pendingSellers = usePendingSellers(can('sellers'));
  const newReturns = useReturnsAttention(can('returns'));
  const paymentIssues = usePaymentsAttention(can('payments'));
  const bookingsWaiting = useBookingsAttention(can('orders'));
  const ref = useClickOutside(() => setOpen(false));
  const s = (n: number) => (n === 1 ? '' : 's');
  // Each item opens the page already filtered to the records it counts.
  const items = [
    ...(pendingSellers ? [{ t: `${pendingSellers} seller application${s(pendingSellers)} waiting for review`, to: '/sellers?tab=pending' }] : []),
    ...(bookingsWaiting ? [{ t: `${bookingsWaiting} booking${s(bookingsWaiting)} waiting for confirmation`, to: '/bookings?tab=requested' }] : []),
    ...(ordersToShip ? [{ t: `${ordersToShip} order${s(ordersToShip)} waiting to be packed or shipped`, to: '/orders?status=to_pack' }] : []),
    ...(paymentIssues ? [{ t: `${paymentIssues} payment${s(paymentIssues)} need${paymentIssues === 1 ? 's' : ''} attention`, to: '/payments' }] : []),
    ...(lowStock ? [{ t: `${lowStock} product${s(lowStock)} low or out of stock`, to: '/inventory?filter=low' }] : []),
    ...(newReturns ? [{ t: `${newReturns} new return request${s(newReturns)}`, to: '/returns?status=requested' }] : []),
  ];
  return (
    <div ref={ref} className="relative">
      <button className={btn.icon + ' relative'} aria-label={items.length ? `Notifications (${items.length})` : 'Notifications'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Bell size={20} />
        {items.length > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent-500 ring-2 ring-white" />}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#EAECF0] bg-white shadow-lg z-50 overflow-hidden">
          <p className="px-4 py-3 text-sm font-semibold text-[#101828] border-b border-[#EAECF0]">Notifications</p>
          {items.length ? items.map((i) => (
            <Link key={i.to} to={i.to} onClick={() => setOpen(false)} className="flex justify-between gap-3 px-4 py-3 text-sm hover:bg-[#F9FAFB]">
              <span className="text-[#344054]">{i.t}</span>
              <span className="text-xs text-[#98A2B3] whitespace-nowrap">Now</span>
            </Link>
          )) : <p className="px-4 py-6 text-sm text-center text-[#667085]">You’re all caught up.</p>}
        </div>
      )}
    </div>
  );
}

function GlobalSearch() {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  return (
    <form
      role="search"
      className="relative flex-1 max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        if (!q.trim()) return;
        navigate(/^ODR|^\d+$/i.test(q.trim()) ? `/orders?q=${encodeURIComponent(q)}` : `/products?q=${encodeURIComponent(q)}`);
      }}
    >
      <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085]" aria-hidden />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search products or order numbers…"
        aria-label="Search admin"
        className="w-full h-10 pl-10 pr-3 rounded-lg border border-[#D0D5DD] bg-white text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
      />
    </form>
  );
}

export default function AdminLayout() {
  const { user, status } = useAdmin();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  if (status === 'loading') return <AuthLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  return (
    <div className="min-h-screen w-full bg-[#F9FAFB] font-inter text-left">
      {/* Desktop sidebar */}
      <aside className="hidden desk:flex fixed inset-y-0 left-0 w-[272px] flex-col border-r border-[#EAECF0] bg-white">
        <Brand />
        <div className="flex-1 overflow-y-auto"><Sidebar /></div>
        <RoleFooter />
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[2500] desk:hidden">
          <div className="absolute inset-0 bg-[#0C111D]/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-[280px] h-full flex flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between pr-3"><Brand /><button className={btn.icon} onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={20} /></button></div>
            <div className="flex-1 overflow-y-auto"><Sidebar onNavigate={() => setMobileOpen(false)} /></div>
            <RoleFooter />
          </aside>
        </div>
      )}

      <div className="desk:pl-[272px] flex flex-col min-h-screen">
        <header className="sticky top-0 z-40 flex items-center gap-3 h-16 px-4 tab:px-8 border-b border-[#EAECF0] bg-white/95 backdrop-blur">
          <button className={btn.icon + ' desk:hidden'} onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-1">
            <Notifications />
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 tab:px-8 py-8">
          <Outlet />
        </main>
        <AdminAssistant />
      </div>
    </div>
  );
}

function Brand() {
  const store = useStore();
  return (
    <Link to="/" className="flex items-center gap-2 h-16 px-6 shrink-0">
      <StoreLogo className="w-8 h-8" />
      <span className="text-lg font-bold text-brand-800 truncate">{store.storeName}</span>
      <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 text-xs font-semibold">Admin</span>
    </Link>
  );
}

function RoleFooter() {
  const { user } = useAdmin();
  if (!user) return null;
  return (
    <div className="m-4 rounded-xl bg-brand-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Signed in as</p>
      <p className="mt-1 text-sm font-semibold text-[#101828]">{user.roleName}</p>
      <p className="mt-1 text-xs text-[#475467]">You only see the sections your role can access.</p>
    </div>
  );
}

/** Wrap a page: shows a "no access" screen when the role lacks permission. */
export function RequireArea({ area, children }: { area: Area; children: ReactNode }) {
  const { can, user } = useAdmin();
  if (can(area)) return <>{children}</>;
  return (
    <div className="flex flex-col items-center text-center gap-4 py-24">
      <div className="flex items-center justify-center w-14 h-14 rounded-full bg-[#FEF3F2] text-[#D92D20]"><Lock size={26} /></div>
      <h1 className="text-2xl font-semibold text-[#101828]">You don’t have access to this page</h1>
      <p className="max-w-md text-[#475467]">Your role (<b>{user?.roleName ?? '—'}</b>) can’t view {area}. Ask a Super Admin if you need access.</p>
      <Link to="/" className={btn.primary}>Back to dashboard</Link>
    </div>
  );
}

/** Shown for unknown admin URLs and for records that don't exist (e.g. a deleted order). */
export function NotFound({ title = 'Page not found', message = 'The page you’re looking for doesn’t exist or has been moved.', backTo = '/', backLabel = 'Back to dashboard' }: {
  title?: string; message?: string; backTo?: string; backLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center text-center gap-4 py-24">
      <div className="flex items-center justify-center w-14 h-14 rounded-full bg-brand-50 text-brand-700"><Search size={26} /></div>
      <h1 className="text-2xl font-semibold text-[#101828]">{title}</h1>
      <p className="max-w-md text-[#475467]">{message}</p>
      <Link to={backTo} className={btn.secondary}>{backLabel}</Link>
    </div>
  );
}
