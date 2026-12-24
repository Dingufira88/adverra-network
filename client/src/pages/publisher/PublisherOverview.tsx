import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, Globe, MousePointerClick, Plus, TrendingUp, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { AreaTrend } from '../../components/charts';
import PlatformIcon from '../../components/PlatformIcon';
import { Badge, Button, EmptyState, PageHeader, StatCard, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, formatDate, money, timeAgo } from '../../lib/utils';

export default function PublisherOverview() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setData(await api.get('/publisher/overview')); }
    catch (e: any) { toast.error(e.message || 'Could not load your publisher overview.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Publisher overview" subtitle="Loading your properties, traffic and earnings…" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card skeleton h-[136px]" />)}</div>
        <div className="mt-5 grid gap-5 lg:grid-cols-12"><div className="card skeleton h-[340px] lg:col-span-8" /><div className="card skeleton h-[340px] lg:col-span-4" /></div>
      </div>
    );
  }

  const { kpis, deltas, series, properties, transactions, wallet, profile } = data;
  const pending = properties.filter((p: any) => p.status === 'pending');
  const verified = properties.filter((p: any) => p.status === 'verified');

  return (
    <div>
      <PageHeader
        title="Publisher overview"
        subtitle={`How ${profile?.company_name || 'your properties'} are earning across the Adverra network.`}
        actions={
          <>
            <Link to="/publisher/earnings"><Button variant="secondary" icon={<Wallet className="h-4 w-4" />}>Earnings</Button></Link>
            <Link to="/publisher/properties"><Button icon={<Plus className="h-4 w-4" />}>Manage properties</Button></Link>
          </>
        }
      />

      {pending.length > 0 && (
        <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-amber-600"><AlertCircle className="h-5 w-5" /></span><div><p className="text-[13.5px] font-bold text-ink-900">{pending.length === 1 ? `${pending[0].name} is waiting for verification.` : `${pending.length} properties are waiting for verification.`}</p><p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">Enter the verification code on the property to confirm ownership (or wait for an admin review). You can create ad placements once verified.</p></div></div>
          <Link to="/publisher/properties"><Button variant="dark" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Verify property</span></Button></Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total earnings" value={money(wallet.totalEarned)} icon={Wallet} tone="mint" delta={deltas.revenue} hint={`${money(wallet.available)} available`} />
        <StatCard label="Impressions (30 days)" value={compact(kpis.impressions)} icon={Eye} tone="sky" delta={deltas.impressions} hint={`${kpis.activeSlots} active placements`} />
        <StatCard label="Clicks (30 days)" value={compact(kpis.clicks)} icon={MousePointerClick} tone="amber" delta={deltas.clicks} hint={`${kpis.ctr}% click-through rate`} />
        <StatCard label="Average eCPM" value={money(kpis.avgEcpm)} icon={TrendingUp} tone="brand" hint={`${kpis.verifiedProperties} verified of ${kpis.totalProperties} properties`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5 flex items-center justify-between gap-3"><div><h2 className="font-display text-[17px] font-bold text-ink-900">Earnings over time</h2><p className="mt-1 text-[12.5px] text-slate-500">Your revenue share from ad delivery over the last 30 days.</p></div><Badge tone="slate">Last 30 days</Badge></div>
          <AreaTrend data={series} height={268} series={[{ key: 'revenue', label: 'Publisher earnings', color: '#14b8a6', kind: 'money' }]} />
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-ink-900 p-5 text-white shadow-card sm:p-6 lg:col-span-4">
          <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-50" />
          <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-emerald-500/25 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between"><p className="text-[12.5px] font-semibold text-slate-300">Available to withdraw</p><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-emerald-300"><Wallet className="h-[18px] w-[18px]" /></span></div>
            <p className="mt-3 font-display text-[36px] font-extrabold leading-none tracking-tight">{money(wallet.available)}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-[12px]">
              <div><p className="text-slate-400">Pending payout</p><p className="mt-1 font-display text-[17px] font-extrabold">{money(wallet.pendingPayout)}</p></div>
              <div><p className="text-slate-400">Paid out</p><p className="mt-1 font-display text-[17px] font-extrabold">{money(wallet.paidOut)}</p></div>
            </div>
            <Link to="/publisher/earnings" className="mt-5 block"><Button variant="secondary" className="w-full" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Request a payout</span></Button></Link>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6"><div><h2 className="font-display text-[17px] font-bold text-ink-900">Your properties</h2><p className="mt-1 text-[12.5px] text-slate-500">Websites and apps connected to the network.</p></div><Link to="/publisher/properties" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600">Manage <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          {properties.length === 0 ? <EmptyState icon={Globe} title="No properties registered yet" text="Add your website or mobile app, verify ownership and start earning from your traffic." action={<Link to="/publisher/properties"><Button icon={<Plus className="h-4 w-4" />}>Add property</Button></Link>} /> : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {properties.map((p: any) => (
                <Link key={p.id} to={`/publisher/properties/${p.id}`} className="flex items-center gap-3.5 px-5 py-4 transition hover:bg-slate-50/70 sm:px-6">
                  <PlatformIcon platform={p.type} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><p className="truncate text-[13.5px] font-bold text-ink-900">{p.name}</p><StatusBadge status={p.status} /></div>
                    <p className="mt-0.5 truncate text-[11.5px] text-slate-500">{p.url} · {p.type === 'website' ? 'Website' : 'Mobile app'} · {p.slot_count} placements</p>
                  </div>
                  <div className="hidden shrink-0 text-right sm:block"><p className="text-[13px] font-bold text-ink-900">{money(p.revenue)}</p><p className="text-[10.5px] text-slate-400">{compact(p.impressions)} impr · {p.ctr}% CTR</p></div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              ))}
            </div>
          )}
          {verified.length === 0 && properties.length > 0 && <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 text-[12px] text-slate-500 sm:px-6">Verify your first property to unlock ad placements and start serving campaigns.</div>}
        </div>

        <div className="card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6"><div><h2 className="font-display text-[17px] font-bold text-ink-900">Recent earnings</h2><p className="mt-1 text-[12.5px] text-slate-500">Revenue share credited to your balance.</p></div><Link to="/publisher/earnings" className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-brand-600">All <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          {transactions.length === 0 ? <EmptyState icon={Wallet} title="No earnings yet" text="Once your ads start serving, revenue will appear here." /> : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {transactions.map((t: any) => (
                <div key={t.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><Wallet className="h-[17px] w-[17px]" /></span>
                  <div className="min-w-0 flex-1"><p className="truncate text-[12.5px] font-semibold text-ink-900">{t.description}</p><p className="text-[11px] text-slate-400">{formatDate(t.created_at, { month: 'short', day: 'numeric' })} · {timeAgo(t.created_at)}</p></div>
                  <span className="shrink-0 text-[13px] font-bold text-emerald-600">+{money(t.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
