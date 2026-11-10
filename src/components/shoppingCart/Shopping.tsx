import { ContinueShopping, ShopEmptyState } from '../common/ShopPage'
import { Link, useNavigate } from 'react-router-dom'
import emptyCart from '../../assets/shopping.svg'
import shoppingCart from '../../assets/Shopping cart.svg'
import deletebutton from '../../assets/DeleteButton.svg'
import plus from "../../assets/plus.svg"
import minus from "../../assets/minus.svg"
import clipboard from '../../assets/Clipboard.svg'
import Footer from '../Footer'
import Navbar from '../Navbar'
import VoucherBox from './VoucherBox.tsx'
import { useDispatch, useSelector } from 'react-redux'
import {
    lineVariant, removeFromCart, selectCart, selectCartSubtotal, selectVoucher, selectWishlist,
    setCartQuantity, toggleWishlist, type CartLine,
} from '../../store/slices/shop.slice'
import { toast } from '../common/toast'
import { currencySymbol, currencyLocale, useStore } from '../../config/store';
import { quoteLineFor, useCartQuote } from './useCartQuote'

const money = (n: number) => n.toLocaleString(currencyLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function SummaryRow({ label, value, note }: { label: string; value: string; note?: string }) {
    return (
        <div className="flex justify-between items-center self-stretch py-1 gap-2">
            <p className="text-sm font-medium text-[#475467]">{label}</p>
            <div className="flex justify-end items-center gap-1 text-right">
                <p className="text-sm font-medium text-[#475467]">{currencySymbol()}</p>
                <p className="text-sm font-semibold text-black">{value}</p>
                {note && <p className="text-xs font-medium text-[#475467]">{note}</p>}
            </div>
        </div>
    )
}

const Shopping: React.FC = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const shopping = useSelector(selectCart);
    const localSubtotal = useSelector(selectCartSubtotal);
    const voucher = useSelector(selectVoucher);
    const wishlist = useSelector(selectWishlist);
    const store = useStore();
    const { quote, loading, error, issues, ready, refresh } = useCartQuote();
    const t = quote?.totals;

    const handleRemove = (key: string, name: string) => {
        dispatch(removeFromCart(key));
        toast(`${name} removed from cart`);
    };
    const saveForLater = (item: CartLine) => {
        if (!wishlist.some((w) => w.key === item.key)) {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { quantity: _q, ...product } = item;
            dispatch(toggleWishlist(product));
        }
        dispatch(removeFromCart(item.key));
        toast({ message: `${item.name} moved to your wishlist`, image: item.image, actionLabel: 'View', actionTo: '/wishlist' });
    };

    const subtotal = t?.subtotal ?? localSubtotal;
    const discount = t?.discount ?? voucher?.discount ?? 0;
    const total = t ? t.total : Math.max(0, localSubtotal - discount);
    const vatRate = t?.vatRate ?? store.tax.vatRate;

    return (
        <>
            <Navbar />
            <div className='mx-4 mt-20 max-w-full'>
                <ContinueShopping />
                <div className="flex justify-between items-center self-stretch h-[72px] p-4 bg-white">
                    <div className="flex justify-start items-start relative gap-1">
                        <img src={shoppingCart} alt="" className="relative" />
                        <h1 className="text-2xl font-semibold text-center text-black">Shopping Cart</h1>
                    </div>
                </div>

                {shopping.length > 0 ? (
                <div className="xl:flex-wrap md:flex-wrap md:mx-2 sm:flex-wrap xs:flex-wrap flex justify-start items-start self-stretch gap-10 px-4 pb-12 bg-white">
                    <div className="flex flex-col justify-start items-start flex-grow gap-2">
                        <div className="lg:hidden md:hidden sm:hidden xs:hidden xl:hidden flex justify-between items-center self-stretch py-8 bg-white border-b border-[#eaecf0]">
                            <p className="w-10 text-lg font-bold text-left text-black">Item</p>
                            <div className="mr-20 flex justify-end items-center h-10">
                                <p className="w-32 text-start text-lg font-bold text-black">Subtotal</p>
                                <p className="w-32 ml-10 text-lg font-bold text-black">Quantity</p>
                            </div>
                        </div>

                        {error && (
                            <div role="alert" className="self-stretch flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">
                                <span>{error}</span>
                                <button type="button" onClick={refresh} className="font-semibold underline">Try again</button>
                            </div>
                        )}

                        {shopping.map((item) => {
                            const q = quoteLineFor(quote, item);
                            const variant = lineVariant(item);
                            const max = q?.available ?? null;
                            const issue = q?.issue ?? null;
                            return (
                            <div key={item.key} className="sm:min-h-[190px] lg:flex-col xl:flex-col xl:justify-start md:flex-col md:mx-2 sm:flex-wrap sm:mx-2 xs:flex-wrap xs:mx-2 flex justify-between self-stretch min-h-40 py-4 bg-white border-b border-[#eaecf0]">
                                <div className="flex justify-start items-center flex-grow gap-3 sm:gap-2">
                                    <Link to={`/detail/${item.id}`} className={`flex flex-col justify-center items-center shrink-0 h-24 w-24 overflow-hidden rounded-xl bg-white border border-[#eaecf0] ${issue?.code === "unavailable" ? "opacity-50 pointer-events-none" : ""}`}>
                                        {item.image ? <img src={item.image} alt={item.name} className="self-stretch flex-grow object-contain" /> : <span className="text-xs text-[#98A2B3]">No image</span>}
                                    </Link>
                                    <div className="flex flex-col justify-start items-start flex-grow gap-2 min-w-0">
                                        <p className="line-clamp-2 2xl:w-72 text-sm font-semibold text-left text-black">{item.name}</p>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {variant && (
                                                <span className="px-2 py-0.5 rounded-md bg-white border border-[#eaecf0] text-xs text-[#475467]">{variant}</span>
                                            )}
                                            {q?.onDeal && (
                                                <span className="px-2 py-0.5 rounded-md border border-[#FECDCA] bg-[#FEF3F2] text-xs font-medium text-[#B42318]">Flash deal price</span>
                                            )}
                                            {q?.compareAtPrice != null && (
                                                <span className="text-xs text-[#98A2B3] line-through">{currencySymbol()} {money(q.compareAtPrice)}</span>
                                            )}
                                            {!issue && max !== null && max <= 5 && (
                                                <span className="text-xs font-medium text-[#B93815]">Only {max} left</span>
                                            )}
                                        </div>
                                        {issue && (
                                            <p role="alert" className="text-xs font-medium text-[#B42318]">
                                                {issue.message}{' '}
                                                {issue.code === 'low_stock' && (
                                                    <button type="button" className="underline font-semibold" onClick={() => dispatch(setCartQuantity({ key: item.key, quantity: issue.available }))}>
                                                        Change to {issue.available}
                                                    </button>
                                                )}
                                                {issue.code !== 'low_stock' && (
                                                    <button type="button" className="underline font-semibold" onClick={() => handleRemove(item.key, item.name)}>Remove</button>
                                                )}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="2xl:my-8 mb-1 md:justify-between lg:justify-between xl:justify-between sm:justify-between lg:flex-wrap lg:mr-4 md:my-0 flex sm:gap-0 items-center shrink-0 h-10 gap-1">
                                    <div className="flex justify-center items-center">
                                        <button type="button" aria-label={`Remove ${item.name} from cart`} title="Remove" onClick={() => handleRemove(item.key, item.name)} className="flex justify-center items-center p-1 rounded-lg hover:bg-[#fef3f2]">
                                            <img src={deletebutton} alt="" />
                                        </button>
                                        <div className="flex xs:w-[90px] justify-start items-center w-32 sm:w-24 gap-1">
                                            <p className="text-sm font-medium text-[#475467]">{currencySymbol()}</p>
                                            <p className="flex-grow text-sm font-medium text-left text-black">{money(item.price * item.quantity)}</p>
                                        </div>
                                    </div>
                                    <div className="flex">
                                        <div className="flex justify-between items-center w-32 sm:w-24 xs:px-2 px-4 py-2.5 rounded-lg bg-white border border-[#f2f4f7]">
                                            <button type="button" aria-label="Decrease quantity" disabled={item.quantity <= 1} onClick={() => dispatch(setCartQuantity({ key: item.key, quantity: item.quantity - 1 }))} className="disabled:opacity-40"><img src={minus} alt="" /></button>
                                            <p className="text-sm font-semibold text-[#344054]" aria-live="polite">{item.quantity}</p>
                                            <button type="button" aria-label="Increase quantity" disabled={(max !== null && item.quantity >= max) || item.quantity >= 999} onClick={() => dispatch(setCartQuantity({ key: item.key, quantity: item.quantity + 1 }))} className="disabled:opacity-40"><img src={plus} alt="" /></button>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => saveForLater(item)}
                                            aria-label={`Move ${item.name} to wishlist`}
                                            title="Save for later"
                                            className="mx-2 flex items-center justify-center w-10 h-10 rounded-lg bg-brand-700 hover:bg-brand-800"
                                        >
                                            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden>
                                                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )})}
                    </div>

                    <div className="flex flex-col justify-start items-center shrink-0 w-full max-w-[336px] relative overflow-hidden gap-8 p-6 rounded-xl border border-[#d0d5dd]">
                        <div className="flex justify-between items-center self-stretch py-2">
                            <div className="flex justify-start items-start gap-1">
                                <img src={clipboard} alt="" />
                                <p className="text-2xl font-semibold text-center text-black">Order Summary</p>
                            </div>
                        </div>
                        <div className="flex flex-col justify-start items-center self-stretch gap-4" aria-busy={loading}>
                            <SummaryRow label="Subtotal" value={money(subtotal)} />
                            <div className="flex justify-between items-center self-stretch py-1">
                                <p className="text-sm font-medium text-[#475467]">Shipping</p>
                                <p className="text-sm font-semibold text-black">{voucher?.freeShipping ? 'Free (voucher)' : 'Calculated at checkout'}</p>
                            </div>
                            <SummaryRow
                                label="Tax"
                                value={money(t ? (t.vatAdded > 0 ? t.vatAdded : t.vatIncluded) : 0)}
                                note={t && t.vatAdded > 0 ? `(${vatRate}% VAT added)` : `(${vatRate}% VAT, included)`}
                            />
                            <div className="flex flex-col justify-start items-start self-stretch gap-1.5">
                                <p className="text-xs font-medium text-left text-[#344054]">Voucher Code</p>
                                <VoucherBox />
                            </div>
                            <SummaryRow
                                label="Discount"
                                value={discount ? '−' + money(discount) : '0.00'}
                                note={discount && subtotal ? `(${Math.round((discount / subtotal) * 100)}%)` : '(0%)'}
                            />
                        </div>
                        <div className="self-stretch border-t border-dashed border-[#D0D5DD]" />
                        <div className="flex justify-between items-center self-stretch py-1">
                            <p className="text-lg font-bold text-[#0c111d]">Total</p>
                            <p className="text-lg font-bold text-[#0c111d]">{currencySymbol()} {money(total)}</p>
                        </div>
                        {issues > 0 && (
                            <p role="alert" className="self-stretch -mt-4 text-sm text-[#B42318]">
                                {issues === 1 ? 'One item needs' : `${issues} items need`} your attention before you can check out.
                            </p>
                        )}
                        <button
                            type="button"
                            disabled={!ready}
                            onClick={() => navigate('/checkout')}
                            className="flex justify-center items-center self-stretch gap-2 px-5 py-3 rounded-lg bg-brand-800 border border-brand-800 hover:bg-brand-900 disabled:opacity-60 disabled:cursor-not-allowed"
                            style={{ boxShadow: "0px 1px 2px 0 rgba(16,24,40,0.05)" }}
                        >
                            <span className="text-base font-semibold text-white">{loading && !quote ? 'Checking prices…' : 'Check Out'}</span>
                            <svg width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden className="w-5 h-5">
                                <path d="M3.33301 10H16.6663M16.6663 10L11.6663 5M16.6663 10L11.6663 15" stroke="white" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                    </div>
                </div>
                ) : (
                    <ShopEmptyState
                        image={emptyCart}
                        title="Cart's Feeling Light"
                        message="Your cart is longing for some company. Begin your shopping adventure now!"
                        secondary={{ label: 'View Wishlist', to: '/wishlist' }}
                    />
                )}
            </div>
            <Footer />
        </>
    )
}

export default Shopping
