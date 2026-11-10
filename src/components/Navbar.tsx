import Catalog from './Catalog';
import Dropdown from './Dropdown';
import { StoreLogo } from './common/StoreLogo'
import { useStore } from '../config/store';
import { useTheme } from '../config/theme';
import { useNavigation, type StoreNavigation, type StoreNavLink } from '../config/navigation';
import { Link, useLocation } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import { selectCartCount, selectWishlist } from '../store/slices/shop.slice'
import Notification from '../components/notification/Notification';
import "../App.css"
function CountBadge({ count }: { count: number }) {
  return (
    <div className="flex justify-center items-center min-w-[20px] h-5 px-1 absolute left-[19px] top-[-7px] rounded-2xl bg-accent-500">
      <p className="text-xs font-semibold text-center text-white">{count > 99 ? '99+' : count}</p>
    </div>
  );
}

const ANNOUNCEMENT_THEME = {
  brand: 'bg-brand-700 text-white',
  dark: 'bg-[#101828] text-white',
  accent: 'bg-accent-500 text-white',
};

const LINKS_THEME: Record<StoreNavigation['theme'], { bar: string; link: string; active: string }> = {
  light: { bar: 'bg-white border-t border-[#EAECF0]', link: 'text-[#344054] hover:text-brand-700 hover:bg-brand-50', active: 'text-brand-700 bg-brand-50' },
  brand: { bar: 'bg-brand-700', link: 'text-brand-100 hover:text-white hover:bg-white/10', active: 'text-white bg-white/15' },
  dark: { bar: 'bg-[#101828]', link: 'text-[#D0D5DD] hover:text-white hover:bg-white/10', active: 'text-white bg-white/15' },
};

const JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' };

function NavLinks({ links, className, linkCls, activeCls }: { links: StoreNavLink[]; className: string; linkCls: string; activeCls: string }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Main" className={className}>
      {links.map((l) => {
        const cls = `shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${pathname === l.url ? activeCls : linkCls}`;
        const external = !l.url.startsWith('/');
        return external || l.newTab ? (
          <a key={l.label + l.url} href={l.url} className={cls} {...(l.newTab ? { target: '_blank', rel: 'noreferrer' } : {})}>{l.label}</a>
        ) : (
          <Link key={l.label + l.url} to={l.url} className={cls} aria-current={pathname === l.url ? 'page' : undefined}>{l.label}</Link>
        );
      })}
    </nav>
  );
}

