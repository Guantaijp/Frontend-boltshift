
import PopNav from './PopNav';
import { Link, useLocation } from 'react-router-dom'
import { Bell, MapPin, Receipt, Settings, ShoppingBag, User, Wallet } from 'lucide-react';

/** Account pages. Icons take the text colour, so they follow the store's light/dark theme. */
const ACCOUNT_MENU = [
    { to: '/account/profile', label: 'Personal Info', Icon: User, match: (p: string) => p === '/account/profile' },
    { to: '/account/orders', label: 'Orders', Icon: ShoppingBag, match: (p: string) => p.startsWith('/account/orders') },
    { to: '/account/payment', label: 'Payment', Icon: Wallet, match: (p: string) => p === '/account/payment' },
    { to: '/account/voucher', label: 'Vouchers', Icon: Receipt, match: (p: string) => p === '/account/voucher' },
    { to: '/account/addresses', label: 'Addresses', Icon: MapPin, match: (p: string) => p === '/account/addresses' },
    { to: '/account/notifications', label: 'Notifications', Icon: Bell, match: (p: string) => p === '/account/notifications' },
    { to: '/account/settings', label: 'Settings', Icon: Settings, match: (p: string) => p === '/account/settings' },
];
import { ChangeEvent, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { removeAvatarAsync, uploadAvatarAsync } from '../../store/reducers/auth.reducer.ts';
import { apiErrorMessage } from '../../config/apiClient.ts';
import { toast } from '../common/toast.tsx';
import { coverStyle } from './covers.ts';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

function AccountLayout({profileData}:any) {

    const location = useLocation();
    const dispatch = useDispatch();

    const initials = [profileData?.first_name, profileData?.last_name]
        .filter(Boolean)
        .map((n: string) => n.trim()[0])
        .join('')
        .toUpperCase() || (profileData?.username?.[0] ?? '').toUpperCase();

    const fileInput = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const photo: string = profileData?.avatar_url || '';

    const handlePhotoChosen = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = ''; // so the same file can be picked again after an error
        if (!file) return;
        if (!PHOTO_TYPES.includes(file.type)) return toast('Choose a PNG, JPG, WebP or GIF image.');
        if (file.size > MAX_PHOTO_BYTES) return toast('That photo is over 5 MB. Choose a smaller one.');
        setUploading(true);
        try {
            await dispatch(uploadAvatarAsync(file) as any);
            toast('Profile photo updated');
        } catch (err) {
            toast(apiErrorMessage(err));
        } finally {
            setUploading(false);
        }
    };

    const removePhoto = async () => {
        setUploading(true);
        try {
            await dispatch(removeAvatarAsync() as any);
            toast('Profile photo removed');
        } catch (err) {
            toast(apiErrorMessage(err));
        } finally {
            setUploading(false);
        }
    };

    const photoButtonCls = 'flex justify-center items-center absolute left-[66px] top-[66px] p-2 rounded-2xl bg-white border border-[#eaecf0] text-[#0C111D] hover:bg-[#f2f4f7] outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-wait';
    const cameraIcon = uploading ? (
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" className="animate-spin" aria-hidden>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
    ) : (
        <svg width={16} height={16} viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M14.6663 7.66659V9.73325C14.6663 11.2267 14.6663 11.9735 14.3757 12.5439C14.12 13.0457 13.7121 13.4536 13.2103 13.7093C12.6399 13.9999 11.8931 13.9999 10.3997 13.9999H5.59967C4.1062 13.9999 3.35946 13.9999 2.78903 13.7093C2.28727 13.4536 1.87932 13.0457 1.62366 12.5439C1.33301 11.9735 1.33301 11.2267 1.33301 9.73325V6.26659C1.33301 4.77311 1.33301 4.02638 1.62366 3.45594C1.87932 2.95418 2.28727 2.54623 2.78903 2.29057C3.35946 1.99992 4.1062 1.99992 5.59968 1.99992H8.33301M12.6663 5.33325V1.33325M10.6663 3.33325H14.6663M10.6663 7.99992C10.6663 9.47268 9.47243 10.6666 7.99968 10.6666C6.52692 10.6666 5.33301 9.47268 5.33301 7.99992C5.33301 6.52716 6.52692 5.33325 7.99968 5.33325C9.47243 5.33325 10.6663 6.52716 10.6663 7.99992Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );


    return (
        // Sticky: stays in view while the account page on the right scrolls (below a sticky navbar, if any).
        // self-start stops the flex row from stretching it, which would stop it sticking.
        // position is set inline on purpose: App.css has a global `.sticky` rule (width: 100%)
        // that would stretch this column across the page.
        <div
            className="w-[352px] shrink-0 mx-4 sm:hidden xs:hidden self-start overflow-y-auto overscroll-contain"
            style={{ position: 'sticky', top: 'calc(var(--sticky-nav-h, 0px) + 16px)', maxHeight: 'calc(100vh - var(--sticky-nav-h, 0px) - 32px)' }}
        >
            <div className="flex flex-col justify-center items-center flex-grow-0 flex-shrink-0 w-[336px] overflow-hidden gap-4 pb-8 rounded-xl bg-[#fcfcfd] border border-[#eaecf0]">
                <div className="flex flex-col justify-start items-center self-stretch flex-grow-0 flex-shrink-0 space-y-[-64px]">
                    <div className="flex flex-col justify-start items-center self-stretch flex-grow-0 flex-shrink-0 relative overflow-hidden gap-2.5">
                        <div className="flex-grow-0 flex-shrink-0 w-[336px] h-32 relative overflow-hidden" style={coverStyle(profileData?.profile_cover)} />
                        <PopNav current={profileData?.profile_cover || ''} />
                    </div>
                    <div className="flex flex-col justify-start items-center self-stretch flex-grow-0 flex-shrink-0 relative gap-4 px-6">

                        <div className="flex-grow-0 flex-shrink-0 w-24 h-24 relative rounded-[200px]">
                            <div className="relative">
                                {photo ? (
                                    <img
                                        src={photo}
                                        alt={`${profileData?.first_name ?? ''} ${profileData?.last_name ?? ''}`.trim() || 'Profile photo'}
                                        className="w-24 h-24 absolute left-0 top-0 rounded-full object-cover bg-brand-50 border-4 border-white"
                                    />
                                ) : (
                                    // No photo: the shopper's initials (or a neutral icon), not a stock picture.
                                    <span
                                        aria-label={initials ? `${initials} profile` : 'Profile'}
                                        className="w-24 h-24 absolute left-0 top-0 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-3xl font-semibold border-4 border-white"
                                    >
                                        {initials || (
                                            <svg width={44} height={44} viewBox="0 0 24 24" fill="none" aria-hidden>
                                                <path d="M20 21c0-1.396 0-2.093-.172-2.661a4 4 0 0 0-2.667-2.667C16.593 15.5 15.896 15.5 14.5 15.5h-5c-1.396 0-2.093 0-2.661.172a4 4 0 0 0-2.667 2.667C4 18.907 4 19.604 4 21M16.5 7.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        )}
                                    </span>
                                )}
                                <input ref={fileInput} type="file" accept={PHOTO_TYPES.join(',')} className="hidden" onChange={handlePhotoChosen} />
                                {photo ? (
                                    // With a photo: replace it or remove it.
                                    <DropdownMenu.Root>
                                        <DropdownMenu.Trigger asChild>
                                            <button type="button" disabled={uploading} aria-label="Change profile photo" title="Change profile photo" className={photoButtonCls}>
                                                {cameraIcon}
                                            </button>
                                        </DropdownMenu.Trigger>
                                        <DropdownMenu.Portal>
                                            <DropdownMenu.Content sideOffset={6} align="start" className="z-50 w-44 p-1 bg-white border border-[#eaecf0] rounded-lg shadow-lg">
                                                <DropdownMenu.Item onSelect={() => fileInput.current?.click()} className="px-3 py-2 rounded-md text-sm font-medium text-[#344054] cursor-pointer outline-none data-[highlighted]:bg-brand-50 data-[highlighted]:text-brand-800">
                                                    Upload new photo
                                                </DropdownMenu.Item>
                                                <DropdownMenu.Item onSelect={removePhoto} className="px-3 py-2 rounded-md text-sm font-medium text-[#B42318] cursor-pointer outline-none data-[highlighted]:bg-[#FEF3F2]">
                                                    Remove photo
                                                </DropdownMenu.Item>
                                            </DropdownMenu.Content>
                                        </DropdownMenu.Portal>
                                    </DropdownMenu.Root>
                                ) : (
                                    <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} aria-label="Upload profile photo" title="Upload profile photo" className={photoButtonCls}>
                                        {cameraIcon}
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-col justify-start items-center self-stretch flex-grow-0 flex-shrink-0 gap-2">
                            <div className="flex flex-col justify-start items-center self-stretch flex-grow-0 flex-shrink-0 relative">
                                <p className="flex-grow-0 flex-shrink-0 text-lg font-semibold text-center text-[#101828]">
                                    {profileData?.first_name} {profileData?.last_name}
                                </p>
                                <p className="self-stretch flex-grow-0 flex-shrink-0 w-72 text-sm text-center text-[#475467]">
                                    {profileData?.email}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
                <nav aria-label="Account" className="flex flex-col self-stretch gap-1 px-2">
                    {ACCOUNT_MENU.map(({ to, label, Icon, match }) => {
                        const active = match(location.pathname);
                        return (
                            <Link
                                key={to}
                                to={to}
                                aria-current={active ? 'page' : undefined}
                                className={`flex items-center gap-4 rounded-lg px-3 py-2.5 text-base font-medium transition-colors hover:bg-brand-50 hover:text-brand-700 ${active ? 'bg-brand-50 text-brand-700' : 'text-black'}`}
                            >
                                <Icon size={26} strokeWidth={1.75} aria-hidden className={active ? 'text-brand-700' : 'text-[#98A2B3]'} />
                                <span className="flex-1">{label}</span>
                            </Link>
                        );
                    })}
                </nav>
            </div>
        </div >
    );
}

export default AccountLayout;
