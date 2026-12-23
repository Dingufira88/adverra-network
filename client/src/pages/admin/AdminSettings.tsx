import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, DollarSign, Landmark, LifeBuoy, RefreshCw, Save, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button, PageHeader, ProgressBar, cn } from '../../components/ui';
import { api } from '../../lib/api';
import { money } from '../../lib/utils';

const PAYOUT_METHODS = [
  { value: 'bank_transfer', label: 'Bank transfer', desc: '1–3 business days' },
  { value: 'paypal', label: 'PayPal', desc: 'Usually within minutes' },
  { value: 'wise', label: 'Wise', desc: '1–2 business days' },
  { value: 'crypto', label: 'Crypto wallet', desc: 'USDC / USDT on supported chains' },
];

export default function AdminSettings() {
  const [form, setForm] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.get('/admin/settings');
      setForm(d.settings);
    } catch (e: any) { toast.error(e.message || 'Could not load settings.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));
  const toggleMethod = (method: string) => setForm((f: any) => {
    const has = f.payout_methods.includes(method);
    if (has && f.payout_methods.length === 1) { toast.error('Keep at least one payout method enabled.'); return f; }
    return { ...f, payout_methods: has ? f.payout_methods.filter((m: string) => m !== method) : [...f.payout_methods, method] };
  });

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        publisher_share: Number(form.publisher_share),
        creator_share: Number(form.creator_share),
        min_withdrawal: Number(form.min_withdrawal),
        fraud_click_threshold: Number(form.fraud_click_threshold),
        fraud_ctr_threshold: Number(form.fraud_ctr_threshold),
      };
      const d = await api.put('/admin/settings', payload);
      setForm(d.settings);
      toast.success('Settings saved. New rules apply immediately.');
    } catch (err: any) { toast.error(err.message || 'Could not save settings.'); }
    finally { setSaving(false); }
  };

  if (loading || !form) {
    return (
      <div>
        <PageHeader title="Platform settings" subtitle="Configure revenue shares, payouts, fraud rules and review policies for the whole network." />
        <div className="card skeleton h-[420px]" />
      </div>
    );
  }

  const pubShare = Math.max(0, Math.min(95, Number(form.publisher_share) || 0));
  const creShare = Math.max(0, Math.min(95, Number(form.creator_share) || 0));

  return (
    <form onSubmit={save}>
      <PageHeader
        title="Platform settings"
        subtitle="Configure revenue shares, payouts, fraud rules and review policies for the whole network."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={load} icon={<RefreshCw className="h-4 w-4" />}>Discard changes</Button>
            <Button type="submit" loading={saving} icon={<Save className="h-4 w-4" />}>Save changes</Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Wallet className="h-5 w-5" /></span>
              <div><h2 className="font-display text-[17px] font-bold text-ink-900">Monetization & revenue sharing</h2><p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">Set how much publishers and creators keep. The platform keeps the remainder of each billable event.</p></div>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="label">Publisher revenue share</label>
                <div className="relative"><input type="number" min={0} max={95} step="0.5" className="field pr-9" value={form.publisher_share} onChange={(e) => set('publisher_share', e.target.value)} /><span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">%</span></div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">Paid on every billable impression, click or conversion. Default 70%.</p>
              </div>
              <div>
                <label className="label">Creator revenue share</label>
                <div className="relative"><input type="number" min={0} max={95} step="0.5" className="field pr-9" value={form.creator_share} onChange={(e) => set('creator_share', e.target.value)} /><span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">%</span></div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">Paid to creators when a brand approves sponsored content. Default 80%.</p>
              </div>
              <div>
                <label className="label">Minimum withdrawal</label>
                <div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">$</span><input type="number" min={0} step="1" className="field pl-7" value={form.min_withdrawal} onChange={(e) => set('min_withdrawal', e.target.value)} /></div>
                <p className="mt-1.5 text-[11.5px] text-slate-500">Creators and publishers cannot request less than this amount.</p>
              </div>
              <div>
                <label className="label">Payout schedule</label>
                <select className="field" value={form.payout_schedule} onChange={(e) => set('payout_schedule', e.target.value)}>
                  {['Net-7', 'Net-15', 'Net-30', 'Weekly', 'Manual'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <p className="mt-1.5 text-[11.5px] text-slate-500">Shown to partners on their earnings page.</p>
              </div>
            </div>
            <div className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-[12px] font-semibold text-slate-600"><span>Publisher split on $100 of ad delivery</span><span>{pubShare}% / {100 - pubShare}%</span></div>
              <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${pubShare}%` }} /><div className="h-full bg-brand-400 transition-all" style={{ width: `${100 - pubShare}%` }} /></div>
              <div className="mt-2 flex justify-between text-[11px] text-slate-500"><span>Publisher {money(pubShare)}</span><span>Platform {money(100 - pubShare)}</span></div>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><Landmark className="h-5 w-5" /></span>
              <div><h2 className="font-display text-[17px] font-bold text-ink-900">Payout methods</h2><p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">Choose which withdrawal methods creators and publishers can use.</p></div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {PAYOUT_METHODS.map((m) => {
                const on = form.payout_methods.includes(m.value);
                return (
                  <button type="button" key={m.value} onClick={() => toggleMethod(m.value)} className={cn('flex items-center gap-3 rounded-2xl border p-4 text-left transition-all', on ? 'border-brand-300 bg-brand-50/50 ring-4 ring-brand-500/5' : 'border-slate-200 bg-white hover:border-slate-300')}>
                    <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-md border transition', on ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300 bg-white')}>{on && <Check className="h-3.5 w-3.5" />}</span>
                    <span><span className="block text-[13px] font-bold text-ink-900">{m.label}</span><span className="mt-0.5 block text-[11.5px] text-slate-500">{m.desc}</span></span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600"><ShieldCheck className="h-5 w-5" /></span>
              <div><h2 className="font-display text-[17px] font-bold text-ink-900">Fraud detection thresholds</h2><p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">The fraud engine blocks billable events and opens alerts when traffic crosses these limits.</p></div>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="label">Click velocity limit</label>
                <div className="relative"><input type="number" min={1} max={100} className="field pr-28" value={form.fraud_click_threshold} onChange={(e) => set('fraud_click_threshold', e.target.value)} /><span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[11.5px] font-semibold text-slate-400">clicks / IP / 5 min</span></div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">Clicks above this limit from one IP are blocked from billing, and a high-severity alert is opened.</p>
              </div>
              <div>
                <label className="label">CTR anomaly threshold</label>
                <div className="relative"><input type="number" min={1} max={100} className="field pr-24" value={form.fraud_ctr_threshold} onChange={(e) => set('fraud_ctr_threshold', e.target.value)} /><span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[11.5px] font-semibold text-slate-400">% over 5 min</span></div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">If short-window CTR passes this limit, an engagement anomaly alert is created for review.</p>
              </div>
            </div>
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200/70 bg-amber-50/60 px-4 py-3 text-[12px] leading-relaxed text-amber-900">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" /><span>A duplicate click from the same IP on the same campaign within 30 seconds is always flagged, regardless of these limits.</span>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600"><Sparkles className="h-5 w-5" /></span>
              <div><h2 className="font-display text-[17px] font-bold text-ink-900">Campaign review & platform details</h2><p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">Control whether new campaigns need a manual review before delivery.</p></div>
            </div>
            <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
              <div><p className="text-[13px] font-bold text-ink-900">Require admin review for new campaigns</p><p className="mt-1 text-[12px] leading-relaxed text-slate-500">When on, submitted campaigns wait in the approval queue and invoices stay due until approved. When off, campaigns go live immediately and invoices are charged automatically.</p></div>
              <button type="button" role="switch" aria-checked={form.require_campaign_review} onClick={() => set('require_campaign_review', !form.require_campaign_review)} className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', form.require_campaign_review ? 'bg-brand-500' : 'bg-slate-300')}>
                <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform', form.require_campaign_review ? 'translate-x-6' : 'translate-x-1')} />
              </button>
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div><label className="label">Platform name</label><input className="field" value={form.platform_name} onChange={(e) => set('platform_name', e.target.value)} maxLength={40} /><p className="mt-1.5 text-[11.5px] text-slate-500">Displayed across the network and in embeds.</p></div>
              <div><label className="label">Support email</label><input type="email" className="field" value={form.support_email} onChange={(e) => set('support_email', e.target.value)} /><p className="mt-1.5 text-[11.5px] text-slate-500">Where partners are told to write for help.</p></div>
            </div>
          </section>
        </div>

        <div className="space-y-5 lg:col-span-4">
          <div className="card sticky top-[92px] p-5 sm:p-6">
            <h2 className="font-display text-[17px] font-bold text-ink-900">Live preview</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">See how the current shares split a typical payment before you save.</p>
            <div className="mt-5 rounded-2xl bg-ink-900 p-5 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">$100.00 in ad delivery</p>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-[13px]"><span className="text-slate-300">Publisher keeps</span><span className="font-display text-[18px] font-extrabold">{money(pubShare)}</span></div>
                <ProgressBar value={pubShare} tone="mint" />
                <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[13px]"><span className="text-slate-300">Platform retains</span><span className="font-display text-[18px] font-extrabold">{money(100 - pubShare)}</span></div>
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">$500.00 creator deal</p>
              <div className="mt-3 flex items-center justify-between text-[13px]"><span className="text-slate-600">Creator receives</span><span className="font-display text-[18px] font-extrabold text-ink-900">{money(500 * creShare / 100)}</span></div>
              <div className="mt-2 flex items-center justify-between text-[13px]"><span className="text-slate-600">Platform retains</span><span className="font-semibold text-slate-700">{money(500 * (100 - creShare) / 100)}</span></div>
            </div>
            <Button type="submit" size="lg" loading={saving} icon={<Save className="h-4 w-4" />} className="mt-5 w-full">Save changes</Button>
            <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 text-[12px] leading-relaxed text-slate-500">
              <p className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> New billable events use the saved shares immediately.</p>
              <p className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> Pending payout requests are not changed automatically.</p>
              <p className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> Fraud thresholds apply to the next tracked click or impression.</p>
            </div>
            <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-brand-50/70 px-4 py-3 text-[11.5px] leading-relaxed text-brand-800">
              <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0" /><span>Support email shown to partners: <strong>{form.support_email}</strong></span>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
