import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ClipboardCheck, Eye, Megaphone, RefreshCw, TrendingUp, Users, Wallet, X } from 'lucide-react';
import { toast } from 'sonner';
import { AreaTrend, DonutChart } from '../../components/charts';
import { Avatar, Badge, Button, EmptyState, PageHeader, ProgressBar, StatCard, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, money, num, pricingLabel, timeAgo } from '../../lib/utils';

export default function AdminOverview() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const d = await api.get('/admin/overview');
      setData(d);
    } catch (e: any) {
      toast.error(e.message || 'Could not load the network overview.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const approveCampaign = async (id: number, name: string) => {
    setBusyId(id);
    try {
      await api.post(`/admin/campaigns/${id}/review`, { decision: 'approve' });
      toast.success(`${name} was approved and is now live.`);
      await load(true);
    } catch (e: any) { toast.error(e.message || 'Could not approve the campaign.'); }
    finally { setBusyId(null); }
  };

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Network overview" subtitle="A live view of delivery, revenue and the health of the Adverra network." />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card skeleton h-[136px]" />)}</div>
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="card skeleton h-[360px] lg:col-span-8" /><div className="card skeleton h-[360px] lg:col-span-4" />
        </div>
      </div>
    );
  }

  const { totals, counts, pending, deltas, series, spendByModel, topCampaigns, topPublishers, alerts, pendingCampaigns } = data;
  const takeRate = totals.delivered ? Math.round((totals.platformRevenue / totals.delivered) * 100) : 0;
  const pendingTotal = pending.total;

  return (
    <div>
      <PageHeader
        title="Network overview"
        subtitle="A live view of delivery, revenue and the health of the Adverra network."
        actions={
          <>
            <Link to="/admin/approvals"><Button variant="secondary" icon={<ClipboardCheck className="h-4 w-4" />}>Review queue {pendingTotal > 0 && <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">{pendingTotal}</span>}</Button></Link>
            <Button variant="primary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Ad spend delivered" value={money(totals.delivered, 0)} icon={Wallet} tone="brand" delta={deltas.spend} hint={`${money(totals.partnerEarnings, 0)} to partners`} />
        <StatCard label="Platform revenue" value={money(totals.platformRevenue, 0)} icon={TrendingUp} tone="mint" hint={`${takeRate}% of delivered spend after partner shares`} />
        <StatCard label="Impressions delivered" value={compact(totals.impressions)} icon={Eye} tone="sky" delta={deltas.impressions} hint={`${totals.avgCtr}% avg CTR`} />
        <StatCard label="Active campaigns" value={num(counts.activeCampaigns)} icon={Megaphone} tone="amber" hint={`${counts.verifiedProperties} verified properties · ${counts.publishers} publishers`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-bold text-ink-900">Delivery & platform revenue</h2>
              <p className="mt-1 text-[12.5px] text-slate-500">Daily ad spend compared with platform revenue after partner shares.</p>
            </div>
            <Badge tone="slate">Last 14 days</Badge>
          </div>
          <AreaTrend
            data={series}
            height={276}
            series={[
              { key: 'spend', label: 'Ad spend delivered', color: '#5b4bf5', kind: 'money' },
              { key: 'platform', label: 'Platform revenue', color: '#14b8a0', kind: 'money' },
            ]}
          />
        </div>
        <div className="card p-5 sm:p-6 lg:col-span-4">
          <h2 className="font-display text-[17px] font-bold text-ink-900">Spend by pricing model</h2>
          <p className="mt-1 text-[12.5px] text-slate-500">Where advertisers are investing across the network.</p>
          <DonutChart data={spendByModel.map((m: any) => ({ name: m.name, value: m.value }))} className="mt-6" centerLabel="Delivered" centerValue={money(totals.delivered, 0)} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
            <div>
              <h2 className="font-display text-[17px] font-bold text-ink-900">Review queue</h2>
              <p className="mt-1 text-[12.5px] text-slate-500">New campaigns and accounts waiting for a decision.</p>
            </div>
            <Link to="/admin/approvals" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600 hover:text-brand-700">Open approvals <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5 px-5 sm:grid-cols-5 sm:px-6">
            {[
              { label: 'Campaigns', value: pending.campaigns, tab: 'campaigns' },
              { label: 'Advertisers', value: pending.advertisers, tab: 'advertisers' },
              { label: 'Creators', value: pending.creators, tab: 'creators' },
              { label: 'Publishers', value: pending.publishers, tab: 'publishers' },
              { label: 'Properties', value: pending.properties, tab: 'properties' },
            ].map((x) => (
              <Link key={x.tab} to={`/admin/approvals?tab=${x.tab}`} className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2.5 transition hover:border-brand-200 hover:bg-brand-50/50">
                <p className="font-display text-[20px] font-extrabold leading-none text-ink-900">{x.value}</p>
                <p className="mt-1.5 text-[11px] font-semibold text-slate-500">{x.label}</p>
              </Link>
            ))}
          </div>
          {pendingCampaigns.length === 0 ? (
            <EmptyState icon={Check} title="No campaigns waiting" text="Every submitted campaign has been reviewed." className="py-10" />
          ) : (
            <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
              {pendingCampaigns.map((c: any) => (
                <div key={c.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                  <div className="h-12 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                    {c.creative_url ? <img src={c.creative_url} alt="" className="h-full w-full object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-bold text-ink-900">{c.name}</p>
                    <p className="mt-0.5 truncate text-[12px] text-slate-500">{c.advertiser_company || c.advertiser_name} · {pricingLabel(c.pricing_model)} · {money(c.budget_total, 0)} budget · {timeAgo(c.created_at)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link to="/admin/approvals?tab=campaigns"><Button size="sm" variant="dangerSoft" icon={<X className="h-3.5 w-3.5" />}>Review</Button></Link>
                    <Button size="sm" loading={busyId === c.id} icon={<Check className="h-3.5 w-3.5" />} onClick={() => approveCampaign(c.id, c.name)}>Approve</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
            <div>
              <h2 className="font-display text-[17px] font-bold text-ink-900">Fraud & risk</h2>
              <p className="mt-1 text-[12.5px] text-slate-500">Alerts from the always-on fraud engine.</p>
            </div>
            <Link to="/admin/fraud" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600 hover:text-brand-700">Fraud center <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="mx-5 grid grid-cols-3 gap-2.5 sm:mx-6">
            <div className="rounded-xl bg-rose-50 px-3 py-3"><p className="font-display text-[22px] font-extrabold leading-none text-rose-600">{counts.openFraud}</p><p className="mt-1.5 text-[11px] font-semibold text-rose-700/80">Open alerts</p></div>
            <div className="rounded-xl bg-amber-50 px-3 py-3"><p className="font-display text-[22px] font-extrabold leading-none text-amber-600">{counts.highFraud}</p><p className="mt-1.5 text-[11px] font-semibold text-amber-700/80">High severity</p></div>
            <div className="rounded-xl bg-slate-100 px-3 py-3"><p className="font-display text-[22px] font-extrabold leading-none text-ink-900">{counts.blockedEvents}</p><p className="mt-1.5 text-[11px] font-semibold text-slate-500">Blocked events</p></div>
          </div>
          <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {alerts.slice(0, 3).map((a: any) => (
              <div key={a.id} className="px-5 py-4 sm:px-6">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[13px] font-bold leading-snug text-ink-900">{a.title}</p>
                  <StatusBadge status={a.status} />
                </div>
                <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-slate-500">{a.description}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
                  {a.campaign_name && <span className="font-medium text-slate-500">{a.campaign_name}</span>}
                  {a.property_name && <span>· {a.property_name}</span>}
                  <span>· {timeAgo(a.detected_at)}</span>
                </p>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 text-[11.5px] text-slate-500 sm:px-6">
            {counts.pendingTickets ? <span><span className="font-semibold text-slate-700">{counts.pendingTickets}</span> support {counts.pendingTickets === 1 ? 'ticket is' : 'tickets are'} waiting for a reply. <Link to="/admin/support" className="font-semibold text-brand-600">Open support</Link></span> : 'All support tickets are answered.'}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
            <div>
              <h2 className="font-display text-[17px] font-bold text-ink-900">Top campaigns by spend</h2>
              <p className="mt-1 text-[12.5px] text-slate-500">The campaigns driving the most delivery across the network.</p>
            </div>
            <Link to="/admin/campaigns" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600 hover:text-brand-700">All campaigns <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="table-wrap">
            <table className="table-base min-w-[620px]">
              <thead><tr><th>Campaign</th><th>Status</th><th>Model</th><th className="text-right">Spend</th><th className="text-right">Impressions</th><th className="text-right">CTR</th></tr></thead>
              <tbody>
                {topCampaigns.map((c: any) => (
                  <tr key={c.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100">{c.creative_url && <img src={c.creative_url} alt="" className="h-full w-full object-cover" />}</div>
                        <div className="min-w-0"><p className="max-w-[210px] truncate text-[13px] font-bold text-ink-900">{c.name}</p><p className="max-w-[210px] truncate text-[11.5px] text-slate-500">{c.advertiser_company || c.advertiser_name}</p></div>
                      </div>
                    </td>
                    <td><StatusBadge status={c.status} /></td>
                    <td><Badge tone="slate">{pricingLabel(c.pricing_model)}</Badge></td>
                    <td className="text-right font-bold text-ink-900">{money(c.spend, 0)}</td>
                    <td className="text-right">{compact(c.impressions)}</td>
                    <td className="text-right">{c.ctr}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
            <div>
              <h2 className="font-display text-[17px] font-bold text-ink-900">Top publishers</h2>
              <p className="mt-1 text-[12.5px] text-slate-500">Partners earning the most from ad delivery.</p>
            </div>
            <Link to="/admin/users?role=publisher" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600 hover:text-brand-700">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {topPublishers.map((p: any, i: number) => (
              <div key={p.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                <span className="w-4 text-[12px] font-bold text-slate-400">{i + 1}</span>
                <Avatar name={p.name} color={i === 0 ? '#0EA5E9' : i === 1 ? '#8B5CF6' : '#14B8A6'} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-ink-900">{p.company_name || p.name}</p>
                  <p className="text-[11.5px] text-slate-500">{p.name} · {p.properties} verified {p.properties === 1 ? 'property' : 'properties'}</p>
                </div>
                <div className="text-right"><p className="text-[13px] font-bold text-ink-900">{money(p.total_earned, 0)}</p><p className="text-[10.5px] text-slate-400">lifetime earnings</p></div>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex items-center justify-between text-[12px] text-slate-500"><span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> Network partners</span><span className="font-semibold text-slate-700">{counts.advertisers} advertisers · {counts.creators} creators · {counts.publishers} publishers</span></div>
            <ProgressBar value={totals.delivered ? (totals.partnerEarnings / totals.delivered) * 100 : 0} tone="mint" className="mt-2.5" />
            <p className="mt-2 text-[11px] text-slate-400">{totals.delivered ? Math.round((totals.partnerEarnings / totals.delivered) * 100) : 0}% of delivered spend is paid out to creators and publishers.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
