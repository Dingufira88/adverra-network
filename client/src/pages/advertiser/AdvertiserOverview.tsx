import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, Handshake, Megaphone, MousePointerClick, Pause, Pencil, Play, Plus, Receipt, Target, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { AreaTrend, DonutChart } from '../../components/charts';
import { Badge, Button, EmptyState, PageHeader, ProgressBar, StatCard, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { compact, formatDate, money, num, pricingLabel, timeAgo } from '../../lib/utils';

export default function AdvertiserOverview() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try { setData(await api.get('/advertiser/overview')); }
    catch (e: any) { toast.error(e.message || 'Could not load your overview.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggleStatus = async (c: any) => {
    const next = c.status === 'active' ? 'paused' : 'active';
    setBusyId(c.id);
    try {
      await api.post(`/advertiser/campaigns/${c.id}/status`, { status: next });
      toast.success(next === 'paused' ? `${c.name} is paused.` : `${c.name} is live again.`);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  };

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Campaign overview" subtitle="Loading your campaigns and results…" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card skeleton h-[136px]" />)}</div>
        <div className="mt-5 grid gap-5 lg:grid-cols-12"><div className="card skeleton h-[360px] lg:col-span-8" /><div className="card skeleton h-[360px] lg:col-span-4" /></div>
      </div>
    );
  }

  const { kpis, deltas, series, spendByModel, invoices, campaigns, deals, profile } = data;
  const priority: Record<string, number> = { active: 0, paused: 1, pending_review: 2, draft: 3, rejected: 4, completed: 5, cancelled: 6 };
  const sortedCampaigns = [...campaigns].sort((a: any, b: any) => (priority[a.status] ?? 9) - (priority[b.status] ?? 9) || b.spend - a.spend).slice(0, 6);
  const creatorActions = (deals?.applications || 0) + (deals?.content_reviews || 0);

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'there'}.`}
        subtitle={`Here is how ${profile?.company_name || 'your brand'} is performing across the Adverra network.`}
        actions={
          <>
            <Link to="/advertiser/campaigns"><Button variant="secondary" icon={<Megaphone className="h-4 w-4" />}>All campaigns</Button></Link>
            <Link to="/advertiser/campaigns/new"><Button icon={<Plus className="h-4 w-4" />}>New campaign</Button></Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total ad spend" value={money(kpis.totalSpend)} icon={Wallet} tone="brand" delta={deltas.spend} hint={`${money(kpis.remaining, 0)} left of ${money(kpis.totalBudget, 0)} budget`} />
        <StatCard label="Impressions" value={compact(kpis.impressions)} icon={Eye} tone="sky" delta={deltas.impressions} hint={`${kpis.ctr}% click-through rate`} />
        <StatCard label="Clicks" value={compact(kpis.clicks)} icon={MousePointerClick} tone="amber" delta={deltas.clicks} hint={`${money(kpis.cpc)} average cost per click`} />
        <StatCard label="Conversions" value={num(kpis.conversions)} icon={Target} tone="mint" delta={deltas.conversions} hint={`${num(kpis.installs)} app installs · ${compact(kpis.views)} video views`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="font-display text-[17px] font-bold text-ink-900">Spend over time</h2><p className="mt-1 text-[12.5px] text-slate-500">Daily campaign spend across ad delivery and approved creator deals.</p></div>
            <Badge tone="slate">Last 14 days</Badge>
          </div>
          <AreaTrend data={series} height={268} series={[{ key: 'spend', label: 'Daily spend', color: '#5b4bf5', kind: 'money' }]} />
        </div>
        <div className="card p-5 sm:p-6 lg:col-span-4">
          <h2 className="font-display text-[17px] font-bold text-ink-900">Spend by pricing model</h2>
          <p className="mt-1 text-[12.5px] text-slate-500">How your budget is split across buying models.</p>
          <DonutChart data={spendByModel.map((m: any) => ({ name: m.name, value: m.value }))} className="mt-6" centerLabel="Total spend" centerValue={money(kpis.totalSpend, 0)} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
            <div><h2 className="font-display text-[17px] font-bold text-ink-900">Your campaigns</h2><p className="mt-1 text-[12.5px] text-slate-500">{kpis.activeCampaigns} active out of {kpis.totalCampaigns} campaigns.</p></div>
            <Link to="/advertiser/campaigns" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600 hover:text-brand-700">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          {sortedCampaigns.length === 0 ? (
            <EmptyState icon={Megaphone} title="No campaigns yet" text="Create your first campaign to reach customers across websites, apps and creators." action={<Link to="/advertiser/campaigns/new"><Button icon={<Plus className="h-4 w-4" />}>Create a campaign</Button></Link>} />
          ) : (
            <div className="table-wrap">
              <table className="table-base min-w-[700px]">
                <thead><tr><th>Campaign</th><th>Status</th><th>Budget</th><th>Delivery</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {sortedCampaigns.map((c: any) => (
                    <tr key={c.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">{c.creative_url && <img src={c.creative_url} alt="" className="h-full w-full object-cover" />}</div>
                          <div className="min-w-0"><p className="max-w-[200px] truncate text-[13px] font-bold text-ink-900">{c.name}</p><p className="text-[11.5px] text-slate-500">{pricingLabel(c.pricing_model)} · ends {formatDate(c.end_date, { month: 'short', day: 'numeric' })}</p></div>
                        </div>
                      </td>
                      <td><StatusBadge status={c.status} /></td>
                      <td className="min-w-[135px]">
                        <div className="flex justify-between text-[12px]"><span className="font-bold text-ink-900">{money(c.spend, 0)}</span><span className="text-slate-400">of {money(c.budget_total, 0)}</span></div>
                        <ProgressBar value={c.progress} tone={c.progress >= 100 ? 'mint' : 'brand'} className="mt-1.5" />
                      </td>
                      <td><p className="text-[12.5px] font-semibold text-ink-900">{compact(c.impressions)} impr · {compact(c.clicks)} clicks</p><p className="text-[11.5px] text-slate-500">{c.ctr}% CTR · {c.conversions} conv.</p></td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          {['active', 'paused'].includes(c.status) && <Button size="iconSm" variant="secondary" title={c.status === 'active' ? 'Pause campaign' : 'Resume campaign'} loading={busyId === c.id} onClick={() => toggleStatus(c)} icon={c.status === 'active' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />} />}
                          {!['completed', 'cancelled'].includes(c.status) && <Link to={`/advertiser/campaigns/${c.id}/edit`}><Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />}>Edit</Button></Link>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-4">
          <div className="card p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-pink-50 text-pink-600"><Handshake className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><h2 className="font-display text-[17px] font-bold text-ink-900">Creator collaborations</h2><p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{creatorActions > 0 ? 'Creators are waiting for your decision.' : 'No creator actions are waiting right now.'}</p></div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-amber-50 px-3.5 py-3"><p className="font-display text-[22px] font-extrabold leading-none text-amber-600">{deals?.applications || 0}</p><p className="mt-1.5 text-[11px] font-semibold text-amber-700/80">New applications</p></div>
              <div className="rounded-xl bg-sky-50 px-3.5 py-3"><p className="font-display text-[22px] font-extrabold leading-none text-sky-600">{deals?.content_reviews || 0}</p><p className="mt-1.5 text-[11px] font-semibold text-sky-700/80">Content to review</p></div>
            </div>
            <Link to="/advertiser/sponsorships" className="mt-4 block"><Button variant="secondary" className="w-full" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Open creator deals</span></Button></Link>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
              <div><h2 className="font-display text-[17px] font-bold text-ink-900">Recent invoices</h2><p className="mt-1 text-[12.5px] text-slate-500">Billing for your campaign budgets.</p></div>
              <Link to="/advertiser/billing" className="text-[12px] font-semibold text-brand-600">Billing</Link>
            </div>
            {invoices.length === 0 ? <p className="px-6 pb-6 pt-2 text-[12.5px] text-slate-400">No invoices yet.</p> : (
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {invoices.map((i: any) => (
                  <Link key={i.id} to="/advertiser/billing" className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50/70 sm:px-6">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500"><Receipt className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-semibold text-ink-900">{i.campaign_name || i.invoice_no}</span><span className="block text-[11px] text-slate-400">{i.invoice_no} · {timeAgo(i.issued_at)}</span></span>
                    <span className="shrink-0 text-right"><span className="block text-[12.5px] font-bold text-ink-900">{money(i.total, 0)}</span><StatusBadge status={i.status} className="mt-1" /></span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
