import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { pageTitle } from '../common/StoreBrand';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { AccountShell } from '../common/Shells';
import { EmptyState, ErrorState, Skeleton, btnPrimary, btnSecondary, cardCls, inputCls, labelCls } from '../common/ui';
import { apiErrorMessage } from '../../config/apiClient';
import { KENYA_COUNTIES } from '../../config/shipping';
import { toast } from '../common/toast';
import {
  createAddress, deleteAddress, listAddresses, setDefaultAddress, streetLine, updateAddress,
  type AddressInput, type SavedAddress,
} from './addressApi';

const PRESET_LABELS = ['Home', 'Office'];
const PHONE = /^\+?[0-9 ]{9,15}$/; // same rule as the API and checkout

type FormState = AddressInput & { is_default: boolean };
type Errors = Partial<Record<keyof FormState, string>>;

function validate(f: FormState): Errors {
  const e: Errors = {};
  if (!f.label.trim()) e.label = 'Give this address a name, e.g. Home.';
  if (!f.full_name.trim()) e.full_name = 'Enter the recipient’s full name.';
  if (!PHONE.test(f.phone.trim())) e.phone = 'Enter a valid phone number, e.g. 0712 345 678.';
  if (!f.street.trim()) e.street = 'Enter the street address.';
  if (!f.city.trim()) e.city = 'Enter the city or town.';
  if (!f.county) e.county = 'Choose a county.';
  return e;
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label htmlFor={id} className={labelCls}>{label}</label>
      {children}
      {error ? <p id={`${id}-error`} className="text-sm text-[#D92D20]">{error}</p> : hint && <p className="text-sm text-[#475467]">{hint}</p>}
    </div>
  );
}

