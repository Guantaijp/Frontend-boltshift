import OrderNow from "./OrderNow"
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import social from '../../assets/checkout/Social button.svg'
import social2 from '../../assets/checkout/Social button (1).svg'
import social3 from '../../assets/checkout/Social button (2).svg'
import social4 from '../../assets/checkout/Social button (3).svg'
import bicycle from '../../assets/checkout/Bicycle.svg'
import truck from '../../assets/checkout/Delivery truck.svg'
import rocket from '../../assets/checkout/Rocket.svg'
import eye from '../../assets/eye.svg'
import eyeOff from '../../assets/eye-off.svg'
import { formatMoney, useStore } from '../../config/store';
import { KENYA_COUNTIES, shippingFee } from '../../config/shipping';
import { postRequest } from '../../config/axiosConfig';
import { apiErrorMessage } from '../../config/apiClient';
import type { RootState, AppDispatch } from '../../store';
import { clearCart, selectCart, selectVoucher } from '../../store/slices/shop.slice'
import { signUpAsyc } from '../../store/reducers/auth.reducer'
import { startOAuth, type Provider } from '../sIgnup/SocialButtons'
import { cartPayload, useCartQuote } from '../shoppingCart/useCartQuote'
import PaymentMethods, { PaymentMethod } from './PaymentMethods'
import { rememberOrder, type PlacedOrder } from './orderApi'
import { createAddress, listAddresses, streetLine, type SavedAddress } from '../Profile/addressApi'

/** Icons for the first three delivery methods, cheapest first. */
const shipIcons = [bicycle, truck, rocket];

interface Form {
    firstName: string; lastName: string; email: string; phone: string;
    password: string; confirm: string; acceptTerms: boolean;
    apartment: string; street: string; city: string; county: string; country: string;
}
type Errors = Partial<Record<keyof Form, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ]{9,15}$/;
const fieldWidth = "2xl:w-[416px] xl:w-[350px] lg:w-[250px] md:w-[350px] sm:w-[336px] xs:w-[336px] flex flex-col gap-1.5";
const SHIPPING_FIELDS: (keyof Form)[] = ['apartment', 'street', 'city', 'county'];
const inputBase = "appearance-none w-full border rounded-md py-2 px-3 text-black bg-white focus:outline-none focus:ring-4 focus:ring-brand-100";

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
    return (
        <div className={fieldWidth}>
            <label htmlFor={id} className="text-xs font-medium text-left text-[#344054]">{label}</label>
            {children}
            {error && <p id={`${id}-error`} className="text-xs text-left text-[#D92D20]">{error}</p>}
        </div>
    );
}

function Step({ n, title }: { n: number; title: string }) {
    return (
        <div className="py-6 flex justify-start items-center gap-4">
            <div className="flex justify-center items-center h-8 w-8 rounded-full bg-brand-700">
                <p className="text-lg font-semibold text-white">{n}</p>
            </div>
            <h2 className="text-lg font-semibold text-left text-black">{title}</h2>
        </div>
    );
}

/** "jane.doe@x.com" → "jane.doe4821": a username for accounts made at checkout. */
const usernameFrom = (email: string) =>
    (email.split('@')[0].replace(/[^a-zA-Z0-9_.]/g, '').slice(0, 24) || 'shopper').padEnd(3, '0') + Math.floor(1000 + Math.random() * 9000);

