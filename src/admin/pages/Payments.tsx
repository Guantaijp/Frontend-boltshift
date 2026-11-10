import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownLeft, Banknote, Clock, CreditCard, Download, Plus, RefreshCw, RotateCcw, Send, Smartphone, XCircle } from 'lucide-react';
import { useAdmin } from '../auth';
import { apiErrorMessage } from '../../config/apiClient';
import { currencyLocale, formatMoney } from '../../config/store';
import { AdminPayment, PaymentIssue, PaymentsSummary, UnpaidOrder, paymentsAdminApi, paymentsChanged } from '../payments';
import { ordersChanged } from '../orders';
import { downloadCsv, dateStamp } from '../csv';
import { Badge, Card, EmptyRows, Field, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Tabs, btn, input, td, th, useToasts } from '../ui';

const PER_PAGE = 25;
const tone = { paid: 'green', pending: 'amber', failed: 'red', cancelled: 'gray', refunded: 'gray' } as const;
const methodLabel = { mpesa: 'M-Pesa', card: 'Card', cod: 'Cash' } as const;
const fmt = (d: string) => new Date(d).toLocaleString(currencyLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const isRefund = (p: AdminPayment) => p.provider === 'refund';
const providerNote = (p: AdminPayment) =>
  isRefund(p) ? 'Refund' : p.provider === 'mpesa_manual' ? 'Recorded manually' : p.provider === 'cash' ? 'Cash collected' : p.environment === 'sandbox' ? 'Sandbox' : '';

function MethodCell({ method, note }: { method: AdminPayment['method']; note?: string }) {
  const Icon = method === 'mpesa' ? Smartphone : method === 'card' ? CreditCard : Banknote;
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Icon size={15} className={method === 'mpesa' ? 'text-[#067647]' : 'text-brand-700'} />
      <span>{methodLabel[method]}{note && <span className="block text-xs text-[#667085]">{note}</span>}</span>
    </span>
  );
}

type View = 'payments' | 'unpaid';
type RecordForm = { orderNo: string; method: 'cod' | 'mpesa'; reference: string };

