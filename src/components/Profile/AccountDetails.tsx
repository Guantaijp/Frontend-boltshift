import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { pageTitle } from '../common/StoreBrand';
import { Link, useSearchParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { FileIcon, PinIcon } from './AccountIcons';
import gear from '../../assets/profile/Gear.svg'
import eye from '../../assets/eye.svg'
import eyeOff from '../../assets/eye-off.svg'
import SelectDemo from './SelectDemo';
import DatePickerDemo from './DatePickerDemo';
import Navbar from '../Navbar.tsx'
import AccountLayout from './AccountLayout.tsx'
import Footer from '../Footer.tsx'
import ConnectedAccounts from './ConnectedAccounts.tsx'
import {
  changePassword,
  getSignInMethods,
  updateUserProfileAsyc,
  type SignInMethods,
} from '../../store/reducers/auth.reducer.ts';
import type { Customer } from '../../store/slices/auth.slice.ts';
import { apiErrorMessage } from '../../config/apiClient.ts';
import { toast } from '../common/toast.tsx';

const FIELDS = [
  'first_name', 'last_name', 'email', 'phone_number', 'birthday', 'gender',
  'apartment_details', 'street_address', 'country', 'city', 'postal_code',
] as const;
type Field = (typeof FIELDS)[number];
type Form = Record<Field, string>;
type Errors = Partial<Record<Field | 'old_password' | 'new_password' | 'confirm_password', string>>;

const PROVIDER_NAMES: Record<string, string> = { google: 'Google', apple: 'Apple', facebook: 'Facebook' };

/** The profile as form values; the API may send a full timestamp for birthday. */
const toForm = (p: Partial<Customer> | undefined): Form =>
  Object.fromEntries(FIELDS.map((f) => {
    const v = (p?.[f] as string | undefined) ?? '';
    return [f, f === 'birthday' ? v.slice(0, 10) : v];
  })) as Form;

function validate(form: Form): Errors {
  const e: Errors = {};
  if (!form.first_name.trim()) e.first_name = 'Enter your first name';
  if (!form.email.trim()) e.email = 'Enter your email';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Enter a valid email address';
  if (form.phone_number.trim() && !/^\+?[0-9 ()-]{7,20}$/.test(form.phone_number.trim())) e.phone_number = 'Enter a valid phone number';
  if (form.birthday && form.birthday > new Date().toISOString().slice(0, 10)) e.birthday = 'Birthday can’t be in the future';
  return e;
}

/** Same widths as before: two columns on desktop, stacked on small screens. */
const COL = '2xl:w-[416px] xl:w-[350px] lg:w-[250px] md:w-[350px] sm:w-full xs:w-full flex flex-col gap-1.5';
const ROW = 'flex md:flex-col sm:flex-col xs:flex-col gap-4';
const INPUT = 'put appearance-none w-full h-[42px] border rounded-md px-3 text-black outline-none focus-visible:ring-4 focus-visible:ring-brand-100';

function FieldShell({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className={COL}>
      <label htmlFor={id} className="text-xs font-medium text-left text-[#344054]">{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="text-xs text-[#D92D20]">{error}</p>}
    </div>
  );
}

function Input({ id, label, value, onChange, error, type = 'text', autoComplete, placeholder }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string;
  type?: string; autoComplete?: string; placeholder?: string;
}) {
  return (
    <FieldShell id={id} label={label} error={error}>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder ?? label}
        autoComplete={autoComplete}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} ${error ? 'border-[#FDA29B]' : 'border-[#d0d5dd]'}`}
      />
    </FieldShell>
  );
}

function PasswordInput({ id, label, value, onChange, error, autoComplete }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <FieldShell id={id} label={label} error={error}>
      <div className="relative w-full">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          value={value}
          placeholder={label}
          autoComplete={autoComplete}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`${INPUT} pr-10 ${error ? 'border-[#FDA29B]' : 'border-[#d0d5dd]'}`}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute top-1/2 -translate-y-1/2 right-2 p-1 rounded outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
        >
          <img src={shown ? eye : eyeOff} alt="" />
        </button>
      </div>
    </FieldShell>
  );
}

function SectionTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <h2 className="text-lg font-semibold text-left text-black">{children}</h2>
    </div>
  );
}

function AccountDetails({ profileData, getProfileData }: any) {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const passwordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = pageTitle('Account Details');
    getProfileData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- Profile form -----
  // Keyed on the field values, so a photo or background change doesn't wipe unsaved edits.
  const savedKey = JSON.stringify(toForm(profileData));
  const initial = useMemo(() => JSON.parse(savedKey) as Form, [savedKey]);
  const [form, setForm] = useState<Form>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  // Reload the form when the saved profile changes (first load, or after a save).
  useEffect(() => setForm(initial), [initial]);

  const set = (f: Field) => (v: string) => {
    setForm((prev) => ({ ...prev, [f]: v }));
    if (errors[f]) setErrors((prev) => ({ ...prev, [f]: undefined }));
  };
  const changed = FIELDS.filter((f) => form[f].trim() !== initial[f].trim());

  // ----- Password -----
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const passwordTouched = Boolean(oldPassword || newPassword || confirmPassword);

  // ----- Sign-in methods -----
  const [methods, setMethods] = useState<SignInMethods | null>(null);
  const [methodsFailed, setMethodsFailed] = useState(false);
  const loadMethods = useCallback(() => {
    getSignInMethods()
      .then((m) => { setMethods(m); setMethodsFailed(false); })
      .catch(() => setMethodsFailed(true));
  }, []);
  useEffect(loadMethods, [loadMethods]);
  const hasPassword = methods?.password ?? true;

  // Back from "Connect Google" etc.: say how it went, then tidy the URL.
  useEffect(() => {
    const linked = searchParams.get('linked');
    const linkError = searchParams.get('link_error');
    if (!linked && !linkError) return;
    if (linked) toast(`${PROVIDER_NAMES[linked] ?? 'Account'} connected. You can now sign in with it.`);
    if (linkError) toast(linkError);
    loadMethods();
    const next = new URLSearchParams(searchParams);
    next.delete('linked');
    next.delete('link_error');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, loadMethods]);

  const dirty = changed.length > 0 || passwordTouched;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = validate(form);
    if (passwordTouched) {
      if (hasPassword && !oldPassword) next.old_password = 'Enter your current password';
      if (newPassword.length < 8) next.new_password = 'Use at least 8 characters';
      else if (hasPassword && newPassword === oldPassword) next.new_password = 'Choose a password different from your current one';
      if (newPassword !== confirmPassword) next.confirm_password = 'Passwords don’t match';
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      toast('Please fix the highlighted fields');
      return;
    }
    if (!dirty) return;

    setSaving(true);
    const done: string[] = [];
    try {
      if (changed.length) {
        const patch = Object.fromEntries(changed.map((f) => [f, form[f].trim()]));
        await dispatch(updateUserProfileAsyc(patch) as any);
        done.push('Profile');
      }
      if (passwordTouched) {
        try {
          await changePassword(hasPassword ? oldPassword : '', newPassword);
        } catch (err) {
          const msg = apiErrorMessage(err);
          setErrors((prev) => ({ ...prev, [/current/i.test(msg) ? 'old_password' : 'new_password']: msg }));
          throw err;
        }
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        done.push('password');
        if (!hasPassword) loadMethods();
      }
      toast(`${done.join(' and ')} updated`.replace(/^p/, 'P'));
    } catch (err) {
      const msg = apiErrorMessage(err);
      toast(done.length ? `${done.join(' and ')} updated, but: ${msg}`.replace(/^p/, 'P') : msg);
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setForm(initial);
    setErrors({});
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <>
      <Navbar />
      <div className="mx-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-3 p-4 text-sm">
          <Link to="/" aria-label="Home" className="text-[#475467] hover:text-brand-700">
            <svg width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden>
              <path d="M6.667 14.167h6.666M9.181 2.303 3.53 6.7c-.378.294-.567.44-.703.624a1.667 1.667 0 0 0-.265.542C2.5 8.086 2.5 8.326 2.5 8.804v6.03c0 .933 0 1.4.182 1.756.16.314.414.569.728.729.357.181.823.181 1.757.181h9.666c.934 0 1.4 0 1.757-.181.314-.16.569-.415.728-.729.182-.356.182-.823.182-1.756v-6.03c0-.478 0-.718-.062-.938a1.666 1.666 0 0 0-.265-.542c-.136-.184-.325-.33-.703-.624L10.82 2.303c-.293-.227-.44-.341-.6-.385a.833.833 0 0 0-.437 0c-.162.044-.308.158-.6.385Z" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <span className="text-[#D0D5DD]" aria-hidden>›</span>
          <span className="font-medium text-[#475467]">Account</span>
          <span className="text-[#D0D5DD]" aria-hidden>›</span>
          <span aria-current="page" className="font-semibold text-brand-700">Personal Info</span>
        </nav>
        <div className="flex items-center gap-1 h-[72px] p-4">
          <img src={gear} alt="" />
          <h1 className="text-2xl font-semibold text-black">Account</h1>
        </div>

        <div className="flex">
          <AccountLayout profileData={profileData} />
          <form onSubmit={handleSubmit} noValidate className="xs:mx-0 flex-grow min-w-0 flex flex-col gap-8 py-4">
            <SectionTitle icon={<FileIcon />}>Basic Details</SectionTitle>

            <ConnectedAccounts
              email={profileData?.email ?? ''}
              methods={methods}
              failed={methodsFailed}
              onRetry={loadMethods}
              onChange={setMethods}
              onSetPassword={() => {
                passwordRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                passwordRef.current?.querySelector('input')?.focus({ preventScroll: true });
              }}
            />

            <div className="flex flex-col gap-4">
              <div className={ROW}>
                <Input id="first_name" label="First Name" value={form.first_name} onChange={set('first_name')} error={errors.first_name} autoComplete="given-name" />
                <Input id="last_name" label="Last Name" value={form.last_name} onChange={set('last_name')} error={errors.last_name} autoComplete="family-name" />
              </div>
              <div className={ROW}>
                <FieldShell id="birthday" label="Birthday" error={errors.birthday}>
                  <DatePickerDemo id="birthday" value={form.birthday} onChange={set('birthday')} />
                </FieldShell>
                <Input id="phone_number" label="Phone Number" type="tel" value={form.phone_number} onChange={set('phone_number')} error={errors.phone_number} autoComplete="tel" placeholder="e.g. 0712 345 678" />
              </div>
              <div className={ROW}>
                <Input id="email" label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
                <FieldShell id="gender" label="Gender" error={errors.gender}>
                  <SelectDemo id="gender" value={form.gender} onChange={set('gender')} />
                </FieldShell>
              </div>
            </div>

            <SectionTitle icon={<PinIcon />}>Address</SectionTitle>
            <div className="flex flex-col gap-4">
              <div className={ROW}>
                <Input id="apartment_details" label="Apartment Details" value={form.apartment_details} onChange={set('apartment_details')} error={errors.apartment_details} autoComplete="address-line2" placeholder="Apartment, suite, floor" />
                <Input id="street_address" label="Street Address" value={form.street_address} onChange={set('street_address')} error={errors.street_address} autoComplete="address-line1" />
              </div>
              <div className={ROW}>
                <Input id="country" label="Country" value={form.country} onChange={set('country')} error={errors.country} autoComplete="country-name" />
                <Input id="city" label="City/Town" value={form.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" />
              </div>
              <div className={ROW}>
                <Input id="postal_code" label="Postal code" value={form.postal_code} onChange={set('postal_code')} error={errors.postal_code} autoComplete="postal-code" />
              </div>
            </div>

            <div ref={passwordRef} className="flex flex-col gap-4">
              <SectionTitle icon={
                <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M22 11V8.2c0-1.12 0-1.68-.218-2.108a2 2 0 0 0-.874-.874C20.48 5 19.92 5 18.8 5H5.2c-1.12 0-1.68 0-2.108.218a2 2 0 0 0-.874.874C2 6.52 2 7.08 2 8.2v3.6c0 1.12 0 1.68.218 2.108a2 2 0 0 0 .874.874C3.52 15 4.08 15 5.2 15H11m1-5h.005M17 10h.005M7 10h.005M19.25 17v-1.75a1.75 1.75 0 1 0-3.5 0V17m-3.5-7a.25.25 0 1 1-.5 0 .25.25 0 0 1 .5 0Zm5 0a.25.25 0 1 1-.5 0 .25.25 0 0 1 .5 0Zm-10 0a.25.25 0 1 1-.5 0 .25.25 0 0 1 .5 0Zm8.35 11h3.8c.56 0 .84 0 1.054-.109a1 1 0 0 0 .437-.437C21 20.24 21 19.96 21 19.4v-.8c0-.56 0-.84-.109-1.054a1 1 0 0 0-.437-.437C20.24 17 19.96 17 19.4 17h-3.8c-.56 0-.84 0-1.054.109a1 1 0 0 0-.437.437C14 17.76 14 18.04 14 18.6v.8c0 .56 0 .84.109 1.054a1 1 0 0 0 .437.437C14.76 21 15.04 21 15.6 21Z" stroke="#1D4ED8" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }>
                {hasPassword ? 'Password' : 'Set a password'}
              </SectionTitle>
              <p className="-mt-2 text-sm text-[#475467]">
                {hasPassword
                  ? 'Leave these empty to keep your current password. Changing it signs you out on your other devices.'
                  : 'You signed up with a social account. Add a password to also sign in with your email.'}
              </p>
              <div className={ROW}>
                {hasPassword && (
                  <PasswordInput id="old_password" label="Current Password" value={oldPassword} onChange={(v) => { setOldPassword(v); setErrors((p) => ({ ...p, old_password: undefined })); }} error={errors.old_password} autoComplete="current-password" />
                )}
                <PasswordInput id="new_password" label="New Password" value={newPassword} onChange={(v) => { setNewPassword(v); setErrors((p) => ({ ...p, new_password: undefined })); }} error={errors.new_password} autoComplete="new-password" />
              </div>
              <div className={ROW}>
                <PasswordInput id="confirm_password" label="Confirm Password" value={confirmPassword} onChange={(v) => { setConfirmPassword(v); setErrors((p) => ({ ...p, confirm_password: undefined })); }} error={errors.confirm_password} autoComplete="new-password" />
              </div>
            </div>

            <div className="flex justify-end items-center gap-3 py-6 border-t border-[#eaecf0]">
              {dirty && (
                <button
                  type="button"
                  onClick={discard}
                  disabled={saving}
                  className="px-5 py-3 rounded-lg bg-white border border-[#d0d5dd] text-[#344054] text-base font-semibold hover:bg-[#f9fafb] disabled:opacity-50"
                >
                  Discard
                </button>
              )}
              <button
                type="submit"
                disabled={!dirty || saving}
                className="flex justify-center items-center gap-2 px-5 py-3 rounded-lg bg-brand-800 hover:bg-brand-700 text-white text-base font-semibold 2xl:w-[336px] xl:w-[336px] min-w-[160px] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg width={20} height={20} viewBox="0 0 21 20" fill="none" aria-hidden>
                  <path d="M6.333 2.5v2.833c0 .467 0 .7.091.879a.833.833 0 0 0 .364.364c.179.09.412.09.879.09h5.666c.467 0 .7 0 .879-.09a.833.833 0 0 0 .364-.364c.09-.179.09-.412.09-.879v-2M14.667 17.5v-5.333c0-.467 0-.7-.091-.879a.833.833 0 0 0-.364-.364c-.179-.09-.412-.09-.879-.09H7.667c-.467 0-.7 0-.879.09a.833.833 0 0 0-.364.364c-.09.179-.09.412-.09.879V17.5M18 7.771V13.5c0 1.4 0 2.1-.273 2.635a2.5 2.5 0 0 1-1.092 1.093C16.1 17.5 15.4 17.5 14 17.5H7c-1.4 0-2.1 0-2.635-.272a2.5 2.5 0 0 1-1.093-1.093C3 15.6 3 14.9 3 13.5v-7c0-1.4 0-2.1.272-2.635a2.5 2.5 0 0 1 1.093-1.093C4.9 2.5 5.6 2.5 7 2.5h5.729c.407 0 .611 0 .803.046.17.041.333.108.482.2.168.103.312.247.6.535l2.605 2.605c.288.288.432.432.535.6.092.15.159.312.2.482.046.192.046.396.046.803Z" stroke="white" strokeWidth="1.667" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
      <Footer />
    </>
  );
}

export default AccountDetails
