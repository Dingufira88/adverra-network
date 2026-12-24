import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, Megaphone, Pause, Pencil, Play, Plus, RefreshCw, Search, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, EmptyState, PageHeader, ProgressBar, PromptModal, StatCard, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, formatDate, money, objectiveLabel, pricingLabel, timeAgo } from '../../lib/utils';

export default function AdvertiserCampaigns() {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try { const d = await api.get('/advertiser/campaigns'); setCampaigns(d.campaigns); }
    catch (e: any) { toast.error(e.message || 'Could not load campaigns.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: campaigns.length };
    for (const x of campaigns) c[x.status] = (c[x.status] || 0) + 1;
    return c;
  }, [campaigns]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return campaigns.filter((c) => (tab === 'all' || c.status === tab) && (!q || `${c.name} ${c.category}`.toLowerCase().includes(q)));
  }, [campaigns, tab, query]);

  const totals = useMemo(() => ({
    active: campaigns.filter((c) => c.status === 'active').length,
    spend: campaigns.reduce((a, c) => a + c.spend, 0),
    budget: campaigns.reduce((a, c) => a + (['cancelled', 'rejected'].includes(c.status) ? 0 : c.budget_total), 0),
    pending: campaigns.filter((c) => c.status === 'pending_review').length,
  }), [campaigns]);

  const changeStatus = async (c: any, status: 'active' | 'paused' | 'cancelled' | 'submit') => {
    setBusy(`${status}-${c.id}`);
    try {
      await api.post(`/advertiser/campaigns/${c.id}/status`, { status });
      toast.success(status === 'paused' ? `${c.name} is paused.` : status === 'active' ? `${c.name} is live again.` : status === 'submit' ? `${c.name} was submitted for review.` : `${c.name} was cancelled.`);
      setCancelTarget(null);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const tabs = [
    { value: 'all', label: 'All', count: counts.all || 0 }, { value: 'active', label: 'Active', count: counts.active || 0 },
    { value: 'paused', label: 'Paused', count: counts.paused || 0 }, { value: 'pending_review', label: 'In review', count: counts.pending_review || 0 },
    { value: 'draft', label: 'Drafts', count: counts.draft || 0 }, { value: 'completed', label: 'Completed', count: counts.completed || 0 },
    { value: 'rejected', label: 'Rejected', count: counts.rejected || 0 }, { value: 'cancelled', label: 'Cancelled', count: counts.cancelled || 0 },
  ];

  return (
    <div>
      <PageHeader
        title="Campaigns"
        subtitle="Create, edit, pause and track every campaign you run across the Adverra network."
        actions={
          <>
            <Button variant="secondary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
            <Link to="/advertiser/campaigns/new"><Button icon={<Plus className="h-4 w-4" />}>New campaign</Button></Link>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Active campaigns" value={totals.active} icon={Megaphone} tone="brand" hint={`${totals.pending} waiting for review`} />
        <StatCard label="Total budget" value={money(totals.budget, 0)} icon={Plus} tone="sky" hint="Across live and paused campaigns" />
        <StatCard label="Total spend" value={money(totals.spend)} icon={Play} tone="mint" hint={totals.budget ? `${Math.round((totals.spend / totals.budget) * 100)}% of budget used` : 'No budget yet'} />
        <StatCard label="In review" value={totals.pending} icon={Send} tone="amber" hint="Our team reviews new campaigns before launch" />
      </div>

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        <div className="relative w-full xl:w-[280px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="field pl-10" placeholder="Search your campaigns…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {loading ? <div className="card skeleton h-[420px]" /> : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Megaphone}
            title={campaigns.length === 0 ? 'Create your first campaign' : 'No campaigns in this view'}
            text={campaigns.length === 0 ? 'Choose an objective, targeting and budget. We will match your ads to websites, apps and creators across the network.' : 'Try a different status filter or clear the search.'}
            action={campaigns.length === 0 ? <Link to="/advertiser/campaigns/new"><Button icon={<Plus className="h-4 w-4" />}>New campaign</Button></Link> : undefined}
          />
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="table-base min-w-[1040px]">
            <thead><tr><th>Campaign</th><th>Status</th><th>Pricing</th><th>Budget used</th><th>Delivery</th><th>Schedule</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">{c.creative_url && <img src={c.creative_url} alt="" className="h-full w-full object-cover" />}</div>
                      <div className="min-w-0">
                        <p className="max-w-[220px] truncate text-[13px] font-bold text-ink-900">{c.name}</p>
                        <p className="max-w-[220px] truncate text-[11.5px] text-slate-500">{objectiveLabel(c.objective)} · {c.category} · created {timeAgo(c.created_at)}</p>
                        {c.status === 'rejected' && c.rejection_reason && <p className="mt-1 max-w-[250px] truncate text-[11px] font-medium text-rose-600" title={c.rejection_reason}>Reason: {c.rejection_reason}</p>}
                      </div>
                    </div>
                  </td>
                  <td><StatusBadge status={c.status} /></td>
                  <td><Badge tone="slate">{pricingLabel(c.pricing_model)}</Badge><p className="mt-1 text-[11.5px] text-slate-500">{c.pricing_model === 'fixed' ? `${money(c.bid, 0)} / post · ${c.spots_left} spots left` : money(c.bid)}</p></td>
                  <td className="min-w-[145px]">
                    <div className="flex justify-between text-[12px]"><span className="font-bold text-ink-900">{money(c.spend, 0)}</span><span className="text-slate-400">of {money(c.budget_total, 0)}</span></div>
                    <ProgressBar value={c.progress} tone={c.progress >= 100 ? 'mint' : 'brand'} className="mt-1.5" />
                  </td>
                  <td>
                    {c.pricing_model === 'fixed' && c.impressions === 0 ? (
                      <><p className="text-[12.5px] font-semibold text-ink-900">{c.deal_count || 0} creator {c.deal_count === 1 ? 'deal' : 'deals'}</p><p className="text-[11.5px] text-slate-500">{c.approved_deals || 0} approved · {c.creator_slots} slots</p></>
                    ) : (
                      <><p className="text-[12.5px] font-semibold text-ink-900">{compact(c.impressions)} impr · {compact(c.clicks)} clicks</p><p className="text-[11.5px] text-slate-500">{c.ctr}% CTR · {c.conversions} conv.</p></>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-[12px]">
                    <p className="font-medium text-slate-700">{formatDate(c.start_date, { month: 'short', day: 'numeric' })} – {formatDate(c.end_date, { month: 'short', day: 'numeric' })}</p>
                    <p className="text-[11.5px] text-slate-400">{money(c.budget_daily, 0)} daily</p>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1.5">
                      {c.status === 'draft' && <Button size="iconSm" variant="primary" title="Submit for review" loading={busy === `submit-${c.id}`} onClick={() => changeStatus(c, 'submit')} icon={<Send className="h-3.5 w-3.5" />} />}
                      {c.status === 'active' && <Button size="iconSm" variant="secondary" title="Pause campaign" loading={busy === `paused-${c.id}`} onClick={() => changeStatus(c, 'paused')} icon={<Pause className="h-3.5 w-3.5" />} />}
                      {c.status === 'paused' && <Button size="iconSm" variant="secondary" title="Resume campaign" loading={busy === `active-${c.id}`} onClick={() => changeStatus(c, 'active')} icon={<Play className="h-3.5 w-3.5" />} />}
                      {!['completed', 'cancelled'].includes(c.status) && <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => navigate(`/advertiser/campaigns/${c.id}/edit`)}>{c.status === 'rejected' ? 'Edit & resubmit' : 'Edit'}</Button>}
                      {['active', 'paused', 'pending_review', 'draft'].includes(c.status) && <Button size="iconSm" variant="dangerSoft" title="Cancel campaign" onClick={() => setCancelTarget(c)} icon={<Ban className="h-3.5 w-3.5" />} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PromptModal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Cancel this campaign?"
        description={`${cancelTarget?.name || 'This campaign'} will stop immediately. Any unpaid invoice will be voided, and this cannot be undone.`}
        label="Note to yourself"
        placeholder="Optional: why are you cancelling?"
        confirmLabel="Cancel campaign"
        tone="danger"
        required={false}
        loading={busy === `cancelled-${cancelTarget?.id}`}
        onConfirm={() => cancelTarget && changeStatus(cancelTarget, 'cancelled')}
      />
    </div>
  );
}
