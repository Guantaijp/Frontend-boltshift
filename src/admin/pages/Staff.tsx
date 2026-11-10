import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Lock, MailPlus, RefreshCw, RotateCcw, ShieldAlert, ShieldCheck, UserX } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import * as api from '../api';
import { useAdmin } from '../auth';
import { Area, Level, Role, areaLabels, roleLabels } from '../data';
import { Badge, Card, Field, Modal, PageHeader, SearchInput, Select, Table, Tabs, Toast, btn, input, td, th } from '../ui';

type Tab = 'staff' | 'roles' | 'log';
type Matrix = Record<Role, Record<Area, Level>>;
const areas = Object.keys(areaLabels) as Area[];
const levelStyle: Record<Level, string> = {
  edit: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]',
  view: 'bg-brand-50 text-brand-800 border-brand-200',
  none: 'bg-white text-[#98A2B3] border-[#EAECF0]',
};
const levelText: Record<Level, string> = { edit: 'Full', view: 'View', none: '—' };

const roleSummary = (perm: Record<Area, Level> | undefined) => ({
  full: areas.filter((a) => perm?.[a] === 'edit').map((a) => areaLabels[a]),
  view: areas.filter((a) => perm?.[a] === 'view').map((a) => areaLabels[a]),
});

const toMatrix = (roles: api.RoleInfo[]) =>
  Object.fromEntries(roles.map((r) => [r.key, { ...r.permissions }])) as Matrix;

const dateTime = new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function timeAgo(iso: string | null) {
  if (!iso) return '—';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 2) return 'Now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 14) return `${days} days ago`;
  return dateTime.format(new Date(iso));
}

