import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, Check, Eye, Megaphone, Pause, Play, RefreshCw, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Badge, Button, EmptyState, Modal, PageHeader, ProgressBar, PromptModal, StatCard, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, countryName, formatDate, money, objectiveLabel, platformLabel, pricingLabel, timeAgo } from '../../lib/utils';

export default function AdminCampaigns() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<any | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const d = await api.get('/admin/campaigns');
      setCampaigns(d.campaigns);
      setSelected((prev: any) => prev ? d.campaigns.find((c: any) => c.id === prev.id) || null : null);
    } catch (e: any) { toast.error(e.message || 'Could not load campaigns.'); }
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
    return campaigns.filter((c) => (tab === 'all' || c.status === tab) && (!q || `${c.name} ${c.advertiser_company || ''} ${c.advertiser_name}`.toLowerCase().includes(q)));
  }, [campaigns, tab, query]);

  const review = async (id: number, decision: 'approve' | 'reject', reason?: string) => {
    setBusy(`${decision}-${id}`);
    try {
      const d = await api.post(`/admin/campaigns/${id}/review`, { decision, reason });
      toast.success(decision === 'approve' ? 'Campaign approved. It is now live or scheduled.' : 'Campaign rejected. The advertiser can edit and resubmit.');
      setSelected((prev: any) => prev && prev.id === id ? d.campaign : prev);
      setRejectId(null);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const changeStatus = async (id: number, status: 'active' | 'paused' | 'cancelled', note?: string) => {
    setBusy(`${status}-${id}`);
    try {
      await api.post(`/admin/campaigns/${id}/status`, { status });
      toast.success(status === 'paused' ? 'Campaign paused. Delivery has stopped.' : status === 'active' ? 'Campaign resumed.' : `Campaign cancelled. ${note || ''}`.trim());
      setCancelTarget(null);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const tabs = [
    { value: 'all', label: 'All', count: counts.all || 0 },
    { value: 'pending_review', label: 'In review', count: counts.pending_review || 0 },
    { value: 'active', label: 'Active', count: counts.active || 0 },
    { value: 'paused', label: 'Paused', count: counts.paused || 0 },
    { value: 'draft', label: 'Drafts', count: counts.draft || 0 },
    { value: 'completed', label: 'Completed', count: counts.completed || 0 },
    { value: 'rejected', label: 'Rejected', count: counts.rejected || 0 },
    { value: 'cancelled', label: 'Cancelled', count: counts.cancelled || 0 },
  ];

  return (
    <div>
      <PageHeader
        title="Campaigns"
        subtitle="Monitor every campaign across the network. Approve new submissions, pause delivery or step in when a campaign breaks policy."
        actions={<Button variant="secondary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="All campaigns" value={counts.all || 0} icon={Megaphone} tone="brand" hint={`${counts.active || 0} live · ${counts.paused || 0} paused`} />
        <StatCard label="Awaiting review" value={counts.pending_review || 0} icon={Eye} tone="amber" hint="New submissions from advertisers" />
        <StatCard label="Completed" value={counts.completed || 0} icon={Check} tone="mint" hint="Budgets delivered in full" />
        <StatCard label="Rejected or cancelled" value={(counts.rejected || 0) + (counts.cancelled || 0)} icon={Ban} tone="rose" hint="Stopped before completion" />
      </div>

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        <div className="relative w-full xl:w-[290px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="field pl-10" placeholder="Search campaigns or brands…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {loading ? <div className="card skeleton h-[420px]" /> : filtered.length === 0 ? (
        <div className="card"><EmptyState icon={Megaphone} title="No campaigns match this view" text="Try a different status filter or clear the search." /></div>
      ) : (
        <div className="card table-wrap">
          <table className="table-base min-w-[1040px]">
            <thead><tr><th>Campaign</th><th>Status</th><th>Model & rate</th><th>Budget used</th><th>Delivery</th><th>Schedule</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">{c.creative_url && <img src={c.creative_url} alt="" className="h-full w-full object-cover" />}</div>
                      <div className="min-w-0">
                        <p className="max-w-[220px] truncate text-[13px] font-bold text-ink-900">{c.name}</p>
                        <p className="max-w-[220px] truncate text-[11.5px] text-slate-500">{c.advertiser_company || c.advertiser_name} · {objectiveLabel(c.objective)}</p>
                      </div>
                    </div>
                  </td>
                  <td><StatusBadge status={c.status} /></td>
                  <td>
                    <Badge tone="slate">{pricingLabel(c.pricing_model)}</Badge>
                    <p className="mt-1 text-[11.5px] text-slate-500">{c.pricing_model === 'fixed' ? `${money(c.bid, 0)} / post` : money(c.bid)}</p>
                  </td>
                  <td className="min-w-[150px]">
                    <div className="flex items-center justify-between text-[12px]"><span className="font-bold text-ink-900">{money(c.spend, 0)}</span><span className="text-slate-400">of {money(c.budget_total, 0)}</span></div>
                    <ProgressBar value={c.budget_total ? (c.spend / c.budget_total) * 100 : 0} tone={c.spend >= c.budget_total ? 'mint' : 'brand'} className="mt-1.5" />
                  </td>
                  <td>
                    <p className="text-[12.5px] font-semibold text-ink-900">{compact(c.impressions)} impr · {compact(c.clicks)} clicks</p>
                    <p className="text-[11.5px] text-slate-500">{c.ctr}% CTR · {c.conversions} conversions</p>
                  </td>
                  <td className="whitespace-nowrap text-[12px]">
                    <p className="font-medium text-slate-700">{formatDate(c.start_date, { month: 'short', day: 'numeric' })} – {formatDate(c.end_date, { month: 'short', day: 'numeric' })}</p>
                    <p className="text-[11.5px] text-slate-400">Created {timeAgo(c.created_at)}</p>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1.5">
                      <Button size="sm" variant="secondary" icon={<Eye className="h-3.5 w-3.5" />} onClick={() => setSelected(c)}>Manage</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.name}
        subtitle={selected ? `${selected.advertiser_company || selected.advertiser_name} · ${selected.advertiser_email}` : ''}
        size="xl"
        footer={selected && (
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>
            {selected.status === 'pending_review' && (
              <>
                <Button variant="dangerSoft" icon={<X className="h-4 w-4" />} onClick={() => setRejectId(selected.id)}>Reject</Button>
                <Button loading={busy === `approve-${selected.id}`} icon={<Check className="h-4 w-4" />} onClick={() => review(selected.id, 'approve')}>Approve campaign</Button>
              </>
            )}
            {selected.status === 'active' && <Button variant="secondary" loading={busy === `paused-${selected.id}`} icon={<Pause className="h-4 w-4" />} onClick={() => changeStatus(selected.id, 'paused')}>Pause delivery</Button>}
            {selected.status === 'paused' && <Button loading={busy === `active-${selected.id}`} icon={<Play className="h-4 w-4" />} onClick={() => changeStatus(selected.id, 'active')}>Resume delivery</Button>}
            {['active', 'paused', 'pending_review', 'draft'].includes(selected.status) && <Button variant="dangerSoft" icon={<Ban className="h-4 w-4" />} onClick={() => setCancelTarget(selected)}>Cancel campaign</Button>}
          </>
        )}
      >
        {selected && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} />
              <Badge tone="slate">{pricingLabel(selected.pricing_model)}</Badge>
              <Badge tone="violet">{objectiveLabel(selected.objective)}</Badge>
              {selected.invoice_status && <Badge tone={selected.invoice_status === 'paid' ? 'green' : selected.invoice_status === 'due' ? 'amber' : 'slate'}>Invoice {selected.invoice_status}</Badge>}
            </div>
            {selected.rejection_reason && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700"><strong>Rejection reason:</strong> {selected.rejection_reason}</div>}
            <div className="grid gap-6 lg:grid-cols-[1fr_1.05fr]">
              <div>
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">{selected.creative_url ? <img src={selected.creative_url} alt="" className="aspect-[16/10] w-full object-cover" /> : <div className="grid aspect-[16/10] place-items-center text-slate-400"><Megaphone className="h-8 w-8" /></div>}</div>
                <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between"><Badge tone="slate">Ad preview</Badge><span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">{selected.creative_type}</span></div>
                  <p className="mt-3 font-display text-[18px] font-extrabold tracking-tight text-ink-900">{selected.headline}</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{selected.description}</p>
                  <span className="mt-3 inline-flex rounded-full bg-brand-500 px-3.5 py-1.5 text-[12px] font-bold text-white">{selected.cta} →</span>
                  <p className="mt-3 truncate text-[11px] text-slate-400">{selected.destination_url}</p>
                </div>
              </div>
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
                  {[
                    ['Impressions', compact(selected.impressions)], ['Clicks', compact(selected.clicks)],
                    ['Conversions', compact(selected.conversions)], ['CTR', `${selected.ctr}%`],
                    ['Spend', money(selected.spend)], ['Budget', money(selected.budget_total, 0)],
                  ].map(([l, v]) => <div key={l} className="rounded-xl bg-slate-50 px-3.5 py-3"><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">{l}</p><p className="mt-1 font-display text-[18px] font-extrabold tracking-tight text-ink-900">{v}</p></div>)}
                </div>
                <div>
                  <p className="section-label">Targeting</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Badge tone="violet">Ages {selected.target_age_min}–{selected.target_age_max}</Badge>
                    {selected.target_languages.map((l: string) => <Badge key={l} tone="slate">{l}</Badge>)}
                    {selected.target_interests.map((i: string) => <Badge key={i} tone="blue">{i}</Badge>)}
                  </div>
                  <div className="mt-3 space-y-1.5 text-[12.5px]">
                    <p><span className="text-slate-400">Countries:</span> <span className="font-medium text-slate-700">{selected.target_countries.map((c: string) => countryName(c)).join(', ')}</span></p>
                    <p><span className="text-slate-400">Channels:</span> <span className="inline-flex flex-wrap items-center gap-1.5 font-medium text-slate-700">{selected.target_platforms.map((p: string) => <span key={p} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px]"><PlatformIcon platform={p} size="sm" className="h-3.5 w-3.5 rounded-[4px]" />{platformLabel(p, true)}</span>)}</span></p>
                    <p><span className="text-slate-400">Category:</span> <span className="font-medium text-slate-700">{selected.category}</span></p>
                    <p><span className="text-slate-400">Schedule:</span> <span className="font-medium text-slate-700">{formatDate(selected.start_date)} – {formatDate(selected.end_date)}</span></p>
                    <p><span className="text-slate-400">Daily budget:</span> <span className="font-medium text-slate-700">{money(selected.budget_daily, 0)}</span></p>
                  </div>
                </div>
                {selected.pricing_model === 'fixed' && (
                  <div className="flex items-start gap-3 rounded-xl border border-pink-100 bg-pink-50/70 px-4 py-3 text-[12.5px] text-pink-800">
                    <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-pink-500" />
                    <span><strong>{money(selected.bid, 0)} per approved post</strong> · {selected.creator_slots} creator slots · {selected.approved_deals} approved · {selected.deal_count} total {selected.deal_count === 1 ? 'deal' : 'deals'}.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <PromptModal
        open={rejectId !== null}
        onClose={() => setRejectId(null)}
        title="Reject this campaign?"
        description="The advertiser can edit the campaign and submit it again. Its invoice will be voided."
        label="Reason for rejection"
        placeholder="e.g. Landing page does not match the ad claim…"
        confirmLabel="Reject campaign"
        tone="danger"
        loading={busy === `reject-${rejectId}`}
        onConfirm={async (reason) => { if (rejectId !== null) await review(rejectId, 'reject', reason); }}
      />
      <PromptModal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Cancel this campaign?"
        description={`${cancelTarget?.name || ''} will stop immediately and any unpaid invoice will be voided. This cannot be undone.`}
        label="Internal note"
        placeholder="Optional note for the admin log…"
        confirmLabel="Cancel campaign"
        tone="danger"
        required={false}
        loading={busy === `cancelled-${cancelTarget?.id}`}
        onConfirm={async (note) => { if (cancelTarget) await changeStatus(cancelTarget.id, 'cancelled', note); }}
      />
    </div>
  );
}