function AddressForm({ initial, isEdit, isOnly, onCancel, onSaved }: {
  initial: FormState;
  isEdit: boolean;
  /** The only address: it's the default whatever the checkbox says. */
  isOnly: boolean;
  onCancel: () => void;
  onSaved: (list: SavedAddress[]) => void;
}) {
  const [f, setF] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [customLabel, setCustomLabel] = useState(!PRESET_LABELS.includes(initial.label));
  const firstInput = useRef<HTMLInputElement>(null);
  useEffect(() => firstInput.current?.focus(), []);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setF((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const input = (k: keyof AddressInput) => ({
    id: `address-${k}`,
    value: f[k] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value),
    'aria-invalid': !!errors[k],
    'aria-describedby': errors[k] ? `address-${k}-error` : undefined,
    className: `${inputCls} ${errors[k] ? '!border-[#FDA29B]' : ''}`,
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');
    const found = validate(f);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`address-${first}`)?.focus();
      return;
    }
    const body: AddressInput = {
      label: f.label.trim(), full_name: f.full_name.trim(), phone: f.phone.trim(),
      apartment: f.apartment.trim(), street: f.street.trim(), city: f.city.trim(),
      county: f.county, notes: f.notes.trim(), is_default: f.is_default,
    };
    setSaving(true);
    try {
      const list = isEdit && 'id' in initial
        ? await updateAddress((initial as FormState & { id: string }).id, body)
        : (await createAddress(body)).list;
      toast(isEdit ? 'Address updated' : 'Address added');
      onSaved(list);
    } catch (err) {
      setServerError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className={`${cardCls} p-6 flex flex-col gap-5 max-w-2xl mb-8`}>
      <h2 className="text-lg font-semibold text-[#101828]">{isEdit ? 'Edit address' : 'New address'}</h2>
      {serverError && <p role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">{serverError}</p>}

      <div className="flex flex-col gap-1.5">
        <span className={labelCls} id="address-label-group">Save as</span>
        <div role="radiogroup" aria-labelledby="address-label-group" className="flex flex-wrap gap-2">
          {[...PRESET_LABELS, 'Other'].map((lbl) => {
            const active = lbl === 'Other' ? customLabel : !customLabel && f.label === lbl;
            return (
              <button
                type="button" key={lbl} role="radio" aria-checked={active}
                onClick={() => {
                  if (lbl === 'Other') { setCustomLabel(true); set('label', PRESET_LABELS.includes(f.label) ? '' : f.label); setTimeout(() => document.getElementById('address-label')?.focus()); }
                  else { setCustomLabel(false); set('label', lbl); }
                }}
                className={`px-3 py-1.5 rounded-full border text-sm font-medium outline-none focus-visible:ring-4 focus-visible:ring-brand-100 ${active ? 'bg-brand-700 border-brand-700 text-white' : 'border-[#d0d5dd] text-[#344054] hover:bg-[#F9FAFB]'}`}
              >
                {lbl}
              </button>
            );
          })}
        </div>
        {customLabel && (
          <input {...input('label')} maxLength={30} placeholder="e.g. Mum’s place" className={`${inputCls} mt-1 max-w-xs ${errors.label ? '!border-[#FDA29B]' : ''}`} />
        )}
        {errors.label && <p id="address-label-error" className="text-sm text-[#D92D20]">{errors.label}</p>}
      </div>

      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
        <Field id="address-full_name" label="Recipient’s full name" error={errors.full_name}>
          <input ref={firstInput} {...input('full_name')} maxLength={200} autoComplete="name" />
        </Field>
        <Field id="address-phone" label="Phone number" error={errors.phone}>
          <input {...input('phone')} type="tel" inputMode="tel" maxLength={20} placeholder="0712 345 678" autoComplete="tel" />
        </Field>
      </div>
      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
        <Field id="address-street" label="Street address" error={errors.street}>
          <input {...input('street')} maxLength={255} placeholder="e.g. Kenyatta Avenue" autoComplete="address-line1" />
        </Field>
        <Field id="address-apartment" label="Apartment, building, floor (optional)" error={errors.apartment}>
          <input {...input('apartment')} maxLength={255} placeholder="e.g. Apt 4B, Rahimtulla Tower" autoComplete="address-line2" />
        </Field>
      </div>
      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
        <Field id="address-city" label="Town / City" error={errors.city}>
          <input {...input('city')} maxLength={100} autoComplete="address-level2" />
        </Field>
        <Field id="address-county" label="County" error={errors.county}>
          <select
            id="address-county" value={f.county} onChange={(e) => set('county', e.target.value)}
            aria-invalid={!!errors.county} aria-describedby={errors.county ? 'address-county-error' : undefined}
            className={`${inputCls} appearance-auto ${errors.county ? '!border-[#FDA29B]' : ''}`}
          >
            <option value="" disabled>Select county</option>
            {KENYA_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <Field id="address-notes" label="Delivery instructions (optional)" error={errors.notes} hint="Shown to the rider, e.g. “Gate B, call on arrival”.">
        <textarea {...input('notes')} maxLength={300} rows={2} className={`${inputCls} resize-y`} />
      </Field>

      <label className="flex items-center gap-2 text-sm text-[#344054]">
        <input
          type="checkbox" className="accent-brand-700 w-4 h-4"
          checked={isOnly || f.is_default} disabled={isOnly || (isEdit && initial.is_default)}
          onChange={(e) => set('is_default', e.target.checked)}
        />
        Use as my default delivery address
        {(isOnly || (isEdit && initial.is_default)) && <span className="text-[#667085]">(to change it, set another address as default)</span>}
      </label>

      <div className="flex gap-3 justify-end">
        <button type="button" className={btnSecondary} onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className={btnPrimary} disabled={saving}>{saving ? 'Saving…' : 'Save address'}</button>
      </div>
    </form>
  );
}

/** /account/addresses — the shopper's saved delivery addresses, used to fill in checkout. */
export function Addresses() {
  const user = useSelector((s: RootState) => s.auth.user);
  const [list, setList] = useState<SavedAddress[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState<(FormState & { id?: string }) | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoadError('');
    listAddresses().then(setList).catch((err) => setLoadError(apiErrorMessage(err)));
  }, []);
  useEffect(() => {
    document.title = pageTitle('Addresses');
    load();
  }, [load]);

  const startNew = () => {
    const name = 'first_name' in user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : '';
    setEditing({
      label: list?.some((a) => a.label === 'Home') ? 'Office' : 'Home',
      full_name: name, phone: 'phone_number' in user ? user.phone_number ?? '' : '',
      apartment: '', street: '', city: '', county: '', notes: '', is_default: false,
    });
  };

  const run = async (id: string, action: () => Promise<SavedAddress[]>, done: string) => {
    setBusyId(id);
    try {
      setList(await action());
      toast(done);
    } catch (err) {
      toast(apiErrorMessage(err));
      load();
    } finally {
      setBusyId(null);
    }
  };

  const remove = (a: SavedAddress) => {
    const others = (list?.length ?? 0) > 1;
    const msg = a.is_default && others
      ? `Delete “${a.label}”? Your most recently added address will become the default.`
      : `Delete “${a.label}”? This can’t be undone.`;
    if (window.confirm(msg)) void run(a.id, () => deleteAddress(a.id), 'Address deleted');
  };

  const atLimit = (list?.length ?? 0) >= 20;

  return (
    <AccountShell
      page="Addresses"
      title="Address book"
      action={!editing && list && (
        <button className={btnPrimary} onClick={startNew} disabled={atLimit} title={atLimit ? 'You can save up to 20 addresses' : undefined}>
          + Add new address
        </button>
      )}
    >
      {editing ? (
        <AddressForm
          key={editing.id ?? 'new'}
          initial={editing}
          isEdit={!!editing.id}
          isOnly={!editing.id ? (list?.length ?? 0) === 0 : list?.length === 1}
          onCancel={() => setEditing(null)}
          onSaved={(next) => { setList(next); setEditing(null); }}
        />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : !list ? (
        <div className="grid gap-4 pb-8 grid-cols-[repeat(auto-fill,minmax(280px,1fr))]" aria-busy="true" aria-label="Loading addresses">
          {[0, 1].map((i) => (
            <div key={i} className={`${cardCls} p-5 flex flex-col gap-2`}>
              <Skeleton className="h-5 w-24" /><Skeleton className="h-4 w-40" /><Skeleton className="h-4 w-56" /><Skeleton className="h-4 w-32" />
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center pb-8">
          <EmptyState icon={<span aria-hidden>📍</span>} title="No saved addresses" message="Add an address and we’ll fill it in for you at checkout." />
          <button className={btnPrimary} onClick={startNew}>+ Add your first address</button>
        </div>
      ) : (
        <div className="grid gap-4 pb-8 grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
          {list.map((a) => (
            <article
              key={a.id}
              aria-label={`${a.label}${a.is_default ? ' (default)' : ''}`}
              className={`${cardCls} p-5 flex flex-col gap-1 text-sm text-[#475467] ${a.is_default ? 'border-brand-700 ring-1 ring-brand-700' : ''} ${busyId === a.id ? 'opacity-60' : ''}`}
            >
              <div className="flex items-center gap-2 mb-2">
                <h2 className="text-base font-semibold text-[#101828] truncate">{a.label}</h2>
                {a.is_default && <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-medium">Default</span>}
              </div>
              <p className="font-medium text-[#101828]">{a.full_name}</p>
              <p>{streetLine(a)}</p>
              <p>{a.city}, {a.county} County</p>
              <p>{a.phone}</p>
              {a.notes && <p className="mt-1 italic text-[#667085]">“{a.notes}”</p>}
              <div className="flex gap-4 mt-auto pt-3 border-t border-[#EAECF0]">
                <button
                  className="font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-50"
                  disabled={busyId !== null}
                  onClick={() => setEditing({ ...a })}
                  aria-label={`Edit ${a.label}`}
                >
                  Edit
                </button>
                {!a.is_default && (
                  <button
                    className="font-semibold text-[#475467] hover:text-[#101828] disabled:opacity-50"
                    disabled={busyId !== null}
                    onClick={() => run(a.id, () => setDefaultAddress(a.id), `${a.label} is now your default address`)}
                  >
                    Set as default
                  </button>
                )}
                <button
                  className="font-semibold text-[#B42318] hover:text-[#912018] ml-auto disabled:opacity-50"
                  disabled={busyId !== null}
                  onClick={() => remove(a)}
                  aria-label={`Delete ${a.label}`}
                >
                  {busyId === a.id ? 'Working…' : 'Delete'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
