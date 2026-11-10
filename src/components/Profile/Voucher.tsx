import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Dialog from '@radix-ui/react-dialog';
import { AccountShell } from '../common/Shells';
import { EmptyState, ErrorState, Skeleton, btnPrimary, btnSecondary, cardCls } from '../common/ui';
import { toast } from '../common/toast';
import { deleteRequest, getRequest, postRequest } from '../../config/axiosConfig';
import { apiErrorMessage } from '../../config/apiClient';
import { formatMoney, getStore } from '../../config/store';
import { pageTitle } from '../common/StoreBrand';
import { selectCart } from '../../store/slices/shop.slice';

type WalletStatus = 'available' | 'scheduled' | 'used' | 'expired' | 'used_up' | 'unavailable';

/** One entry of GET /api/vouchers/mine. */
interface MyVoucher {
  id: number;
  code: string;
  type: 'percent' | 'fixed' | 'shipping';
  value: number;
  maxDiscount: number | null;
  minSpend: number;
  startsOn: string;
  endsOn: string;
  description: string;
  scope: 'all' | 'categories' | 'new_customers' | 'customer';
  categories: { id: number; name: string; slug: string; icon: string }[];
  appliesTo: string;
  /** 'sent' = issued to you by the store; 'saved' = you added it. */
  source: 'sent' | 'saved';
  removable: boolean;
  status: WalletStatus;
  message: string;
}

const statusLabel: Record<WalletStatus, string> = {
  available: 'Available',
  scheduled: 'Coming soon',
  used: 'Used',
  expired: 'Expired',
  used_up: 'Fully redeemed',
  unavailable: 'Unavailable',
};
const statusCls: Record<WalletStatus, string> = {
  available: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]',
  scheduled: 'bg-brand-50 text-brand-800 border-brand-200',
  used: 'bg-[#F2F4F7] text-[#344054] border-[#EAECF0]',
  expired: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
  used_up: 'bg-[#F2F4F7] text-[#344054] border-[#EAECF0]',
  unavailable: 'bg-[#F2F4F7] text-[#344054] border-[#EAECF0]',
};

const prettyDate = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Left side of the ticket: the category's icon, or a glyph for the discount type. */
function VoucherArt({ v }: { v: MyVoucher }) {
  const icon = v.categories.length === 1 ? v.categories[0].icon : '';
  if (icon) return <img src={icon} alt="" className="w-12 h-12 object-contain" />;
  const glyph = v.type === 'percent' ? `${v.value}%` : v.type === 'fixed' ? 'KSh' : '🚚';
  return (
    <span className="flex items-center justify-center w-14 h-14 rounded-full bg-brand-50 text-brand-700 text-base font-bold" aria-hidden>
      {glyph}
    </span>
  );
}

