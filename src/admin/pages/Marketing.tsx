import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, ImagePlus, Pencil, Plus, Shuffle, Trash2, Zap, Eye } from 'lucide-react';
import { useAdmin } from '../auth';
import { ksh } from '../data';
import { apiErrorMessage } from '../../config/apiClient';
import { catalogApi, useCategories, useProducts } from '../catalog';
import { HomeBanner, HomeSection, HomepageAdmin, HomepageConfig, homepageApi, kenyaToday } from '../homepage';
import { Voucher, VoucherInput, VoucherScope, VoucherState, VoucherType, vouchersApi } from '../vouchers';
import { FlashDeal, FlashDealInput, fromKenyaLocal, flashDealsApi, kenyaLocal, stateAt } from '../flashDeals';
import { LoadState } from './Products';
import { Badge, Card, Drawer, EmptyRows, Field, Modal, PageHeader, SearchInput, Table, Tabs, Toggle, btn, input, td, th, useToasts } from '../ui';
import { currencySymbol } from '../../config/store';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// =====================================================================
// Vouchers
// =====================================================================
const voucherTone: Record<VoucherState, 'green' | 'brand' | 'gray' | 'amber'> = { live: 'green', scheduled: 'brand', expired: 'gray', used_up: 'amber', disabled: 'gray' };
const voucherLabel: Record<VoucherState, string> = { live: 'Live', scheduled: 'Scheduled', expired: 'Expired', used_up: 'Used up', disabled: 'Disabled' };

/** YYYY-MM-DD in Kenya time, `days` from today. */
const kenyaDate = (days = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + days * 86_400_000));
const prettyDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

interface VoucherDraft {
  id?: number;
  code: string;
  type: VoucherType;
  value: string;
  maxDiscount: string;
  minSpend: string;
  startsOn: string;
  endsOn: string;
  usageLimit: string;
  perCustomer: string;
  scope: VoucherScope;
  categoryIds: number[];
  customerEmail: string;
  note: string;
  active: boolean;
}

const newDraft = (): VoucherDraft => ({
  code: '', type: 'percent', value: '10', maxDiscount: '', minSpend: '0', startsOn: kenyaDate(), endsOn: kenyaDate(30),
  usageLimit: '', perCustomer: '1', scope: 'all', categoryIds: [], customerEmail: '', note: '', active: true,
});

const toDraft = (v: Voucher): VoucherDraft => ({
  id: v.id, code: v.code, type: v.type, value: String(v.value), maxDiscount: v.maxDiscount === null ? '' : String(v.maxDiscount),
  minSpend: String(v.minSpend), startsOn: v.startsOn, endsOn: v.endsOn, usageLimit: v.usageLimit === null ? '' : String(v.usageLimit),
  perCustomer: v.perCustomer === null ? '' : String(v.perCustomer), scope: v.scope, categoryIds: [...v.categoryIds],
  customerEmail: v.customerEmail ?? '', note: v.note, active: v.active,
});

const intOrNull = (s: string) => (s.trim() === '' ? null : Math.floor(Number(s)));

function previewText(d: VoucherDraft, categoryNames: string[]) {
  const value = Number(d.value) || 0;
  const what = d.type === 'percent'
    ? `${value}% off${d.maxDiscount ? ` (up to ${ksh(Number(d.maxDiscount))})` : ''}`
    : d.type === 'fixed' ? `${ksh(value)} off` : 'Free shipping';
  const who = d.scope === 'all' ? 'all products'
    : d.scope === 'categories' ? (categoryNames.length ? categoryNames.join(', ') : 'chosen categories')
    : d.scope === 'new_customers' ? 'a customer’s first order' : (d.customerEmail || 'one customer');
  const min = Number(d.minSpend) ? ` on orders over ${ksh(Number(d.minSpend))}` : '';
  return `${what}${min} · ${who} · ${d.startsOn ? prettyDate(d.startsOn) : '…'} – ${d.endsOn ? prettyDate(d.endsOn) : '…'}`;
}