function Navbar() {

  const location = useLocation();
  const isWishlistPage = location.pathname === '/wishlist';
  const isCheckoutPage = location.pathname === '/shopping';
  const cartCount = useSelector(selectCartCount);
  const wishCount = useSelector(selectWishlist).length;
  const store = useStore();
  const nav = useNavigation();
  const links = nav.showLinks ? nav.links : [];
  const theme = LINKS_THEME[nav.theme];
  const inline = nav.placement === 'inline' && links.length > 0;
  const announcement = nav.announcement;
  // Admin → Content → Theme → Layout: bars inside the site column, edge to edge, or fully edge to edge.
  const headerWidth = useTheme().headerWidth ?? 'site';
  const bleed = headerWidth === 'site' ? '' : 'bleed';
  const inner = headerWidth === 'full' ? 'site-inner' : 'w-full';

  // Publish the sticky header's height so sticky page parts (the account sidebar) sit below it.
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const el = headerRef.current;
    if (!nav.sticky || !el) { root.style.setProperty('--sticky-nav-h', '0px'); return; }
    const update = () => root.style.setProperty('--sticky-nav-h', `${el.offsetHeight}px`);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { ro.disconnect(); root.style.setProperty('--sticky-nav-h', '0px'); };
  }, [nav.sticky]);

  return (
<header ref={headerRef} className={`${nav.sticky ? 'sticky top-0 z-40 shadow-sm' : ''} ${bleed} bg-white`}>
  {announcement && (
    <div className={`px-4 py-2 text-center text-sm font-medium ${ANNOUNCEMENT_THEME[announcement.theme]}`}>
      <div className={inner}>
      {announcement.link ? (
        announcement.link.startsWith('/')
          ? <Link to={announcement.link} className="hover:underline">{announcement.text} →</Link>
          : <a href={announcement.link} target="_blank" rel="noreferrer" className="hover:underline">{announcement.text} →</a>
      ) : announcement.text}
      </div>
    </div>
  )}
<div className={`${inner} top-0 px-4 tab:px-8 flex justify-between items-center gap-4 self-stretch flex-grow-0 flex-shrink-0 h-20 bg-white`}>
  {nav.showCatalog && <Catalog />}
  {(nav.showLogo || nav.showStoreName) && (
  <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-2">
    <Link to='/'>
    <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-2">
     {nav.showLogo && <StoreLogo alt={nav.showStoreName ? '' : `${store.storeName} home`} className={store.logo ? 'h-10 w-10' : 'h-11 w-11'} />}
      {nav.showStoreName && (
      <div className='flex flex-row  sm:hidden xs:hidden'>
    <span className="text-2xl leading-none font-bold tracking-tight text-brand-700">{store.storeName}</span>
        </div>
      )}
</div>
</Link>
  </div>
  )}
  {inline && (
    <NavLinks links={links} className={`hidden tab:flex flex-1 min-w-0 items-center gap-1 overflow-x-auto ${JUSTIFY[nav.align]}`} linkCls={LINKS_THEME.light.link} activeCls={LINKS_THEME.light.active} />
  )}

  <div className="flex  justify-center items-center  gap-1">
    <div className='flex my-auto  justify-center items-center text-center'>
      {nav.showWishlist && (
      <Link to='/wishlist'>
  <div className="  rounded-2xl w-10 h-10 relative  justify-center items-center">
    {isWishlistPage ? (
        <>
        <div className='absolute left-1 top-1 p-1 w-8 h-8 rounded-2xl hover:bg-brand-100'>
        <svg
                xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 22 21" fill="none">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M10.9929 2.71691C8.65298 0.672021 5.19252 0.253564 2.50521 2.54965C-0.401577 5.03328 -0.823907 9.21609 1.47471 12.1739C2.34724 13.2967 4.05023 14.9835 5.68684 16.5282C7.34261 18.0911 8.99457 19.5679 9.80923 20.2894C9.81432 20.2939 9.81951 20.2985 9.82478 20.3032C9.90137 20.371 9.99671 20.4556 10.0881 20.5244C10.1975 20.6068 10.3547 20.7091 10.5645 20.7717C10.8434 20.8549 11.1432 20.8549 11.4221 20.7717C11.6319 20.7091 11.789 20.6068 11.8984 20.5244C11.9898 20.4556 12.0852 20.371 12.1618 20.3032C12.167 20.2985 12.1722 20.2939 12.1773 20.2894C12.992 19.5679 14.6439 18.0911 16.2997 16.5282C17.9363 14.9835 19.6393 13.2967 20.5118 12.1739C22.8016 9.22745 22.4445 5.01238 19.4709 2.54088C16.7537 0.282459 13.3301 0.671242 10.9929 2.71691Z" fill="#1D4ED8"/>
            </svg>
        </div>
        {wishCount > 0 && <CountBadge count={wishCount} />}
        </>
    ) : (
        <>
        <div className='absolute left-1 top-1 p-1 w-8 h-8 rounded-2xl hover:bg-brand-100'>
        <svg
      xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path fill-rule="evenodd" clip-rule="evenodd" d="M11.9932 5.13581C9.9938 2.7984 6.65975 2.16964 4.15469 4.31001C1.64964 6.45038 1.29697 10.029 3.2642 12.5604C4.89982 14.6651 9.84977 19.1041 11.4721 20.5408C11.6536 20.7016 11.7444 20.7819 11.8502 20.8135C11.9426 20.8411 12.0437 20.8411 12.1361 20.8135C12.2419 20.7819 12.3327 20.7016 12.5142 20.5408C14.1365 19.1041 19.0865 14.6651 20.7221 12.5604C22.6893 10.029 22.3797 6.42787 19.8316 4.31001C17.2835 2.19216 13.9925 2.7984 11.9932 5.13581Z" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
        </div>
      {wishCount > 0 && <CountBadge count={wishCount} />}
        </>
    )}
</div>
      </Link>
      )}
      {nav.showCart && (
      <Link to='/shopping'>
<div className="flex-grow-0 flex-shrink-0 w-10 h-10 rounded-2xl  relative">
  {isCheckoutPage?(
      <>
       <div className='absolute left-1 top-1 p-1 w-8 h-8 rounded-2xl hover:bg-brand-100'>
        <svg
          xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path fill-rule="evenodd" clip-rule="evenodd" d="M2 3.00001H3.06055L3.95644 17.3343C3.9634 17.4465 3.97181 17.5817 3.98881 17.7009C4.00866 17.84 4.04944 18.0358 4.16424 18.2387C4.31394 18.5033 4.5405 18.7161 4.81388 18.849C5.02353 18.951 5.22158 18.9794 5.36164 18.9906C5.4816 19.0001 5.61716 19.0001 5.72952 19L19 19C19.5523 19 20 18.5523 20 18C20 17.4477 19.5523 17 19 17H5.93945L5.81445 15H18.1718C18.6475 15 19.0605 15 19.4032 14.9734C19.7669 14.9451 20.128 14.8828 20.4824 14.7168C21.0151 14.4673 21.4627 14.0666 21.7695 13.5647C21.9736 13.2308 22.0755 12.8788 22.1438 12.5205C22.2081 12.1828 22.2537 11.7725 22.3062 11.2998L22.8979 5.97388C22.9126 5.84262 22.9297 5.68881 22.9332 5.55331C22.9372 5.39876 22.9285 5.16991 22.8265 4.92449C22.6963 4.61098 22.4635 4.35093 22.1663 4.18684C21.9337 4.0584 21.7072 4.02452 21.5531 4.0114C21.418 3.9999 21.2633 3.99996 21.1313 4.00001L5.12695 4.00001L5.04356 2.66572C5.0366 2.55358 5.02819 2.41828 5.01119 2.29916C4.99134 2.16006 4.95056 1.96417 4.83576 1.7613C4.68606 1.49673 4.4595 1.2839 4.18612 1.15099C3.97647 1.04907 3.77842 1.02059 3.63836 1.00945C3.51841 0.99991 3.38286 0.999962 3.27051 1.00001L2 1.00001C1.44772 1.00001 1 1.44773 1 2.00001C1 2.5523 1.44772 3.00001 2 3.00001Z" fill="#1D4ED8"/>
        <path d="M7.5 20C6.67157 20 6 20.6716 6 21.5C6 22.3284 6.67157 23 7.5 23C8.32843 23 9 22.3284 9 21.5C9 20.6716 8.32843 20 7.5 20Z" fill="#1D4ED8"/>
        <path d="M16.5 20C15.6716 20 15 20.6716 15 21.5C15 22.3284 15.6716 23 16.5 23C17.3284 23 18 22.3284 18 21.5C18 20.6716 17.3284 20 16.5 20Z" fill="#1D4ED8"/>
      </svg>
      </div>
  {cartCount > 0 && <CountBadge count={cartCount} />}
      </>
    ):(
        <>
        <div className='absolute left-1 top-1 p-1 w-8 h-8 rounded-2xl hover:bg-brand-100'>
          <svg
              xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M5.00014 14H18.1359C19.1487 14 19.6551 14 20.0582 13.8112C20.4134 13.6448 20.7118 13.3777 20.9163 13.0432C21.1485 12.6633 21.2044 12.16 21.3163 11.1534L21.9013 5.88835C21.9355 5.58088 21.9525 5.42715 21.9031 5.30816C21.8597 5.20366 21.7821 5.11697 21.683 5.06228C21.5702 5 21.4155 5 21.1062 5H4.50014M2 2H3.24844C3.51306 2 3.64537 2 3.74889 2.05032C3.84002 2.09463 3.91554 2.16557 3.96544 2.25376C4.02212 2.35394 4.03037 2.48599 4.04688 2.7501L4.95312 17.2499C4.96963 17.514 4.97788 17.6461 5.03456 17.7462C5.08446 17.8344 5.15998 17.9054 5.25111 17.9497C5.35463 18 5.48694 18 5.75156 18H19M7.5 21.5H7.51M16.5 21.5H16.51M8 21.5C8 21.7761 7.77614 22 7.5 22C7.22386 22 7 21.7761 7 21.5C7 21.2239 7.22386 21 7.5 21C7.77614 21 8 21.2239 8 21.5ZM17 21.5C17 21.7761 16.7761 22 16.5 22C16.2239 22 16 21.7761 16 21.5C16 21.2239 16.2239 21 16.5 21C16.7761 21 17 21.2239 17 21.5Z" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
          {cartCount > 0 && <CountBadge count={cartCount} />}
      </>
    )}

</div>
  </Link>
      )}

    </div>

{nav.showNotifications && <Notification/>}
      {nav.showAccount && <Dropdown />}


  </div>
</div>
  {links.length > 0 && (
    // Inline links move to their own row on phones and tablets.
    <div className={`${theme.bar} ${inline ? 'tab:hidden' : ''}`}>
      <NavLinks links={links} className={`${inner} flex items-center gap-1 overflow-x-auto px-4 tab:px-8 py-2 xs:justify-start sm:justify-start ${JUSTIFY[nav.align]}`} linkCls={theme.link} activeCls={theme.active} />
    </div>
  )}
</header>

    )
}

export default Navbar