function VoucherCard({ v, onUse, onRemove }: { v: MyVoucher; onUse: (v: MyVoucher) => void; onRemove: (v: MyVoucher) => void }) {
  const usable = v.status === 'available';
  const share = async () => {
    const text = `Use code ${v.code} on ${getStore().storeName}: ${v.description}${v.minSpend ? ` (min. spend ${formatMoney(v.minSpend)})` : ''}.`;
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch { /* cancelled: fall back to copying */ }
    }
    toast((await copy(text)) ? 'Voucher details copied' : 'Couldn’t copy. Select the code instead.');
  };
  const item = 'flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-[#0c111d] outline-none cursor-pointer data-[highlighted]:bg-brand-50 data-[highlighted]:text-brand-700';

  return (
    <div className={`flex overflow-hidden rounded-xl border border-[#eaecf0] bg-white ${usable ? '' : 'opacity-70'}`}>
      <div className="flex items-center justify-center w-24 shrink-0 border-r border-dashed border-[#d0d5dd]">
        <VoucherArt v={v} />
      </div>
      <div className="flex flex-1 min-w-0 items-start gap-2 pl-4 pr-3 py-4">
        <div className="flex flex-col flex-1 min-w-0 gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={async () => toast((await copy(v.code)) ? `${v.code} copied` : 'Couldn’t copy the code')}
              title="Copy code" className="font-mono text-xs font-semibold text-[#0c111d] hover:text-brand-700">
              {v.code}
            </button>
            <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${statusCls[v.status]}`}>{statusLabel[v.status]}</span>
            {v.source === 'sent' && <span className="px-2 py-0.5 rounded-full border border-[#FEDF89] bg-[#FFFAEB] text-[11px] font-medium text-[#B54708]">Just for you</span>}
          </div>
          <p className="text-base font-semibold text-[#0c111d] line-clamp-1" title={v.description}>
            {v.description}{v.scope === 'categories' ? ` · ${v.appliesTo}` : ''}
          </p>
          <p className="text-xs font-medium text-[#667085]">
            {v.minSpend > 0 ? `Minimum spend ${formatMoney(v.minSpend)}` : 'No minimum spend'}
            {v.scope === 'new_customers' ? ' · First order only' : ''}
          </p>
          <p className="text-xs text-[#667085]">
            {v.status === 'scheduled' ? `Valid ${prettyDate(v.startsOn)} – ${prettyDate(v.endsOn)}` : `${v.status === 'expired' ? 'Expired' : 'Expires'} ${prettyDate(v.endsOn)}`}
          </p>
          {!usable && v.status !== 'expired' && v.status !== 'scheduled' && <p className="text-xs text-[#B42318]">{v.message}</p>}
          {usable && (
            <button type="button" onClick={() => onUse(v)} className="self-start mt-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
              Use now →
            </button>
          )}
        </div>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger aria-label={`More options for ${v.code}`} className="p-1 rounded-md text-[#667085] hover:bg-[#F2F4F7] outline-none focus-visible:ring-4 focus-visible:ring-brand-100">
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx={12} cy={5} r={1.5} fill="currentColor" /><circle cx={12} cy={12} r={1.5} fill="currentColor" /><circle cx={12} cy={19} r={1.5} fill="currentColor" />
            </svg>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={4} className="z-50 w-48 p-1.5 rounded-xl bg-white border border-[#f2f4f7]" style={{ boxShadow: '0px 24px 48px -12px rgba(16,24,40,0.18)' }}>
              <DropdownMenu.Item className={item} onSelect={async () => toast((await copy(v.code)) ? `${v.code} copied` : 'Couldn’t copy the code')}>Copy code</DropdownMenu.Item>
              {usable && <DropdownMenu.Item className={item} onSelect={() => onUse(v)}>Use in cart</DropdownMenu.Item>}
              <DropdownMenu.Item className={item} onSelect={share}>Share</DropdownMenu.Item>
              {v.removable && (
                <>
                  <DropdownMenu.Separator className="my-1 h-px bg-[#F2F4F7]" />
                  <DropdownMenu.Item className={`${item} text-[#D92D20] data-[highlighted]:bg-[#FEF3F2] data-[highlighted]:text-[#B42318]`} onSelect={() => onRemove(v)}>Remove</DropdownMenu.Item>
                </>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </div>
  );
}

