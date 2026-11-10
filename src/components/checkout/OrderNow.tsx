import deletebutton from '../../assets/DeleteButton.svg'
import click from '../../assets/Clipboard.svg'
import plus from "../../assets/plus.svg"
import minus from "../../assets/minus.svg"
import { Link, useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import VoucherBox from '../shoppingCart/VoucherBox.tsx'
import { removeFromCart, selectCart, selectVoucher, setCartQuantity } from '../../store/slices/shop.slice'
import { currencySymbol, currencyLocale } from '../../config/store';
import { quoteLineFor, type useCartQuote } from '../shoppingCart/useCartQuote'

const money = (n: number) => n.toLocaleString(currencyLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Row({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
    return (
        <div className="flex justify-between items-center self-stretch py-1 gap-2">
            <p className={strong ? 'text-lg font-bold text-[#0c111d]' : 'text-sm font-medium text-[#475467]'}>{label}</p>
            <div className="flex justify-end items-center gap-1 text-right">
                <p className={strong ? 'text-lg font-bold text-[#0c111d]' : 'text-sm font-medium text-[#475467]'}>{currencySymbol()}</p>
                <p className={strong ? 'text-lg font-bold text-[#0c111d]' : 'text-sm font-semibold text-black'}>{value}</p>
                {note && <p className="text-xs font-medium text-[#475467]">{note}</p>}
            </div>
        </div>
    );
}

/** Checkout summary: the cart as the server priced it, the voucher, totals and "Order Now". */
const OrderNow: React.FC<{
    quote: ReturnType<typeof useCartQuote>;
    shippingChosen: boolean;
    busy: boolean;
    error: { message: string; signIn?: boolean } | null;
    onPlaceOrder: () => void;
}> = ({ quote: cq, shippingChosen, busy, error, onPlaceOrder }) => {
    const dispatch = useDispatch();
    const location = useLocation();
    const cart = useSelector(selectCart);
    const voucher = useSelector(selectVoucher);
    const t = cq.quote?.totals;

    const shippingText = !shippingChosen || !t || t.shipping === null
        ? '—'
        : t.shipping === 0 ? (voucher?.freeShipping ? 'Free (voucher)' : 'Free') : money(t.shipping);

    return (
        <div className="flex flex-col justify-start items-center shrink-0 min-w-[320px] max-w-[336px] gap-8 px-5 py-6">
            <div className="w-full flex flex-col gap-4 rounded-xl border border-[#d0d5dd] px-5 py-6 sticky top-4">
                <div className="flex justify-start items-start py-2">
                    <img src={click} alt="" />
                    <p className="text-2xl font-semibold text-black">Order Summary</p>
                </div>

                {!cart.length && <p className="my-4 text-sm text-[#475467]">Your cart is empty. <Link to="/" className="font-semibold text-brand-700">Continue shopping</Link></p>}
                {cq.error && (
                    <p role="alert" className="text-sm text-[#B54708]">
                        {cq.error} <button type="button" onClick={cq.refresh} className="font-semibold underline">Try again</button>
                    </p>
                )}

                {cart.map((item) => {
                    const q = quoteLineFor(cq.quote, item);
                    const max = q?.available ?? null;
                    return (
                        <div key={item.key} className="flex justify-center items-start gap-4 py-1 bg-white">
                            <div className="flex justify-center items-center shrink-0 h-20 w-20 overflow-hidden rounded-xl bg-white border border-[#eaecf0]">
                                {item.image && <img src={item.image} alt="" className="self-stretch flex-grow object-contain" />}
                            </div>
                            <div className="flex flex-col justify-start items-start w-48 gap-2">
                                <p className="line-clamp-3 w-48 text-xs font-medium text-left text-[#475467]">{item.name}</p>
                                {q?.issue && (
                                    <p role="alert" className="text-xs font-medium text-[#B42318]">
                                        {q.issue.message}{' '}
                                        {q.issue.code === 'low_stock'
                                            ? <button type="button" className="underline" onClick={() => dispatch(setCartQuantity({ key: item.key, quantity: (q.issue as { available: number }).available }))}>Change to {q.issue.available}</button>
                                            : <button type="button" className="underline" onClick={() => dispatch(removeFromCart(item.key))}>Remove</button>}
                                    </p>
                                )}
                                <div className="flex justify-end items-center self-stretch gap-6">
                                    <button type="button" onClick={() => dispatch(removeFromCart(item.key))} aria-label={`Remove ${item.name}`} className="p-2.5 rounded-lg hover:bg-[#fef3f2]"><img src={deletebutton} alt="" /></button>
                                    <div className="flex justify-between items-center w-32 px-4 py-2.5 rounded-lg bg-white border border-[#f2f4f7]">
                                        <button type="button" onClick={() => dispatch(setCartQuantity({ key: item.key, quantity: item.quantity - 1 }))} disabled={item.quantity <= 1} aria-label="Decrease quantity" className="disabled:opacity-40"><img src={minus} alt="" /></button>
                                        <p className="text-sm font-semibold text-[#344054]">{item.quantity}</p>
                                        <button type="button" onClick={() => dispatch(setCartQuantity({ key: item.key, quantity: item.quantity + 1 }))} disabled={max !== null && item.quantity >= max} aria-label="Increase quantity" className="disabled:opacity-40"><img src={plus} alt="" /></button>
                                    </div>
                                </div>
                                <p className="self-stretch text-sm font-medium text-right text-black">
                                    <span className="text-[#475467]">{currencySymbol()}</span> {money(item.price * item.quantity)}
                                </p>
                            </div>
                        </div>
                    );
                })}

                <div className="self-stretch border-t border-dashed border-[#D0D5DD]" />
                <div className="flex flex-col self-stretch gap-3" aria-busy={cq.loading}>
                    <Row label="Subtotal" value={t ? money(t.subtotal) : '—'} />
                    <div className="flex justify-between items-center self-stretch py-1">
                        <p className="text-sm font-medium text-[#475467]">Shipping</p>
                        <p className="text-sm font-semibold text-black"><span className="font-medium text-[#475467]">{currencySymbol()}</span> {shippingText}</p>
                    </div>
                    <Row
                        label="Tax"
                        value={t ? money(t.vatAdded > 0 ? t.vatAdded : t.vatIncluded) : '—'}
                        note={t ? (t.vatAdded > 0
                            ? `(${t.vatRate}% VAT added${t.vatIncluded > 0 ? `, ${money(t.vatIncluded)} included` : ''})`
                            : `(${t.vatRate}% VAT, included)`) : undefined}
                    />
                    <div className="flex flex-col items-start self-stretch gap-1.5">
                        <p className="text-xs font-medium text-left text-[#344054]">Voucher Code</p>
                        <VoucherBox />
                    </div>
                    <Row
                        label="Discount"
                        value={t?.discount ? '−' + money(t.discount) : '0.00'}
                        note={t?.discount && t.subtotal ? `(${Math.round((t.discount / t.subtotal) * 100)}%)` : '(0%)'}
                    />
                </div>
                <div className="self-stretch border-t border-dashed border-[#D0D5DD]" />
                <Row label="Total" value={t ? money(t.total) : '—'} strong />
                {t && !shippingChosen && <p className="-mt-3 text-xs text-[#667085]">Delivery is added once you choose your county.</p>}

                {error && (
                    <p className="self-stretch text-sm text-[#B42318]" role="alert">
                        {error.message}
                        {error.signIn && <> <Link to="/login" state={{ from: location.pathname }} className="font-semibold underline">Sign in</Link></>}
                    </p>
                )}
                <button
                    type="button"
                    onClick={onPlaceOrder}
                    disabled={busy || !cart.length}
                    className="hover:bg-brand-900 flex justify-center items-center self-stretch gap-2 px-5 py-3 rounded-lg bg-brand-800 border border-brand-800 disabled:opacity-60 disabled:cursor-not-allowed"
                    style={{ boxShadow: "0px 1px 2px 0 rgba(16,24,40,0.05)" }}
                >
                    <span className="text-base font-semibold text-white">{busy ? 'Placing your order…' : 'Order Now'}</span>
                    <svg width={21} height={20} viewBox="0 0 21 20" fill="none" aria-hidden className="w-5 h-5">
                        <path d="M3.83301 10H17.1663M17.1663 10L12.1663 5M17.1663 10L12.1663 15" stroke="white" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>
            </div>
        </div>
    )
}

export default OrderNow
