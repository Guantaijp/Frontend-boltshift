import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Ban, Download, Mail, MapPin, MessageSquare, Phone, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAdmin } from '../auth';
import { apiErrorMessage } from '../../config/apiClient';
import { currencyLocale, formatMoney } from '../../config/store';
import {
  BLOCK_REASONS, CustomerDetail as Detail, CustomerList, CustomerListQuery, CustomerRow, CustomerSort, Segment, customersApi, segmentLabel,
} from '../customers';
import { dateStamp, downloadCsv } from '../csv';
import { Badge, Card, EmptyRows, Field, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Tabs, Toggle, btn, input, td, textarea, th, useToasts } from '../ui';
import { NotFound } from '../AdminLayout';

const PER_PAGE = 10;
const segTone = { new: 'brand', returning: 'gray', vip: 'violet', none: 'amber' } as const;
const SORTS: [CustomerSort, string][] = [['spent', 'Top spenders'], ['orders', 'Most orders'], ['last_order', 'Last ordered'], ['recent', 'Newest'], ['name', 'Name A–Z']];
const methodLabel = { mpesa: 'M-Pesa', card: 'Card', cod: 'Cash on delivery' } as const;

const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString(currencyLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const fmtDateTime = (d: string | null) => (d ? new Date(d).toLocaleString(currencyLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

/** Debounced copy of a value (search box → API). */
function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function CustomersList() {
  const navigate = useNavigate();
  const { notify, failMessage, toasts } = useToasts();
  // Filters live in the URL so Back from a customer returns to the same view.
  const [params, setParams] = useSearchParams();
  const seg = (params.get('segment') ?? 'all') as Segment | 'all';
  const county = params.get('county') ?? 'all';
  const status = params.get('status') ?? 'all';
  const sort = (params.get('sort') ?? 'spent') as CustomerSort;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [q, setQ] = useState(params.get('q') ?? '');
  const search = useDebounced(q.trim());

  const set = useCallback((patch: Record<string, string | number | null>, resetPage = true) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === '' || v === 'all' || (k === 'sort' && v === 'spent') || (k === 'page' && v === 1)) next.delete(k);
        else next.set(k, String(v));
      }
      if (resetPage) next.delete('page');
      return next;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => {
    if (search !== (params.get('q') ?? '')) set({ q: search });
  }, [search, params, set]);

  const query: CustomerListQuery = {
    segment: seg === 'all' ? undefined : seg,
    county: county === 'all' ? undefined : county,
    status: status === 'all' ? undefined : (status as 'active' | 'blocked'),
    sort,
    search: search || undefined,
  };
  const key = JSON.stringify(query);

  const [list, setList] = useState<CustomerList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setLoading(true);
    customersApi
      .list({ ...(JSON.parse(key) as CustomerListQuery), page, perPage: PER_PAGE })
      .then((r) => {
        if (!live) return;
        setList(r);
        setError(null);
        // Filters changed under a later page (or rows were removed): jump to the last page.
        const pages = Math.max(1, Math.ceil(r.total / PER_PAGE));
        if (page > pages) set({ page: pages }, false);
      })
      .catch((e) => live && setError(apiErrorMessage(e, 'Couldn’t load customers.')))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [key, page, reload, set]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const r = await customersApi.list({ ...query, page: 1, perPage: 5000 });
      if (!r.customers.length) return failMessage('No customers match these filters.');
      downloadCsv<CustomerRow>(`customers-${dateStamp()}.csv`, r.customers, [
        ['Name', (c) => c.name],
        ['Email', (c) => c.email],
        ['Phone', (c) => c.phone],
        ['County', (c) => c.county],
        ['Segment', (c) => segmentLabel[c.segment]],
        ['Status', (c) => (c.status === 'blocked' ? 'Blocked' : 'Active')],
        ['Orders', (c) => c.orders],
        [`Total spent (${r.currency})`, (c) => c.spent.toFixed(2)],
        ['Last order', (c) => (c.lastOrderAt ? c.lastOrderAt.slice(0, 10) : '')],
        ['Joined', (c) => c.joinedAt.slice(0, 10)],
      ]);
      notify(`Exported ${r.customers.length} customer${r.customers.length === 1 ? '' : 's'}.`);
    } catch (e) {
      failMessage(apiErrorMessage(e, 'Couldn’t export customers.'));
    } finally {
      setExporting(false);
    }
  };

  const counts = list?.counts;
  const rows = list?.customers ?? [];
  const pages = Math.max(1, Math.ceil((list?.total ?? 0) / PER_PAGE));

  return (
    <>
      <PageHeader
        title="Customers"
        description={counts ? `${counts.all.toLocaleString()} registered customer${counts.all === 1 ? '' : 's'}` : 'Loading…'}
        actions={<button className={btn.secondary} onClick={exportCsv} disabled={exporting || !list}><Download size={16} /> {exporting ? 'Exporting…' : 'Export'}</button>}
      />
      <Card padded={false}>
        <div className="px-4 pt-4">
          <Tabs<Segment | 'all'> value={seg} onChange={(v) => set({ segment: v })} tabs={[
            { value: 'all', label: 'All', count: counts?.all },
            { value: 'vip', label: 'VIP', count: counts?.vip },
            { value: 'returning', label: 'Returning', count: counts?.returning },
            { value: 'new', label: 'New', count: counts?.new },
            { value: 'none', label: 'No orders', count: counts?.none },
          ]} />
        </div>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchInput value={q} onChange={setQ} placeholder="Name, email or phone" />
          <Select label="County" value={county} onChange={(v) => set({ county: v })} options={[['all', 'All counties'], ...(list?.counties ?? []).map((c) => [c, c] as [string, string])]} />
          <Select label="Status" value={status} onChange={(v) => set({ status: v })} options={[['all', 'Any status'], ['active', 'Active'], ['blocked', 'Blocked']]} />
          <Select label="Sort" value={sort} onChange={(v) => set({ sort: v })} options={SORTS} />
          {list && seg === 'vip' && <span className="text-xs text-[#667085]">VIP = spent {formatMoney(list.vipMinSpend)} or more</span>}
        </div>
        {error ? (
          <div className="px-4 pb-6 flex flex-wrap items-center gap-3 text-sm text-[#B42318]">
            {error}
            <button className={btn.secondary + ' h-9'} onClick={() => setReload((n) => n + 1)}><RefreshCw size={14} /> Retry</button>
          </div>
        ) : (
          <div className={loading && list ? 'opacity-60 transition-opacity' : ''}>
            <Table
              head={<><th className={th}>Customer</th><th className={th}>Phone</th><th className={th}>County</th><th className={th}>Segment</th><th className={th + ' text-right'}>Orders</th><th className={th + ' text-right'}>Total spent</th><th className={th}>Last order</th></>}
              empty={!list && loading
                ? <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-[#667085]">Loading customers…</td></tr>
                : rows.length === 0 && <EmptyRows title="No customers found" message={counts?.all ? 'Try a different search or filter.' : 'Customers appear here once they sign up on the store.'} />}
            >
              {rows.map((c) => (
                <tr key={c.id} className="cursor-pointer hover:bg-[#F9FAFB]" onClick={() => navigate(`/customers/${c.id}`)}>
                  <td className={td}>
                    <div className="flex items-center gap-3 min-w-[220px]">
                      <span className="flex items-center justify-center shrink-0 w-9 h-9 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold">{initials(c.name)}</span>
                      <span className="min-w-0">
                        <Link to={`/customers/${c.id}`} onClick={(e) => e.stopPropagation()} className="block font-medium text-[#101828] hover:text-brand-700">{c.name}</Link>
                        <span className="block text-xs truncate">{c.email}</span>
                      </span>
                      {c.status === 'blocked' && <Badge tone="red">Blocked</Badge>}
                    </div>
                  </td>
                  <td className={td + ' whitespace-nowrap'}>{c.phone || '—'}</td>
                  <td className={td}>{c.county || '—'}</td>
                  <td className={td}><Badge tone={segTone[c.segment]}>{segmentLabel[c.segment]}</Badge></td>
                  <td className={td + ' text-right tabular-nums'}>{c.orders}</td>
                  <td className={td + ' text-right tabular-nums font-medium text-[#101828] whitespace-nowrap'}>{formatMoney(c.spent)}</td>
                  <td className={td + ' whitespace-nowrap'}>{fmtDate(c.lastOrderAt)}</td>
                </tr>
              ))}
            </Table>
          </div>
        )}
        {!error && rows.length > 0 && <Pagination page={page} pages={pages} total={list?.total ?? 0} onPage={(p) => set({ page: p }, false)} />}
      </Card>
      {toasts}
    </>
  );
}