/** /account/voucher — the shopper's vouchers: codes the store sent them plus codes they added. */
export default function Voucher() {
  const navigate = useNavigate();
  const cart = useSelector(selectCart);
  const [list, setList] = useState<MyVoucher[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<MyVoucher | null>(null);
  const [busyRemove, setBusyRemove] = useState(false);

  const load = useCallback(() => {
    setLoadError(null);
    getRequest('vouchers/mine')
      .then((r: MyVoucher[]) => setList(r))
      .catch((e) => setLoadError(apiErrorMessage(e, 'Couldn’t load your vouchers.')));
  }, []);
  useEffect(() => { document.title = pageTitle('Vouchers'); load(); }, [load]);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!c) return setAddError('Enter a voucher code.');
    setAdding(true);
    setAddError(null);
    try {
      const v: MyVoucher = await postRequest('vouchers/mine', { code: c });
      setCode('');
      toast(`${v.code} added to your vouchers`);
      load();
    } catch (err) {
      setAddError(apiErrorMessage(err, 'Couldn’t add this code.'));
    } finally {
      setAdding(false);
    }
  };

  const use = async (v: MyVoucher) => {
    if (!cart.length) {
      const copied = await copy(v.code);
      toast({ message: `Your cart is empty. ${copied ? `${v.code} is copied, a` : 'A'}dd items and apply it at checkout.`, actionLabel: 'Shop now', actionTo: '/categories' });
      return;
    }
    navigate(`/shopping?voucher=${encodeURIComponent(v.code)}`);
  };

  const confirmRemove = async () => {
    if (!removing) return;
    setBusyRemove(true);
    try {
      await deleteRequest(`vouchers/mine/${removing.id}`);
      setList((l) => l?.filter((x) => x.id !== removing.id) ?? l);
      toast(`${removing.code} removed`);
      setRemoving(null);
    } catch (err) {
      toast(apiErrorMessage(err, 'Couldn’t remove this voucher.'));
    } finally {
      setBusyRemove(false);
    }
  };

  const available = list?.filter((v) => v.status === 'available' || v.status === 'scheduled') ?? [];
  const past = list?.filter((v) => v.status !== 'available' && v.status !== 'scheduled') ?? [];
  const grid = 'grid gap-3 grid-cols-[repeat(auto-fill,minmax(320px,1fr))]';

  return (
    <AccountShell page="Vouchers" title="Vouchers">
      <form onSubmit={add} className="flex flex-col gap-1.5 mb-8" noValidate>
        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => { setCode(e.target.value.toUpperCase()); setAddError(null); }}
            placeholder="Enter a voucher code"
            aria-label="Voucher code"
            aria-invalid={!!addError}
            maxLength={40}
            autoComplete="off"
            className={`flex-1 min-w-0 rounded-lg border bg-white px-3 py-2.5 font-mono text-sm uppercase text-[#101828] placeholder:font-sans placeholder:normal-case placeholder:text-[#667085] focus:outline-none focus:ring-4 focus:ring-brand-100 ${addError ? 'border-[#FDA29B]' : 'border-[#d0d5dd]'}`}
          />
          <button type="submit" disabled={adding} className={`${btnPrimary} shrink-0 disabled:opacity-60`}>{adding ? 'Adding…' : 'Add'}</button>
        </div>
        {addError
          ? <p role="alert" className="text-xs text-[#D92D20]">{addError}</p>
          : <p className="text-xs text-[#667085]">Save a code here to keep it handy. You can also enter codes directly in your cart.</p>}
      </form>

      {loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : list === null ? (
        <div className={grid} aria-busy="true">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      ) : list.length === 0 ? (
        <EmptyState title="No vouchers yet" message="Codes we send you, and codes you add above, will appear here." actionLabel="Start shopping" actionTo="/categories" />
      ) : (
        <div className="flex flex-col gap-8">
          {available.length > 0 && (
            <section aria-label="Available vouchers">
              <h2 className="mb-3 text-sm font-semibold text-[#344054]">Available ({available.length})</h2>
              <div className={grid}>{available.map((v) => <VoucherCard key={v.id} v={v} onUse={use} onRemove={setRemoving} />)}</div>
            </section>
          )}
          {past.length > 0 && (
            <section aria-label="Used and expired vouchers">
              <h2 className="mb-3 text-sm font-semibold text-[#344054]">Used & expired ({past.length})</h2>
              <div className={grid}>{past.map((v) => <VoucherCard key={v.id} v={v} onUse={use} onRemove={setRemoving} />)}</div>
            </section>
          )}
        </div>
      )}

      <Dialog.Root open={!!removing} onOpenChange={(o) => !o && !busyRemove && setRemoving(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0c111d]/40" />
          <Dialog.Content className={`${cardCls} fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90vw] max-w-[400px] p-6 flex flex-col gap-4 shadow-xl`}>
            <Dialog.Title className="text-lg font-semibold text-[#101828]">Remove {removing?.code}?</Dialog.Title>
            <Dialog.Description className="text-sm text-[#475467]">
              It will be removed from your vouchers. You can add it again later if it’s still valid.
            </Dialog.Description>
            <div className="flex justify-end gap-2">
              <Dialog.Close className={btnSecondary} disabled={busyRemove}>Cancel</Dialog.Close>
              <button type="button" onClick={confirmRemove} disabled={busyRemove} className="px-4 py-2.5 rounded-lg bg-[#D92D20] hover:bg-[#B42318] text-white text-sm font-semibold disabled:opacity-60">
                {busyRemove ? 'Removing…' : 'Remove'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AccountShell>
  );
}
