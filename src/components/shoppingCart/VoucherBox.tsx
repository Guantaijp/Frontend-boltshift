import { FormEvent, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { apiErrorMessage } from '../../config/apiClient';
import { postRequest } from '../../config/axiosConfig';
import type { RootState } from '../../store';
import { AppliedVoucher, CartLine, selectCart, selectVoucher, setVoucher } from '../../store/slices/shop.slice';
import { toast } from '../common/toast';
import { formatMoney } from '../../config/store';

type CheckResult =
  | ({ valid: true } & AppliedVoucher)
  | { valid: false; code: string; reason?: string; message: string };

const checkCode = (code: string, cart: CartLine[]) =>
  postRequest('vouchers/check', {
    code,
    subtotal: cart.reduce((s, l) => s + l.price * l.quantity, 0),
    lines: cart.map((l) => ({ productId: l.id, quantity: l.quantity, price: l.price })),
  }) as Promise<CheckResult>;

/**
 * Voucher code entry for the cart and checkout summaries. The server checks every
 * rule (dates, minimum spend, limits, who it's for); the code is re-checked whenever
 * the cart or the signed-in shopper changes.
 */
export default function VoucherBox() {
  const dispatch = useDispatch();
  const location = useLocation();
  const cart = useSelector(selectCart);
  const applied = useSelector(selectVoucher);
  const signedIn = useSelector((s: RootState) => !!s.auth.jwt);
  const authReady = useSelector((s: RootState) => s.auth.initialized);
  const [code, setCode] = useState('');
  const [error, setError] = useState<{ message: string; signIn: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  // Re-check the applied code on load and whenever the cart or the shopper changes
  // (a saved code may have expired, or the cart may have dropped below the minimum).
  // Waits for the session check so customer-only codes aren't dropped as "sign in".
  const cartKey = cart.map((l) => `${l.key}:${l.quantity}:${l.price}`).join('|');
  const lastChecked = useRef<string | null>(null);
  useEffect(() => {
    if (!applied || !authReady) return;
    const key = `${applied.code}#${cartKey}#${signedIn}`;
    if (lastChecked.current === key) return; // just applied with this exact cart
    lastChecked.current = key;
    let live = true;
    checkCode(applied.code, cart)
      .then((r) => {
        if (!live) return;
        if (r.valid) {
          const { valid: _valid, ...v } = r;
          dispatch(setVoucher(v));
        } else {
          dispatch(setVoucher(null));
          setError({ message: `${applied.code} was removed: ${r.message}`, signIn: r.reason === 'sign_in' });
        }
      })
      .catch(() => { /* keep the code; it's checked again when the order is placed */ });
    return () => { live = false; };
  }, [cartKey, signedIn, authReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = (e: FormEvent) => {
    e.preventDefault();
    void applyCode(code);
  };

  const applyCode = async (raw: string) => {
    const c = raw.trim().toUpperCase();
    if (!c) return setError({ message: 'Enter a voucher code.', signIn: false });
    if (!cart.length) return setError({ message: 'Add something to your cart first.', signIn: false });
    setBusy(true);
    setError(null);
    try {
      const r = await checkCode(c, cart);
      if (r.valid) {
        const { valid: _valid, ...v } = r;
        lastChecked.current = `${v.code}#${cartKey}#${signedIn}`;
        dispatch(setVoucher(v));
        setCode('');
        toast(`${v.code} applied — ${v.message}`);
      } else {
        setError({ message: r.message, signIn: r.reason === 'sign_in' });
      }
    } catch (err) {
      setError({ message: apiErrorMessage(err), signIn: false });
    } finally {
      setBusy(false);
    }
  };

  // "Use now" from Account → Vouchers links here with ?voucher=CODE.
  const [params, setParams] = useSearchParams();
  const fromLink = params.get('voucher');
  useEffect(() => {
    if (!fromLink || !authReady) return;
    const next = new URLSearchParams(params);
    next.delete('voucher');
    setParams(next, { replace: true });
    if (applied?.code === fromLink.toUpperCase()) return;
    setCode(fromLink.toUpperCase());
    void applyCode(fromLink);
  }, [fromLink, authReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = () => {
    dispatch(setVoucher(null));
    setError(null);
    toast('Voucher removed');
  };

  if (applied) {
    return (
      <div className="w-full flex items-center justify-between gap-3 rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-2">
        <div className="min-w-0 text-left">
          <p className="font-mono text-sm font-semibold text-[#067647]">{applied.code}</p>
          <p className="text-xs text-[#067647]">{applied.description}{applied.freeShipping ? '' : ` · −${formatMoney(applied.discount, 2)}`}</p>
        </div>
        <button type="button" onClick={remove} className="shrink-0 text-sm font-semibold text-[#475467] hover:text-[#B42318]">Remove</button>
      </div>
    );
  }

  return (
    <form onSubmit={apply} className="w-full flex flex-col gap-1.5" noValidate>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(null); }}
          placeholder="Enter voucher code"
          aria-label="Voucher code"
          aria-invalid={!!error}
          maxLength={40}
          autoComplete="off"
          className={`flex-1 min-w-0 rounded-lg border bg-white px-3 py-2 font-mono text-sm uppercase text-[#101828] placeholder:font-sans placeholder:normal-case placeholder:text-[#667085] focus:outline-none focus:ring-4 focus:ring-brand-100 ${error ? 'border-[#FDA29B]' : 'border-[#d0d5dd]'}`}
        />
        <button type="submit" disabled={busy} className="shrink-0 rounded-lg border border-brand-800 px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-50 disabled:opacity-60">
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-left text-xs text-[#D92D20]">
          {error.message}
          {error.signIn && !signedIn && (
            <> <Link to="/login" state={{ from: location.pathname }} className="font-semibold underline">Sign in</Link></>
          )}
        </p>
      )}
    </form>
  );
}
