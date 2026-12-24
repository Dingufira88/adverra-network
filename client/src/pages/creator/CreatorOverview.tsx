import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Handshake, Link2, Plus, Sparkles, TrendingUp, Users, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { AreaTrend } from '../../components/charts';
import PlatformIcon from '../../components/PlatformIcon';
import { Button, EmptyState, PageHeader, StatCard, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { compact, formatDate, money, pct, platformLabel, timeAgo } from '../../lib/utils';

export default function CreatorOverview() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setData(await api.get('/creator/overview')); }
    catch (e: any) { toast.error(e.message || 'Could not load your creator overview.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Creator overview" subtitle="Loading your accounts, brand deals and earnings…" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card skeleton h-[136px]" />)}</div>
        <div className="mt-5 grid gap-5 lg:grid-cols-12"><div className="card skeleton h-[340px] lg:col-span-8" /><div className="card skeleton h-[340px] lg:col-span-4" /></div>
      </div>
    );
  }

  const { kpis, accounts, deals, opportunities, series } = data;
  const needsContent = deals.filter((d: any) => d.status === 'accepted');

  return (
    <div>
      <PageHeader
        title={`Hi, ${user?.name?.split(' ')[0] || 'creator'}.`}
        subtitle="Your social accounts, brand deals and earnings — all in one calm place."
        actions={
          <>
            <Link to="/creator/accounts"><Button variant="secondary" icon={<Plus className="h-4 w-4" />}>Connect account</Button></Link>
            <Link to="/creator/opportunities"><Button icon={<Compass className="h-4 w-4" />}>Find opportunities</Button></Link>
          </>
        }
      />

      {needsContent.length > 0 && (
        <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-pink-200/80 bg-gradient-to-r from-pink-50 via-slate-50 to-brand-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-pink-600 shadow-sm"><Sparkles className="h-5 w-5" /></span>
            <div><p className="font-display text-[15.5px] font-bold text-ink-900">{needsContent.length === 1 ? 'A brand is waiting for your content.' : `${needsContent.length} brands are waiting for your content.`}</p><p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">You have accepted {needsContent.length === 1 ? 'a deal' : 'deals'} for {needsContent[0].campaign_name}{needsContent.length > 1 ? ` and ${needsContent.length - 1} more` : ''}. Publish your post, then submit the link to get paid.</p></div>
          </div>
          <Link to="/creator/sponsorships" className="w-full sm:w-auto"><Button className="w-full sm:w-auto" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Submit content</span></Button></Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total followers" value={compact(kpis.totalFollowers)} icon={Users} tone="pink" hint={`${kpis.connectedAccounts} verified · ${kpis.pendingAccounts} pending review`} />
        <StatCard label="Avg. engagement" value={pct(kpis.avgEngagement, 1)} icon={TrendingUp} tone="amber" hint="Across verified social accounts" />
        <StatCard label="Total earned" value={money(kpis.totalEarned)} icon={Wallet} tone="mint" hint={`${money(kpis.available)} available to withdraw`} />
        <StatCard label="Active deals" value={kpis.activeDeals} icon={Handshake} tone="brand" hint={`${kpis.openOpportunities} open opportunities match your accounts`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5 flex items-center justify-between gap-3"><div><h2 className="font-display text-[17px] font-bold text-ink-900">Earnings over time</h2><p className="mt-1 text-[12.5px] text-slate-500">Sponsorship income credited over the last 30 days.</p></div><Link to="/creator/earnings" className="text-[12.5px] font-semibold text-brand-600">Earnings <ArrowRight className="inline h-3.5 w-3.5" /></Link></div>
          <AreaTrend data={series} height={258} series={[{ key: 'amount', label: 'Earnings', color: '#ec4899', kind: 'money' }]} showLegend={false} />
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-ink-900 p-5 text-white shadow-card sm:p-6 lg:col-span-4">
          <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-50" />
          <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-pink-500/30 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between"><p className="text-[12.5px] font-semibold text-slate-300">Available to withdraw</p><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-pink-300"><Wallet className="h-[18px] w-[18px]" /></span></div>
            <p className="mt-3 font-display text-[36px] font-extrabold leading-none tracking-tight">{money(kpis.available)}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-[12px]">
              <div><p className="text-slate-400">Pending payout</p><p className="mt-1 font-display text-[17px] font-extrabold">{money(kpis.pendingPayout)}</p></div>
              <div><p className="text-slate-400">Paid out</p><p className="mt-1 font-display text-[17px] font-extrabold">{money(kpis.paidOut)}</p></div>
            </div>
            <Link to="/creator/earnings" className="mt-5 block"><Button variant="secondary" className="w-full" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Withdraw earnings</span></Button></Link>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6"><div><h2 className="font-display text-[17px] font-bold text-ink-900">Connected accounts</h2><p className="mt-1 text-[12.5px] text-slate-500">Verified accounts can apply to brand deals.</p></div><Link to="/creator/accounts" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600">Manage <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          {accounts.length === 0 ? <EmptyState icon={Link2} title="No social accounts connected" text="Connect your first account to start discovering paid brand collaborations." action={<Link to="/creator/accounts"><Button icon={<Plus className="h-4 w-4" />}>Connect account</Button></Link>} /> : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {accounts.map((a: any) => (
                <div key={a.id} className="flex items-center gap-3.5 px-5 py-4 sm:px-6">
                  <PlatformIcon platform={a.platform} size="lg" />
                  <div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-bold text-ink-900">{a.handle}</p><p className="mt-0.5 text-[11.5px] text-slate-500">{platformLabel(a.platform, true)} · {compact(a.followers)} followers · {pct(a.engagement_rate, 1)} engagement</p></div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6"><div><h2 className="font-display text-[17px] font-bold text-ink-900">Open opportunities</h2><p className="mt-1 text-[12.5px] text-slate-500">Fixed-fee brand deals that fit your accounts.</p></div><Link to="/creator/opportunities" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600">See all <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          {opportunities.length === 0 ? <EmptyState icon={Compass} title="No open deals right now" text="New brand collaborations appear here as soon as they match your verified platforms." /> : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {opportunities.map((o: any) => (
                <Link key={o.id} to="/creator/opportunities" className="flex items-center gap-3.5 px-5 py-4 transition hover:bg-slate-50/70 sm:px-6">
                  <div className="h-12 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100">{o.creative_url && <img src={o.creative_url} alt="" className="h-full w-full object-cover" />}</div>
                  <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-bold text-ink-900">{o.name}</p><p className="mt-0.5 truncate text-[11.5px] text-slate-500">{o.advertiser_company} · {o.spots_left} {o.spots_left === 1 ? 'spot' : 'spots'} left · ends {formatDate(o.end_date, { month: 'short', day: 'numeric' })}</p></div>
                  <div className="shrink-0 text-right"><p className="font-display text-[15px] font-extrabold text-ink-900">{money(o.your_share, 0)}</p><p className="text-[10.5px] text-slate-400">you earn</p></div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {deals.length > 0 && (
        <div className="card mt-5 overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6"><div><h2 className="font-display text-[17px] font-bold text-ink-900">Recent brand deals</h2><p className="mt-1 text-[12.5px] text-slate-500">Your latest applications, content submissions and payouts.</p></div><Link to="/creator/sponsorships" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600">All deals <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          <div className="table-wrap">
            <table className="table-base min-w-[680px]">
              <thead><tr><th>Brand deal</th><th>Account</th><th>Status</th><th className="text-right">You receive</th><th>Updated</th></tr></thead>
              <tbody>
                {deals.map((d: any) => (
                  <tr key={d.id}>
                    <td><p className="max-w-[240px] truncate text-[13px] font-bold text-ink-900">{d.campaign_name}</p><p className="text-[11.5px] text-slate-500">{d.advertiser_company}</p></td>
                    <td className="text-[12.5px] text-slate-600">{d.social_handle || '—'}</td>
                    <td><StatusBadge status={d.status} /></td>
                    <td className="text-right font-bold text-ink-900">{money(d.compensation * (data.creator_share / 100), 0)}</td>
                    <td className="whitespace-nowrap text-[12px] text-slate-500">{timeAgo(d.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