function CheckInput() {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const store = useStore();
    const cart = useSelector(selectCart);
    const voucher = useSelector(selectVoucher);
    const user = useSelector((s: RootState) => s.auth.user);
    const signedIn = useSelector((s: RootState) => !!s.auth.jwt);

    const [form, setForm] = useState<Form>({
        firstName: '', lastName: '', email: '', phone: '', password: '', confirm: '', acceptTerms: false,
        apartment: '', street: '', city: '', county: '', country: 'Kenya',
    });
    const [errors, setErrors] = useState<Errors>({});
    const [showPw, setShowPw] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [payMethod, setPayMethod] = useState<PaymentMethod | null>(null);
    const [shipId, setShipId] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [placeError, setPlaceError] = useState<{ message: string; signIn?: boolean } | null>(null);

    // Fill in the signed-in shopper's details once (never overwrite what they typed).
    const prefilled = useRef(false);
    useEffect(() => {
        if (prefilled.current || !('id' in user) || !user.id) return;
        prefilled.current = true;
        setForm((f) => ({
            ...f,
            firstName: f.firstName || user.first_name || '',
            lastName: f.lastName || user.last_name || '',
            email: f.email || user.email || '',
            phone: f.phone || user.phone_number || '',
            apartment: f.apartment || user.apartment_details || '',
            street: f.street || user.street_address || '',
            city: f.city || user.city || '',
            country: user.country || f.country,
        }));
    }, [user]);

    // ----- Saved addresses (signed-in shoppers) -----
    const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
    /** The saved address in use, or 'new' when typing one in. */
    const [addressId, setAddressId] = useState<string>('new');
    const [saveAddress, setSaveAddress] = useState(true);
    const shippingTyped = useRef(false);

    const applyAddress = (a: SavedAddress) => {
        setAddressId(a.id);
        setForm((f) => ({ ...f, apartment: a.apartment, street: a.street, city: a.city, county: a.county, phone: a.phone || f.phone }));
        setErrors((e) => ({ ...e, apartment: undefined, street: undefined, city: undefined, county: undefined, phone: undefined }));
    };

    useEffect(() => {
        if (!signedIn) { setSavedAddresses([]); setAddressId('new'); return; }
        let live = true;
        listAddresses().then((list) => {
            if (!live) return;
            setSavedAddresses(list);
            // Start with the default address, unless they've already typed one.
            const def = list.find((a) => a.is_default) ?? list[0];
            if (def && !shippingTyped.current) applyAddress(def);
        }).catch(() => { /* checkout still works by typing the address */ });
        return () => { live = false; };
    }, [signedIn]);

    const chooseNewAddress = () => {
        shippingTyped.current = true;
        setAddressId('new');
        setForm((f) => ({ ...f, apartment: '', street: '', city: '', county: '' }));
        setTimeout(() => document.getElementById('checkout-street')?.focus());
    };

    const set = <K extends keyof Form>(k: K, v: Form[K]) => {
        setForm((f) => ({ ...f, [k]: v }));
        if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
        // Editing the address by hand: it's no longer the saved one.
        if (SHIPPING_FIELDS.includes(k)) { shippingTyped.current = true; setAddressId('new'); }
    };
    const text = (k: keyof Form) => ({
        id: `checkout-${k}`,
        name: k,
        value: form[k] as string,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value),
        'aria-invalid': !!errors[k],
        'aria-describedby': errors[k] ? `checkout-${k}-error` : undefined,
        className: `${inputBase} ${errors[k] ? 'border-[#FDA29B]' : 'border-[#d0d5dd]'}`,
    });

    const methods = store.shipping.methods.filter((m) => m.enabled);
    // Keep the chosen method valid if settings change; default to the first one.
    const chosen = methods.find((m) => m.id === shipId) ?? methods[0] ?? null;
    const cartQuote = useCartQuote({ county: form.county, shippingMethodId: chosen?.id ?? null });
    const totals = cartQuote.quote?.totals;
    // Free-delivery thresholds use the items total after the voucher, like the server.
    const itemsTotal = totals ? totals.subtotal - totals.discount : 0;
    const grandTotal = totals?.total ?? 0;

    const validate = () => {
        const e: Errors = {};
        if (!form.firstName.trim()) e.firstName = 'Enter your first name.';
        if (!form.lastName.trim()) e.lastName = 'Enter your last name.';
        if (!EMAIL.test(form.email.trim())) e.email = 'Enter a valid email address.';
        if (!PHONE.test(form.phone.trim())) e.phone = 'Enter a valid phone number, e.g. 0712 345 678.';
        if (!signedIn && (form.password || form.confirm)) {
            if (form.password.length < 8) e.password = 'Use at least 8 characters.';
            else if (form.password !== form.confirm) e.confirm = 'Passwords don’t match.';
            if (!form.acceptTerms) e.acceptTerms = 'Agree to the Terms and Privacy Policy to create your account.';
        }
        if (!form.street.trim()) e.street = 'Enter your street address.';
        if (!form.city.trim()) e.city = 'Enter your city or town.';
        if (!form.county) e.county = 'Choose your county.';
        setErrors(e);
        const first = Object.keys(e)[0];
        if (first) document.getElementById(`checkout-${first}`)?.focus();
        return !first;
    };

    const placeOrder = async () => {
        if (busy || !cart.length) return;
        setPlaceError(null);
        if (!validate()) { setPlaceError({ message: 'Check the highlighted details.' }); return; }
        if (!chosen) { setPlaceError({ message: 'Delivery isn’t available right now.' }); return; }
        if (!payMethod) { setPlaceError({ message: 'Choose a payment method.' }); return; }
        if (!cartQuote.ready) {
            setPlaceError({ message: cartQuote.issues ? 'Some items in your cart need your attention.' : 'Still checking today’s prices. Try again in a moment.' });
            return;
        }
        if (voucher && !signedIn && !form.password) {
            setPlaceError({ message: 'Sign in, or create a password below, to use your voucher code.', signIn: true });
            return;
        }
        setBusy(true);
        try {
            if (!signedIn && form.password) {
                try {
                    await dispatch(signUpAsyc({
                        first_name: form.firstName.trim(), last_name: form.lastName.trim(), email: form.email.trim(),
                        phone_number: form.phone.trim(), password: form.password, username: usernameFrom(form.email.trim()),
                        accept_terms: true,
                    }));
                } catch (err) {
                    const message = apiErrorMessage(err);
                    setPlaceError({ message: /exist|already/i.test(message) ? 'An account with this email already exists. Sign in to continue.' : message, signIn: /exist|already/i.test(message) });
                    return;
                }
            }
            const order: PlacedOrder = await postRequest('orders', {
                lines: cartPayload(cart),
                voucherCode: voucher?.code,
                firstName: form.firstName, lastName: form.lastName, email: form.email, phone: form.phone,
                apartment: form.apartment, street: form.street, city: form.city, county: form.county, country: form.country,
                shippingMethodId: chosen.id,
                paymentMethod: payMethod,
            });
            rememberOrder(order);
            dispatch(clearCart());
            if (signedIn && addressId === 'new' && saveAddress && savedAddresses.length < 20) {
                const label = savedAddresses.some((a) => a.label === 'Home') ? (form.city.trim().slice(0, 30) || 'Other') : 'Home';
                // Best effort: the order is placed either way.
                createAddress({
                    label, full_name: `${form.firstName} ${form.lastName}`.trim(), phone: form.phone.trim(),
                    apartment: form.apartment.trim(), street: form.street.trim(), city: form.city.trim(), county: form.county, notes: '',
                }).catch(() => undefined);
            }
            const q = `order=${encodeURIComponent(order.orderNo)}${order.accessKey ? `&key=${order.accessKey}` : ''}`;
            navigate(payMethod === 'cod' ? `/order/success?${q}` : `/checkout/payment?${q}&method=${payMethod}`, { replace: true });
        } catch (err) {
            setPlaceError({ message: apiErrorMessage(err) });
            cartQuote.refresh();
        } finally {
            setBusy(false);
        }
    };

    const oauth = (p: Provider, label: string) => { void startOAuth(p, label, '/checkout'); };
    const signInButtons: { img: string; label: string; onClick: () => void }[] = [
        { img: social, label: 'Google', onClick: () => oauth('google', 'Google') },
        { img: social2, label: 'Apple ID', onClick: () => oauth('apple', 'Apple') },
        { img: social3, label: 'Facebook', onClick: () => oauth('facebook', 'Facebook') },
        { img: social4, label: 'Email', onClick: () => navigate('/login', { state: { from: '/checkout' } }) },
    ];

    return (
        // Not a <form>: the voucher box inside the summary is its own form.
        <div className="flex bg-white gap-5 justify-between sm:flex-wrap xs:flex-wrap mx-4">
            <div>
                <Step n={1} title="Personal Details" />
                {signedIn ? (
                    <p className="mb-2 text-sm text-[#475467]">
                        Signed in as <span className="font-semibold text-[#101828]">{'email' in user ? user.email : ''}</span>. Your order will be saved to your account.
                    </p>
                ) : (
                    <div className="my-2 flex flex-col items-start gap-4">
                        <p className="text-sm font-semibold text-black">Sign in with:</p>
                        <div className="grid grid-cols-2 2xl:flex xl:flex gap-2">
                            {signInButtons.map((b) => (
                                <button key={b.label} type="button" onClick={b.onClick} aria-label={`Sign in with ${b.label}`} className="rounded-lg hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100">
                                    <img src={b.img} alt="" />
                                </button>
                            ))}
                        </div>
                        <p className="text-sm text-[#475467]">Or check out as a guest below.</p>
                    </div>
                )}

                <div className="flex md:flex-wrap sm:flex-wrap xs:flex-wrap sm:flex-col md:flex-col py-4 gap-4">
                    <Field id="checkout-firstName" label="First Name" error={errors.firstName}>
                        <input {...text('firstName')} type="text" placeholder="First Name" autoComplete="given-name" />
                    </Field>
                    <Field id="checkout-lastName" label="Last Name" error={errors.lastName}>
                        <input {...text('lastName')} type="text" placeholder="Last Name" autoComplete="family-name" />
                    </Field>
                </div>
                <div className="flex md:flex-wrap sm:flex-wrap xs:flex-wrap sm:flex-col md:flex-col py-4 gap-4">
                    <Field id="checkout-email" label="Email Address" error={errors.email}>
                        <input {...text('email')} type="email" placeholder="Email Address" autoComplete="email" />
                    </Field>
                    <Field id="checkout-phone" label="Phone Number" error={errors.phone}>
                        <input {...text('phone')} type="tel" inputMode="tel" placeholder="0712 345 678" autoComplete="tel" />
                    </Field>
                </div>

                {!signedIn && (
                    <>
                        <p className="mt-2 text-sm text-[#475467]">Create a password to save your details and track this order (optional).</p>
                        <div className="flex md:flex-wrap sm:flex-wrap xs:flex-wrap sm:flex-col md:flex-col py-4 gap-4">
                            <Field id="checkout-password" label="Enter Password" error={errors.password}>
                                <div className="relative w-full">
                                    <input {...text('password')} type={showPw ? 'text' : 'password'} placeholder="Enter Password" autoComplete="new-password" className={`${text('password').className} pr-9`} />
                                    <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute top-1/2 -translate-y-1/2 right-2">
                                        <img src={showPw ? eye : eyeOff} alt="" />
                                    </button>
                                </div>
                            </Field>
                            <Field id="checkout-confirm" label="Confirm Password" error={errors.confirm}>
                                <div className="relative w-full">
                                    <input {...text('confirm')} type={showConfirm ? 'text' : 'password'} placeholder="Confirm Password" autoComplete="new-password" className={`${text('confirm').className} pr-9`} />
                                    <button type="button" onClick={() => setShowConfirm((v) => !v)} aria-label={showConfirm ? 'Hide password' : 'Show password'} className="absolute top-1/2 -translate-y-1/2 right-2">
                                        <img src={showConfirm ? eye : eyeOff} alt="" />
                                    </button>
                                </div>
                            </Field>
                        </div>
                        {(form.password || form.confirm) && (
                            <div className="pb-2">
                                <label className="flex items-start gap-2 text-sm text-[#475467]">
                                    <input id="checkout-acceptTerms" type="checkbox" checked={form.acceptTerms} onChange={(e) => set('acceptTerms', e.target.checked)} className="mt-1" />
                                    <span>I agree to the <Link to="/terms" target="_blank" className="font-semibold text-brand-700">Terms and Conditions</Link> and <Link to="/privacy" target="_blank" className="font-semibold text-brand-700">Privacy Policy</Link>.</span>
                                </label>
                                {errors.acceptTerms && <p className="text-xs text-[#D92D20]">{errors.acceptTerms}</p>}
                            </div>
                        )}
                    </>
                )}

                <div className="border-t border-dashed border-[#D0D5DD] mt-2" />
                <Step n={2} title="Shipping Details" />

                {signedIn && savedAddresses.length > 0 && (
                    <fieldset className="flex flex-col gap-3 max-w-[848px]">
                        <legend className="mb-3 text-sm font-medium text-[#344054]">Deliver to</legend>
                        <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
                            {savedAddresses.map((a) => (
                                <label
                                    key={a.id}
                                    className={`flex gap-3 p-4 rounded-xl border cursor-pointer text-sm text-[#475467] has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-100 ${addressId === a.id ? 'border-brand-700 ring-1 ring-brand-700 bg-brand-50/40' : 'border-[#eaecf0] hover:border-[#d0d5dd]'}`}
                                >
                                    <input type="radio" name="saved-address" className="mt-1 accent-brand-700" checked={addressId === a.id} onChange={() => applyAddress(a)} />
                                    <span className="min-w-0 flex flex-col gap-0.5">
                                        <span className="flex items-center gap-2">
                                            <span className="font-semibold text-[#101828] truncate">{a.label}</span>
                                            {a.is_default && <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-medium">Default</span>}
                                        </span>
                                        <span className="text-[#101828]">{a.full_name} · {a.phone}</span>
                                        <span className="truncate">{streetLine(a)}</span>
                                        <span>{a.city}, {a.county} County</span>
                                    </span>
                                </label>
                            ))}
                            <label className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer text-sm font-semibold text-[#344054] has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-100 ${addressId === 'new' ? 'border-brand-700 ring-1 ring-brand-700 bg-brand-50/40' : 'border-dashed border-[#d0d5dd] hover:border-[#98A2B3]'}`}>
                                <input type="radio" name="saved-address" className="accent-brand-700" checked={addressId === 'new'} onChange={chooseNewAddress} />
                                Use a different address
                            </label>
                        </div>
                        <Link to="/account/addresses" className="self-start text-sm font-semibold text-brand-700 hover:text-brand-800">Manage addresses</Link>
                    </fieldset>
                )}

                <div className="flex md:flex-wrap sm:flex-wrap xs:flex-wrap sm:flex-col md:flex-col py-4 gap-4">
                    <Field id="checkout-apartment" label="Apartment Details (optional)">
                        <input {...text('apartment')} type="text" placeholder="Apartment, house no., floor" autoComplete="address-line2" />
                    </Field>
                    <Field id="checkout-street" label="Street Address" error={errors.street}>
                        <input {...text('street')} type="text" placeholder="Street Address" autoComplete="address-line1" />
                    </Field>
                </div>
                <div className="flex md:flex-wrap sm:flex-wrap xs:flex-wrap sm:flex-col md:flex-col py-4 gap-4">
                    <Field id="checkout-country" label="Country">
                        <input {...text('country')} type="text" readOnly className={`${inputBase} border-[#d0d5dd] bg-[#F9FAFB] text-[#475467]`} title="We deliver within Kenya" />
                    </Field>
                    <Field id="checkout-city" label="City/Town" error={errors.city}>
                        <input {...text('city')} type="text" placeholder="City/Town" autoComplete="address-level2" />
                    </Field>
                </div>
                <div className="flex md:flex-wrap sm:flex-wrap xs:flex-wrap sm:flex-col md:flex-col py-4 gap-4">
                    <Field id="checkout-county" label="County" error={errors.county}>
                        <select
                            id="checkout-county" name="county" value={form.county} onChange={(e) => set('county', e.target.value)}
                            aria-invalid={!!errors.county}
                            className={`appearance-auto ${inputBase} ${errors.county ? 'border-[#FDA29B]' : 'border-[#d0d5dd]'}`}
                        >
                            <option value="">Choose your county…</option>
                            {KENYA_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </Field>
                </div>
                {signedIn && addressId === 'new' && savedAddresses.length < 20 && (
                    <label className="mb-4 flex items-center gap-2 text-sm text-[#344054]">
                        <input type="checkbox" className="accent-brand-700 w-4 h-4" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                        Save this address to my address book
                    </label>
                )}

                <Step n={3} title="Shipping Method" />
                {!form.county && <p className="mb-3 text-sm text-[#667085]">Choose your county above to see delivery prices.</p>}
                <div className="flex flex-wrap gap-5" role="radiogroup" aria-label="Shipping method">
                    {methods.map((ship, i) => {
                        const q = form.county ? shippingFee(store.shipping, ship.id, form.county, itemsTotal) : null;
                        const price = voucher?.freeShipping ? 'Free (voucher)' : q ? (q.fee === 0 ? 'Free' : formatMoney(q.fee)) : ship.price === 0 ? 'Free' : `from ${formatMoney(ship.price)}`;
                        const waived = q && q.base === 0 && ship.price > 0;
                        return (
                            <label
                                key={ship.id}
                                className={`max-w-[416px] flex cursor-pointer hover:bg-brand-100 justify-start items-center flex-grow gap-1 px-4 py-6 rounded-lg bg-white border hover:border-brand-300 ${chosen?.id === ship.id ? 'border-brand-700' : 'border-[#eaecf0]'}`}
                            >
                                <div className="flex justify-start items-center flex-grow gap-4">
                                    <img src={shipIcons[Math.min(i, shipIcons.length - 1)]} alt="" />
                                    <div className="flex flex-col justify-start items-start flex-grow">
                                        <p className="text-sm font-semibold text-left text-[#0c111d]">{ship.name} · {price}</p>
                                        <p className="text-sm text-left text-[#667085]">
                                            {ship.time ? `${ship.time} delivery` : 'Delivery'}
                                            {waived ? ` · free over ${formatMoney(ship.freeOver ?? 0)}` : ''}
                                            {q && q.surcharge > 0 && !voucher?.freeShipping ? ` · incl. ${formatMoney(q.surcharge)} ${form.county} fee` : ''}
                                        </p>
                                    </div>
                                </div>
                                <input
                                    style={{ accentColor: 'rgb(var(--brand-700))', width: '20px', height: '20px' }}
                                    type="radio" name="shippingOption" value={ship.id}
                                    checked={chosen?.id === ship.id}
                                    onChange={() => setShipId(ship.id)}
                                />
                            </label>
                        );
                    })}
                    {!methods.length && <p className="text-sm text-[#B42318]">Delivery isn’t available right now. Please contact us to order.</p>}
                </div>

                <Step n={4} title="Payment Method" />
                <PaymentMethods value={payMethod} onChange={setPayMethod} total={grandTotal} />
            </div>
            <OrderNow
                quote={cartQuote}
                shippingChosen={!!form.county && !!chosen}
                busy={busy}
                error={placeError}
                onPlaceOrder={() => void placeOrder()}
            />
        </div>
    )
}

export default CheckInput
