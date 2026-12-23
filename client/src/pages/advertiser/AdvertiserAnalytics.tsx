import { useCallback, useEffect, useState } from 'react';
import { Eye, MousePointerClick, Target, TrendingUp, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { AreaTrend, BarList, DonutChart } from '../../components/charts';
import { Badge, EmptyState, PageHeader, StatCard, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, money, num, pricingLabel } from '../../lib/utils';

const METRICS = [
  { key: 'impressions', label: 'Impressions', color: '#5b4bf5', kind: 'number' as const },
  { key: 'clicks', label: 'Clicks', color: '#f59e0b', kind: 'number' as const },
  { key: 'spend', label: 'Spend', color: '#14b8a0', kind: 'money' as const },
  { key: 'conversions', label: 'Conversions', color: '#ec4899', kind: 'number' as const },
  { key: 'views', label: 'Video views', color: '#0ea5e9', kind: 'number' as const },
];

export default function AdvertiserAnalytics() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [metric, setMetric] = useState('impressions');

  const load = useCallback(async () => {
    try { setData(await api.get('/advertiser/analytics')); }
    catch (e: any) { toast.error(e.message || 'Could not load analytics.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Analytics" subtitle="Understand which channels, audiences and campaigns drive results." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="card skeleton h-[130px]" />)}</div>
        <div className="card skeleton mt-5 h-[380px]" />
      </div>
    );
  }

  const { series, campaigns, spendByModel, spendByChannel, spendByCountry, totals } = data;
  const activeMetric = METRICS.find((m) => m.key === metric) || METRICS[0];
  const tabs = METRICS.map((m) => ({ value: m.key, label: m.label }));

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Understand which channels, audiences and campaigns drive results across the network." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Impressions" value={compact(totals.impressions)} icon={Eye} tone="sky" hint="Paid impressions delivered" />
        <StatCard label="Clicks" value={compact(totals.clicks)} icon={MousePointerClick} tone="amber" hint={`${totals.ctr}% click-through rate`} />
        <StatCard label="Conversions" value={num(totals.conversions)} icon={Target} tone="mint" hint={`${totals.cvr}% click-to-conversion rate`} />
        <StatCard label="Video views" value={compact(totals.views)} icon={TrendingUp} tone="pink" hint={`${num(totals.installs)} app installs`} />
        <StatCard label="Total spend" value={money(totals.spend)} icon={Wallet} tone="brand" hint="Across all channels and creator deals" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div><h2 className="font-display text-[17px] font-bold text-ink-900">Performance trend</h2><p className="mt-1 text-[12.5px] text-slate-500">Daily {activeMetric.label.toLowerCase()} over the last 30 days.</p></div>
            <Tabs tabs={tabs} value={metric} onChange={setMetric} className="bg-slate-100/80" />
          </div>
          <AreaTrend data={series} height={292} series={[{ key: activeMetric.key, label: activeMetric.label, color: activeMetric.color, kind: activeMetric.kind }]} showLegend={false} />
        </div>
        <div className="card p-5 sm:p-6 lg:col-span-4">
          <h2 className="font-display text-[17px] font-bold text-ink-900">Spend by channel</h2>
          <p className="mt-1 text-[12.5px] text-slate-500">Budget share across the channels each campaign targeted.</p>
          <BarList className="mt-6" valueKind="money" data={spendByChannel.map((c: any) => ({ name: c.name, value: c.value }))} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-8">
          <div className="px-5 pb-4 pt-5 sm:px-6"><h2 className="font-display text-[17px] font-bold text-ink-900">Campaign performance</h2><p className="mt-1 text-[12.5px] text-slate-500">Every campaign side by side, including creator collaborations.</p></div>
          {campaigns.length === 0 ? <EmptyState icon={TrendingUp} title="No campaign data yet" text="Create a campaign to start collecting performance data." /> : (
            <div className="table-wrap">
              <table className="table-base min-w-[760px]">
                <thead><tr><th>Campaign</th><th className="text-right">Spend</th><th className="text-right">Impressions</th><th className="text-right">Clicks</th><th className="text-right">CTR</th><th className="text-right">Conversions</th><th className="text-right">CVR</th></tr></thead>
                <tbody>
                  {campaigns.map((c: any) => (
                    <tr key={c.id}>
                      <td><p className="max-w-[220px] truncate text-[13px] font-bold text-ink-900">{c.name}</p><p className="text-[11.5px] text-slate-500">{pricingLabel(c.pricing_model)} · {c.status}</p></td>
                      <td className="text-right font-bold text-ink-900">{money(c.spend)}</td>
                      <td className="text-right">{compact(c.impressions)}</td>
                      <td className="text-right">{compact(c.clicks)}</td>
                      <td className="text-right">{c.ctr}%</td>
                      <td className="text-right">{num(c.conversions)}</td>
                      <td className="text-right">{c.clicks ? `${((c.conversions / c.clicks) * 100).toFixed(2)}%` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-4">
          <div className="card p-5 sm:p-6">
            <h2 className="font-display text-[17px] font-bold text-ink-900">Spend by pricing model</h2>
            <p className="mt-1 text-[12.5px] text-slate-500">Which buying models deliver your results.</p>
            <DonutChart data={spendByModel.map((m: any) => ({ name: m.name, value: m.value }))} className="mt-5" centerLabel="Total spend" centerValue={money(totals.spend, 0)} />
          </div>
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between"><h2 className="font-display text-[17px] font-bold text-ink-900">Top target markets</h2><Badge tone="slate">Spend share</Badge></div>
            <p className="mt-1 text-[12.5px] text-slate-500">Based on each campaign's target countries.</p>
            <BarList className="mt-5" valueKind="money" barClass="bg-sky-500" data={spendByCountry.map((c: any) => ({ name: c.name, value: c.value }))} maxItems={6} />
          </div>
        </div>
      </div>
    </div>
  );
}
