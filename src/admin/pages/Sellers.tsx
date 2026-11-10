import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Banknote, Check, CheckCircle2, ExternalLink, Loader2, Mail, MapPin, Pencil, Phone, Plus, RotateCcw, Store, Trash2, XCircle } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { useAdmin } from '../auth';
import { ksh, kshCompact, shortDate } from '../data';
import {
  Payout, PayoutStatus, Seller, SellerDetail, SellerInput, SellerStatus, sellersApi, setPendingSellers,
} from '../sellers';
import {
  Badge, Card, Drawer, EmptyRows, Field, Modal, PageHeader, SearchInput, StatusBadge, Table, Tabs, btn, input, td, textarea, th, useToasts,
} from '../ui';

type Tab = SellerStatus | 'payouts';
const tone = { pending: 'amber', active: 'green', suspended: 'red', rejected: 'gray' } as const;
const label = { pending: 'Pending review', active: 'Active', suspended: 'Suspended', rejected: 'Rejected' } as const;
const payoutTone: Record<PayoutStatus, 'brand' | 'green' | 'gray'> = { scheduled: 'brand', paid: 'green', cancelled: 'gray' };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const todayIso = () => new Date().toLocaleDateString('en-CA');

export default function Sellers() {
  const { can } = useAdmin();
  const editable = can('sellers', 'edit');
  const canPay = can('payments', 'edit');
  const { notify, failMessage, toasts } = useToasts();

  const [list, setList] = useState<Seller[] | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [params] = useSearchParams();
  const urlTab = (() => { const t = params.get('tab'); return t && (t in label || t === 'payouts') ? (t as Tab) : null; })();
  const [tab, setTab] = useState<Tab>(urlTab ?? 'pending');
  // Follow ?tab= when it changes (e.g. clicking a notification while already on this page).
  useEffect(() => { if (urlTab) setTab(urlTab); }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const [form, setForm] = useState<null | { seller?: SellerDetail }>(null);
  const [payDraft, setPayDraft] = useState<Payout | null>(null);

  const load = useCallback(() => {
    setLoadError(null);
    Promise.all([sellersApi.list(), sellersApi.payouts()])
      .then(([s, p]) => { setList(s); setPayouts(p); })
      .catch((e) => setLoadError(apiErrorMessage(e)));
  }, []);
  useEffect(load, [load]);

  const all = list ?? [];
  useEffect(() => { if (list) setPendingSellers(list.filter((s) => s.status === 'pending').length); }, [list]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((s) => s.status === tab && (!needle || `${s.store} ${s.owner} ${s.email} ${s.phone}`.toLowerCase().includes(needle)));
  }, [all, tab, q]);
  const count = (s: SellerStatus) => all.filter((x) => x.status === s).length;

  /** Keep the list in step with a seller changed in the drawer. */
  const upsert = (s: Seller) => setList((l) => {
    const cur = l ?? [];
    return cur.some((x) => x.id === s.id) ? cur.map((x) => (x.id === s.id ? s : x)) : [s, ...cur];
  });
  const upsertPayout = (p: Payout) => setPayouts((l) => (l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [p, ...l]));
  /** Payout changes alter balances: refresh the list figures quietly. */
  const refreshSellers = () => sellersApi.list().then(setList).catch(() => {});

  const kpis: [string, string][] = [
    ['Active sellers', String(count('active'))],
    ['Awaiting approval', String(count('pending'))],
    ['Seller sales (all time)', kshCompact(all.reduce((s, x) => s + x.sales, 0))],
    ['Owed to sellers', ksh(all.reduce((s, x) => s + x.balance, 0))],
  ];

  return (
    <>
      <PageHeader
        title="Sellers"
        description="Approve new vendors, manage commission and pay out earnings."
        actions={editable && <button className={btn.primary} onClick={() => setForm({})}><Plus size={16} /> Add seller</button>}
      />

      {loadError && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
          <span className="flex items-center gap-2"><AlertTriangle size={16} /> {loadError}</span>
          <button className={btn.secondary} onClick={load}>Try again</button>
        </div>
      )}

      <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(200px,1fr))] mb-6">
        {kpis.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-[#EAECF0] bg-white p-5">
            <p className="text-sm text-[#475467]">{k}</p>
            <p className="mt-1 text-2xl font-semibold text-[#101828] tabular-nums">{list ? v : <span className="inline-block h-7 w-20 rounded bg-[#F2F4F7] animate-pulse" />}</p>
          </div>
        ))}
      </div>

      <Card padded={false}>
        <div className="px-4 pt-4">
          <Tabs value={tab} onChange={setTab} tabs={[
            { value: 'pending', label: 'Applications', count: count('pending') },
            { value: 'active', label: 'Active', count: count('active') },
            { value: 'suspended', label: 'Suspended', count: count('suspended') },
            { value: 'rejected', label: 'Rejected', count: count('rejected') },
            { value: 'payouts', label: 'Payouts', count: payouts.filter((p) => p.status === 'scheduled').length },
          ]} />
        </div>

        {tab === 'payouts' ? (
          <PayoutTable
            payouts={payouts}
            canPay={canPay}
            onOpenSeller={setOpenId}
            onPay={setPayDraft}
            onCancelled={(p) => { upsertPayout(p); refreshSellers(); notify(`${p.ref} cancelled — ${ksh(p.net)} is back in ${p.store}’s balance`); }}
            onError={failMessage}
          />
        ) : (
          <>
            <div className="p-4"><SearchInput value={q} onChange={setQ} placeholder="Store, owner, email or phone" /></div>
            <Table
              head={<>
                <th className={th}>Store</th><th className={th}>Category</th><th className={th}>County</th>
                <th className={th}>{tab === 'pending' ? 'Applied' : tab === 'active' ? 'Approved' : 'Changed'}</th>
                {tab === 'pending'
                  ? <th className={th}>Documents</th>
                  : <><th className={th + ' text-right'}>Products</th><th className={th + ' text-right'}>Sales</th><th className={th + ' text-right'}>Owed</th></>}
                <th className={th + ' text-right'}>Commission</th>
              </>}
              empty={!list ? <div className="flex justify-center py-14"><Loader2 className="animate-spin text-brand-700" /></div>
                : rows.length === 0 && <EmptyRows title={q ? 'No matching sellers' : tab === 'pending' ? 'No new applications' : 'No sellers here'} message={q ? 'Try a different store, owner or email.' : 'Seller applications appear under Applications for review.'} />}
            >
              {rows.map((s) => (
                <tr key={s.id} className="cursor-pointer hover:bg-[#F9FAFB]" onClick={() => setOpenId(s.id)}>
                  <td className={td}>
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-brand-50 text-brand-700"><Store size={18} /></span>
                      <span><span className="block font-medium text-[#101828]">{s.store}</span><span className="block text-xs">{s.owner}</span></span>
                    </div>
                  </td>
                  <td className={td}>{s.category || '—'}</td>
                  <td className={td}>{s.county || '—'}</td>
                  <td className={td + ' whitespace-nowrap'}>{shortDate(tab === 'pending' ? s.appliedAt : tab === 'active' ? (s.approvedAt ?? s.appliedAt) : (s.statusChangedAt ?? s.appliedAt))}</td>
                  {tab === 'pending' ? (
                    <td className={td + ' whitespace-nowrap'}>
                      {s.documentsComplete
                        ? <Badge tone="green">Ready to approve</Badge>
                        : <Badge tone="amber">{s.documents.filter((d) => d.verified).length} of {s.documents.length} verified</Badge>}
                    </td>
                  ) : (
                    <>
                      <td className={td + ' text-right tabular-nums whitespace-nowrap'}>{s.liveProducts}<span className="text-[#98A2B3]"> / {s.products}</span></td>
                      <td className={td + ' text-right tabular-nums'}>{s.sales ? kshCompact(s.sales) : '—'}</td>
                      <td className={td + ' text-right tabular-nums'}>{s.balance ? ksh(s.balance) : '—'}</td>
                    </>
                  )}
                  <td className={td + ' text-right tabular-nums'}>{s.commission}%</td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </Card>

      <SellerDrawer
        id={openId}
        editable={editable}
        onClose={() => setOpenId(null)}
        onChanged={(s, msg) => { upsert(s); if (msg) notify(msg); if (s.status !== tab && tab !== 'payouts') setTab(s.status); }}
        onDeleted={(s) => { setList((l) => (l ?? []).filter((x) => x.id !== s.id)); setOpenId(null); notify(`${s.store} deleted`); }}
        onPayoutCreated={(p) => { upsertPayout(p); refreshSellers(); notify(`${ksh(p.net)} payout to ${p.store} scheduled for ${day(p.scheduledFor)}`); }}
        onEdit={(seller) => setForm({ seller })}
        onError={failMessage}
      />

      {form && (
        <SellerForm
          seller={form.seller}
          onClose={() => setForm(null)}
          onSaved={(s) => {
            upsert(s);
            setForm(null);
            if (form.seller) notify(`${s.store} updated`);
            else { setTab('pending'); setOpenId(s.id); notify(`${s.store} added to applications`); }
          }}
        />
      )}

      {payDraft && (
        <PayModal
          payout={payDraft}
          onClose={() => setPayDraft(null)}
          onPaid={(p) => { upsertPayout(p); setPayDraft(null); refreshSellers(); notify(`${ksh(p.net)} marked as paid to ${p.store}`); }}
        />
      )}
      {toasts}
    </>
  );
}

// ---------------------------------------------------------------------------
// Payouts tab
// ---------------------------------------------------------------------------

function PayoutTable({ payouts, canPay, onOpenSeller, onPay, onCancelled, onError }: {
  payouts: Payout[]; canPay: boolean; onOpenSeller: (id: number) => void; onPay: (p: Payout) => void;
  onCancelled: (p: Payout) => void; onError: (m: string) => void;
}) {
  const [busy, setBusy] = useState<number | null>(null);
  const [filter, setFilter] = useState<'all' | PayoutStatus>('all');
  const rows = payouts.filter((p) => filter === 'all' || p.status === filter);
  const cancel = async (p: Payout) => {
    if (!window.confirm(`Cancel ${p.ref}? ${ksh(p.net)} goes back into ${p.store}’s balance.`)) return;
    setBusy(p.id);
    try { onCancelled(await sellersApi.cancelPayout(p.id)); } catch (e) { onError(apiErrorMessage(e)); } finally { setBusy(null); }
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 p-4">
        {(['all', 'scheduled', 'paid', 'cancelled'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`h-8 px-3 rounded-lg text-sm font-semibold border ${filter === f ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-[#D0D5DD] text-[#344054] hover:bg-[#F9FAFB]'}`}>
            {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
        {!canPay && <span className="ml-auto text-xs text-[#667085]">Paying out needs edit access to Payments.</span>}
      </div>
      <Table
        head={<><th className={th}>Payout</th><th className={th}>Seller</th><th className={th + ' text-right'}>Gross sales</th><th className={th + ' text-right'}>Commission</th><th className={th + ' text-right'}>Net payout</th><th className={th}>Status</th>{canPay && <th className={th} />}</>}
        empty={rows.length === 0 && <EmptyRows title="No payouts yet" message="Open an active seller and choose “Create payout” to pay their delivered sales." />}
      >
        {rows.map((p) => (
          <tr key={p.id} className="hover:bg-[#F9FAFB]">
            <td className={td}>
              <span className="block font-semibold text-[#101828]">{p.ref}</span>
              <span className="block text-xs">by {p.createdBy || '—'}</span>
            </td>
            <td className={td + ' whitespace-nowrap'}><button className="font-medium text-brand-700 hover:text-brand-800" onClick={() => onOpenSeller(p.sellerId)}>{p.store}</button></td>
            <td className={td + ' text-right tabular-nums'}>{ksh(p.gross)}</td>
            <td className={td + ' text-right tabular-nums whitespace-nowrap'}>- {ksh(p.commission)} <span className="text-xs text-[#98A2B3]">({p.commissionRate}%)</span></td>
            <td className={td + ' text-right tabular-nums font-semibold text-[#101828]'}>{ksh(p.net)}</td>
            <td className={td + ' whitespace-nowrap'}>
              <Badge tone={payoutTone[p.status]}>{p.status === 'paid' ? `Paid ${shortDate(p.paidAt!)}` : p.status === 'scheduled' ? `Due ${day(p.scheduledFor)}` : 'Cancelled'}</Badge>
              {p.reference && <span className="block mt-1 text-xs font-mono">{p.reference}</span>}
            </td>
            {canPay && (
              <td className={td + ' text-right whitespace-nowrap'}>
                {p.status === 'scheduled' && (
                  <span className="inline-flex items-center gap-3">
                    <button className="text-sm font-semibold text-[#475467] hover:text-[#B42318] disabled:opacity-50" disabled={busy === p.id} onClick={() => cancel(p)}>Cancel</button>
                    <button className="text-sm font-semibold text-brand-700 hover:text-brand-800" onClick={() => onPay(p)}>Mark paid</button>
                  </span>
                )}
              </td>
            )}
          </tr>
        ))}
      </Table>
    </>
  );
}

function PayModal({ payout, onClose, onPaid }: { payout: Payout; onClose: () => void; onPaid: (p: Payout) => void }) {
  const [ref, setRef] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (ref.trim().length < 4) return setError('Enter the M-Pesa or bank transaction reference.');
    setSaving(true);
    try { onPaid(await sellersApi.payPayout(payout.id, ref.trim())); } catch (ex) { setError(apiErrorMessage(ex)); setSaving(false); }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Mark ${payout.ref} as paid`}
      description={`Send ${ksh(payout.net)} to ${payout.store} first, then record the transaction reference here. The seller is emailed a statement.`}
      footer={<><button className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} form="pay-form" disabled={saving}>{saving && <Loader2 size={16} className="animate-spin" />} Mark as paid</button></>}
    >
      <form id="pay-form" onSubmit={submit}>
        <Field label="Transaction reference" required error={error} hint="e.g. the M-Pesa confirmation code">
          <input className={input + ' font-mono uppercase'} value={ref} onChange={(e) => { setRef(e.target.value); setError(''); }} maxLength={60} autoFocus placeholder="SKL4H7XY2P" />
        </Field>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Seller drawer
// ---------------------------------------------------------------------------

function SellerDrawer({ id, editable, onClose, onChanged, onDeleted, onPayoutCreated, onEdit, onError }: {
  id: number | null; editable: boolean; onClose: () => void;
  onChanged: (s: SellerDetail, msg?: string) => void; onDeleted: (s: Seller) => void; onPayoutCreated: (p: Payout) => void;
  onEdit: (s: SellerDetail) => void; onError: (m: string) => void;
}) {
  const [s, setS] = useState<SellerDetail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [commission, setCommission] = useState('');
  const [confirm, setConfirm] = useState<null | 'reject' | 'suspend' | 'delete' | 'payout'>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [payDate, setPayDate] = useState(todayIso());

  useEffect(() => {
    setS(null); setError(''); setConfirm(null);
    if (id === null) return;
    let live = true;
    sellersApi.get(id).then((d) => { if (live) { setS(d); setCommission(String(d.commission)); } }).catch((e) => live && setError(apiErrorMessage(e)));
    return () => { live = false; };
  }, [id]);

  const apply = (d: SellerDetail, msg?: string) => { setS(d); setCommission(String(d.commission)); onChanged(d, msg); };

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try { await fn(); } catch (e) { onError(apiErrorMessage(e)); } finally { setBusy(null); }
  };

  const toggleDoc = (key: SellerDetail['documents'][number]['key'], verified: boolean) => s && run(`doc:${key}`, async () => {
    apply(await sellersApi.update(s.id, { documents: [{ key, verified }] }));
  });

  const saveCommission = () => {
    if (!s) return;
    const n = Number(commission);
    if (commission === '' || !(n >= 0 && n <= 50)) return onError('Commission must be between 0 and 50%.');
    run('commission', async () => apply(await sellersApi.update(s.id, { commission: n }), `${s.store} commission set to ${n}%`));
  };

  const act = (action: 'approve' | 'reactivate' | 'reopen') => s && run(action, async () => {
    const r = await sellersApi[action](s.id);
    const msg = action === 'approve' ? `${s.store} approved — welcome email sent`
      : action === 'reactivate' ? `${s.store} reactivated${r.restoredProducts ? ` · ${r.restoredProducts} product${r.restoredProducts === 1 ? '' : 's'} back on the store` : ''}`
        : `${s.store} moved back to applications`;
    apply(r.seller, msg);
  });

  const submitConfirm = () => s && run(confirm ?? '', async () => {
    if (confirm === 'reject' || confirm === 'suspend') {
      if (reason.trim().length < 5) { setReasonError('Give a reason (at least 5 characters). It’s emailed to the seller.'); return; }
      const r = confirm === 'reject' ? await sellersApi.reject(s.id, reason.trim()) : await sellersApi.suspend(s.id, reason.trim());
      apply(r.seller, confirm === 'reject' ? 'Application rejected — the seller has been emailed'
        : `${s.store} suspended${r.hiddenProducts ? ` · ${r.hiddenProducts} product${r.hiddenProducts === 1 ? '' : 's'} hidden` : ''}`);
    } else if (confirm === 'delete') {
      await sellersApi.remove(s.id);
      onDeleted(s);
    } else if (confirm === 'payout') {
      const p = await sellersApi.createPayout(s.id, payDate);
      onPayoutCreated(p);
      setS(await sellersApi.get(s.id));
    }
    setConfirm(null); setReason(''); setReasonError('');
  });

  let footer: ReactNode = null;
  if (s && editable) {
    const spin = (k: string) => busy === k && <Loader2 size={16} className="animate-spin" />;
    if (s.status === 'pending') footer = (
      <>
        <button className={btn.ghost + ' mr-auto text-[#B42318]'} onClick={() => setConfirm('delete')} title="Delete application"><Trash2 size={16} /></button>
        <button className={btn.secondary} onClick={() => setConfirm('reject')}>Reject</button>
        <button className={btn.primary} disabled={!s.documentsComplete || !s.payoutAccount || !!busy} onClick={() => act('approve')}
          title={!s.documentsComplete ? 'Verify all documents first' : !s.payoutAccount ? 'Add payout details first' : undefined}>
          {spin('approve') || <Check size={16} />} Approve seller
        </button>
      </>
    );
    else if (s.status === 'active') footer = (
      <>
        <button className={btn.secondary + ' mr-auto'} onClick={() => setConfirm('suspend')}>Suspend</button>
        <button className={btn.primary} disabled={s.available <= 0} onClick={() => { setPayDate(todayIso()); setConfirm('payout'); }}
          title={s.available <= 0 ? 'No delivered sales waiting to be paid out' : undefined}>
          <Banknote size={16} /> Create payout
        </button>
      </>
    );
    else if (s.status === 'suspended') footer = (
      <>
        {s.available > 0 && <button className={btn.secondary + ' mr-auto'} onClick={() => { setPayDate(todayIso()); setConfirm('payout'); }}><Banknote size={16} /> Pay out balance</button>}
        <button className={btn.primary} disabled={!!busy} onClick={() => act('reactivate')}>{spin('reactivate') || <RotateCcw size={16} />} Reactivate</button>
      </>
    );
    else footer = (
      <>
        <button className={btn.ghost + ' mr-auto text-[#B42318]'} onClick={() => setConfirm('delete')} title="Delete application"><Trash2 size={16} /></button>
        <button className={btn.secondary} disabled={!!busy} onClick={() => act('reopen')}>{spin('reopen') || <RotateCcw size={16} />} Reopen application</button>
      </>
    );
  }

  const docEditable = editable && s && (s.status === 'pending' || s.status === 'active' || s.status === 'suspended');

  return (
    <>
      <Drawer
        open={id !== null}
        onClose={onClose}
        title={s ? (
          <span className="flex items-start justify-between gap-3">
            <span className="flex flex-col gap-1">{s.store}<span><Badge tone={tone[s.status]}>{label[s.status]}</Badge></span></span>
            {editable && <button className={btn.icon} onClick={() => onEdit(s)} aria-label="Edit seller details" title="Edit details"><Pencil size={16} /></button>}
          </span>
        ) : 'Seller'}
        footer={footer}
      >
        {error ? <p className="text-sm text-[#B42318]">{error}</p> : !s ? (
          <div className="flex justify-center py-14"><Loader2 className="animate-spin text-brand-700" /></div>
        ) : (
          <div className="flex flex-col gap-6">
            {s.statusReason && (s.status === 'suspended' || s.status === 'rejected') && (
              <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">
                <span className="font-semibold">{s.status === 'suspended' ? 'Suspended' : 'Rejected'}{s.statusChangedAt ? ` ${shortDate(s.statusChangedAt)}` : ''}:</span> {s.statusReason}
              </div>
            )}

            <ul className="flex flex-col gap-2 text-sm text-[#475467]">
              <li className="font-medium text-[#101828]">{s.owner}</li>
              <li className="flex items-center gap-2"><Mail size={15} /> <a className="hover:text-brand-700" href={`mailto:${s.email}`}>{s.email}</a></li>
              <li className="flex items-center gap-2"><Phone size={15} /> <a className="hover:text-brand-700" href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a></li>
              <li className="flex items-center gap-2"><MapPin size={15} /> {s.county || '—'}</li>
              <li>KRA PIN: <span className="font-mono text-[#101828]">{s.kraPin || '—'}</span></li>
              <li>Applied {shortDate(s.appliedAt)}{s.approvedAt && ` · approved ${shortDate(s.approvedAt)}`}</li>
            </ul>

            <section>
              <h3 className="text-sm font-semibold text-[#101828] mb-2">Documents</h3>
              <ul className="flex flex-col gap-2">
                {s.documents.map((d) => (
                  <li key={d.key} className="flex items-center justify-between gap-3 rounded-lg border border-[#EAECF0] px-3 py-2 text-sm">
                    <span className="flex items-center gap-2 text-[#344054]">
                      {d.verified ? <CheckCircle2 size={16} className="shrink-0 text-[#17B26A]" /> : <XCircle size={16} className="shrink-0 text-[#F04438]" />}
                      {d.name}
                    </span>
                    <span className="flex items-center gap-3 shrink-0">
                      {d.url && <a href={d.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-700 inline-flex items-center gap-1">View <ExternalLink size={12} /></a>}
                      {docEditable ? (
                        <button className={`text-xs font-semibold disabled:opacity-50 ${d.verified ? 'text-[#475467] hover:text-[#B42318]' : 'text-brand-700 hover:text-brand-800'}`} disabled={busy === `doc:${d.key}`} onClick={() => toggleDoc(d.key, !d.verified)}>
                          {d.verified ? 'Unverify' : 'Mark verified'}
                        </button>
                      ) : !d.verified && <span className="text-xs text-[#B42318]">Missing</span>}
                    </span>
                  </li>
                ))}
              </ul>
              {s.status === 'pending' && !s.documentsComplete && <p className="mt-2 text-xs text-[#B42318]">All documents must be verified before approval. Ask the seller to send the missing ones.</p>}
            </section>

            <section>
              <h3 className="text-sm font-semibold text-[#101828] mb-2">Payout details</h3>
              {s.payoutAccount
                ? <p className="text-sm text-[#475467]">{s.payoutMethod === 'mpesa' ? 'M-Pesa' : 'Bank'} · <span className="font-mono text-[#101828]">{s.payoutAccount}</span></p>
                : <p className="text-sm text-[#B42318]">Not set. {editable && <button className="font-semibold text-brand-700" onClick={() => onEdit(s)}>Add details</button>}</p>}
            </section>

            {s.status !== 'pending' && s.status !== 'rejected' && (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div><dt className="text-[#667085]">Products (live / all)</dt><dd className="font-semibold text-[#101828]">{s.liveProducts} / {s.products}</dd></div>
                <div><dt className="text-[#667085]">Orders</dt><dd className="font-semibold text-[#101828]">{s.orders}</dd></div>
                <div><dt className="text-[#667085]">Total sales</dt><dd className="font-semibold text-[#101828]">{ksh(s.sales)}</dd></div>
                <div><dt className="text-[#667085]">Paid out</dt><dd className="font-semibold text-[#101828]">{ksh(s.paidOut)}</dd></div>
                <div><dt className="text-[#667085]">Ready to pay out</dt><dd className="font-semibold text-[#101828]">{ksh(s.available)}</dd></div>
                <div><dt className="text-[#667085]">Owed in total</dt><dd className="font-semibold text-[#101828]">{ksh(s.balance)}</dd></div>
              </dl>
            )}

            <Field label="Commission rate (%)" hint="The store’s cut of each sale by this seller. Applies to sales not yet in a payout.">
              <div className="flex gap-2">
                <input className={input} type="number" min={0} max={50} step={0.5} value={commission} disabled={!editable} onChange={(e) => setCommission(e.target.value)} />
                {editable && String(s.commission) !== commission && (
                  <button className={btn.primary} disabled={busy === 'commission'} onClick={saveCommission}>{busy === 'commission' && <Loader2 size={16} className="animate-spin" />} Save</button>
                )}
              </div>
            </Field>

            {s.status !== 'pending' && s.status !== 'rejected' && (
              <section>
                <h3 className="text-sm font-semibold text-[#101828] mb-2">Products ({s.products})</h3>
                {s.productList.length === 0 ? (
                  <p className="text-sm text-[#667085]">No products yet. Assign products to this seller with “Sold by” in the product form.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0]">
                    {s.productList.slice(0, 8).map((p) => (
                      <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                        {p.image ? <img src={p.image} alt="" className="w-8 h-8 rounded object-cover bg-[#F2F4F7]" /> : <span className="w-8 h-8 rounded bg-[#F2F4F7]" />}
                        <Link to={`/products/${p.id}`} className="flex-1 min-w-0 truncate font-medium text-[#101828] hover:text-brand-700">{p.name}</Link>
                        <StatusBadge status={p.status} />
                      </li>
                    ))}
                  </ul>
                )}
                {s.productList.length > 8 && <p className="mt-2 text-xs text-[#667085]">and {s.products - 8} more</p>}
              </section>
            )}

            {s.payouts.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-[#101828] mb-2">Payouts</h3>
                <ul className="flex flex-col gap-2">
                  {s.payouts.slice(0, 6).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-[#344054]">{p.ref} · <span className="font-semibold">{ksh(p.net)}</span></span>
                      <Badge tone={payoutTone[p.status]}>{p.status === 'paid' ? `Paid ${shortDate(p.paidAt!)}` : p.status === 'scheduled' ? `Due ${day(p.scheduledFor)}` : 'Cancelled'}</Badge>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {s.note && (
              <section>
                <h3 className="text-sm font-semibold text-[#101828] mb-1">Staff notes</h3>
                <p className="text-sm text-[#475467] whitespace-pre-line">{s.note}</p>
              </section>
            )}
          </div>
        )}
      </Drawer>

      {s && (
        <Modal
          open={!!confirm}
          onClose={() => { setConfirm(null); setReasonError(''); }}
          title={{ reject: 'Reject application?', suspend: `Suspend ${s.store}?`, delete: `Delete ${s.store}?`, payout: `Pay out ${s.store}` }[confirm ?? 'reject']}
          description={{
            reject: 'The applicant is emailed the reason. You can reopen the application later.',
            suspend: `Their ${s.liveProducts} live product${s.liveProducts === 1 ? ' is' : 's are'} hidden from the store immediately and restored if you reactivate them. Open orders must still be fulfilled.`,
            delete: 'This removes the application completely. Use Reject instead if you want to keep a record.',
            payout: `Delivered sales not yet paid out, less ${s.commission}% commission.`,
          }[confirm ?? 'reject']}
          footer={<>
            <button className={btn.secondary} onClick={() => setConfirm(null)}>Cancel</button>
            <button className={confirm === 'payout' ? btn.primary : btn.danger} disabled={!!busy} onClick={submitConfirm}>
              {busy && <Loader2 size={16} className="animate-spin" />}
              {{ reject: 'Reject', suspend: 'Suspend', delete: 'Delete', payout: `Schedule ${ksh(s.available)}` }[confirm ?? 'reject']}
            </button>
          </>}
        >
          {(confirm === 'reject' || confirm === 'suspend') && (
            <Field label="Reason" required error={reasonError} hint="Sent to the seller by email">
              <textarea rows={3} className={textarea} value={reason} maxLength={500} autoFocus onChange={(e) => { setReason(e.target.value); setReasonError(''); }} />
            </Field>
          )}
          {confirm === 'payout' && (
            <div className="flex flex-col gap-4">
              <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
                <dt className="text-[#475467]">Delivered sales</dt><dd className="text-right tabular-nums">{ksh(s.availableGross)}</dd>
                <dt className="text-[#475467]">Commission ({s.commission}%)</dt><dd className="text-right tabular-nums">- {ksh(s.availableGross - s.available)}</dd>
                <dt className="font-semibold text-[#101828]">Net payout</dt><dd className="text-right tabular-nums font-semibold text-[#101828]">{ksh(s.available)}</dd>
              </dl>
              <p className="text-sm text-[#475467]">To {s.payoutMethod === 'mpesa' ? 'M-Pesa' : 'bank'} <span className="font-mono">{s.payoutAccount}</span></p>
              <Field label="Pay on"><input type="date" className={input} min={todayIso()} value={payDate} onChange={(e) => setPayDate(e.target.value)} /></Field>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Add / edit seller
// ---------------------------------------------------------------------------

const KENYA_COUNTIES = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu', 'Machakos', 'Kajiado', 'Uasin Gishu', 'Kilifi', 'Nyeri', 'Meru', 'Kakamega', 'Kisii', 'Bungoma', 'Kericho', 'Embu', 'Laikipia', 'Narok', 'Murang’a', 'Kirinyaga', 'Nyandarua', 'Trans Nzoia', 'Kwale', 'Garissa', 'Other'];

function SellerForm({ seller, onClose, onSaved }: { seller?: SellerDetail; onClose: () => void; onSaved: (s: SellerDetail) => void }) {
  const [f, setF] = useState({
    store: seller?.store ?? '', owner: seller?.owner ?? '', email: seller?.email ?? '', phone: seller?.phone ?? '',
    county: seller?.county ?? '', kraPin: seller?.kraPin ?? '', category: seller?.category ?? '',
    commission: String(seller?.commission ?? 10), payoutMethod: seller?.payoutMethod ?? 'mpesa', payoutAccount: seller?.payoutAccount ?? '', note: seller?.note ?? '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF((x) => ({ ...x, [k]: e.target.value })); setError(''); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (f.store.trim().length < 2) return setError('Enter the store name.');
    if (f.owner.trim().length < 2) return setError('Enter the owner’s name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setError('Enter a valid email address.');
    if (!/^\+?[0-9 ]{9,16}$/.test(f.phone.trim())) return setError('Enter a valid phone number, e.g. +254 712 345 678.');
    if (f.kraPin.trim() && !/^[AP]\d{9}[A-Z]$/i.test(f.kraPin.trim())) return setError('KRA PIN looks like P051234567A.');
    const commission = Number(f.commission);
    if (f.commission === '' || !(commission >= 0 && commission <= 50)) return setError('Commission must be between 0 and 50%.');

    const body: SellerInput = {
      store: f.store.trim(), owner: f.owner.trim(), email: f.email.trim(), phone: f.phone.trim(), county: f.county,
      kraPin: f.kraPin.trim().toUpperCase() || undefined, category: f.category.trim(), commission,
      payoutMethod: f.payoutMethod, payoutAccount: f.payoutAccount.trim(), note: f.note.trim(),
    };
    setSaving(true);
    try {
      onSaved(seller ? await sellersApi.update(seller.id, body) : await sellersApi.create(body));
    } catch (ex) {
      setError(apiErrorMessage(ex));
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      width="max-w-2xl"
      title={seller ? `Edit ${seller.store}` : 'Add seller'}
      description={seller ? undefined : 'Record an application received by email or in person. It starts under Applications for review.'}
      footer={<><button className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} form="seller-form" disabled={saving}>{saving && <Loader2 size={16} className="animate-spin" />} {seller ? 'Save changes' : 'Add seller'}</button></>}
    >
      <form id="seller-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Store name" required><input className={input} value={f.store} onChange={set('store')} maxLength={80} autoFocus /></Field>
        <Field label="Owner name" required><input className={input} value={f.owner} onChange={set('owner')} maxLength={80} /></Field>
        <Field label="Email" required><input className={input} type="email" value={f.email} onChange={set('email')} maxLength={255} /></Field>
        <Field label="Phone" required><input className={input} type="tel" value={f.phone} onChange={set('phone')} placeholder="+254 712 345 678" /></Field>
        <Field label="County">
          <select className={input} value={f.county} onChange={set('county')}>
            <option value="">Select county</option>
            {f.county && !KENYA_COUNTIES.includes(f.county) && <option>{f.county}</option>}
            {KENYA_COUNTIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="KRA PIN"><input className={input + ' font-mono uppercase'} value={f.kraPin} onChange={set('kraPin')} maxLength={11} placeholder="P051234567A" /></Field>
        <Field label="Main category" hint="What they mainly sell"><input className={input} value={f.category} onChange={set('category')} maxLength={60} /></Field>
        <Field label="Commission (%)"><input className={input} type="number" min={0} max={50} step={0.5} value={f.commission} onChange={set('commission')} /></Field>
        <Field label="Payout method">
          <select className={input} value={f.payoutMethod} onChange={set('payoutMethod')}>
            <option value="mpesa">M-Pesa</option>
            <option value="bank">Bank transfer</option>
          </select>
        </Field>
        <Field label={f.payoutMethod === 'mpesa' ? 'M-Pesa number or till' : 'Bank and account number'} hint="Needed before approval">
          <input className={input} value={f.payoutAccount} onChange={set('payoutAccount')} maxLength={120} placeholder={f.payoutMethod === 'mpesa' ? '0712 345 678' : 'Equity Bank — 0180291234567'} />
        </Field>
        <div className="sm:col-span-2"><Field label="Staff notes" hint="Only staff see this"><textarea rows={2} className={textarea} value={f.note} onChange={set('note')} maxLength={1000} /></Field></div>
        {error && <p className="sm:col-span-2 text-sm text-[#B42318]">{error}</p>}
      </form>
    </Modal>
  );
}
