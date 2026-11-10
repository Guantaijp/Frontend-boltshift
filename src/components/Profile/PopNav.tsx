import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useDispatch } from 'react-redux';
import { updateUserProfileAsyc } from '../../store/reducers/auth.reducer.ts';
import { apiErrorMessage } from '../../config/apiClient.ts';
import { toast } from '../common/toast.tsx';
import { PROFILE_COVERS, coverOf, coverStyle } from './covers.ts';

/** Pencil button on the profile card: pick and save the card's background gradient. */
function PopNav({ current }: { current: string }) {
  const dispatch = useDispatch();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState(coverOf(current).key as string);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (choice === coverOf(current).key) return setOpen(false);
    setSaving(true);
    try {
      await dispatch(updateUserProfileAsyc({ profile_cover: choice }) as any);
      toast('Profile background updated');
      setOpen(false);
    } catch (err) {
      toast(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) setChoice(coverOf(current).key); }}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label="Change profile background"
          title="Change profile background"
          className="flex justify-center items-center absolute right-3 top-2.5 p-2 rounded-2xl bg-white border border-accent-500 hover:bg-[#f2f4f7] outline-none focus-visible:ring-4 focus-visible:ring-accent-100"
        >
          <svg width={16} height={16} viewBox="0 0 16 16" fill="none" aria-hidden>
            <path opacity="0.12" d="M1.332 14.667c1.333 0 3.072.228 3.983-.684.911-.911.911-2.388 0-3.3-.911-.91-2.388-.91-3.3 0-.911.912 0 2.65-.683 3.984Z" fill="#F97316" />
            <path d="M5.999 7.482 8.517 10m-3.202 3.983c-.911.912-2.65.684-3.983.684.683-1.333-.228-3.072.683-3.983.912-.912 2.39-.912 3.3 0 .912.91.912 2.388 0 3.3Zm2.631-3.367 6.092-6.579a1.477 1.477 0 0 0-2.077-2.077L5.382 8.052c-.34.315-.51.473-.609.64a1.333 1.333 0 0 0-.025 1.312c.092.172.256.335.584.663.328.328.491.492.663.584.411.222.909.213 1.311-.025.168-.1.326-.27.64-.61Z" stroke="#F97316" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content className="fixed z-50 top-1/2 left-1/2 w-[min(400px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-6 shadow-xl focus:outline-none">
          <Dialog.Title className="text-lg font-semibold text-[#101828]">Edit profile background</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-[#475467]">Choose a gradient for your profile card.</Dialog.Description>

          <div role="radiogroup" aria-label="Background" className="mt-5 flex flex-wrap gap-2">
            {PROFILE_COVERS.map((c) => (
              <button
                key={c.key}
                type="button"
                role="radio"
                aria-checked={choice === c.key}
                aria-label={c.label}
                title={c.label}
                onClick={() => setChoice(c.key)}
                className={`w-10 h-10 rounded-full p-1 border-2 outline-none focus-visible:ring-4 focus-visible:ring-brand-100 ${choice === c.key ? 'border-brand-700' : 'border-transparent'}`}
              >
                <span className="block w-full h-full rounded-full" style={coverStyle(c.key)} />
              </button>
            ))}
          </div>
          <div className="mt-4 h-32 rounded-xl border border-[#eaecf0]" style={coverStyle(choice)} aria-hidden />

          <div className="mt-6 flex gap-3">
            <Dialog.Close asChild>
              <button type="button" className="flex-1 px-4 py-2.5 rounded-lg bg-white border border-[#d0d5dd] text-[#344054] font-semibold hover:bg-[#f9fafb]">
                Cancel
              </button>
            </Dialog.Close>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="flex-1 px-4 py-2.5 rounded-lg bg-brand-800 text-white font-semibold hover:bg-brand-700 disabled:opacity-60 disabled:cursor-wait"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default PopNav;