/** Admin → Payments: every payment attempt, orders still owing money, and problems to sort out. */
export default function Payments() {
  const { can } = useAdmin();
  const editable = can('payments', 'edit');
  const canOrders = can('orders');
  const { notify, failMessage, toasts } = useToasts();

  const [view, setView] = useState<View>('payments');
  const [rows, setRows] = useState<AdminPayment[] | null>(null);
  const [summary, setSummary] = useState<PaymentsSummary | null>(null);
  const [issues, setIssues] = useState<PaymentIssue[]>([]);
  const [unpaid, setUnpaid] = useState<UnpaidOrder[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [q, setQ] = useState('');
  const [method, setMethod] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [recordOpen, setRecordOpen] = useState(false);
  const [form, setForm] = useState<RecordForm>({ orderNo: '', method: 'cod', reference: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [promptFor, setPromptFor] = useState<UnpaidOrder | null>(null);
  const [promptPhone, setPromptPhone] = useState('');
  const [promptError, setPromptError] = useState('');

  const load = useCallback(() => {
    setLoadError('');
    return Promise.all([
      paymentsAdminApi
        .list({ search: q.trim() || undefined, method: method === 'all' ? undefined : method, status: status === 'all' ? undefined : status })
        .then((r) => { setRows(r.payments); setSummary(r.summary); setIssues(r.issues ?? []); }),
      paymentsAdminApi.unpaid().then(setUnpaid),
    ]).catch((err) => setLoadError(apiErrorMessage(err)));
  }, [q, method, status]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);
  useEffect(() => setPage(1), [q, method, status]);

  // While a prompt is open, keep checking so the result shows up without a manual refresh.
  useEffect(() => {
    if (!summary?.pending) return;
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [summary?.pending, load]);

  /** After anything that changes money: reload here and refresh the sidebar badges. */
  const changed = () => { paymentsChanged(); ordersChanged(); return load(); };

  const recheck = async (p: AdminPayment) => {
    setBusyId(p.id);
    try {
      const r = await paymentsAdminApi.recheck(p.id);
      notify(
        r.status === 'pending' ? `${p.orderNo}: still waiting for the customer.`
          : r.status === 'paid' ? `${p.orderNo}: paid — ${r.message}`
          : p.status !== 'pending' ? `${p.orderNo}: M-Pesa still shows it as not paid.`
          : `${p.orderNo}: ${r.status} — ${r.message}`,
      );
      await changed();
    } catch (err) {
      failMessage(apiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const openRecord = (prefill?: Partial<RecordForm>) => {
    setForm({ orderNo: '', method: 'cod', reference: '', ...prefill });
    setFormError('');
    setRecordOpen(true);
  };

  const record = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.orderNo.trim()) return setFormError('Enter the order number.');
    if (form.method === 'mpesa' && !/^[A-Za-z0-9]{8,12}$/.test(form.reference.trim())) return setFormError('Enter the M-Pesa code, e.g. QK71ABC123.');
    setSaving(true);
    try {
      const r = await paymentsAdminApi.record({ orderNo: form.orderNo.trim(), method: form.method, reference: form.reference.trim() || undefined });
      notify(`${r.orderNo} marked paid (${formatMoney(r.amount, 2)}).`);
      setRecordOpen(false);
      await changed();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openPrompt = (o: UnpaidOrder) => {
    setPromptFor(o);
    setPromptPhone(o.phone);
    setPromptError('');
  };

  const sendPrompt = async (e: FormEvent) => {
    e.preventDefault();
    if (!promptFor) return;
    if (!/^\+?[0-9 ]{9,15}$/.test(promptPhone.trim())) return setPromptError('Enter an M-Pesa number, e.g. 0712 345 678.');
    setSaving(true);
    setPromptError('');
    try {
      const r = await paymentsAdminApi.prompt({ orderNo: promptFor.orderNo, phone: promptPhone.trim() });
      notify(`Prompt for ${formatMoney(r.amount)} sent to ${r.phone}. It updates here once they enter their PIN.`);
      setPromptFor(null);
      setView('payments');
      await changed();
    } catch (err) {
      setPromptError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => rows && downloadCsv(`payments-${dateStamp()}.csv`, rows, [
    ['Date', (p) => p.paidAt ?? p.createdAt],
    ['Order', (p) => p.orderNo],
    ['Type', (p) => (isRefund(p) ? 'Refund' : 'Payment')],
    ['Method', (p) => methodLabel[p.method]],
    ['Status', (p) => p.status],
    ['Amount', (p) => (isRefund(p) ? -p.amount : p.amount)],
    ['Currency', (p) => p.currency],
    ['Reference', (p) => p.reference],
    ['Payer', (p) => p.payerName],
    ['Phone', (p) => p.phone],
    ['Recorded by', (p) => p.recordedBy],
    ['Note', (p) => p.message],
  ]);

  const orderLink = (orderNo: string) =>
    canOrders
      ? <Link to={`/orders/${orderNo}`} className="font-medium text-[#101828] hover:text-brand-700">{orderNo}</Link>
      : <span className="font-medium text-[#101828]">{orderNo}</span>;

  const stats = summary ? [
    {
      icon: <ArrowDownLeft size={20} />, tone: 'bg-[#ECFDF3] text-[#067647]', label: 'Collected (30 days)', value: formatMoney(summary.collected30d),
      sub: `${summary.paidCount30d} payment${summary.paidCount30d === 1 ? '' : 's'}${summary.refunded30d ? ` · ${formatMoney(summary.refunded30d)} refunded` : ''}`,
    },
    { icon: <Clock size={20} />, tone: 'bg-[#FFFAEB] text-[#B54708]', label: 'Prompts open now', value: String(summary.pending), sub: 'Waiting for a PIN', onClick: summary.pending ? () => { setView('payments'); setStatus('pending'); } : undefined },
    { icon: <XCircle size={20} />, tone: 'bg-[#FEF3F2] text-[#B42318]', label: 'Failed / cancelled (30 days)', value: String(summary.failed30d), sub: 'Customer can retry', onClick: summary.failed30d ? () => { setView('payments'); setStatus('failed'); } : undefined },
    { icon: <AlertTriangle size={20} />, tone: 'bg-accent-50 text-accent-700', label: 'Unpaid open orders', value: String(summary.unpaidOrders), sub: 'Incl. cash on delivery', onClick: () => setView('unpaid') },
  ] : [];

  const pages = Math.max(1, Math.ceil((rows?.length ?? 0) / PER_PAGE));
  const pageRows = rows?.slice((page - 1) * PER_PAGE, page * PER_PAGE) ?? [];

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every payment attempt for your orders, straight from M-Pesa and your records."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/settings?tab=payments" className={btn.secondary}>Payment settings</Link>
            <button className={btn.secondary} onClick={exportCsv} disabled={!rows?.length}><Download size={16} /> Export CSV</button>
            {editable && <button className={btn.primary} onClick={() => openRecord()}><Plus size={16} /> Record payment</button>}
          </div>
        }
      />

      {stats.length > 0 && (
        <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(200px,1fr))] mb-6">
          {stats.map((s) => {
            const body = (
              <>
                <span className={`flex items-center justify-center shrink-0 w-11 h-11 rounded-lg ${s.tone}`}>{s.icon}</span>
                <div>
                  <p className="text-sm text-[#475467]">{s.label}</p>
                  <p className="text-2xl font-semibold text-[#101828] tabular-nums">{s.value}</p>
                  <p className="text-xs text-[#667085]">{s.sub}</p>
                </div>
              </>
            );
            const cls = 'flex items-center gap-4 rounded-xl border border-[#EAECF0] bg-white p-5 text-left';
            return s.onClick
              ? <button key={s.label} type="button" onClick={s.onClick} className={cls + ' hover:border-brand-300 hover:shadow-sm transition'}>{body}</button>
              : <div key={s.label} className={cls}>{body}</div>;
          })}
        </div>
      )}

      {issues.length > 0 && (
        <div className="mb-6 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#B54708]"><AlertTriangle size={16} /> Needs attention ({issues.length})</p>
          <ul className="mt-3 flex flex-col divide-y divide-[#FEF0C7]">
            {issues.map((i) => (
              <li key={`${i.kind}-${i.orderNo}`} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm text-[#344054]">
                <span>
                  <span className="font-semibold">{i.orderNo}</span> · {i.message}{' '}
                  <span className="text-[#667085]">{i.kind === 'refund' ? `${formatMoney(i.amount, 2)} to refund` : `${formatMoney(i.amount, 2)} expected`} · {fmt(i.at)}</span>
                </span>
                {canOrders && (
                  <Link to={`/orders/${i.orderNo}`} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:text-brand-800">
                    {i.kind === 'refund' ? <><RotateCcw size={14} /> Refund on order</> : 'Open order'}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {issues.some((i) => i.kind === 'underpaid') && <p className="mt-2 text-xs text-[#B54708]">Underpaid: confirm with M-Pesa, then refund it or have the customer pay the rest and record the full payment.</p>}
        </div>
      )}

      <Card padded={false}>
        <div className="px-4 pt-4">
          <Tabs<View> value={view} onChange={setView} tabs={[
            { value: 'payments', label: 'All payments', count: rows?.length },
            { value: 'unpaid', label: 'Unpaid orders', count: unpaid?.length },
          ]} />
        </div>

        {loadError ? (
          <p role="alert" className="m-4 rounded-lg bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">{loadError} <button className="font-semibold underline" onClick={load}>Try again</button></p>
        ) : view === 'payments' ? (
          <>
            <div className="flex flex-wrap gap-3 p-4">
              <SearchInput value={q} onChange={setQ} placeholder="Order no., M-Pesa code, payer or phone" />
              <Select label="Method" value={method} onChange={setMethod} options={[['all', 'All methods'], ['mpesa', 'M-Pesa'], ['card', 'Card'], ['cod', 'Cash']]} />
              <Select label="Status" value={status} onChange={setStatus} options={[['all', 'Any status'], ['paid', 'Paid'], ['pending', 'Pending'], ['failed', 'Failed'], ['cancelled', 'Cancelled'], ['refunded', 'Refunded']]} />
              <button className={btn.secondary} onClick={load} aria-label="Refresh"><RefreshCw size={16} /></button>
            </div>
            {rows === null ? (
              <p className="px-4 pb-8 text-sm text-[#475467]">Loading payments…</p>
            ) : (
              <>
                <Table
                  head={<><th className={th}>Date</th><th className={th}>Reference</th><th className={th}>Method</th><th className={th}>Payer</th><th className={th}>Order</th><th className={th}>Status</th><th className={th + ' text-right'}>Amount</th><th className={th + ' text-right'}><span className="sr-only">Actions</span></th></>}
                  empty={rows.length === 0 && <EmptyRows title="No payments yet" message={q || method !== 'all' || status !== 'all' ? 'Nothing matches these filters.' : 'Payments appear here as soon as customers pay for orders.'} />}
                >
                  {pageRows.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className={td + ' whitespace-nowrap'}>{fmt(p.paidAt ?? p.createdAt)}</td>
                      <td className={td}><span className="font-mono text-xs text-[#101828]">{p.reference || '—'}</span></td>
                      <td className={td}><MethodCell method={p.method} note={providerNote(p)} /></td>
                      <td className={td + ' whitespace-nowrap'}><p className="text-[#101828]">{p.payerName || '—'}</p><p className="text-xs">{p.phone}</p></td>
                      <td className={td + ' whitespace-nowrap'}>{orderLink(p.orderNo)}</td>
                      <td className={td}>
                        <Badge tone={tone[p.status]}>{p.status.charAt(0).toUpperCase() + p.status.slice(1)}</Badge>
                        {p.message && (p.status !== 'paid' || /refund|duplicate/i.test(p.message)) && <p className={`mt-1 text-xs max-w-[240px] ${p.status === 'paid' ? 'text-[#B54708]' : ''}`}>{p.message}</p>}
                        {p.recordedBy && <p className="mt-1 text-xs">By {p.recordedBy}</p>}
                      </td>
                      <td className={td + ` text-right tabular-nums font-semibold whitespace-nowrap ${isRefund(p) ? 'text-[#B42318]' : 'text-[#101828]'}`}>{isRefund(p) ? '−' : ''}{formatMoney(p.amount, 2)}</td>
                      <td className={td + ' text-right whitespace-nowrap'}>
                        {/* Open prompts, and closed ones M-Pesa may still have taken money for (a late PIN). */}
                        {p.method === 'mpesa' && !p.recordedBy && ['pending', 'failed', 'cancelled'].includes(p.status) && (
                          <button className="text-sm font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-50" disabled={busyId === p.id} onClick={() => recheck(p)}>
                            {busyId === p.id ? 'Checking…' : 'Check with M-Pesa'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </Table>
                {rows.length > PER_PAGE && <Pagination page={page} pages={pages} total={rows.length} onPage={setPage} />}
              </>
            )}
          </>
        ) : unpaid === null ? (
          <p className="p-4 text-sm text-[#475467]">Loading unpaid orders…</p>
        ) : (
          <Table
            head={<><th className={th}>Order</th><th className={th}>Customer</th><th className={th}>Method</th><th className={th}>Order status</th><th className={th}>Last attempt</th><th className={th + ' text-right'}>Amount due</th><th className={th + ' text-right'}><span className="sr-only">Actions</span></th></>}
            empty={unpaid.length === 0 && <EmptyRows title="Nothing unpaid" message="Every open order has been paid." />}
          >
            {unpaid.map((o) => (
              <tr key={o.orderNo} className="hover:bg-[#F9FAFB]">
                <td className={td + ' whitespace-nowrap'}>{orderLink(o.orderNo)}<p className="text-xs">{fmt(o.createdAt)}</p></td>
                <td className={td + ' whitespace-nowrap'}><p className="text-[#101828]">{o.customer || '—'}</p><p className="text-xs">{o.phone}</p></td>
                <td className={td}><MethodCell method={o.method} /></td>
                <td className={td}><StatusBadge status={o.status} /></td>
                <td className={td}>
                  {o.lastAttempt
                    ? <><Badge tone={tone[o.lastAttempt.status]}>{o.lastAttempt.status.charAt(0).toUpperCase() + o.lastAttempt.status.slice(1)}</Badge><p className="mt-1 text-xs max-w-[220px]">{o.lastAttempt.message}</p></>
                    : <span className="text-xs text-[#667085]">{o.method === 'cod' ? 'Pays on delivery' : 'No attempt yet'}</span>}
                </td>
                <td className={td + ' text-right tabular-nums font-semibold text-[#101828] whitespace-nowrap'}>{formatMoney(o.total, 2)}</td>
                <td className={td + ' text-right whitespace-nowrap'}>
                  {editable && (
                    <div className="flex justify-end gap-2">
                      <button className={btn.secondary + ' h-9'} disabled={o.lastAttempt?.status === 'pending'} title={o.lastAttempt?.status === 'pending' ? 'A prompt is already open' : undefined} onClick={() => openPrompt(o)}>
                        <Send size={14} /> M-Pesa prompt
                      </button>
                      <button className={btn.secondary + ' h-9'} onClick={() => openRecord({ orderNo: o.orderNo, method: o.method === 'cod' ? 'cod' : 'mpesa' })}>Record</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal
        open={recordOpen}
        onClose={() => !saving && setRecordOpen(false)}
        title="Record a payment"
        description="For cash collected on delivery, or an M-Pesa payment the customer sent straight to the paybill. The order is marked paid."
        footer={<>
          <button className={btn.secondary} onClick={() => setRecordOpen(false)} disabled={saving}>Cancel</button>
          <button className={btn.primary} form="record-payment" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Mark order paid'}</button>
        </>}
      >
        <form id="record-payment" onSubmit={record} className="flex flex-col gap-4">
          <Field label="Order number" required>
            <input className={input} value={form.orderNo} onChange={(e) => setForm({ ...form, orderNo: e.target.value.toUpperCase() })} placeholder="ORD-100042" autoFocus={!form.orderNo} />
          </Field>
          {(() => {
            const o = unpaid?.find((u) => u.orderNo === form.orderNo.trim());
            return o && <p className="-mt-2 text-xs text-[#475467]">{o.customer} · {formatMoney(o.total, 2)} due</p>;
          })()}
          <Field label="How was it paid?">
            <select className={input} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as 'cod' | 'mpesa' })}>
              <option value="cod">Cash on delivery</option>
              <option value="mpesa">M-Pesa (paid to the paybill directly)</option>
            </select>
          </Field>
          <Field label={form.method === 'mpesa' ? 'M-Pesa code' : 'Receipt or note (optional)'} required={form.method === 'mpesa'}>
            <input className={input + ' font-mono uppercase'} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value.toUpperCase() })} placeholder={form.method === 'mpesa' ? 'QK71ABC123' : ''} maxLength={40} autoFocus={!!form.orderNo} />
          </Field>
          {formError && <p role="alert" className="text-sm text-[#D92D20]">{formError}</p>}
        </form>
      </Modal>

      <Modal
        open={!!promptFor}
        onClose={() => !saving && setPromptFor(null)}
        title="Send M-Pesa prompt"
        description={promptFor ? `${promptFor.orderNo} · ${formatMoney(promptFor.total, 2)}. The customer gets a PIN request on their phone; the order is marked paid as soon as they pay.` : ''}
        footer={<>
          <button className={btn.secondary} onClick={() => setPromptFor(null)} disabled={saving}>Cancel</button>
          <button className={btn.primary} form="send-prompt" type="submit" disabled={saving}>{saving ? 'Sending…' : 'Send prompt'}</button>
        </>}
      >
        <form id="send-prompt" onSubmit={sendPrompt} className="flex flex-col gap-4">
          <Field label="M-Pesa number" hint="Defaults to the phone on the order." required>
            <input className={input} value={promptPhone} onChange={(e) => setPromptPhone(e.target.value)} placeholder="0712 345 678" inputMode="tel" autoFocus />
          </Field>
          {promptFor?.method === 'cod' && <p className="text-xs text-[#475467]">This is a cash-on-delivery order. If they pay by M-Pesa, it switches to M-Pesa and the rider won’t collect cash.</p>}
          {promptError && <p role="alert" className="text-sm text-[#D92D20]">{promptError}</p>}
        </form>
      </Modal>
      {toasts}
    </>
  );
}