export function Vouchers() {
  const { can } = useAdmin();
  const editable = can('marketing', 'edit');
  const { categories } = useCategories();
  const { notify, failMessage, toasts } = useToasts();

  const [list, setList] = useState<Voucher[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'all' | 'live' | 'scheduled' | 'ended'>('all');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<VoucherDraft | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Voucher | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = () => {
    setLoading(true);
    setLoadError(null);
    vouchersApi.list().then(setList).catch((e) => setLoadError(apiErrorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const all = list ?? [];
  const ended = (v: Voucher) => v.state === 'expired' || v.state === 'used_up' || v.state === 'disabled';
  const rows = all.filter((v) =>
    (tab === 'all' || (tab === 'ended' ? ended(v) : v.state === tab)) &&
    (!q || `${v.code} ${v.appliesTo} ${v.note}`.toLowerCase().includes(q.toLowerCase())));
  const count = (s: VoucherState) => all.filter((v) => v.state === s).length;
  const replace = (v: Voucher) => setList((l) => (l ?? []).map((x) => (x.id === v.id ? v : x)));

  const toggle = async (v: Voucher, active: boolean) => {
    setBusyId(v.id);
    try {
      replace(await vouchersApi.update(v.id, { active }));
      notify(active ? `${v.code} enabled` : `${v.code} disabled — customers can no longer use it`);
    } catch (e) {
      failMessage(apiErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const code = draft.code.trim().toUpperCase();
    // Quick checks here; the server checks everything again.
    if (!/^[A-Z0-9-]{4,20}$/.test(code)) return setError('Code must be 4–20 letters, numbers or dashes.');
    if (all.some((v) => v.code === code && v.id !== draft.id)) return setError('This code already exists.');
    const value = Number(draft.value);
    if (draft.type === 'percent' && !(value >= 1 && value <= 90)) return setError('Percentage must be between 1 and 90.');
    if (draft.type === 'fixed' && !(value > 0)) return setError('Enter an amount greater than 0.');
    if (!draft.startsOn || !draft.endsOn) return setError('Choose start and end dates.');
    if (draft.endsOn < draft.startsOn) return setError('End date must be on or after the start date.');
    if (draft.scope === 'categories' && !draft.categoryIds.length) return setError('Choose at least one category.');
    if (draft.scope === 'customer' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.customerEmail.trim())) return setError('Enter the customer’s email address.');

    const body: VoucherInput = {
      code,
      type: draft.type,
      value: draft.type === 'shipping' ? 0 : value,
      maxDiscount: draft.type === 'percent' && draft.maxDiscount ? Number(draft.maxDiscount) : null,
      minSpend: Number(draft.minSpend) || 0,
      startsOn: draft.startsOn,
      endsOn: draft.endsOn,
      usageLimit: intOrNull(draft.usageLimit),
      perCustomer: draft.scope === 'new_customers' ? 1 : intOrNull(draft.perCustomer),
      scope: draft.scope,
      categoryIds: draft.scope === 'categories' ? draft.categoryIds : [],
      customerEmail: draft.scope === 'customer' ? draft.customerEmail.trim() : null,
      note: draft.note.trim(),
      active: draft.active,
    };
    setSaving(true);
    setError('');
    try {
      if (draft.id) {
        replace(await vouchersApi.update(draft.id, body));
        notify(`Voucher ${code} updated`);
      } else {
        const created = await vouchersApi.create(body);
        setList((l) => [created, ...(l ?? [])]);
        notify(`Voucher ${code} created`);
      }
      setDraft(null);
    } catch (ex) {
      setError(apiErrorMessage(ex));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusyId(toDelete.id);
    try {
      await vouchersApi.remove(toDelete.id);
      setList((l) => (l ?? []).filter((x) => x.id !== toDelete.id));
      notify(`Voucher ${toDelete.code} deleted`);
      setToDelete(null);
    } catch (e) {
      failMessage(apiErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const generate = () => draft && setDraft({ ...draft, code: 'BS-' + Math.random().toString(36).slice(2, 8).toUpperCase() });
  const draftCategoryNames = draft ? categories.filter((c) => draft.categoryIds.includes(c.id)).map((c) => c.name) : [];
  const editing = draft?.id ? all.find((v) => v.id === draft.id) : undefined;

  return (
    <>
      <PageHeader
        title="Vouchers"
        description="Discount codes customers enter at checkout."
        actions={editable && <button className={btn.primary} onClick={() => { setError(''); setDraft(newDraft()); }}><Plus size={16} /> Create voucher</button>}
      />
      <Card padded={false}>
        <div className="px-4 pt-4">
          <Tabs value={tab} onChange={setTab} tabs={[
            { value: 'all', label: 'All', count: all.length },
            { value: 'live', label: 'Live', count: count('live') },
            { value: 'scheduled', label: 'Scheduled', count: count('scheduled') },
            { value: 'ended', label: 'Ended', count: all.filter(ended).length },
          ]} />
        </div>
        <div className="p-4"><SearchInput value={q} onChange={setQ} placeholder="Search codes" /></div>
        {!list ? (
          <LoadState loading={loading} error={loadError} onRetry={load} />
        ) : (
          <Table
            head={<><th className={th}>Code</th><th className={th}>Discount</th><th className={th}>Applies to</th><th className={th}>Valid</th><th className={th}>Usage</th><th className={th}>Status</th>{editable && <th className={th} />}</>}
            empty={rows.length === 0 && (
              <EmptyRows
                title={q || tab !== 'all' ? 'No vouchers match' : 'No vouchers yet'}
                message={q || tab !== 'all' ? 'Try another tab or search.' : 'Create a voucher to reward or attract customers.'}
                action={editable && !q && tab === 'all' ? <button className={btn.primary} onClick={() => { setError(''); setDraft(newDraft()); }}><Plus size={16} /> Create voucher</button> : undefined}
              />
            )}
          >
            {rows.map((v) => {
              const pct = v.usageLimit ? Math.min(100, (v.usedCount / v.usageLimit) * 100) : 0;
              return (
                <tr key={v.id} className="hover:bg-[#F9FAFB]">
                  <td className={td}>
                    <span className="inline-flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#101828] px-2 py-1 rounded-md bg-[#F2F4F7] border border-dashed border-[#D0D5DD]">{v.code}</span>
                      <button className="text-[#98A2B3] hover:text-[#475467]" aria-label={`Copy ${v.code}`} onClick={() => { navigator.clipboard?.writeText(v.code).then(() => notify('Code copied'), () => failMessage('Couldn’t copy — select the code instead')); }}><Copy size={14} /></button>
                    </span>
                    {v.note && <p className="mt-1 text-xs text-[#667085] max-w-[180px] truncate" title={v.note}>{v.note}</p>}
                  </td>
                  <td className={td + ' whitespace-nowrap'}><p className="font-medium text-[#101828]">{v.description}</p><p className="text-xs">{v.minSpend ? `Min. spend ${ksh(v.minSpend)}` : 'No minimum'}</p></td>
                  <td className={td}><span className="block max-w-[200px]">{v.appliesTo}</span>{v.perCustomer !== null && <span className="block text-xs text-[#667085]">{v.perCustomer === 1 ? 'Once per customer' : `${v.perCustomer}× per customer`}</span>}</td>
                  <td className={td + ' whitespace-nowrap text-xs'}>{prettyDate(v.startsOn)} → {prettyDate(v.endsOn)}</td>
                  <td className={td + ' min-w-[140px]'}>
                    <p className="text-xs text-[#344054] tabular-nums">{v.usedCount.toLocaleString()} {v.usageLimit ? `/ ${v.usageLimit.toLocaleString()}` : 'used · no limit'}</p>
                    {v.usageLimit !== null && <div className="mt-1 h-1.5 rounded-full bg-[#F2F4F7]"><div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} /></div>}
                  </td>
                  <td className={td}><Badge tone={voucherTone[v.state]}>{voucherLabel[v.state]}</Badge></td>
                  {editable && (
                    <td className={td + ' text-right whitespace-nowrap'}>
                      <span className="inline-flex items-center gap-1">
                        <Toggle label={`${v.code} active`} checked={v.active} disabled={busyId === v.id} onChange={(a) => toggle(v, a)} />
                        <button className={btn.icon} aria-label={`Edit ${v.code}`} onClick={() => { setError(''); setDraft(toDraft(v)); }}><Pencil size={16} /></button>
                        <button className={btn.icon + ' hover:text-[#B42318]'} aria-label={`Delete ${v.code}`} onClick={() => setToDelete(v)}><Trash2 size={16} /></button>
                      </span>
                    </td>
                  )}
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <Drawer
        open={!!draft}
        onClose={() => !saving && setDraft(null)}
        title={draft?.id ? `Edit ${editing?.code ?? draft.code}` : 'Create voucher'}
        footer={<><button className={btn.secondary} onClick={() => setDraft(null)} disabled={saving}>Cancel</button><button className={btn.primary} type="submit" form="voucher-form" disabled={saving}>{saving ? 'Saving…' : 'Save voucher'}</button></>}
      >
        {draft && (
          <form id="voucher-form" onSubmit={save} noValidate className="flex flex-col gap-5">
            {error && <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{error}</div>}
            {editing && editing.usedCount > 0 && (
              <p className="rounded-lg bg-[#FFFAEB] px-3 py-2 text-xs text-[#B54708]">Used {editing.usedCount.toLocaleString()} times. Changes apply to future orders only.</p>
            )}
            <Field label="Code" hint="Customers type this at checkout">
              <div className="flex gap-2">
                <input className={input + ' font-mono uppercase'} value={draft.code} maxLength={20} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} autoFocus={!draft.id} />
                <button type="button" className={btn.secondary} onClick={generate}><Shuffle size={16} /> Generate</button>
              </div>
            </Field>
            <div className="grid grid-cols-3 rounded-lg border border-[#D0D5DD] overflow-hidden text-sm font-semibold" role="radiogroup" aria-label="Discount type">
              {([['percent', '% off'], ['fixed', `${currencySymbol()} off`], ['shipping', 'Free shipping']] as [VoucherType, string][]).map(([t, l], i) => (
                <button key={t} type="button" role="radio" aria-checked={draft.type === t} onClick={() => setDraft({ ...draft, type: t })} className={`h-10 ${i ? 'border-l border-[#D0D5DD]' : ''} ${draft.type === t ? 'bg-brand-50 text-brand-700' : 'bg-white text-[#344054]'}`}>{l}</button>
              ))}
            </div>
            {draft.type !== 'shipping' && (
              <div className="grid grid-cols-2 gap-3">
                <Field label={draft.type === 'percent' ? 'Percentage off' : `Amount off (${currencySymbol()})`}><input className={input} type="number" min={1} max={draft.type === 'percent' ? 90 : undefined} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} /></Field>
                {draft.type === 'percent' && <Field label={`Max discount (${currencySymbol()})`} hint="Empty = no cap"><input className={input} type="number" min={1} value={draft.maxDiscount} onChange={(e) => setDraft({ ...draft, maxDiscount: e.target.value })} /></Field>}
              </div>
            )}
            <Field label={`Minimum spend (${currencySymbol()})`} hint={draft.scope === 'categories' ? 'On items in the chosen categories. 0 for no minimum.' : '0 for no minimum'}><input className={input} type="number" min={0} value={draft.minSpend} onChange={(e) => setDraft({ ...draft, minSpend: e.target.value })} /></Field>
            <Field label="Who can use it">
              <select className={input} value={draft.scope} onChange={(e) => setDraft({ ...draft, scope: e.target.value as VoucherScope })}>
                <option value="all">Everyone, on all products</option>
                <option value="categories">Everyone, on products in chosen categories</option>
                <option value="new_customers">New customers (first order, signed in)</option>
                <option value="customer">One specific customer</option>
              </select>
            </Field>
            {draft.scope === 'categories' && (
              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-medium text-[#344054] mb-2">Categories <span className="font-normal text-[#667085]">({draft.categoryIds.length} chosen)</span></legend>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto rounded-lg border border-[#EAECF0] p-3">
                  {categories.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm text-[#344054]">
                      <input type="checkbox" className="w-4 h-4 accent-brand-700" checked={draft.categoryIds.includes(c.id)} onChange={(e) => setDraft({ ...draft, categoryIds: e.target.checked ? [...draft.categoryIds, c.id] : draft.categoryIds.filter((x) => x !== c.id) })} />
                      {c.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {draft.scope === 'customer' && (
              <Field label="Customer’s email" hint="They must be signed in with this email to use the code">
                <input className={input} type="email" value={draft.customerEmail} onChange={(e) => setDraft({ ...draft, customerEmail: e.target.value })} placeholder="customer@example.com" />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts"><input className={input} type="date" value={draft.startsOn} onChange={(e) => setDraft({ ...draft, startsOn: e.target.value })} /></Field>
              <Field label="Ends" hint="Last day it works"><input className={input} type="date" min={draft.startsOn} value={draft.endsOn} onChange={(e) => setDraft({ ...draft, endsOn: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Total uses" hint="Empty = unlimited"><input className={input} type="number" min={1} value={draft.usageLimit} onChange={(e) => setDraft({ ...draft, usageLimit: e.target.value })} /></Field>
              <Field label="Uses per customer" hint={draft.scope === 'new_customers' ? 'Always once for first-order codes' : 'Empty = unlimited'}>
                <input className={input} type="number" min={1} value={draft.scope === 'new_customers' ? '1' : draft.perCustomer} disabled={draft.scope === 'new_customers'} onChange={(e) => setDraft({ ...draft, perCustomer: e.target.value })} />
              </Field>
            </div>
            <Field label="Internal note" hint="Only staff see this, e.g. “Refund credit for RF-3019”"><input className={input} value={draft.note} maxLength={200} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></Field>
            <label className="flex items-center justify-between gap-3 text-sm text-[#344054]">
              <span>Active<span className="block text-xs text-[#667085]">Turn off to pause the code without deleting it.</span></span>
              <Toggle label="Active" checked={draft.active} onChange={(a) => setDraft({ ...draft, active: a })} />
            </label>
            <div className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-900"><b>Preview:</b> {previewText(draft, draftCategoryNames)}</div>
          </form>
        )}
      </Drawer>
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={`Delete voucher ${toDelete?.code}?`}
        description={toDelete?.state === 'live' ? 'This voucher is live. Customers will no longer be able to use it at checkout. To pause it instead, switch it off.' : 'This can’t be undone. Orders that already used it keep their discount.'}
        footer={<><button className={btn.secondary} onClick={() => setToDelete(null)}>Cancel</button><button className={btn.danger} disabled={busyId === toDelete?.id} onClick={remove}>Delete voucher</button></>}
      >
        {toDelete && <p className="text-sm text-[#475467]">Used {toDelete.usedCount.toLocaleString()} time{toDelete.usedCount === 1 ? '' : 's'} · {toDelete.description}</p>}
      </Modal>
      {toasts}
    </>
  );
}

// =====================================================================
// Flash deals
// =====================================================================
/** Re-renders every second; returns the current time. */
function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

const formatLeft = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86_400), h = Math.floor((total % 86_400) / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  const hms = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return d ? `${d}d ${hms}` : hms;
};
const fmtWhen = (local: string) => local.replace('T', ' ');
const dealTone = { live: 'green', scheduled: 'brand', ended: 'gray' } as const;

interface DealDraftItem { productId: number; discountPercent: number; unitsCap: number; unitsSold: number }
interface DealDraft { id: number; title: string; startsLocal: string; endsLocal: string; items: DealDraftItem[] }

function DealCard({ deal, now, editable, onEdit, onDuplicate, onDelete }: {
  deal: FlashDeal; now: number; editable: boolean; onEdit: () => void; onDuplicate: () => void; onDelete: () => void;
}) {
  const st = stateAt(deal, now);
  const left = formatLeft((st === 'scheduled' ? Date.parse(deal.startsAt) : Date.parse(deal.endsAt)) - now);
  return (
    <Card
      title={<span className="flex items-center gap-2"><Zap size={18} className="text-accent-500" />{deal.title}</span>}
      description={`${fmtWhen(deal.startsLocal)} → ${fmtWhen(deal.endsLocal)} (Kenya time)`}
      actions={
        <div className="flex items-center gap-2">
          <Badge tone={dealTone[st]}>{cap(st)}</Badge>
          {editable && st !== 'ended' && <button type="button" className={btn.icon} onClick={onEdit} aria-label={`Edit ${deal.title}`} title="Edit"><Pencil size={16} /></button>}
          {editable && <button type="button" className={btn.icon} onClick={onDuplicate} aria-label={`Duplicate ${deal.title}`} title={st === 'ended' ? 'Run again' : 'Duplicate'}><Copy size={16} /></button>}
          {editable && <button type="button" className={btn.icon + ' hover:text-[#B42318]'} onClick={onDelete} aria-label={`Delete ${deal.title}`} title="Delete"><Trash2 size={16} /></button>}
        </div>
      }
      padded={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#F9FAFB] border-b border-[#EAECF0] text-sm">
        {st === 'ended'
          ? <span className="text-[#475467]">Ended</span>
          : <span className="text-[#475467]">{st === 'live' ? 'Ends in' : 'Starts in'} <b className="font-mono text-[#101828] tabular-nums">{left}</b></span>}
        <span className="text-[#475467]">{deal.unitsSold} / {deal.unitsCap} sold</span>
      </div>
      <ul className="divide-y divide-[#EAECF0]">
        {deal.items.map((i) => (
          <li key={i.productId} className="flex items-center gap-3 px-5 py-3">
            {i.image
              ? <img src={i.image} alt="" className="w-10 h-10 rounded-lg object-contain bg-[#F9FAFB] border border-[#EAECF0]" />
              : <span className="w-10 h-10 rounded-lg bg-[#F2F4F7] border border-[#EAECF0]" />}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#101828] truncate">{i.name}</p>
              <p className="text-xs text-[#475467]">
                <span className="line-through">{ksh(i.price)}</span> → <b className="text-[#101828]">{ksh(i.dealPrice)}</b>
                {i.productStatus !== 'active' && <span className="ml-2 text-[#B54708]">· product is {i.productStatus}, hidden from the deal</span>}
                {st !== 'ended' && i.productStatus === 'active' && i.stock === 0 && <span className="ml-2 text-[#B42318]">· out of stock</span>}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-accent-500 text-white text-xs font-semibold">-{i.discountPercent}%</span>
            <div className="w-24">
              <div className="h-1.5 rounded-full bg-[#F2F4F7]"><div className="h-full rounded-full bg-accent-500" style={{ width: `${Math.min(100, (i.unitsSold / Math.max(1, i.unitsCap)) * 100)}%` }} /></div>
              <p className="mt-1 text-[11px] text-[#667085] text-right tabular-nums">{i.unitsSold}/{i.unitsCap}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function FlashDeals() {
  const { can } = useAdmin();
  const editable = can('marketing', 'edit');
  const now = useNow();
  const { products } = useProducts();
  const { notify, failMessage, toasts } = useToasts();

  const [deals, setDeals] = useState<FlashDeal[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DealDraft | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pick, setPick] = useState('');
  const [toDelete, setToDelete] = useState<FlashDeal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    setLoading(true);
    setLoadError(null);
    flashDealsApi.list().then(setDeals).catch((e) => setLoadError(apiErrorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const list = deals ?? [];
  const order = { live: 0, scheduled: 1, ended: 2 };
  const sorted = [...list].sort((a, b) => order[stateAt(a, now)] - order[stateAt(b, now)] || a.startsAt.localeCompare(b.startsAt));
  const productById = (id: number) => products.find((x) => x.id === id);

  const openDraft = (d: DealDraft) => { setDraft(d); setPick(''); setSubmitted(false); setSaveError(''); };
  const newDeal = () => {
    // Default: tomorrow 00:00 → 23:59, Kenya time.
    const tomorrow = kenyaLocal(Date.now() + 86_400_000).slice(0, 10);
    openDraft({ id: 0, title: '', startsLocal: `${tomorrow}T00:00`, endsLocal: `${tomorrow}T23:59`, items: [] });
  };
  const duplicate = (d: FlashDeal) => {
    // Same length as the original; starts right after it ends, or tomorrow if it has already ended.
    const len = Date.parse(d.endsAt) - Date.parse(d.startsAt);
    const ended = stateAt(d, Date.now()) === 'ended';
    const startMs = ended ? fromKenyaLocal(`${kenyaLocal(Date.now() + 86_400_000).slice(0, 10)}T00:00`) : Date.parse(d.endsAt) + 60_000;
    openDraft({
      id: 0,
      title: `${d.title} (copy)`.slice(0, 80),
      startsLocal: kenyaLocal(startMs),
      endsLocal: kenyaLocal(startMs + len),
      items: d.items.filter((i) => productById(i.productId)).map((i) => ({ productId: i.productId, discountPercent: i.discountPercent, unitsCap: Math.min(i.unitsCap, Math.max(1, productById(i.productId)?.stock ?? 1)), unitsSold: 0 })),
    });
  };
  const edit = (d: FlashDeal) =>
    openDraft({ id: d.id, title: d.title, startsLocal: d.startsLocal, endsLocal: d.endsLocal, items: d.items.map((i) => ({ productId: i.productId, discountPercent: i.discountPercent, unitsCap: i.unitsCap, unitsSold: i.unitsSold })) });

  // ---- validation (the server checks everything again) ----
  const errors: Record<string, string> = {};
  if (draft) {
    if (!draft.title.trim()) errors.title = 'Give the deal a name.';
    const s = fromKenyaLocal(draft.startsLocal), e = fromKenyaLocal(draft.endsLocal);
    if (!draft.startsLocal || !draft.endsLocal || Number.isNaN(s) || Number.isNaN(e)) errors.ends = 'Set both start and end.';
    else if (e <= s) errors.ends = 'Must be after the start.';
    else if (e <= Date.now()) errors.ends = 'This time has already passed.';
    if (!draft.items.length) errors.items = 'Add at least one product.';
    draft.items.forEach((i) => {
      const k = `item-${i.productId}`;
      const p = productById(i.productId);
      if (!p) errors[k] = 'This product no longer exists — remove it.';
      else if (!Number.isInteger(i.discountPercent) || i.discountPercent < 1 || i.discountPercent > 90) errors[k] = 'Discount must be a whole number, 1–90%.';
      else if (!Number.isInteger(i.unitsCap) || i.unitsCap < 1) errors[k] = 'Units must be a whole number, at least 1.';
      else if (i.unitsCap < i.unitsSold) errors[k] = `${i.unitsSold} already sold — units can’t be lower.`;
      else if (i.unitsCap - i.unitsSold > p.stock) errors[k] = `Only ${p.stock} in stock.`;
      else if (!Number.isNaN(s) && !Number.isNaN(e)) {
        const clash = list.find((d) => d.id !== draft.id && Date.parse(d.startsAt) < e && Date.parse(d.endsAt) > s && d.items.some((x) => x.productId === i.productId));
        if (clash) errors[k] = `Already in “${clash.title}” at the same time.`;
      }
    });
  }
  const valid = Object.keys(errors).length === 0;
  // Field-level problems show as you type; "missing" ones only after a save attempt.
  const showErr = (k: string) => (submitted || k.startsWith('item-') || k === 'ends' ? errors[k] : undefined);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setSaveError('');
    if (!draft || !valid) return;
    const body: FlashDealInput = {
      title: draft.title.trim(),
      startsLocal: draft.startsLocal,
      endsLocal: draft.endsLocal,
      items: draft.items.map(({ productId, discountPercent, unitsCap }) => ({ productId, discountPercent, unitsCap })),
    };
    setSaving(true);
    try {
      const saved = draft.id ? await flashDealsApi.update(draft.id, body) : await flashDealsApi.create(body);
      setDeals((l) => (draft.id ? (l ?? []).map((d) => (d.id === saved.id ? saved : d)) : [...(l ?? []), saved]));
      notify(draft.id ? 'Flash deal updated' : saved.state === 'live' ? 'Flash deal is now live' : 'Flash deal scheduled');
      setDraft(null);
    } catch (ex) {
      setSaveError(apiErrorMessage(ex));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await flashDealsApi.remove(toDelete.id);
      setDeals((l) => (l ?? []).filter((x) => x.id !== toDelete.id));
      notify(`“${toDelete.title}” deleted`);
      setToDelete(null);
    } catch (e) {
      failMessage(apiErrorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  const addPicked = () => {
    if (!draft || !pick) return;
    const p = productById(Number(pick));
    if (!p) return;
    setDraft({ ...draft, items: [...draft.items, { productId: p.id, discountPercent: 15, unitsCap: Math.max(1, Math.min(20, p.stock)), unitsSold: 0 }] });
    setPick('');
  };

  const available = draft ? products.filter((p) => p.status === 'active' && p.stock > 0 && !p.hasVariants && !draft.items.some((i) => i.productId === p.id)) : [];
  const newButton = <button type="button" className={btn.primary} onClick={newDeal}><Plus size={16} /> New flash deal</button>;

  return (
    <>
      <PageHeader title="Flash deals" description="Time-limited discounts. Live deals power the homepage “Hot Deals Today” countdown. Times are Kenya time." actions={editable && newButton} />
      {!deals ? (
        <Card padded={false}><LoadState loading={loading} error={loadError} onRetry={load} /></Card>
      ) : sorted.length === 0 ? (
        <Card><EmptyRows title="No flash deals yet" message="Create a time-limited discount to feature on the homepage." action={editable ? newButton : undefined} /></Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 wide:grid-cols-2">
          {sorted.map((d) => (
            <DealCard key={d.id} deal={d} now={now} editable={editable} onEdit={() => edit(d)} onDuplicate={() => duplicate(d)} onDelete={() => setToDelete(d)} />
          ))}
        </div>
      )}

      <Modal
        open={!!draft}
        onClose={() => !saving && setDraft(null)}
        width="max-w-2xl"
        title={draft?.id ? 'Edit flash deal' : 'New flash deal'}
        footer={<><button type="button" className={btn.secondary} onClick={() => setDraft(null)} disabled={saving}>Cancel</button><button className={btn.primary} type="submit" form="deal-form" disabled={saving}>{saving ? 'Saving…' : 'Save deal'}</button></>}
      >
        {draft && (
          <form id="deal-form" onSubmit={save} noValidate className="flex flex-col gap-5">
            {saveError && <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{saveError}</div>}
            <Field label="Deal name" required error={showErr('title')}>
              <input className={input} value={draft.title} maxLength={80} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Weekend Tech Blast" autoFocus />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts (Kenya time)" required><input className={input} type="datetime-local" value={draft.startsLocal} onChange={(e) => setDraft({ ...draft, startsLocal: e.target.value })} /></Field>
              <Field label="Ends (Kenya time)" required error={showErr('ends')}><input className={input} type="datetime-local" value={draft.endsLocal} min={draft.startsLocal} onChange={(e) => setDraft({ ...draft, endsLocal: e.target.value })} /></Field>
            </div>
            <div className="flex gap-2">
              <select className={input} value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Product to add">
                <option value="">{available.length ? 'Add a product…' : 'No more in-stock active products'}</option>
                {available.map((p) => <option key={p.id} value={p.id}>{p.name} · {ksh(p.salePrice ?? p.price)} · {p.stock} in stock</option>)}
              </select>
              <button type="button" className={btn.secondary} disabled={!pick} onClick={addPicked}><Plus size={16} /> Add</button>
            </div>
            {draft.items.length === 0 ? (
              <p className={`text-sm ${submitted ? 'text-[#D92D20]' : 'text-[#667085]'}`}>Add at least one product. Only active, in-stock products without variants can be added.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-[#475467]"><tr><th className="py-2">Product</th><th className="py-2">Discount %</th><th className="py-2">Units for deal</th><th /></tr></thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {draft.items.map((i, k) => {
                    const p = productById(i.productId);
                    const upd = (patch: Partial<DealDraftItem>) => setDraft({ ...draft, items: draft.items.map((x, j) => (j === k ? { ...x, ...patch } : x)) });
                    const err = showErr(`item-${i.productId}`);
                    const price = p ? p.salePrice ?? p.price : 0;
                    const num = (v: string) => (v === '' ? NaN : Number(v));
                    return (
                      <tr key={i.productId} className="align-top">
                        <td className="py-2 pr-3">
                          <span className="line-clamp-1">{p?.name ?? 'Removed product'}</span>
                          {p && i.discountPercent >= 1 && i.discountPercent <= 90 && <span className="block text-[11px] text-[#667085]">{ksh(price)} → <b className="text-[#101828]">{ksh(Math.round(price * (1 - i.discountPercent / 100)))}</b></span>}
                          {i.unitsSold > 0 && <span className="block text-[11px] text-[#667085]">{i.unitsSold} sold so far</span>}
                          {err && <span className="block text-xs text-[#D92D20] mt-0.5">{err}</span>}
                        </td>
                        <td className="py-2 pr-3"><input className={input + ' h-9 w-20'} type="number" min={1} max={90} step={1} value={Number.isNaN(i.discountPercent) ? '' : i.discountPercent} onChange={(e) => upd({ discountPercent: num(e.target.value) })} aria-label={`Discount for ${p?.name ?? 'product'}`} /></td>
                        <td className="py-2 pr-3">
                          <input className={input + ' h-9 w-24'} type="number" min={Math.max(1, i.unitsSold)} step={1} value={Number.isNaN(i.unitsCap) ? '' : i.unitsCap} onChange={(e) => upd({ unitsCap: num(e.target.value) })} aria-label={`Units for ${p?.name ?? 'product'}`} />
                          <span className="block text-[11px] text-[#667085]">{p?.stock ?? 0} in stock</span>
                        </td>
                        <td className="py-2 text-right">
                          <button type="button" className={btn.icon + ' hover:text-[#B42318] disabled:opacity-40'} disabled={i.unitsSold > 0} title={i.unitsSold > 0 ? 'Already sold in this deal' : undefined} onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== k) })} aria-label={`Remove ${p?.name ?? 'product'}`}><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </form>
        )}
      </Modal>

      <Modal
        open={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        title="Delete flash deal?"
        description={toDelete ? `“${toDelete.title}” will be removed${stateAt(toDelete, now) === 'live' ? ' and its discounts end immediately' : ''}. This can’t be undone.` : undefined}
        footer={<><button type="button" className={btn.secondary} onClick={() => setToDelete(null)} disabled={deleting}>Cancel</button><button type="button" className={btn.danger} onClick={confirmDelete} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete deal'}</button></>}
      >
        {null}
      </Modal>
      {toasts}
    </>
  );
}

// =====================================================================
// Homepage manager
// =====================================================================
const bannerState = (b: HomeBanner, today: string) => (!b.active ? 'off' : today < b.startsOn ? 'scheduled' : today > b.endsOn ? 'expired' : 'live');
const bannerTone = { live: 'green', scheduled: 'brand', expired: 'gray', off: 'gray' } as const;
const shortDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const SAVE_DELAY_MS = 600;

export function HomepageManager() {
  const { can } = useAdmin();
  const editable = can('marketing', 'edit');
  const { products } = useProducts();
  const { notify, failMessage, toasts } = useToasts();
  const today = kenyaToday();

  const [server, setServer] = useState<HomepageAdmin | null>(null);
  const [draft, setDraftState] = useState<HomepageConfig | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<'saved' | 'pending' | 'saving' | 'error'>('saved');
  const [publishing, setPublishing] = useState(false);
  // The live flash deal feeds “Hot Deals Today”.
  const [deals, setDeals] = useState<FlashDeal[]>([]);

  const load = () => {
    setLoading(true);
    setLoadError(null);
    homepageApi.get()
      .then((h) => { setServer(h); setDraftState(h.draft); setSaveState('saved'); })
      .catch((e) => setLoadError(apiErrorMessage(e)))
      .finally(() => setLoading(false));
    flashDealsApi.list().then(setDeals).catch(() => setDeals([]));
  };
  useEffect(load, []);

  // ---- autosave: every edit is saved to the draft shortly after it's made ----
  const pending = useRef<HomepageConfig | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const cfg = pending.current;
    if (!cfg) return true;
    pending.current = null;
    setSaveState('saving');
    try {
      const h = await homepageApi.saveDraft(cfg);
      setServer(h);
      setSaveState(pending.current ? 'pending' : 'saved');
      return true;
    } catch (e) {
      setSaveState('error');
      failMessage(`Couldn’t save your changes: ${apiErrorMessage(e)}`);
      return false;
    }
  }, [failMessage]);
  // Latest draft, so several quick edits build on each other.
  const draftRef = useRef<HomepageConfig | null>(null);
  draftRef.current = draft;
  const setDraft = (fn: (d: HomepageConfig) => HomepageConfig) => {
    const cur = draftRef.current;
    if (!cur) return;
    const next = fn(cur);
    draftRef.current = next;
    setDraftState(next);
    pending.current = next;
    setSaveState('pending');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, SAVE_DELAY_MS);
  };
  // Save anything outstanding when leaving the page.
  useEffect(() => () => { if (pending.current) void homepageApi.saveDraft(pending.current).catch(() => undefined); }, []);
  useEffect(() => {
    if (saveState === 'saved') return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saveState]);

  const [preview, setPreview] = useState(0);
  const [editBanner, setEditBanner] = useState<HomeBanner | null>(null);
  const [isNewBanner, setIsNewBanner] = useState(false);
  const [bannerTried, setBannerTried] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmBannerDelete, setConfirmBannerDelete] = useState<HomeBanner | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pickFor, setPickFor] = useState<HomeSection | null>(null);
  const [pickQ, setPickQ] = useState('');

  if (!draft || !server) {
    return (
      <>
        <PageHeader title="Homepage" description="Control the hero banners and the order of sections on the storefront homepage." />
        <Card padded={false}><LoadState loading={loading} error={loadError} onRetry={load} /></Card>
      </>
    );
  }

  const info = server.sectionInfo;
  const bnrs = draft.banners;
  const sections = draft.sections;
  const setBnrs = (fn: (l: HomeBanner[]) => HomeBanner[]) => setDraft((d) => ({ ...d, banners: fn(d.banners) }));
  const setSections = (fn: (l: HomeSection[]) => HomeSection[]) => setDraft((d) => ({ ...d, sections: fn(d.sections) }));

  // Unpublished = the draft (including edits not yet saved) differs from what shoppers see.
  const dirty = JSON.stringify(draft) !== JSON.stringify(server.published);
  const moveIn = <T,>(arr: T[], i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const n = [...arr]; [n[i], n[j]] = [n[j], n[i]]; return n; };
  const active = bnrs.filter((b) => b.active);
  const previewIdx = active.length ? preview % active.length : 0;
  const shown = active[previewIdx];
  const activeProducts = (ids: number[]) => ids.filter((id) => products.some((p) => p.id === id && p.status === 'active'));
  const liveDeal = deals.find((d) => stateAt(d) === 'live');
  const storefront = `${window.location.protocol}//${window.location.host.replace(/^admin\./, '')}/`;

  const publish = async () => {
    setPublishing(true);
    try {
      if (!(await flush())) return;
      setServer(await homepageApi.publish());
      notify('Homepage published — shoppers see it now');
    } catch (e) {
      failMessage(apiErrorMessage(e));
    } finally {
      setPublishing(false);
    }
  };
  const discard = async () => {
    if (timer.current) clearTimeout(timer.current);
    pending.current = null;
    try {
      const h = await homepageApi.discard();
      setServer(h);
      setDraftState(h.draft);
      setSaveState('saved');
      notify('Changes discarded');
    } catch (e) {
      failMessage(apiErrorMessage(e));
    } finally {
      setConfirmDiscard(false);
    }
  };

  // ---- banner form ----
  const openBanner = (b: HomeBanner, isNew: boolean) => { setEditBanner({ ...b }); setIsNewBanner(isNew); setBannerTried(false); };
  const bannerErrors: Record<string, string> = {};
  if (editBanner) {
    if (!editBanner.title.trim()) bannerErrors.title = 'Add a headline.';
    if (!editBanner.cta.trim()) bannerErrors.cta = 'Add button text.';
    if (!/^(\/(?![/\\])\S*|https?:\/\/\S+)$/.test(editBanner.link.trim())) bannerErrors.link = 'Use a path like /category/mobile or a full https:// link.';
    if (!editBanner.startsOn || !editBanner.endsOn) bannerErrors.ends = 'Set both dates.';
    else if (editBanner.endsOn < editBanner.startsOn) bannerErrors.ends = 'Must be on or after the start date.';
  }
  const bannerErr = (k: string) => (bannerTried || k === 'ends' ? bannerErrors[k] : undefined);
  const saveBanner = () => {
    setBannerTried(true);
    if (!editBanner || Object.keys(bannerErrors).length || uploading) return;
    const clean = { ...editBanner, title: editBanner.title.trim(), subtitle: editBanner.subtitle.trim(), cta: editBanner.cta.trim(), link: editBanner.link.trim() };
    setBnrs((l) => (isNewBanner ? [...l, clean] : l.map((b) => (b.id === clean.id ? clean : b))));
    setEditBanner(null);
    notify(isNewBanner ? 'Banner added — publish to go live' : 'Banner updated — publish to go live');
  };
  const uploadBannerImage = async (file?: File) => {
    if (!file || !editBanner) return;
    if (!file.type.startsWith('image/')) return failMessage('Please choose an image file');
    if (file.size > 5 * 1024 * 1024) return failMessage('Images must be 5 MB or smaller');
    setUploading(true);
    try {
      const url = await catalogApi.uploadImage(file);
      setEditBanner((b) => (b ? { ...b, image: url } : b));
    } catch (e) {
      failMessage(apiErrorMessage(e));
    } finally {
      setUploading(false);
    }
  };
  const deleteBanner = () => {
    if (!confirmBannerDelete) return;
    setBnrs((l) => l.filter((b) => b.id !== confirmBannerDelete.id));
    setConfirmBannerDelete(null);
    setEditBanner(null);
    notify('Banner deleted — publish to apply');
  };

  const sectionDetail = (s: HomeSection) => {
    const meta = info[s.key];
    if (meta.source === 'manual') {
      const n = activeProducts(s.productIds).length;
      const hidden = s.productIds.length - n;
      return n
        ? `${n} hand-picked product${n === 1 ? '' : 's'}${hidden ? ` · ${hidden} not shown (deleted or not active)` : ''}`
        : 'No active products chosen — the section stays hidden until you add some';
    }
    if (s.key === 'hot') return liveDeal ? `Automatic · Live deal “${liveDeal.title}” (${liveDeal.items.length} products)` : 'Automatic · No live flash deal right now — section is skipped';
    return `Automatic · ${meta.rule}`;
  };
  const savingLabel = { saved: 'Draft saved', pending: 'Saving…', saving: 'Saving…', error: 'Not saved' }[saveState];

  return (
    <>
      <PageHeader
        title="Homepage"
        description="Control the hero banners and the order of sections on the storefront homepage. Edits save automatically as a draft; shoppers see them when you publish."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <a href={storefront} target="_blank" rel="noreferrer" className={btn.secondary}><Eye size={16} /> View storefront</a>
            {editable && (
              <>
                <span className={`text-sm ${saveState === 'error' ? 'text-[#B42318]' : 'text-[#667085]'}`} role="status">{savingLabel}</span>
                {dirty && <span className="flex items-center gap-2 text-sm text-[#475467]"><span className="w-2 h-2 rounded-full bg-accent-500" /> Unpublished changes</span>}
                {dirty && <button type="button" className={btn.secondary} onClick={() => setConfirmDiscard(true)}>Discard</button>}
                <button type="button" className={btn.primary} onClick={publish} disabled={!dirty || publishing}>{publishing ? 'Publishing…' : dirty ? 'Publish changes' : 'Published'}</button>
              </>
            )}
          </div>
        }
      />
      <p className="-mt-4 mb-6 text-xs text-[#667085]">Last published {new Date(server.publishedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} by {server.publishedBy || '—'}</p>

      <div className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(0,1fr)_420px] items-start mb-6">
        <Card
          title="Hero banners"
          description="Active banners rotate at the top of the homepage, in this order, between their dates (Kenya time)."
          padded={false}
          actions={editable && bnrs.length < 10 && <button type="button" className={btn.secondary + ' h-9'} onClick={() => openBanner({ id: `b${Date.now().toString(36)}`, title: '', subtitle: '', cta: 'Shop now', link: '/', image: '', active: true, startsOn: today, endsOn: kenyaToday(30) }, true)}><Plus size={16} /> Add banner</button>}
        >
          {bnrs.length === 0 ? (
            <EmptyRows title="No banners" message="Add a banner to show a hero at the top of the homepage." />
          ) : (
            <ul className="divide-y divide-[#EAECF0]">
              {bnrs.map((b, i) => {
                const st = bannerState(b, today);
                const isShown = shown?.id === b.id;
                return (
                  <li key={b.id} className={`flex items-center gap-3 px-5 py-3 ${isShown ? 'bg-brand-50/40' : ''}`}>
                    {editable && (
                      <div className="flex flex-col">
                        <button type="button" className={btn.icon + ' w-6 h-6'} disabled={i === 0} onClick={() => setBnrs((l) => moveIn(l, i, -1))} aria-label={`Move ${b.title} up`}><ArrowUp size={14} /></button>
                        <button type="button" className={btn.icon + ' w-6 h-6'} disabled={i === bnrs.length - 1} onClick={() => setBnrs((l) => moveIn(l, i, 1))} aria-label={`Move ${b.title} down`}><ArrowDown size={14} /></button>
                      </div>
                    )}
                    <div className="w-24 h-14 shrink-0 rounded-lg bg-gradient-to-br from-brand-700 to-brand-950 overflow-hidden flex items-center justify-end">{b.image && <img src={b.image} alt="" className="h-full object-contain" />}</div>
                    <div className="flex-1 min-w-0">
                      <p className="flex items-center gap-2 text-sm font-medium text-[#101828]"><span className="truncate">{b.title}</span><Badge tone={bannerTone[st]}>{cap(st)}</Badge></p>
                      <p className="text-xs text-[#667085] truncate">{shortDay(b.startsOn)} → {shortDay(b.endsOn)} · links to {b.link}</p>
                    </div>
                    <button type="button" className={`${btn.icon} ${isShown ? 'text-brand-700' : ''}`} onClick={() => setPreview(active.indexOf(b))} aria-label={`Preview ${b.title}`} aria-pressed={isShown} disabled={!b.active} title={b.active ? 'Show in preview' : 'Turn the banner on to preview it'}><Eye size={16} /></button>
                    {editable && <Toggle label={`${b.title} active`} checked={b.active} onChange={(v) => setBnrs((l) => l.map((x) => (x.id === b.id ? { ...x, active: v } : x)))} />}
                    {editable && <button type="button" className={btn.icon} onClick={() => openBanner(b, false)} aria-label={`Edit ${b.title}`}><Pencil size={16} /></button>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Preview" description={`${active.length} active banner${active.length === 1 ? '' : 's'}${shown ? ` · showing ${previewIdx + 1} of ${active.length}` : ''}`}>
          {shown ? (
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-brand-700 to-brand-950 p-6 min-h-[200px] flex items-center">
              <div className="relative z-10 max-w-[60%] text-white">
                <p className="text-lg font-semibold leading-snug">{shown.title || 'Banner title'}</p>
                <p className="mt-1 text-sm text-brand-100">{shown.subtitle}</p>
                <span className="mt-4 inline-block rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-brand-800">{shown.cta}</span>
              </div>
              {shown.image && <img src={shown.image} alt="" className="absolute right-2 bottom-0 h-[90%] max-w-[45%] object-contain" />}
              {bannerState(shown, today) !== 'live' && <span className="absolute top-3 right-3 z-10 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-[#344054]">{bannerState(shown, today) === 'scheduled' ? `Starts ${shortDay(shown.startsOn)}` : 'Expired'}</span>}
            </div>
          ) : <p className="text-sm text-[#667085]">No active banners — the homepage starts with its first section.</p>}
          {active.length > 1 && (
            <div className="mt-3 flex items-center justify-center gap-3">
              <button type="button" className={btn.icon + ' w-7 h-7'} onClick={() => setPreview((p) => (p - 1 + active.length) % active.length)} aria-label="Previous banner"><ArrowUp size={14} className="-rotate-90" /></button>
              <div className="flex gap-1.5">
                {active.map((b, i) => <button type="button" key={b.id} onClick={() => setPreview(i)} aria-label={`Show banner ${i + 1}: ${b.title}`} className={`h-2 rounded-full transition-all ${i === previewIdx ? 'w-6 bg-brand-700' : 'w-2 bg-[#D0D5DD] hover:bg-[#98A2B3]'}`} />)}
              </div>
              <button type="button" className={btn.icon + ' w-7 h-7'} onClick={() => setPreview((p) => (p + 1) % active.length)} aria-label="Next banner"><ArrowUp size={14} className="rotate-90" /></button>
            </div>
          )}
        </Card>
      </div>

      <Card title="Homepage sections" description="Use the arrows to set the order shown on the homepage. Hidden sections don’t appear." padded={false}>
        <ul className="divide-y divide-[#EAECF0]">
          {sections.map((s, i) => {
            const meta = info[s.key];
            return (
              <li key={s.key} className={`flex flex-wrap items-center gap-3 px-5 py-4 ${s.visible ? '' : 'opacity-60'}`}>
                {editable && (
                  <div className="flex flex-col">
                    <button type="button" className={btn.icon + ' w-6 h-6'} disabled={i === 0} onClick={() => setSections((l) => moveIn(l, i, -1))} aria-label={`Move ${meta.title} up`}><ArrowUp size={14} /></button>
                    <button type="button" className={btn.icon + ' w-6 h-6'} disabled={i === sections.length - 1} onClick={() => setSections((l) => moveIn(l, i, 1))} aria-label={`Move ${meta.title} down`}><ArrowDown size={14} /></button>
                  </div>
                )}
                <span className="w-6 text-sm font-semibold text-[#98A2B3] tabular-nums">{i + 1}</span>
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-semibold text-[#101828]">{meta.title}</p>
                  <p className={`text-xs ${meta.source === 'manual' && !activeProducts(s.productIds).length && s.visible ? 'text-[#B54708]' : 'text-[#667085]'}`}>{sectionDetail(s)}</p>
                </div>
                <Badge tone={meta.source === 'auto' ? 'gray' : 'brand'} dot={false}>{meta.source === 'auto' ? 'Automatic' : 'Manual'}</Badge>
                {editable && meta.source === 'manual' && <button type="button" className="text-sm font-semibold text-brand-700 hover:text-brand-800" onClick={() => { setPickQ(''); setPickFor({ ...s, productIds: [...s.productIds] }); }}>Choose products</button>}
                {editable && <Toggle label={`${meta.title} visible`} checked={s.visible} onChange={(v) => setSections((l) => l.map((x) => (x.key === s.key ? { ...x, visible: v } : x)))} />}
              </li>
            );
          })}
        </ul>
      </Card>

      <Drawer
        open={!!editBanner}
        onClose={() => setEditBanner(null)}
        title={isNewBanner ? 'New banner' : 'Edit banner'}
        footer={<><button type="button" className={btn.secondary} onClick={() => setEditBanner(null)}>Cancel</button><button type="button" className={btn.primary} onClick={saveBanner} disabled={uploading}>Save banner</button></>}
      >
        {editBanner && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label className="relative flex flex-col items-center justify-center gap-2 h-36 rounded-xl border-2 border-dashed border-[#D0D5DD] cursor-pointer hover:border-brand-300 overflow-hidden bg-gradient-to-br from-brand-700/5 to-brand-950/5">
                {uploading ? <span className="text-sm text-[#475467]" role="status">Uploading…</span>
                  : editBanner.image ? <img src={editBanner.image} alt="" className="h-full object-contain" />
                  : <><ImagePlus size={22} className="text-[#667085]" /><span className="text-sm font-semibold text-brand-700">Upload image</span><span className="text-xs text-[#667085]">PNG with transparent background, 1200×600, max 5 MB</span></>}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" className="sr-only" onChange={(e) => { void uploadBannerImage(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              {editBanner.image && !uploading && (
                <div className="flex gap-4 text-sm">
                  <label className="font-semibold text-brand-700 hover:text-brand-800 cursor-pointer">Replace image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" className="sr-only" onChange={(e) => { void uploadBannerImage(e.target.files?.[0]); e.target.value = ''; }} /></label>
                  <button type="button" className="font-semibold text-[#475467] hover:text-[#B42318]" onClick={() => setEditBanner({ ...editBanner, image: '' })}>Remove image</button>
                </div>
              )}
            </div>
            <Field label="Headline" required error={bannerErr('title')} hint={`${editBanner.title.length}/60`}><input className={input} value={editBanner.title} onChange={(e) => setEditBanner({ ...editBanner, title: e.target.value })} maxLength={60} autoFocus /></Field>
            <Field label="Subtext" hint={`${editBanner.subtitle.length}/90`}><input className={input} value={editBanner.subtitle} onChange={(e) => setEditBanner({ ...editBanner, subtitle: e.target.value })} maxLength={90} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Button text" required error={bannerErr('cta')}><input className={input} value={editBanner.cta} onChange={(e) => setEditBanner({ ...editBanner, cta: e.target.value })} maxLength={24} /></Field>
              <Field label="Links to" required error={bannerErr('link')}><input className={input} value={editBanner.link} onChange={(e) => setEditBanner({ ...editBanner, link: e.target.value })} placeholder="/category/mobile" maxLength={300} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Show from" required><input className={input} type="date" value={editBanner.startsOn} onChange={(e) => setEditBanner({ ...editBanner, startsOn: e.target.value })} /></Field>
              <Field label="Until (last day)" required error={bannerErr('ends')}><input className={input} type="date" value={editBanner.endsOn} min={editBanner.startsOn} onChange={(e) => setEditBanner({ ...editBanner, endsOn: e.target.value })} /></Field>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm font-medium text-[#344054]">
              Active
              <Toggle label="Banner active" checked={editBanner.active} onChange={(v) => setEditBanner({ ...editBanner, active: v })} />
            </label>
            {!isNewBanner && <button type="button" className="self-start text-sm font-semibold text-[#B42318] hover:underline" onClick={() => setConfirmBannerDelete(editBanner)}>Delete banner</button>}
          </div>
        )}
      </Drawer>

      <Modal
        open={!!pickFor}
        onClose={() => setPickFor(null)}
        width="max-w-2xl"
        title={`Products in “${pickFor ? info[pickFor.key].title : ''}”`}
        description={`${pickFor?.productIds.length ?? 0} selected${pickFor?.key === 'special' ? ' · the first one is shown as the big offer' : ''} · shown in the order you pick them`}
        footer={<>
          {!!pickFor?.productIds.length && <button type="button" className={btn.secondary + ' mr-auto'} onClick={() => pickFor && setPickFor({ ...pickFor, productIds: [] })}>Clear all</button>}
          <button type="button" className={btn.secondary} onClick={() => setPickFor(null)}>Cancel</button>
          <button type="button" className={btn.primary} onClick={() => { if (!pickFor) return; setSections((l) => l.map((s) => (s.key === pickFor.key ? pickFor : s))); setPickFor(null); notify('Section updated — publish to apply'); }}>Done</button>
        </>}
      >
        {pickFor && (() => {
          const list = products.filter((p) => p.status === 'active' && (!pickQ || `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(pickQ.toLowerCase())));
          const full = pickFor.productIds.length >= 24;
          return (
            <div className="flex flex-col gap-3">
              <SearchInput value={pickQ} onChange={setPickQ} placeholder="Search products" />
              {full && <p className="text-xs text-[#B54708]">A section can show up to 24 products.</p>}
              {list.length === 0 ? <p className="py-8 text-center text-sm text-[#667085]">No active products match “{pickQ}”.</p> : (
                <ul className="max-h-[50vh] overflow-y-auto divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0]">
                  {list.map((p) => {
                    const pos = pickFor.productIds.indexOf(p.id);
                    const on = pos >= 0;
                    return (
                      <li key={p.id}>
                        <label className={`flex items-center gap-3 px-3 py-2 cursor-pointer ${on ? 'bg-brand-50/60' : 'hover:bg-[#F9FAFB]'}`}>
                          <input type="checkbox" className="w-4 h-4 accent-brand-700" checked={on} disabled={!on && full} onChange={() => setPickFor({ ...pickFor, productIds: on ? pickFor.productIds.filter((x) => x !== p.id) : [...pickFor.productIds, p.id] })} />
                          {p.image ? <img src={p.image} alt="" className="w-9 h-9 rounded-md object-contain bg-[#F9FAFB]" /> : <span className="w-9 h-9 rounded-md bg-[#F2F4F7]" />}
                          <span className="flex-1 min-w-0 text-sm text-[#101828] truncate">{p.name}{p.stock === 0 && <span className="ml-2 text-xs text-[#B42318]">out of stock</span>}</span>
                          {on && <span className="w-6 text-xs font-semibold text-brand-700 tabular-nums">#{pos + 1}</span>}
                          <span className="text-sm text-[#475467] tabular-nums">{ksh(p.salePrice ?? p.price)}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })()}
      </Modal>

      <Modal
        open={!!confirmBannerDelete}
        onClose={() => setConfirmBannerDelete(null)}
        title="Delete banner?"
        description={confirmBannerDelete ? `“${confirmBannerDelete.title}” will be removed from the homepage when you publish.` : undefined}
        footer={<><button type="button" className={btn.secondary} onClick={() => setConfirmBannerDelete(null)}>Cancel</button><button type="button" className={btn.danger} onClick={deleteBanner}>Delete banner</button></>}
      >
        {null}
      </Modal>

      <Modal
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Discard unpublished changes?"
        description="Banners and sections go back to what is currently live on the homepage."
        footer={<><button type="button" className={btn.secondary} onClick={() => setConfirmDiscard(false)}>Keep editing</button><button type="button" className={btn.danger} onClick={discard}>Discard changes</button></>}
      >
        {null}
      </Modal>
      {toasts}
    </>
  );
}
