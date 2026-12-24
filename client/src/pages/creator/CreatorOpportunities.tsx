import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Check, Compass, Info, MapPin, Send, Sparkles, Users } from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Badge, Button, EmptyState, Field, Modal, PageHeader } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, countryName, daysLeft, formatDate, money, platformLabel } from '../../lib/utils';

export default function CreatorOpportunities() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<any | null>(null);
  const [accountId, setAccountId] = useState('');
  const [pitch, setPitch] = useState('');
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api.get('/creator/opportunities')); }
    catch (e: any) { toast.error(e.message || 'Could not load opportunities.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const openApply = (o: any) => { setTarget(o); setAccountId(String(o.eligible_accounts[0]?.id || '')); setPitch(''); setError(''); };

  const apply = async () => {
    if (!target) return;
    setError('');
    if (pitch.trim().length < 10) { setError('Tell the brand a little about your content idea (at least 10 characters).'); return; }
    if (!accountId) { setError('Choose the verified account you will publish on.'); return; }
    setApplying(true);
    try {
      await api.post(`/creator/opportunities/${target.id}/apply`, { social_account_id: Number(accountId), pitch: pitch.trim() });
      toast.success(`Application sent to ${target.advertiser_company}. Track it in My deals.`);
      setTarget(null);
      await load();
    } catch (e: any) { setError(e.message || 'Could not send your application.'); } finally { setApplying(false); }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Opportunities" subtitle="Paid brand collaborations that match your verified social accounts." />
        <div className="grid gap-5 lg:grid-cols-2">{[0, 1].map((i) => <div key={i} className="card skeleton h-[420px]" />)}</div>
      </div>
    );
  }

  const { opportunities, verified_platforms } = data;
  const hasVerified = verified_platforms.length > 0;

  return (
    <div>
      <PageHeader
        title="Opportunities"
        subtitle="Paid brand collaborations that match your verified social accounts. Apply once, then track everything in My deals."
        actions={<Link to="/creator/sponsorships"><Button variant="secondary" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">My deals</span></Button></Link>}
      />

      {!hasVerified && (
        <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-amber-600"><Sparkles className="h-5 w-5" /></span><div><p className="text-[13.5px] font-bold text-ink-900">Verify a social account to unlock brand deals.</p><p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">You need at least one verified account before you can apply. It only takes a minute to connect one.</p></div></div>
          <Link to="/creator/accounts"><Button variant="dark" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Connect account</span></Button></Link>
        </div>
      )}

      {opportunities.length === 0 ? (
        <div className="card"><EmptyState icon={Compass} title="No open opportunities right now" text={hasVerified ? 'New fixed-fee collaborations appear here as soon as a brand launches a campaign that matches your verified platforms and niche.' : 'Once a social account is verified, matching brand collaborations will appear here.'} action={<Link to="/creator/accounts"><Button variant="secondary">Manage social accounts</Button></Link>} /></div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {opportunities.map((o: any) => {
            const left = daysLeft(o.end_date);
            return (
              <div key={o.id} className="card flex flex-col overflow-hidden">
                <div className="relative h-44 w-full overflow-hidden bg-slate-100 sm:h-48">
                  {o.creative_url ? <img src={o.creative_url} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-gradient-to-br from-brand-100 to-pink-100 text-brand-500"><Sparkles className="h-8 w-8" /></div>}
                  <div className="absolute left-4 top-4 flex gap-2"><Badge tone="violet" className="bg-white/95 shadow-sm">Fixed creator deal</Badge><Badge tone="slate" className="bg-white/95 shadow-sm">{o.category}</Badge></div>
                  <div className="absolute bottom-4 right-4 rounded-xl bg-ink-950/75 px-3 py-2 text-right text-white backdrop-blur"><p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">You earn</p><p className="font-display text-[20px] font-extrabold leading-tight">{money(o.your_share, 0)}</p></div>
                </div>
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-brand-600">{o.advertiser_company}</p>
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-slate-500"><Calendar className="h-3.5 w-3.5" /> {left === 0 ? 'Ends today' : `${left} ${left === 1 ? 'day' : 'days'} left`}</span>
                  </div>
                  <h2 className="mt-1.5 font-display text-[21px] font-extrabold leading-tight tracking-tight text-ink-900">{o.name}</h2>
                  <p className="mt-2 text-[13px] font-semibold text-slate-700">{o.headline}</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">{o.description}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {o.platforms.map((p: string) => <span key={p} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600"><PlatformIcon platform={p} size="sm" className="h-4 w-4 rounded-md" />{platformLabel(p, true)}</span>)}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-slate-500">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {o.countries.map((c: string) => countryName(c)).slice(0, 3).join(', ')}{o.countries.length > 3 ? ` +${o.countries.length - 3}` : ''}</span>
                    <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {o.spots_left} of {o.creator_slots} {o.spots_left === 1 ? 'spot' : 'spots'} left</span>
                  </div>

                  <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div><p className="text-[11.5px] text-slate-500">Deal fee {money(o.deal_value, 0)} · you keep {Math.round((o.your_share / o.deal_value) * 100)}%</p><p className="text-[10.5px] text-slate-400">Paid after the brand approves your content · ends {formatDate(o.end_date, { month: 'short', day: 'numeric' })}</p></div>
                    <Button className="w-full sm:w-auto" onClick={() => openApply(o)} icon={<Send className="h-3.5 w-3.5" />}>Apply now</Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={`Apply to ${target?.name || 'this campaign'}`}
        subtitle={target ? `${target.advertiser_company} · you earn ${money(target.your_share, 0)} per approved post` : ''}
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button><Button loading={applying} onClick={apply} icon={<Send className="h-4 w-4" />}>Send application</Button></>}
      >
        {target && (
          <div className="space-y-4">
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{error}</div>}
            <div className="rounded-2xl bg-slate-50 p-4 text-[12.5px] leading-relaxed text-slate-600"><span className="font-bold text-ink-900">The brief:</span> {target.description}</div>
            <Field label="Publish on which verified account?">
              <div className="space-y-2">
                {target.eligible_accounts.map((a: any) => (
                  <button type="button" key={a.id} onClick={() => setAccountId(String(a.id))} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${accountId === String(a.id) ? 'border-brand-400 bg-brand-50/60 ring-4 ring-brand-500/10' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                    <PlatformIcon platform={a.platform} />
                    <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold text-ink-900">{platformLabel(a.platform, true)} · {a.handle}</span><span className="block text-[11.5px] text-slate-500">{compact(a.followers)} followers</span></span>
                    <span className={`grid h-5 w-5 place-items-center rounded-full border ${accountId === String(a.id) ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300'}`}>{accountId === String(a.id) && <Check className="h-3 w-3" />}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Your content idea" hint="A short pitch helps the brand accept you faster. Mention the format, hook and how you will feature the product.">
              <textarea className="field" rows={4} placeholder="e.g. I'll create a 30-second reel showing my morning routine, with the product as the hero moment and a clear discount code for my audience…" value={pitch} onChange={(e) => setPitch(e.target.value)} maxLength={600} />
            </Field>
            <div className="flex items-start gap-2.5 rounded-xl bg-brand-50/70 px-4 py-3 text-[12px] leading-relaxed text-brand-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>Applying is free. If the brand accepts, you will publish one sponsored post on the selected account and submit the link. You are paid {money(target.your_share, 0)} after approval.</span></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
