import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, Check, Clock, RefreshCw, Wallet, X } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, Badge, Button, EmptyState, PageHeader, PromptModal, StatCard, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { dateTime, money, timeAgo, titleCase } from '../../lib/utils';

const METHODS: Record<string, string> = { bank_transfer: 'Bank transfer', paypal: 'PayPal', wise: 'Wise', crypto: 'Crypto wallet' };

export default function AdminPayouts() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('all');
  const [busy, setBusy] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const d = await api.get('/admin/payouts');
      setData(d);
    } catch (e: any) { toast.error(e.message || 'Could not load payouts.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const list = data?.payouts || [];
    const c: Record<string, number> = { all: list.length };
    for (const p of list) c[p.status] = (c[p.status] || 0) + 1;
    return c;
  }, [data]);

  const process = async (id: number, action: 'pay' | 'reject', note?: string) => {
    setBusy(id);
    try {
      await api.post(`/admin/payouts/${id}`, { action, note });
      toast.success(action === 'pay' ? 'Payout marked as paid. The partner has been notified.' : 'Payout rejected. The amount is back in the partner’s available balance.');
      setRejectTarget(null);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Payouts" subtitle="Review withdrawal requests from creators and publishers, then approve or reject them." />
        <div className="card skeleton h-[420px]" />
      </div>
    );
  }

  const { payouts, summary } = data;
  const filtered = payouts.filter((p: any) => tab === 'all' || p.status === tab);
  const tabs = [
    { value: 'all', label: 'All requests', count: counts.all || 0 }, { value: 'pending', label: 'Pending', count: counts.pending || 0 },
    { value: 'paid', label: 'Paid', count: counts.paid || 0 }, { value: 'rejected', label: 'Rejected', count: counts.rejected || 0 },
  ];

  return (
    <div>
      <PageHeader
        title="Payouts"
        subtitle="Review withdrawal requests from creators and publishers, then approve or reject them."
        actions={<Button variant="secondary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Pending payouts" value={money(summary.pendingTotal)} icon={Clock} tone="amber" hint={`${summary.pendingCount} ${summary.pendingCount === 1 ? 'request' : 'requests'} waiting for approval`} />
        <StatCard label="Paid out to date" value={money(summary.paidTotal)} icon={ArrowDownToLine} tone="mint" hint={`${summary.paidCount} completed ${summary.paidCount === 1 ? 'payout' : 'payouts'}`} />
        <StatCard label="Pending requests" value={summary.pendingCount} icon={Wallet} tone="brand" hint="Creator and publisher withdrawals" />
        <StatCard label="Rejected requests" value={counts.rejected || 0} icon={X} tone="rose" hint="Funds returned to available balance" />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        <p className="text-[11.5px] leading-relaxed text-slate-400">Demo mode: approving a request marks it as paid instantly. No real funds move.</p>
      </div>

      {filtered.length === 0 ? (
        <div className="card"><EmptyState icon={Wallet} title="No payout requests here" text="New withdrawal requests from creators and publishers will appear in this queue." /></div>
      ) : (
        <div className="card table-wrap">
          <table className="table-base min-w-[960px]">
            <thead><tr><th>Partner</th><th className="text-right">Amount</th><th>Method</th><th>Payout details</th><th>Requested</th><th>Status</th><th className="text-right">Action</th></tr></thead>
            <tbody>
              {filtered.map((p: any) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={p.account_name || p.user_name} color={p.user_role === 'creator' ? '#EC4899' : '#0EA5E9'} size="md" className="ring-0" />
                      <div className="min-w-0"><p className="max-w-[190px] truncate text-[13px] font-bold text-ink-900">{p.account_name || p.user_name}</p><p className="max-w-[190px] truncate text-[11.5px] text-slate-500">{p.user_name} · {p.user_email}</p></div>
                    </div>
                  </td>
                  <td className="text-right"><p className="font-display text-[15px] font-extrabold text-ink-900">{money(p.amount)}</p><Badge tone={p.user_role === 'creator' ? 'pink' : 'mint'} className="mt-1">{titleCase(p.user_role)}</Badge></td>
                  <td><Badge tone="slate">{METHODS[p.method] || titleCase(p.method)}</Badge></td>
                  <td><p className="max-w-[200px] truncate text-[12.5px] text-slate-700">{p.details}</p></td>
                  <td className="whitespace-nowrap text-[12px]"><p className="font-medium text-slate-700">{timeAgo(p.requested_at)}</p><p className="text-[11px] text-slate-400">{dateTime(p.requested_at)}</p></td>
                  <td>
                    <StatusBadge status={p.status} />
                    {p.note && <p className="mt-1.5 max-w-[190px] text-[11px] leading-snug text-slate-400">{p.note}</p>}
                  </td>
                  <td>
                    {p.status === 'pending' ? (
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="dangerSoft" disabled={busy === p.id} icon={<X className="h-3.5 w-3.5" />} onClick={() => setRejectTarget(p)}>Reject</Button>
                        <Button size="sm" variant="success" loading={busy === p.id && !rejectTarget} icon={<Check className="h-3.5 w-3.5" />} onClick={() => process(p.id, 'pay')}>Approve & pay</Button>
                      </div>
                    ) : (
                      <p className="text-right text-[11.5px] text-slate-400">{p.processed_at ? `Processed ${timeAgo(p.processed_at)}` : '—'}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PromptModal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget ? money(rejectTarget.amount) : ''} payout?`}
        description={`${rejectTarget?.account_name || 'The partner'} will see your reason. The full amount returns to their available balance so they can request it again with corrected details.`}
        label="Reason for rejection"
        placeholder="e.g. Payout details are incomplete. Please update your PayPal email…"
        confirmLabel="Reject payout"
        tone="danger"
        loading={busy === rejectTarget?.id}
        onConfirm={(reason) => rejectTarget && process(rejectTarget.id, 'reject', reason)}
      />
    </div>
  );
}