export default function Staff() {
  const { user, can, reload } = useAdmin();
  const canEdit = can('staff', 'edit');
  const isSuperAdmin = user?.role === 'super_admin';

  const [tab, setTab] = useState<Tab>('staff');
  const [members, setMembers] = useState<api.StaffMember[]>([]);
  const [roles, setRoles] = useState<api.RoleInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState('');

  // Permissions matrix: saved copy vs. the draft being edited.
  const saved = useMemo(() => toMatrix(roles), [roles]);
  const [perms, setPerms] = useState<Matrix>({} as Matrix);
  const [savingPerms, setSavingPerms] = useState(false);
  const permsDirty = roles.some((r) => areas.some((a) => perms[r.key]?.[a] !== saved[r.key]?.[a]));

  const [q, setQ] = useState('');
  const [invite, setInvite] = useState(false);
  const [draft, setDraft] = useState({ name: '', email: '', role: 'support_agent' as Role });
  const [inviteError, setInviteError] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState<{ email: string; url: string } | null>(null);
  const [disable, setDisable] = useState<api.StaffMember | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [log, setLog] = useState<{ actors: { id: string; name: string }[]; entries: api.AuditEntry[] } | null>(null);
  const [who, setWho] = useState('all');

  const fail = (err: unknown) => setErrorToast(apiErrorMessage(err));

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [m, r] = await Promise.all([api.listStaff(), api.listRoles()]);
      setMembers(m);
      setRoles(r);
      setPerms(toMatrix(r));
    } catch (err) {
      setLoadError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLog = useCallback(async (actor: string) => {
    try {
      setLog(await api.listAuditLog(actor === 'all' ? undefined : actor));
    } catch (err) {
      fail(err);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (tab === 'log') void loadLog(who); }, [tab, who, loadLog]);

  const roleName = (key: Role | null) => (key ? roles.find((r) => r.key === key)?.name ?? roleLabels[key] ?? key : 'No role');
  // Only a Super Admin can grant Super Admin.
  const assignableRoles = roles.filter((r) => isSuperAdmin || r.key !== 'super_admin');
  const rows = members.filter((m) => !q || `${m.name} ${m.email}`.toLowerCase().includes(q.toLowerCase()));
  const patchMember = (m: api.StaffMember) => setMembers((l) => l.map((x) => (x.id === m.id ? m : x)));

  const changeRole = async (m: api.StaffMember, role: Role) => {
    setBusyId(m.id);
    try {
      patchMember(await api.updateStaff(m.id, { role }));
      setToast(`${m.name} is now ${roleName(role)}`);
    } catch (err) {
      fail(err);
    } finally {
      setBusyId(null);
    }
  };

  const setStatus = async (m: api.StaffMember, status: 'active' | 'disabled') => {
    setBusyId(m.id);
    try {
      patchMember(await api.updateStaff(m.id, { status }));
      setToast(status === 'disabled' ? `${m.name} disabled and signed out` : `${m.name} re-enabled`);
    } catch (err) {
      fail(err);
    } finally {
      setBusyId(null);
      setDisable(null);
    }
  };

  const resend = async (m: api.StaffMember) => {
    setBusyId(m.id);
    try {
      const { inviteUrl } = await api.resendInvite(m.id);
      if (inviteUrl) setInviteLink({ email: m.email, url: inviteUrl });
      else setToast(`Invite re-sent to ${m.email}`);
    } catch (err) {
      fail(err);
    } finally {
      setBusyId(null);
    }
  };

  const sendInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return setInviteError('Enter their name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) return setInviteError('Enter a valid email address.');
    setInviting(true);
    setInviteError('');
    try {
      const { member, inviteUrl } = await api.inviteStaff(draft);
      setMembers((l) => [...l, member]);
      setInvite(false);
      if (inviteUrl) setInviteLink({ email: member.email, url: inviteUrl });
      else setToast(`Invitation sent to ${member.email}`);
    } catch (err) {
      setInviteError(apiErrorMessage(err));
    } finally {
      setInviting(false);
    }
  };

  const savePermissions = async () => {
    setSavingPerms(true);
    try {
      let latest = roles;
      for (const r of roles) {
        const changes = Object.fromEntries(areas.filter((a) => perms[r.key][a] !== saved[r.key][a]).map((a) => [a, perms[r.key][a]]));
        if (Object.keys(changes).length) latest = await api.updateRolePermissions(r.key, changes);
      }
      setRoles(latest);
      setPerms(toMatrix(latest));
      await reload();
      setToast('Permissions saved. Staff get the new access within a few minutes, or on their next sign-in.');
    } catch (err) {
      fail(err);
      // Reload so the matrix shows what actually saved.
      await load();
    } finally {
      setSavingPerms(false);
    }
  };

  const preview = roleSummary(perms[draft.role]);

  if (loading) return <><PageHeader title="Staff & roles" /><p className="text-[#475467]" role="status">Loading staff…</p></>;
  if (loadError) {
    return (
      <>
        <PageHeader title="Staff & roles" />
        <Card>
          <div className="flex flex-col items-start gap-3">
            <p className="text-[#B42318]">{loadError}</p>
            <button className={btn.secondary} onClick={load}><RefreshCw size={16} /> Try again</button>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Staff & roles"
        description="Who can access the admin, and what each role is allowed to do."
        actions={tab === 'staff' && canEdit && <button className={btn.primary} onClick={() => { setDraft({ name: '', email: '', role: 'support_agent' }); setInviteError(''); setInvite(true); }}><MailPlus size={16} /> Invite staff</button>}
      />
      <div className="mb-6"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'staff', label: 'Staff', count: members.length }, { value: 'roles', label: 'Roles & permissions', count: roles.length }, { value: 'log', label: 'Activity log' }]} /></div>

      {tab === 'staff' && (
        <Card padded={false}>
          <div className="p-4"><SearchInput value={q} onChange={setQ} placeholder="Search name or email" /></div>
          <Table head={<><th className={th}>Name</th><th className={th}>Role</th><th className={th}>Two-step</th><th className={th}>Status</th><th className={th}>Last active</th><th className={th} /></>}>
            {rows.map((m) => {
              const self = m.id === user?.id;
              const protectedRow = m.role === 'super_admin' && !isSuperAdmin;
              const editable = canEdit && !self && !protectedRow && busyId !== m.id;
              return (
                <tr key={m.id} className="hover:bg-[#F9FAFB]">
                  <td className={td}>
                    <div className="flex items-center gap-3 min-w-[220px]">
                      <span className="flex items-center justify-center w-9 h-9 rounded-full bg-brand-100 text-brand-800 text-xs font-semibold">{m.initials}</span>
                      <span><span className="block font-medium text-[#101828]">{m.name}{self && <span className="ml-2 text-xs font-normal text-[#667085]">(you)</span>}</span><span className="block text-xs">{m.email}</span></span>
                    </div>
                  </td>
                  <td className={td}>
                    {editable && m.status !== 'disabled' ? (
                      <select aria-label={`Role for ${m.name}`} className={input + ' h-9 w-auto'} value={m.role ?? ''} onChange={(e) => changeRole(m, e.target.value as Role)}>
                        {assignableRoles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
                      </select>
                    ) : (
                      <span className="whitespace-nowrap">{roleName(m.role)}</span>
                    )}
                  </td>
                  <td className={td}>{m.twoFactor ? <span className="inline-flex items-center gap-1 text-[#067647]"><ShieldCheck size={16} /> On</span> : <span className="inline-flex items-center gap-1 text-[#B54708]"><ShieldAlert size={16} /> Off</span>}</td>
                  <td className={td}><Badge tone={m.status === 'active' ? 'green' : m.status === 'invited' ? 'amber' : 'gray'}>{m.status.charAt(0).toUpperCase() + m.status.slice(1)}</Badge></td>
                  <td className={td + ' whitespace-nowrap'}>{timeAgo(m.lastActive)}</td>
                  <td className={td + ' text-right whitespace-nowrap'}>
                    {editable && m.status === 'invited' && <button className="text-sm font-semibold text-brand-700 mr-3" onClick={() => resend(m)}>Resend invite</button>}
                    {editable && m.status !== 'disabled' && <button className={btn.icon + ' hover:text-[#B42318]'} onClick={() => setDisable(m)} aria-label={`Disable ${m.name}`}><UserX size={17} /></button>}
                    {editable && m.status === 'disabled' && <button className={btn.icon} onClick={() => setStatus(m, 'active')} aria-label={`Re-enable ${m.name}`}><RotateCcw size={17} /></button>}
                  </td>
                </tr>
              );
            })}
          </Table>
        </Card>
      )}

      {tab === 'roles' && (
        <Card
          title="Permissions"
          description={canEdit
            ? 'Click a cell to cycle: — (no access) → View → Full. Super Admin always has full access, and you can’t change your own role.'
            : 'Your role can view permissions but not change them.'}
          actions={canEdit && <div className="flex gap-3">{permsDirty && <button className={btn.secondary} onClick={() => setPerms(toMatrix(roles))} disabled={savingPerms}>Discard</button>}<button className={btn.primary} disabled={!permsDirty || savingPerms} onClick={savePermissions}>{savingPerms ? 'Saving…' : 'Save changes'}</button></div>}
          padded={false}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F9FAFB] border-b border-[#EAECF0]">
                <tr>
                  <th className={th + ' text-left text-xs text-[#475467] sticky left-0 bg-[#F9FAFB]'}>Area</th>
                  {roles.map((r) => <th key={r.key} className={th + ' text-xs text-[#475467] text-center'}>{r.name}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0]">
                {areas.map((a) => (
                  <tr key={a}>
                    <td className="px-4 py-2.5 font-medium text-[#101828] whitespace-nowrap sticky left-0 bg-white">{areaLabels[a]}</td>
                    {roles.map((r) => {
                      const level = perms[r.key]?.[a] ?? 'none';
                      const locked = r.locked || r.key === user?.role || !canEdit;
                      const changed = level !== saved[r.key]?.[a];
                      return (
                        <td key={r.key} className="px-2 py-2 text-center">
                          <button
                            disabled={locked || savingPerms}
                            onClick={() => { const next: Level = level === 'none' ? 'view' : level === 'view' ? 'edit' : 'none'; setPerms((p) => ({ ...p, [r.key]: { ...p[r.key], [a]: next } })); }}
                            aria-label={`${r.name} – ${areaLabels[a]}: ${levelText[level]}`}
                            title={r.locked ? `${r.name} always has full access` : r.key === user?.role ? 'You can’t change your own role' : undefined}
                            className={`inline-flex items-center justify-center gap-1 w-16 h-7 rounded-md border text-xs font-semibold transition ${levelStyle[level]} ${changed ? 'ring-2 ring-brand-300' : ''} ${locked ? 'cursor-not-allowed' : 'hover:ring-2 hover:ring-brand-100'}`}
                          >
                            {locked && canEdit && <Lock size={11} />}{levelText[level]}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'log' && (
        <Card padded={false}>
          <div className="flex flex-wrap items-end gap-3 p-4">
            <Select label="Staff member" value={who} onChange={setWho} options={[['all', 'Everyone'], ...(log?.actors ?? []).map((a) => [a.id, a.name] as [string, string])]} />
            <button className={btn.secondary} onClick={() => loadLog(who)}><RefreshCw size={16} /> Refresh</button>
          </div>
          <Table head={<><th className={th}>When</th><th className={th}>Who</th><th className={th}>Action</th><th className={th}>Details</th><th className={th}>IP address</th></>}>
            {!log ? (
              <tr><td className={td} colSpan={5}>Loading…</td></tr>
            ) : !log.entries.length ? (
              <tr><td className={td} colSpan={5}>No activity yet.</td></tr>
            ) : log.entries.map((e) => (
              <tr key={e.id} className="hover:bg-[#F9FAFB]">
                <td className={td + ' whitespace-nowrap'}>{dateTime.format(new Date(e.at))}</td>
                <td className={td + ' whitespace-nowrap font-medium text-[#101828]'}>{e.who}</td>
                <td className={td + ' whitespace-nowrap'}>{e.action}</td>
                <td className={td}>{e.target || '—'}</td>
                <td className={td}><span className="font-mono text-xs">{e.ip ?? '—'}</span></td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      <Modal open={invite} onClose={() => setInvite(false)} title="Invite a staff member" description="They’ll get a link to set a password. They can then turn on two-step verification." footer={<><button className={btn.secondary} onClick={() => setInvite(false)}>Cancel</button><button className={btn.primary} type="submit" form="invite-form" disabled={inviting}>{inviting ? 'Sending…' : 'Send invite'}</button></>}>
        <form id="invite-form" onSubmit={sendInvite} className="flex flex-col gap-4">
          {inviteError && <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{inviteError}</div>}
          <Field label="Full name"><input className={input} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus /></Field>
          <Field label="Work email"><input className={input} type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="name@tallyshop.co.ke" /></Field>
          <Field label="Role">
            <select className={input} value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })}>{assignableRoles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</select>
          </Field>
          <div className="rounded-lg bg-[#F9FAFB] p-3 text-sm">
            <p className="text-[#344054]"><b>Full access:</b> {preview.full.join(', ') || '—'}</p>
            <p className="mt-1 text-[#475467]"><b>View only:</b> {preview.view.join(', ') || '—'}</p>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!inviteLink}
        onClose={() => setInviteLink(null)}
        title="Invite created"
        description={`Email isn’t set up yet, so share this link with ${inviteLink?.email} yourself. It works once and expires in 7 days.`}
        footer={<button className={btn.primary} onClick={() => setInviteLink(null)}>Done</button>}
      >
        <div className="flex gap-2">
          <input className={input + ' font-mono text-xs'} readOnly value={inviteLink?.url ?? ''} onFocus={(e) => e.target.select()} aria-label="Invite link" />
          <button className={btn.secondary} onClick={() => { void navigator.clipboard?.writeText(inviteLink?.url ?? ''); setToast('Link copied'); }}><Copy size={16} /> Copy</button>
        </div>
      </Modal>

      <Modal open={!!disable} onClose={() => setDisable(null)} title={`Disable ${disable?.name}?`} description="They’ll be signed out immediately and can’t sign in again until re-enabled. Their activity history is kept." footer={<><button className={btn.secondary} onClick={() => setDisable(null)}>Cancel</button><button className={btn.danger} disabled={busyId === disable?.id} onClick={() => disable && setStatus(disable, 'disabled')}>Disable account</button></>}>
        <p className="text-sm text-[#475467]">{disable?.email}</p>
      </Modal>
      <Toast message={toast} onDone={() => setToast(null)} />
      <ErrorToast message={errorToast} onDone={() => setErrorToast('')} />
    </>
  );
}

function ErrorToast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 5000);
    return () => clearTimeout(t);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div role="alert" className="fixed bottom-6 right-6 z-[3100] flex items-center gap-3 rounded-xl bg-[#B42318] px-4 py-3 text-sm font-medium text-white shadow-lg max-w-sm">
      {message}
      <button onClick={onDone} className="ml-2 text-white/80 hover:text-white" aria-label="Dismiss">✕</button>
    </div>
  );
}
