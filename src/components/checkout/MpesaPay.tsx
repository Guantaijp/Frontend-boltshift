import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getRequest, postRequest } from '../../config/axiosConfig';
import { apiErrorMessage } from '../../config/apiClient';
import { formatMoney, useStore } from '../../config/store';
import { btnPrimary, btnSecondary, cardCls } from '../common/ui';
import type { PlacedOrder } from './orderApi';

/** GET /orders/:orderNo/payment */
export interface PaymentStatus {
  orderStatus: PlacedOrder['status'];
  paymentStatus: PlacedOrder['paymentStatus'];
  payment: {
    id: number; status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
    amount: number; phone: string; reference: string; message: string; createdAt: string; paidAt: string | null;
  } | null;
}

const POLL_MS = 4000;
const WAIT_S = 90;

/**
 * M-Pesa step for an order: send the prompt to a phone, then check every few seconds
 * until M-Pesa says it's paid, cancelled or failed.
 */
export default function MpesaPay({ order, accessKey }: { order: PlacedOrder; accessKey: string | null }) {
  const navigate = useNavigate();
  const store = useStore();
  const [phone, setPhone] = useState(order.contact.phone.replace(/^254/, '0'));
  const [sending, setSending] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [seconds, setSeconds] = useState(WAIT_S);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const q = accessKey ? `?key=${encodeURIComponent(accessKey)}` : '';
  const successUrl = `/order/success?order=${encodeURIComponent(order.orderNo)}${accessKey ? `&key=${accessKey}` : ''}`;
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const check = useCallback(async () => {
    try {
      const s: PaymentStatus = await getRequest(`orders/${encodeURIComponent(order.orderNo)}/payment${q}`);
      if (s.paymentStatus === 'paid') {
        setWaiting(false);
        navigate(successUrl, { replace: true });
        return 'done';
      }
      if (s.payment?.status === 'pending') return 'pending';
      if (s.payment && (s.payment.status === 'failed' || s.payment.status === 'cancelled')) {
        setWaiting(false);
        setNotice('');
        setError(s.payment.message || 'The payment didn’t go through. Try again.');
        return 'done';
      }
      return 'idle';
    } catch {
      return 'pending'; // network blip: keep checking
    }
  }, [order.orderNo, q, navigate, successUrl]);

  // Poll while a prompt is open.
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    const tick = async () => {
      const r = await check();
      if (live && r === 'pending') timer.current = setTimeout(tick, POLL_MS);
    };
    timer.current = setTimeout(tick, POLL_MS);
    return () => { live = false; clearTimeout(timer.current); };
  }, [waiting, check]);

  // Countdown shown to the shopper.
  useEffect(() => {
    if (!waiting) return;
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [waiting, seconds]);

  // Coming back to this page with a prompt still open: pick it up.
  useEffect(() => {
    check().then((r) => { if (r === 'pending') { setWaiting(true); setNotice('Waiting for your M-Pesa PIN…'); } });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\+?[0-9 ]{9,15}$/.test(phone.trim())) { setError('Enter your M-Pesa number, e.g. 0712 345 678.'); return; }
    setSending(true);
    try {
      const r: { message: string } = await postRequest(`orders/${encodeURIComponent(order.orderNo)}/pay/mpesa${q}`, { phone: phone.trim() });
      setNotice(r.message);
      setSeconds(WAIT_S);
      setWaiting(true);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (!store.payments.mpesa) {
    return (
      <div className={`${cardCls} p-8 flex flex-col items-center text-center gap-4`}>
        <h1 className="text-2xl font-semibold text-[#101828]">Online payment isn’t available right now</h1>
        <p className="text-[#475467]">Order {order.orderNo} is reserved. Contact us to pay {formatMoney(order.total, 2)}.</p>
        <Link to="/help" className={btnPrimary}>Contact support</Link>
      </div>
    );
  }

  return (
    <div className={`${cardCls} p-8 flex flex-col items-center text-center gap-6`}>
      <div className="relative w-20 h-20">
        {waiting && <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-brand-700 animate-spin" />}
        <div className="absolute inset-1 flex items-center justify-center rounded-full bg-brand-50 text-3xl" aria-hidden>📱</div>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-[#101828]">{waiting ? 'Check your phone' : `Pay for order ${order.orderNo}`}</h1>
        <p className="text-base text-[#475467] max-w-md">
          {waiting
            ? <>Enter your M-Pesa PIN on your phone to pay <span className="font-semibold text-[#101828]">{formatMoney(Math.ceil(order.total), 0)}</span> to {store.storeName}.</>
            : <>Pay <span className="font-semibold text-[#101828]">{formatMoney(Math.ceil(order.total), 0)}</span> with M-Pesa. We’ll send a prompt to your phone — just enter your PIN.</>}
        </p>
      </div>

      {waiting ? (
        <div className="w-full max-w-sm flex flex-col gap-3" aria-live="polite">
          <div className="h-2 rounded-full bg-[#EAECF0] overflow-hidden">
            <div className="h-full bg-brand-700 transition-all duration-1000" style={{ width: `${((WAIT_S - seconds) / WAIT_S) * 100}%` }} />
          </div>
          <p className="text-sm text-[#475467]">{notice || 'Waiting for confirmation…'} {seconds > 0 && `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</p>
          {seconds <= 0 && <p className="text-sm text-[#475467]">Still waiting for M-Pesa’s confirmation. This page updates by itself once it arrives.</p>}
          <button type="button" className={btnSecondary} onClick={() => { setWaiting(false); setNotice(''); }}>
            Didn’t get the prompt? Send again
          </button>
        </div>
      ) : (
        <form onSubmit={send} className="w-full max-w-sm flex flex-col gap-3 text-left" noValidate>
          <label htmlFor="mpesa-phone" className="text-sm font-medium text-[#344054]">M-Pesa phone number</label>
          <input
            id="mpesa-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone}
            onChange={(e) => { setPhone(e.target.value); setError(''); }}
            aria-invalid={!!error}
            className={`w-full rounded-lg border px-3 py-2.5 text-base focus:outline-none focus:ring-4 focus:ring-brand-100 ${error ? 'border-[#FDA29B]' : 'border-[#D0D5DD]'}`}
            placeholder="0712 345 678"
          />
          {error && <p role="alert" className="text-sm text-[#B42318]">{error}</p>}
          <button type="submit" disabled={sending} className={`${btnPrimary} justify-center`}>
            {sending ? 'Sending prompt…' : `Pay ${formatMoney(Math.ceil(order.total), 0)} with M-Pesa`}
          </button>
        </form>
      )}

      <ol className="w-full max-w-sm text-left flex flex-col gap-2 rounded-lg bg-[#F9FAFB] p-4 text-sm text-[#344054]">
        {['Unlock your phone and look for the M-Pesa prompt', `Check the amount and the name “${store.storeName}”`, 'Enter your M-Pesa PIN and press OK'].map((s, i) => (
          <li key={s} className="flex gap-3">
            <span className="flex items-center justify-center shrink-0 w-6 h-6 rounded-full bg-brand-100 text-brand-800 text-xs font-semibold">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <p className="text-sm text-[#475467]">
        Your items are reserved. Payment problems? <Link to="/help" className="font-semibold text-brand-700">Contact support</Link> and quote {order.orderNo}.
      </p>
    </div>
  );
}
