import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { signOutAsyc } from '../store/reducers/auth.reducer.ts';
import { toast } from './common/toast';

/**
 * "Log out?" confirmation. Controlled from outside so it isn't unmounted when
 * the profile dropdown that opens it closes.
 */
const LogoutDialog = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
    const [busy, setBusy] = useState(false);
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const handleSignOut = async () => {
        setBusy(true);
        try {
            await dispatch(signOutAsyc() as any);
            onOpenChange(false);
            toast('You’ve been signed out');
            navigate('/');
        } catch (error) {
            console.log('Sign out failed:', error);
            toast('Couldn’t sign you out — please try again');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog.Root open={open} onOpenChange={onOpenChange}>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/30 data-[state=open]:animate-overlayShow" />
                <Dialog.Content className="fixed z-[61] top-1/2 left-1/2 w-[90vw] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-6 shadow-[0px_20px_24px_-4px_rgba(16,24,40,0.08),0px_8px_8px_-4px_rgba(16,24,40,0.03)] focus:outline-none data-[state=open]:animate-contentShow">
                    <div className="flex gap-4">
                        <span className="flex shrink-0 items-center justify-center w-12 h-12 rounded-full bg-[#FEE4E2] ring-8 ring-[#FEF3F2]" aria-hidden>
                            <svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                                <path d="M16 17l5-5m0 0-5-5m5 5H9m0-9H7.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C3 5.28 3 6.12 3 7.8v8.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C5.28 21 6.12 21 7.8 21H9" stroke="#D92D20" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </span>
                        <div className="flex flex-col gap-1">
                            <Dialog.Title className="text-lg font-semibold text-[#101828]">Log out?</Dialog.Title>
                            <Dialog.Description className="text-sm text-[#475467]">
                                Sign out and continue browsing our catalogue as a guest. Your cart and wishlist stay on this device.
                            </Dialog.Description>
                        </div>
                    </div>
                    <div className="mt-6 flex justify-end gap-3">
                        <Dialog.Close asChild>
                            <button type="button" className="px-4 py-2.5 rounded-lg border border-[#d0d5dd] bg-white text-sm font-semibold text-[#344054] hover:bg-[#f9fafb]">
                                Cancel
                            </button>
                        </Dialog.Close>
                        <button
                            type="button"
                            onClick={handleSignOut}
                            disabled={busy}
                            className="px-4 py-2.5 rounded-lg bg-[#D92D20] text-sm font-semibold text-white hover:bg-[#B42318] disabled:opacity-60"
                        >
                            {busy ? 'Signing out…' : 'Log out'}
                        </button>
                    </div>
                    <Dialog.Close asChild>
                        <button type="button" aria-label="Close" className="absolute top-4 right-4 w-8 h-8 inline-flex items-center justify-center rounded-md text-[#667085] hover:bg-[#f2f4f7]">
                            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden><path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </button>
                    </Dialog.Close>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
};

export default LogoutDialog;
