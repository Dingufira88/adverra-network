import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, FileText, Receipt, RefreshCw, Search, TrendingUp, Users, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { AreaTrend, BarList, DonutChart } from '../../components/charts';
import { Badge, Button, EmptyState, Modal, PageHeader, ProgressBar, StatCard, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { formatDate, money, timeAgo } from '../../lib/utils';

export default function AdminFinance() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [invoice, setInvoice] = useState<any | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const d = await api.get('/admin/finance');
      setData(d);
    } catch (e: any) { toast.error(e.message || 'Could not load financial data.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const invoices = data?.invoices || [];
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: invoices.length };
    for (const i of invoices) c[i.status] = (c[i.status] || 0) + 1;
    return c;
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((i: any) => (tab === 'all' || i.status === tab) && (!q || `${i.invoice_no} ${i.advertiser_name} ${i.campaign_name || ''}`.toLowerCase().includes(q)));
  }, [invoices, tab, query]);

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Finance" subtitle="Track advertiser invoices, delivered spend, partner earnings and platform revenue." />
        <div className="card skeleton h-[420px]" />
      </div>
    );
  }

  const { totals, series, spendByModel, topAdvertisers, payouts, shares } = data;
  const tabs = [
    { value: 'all', label: 'All invoices', count: counts.all || 0 }, { value: 'paid', label: 'Paid', count: counts.paid || 0 },
    { value: 'due', label: 'Due', count: counts.due || 0 }, { value: 'void', label: 'Void', count: counts.void || 0 },
  ];
  const partnerSharePct = totals.delivered ? Math.round((totals.partnerEarnings / totals.delivered) * 100) : 0;

  return (
    <div>
      <PageHeader
        title="Finance"
        subtitle="Track advertiser invoices, delivered spend, partner earnings and platform revenue."
        actions={
          <>
            <Link to="/admin/settings"><Button variant="secondary" icon={<Receipt className="h-4 w-4" />}>Revenue settings</Button></Link>
            <Button variant="primary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Delivered ad spend" value={money(totals.delivered, 0)} icon={TrendingUp} tone="brand" hint="Recognized when ads are delivered or deals approved" />
        <StatCard label="Platform revenue" value={money(totals.platformRevenue, 0)} icon={Wallet} tone="mint" hint={`${100 - partnerSharePct}% of delivered spend retained`} />
        <StatCard label="Collected from advertisers" value={money(totals.collected, 0)} icon={FileText} tone="sky" hint={`${money(totals.outstanding, 0)} still due on pending campaigns`} />
        <StatCard label="Partner earnings" value={money(totals.partnerEarnings, 0)} icon={Users} tone="amber" hint={`${money(payouts.pendingTotal)} pending withdrawal · ${money(payouts.paidTotal)} paid`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-bold text-ink-900">Spend, partner payouts & platform revenue</h2>
              <p className="mt-1 text-[12.5px] text-slate-500">Daily recognized spend across ad delivery and approved creator deals.</p>
            </div>
            <Badge tone="slate">Last 30 days</Badge>
          </div>
          <AreaTrend
            data={series}
            height={280}
            series={[
              { key: 'spend', label: 'Ad spend delivered', color: '#5b4bf5', kind: 'money' },
              { key: 'platform', label: 'Platform revenue', color: '#14b8a0', kind: 'money' },
              { key: 'creatorPayout', label: 'Creator payouts', color: '#f472b6', kind: 'money' },
            ]}
          />
        </div>
        <div className="card p-5 sm:p-6 lg:col-span-4">
          <h2 className="font-display text-[17px] font-bold text-ink-900">Revenue mix</h2>
          <p className="mt-1 text-[12.5px] text-slate-500">Delivered spend by pricing model.</p>
          <DonutChart data={spendByModel.map((m: any) => ({ name: m.name, value: m.value }))} className="mt-6" centerLabel="Delivered" centerValue={money(totals.delivered, 0)} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-8">
          <div className="flex flex-col gap-3 px-5 pb-4 pt-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="font-display text-[17px] font-bold text-ink-900">Invoices</h2>
              <p className="mt-1 text-[12.5px] text-slate-500">Campaign budgets are invoiced at submission and marked paid when the campaign is approved.</p>
            </div>
            <div className="relative w-full xl:w-[240px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="field pl-10" placeholder="Search invoice or brand…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>
          <div className="border-t border-slate-100 px-5 py-3 sm:px-6"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>
          {filtered.length === 0 ? (
            <EmptyState icon={Receipt} title="No invoices match this view" text="Try a different status filter or search term." />
          ) : (
            <div className="table-wrap border-t border-slate-100">
              <table className="table-base min-w-[760px]">
                <thead><tr><th>Invoice</th><th>Advertiser / campaign</th><th>Issued</th><th className="text-right">Total</th><th>Status</th><th className="text-right">Action</th></tr></thead>
                <tbody>
                  {filtered.map((i: any) => (
                    <tr key={i.id}>
                      <td><p className="font-mono text-[12px] font-semibold text-ink-900">{i.invoice_no}</p><p className="text-[11.5px] text-slate-400">{timeAgo(i.issued_at)}</p></td>
                      <td><p className="max-w-[200px] truncate text-[13px] font-bold text-ink-900">{i.advertiser_name}</p><p className="max-w-[220px] truncate text-[11.5px] text-slate-500">{i.campaign_name || i.description}</p></td>
                      <td className="whitespace-nowrap text-[12px]">{formatDate(i.issued_at, { month: 'short', day: 'numeric' })}<p className="text-[11px] text-slate-400">Due {formatDate(i.due_at, { month: 'short', day: 'numeric' })}</p></td>
                      <td className="text-right font-bold text-ink-900">{money(i.total, 0)}</td>
                      <td><StatusBadge status={i.status} /></td>
                      <td><div className="flex justify-end"><Button size="sm" variant="secondary" icon={<Download className="h-3.5 w-3.5" />} onClick={() => setInvoice(i)}>View</Button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-4">
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div><h2 className="font-display text-[17px] font-bold text-ink-900">Top advertisers</h2><p className="mt-1 text-[12.5px] text-slate-500">Ranked by delivered spend.</p></div>
              <Link to="/admin/users?role=advertiser" className="text-[12px] font-semibold text-brand-600">View all</Link>
            </div>
            <BarList
              className="mt-5"
              valueKind="money"
              data={topAdvertisers.map((a: any) => ({ name: a.name, value: a.spend || 0 }))}
            />
          </div>
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div><h2 className="font-display text-[17px] font-bold text-ink-900">Revenue share</h2><p className="mt-1 text-[12.5px] text-slate-500">Shares applied to new billable events.</p></div>
              <Link to="/admin/settings" className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600">Edit <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
            <div className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between text-[12.5px]"><span className="font-medium text-slate-600">Publishers keep</span><span className="font-bold text-ink-900">{shares.publisher_share}%</span></div>
                <ProgressBar value={shares.publisher_share} tone="mint" className="mt-2" />
                <p className="mt-1.5 text-[11px] text-slate-400">Platform keeps {100 - shares.publisher_share}% of billable ad delivery.</p>
              </div>
              <div>
                <div className="flex items-center justify-between text-[12.5px]"><span className="font-medium text-slate-600">Creators keep</span><span className="font-bold text-ink-900">{shares.creator_share}%</span></div>
                <ProgressBar value={shares.creator_share} tone="brand" className="mt-2" />
                <p className="mt-1.5 text-[11px] text-slate-400">Platform keeps {100 - shares.creator_share}% of each approved creator deal.</p>
              </div>
            </div>
            <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-[12px] leading-relaxed text-slate-500">
              <p><span className="font-semibold text-slate-700">Withdrawals:</span> {money(payouts.pendingTotal)} pending across {payouts.pendingCount} {payouts.pendingCount === 1 ? 'request' : 'requests'}.</p>
              <Link to="/admin/payouts" className="mt-1 inline-flex items-center gap-1 font-semibold text-brand-600">Open payout queue <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={!!invoice}
        onClose={() => setInvoice(null)}
        title={invoice?.invoice_no}
        subtitle="Invoice preview"
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setInvoice(null)}>Close</Button><Button variant="primary" icon={<Download className="h-4 w-4" />} onClick={() => toast.info('In this demo, invoices are preview-only. Connect your billing provider to export PDF invoices.')}>Download PDF</Button></>}
      >
        {invoice && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <p className="font-display text-[22px] font-extrabold tracking-tight text-ink-900">adverra<span className="text-brand-400">.</span></p>
                <p className="mt-1 text-[12px] text-slate-500">Adverra Network · billing@adverra.io</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[12.5px] font-bold text-ink-900">{invoice.invoice_no}</p>
                <div className="mt-1.5"><StatusBadge status={invoice.status} /></div>
              </div>
            </div>
            <div className="grid gap-4 py-5 sm:grid-cols-2">
              <div><p className="section-label">Billed to</p><p className="mt-1.5 text-[14px] font-bold text-ink-900">{invoice.advertiser_name}</p><p className="text-[12px] text-slate-500">Advertiser account #{invoice.advertiser_id}</p></div>
              <div className="sm:text-right"><p className="section-label">Dates</p><p className="mt-1.5 text-[12.5px] text-slate-600">Issued {formatDate(invoice.issued_at)}</p><p className="text-[12.5px] text-slate-600">Due {formatDate(invoice.due_at)}</p>{invoice.paid_at && <p className="text-[12.5px] font-semibold text-emerald-600">Paid {formatDate(invoice.paid_at)}</p>}</div>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="grid grid-cols-[1fr_auto] gap-3 bg-slate-50 px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400"><span>Description</span><span>Amount</span></div>
              <div className="grid grid-cols-[1fr_auto] gap-3 px-4 py-4 text-[13px]"><span className="text-slate-700">{invoice.description}</span><span className="font-semibold text-ink-900">{money(invoice.amount)}</span></div>
            </div>
            <div className="mt-4 ml-auto w-full max-w-[240px] space-y-2 text-[13px]">
              <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(invoice.amount)}</span></div>
              <div className="flex justify-between text-slate-500"><span>Tax</span><span>{money(invoice.tax || 0)}</span></div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 font-display text-[17px] font-extrabold text-ink-900"><span>Total</span><span>{money(invoice.total)}</span></div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
