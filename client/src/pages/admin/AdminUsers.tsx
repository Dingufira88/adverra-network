import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ban, CheckCircle2, RefreshCw, Search, UserCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, Badge, Button, EmptyState, PageHeader, PromptModal, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { formatDate, money, timeAgo } from '../../lib/utils';
import { useAuth } from '../../lib/auth';

const ROLE_TABS = [
  { value: 'all', label: 'All users' }, { value: 'advertiser', label: 'Advertisers' }, { value: 'creator', label: 'Creators' },
  { value: 'publisher', label: 'Publishers' }, { value: 'admin', label: 'Admins' },
];

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [params, setParams] = useSearchParams();
  const roleTab = params.get('role') || 'all';
  const [users, setUsers] = useState<any[]>([]);
  const [counts, setCounts] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [suspendTarget, setSuspendTarget] = useState<any | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const d = await api.get('/admin/users');
      setUsers(d.users);
      setCounts(d.counts);
    } catch (e: any) { toast.error(e.message || 'Could not load users.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const setRoleTab = (value: string) => setParams(value === 'all' ? {} : { role: value }, { replace: true });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => (roleTab === 'all' || u.role === roleTab) && (status === 'all' || u.status === status) &&
      (!q || `${u.name} ${u.email} ${u.account_name || ''}`.toLowerCase().includes(q)));
  }, [users, roleTab, status, query]);

  const tabs = ROLE_TABS.map((t) => ({ ...t, count: counts[t.value] || 0 }));

  const setUserStatus = async (target: any, next: 'active' | 'suspended') => {
    setBusy(`${next}-${target.id}`);
    try {
      await api.post(`/admin/users/${target.id}/status`, { status: next });
      toast.success(next === 'suspended' ? `${target.name} was suspended. Their campaigns and placements stop serving immediately.` : `${target.name} is active again.`);
      setSuspendTarget(null);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  return (
    <div>
      <PageHeader
        title="Users & accounts"
        subtitle="Every advertiser, creator, publisher and admin on the network. Suspend accounts that break advertising policies."
        actions={<Button variant="secondary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>}
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs tabs={tabs} value={roleTab} onChange={setRoleTab} />
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <select className="field sm:w-[158px]" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="all">All statuses</option><option value="active">Active</option><option value="pending">Pending</option>
            <option value="suspended">Suspended</option><option value="rejected">Rejected</option>
          </select>
          <div className="relative sm:w-[250px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="field pl-10" placeholder="Search name, email, company…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
      </div>

      {loading ? <div className="card skeleton h-[420px]" /> : filtered.length === 0 ? (
        <div className="card"><EmptyState icon={Users} title="No users match this view" text="Try another role, status or search term." /></div>
      ) : (
        <div className="card table-wrap">
          <table className="table-base min-w-[980px]">
            <thead><tr><th>User</th><th>Role</th><th>Account details</th><th>Status</th><th>Activity</th><th>Joined</th><th className="text-right">Action</th></tr></thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} color={u.avatar_color} size="md" className="ring-0" />
                      <div className="min-w-0"><p className="flex items-center gap-1.5 truncate text-[13px] font-bold text-ink-900">{u.name}{u.id === me?.id && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-slate-500">You</span>}</p><p className="max-w-[200px] truncate text-[11.5px] text-slate-500">{u.email}</p></div>
                    </div>
                  </td>
                  <td><Badge tone={u.role === 'admin' ? 'violet' : u.role === 'advertiser' ? 'blue' : u.role === 'creator' ? 'pink' : 'mint'}>{u.role === 'admin' ? 'Admin' : u.role.charAt(0).toUpperCase() + u.role.slice(1)}</Badge></td>
                  <td>
                    <p className="max-w-[190px] truncate text-[12.5px] font-semibold text-slate-800">{u.account_name}</p>
                    <p className="max-w-[190px] truncate text-[11.5px] text-slate-500">{u.industry || u.niche || u.website || (u.role === 'admin' ? 'Platform team' : '—')}</p>
                  </td>
                  <td><StatusBadge status={u.status} /></td>
                  <td className="text-[12px]">
                    {u.role === 'advertiser' && <><p className="font-semibold text-slate-800">{u.campaign_count} campaigns</p><p className="text-[11.5px] text-slate-500">{money(u.total_spend, 0)} spent</p></>}
                    {u.role === 'creator' && <><p className="font-semibold text-slate-800">{money(u.total_earned, 0)} earned</p><p className="text-[11.5px] text-slate-500">{u.social_count} social {u.social_count === 1 ? 'account' : 'accounts'}</p></>}
                    {u.role === 'publisher' && <><p className="font-semibold text-slate-800">{money(u.total_earned, 0)} earned</p><p className="text-[11.5px] text-slate-500">{u.property_count} {u.property_count === 1 ? 'property' : 'properties'}</p></>}
                    {u.role === 'admin' && <span className="text-slate-400">Platform access</span>}
                  </td>
                  <td className="whitespace-nowrap text-[12px]"><p className="font-medium text-slate-700">{formatDate(u.created_at, { month: 'short', day: 'numeric', year: 'numeric' })}</p><p className="text-[11.5px] text-slate-400">{timeAgo(u.created_at)}</p></td>
                  <td>
                    <div className="flex justify-end">
                      {u.role === 'admin' ? <span className="text-[11.5px] text-slate-400">—</span> : u.status === 'active' ? (
                        <Button size="sm" variant="dangerSoft" icon={<Ban className="h-3.5 w-3.5" />} onClick={() => setSuspendTarget(u)}>Suspend</Button>
                      ) : u.status === 'suspended' ? (
                        <Button size="sm" variant="secondary" loading={busy === `active-${u.id}`} icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => setUserStatus(u, 'active')}>Reactivate</Button>
                      ) : u.status === 'pending' ? (
                        <Link to="/admin/approvals"><Button size="sm" variant="secondary" icon={<UserCheck className="h-3.5 w-3.5" />}>Review</Button></Link>
                      ) : <span className="text-[11.5px] text-slate-400">Rejected</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PromptModal
        open={!!suspendTarget}
        onClose={() => setSuspendTarget(null)}
        title={`Suspend ${suspendTarget?.name || 'this account'}?`}
        description="The user will be signed out and cannot sign in again. Their campaigns, social accounts and ad placements stop serving immediately. Pending payouts are not affected."
        label="Internal note"
        placeholder="Optional note about the policy violation…"
        confirmLabel="Suspend account"
        tone="danger"
        required={false}
        loading={busy === `suspended-${suspendTarget?.id}`}
        onConfirm={() => suspendTarget && setUserStatus(suspendTarget, 'suspended')}
      />
    </div>
  );
}