export function CustomerDetail() {
  const { id = '' } = useParams();
  const { can } = useAdmin();
  const editable = can('customers', 'edit');
  const canSeeOrders = can('orders', 'view');
  const { notify, failMessage, toasts } = useToasts();

  const [c, setC] = useState<Detail | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState('');

  const [block, setBlock] = useState(false);
  const [reason, setReason] = useState<string>(BLOCK_REASONS[0]);
  const [message, setMessage] = useState(false);
  const [channel, setChannel] = useState<'sms' | 'email'>('sms');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [msgError, setMsgError] = useState('');

  const load = useCallback(() => {
    setState('loading');
    customersApi.get(id)
      .then((d) => { setC(d); setNotes(d.notes); setState('ready'); })
      .catch((e) => {
        const status = (e as { response?: { status?: number } }).response?.status;
        if (status === 404 || status === 400) setState('missing');
        else { setLoadError(apiErrorMessage(e, 'Couldn’t load this customer.')); setState('error'); }
      });
  }, [id]);
  useEffect(load, [load]);

  if (state === 'missing') return <NotFound title="Customer not found" message="This customer doesn’t exist or was removed." backTo="/customers" backLabel="Back to customers" />;
  if (state === 'error') return (
    <div className="flex flex-col items-start gap-3 text-sm text-[#B42318]">
      {loadError}
      <button className={btn.secondary} onClick={load}><RefreshCw size={16} /> Retry</button>
    </div>
  );
  if (!c) return <p className="text-sm text-[#667085]">Loading customer…</p>;

  /** Runs a change and swaps in the fresh customer from the response. */
  const act = async (fn: () => Promise<Detail>, ok: string) => {
    setBusy(true);
    try {
      const d = await fn();
      setC(d);
      notify(ok);
      return true;
    } catch (e) {
      failMessage(apiErrorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openMessage = () => {
    setChannel(c.phone ? 'sms' : 'email');
    setSubject('');
    setBody('');
    setMsgError('');
    setMessage(true);
  };
  const send = async () => {
    if (!body.trim()) return setMsgError('Write a message.');
    if (channel === 'email' && !subject.trim()) return setMsgError('Add a subject.');
    setBusy(true);
    setMsgError('');
    try {
      const r = await customersApi.message(c.id, { channel, body, subject: channel === 'email' ? subject : undefined });
      setMessage(false);
      notify(`${channel === 'sms' ? 'SMS' : 'Email'} sent to ${r.to}`);
    } catch (e) {
      setMsgError(apiErrorMessage(e, 'The message couldn’t be sent.'));
    } finally {
      setBusy(false);
    }
  };

  const address = c.addresses.find((a) => a.isDefault) ?? c.addresses[0];
  const notesDirty = notes !== c.notes;
  const smsParts = body.length > 160 ? Math.ceil(body.length / 153) : 1;

  return (
    <>
      <PageHeader
        back={<Link to="/customers" className="inline-flex items-center gap-2 text-sm font-semibold text-[#475467] hover:text-[#101828]"><ArrowLeft size={16} /> Back to customers</Link>}
        title={c.name}
        description={`Customer since ${fmtDate(c.joinedAt)}${c.county ? ` · ${c.county}` : ''}`}
        actions={editable && (
          <>
            <button className={btn.secondary} onClick={openMessage} disabled={busy}><MessageSquare size={16} /> Send message</button>
            {c.status === 'active'
              ? <button className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[#FDA29B] text-sm font-semibold text-[#B42318] hover:bg-[#FEF3F2] disabled:opacity-50" disabled={busy} onClick={() => { setReason(BLOCK_REASONS[0]); setBlock(true); }}><Ban size={16} /> Block</button>
              : <button className={btn.secondary} disabled={busy} onClick={() => act(() => customersApi.unblock(c.id), 'Customer unblocked')}><ShieldCheck size={16} /> Unblock</button>}
          </>
        )}
      />

      {c.status === 'blocked' && (
        <div className="mb-6 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
          This customer is blocked and can’t sign in or place orders{c.blockedReason ? ` · Reason: ${c.blockedReason}` : ''}{c.blockedAt ? ` · Since ${fmtDate(c.blockedAt)}` : ''}.
        </div>
      )}

      <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(180px,1fr))] mb-6">
        {[['Total spent', formatMoney(c.spent)], ['Orders', String(c.orders)], ['Average order', c.averageOrder ? formatMoney(c.averageOrder) : '—'], ['Last order', fmtDate(c.lastOrderAt)]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-[#EAECF0] bg-white p-5">
            <p className="text-sm text-[#475467]">{k}</p>
            <p className="mt-1 text-2xl font-semibold text-[#101828] tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(0,1fr)_340px] items-start">
        <Card title="Orders" description={c.orderList.length >= 100 ? 'Latest 100 orders' : undefined} padded={false}>
          <Table
            head={<><th className={th}>Order</th><th className={th}>Date</th><th className={th}>Status</th><th className={th}>Payment</th><th className={th + ' text-right'}>Total</th></>}
            empty={c.orderList.length === 0 && <EmptyRows title="No orders yet" message="This customer hasn’t placed an order." />}
          >
            {c.orderList.map((o) => (
              <tr key={o.orderNo} className="hover:bg-[#F9FAFB]">
                <td className={td + ' whitespace-nowrap'}>
                  {canSeeOrders
                    ? <Link to={`/orders/${o.orderNo}`} className="font-semibold text-[#101828] hover:text-brand-700">{o.orderNo}</Link>
                    : <span className="font-semibold text-[#101828]">{o.orderNo}</span>}
                </td>
                <td className={td + ' whitespace-nowrap'}>{fmtDate(o.createdAt)}</td>
                <td className={td}><StatusBadge status={o.status} /></td>
                <td className={td + ' whitespace-nowrap'}>
                  {methodLabel[o.paymentMethod] ?? o.paymentMethod}
                  <span className="block text-xs capitalize">{o.paymentStatus}</span>
                </td>
                <td className={td + ' text-right tabular-nums font-medium text-[#101828] whitespace-nowrap'}>
                  {formatMoney(o.total)}
                  {o.refunded > 0 && <span className="block text-xs font-normal text-[#B42318]">−{formatMoney(o.refunded)} refunded</span>}
                </td>
              </tr>
            ))}
          </Table>
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Contact">
            <ul className="flex flex-col gap-3 text-sm text-[#475467]">
              <li className="flex items-center gap-2"><Mail size={15} className="shrink-0" /> <a href={`mailto:${c.email}`} className="hover:text-brand-700 break-all">{c.email}</a></li>
              <li className="flex items-center gap-2"><Phone size={15} className="shrink-0" /> {c.phone ? <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="hover:text-brand-700">{c.phone}</a> : <span>No phone number</span>}</li>
              <li className="flex items-start gap-2">
                <MapPin size={15} className="mt-0.5 shrink-0" />
                {address
                  ? <span>{[address.apartment, address.street].filter(Boolean).join(', ')}<br />{address.city}, {address.county}</span>
                  : <span>{c.profileAddress || 'No saved address'}</span>}
              </li>
            </ul>
            {c.addresses.length > 1 && <p className="mt-3 text-xs text-[#667085]">+{c.addresses.length - 1} more saved address{c.addresses.length > 2 ? 'es' : ''}</p>}
            <div className="mt-4 pt-4 border-t border-[#EAECF0] flex items-center justify-between text-sm text-[#344054]">
              Accepts marketing
              <Toggle
                label="Accepts marketing"
                checked={c.marketing}
                disabled={!editable || busy}
                onChange={(v) => act(() => customersApi.update(c.id, { marketing: v }), v ? 'Opted in to marketing' : 'Opted out of marketing')}
              />
            </div>
            <dl className="mt-4 pt-4 border-t border-[#EAECF0] grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs text-[#667085]">
              <dt>Last sign-in</dt><dd className="text-right text-[#344054]">{fmtDateTime(c.lastLoginAt)}</dd>
              <dt>Last active</dt><dd className="text-right text-[#344054]">{fmtDateTime(c.lastActiveAt)}</dd>
            </dl>
          </Card>
          <Card title="Internal notes">
            <textarea rows={4} maxLength={5000} className={textarea} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Only staff can see this" disabled={!editable} />
            {editable && (
              <button
                className={btn.secondary + ' mt-3 h-9'}
                disabled={busy || !notesDirty}
                onClick={() => act(() => customersApi.update(c.id, { notes }), 'Notes saved')}
              >
                Save notes
              </button>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={block}
        onClose={() => !busy && setBlock(false)}
        title={`Block ${c.name}?`}
        description="They’ll be signed out everywhere and won’t be able to sign in or place orders. Open orders are not cancelled."
        footer={<>
          <button className={btn.secondary} onClick={() => setBlock(false)} disabled={busy}>Cancel</button>
          <button className={btn.danger} disabled={busy} onClick={async () => { if (await act(() => customersApi.block(c.id, reason), 'Customer blocked')) setBlock(false); }}>
            {busy ? 'Blocking…' : 'Block customer'}
          </button>
        </>}
      >
        <Field label="Reason (internal)">
          <select className={input} value={reason} onChange={(e) => setReason(e.target.value)}>{BLOCK_REASONS.map((r) => <option key={r}>{r}</option>)}</select>
        </Field>
      </Modal>

      <Modal
        open={message}
        onClose={() => !busy && setMessage(false)}
        title="Send message"
        description={`To ${c.name}`}
        footer={<>
          <button className={btn.secondary} onClick={() => setMessage(false)} disabled={busy}>Cancel</button>
          <button className={btn.primary} onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
        </>}
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 rounded-lg border border-[#D0D5DD] overflow-hidden text-sm font-semibold">
            {(['sms', 'email'] as const).map((ch, i) => (
              <button
                key={ch}
                type="button"
                disabled={ch === 'sms' && !c.phone}
                onClick={() => { setChannel(ch); setMsgError(''); }}
                className={`h-10 px-2 truncate ${i ? 'border-l border-[#D0D5DD]' : ''} ${channel === ch ? 'bg-brand-50 text-brand-700' : 'bg-white text-[#344054]'} disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {ch === 'sms' ? (c.phone ? `SMS · ${c.phone}` : 'SMS · no phone') : `Email · ${c.email}`}
              </button>
            ))}
          </div>
          {channel === 'email' && <Field label="Subject"><input className={input} value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} /></Field>}
          <Field
            label="Message"
            hint={channel === 'sms' ? `${body.length} characters${smsParts > 1 ? ` · sent as ${smsParts} messages` : ''}. SMS over 160 characters is split.` : undefined}
            error={msgError || undefined}
          >
            <textarea rows={5} maxLength={2000} className={textarea} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
        </div>
      </Modal>
      {toasts}
    </>
  );
}
