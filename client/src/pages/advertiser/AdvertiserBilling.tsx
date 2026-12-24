import { useCallback, useEffect, useMemo, useState } from 'react';
import { CreditCard, Download, FileText, Receipt, Search, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button, EmptyState, Modal, PageHeader, StatCard, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { formatDate, money, timeAgo } from '../../lib/utils';

export default function AdvertiserBilling() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [invoice, setInvoice] = useState<any | null>(null);

  const load = useCallback(async () => {
    try { setData(await api.get('/advertiser/billing')); }
    catch (e: any) { toast.error(e.message || 'Could not load billing.'); }
    finally { setLoading(false); }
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
    return invoices.filter((i: any) => (tab === 'all' || i.status === tab) && (!q || `${i.invoice_no} ${i.campaign_name || ''}`.toLowerCase().includes(q)));
  }, [invoices, tab, query]);

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Billing & invoices" subtitle="Every campaign invoice, payment status and your default payment method." />
        <div className="card skeleton h-[420px]" />
      </div>
    );
  }

  const { summary, profile, payment_method } = data;
  const tabs = [
    { value: 'all', label: 'All', count: counts.all || 0 }, { value: 'paid', label: 'Paid', count: counts.paid || 0 },
    { value: 'due', label: 'Due', count: counts.due || 0 }, { value: 'void', label: 'Void', count: counts.void || 0 },
  ];

  return (
    <div>
      <PageHeader title="Billing & invoices" subtitle="Every campaign invoice, payment status and your default payment method." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total paid" value={money(summary.paid)} icon={Wallet} tone="mint" hint="Campaign budgets charged to your card" />
        <StatCard label="Outstanding" value={money(summary.due)} icon={FileText} tone="amber" hint="Due once pending campaigns are approved" />
        <StatCard label="Voided invoices" value={money(summary.voided)} icon={Receipt} tone="slate" hint="From rejected, cancelled or draft campaigns" />
        <StatCard label="Invoices issued" value={invoices.length} icon={CreditCard} tone="brand" hint="Across all campaigns" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-8">
          <div className="flex flex-col gap-3 px-5 pb-4 pt-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
            <div><h2 className="font-display text-[17px] font-bold text-ink-900">Invoice history</h2><p className="mt-1 text-[12.5px] text-slate-500">Open any invoice for a full breakdown.</p></div>
            <div className="relative w-full xl:w-[230px]"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="field pl-10" placeholder="Search invoices…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          </div>
          <div className="border-t border-slate-100 px-5 py-3 sm:px-6"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>
          {filtered.length === 0 ? (
            <EmptyState icon={Receipt} title="No invoices here" text="Invoices are created automatically when you submit a campaign." />
          ) : (
            <div className="table-wrap border-t border-slate-100">
              <table className="table-base min-w-[700px]">
                <thead><tr><th>Invoice</th><th>Campaign</th><th>Issued</th><th className="text-right">Amount</th><th>Status</th><th className="text-right">Action</th></tr></thead>
                <tbody>
                  {filtered.map((i: any) => (
                    <tr key={i.id}>
                      <td><p className="font-mono text-[12px] font-semibold text-ink-900">{i.invoice_no}</p><p className="text-[11.5px] text-slate-400">{timeAgo(i.issued_at)}</p></td>
                      <td><p className="max-w-[220px] truncate text-[13px] font-semibold text-slate-800">{i.campaign_name || '—'}</p><p className="max-w-[220px] truncate text-[11.5px] text-slate-500">{i.description}</p></td>
                      <td className="whitespace-nowrap text-[12px]">{formatDate(i.issued_at, { month: 'short', day: 'numeric', year: 'numeric' })}<p className="text-[11px] text-slate-400">Due {formatDate(i.due_at, { month: 'short', day: 'numeric' })}</p></td>
                      <td className="text-right font-bold text-ink-900">{money(i.total)}</td>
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
            <h2 className="font-display text-[17px] font-bold text-ink-900">Payment method</h2>
            <p className="mt-1 text-[12.5px] text-slate-500">Used automatically for approved campaign budgets.</p>
            <div className="relative mt-5 overflow-hidden rounded-2xl bg-gradient-to-br from-ink-900 via-[#25235c] to-brand-600 p-5 text-white shadow-pop">
              <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10 blur-xl" />
              <div className="relative flex items-start justify-between"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15"><CreditCard className="h-[18px] w-[18px]" /></span><span className="font-display text-[18px] font-extrabold italic tracking-tight">VISA</span></div>
              <p className="relative mt-8 font-mono text-[17px] tracking-[0.18em]">•••• •••• •••• {payment_method.last4}</p>
              <div className="relative mt-4 flex items-end justify-between text-[11px]"><div><p className="uppercase tracking-wider text-white/50">Card holder</p><p className="mt-0.5 text-[12px] font-semibold">{payment_method.holder}</p></div><div className="text-right"><p className="uppercase tracking-wider text-white/50">Expires</p><p className="mt-0.5 text-[12px] font-semibold">{payment_method.expiry}</p></div></div>
            </div>
            <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-[11.5px] leading-relaxed text-slate-500">This is a demo payment method. No real charge is made. Connect a payment provider to charge cards and settle payouts in production.</p>
          </div>
          <div className="card p-5 sm:p-6">
            <h2 className="font-display text-[17px] font-bold text-ink-900">Billing profile</h2>
            <dl className="mt-4 space-y-3 text-[12.5px]">
              <div><dt className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Company</dt><dd className="mt-0.5 font-semibold text-ink-900">{profile?.company_name || '—'}</dd></div>
              <div><dt className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Billing email</dt><dd className="mt-0.5 font-medium text-slate-700">{profile?.billing_email || '—'}</dd></div>
              <div><dt className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Website</dt><dd className="mt-0.5 truncate font-medium text-slate-700">{profile?.website || '—'}</dd></div>
            </dl>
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
              <div><p className="font-display text-[22px] font-extrabold tracking-tight text-ink-900">adverra<span className="text-brand-400">.</span></p><p className="mt-1 text-[12px] text-slate-500">Adverra Network · billing@adverra.io</p></div>
              <div className="text-right"><p className="font-mono text-[12.5px] font-bold text-ink-900">{invoice.invoice_no}</p><div className="mt-1.5"><StatusBadge status={invoice.status} /></div></div>
            </div>
            <div className="grid gap-4 py-5 sm:grid-cols-2">
              <div><p className="section-label">Billed to</p><p className="mt-1.5 text-[14px] font-bold text-ink-900">{profile?.company_name || '—'}</p><p className="text-[12px] text-slate-500">{profile?.billing_email}</p></div>
              <div className="sm:text-right"><p className="section-label">Dates</p><p className="mt-1.5 text-[12.5px] text-slate-600">Issued {formatDate(invoice.issued_at)}</p><p className="text-[12.5px] text-slate-600">Due {formatDate(invoice.due_at)}</p>{invoice.paid_at && <p className="text-[12.5px] font-semibold text-emerald-600">Paid {formatDate(invoice.paid_at)}</p>}</div>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="grid grid-cols-[1fr_auto] gap-3 bg-slate-50 px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400"><span>Description</span><span>Amount</span></div>
              <div className="grid grid-cols-[1fr_auto] gap-3 px-4 py-4 text-[13px]"><span className="text-slate-700">{invoice.description}</span><span className="font-semibold text-ink-900">{money(invoice.amount)}</span></div>
            </div>
            <div className="ml-auto mt-4 w-full max-w-[240px] space-y-2 text-[13px]">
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
