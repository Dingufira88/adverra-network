import { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, Banknote, Clock, Info, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { AreaTrend } from '../../components/charts';
import { Badge, Button, EmptyState, Field, PageHeader, StatCard, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { dateTime, formatDate, money, timeAgo, titleCase } from '../../lib/utils';

const METHODS: Record<string, string> = { bank_transfer: 'Bank transfer', paypal: 'PayPal', wise: 'Wise', crypto: 'Crypto wallet' };

export default function PublisherEarnings() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('bank_transfer');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [requesting, setRequesting] = useState(false);

  const applyData = (d: any, resetAmount = true) => {
    setData(d);
    if (resetAmount) setAmount(d.wallet.available >= d.min_withdrawal ? String(d.wallet.available.toFixed(2)) : '');
    setMethod((m) => (d.payout_methods.includes(m) ? m : d.payout_methods[0] || 'bank_transfer'));
  };

  const load = useCallback(async () => {
    try { applyData(await api.get('/publisher/earnings')); }
    catch (e: any) { toast.error(e.message || 'Could not load earnings.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const requestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { setError('Enter the amount you want to withdraw.'); return; }
    if (value < data.min_withdrawal) { setError(`The minimum withdrawal is ${money(data.min_withdrawal, 0)}.`); return; }
    if (value > data.wallet.available + 0.001) { setError(`You can withdraw up to ${money(data.wallet.available)} right now.`); return; }
    if (details.trim().length < 4) { setError('Enter your payout account details so we know where to send the money.'); return; }
    setRequesting(true);
    try {
      const d = await api.post('/publisher/payouts', { amount: value, method, details: details.trim() });
      applyData(d, true);
      setDetails('');
      toast.success('Payout request submitted. Our team will review it shortly.');
    } catch (e: any) { setError(e.message || 'Could not request the payout.'); } finally { setRequesting(false); }
  };

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Earnings & payouts" subtitle="Track your ad revenue share and withdraw your available balance." />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card skeleton h-[136px]" />)}</div>
        <div className="card skeleton mt-5 h-[380px]" />
      </div>
    );
  }

  const { wallet, transactions, payouts, series, min_withdrawal, payout_methods, payout_schedule, publisher_share } = data;
  const canRequest = wallet.available >= min_withdrawal;

  return (
    <div>
      <PageHeader title="Earnings & payouts" subtitle="Track your ad revenue share and withdraw your available balance. Payouts are processed by the Adverra team." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Available balance" value={money(wallet.available)} icon={Wallet} tone="mint" hint={`Minimum withdrawal ${money(min_withdrawal, 0)}`} />
        <StatCard label="Total earned" value={money(wallet.totalEarned)} icon={Banknote} tone="brand" hint={`You keep ${publisher_share}% of billable ad delivery`} />
        <StatCard label="Pending payout" value={money(wallet.pendingPayout)} icon={Clock} tone="amber" hint="Requests waiting for admin approval" />
        <StatCard label="Paid out" value={money(wallet.paidOut)} icon={ArrowDownToLine} tone="sky" hint={`Payout schedule: ${payout_schedule}`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-[17px] font-bold text-ink-900">Revenue over time</h2><p className="mt-1 text-[12.5px] text-slate-500">Your share of ad revenue across all verified properties over the last 30 days.</p></div><Badge tone="slate">Last 30 days</Badge></div>
          <AreaTrend data={series} height={268} series={[{ key: 'revenue', label: 'Publisher earnings', color: '#14b8a6', kind: 'money' }]} showLegend={false} />
        </div>

        <div className="card p-5 sm:p-6 lg:col-span-4">
          <h2 className="font-display text-[17px] font-bold text-ink-900">Request a payout</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">Move your available balance to your preferred payout method.</p>
          {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">{error}</div>}
          {!canRequest && <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-[12px] leading-relaxed text-amber-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>You need at least {money(min_withdrawal, 0)} available to request a payout. You currently have {money(wallet.available)}.</span></div>}
          <form onSubmit={requestPayout} className="mt-4 space-y-4">
            <Field label="Amount (USD)">
              <div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">$</span><input type="number" min={min_withdrawal} step="0.01" className="field pl-7 pr-14 disabled:bg-slate-50" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={!canRequest} /><button type="button" onClick={() => setAmount(String(wallet.available.toFixed(2)))} disabled={!canRequest} className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-brand-600 disabled:text-slate-300">MAX</button></div>
            </Field>
            <Field label="Payout method">
              <select className="field" value={method} onChange={(e) => setMethod(e.target.value)} disabled={!canRequest}>{payout_methods.map((m: string) => <option key={m} value={m}>{METHODS[m] || titleCase(m)}</option>)}</select>
            </Field>
            <Field label="Payout account details" hint={method === 'bank_transfer' ? 'Account holder name, bank name and account number.' : method === 'paypal' ? 'Your PayPal email address.' : method === 'wise' ? 'Email or account details linked to Wise.' : 'Wallet address and network.'}>
              <textarea className="field min-h-[74px]" rows={2} placeholder="Where should we send your money?" value={details} onChange={(e) => setDetails(e.target.value)} disabled={!canRequest} />
            </Field>
            <Button type="submit" loading={requesting} disabled={!canRequest} className="w-full" size="lg" icon={<ArrowDownToLine className="h-4 w-4" />}>Request payout</Button>
          </form>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-400">The amount is reserved from your available balance as soon as you request it. If the request is rejected, it returns to your balance.</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-7">
          <div className="px-5 pb-4 pt-5 sm:px-6"><h2 className="font-display text-[17px] font-bold text-ink-900">Revenue ledger</h2><p className="mt-1 text-[12.5px] text-slate-500">Every revenue share credit to your account, including live ad delivery.</p></div>
          {transactions.length === 0 ? <EmptyState icon={Banknote} title="No earnings yet" text="Once your placements serve ads, revenue will appear here." /> : (
            <div className="table-wrap">
              <table className="table-base min-w-[620px]">
                <thead><tr><th>Date</th><th>Description</th><th>Reference</th><th className="text-right">Amount</th></tr></thead>
                <tbody>
                  {transactions.map((t: any) => (
                    <tr key={t.id}>
                      <td className="whitespace-nowrap text-[12px]"><p className="font-medium text-slate-700">{formatDate(t.created_at, { month: 'short', day: 'numeric', year: 'numeric' })}</p><p className="text-[11px] text-slate-400">{timeAgo(t.created_at)}</p></td>
                      <td><p className="max-w-[240px] truncate text-[12.5px] font-semibold text-slate-800">{t.description}</p><p className="text-[11px] text-slate-400">{titleCase(t.type)}</p></td>
                      <td><span className="font-mono text-[11.5px] text-slate-500">{t.reference || '—'}</span></td>
                      <td className="text-right"><p className="text-[13px] font-bold text-emerald-600">+{money(t.amount)}</p><StatusBadge status={t.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card overflow-hidden lg:col-span-5">
          <div className="px-5 pb-4 pt-5 sm:px-6"><h2 className="font-display text-[17px] font-bold text-ink-900">Payout history</h2><p className="mt-1 text-[12.5px] text-slate-500">Withdrawal requests and their current status.</p></div>
          {payouts.length === 0 ? <EmptyState icon={ArrowDownToLine} title="No payout requests yet" text="Use the form above to withdraw your available balance." /> : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {payouts.map((p: any) => (
                <div key={p.id} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"><ArrowDownToLine className="h-[18px] w-[18px]" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[14px] font-bold text-ink-900">{money(p.amount)}</p><StatusBadge status={p.status} /></div>
                    <p className="mt-1 text-[12px] text-slate-500">{METHODS[p.method] || titleCase(p.method)} · {p.details}</p>
                    <p className="mt-1 text-[11px] text-slate-400">Requested {dateTime(p.requested_at)}{p.processed_at ? ` · processed ${timeAgo(p.processed_at)}` : ''}</p>
                    {p.note && <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">{p.note}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
