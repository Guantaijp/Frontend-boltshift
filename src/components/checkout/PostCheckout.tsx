import { Link, useSearchParams } from 'react-router-dom';
import { PageShell } from '../common/Shells';
import { btnPrimary, btnSecondary, cardCls } from '../common/ui';
import { formatMoney } from '../../config/store';
import { paymentLabel, useOrderFromUrl, type PlacedOrder } from './orderApi';
import MpesaPay from './MpesaPay';
import { cancellationText, dateText, locationLabel, nightsText, stayCancellationText, timeRange, whenText } from '../booking/bookingApi';

const crumbs = [{ label: 'Shopping Cart', to: '/shopping' }, { label: 'Checkout', to: '/checkout' }];

function OrderSummaryCard({ o }: { o: PlacedOrder }) {
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-3 ${strong ? 'text-base font-bold text-[#0c111d]' : 'text-sm text-[#475467]'}`}>
      <span>{label}</span><span className="text-right">{value}</span>
    </div>
  );
  return (
    <div className={`${cardCls} p-5 flex flex-col gap-4 w-full`}>
      <p className="text-lg font-semibold text-[#101828]">Order summary</p>
      <ul className="flex flex-col gap-3">
        {o.lines.map((l, i) => (
          <li key={`${l.productId}-${l.variant}-${i}`} className="flex items-center gap-3">
            {l.image
              ? <img src={l.image} alt="" className="w-14 h-14 rounded-lg border border-[#eaecf0] object-contain bg-[#F9FAFB]" />
              : <span className="w-14 h-14 rounded-lg border border-[#eaecf0] bg-[#F9FAFB]" />}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#101828] truncate">{l.name}</p>
              <p className="text-xs text-[#475467]">Qty {l.quantity} × {formatMoney(l.unitPrice, 2)}</p>
            </div>
            <p className="text-sm font-semibold text-[#101828] whitespace-nowrap">{formatMoney(l.lineTotal, 2)}</p>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2 border-t border-[#eaecf0] pt-4">
        {row('Subtotal', formatMoney(o.subtotal, 2))}
        {!o.appointment && row(`Shipping (${o.shipping.name})`, o.shipping.fee ? formatMoney(o.shipping.fee, 2) : 'Free')}
        {o.vatAdded > 0
          ? row(`VAT (${o.vatRate}%)`, formatMoney(o.vatAdded, 2))
          : row(`VAT (${o.vatRate}%, included)`, formatMoney(o.vatIncluded, 2))}
        {o.discount > 0 && row(`Discount${o.voucherCode ? ` (${o.voucherCode})` : ''}`, '− ' + formatMoney(o.discount, 2))}
        {row(o.appointment?.deposit ? 'Deposit' : 'Total', formatMoney(o.total, 2), true)}
        {o.appointment && o.appointment.balanceDue > 0 && row(o.appointment.kind === 'stay' ? 'Due at check-in' : 'Due at the appointment', formatMoney(o.appointment.balanceDue, 2))}
      </div>
    </div>
  );
}

function Loading({ error, label }: { error: string; label: string }) {
  return (
    <PageShell crumbs={[...crumbs, { label }]}>
      <div className="flex flex-col items-center text-center gap-4 px-4 py-16 max-w-lg mx-auto">
        {error ? (
          <>
            <h1 className="text-2xl font-semibold text-[#101828]">We couldn’t open this order</h1>
            <p className="text-base text-[#475467]">{error} If you placed an order, the confirmation email has its number — or contact support.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/account/orders" className={btnPrimary}>My orders</Link>
              <Link to="/help" className={btnSecondary}>Contact support</Link>
            </div>
          </>
        ) : (
          <p className="text-base text-[#475467]" aria-live="polite">Loading your order…</p>
        )}
      </div>
    </PageShell>
  );
}

/** /checkout/payment?order=&key= — the order is placed and reserved; pay with M-Pesa. */
export function PaymentPending() {
  const { order: o, error, key } = useOrderFromUrl();
  if (!o) return <Loading error={error} label="Payment" />;
  const done = o.paymentStatus === 'paid';
  const q = `order=${encodeURIComponent(o.orderNo)}${key ? `&key=${key}` : ''}`;

  return (
    <PageShell crumbs={[...crumbs, { label: 'Payment' }]}>
      <div className="flex flex-wrap gap-8 px-4 py-6 items-start">
        <div className="flex-[1_1_420px]">
          {done || o.status === 'cancelled' ? (
            <div className={`${cardCls} p-8 flex flex-col items-center text-center gap-4`}>
              <h1 className="text-2xl font-semibold text-[#101828]">{done ? `Order ${o.orderNo} is paid` : `Order ${o.orderNo} was cancelled`}</h1>
              <Link to={`/order/success?${q}`} className={btnPrimary}>View order</Link>
            </div>
          ) : (
            <MpesaPay order={o} accessKey={key} />
          )}
        </div>
        <div className="flex-[1_1_320px] max-w-[440px]"><OrderSummaryCard o={o} /></div>
      </div>
    </PageShell>
  );
}

const failureReasons: Record<string, string> = {
  timeout: 'We didn’t receive a confirmation in time.',
  cancelled: 'The payment was cancelled.',
  insufficient: 'Your M-Pesa balance was not enough to complete this payment.',
};

/** /checkout/failed?reason=&order=&key= — payment failed; the order is kept. */
export function PaymentFailed() {
  const [params] = useSearchParams();
  const reason = params.get('reason') || 'timeout';
  const order = params.get('order');
  const key = params.get('key');
  const q = order ? `?order=${encodeURIComponent(order)}${key ? `&key=${key}` : ''}` : '';
  return (
    <PageShell crumbs={[...crumbs, { label: 'Payment failed' }]}>
      <div className="flex flex-col items-center text-center gap-6 px-4 py-16 max-w-lg mx-auto">
        <div className="flex items-center justify-center w-16 h-16 rounded-full bg-[#FEE4E2] border-8 border-[#FEF3F2]">
          <svg width={28} height={28} viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M12 8v4m0 4h.01M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10Z" stroke="#D92D20" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold text-[#101828]">Payment unsuccessful</h1>
          <p className="text-base text-[#475467]">{failureReasons[reason] ?? failureReasons.timeout} Don’t worry — you have not been charged{order ? ` and order ${order} is still reserved` : ''}.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {order && <Link to={`/checkout/payment${q}`} className={btnPrimary}>Try again</Link>}
          <Link to="/help" className={btnSecondary}>Contact support</Link>
        </div>
      </div>
    </PageShell>
  );
}

/** /order/success?order=&key= — order confirmation. */
export function OrderSuccess() {
  const { order: o, error, key } = useOrderFromUrl();
  if (!o) return <Loading error={error} label="Order confirmed" />;
  if (o.appointment) return <BookingConfirmed o={o} accessKey={key} />;
  const paid = o.paymentStatus === 'paid';
  const cod = o.paymentMethod === 'cod';
  const address = [o.address.apartment, o.address.street, o.address.city, o.address.county].filter(Boolean).join(', ');

  return (
    <PageShell crumbs={[...crumbs, { label: 'Order confirmed' }]}>
      <div className="flex flex-wrap gap-8 px-4 py-6 items-start">
        <div className="flex-[1_1_420px] flex flex-col gap-6">
          <div className="flex flex-col items-start gap-4 rounded-xl bg-gradient-to-br from-brand-700 to-brand-900 p-8 text-white">
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-white/15">
              <svg width={28} height={28} viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M7.5 12l3 3 6-6m5.5 3c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10Z" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="text-3xl font-semibold">Thank you for your order, {o.contact.firstName}!</h1>
              <p className="text-brand-100">
                Order <span className="font-semibold text-white">{o.orderNo}</span> has been placed
                {paid ? ' and paid' : cod ? `. Pay ${formatMoney(o.total, 2)} when it arrives` : ' and is waiting for payment'}.
                We’ll keep you updated at {o.contact.email}.
              </p>
            </div>
          </div>

          <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
            {[
              ['Delivery', `${o.shipping.name}${o.shipping.time ? ` · ${o.shipping.time}` : ''}`],
              ['Shipping to', address],
              ['Payment', `${paymentLabel[o.paymentMethod]} · ${paid ? 'Paid' : cod ? 'Pay on delivery' : 'Awaiting payment'}`],
            ].map(([k, v]) => (
              <div key={k} className={`${cardCls} p-4`}>
                <p className="text-xs font-medium uppercase tracking-wide text-[#667085]">{k}</p>
                <p className="mt-1 text-sm font-semibold text-[#101828]">{v}</p>
              </div>
            ))}
          </div>

          <div className={`${cardCls} p-5 flex flex-col gap-3`}>
            <p className="text-base font-semibold text-[#101828]">What happens next?</p>
            {[
              ['📦', 'We’re preparing your order', 'You’ll get a notification when it ships.'],
              ['🚚', 'Track your delivery', 'Follow every step from your Orders page.'],
              ['↩️', 'Easy returns', 'Not right? Request a return within 7 days of delivery.'],
            ].map(([icon, t, d]) => (
              <div key={t} className="flex gap-3">
                <span className="text-xl" aria-hidden>{icon}</span>
                <div><p className="text-sm font-semibold text-[#101828]">{t}</p><p className="text-sm text-[#475467]">{d}</p></div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            {!paid && !cod && o.status !== 'cancelled' && (
              <Link to={`/checkout/payment?order=${encodeURIComponent(o.orderNo)}${key ? `&key=${key}` : ''}`} className={btnPrimary}>Pay now</Link>
            )}
            <Link to="/account/orders" className={!paid && !cod ? btnSecondary : btnPrimary}>My orders</Link>
            <Link to="/" className={btnSecondary}>Continue shopping</Link>
          </div>
        </div>
        <div className="flex-[1_1_320px] max-w-[440px]"><OrderSummaryCard o={o} /></div>
      </div>
    </PageShell>
  );
}

/** Confirmation for a service booking: when, where, with whom, and what's left to pay. */
function BookingConfirmed({ o, accessKey }: { o: PlacedOrder; accessKey: string | null }) {
  const a = o.appointment!;
  const stay = a.kind === 'stay' && !!a.checkIn && !!a.checkOut;
  const at = stay ? 'at check-in' : 'at the appointment';
  const tf = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: a.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  const whenShort = stay ? `${dateText(a.checkIn!, { day: 'numeric', month: 'short' })} – ${dateText(a.checkOut!, { day: 'numeric', month: 'short', year: 'numeric' })} (${nightsText(a.nights ?? 0)})` : whenText(a.startsAt, a.timeZone);
  const paid = o.paymentStatus === 'paid';
  const cod = o.paymentMethod === 'cod';
  const cancelled = a.status === 'cancelled';
  const q = `order=${encodeURIComponent(o.orderNo)}${accessKey ? `&key=${accessKey}` : ''}`;
  const payText = cod
    ? `Pay ${formatMoney(o.total, 2)} ${at}`
    : paid
      ? a.balanceDue > 0 ? `Deposit paid · ${formatMoney(a.balanceDue, 2)} due ${at}` : 'Paid in full'
      : `${a.deposit ? 'Deposit' : 'Payment'} of ${formatMoney(o.total, 2)} not received yet`;
  const heading = cancelled
    ? `Booking ${o.orderNo} was cancelled`
    : !paid && !cod
      ? 'Almost done — complete your payment'
      : a.status === 'requested' ? `Booking requested, ${o.contact.firstName}!` : `You’re booked, ${o.contact.firstName}!`;

  return (
    <PageShell crumbs={[{ label: a.serviceName }, { label: 'Booking' }]}>
      <div className="flex flex-wrap gap-8 px-4 py-6 items-start">
        <div className="flex-[1_1_420px] flex flex-col gap-6">
          <div className={`flex flex-col gap-2 rounded-xl p-8 text-white ${cancelled ? 'bg-[#475467]' : 'bg-gradient-to-br from-brand-700 to-brand-900'}`}>
            <h1 className="text-3xl font-semibold">{heading}</h1>
            <p className="text-brand-100">
              <span className="font-semibold text-white">{a.serviceName}{a.variant ? ` (${a.variant})` : ''}</span>{stay ? ', ' : ' on '}<span className="font-semibold text-white">{whenShort}</span>.
              {' '}{a.status === 'requested' && !cancelled ? `We’ll confirm ${stay ? 'your dates' : 'the time'} by email shortly. ` : ''}Booking {o.orderNo} · details sent to {o.contact.email}.
            </p>
          </div>

          <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
            {[
              ...(stay
                ? [
                    ['Check-in', `${dateText(a.checkIn!)}, from ${tf(a.startsAt)}`],
                    ['Check-out', `${dateText(a.checkOut!)}, by ${tf(a.endsAt)}`],
                    ['Guests', `${a.guests ?? 1} · ${nightsText(a.nights ?? 0)}`],
                  ]
                : [['When', `${whenText(a.startsAt, a.timeZone).replace(/, \d{2}:\d{2}$/, '')} · ${timeRange(a.startsAt, a.endsAt, a.timeZone)}`]]),
              ['Where', stay ? a.locationDetails || locationLabel.property : `${locationLabel[a.location]}${a.locationDetails ? ` — ${a.locationDetails}` : ''}`],
              ...(a.provider ? [['With', a.provider]] : []),
              ['Payment', cod ? payText : `${paymentLabel[o.paymentMethod]} · ${payText}`],
            ].map(([k, v]) => (
              <div key={k} className={`${cardCls} p-4`}>
                <p className="text-xs font-medium uppercase tracking-wide text-[#667085]">{k}</p>
                <p className="mt-1 text-sm font-semibold text-[#101828]">{v}</p>
              </div>
            ))}
          </div>

          {(a.instructions || !cancelled) && (
            <div className={`${cardCls} p-5 flex flex-col gap-2`}>
              <p className="text-base font-semibold text-[#101828]">{stay ? 'Before you arrive' : 'Before your appointment'}</p>
              {a.instructions && <p className="text-sm text-[#475467] whitespace-pre-line">{a.instructions}</p>}
              <p className="text-sm text-[#475467]">{stay ? stayCancellationText(Math.round(a.cancellationHours / 24)) : cancellationText(a.cancellationHours)} To change or cancel, contact us with your booking number {o.orderNo}.</p>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {!paid && !cod && !cancelled && <Link to={`/checkout/payment?${q}`} className={btnPrimary}>Pay now</Link>}
            <Link to="/account/orders" className={!paid && !cod && !cancelled ? btnSecondary : btnPrimary}>My bookings & orders</Link>
            <Link to="/" className={btnSecondary}>Continue shopping</Link>
          </div>
        </div>
        <div className="flex-[1_1_320px] max-w-[440px]"><OrderSummaryCard o={o} /></div>
      </div>
    </PageShell>
  );
}
