import { useEffect } from 'react';
import { formatMoney, useStore } from '../../config/store';

export type PaymentMethod = 'mpesa' | 'card' | 'cod';

/** Checkout step 4: the payment methods switched on in Admin → Settings → Payments. */
export default function PaymentMethods({ value, onChange, total }: { value: PaymentMethod | null; onChange: (m: PaymentMethod | null) => void; total: number }) {
  const { payments } = useStore();
  const codMax = payments.cod?.maxOrder ?? null;
  const codTooBig = codMax !== null && total > codMax;

  const options: { id: PaymentMethod; title: string; detail: string; disabled?: boolean }[] = [];
  if (payments.mpesa) options.push({ id: 'mpesa', title: 'M-Pesa', detail: 'Get a prompt on your phone and enter your M-Pesa PIN' });
  if (payments.card) options.push({ id: 'card', title: 'Debit / credit card', detail: `Visa or Mastercard, secured by ${payments.card.name}` });
  if (payments.cod) options.push({
    id: 'cod',
    title: 'Cash on delivery',
    detail: codTooBig ? `Only for orders up to ${formatMoney(codMax!)}` : 'Pay the rider when your order arrives',
    disabled: codTooBig,
  });

  // Pick the first available method; drop a choice that's no longer allowed.
  useEffect(() => {
    const ok = options.filter((o) => !o.disabled).map((o) => o.id);
    if (!value || !ok.includes(value)) onChange(ok[0] ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payments.mpesa, payments.card, payments.cod, codTooBig]);

  if (!options.length) {
    return <p className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">Online payment isn’t available right now. Please contact us to place your order.</p>;
  }

  return (
    <div className="flex flex-col gap-3 max-w-xl" role="radiogroup" aria-label="Payment method">
      {options.map((o) => (
        <label key={o.id} className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${o.disabled ? 'opacity-60 cursor-not-allowed border-[#EAECF0]' : 'cursor-pointer hover:border-brand-700'} ${value === o.id ? 'border-brand-700 bg-brand-50' : 'border-[#D0D5DD]'}`}>
          <input type="radio" name="paymentMethod" className="mt-1" value={o.id} checked={value === o.id} disabled={o.disabled} onChange={() => onChange(o.id)} />
          <span className="flex flex-col">
            <span className="text-base font-semibold text-[#101828]">{o.title}</span>
            <span className="text-sm text-[#475467]">{o.detail}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
