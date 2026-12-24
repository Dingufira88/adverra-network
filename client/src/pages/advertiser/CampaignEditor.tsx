import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Calendar, Check, Eye, Image as ImageIcon, Info, Megaphone, MousePointerClick, Play, Save, Send, Smartphone, Sparkles, Target, Users } from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Badge, Button, PageHeader, StatusBadge, cn } from '../../components/ui';
import { api } from '../../lib/api';
import { CATEGORIES, COUNTRIES, INTERESTS, LANGUAGES, OBJECTIVES, PLATFORMS, PRICING_MODELS, money, objectiveLabel, pricingLabel } from '../../lib/utils';

const OBJECTIVE_ICONS: Record<string, any> = { views: Eye, clicks: MousePointerClick, conversions: Target, app_installs: Smartphone, brand_awareness: Sparkles };
const PRICING_ICONS: Record<string, any> = { CPM: Eye, CPC: MousePointerClick, CPA: Target, fixed: Users };
const SOCIAL = ['facebook', 'instagram', 'youtube', 'tiktok', 'x', 'snapchat', 'other'];
const CTAS = ['Learn more', 'Shop now', 'Start free', 'Get the app', 'Sign up', 'Book now'];
const SAMPLES = [
  { name: 'NovaFlow', url: '/creatives/novaflow.svg' }, { name: 'NovaFlow offer', url: '/creatives/novaflow-retarget.svg' },
  { name: 'NovaFlow brand', url: '/creatives/novaflow-brand.svg' }, { name: 'NovaFlow creators', url: '/creatives/novaflow-collab.svg' },
  { name: 'Lumo Glow', url: '/creatives/lumo.svg' }, { name: 'Lumo creators', url: '/creatives/lumo-collab.svg' },
  { name: 'Lumo Summer', url: '/creatives/lumo-summer.svg' }, { name: 'Lumo Spring', url: '/creatives/lumo-spring.svg' },
  { name: 'Orbit Summer', url: '/creatives/orbit.svg' }, { name: 'Orbit app', url: '/creatives/orbit-app.svg' },
  { name: 'Orbit city', url: '/creatives/orbit-city.svg' },
];

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function round2(n: number) { return Math.round((n + Number.EPSILON) * 100) / 100; }
function emptyForm() {
  return {
    name: '', objective: 'clicks', pricing_model: 'CPC', bid: '0.75', budget_total: '1500', budget_daily: '150', creator_slots: '4',
    start_date: dateOffset(0), end_date: dateOffset(14), headline: '', description: '', cta: 'Learn more', destination_url: 'https://',
    creative_url: '', creative_type: 'image', category: 'Technology', target_countries: ['US'], target_age_min: 18, target_age_max: 65,
    target_interests: ['Technology'], target_languages: ['English'], target_platforms: ['website'],
  };
}

function Section({ step, title, desc, children }: { step: string; title: string; desc: string; children: any }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-start gap-3.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-50 text-[12px] font-extrabold text-brand-600">{step}</span>
        <div><h2 className="font-display text-[17px] font-bold text-ink-900">{title}</h2><p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{desc}</p></div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function CampaignEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;
  const [form, setForm] = useState<any>(emptyForm);
  const [originalStatus, setOriginalStatus] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState<'submit' | 'draft' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    api.get(`/advertiser/campaigns/${id}`)
      .then((d) => {
        if (!active) return;
        const c = d.campaign;
        setOriginalStatus(c.status);
        setRejectionReason(c.rejection_reason || '');
        setForm({
          name: c.name, objective: c.objective, pricing_model: c.pricing_model, bid: String(c.bid), budget_total: String(c.budget_total), budget_daily: String(c.budget_daily),
          creator_slots: String(c.creator_slots || 4), start_date: c.start_date, end_date: c.end_date, headline: c.headline, description: c.description,
          cta: c.cta || 'Learn more', destination_url: c.destination_url, creative_url: c.creative_url || '', creative_type: c.creative_type || 'image',
          category: c.category || 'Technology', target_countries: c.target_countries || [], target_age_min: c.target_age_min, target_age_max: c.target_age_max,
          target_interests: c.target_interests || [], target_languages: c.target_languages || [], target_platforms: c.target_platforms || [],
        });
      })
      .catch((e: any) => { toast.error(e.message || 'Could not load this campaign.'); navigate('/advertiser/campaigns'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, isEdit, navigate]);

  const set = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));
  const isFixed = form.pricing_model === 'fixed';
  const isLocked = isEdit && ['completed', 'cancelled'].includes(originalStatus);
  const bidNum = Number(form.bid) || 0;
  const slotsNum = Math.max(1, Math.round(Number(form.creator_slots) || 1));
  const fixedTotal = round2(bidNum * slotsNum);

  const toggleIn = (key: string, value: string) => setForm((f: any) => {
    const list: string[] = f[key] || [];
    return { ...f, [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] };
  });

  const choosePricing = (value: string) => setForm((f: any) => {
    const next = { ...f, pricing_model: value };
    if (value === 'fixed' && !(f.target_platforms || []).some((p: string) => SOCIAL.includes(p))) next.target_platforms = [...f.target_platforms, 'instagram'];
    return next;
  });

  const duration = useMemo(() => {
    if (!form.start_date || !form.end_date) return 0;
    const a = new Date(`${form.start_date}T00:00:00Z`).getTime();
    const b = new Date(`${form.end_date}T00:00:00Z`).getTime();
    return Math.max(0, Math.round((b - a) / 86400000) + 1);
  }, [form.start_date, form.end_date]);

  const bidLabel = isFixed ? 'Fee per approved post' : form.pricing_model === 'CPM' ? 'Bid per 1,000 impressions' : form.pricing_model === 'CPC' ? 'Bid per click' : 'Payout per conversion or install';

  function validate(): string | null {
    if (form.name.trim().length < 3) return 'Give your campaign a name with at least 3 characters.';
    if (!(bidNum > 0)) return 'Enter a valid bid or rate.';
    if (isFixed) {
      if (!Number.isInteger(Number(form.creator_slots)) || Number(form.creator_slots) < 1 || Number(form.creator_slots) > 100) return 'Creator slots must be a whole number between 1 and 100.';
    } else {
      const total = Number(form.budget_total), daily = Number(form.budget_daily);
      if (!Number.isFinite(total) || total < 10) return 'Total budget must be at least $10.';
      if (!Number.isFinite(daily) || daily < 1) return 'Daily budget must be at least $1.';
      if (daily > total) return 'Daily budget cannot be more than the total budget.';
    }
    if (!form.start_date || !form.end_date) return 'Choose a start date and an end date.';
    if (form.end_date < form.start_date) return 'The end date must be on or after the start date.';
    if (form.headline.trim().length < 3) return 'Write an ad headline with at least 3 characters.';
    if (form.description.trim().length < 10) return 'Write an ad description with at least 10 characters.';
    if (!/^https?:\/\/.+/.test(form.destination_url.trim())) return 'Enter a destination URL starting with http:// or https://.';
    if (form.creative_url && !/^https?:\/\/.+/.test(form.creative_url) && !form.creative_url.startsWith('/')) return 'Creative URL must start with https:// or /.';
    if (!form.target_platforms.length) return 'Choose at least one advertising platform.';
    if (isFixed && !form.target_platforms.some((p: string) => SOCIAL.includes(p))) return 'Creator deals need at least one social platform.';
    if (!form.target_countries.length) return 'Choose at least one target country.';
    if (Number(form.target_age_min) > Number(form.target_age_max)) return 'Minimum age cannot be higher than maximum age.';
    if (!form.target_languages.length) return 'Choose at least one language.';
    return null;
  }

  const submit = async (draft: boolean) => {
    const err = validate();
    if (err) { setError(err); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    setError('');
    setSaving(draft ? 'draft' : 'submit');
    const payload = {
      ...form, name: form.name.trim(), headline: form.headline.trim(), description: form.description.trim(), destination_url: form.destination_url.trim(), creative_url: form.creative_url.trim(),
      bid: bidNum, budget_total: isFixed ? fixedTotal : Number(form.budget_total), budget_daily: isFixed ? fixedTotal : Number(form.budget_daily),
      creator_slots: isFixed ? Number(form.creator_slots) : 0, target_age_min: Number(form.target_age_min), target_age_max: Number(form.target_age_max), save_as_draft: draft,
    };
    try {
      if (isEdit) {
        const d = await api.put(`/advertiser/campaigns/${id}`, payload);
        toast.success(d.campaign?.status === 'pending_review' && ['draft', 'rejected'].includes(originalStatus) ? 'Campaign submitted for review.' : 'Campaign updated.');
      } else {
        const d = await api.post('/advertiser/campaigns', payload);
        toast.success(draft ? 'Draft saved. You can finish and submit it later.' : d.campaign?.status === 'active' ? 'Campaign created and is now live.' : 'Campaign submitted for review.');
      }
      navigate('/advertiser/campaigns');
    } catch (e: any) {
      setError(e.message || 'Could not save the campaign.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally { setSaving(null); }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Edit campaign" subtitle="Loading campaign settings…" />
        <div className="card skeleton h-[520px]" />
      </div>
    );
  }

  if (isLocked) {
    return (
      <div>
        <PageHeader title="Edit campaign" subtitle="This campaign can no longer be changed." />
        <div className="card p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Megaphone className="h-6 w-6" /></span>
          <h2 className="mt-4 font-display text-[18px] font-bold text-ink-900">This campaign is {originalStatus}.</h2>
          <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-slate-500">Completed and cancelled campaigns are read-only. Duplicate it as a new campaign if you want to run something similar again.</p>
          <div className="mt-5 flex justify-center gap-2"><Link to="/advertiser/campaigns"><Button variant="secondary">Back to campaigns</Button></Link><Link to="/advertiser/campaigns/new"><Button>Create a new campaign</Button></Link></div>
        </div>
      </div>
    );
  }

  const submitLabel = isEdit ? (['active', 'paused', 'pending_review'].includes(originalStatus) ? 'Save changes' : 'Save & submit for review') : 'Submit for review';
  const hasImage = !!form.creative_url && form.creative_type !== 'text';
  const isVideo = form.creative_type === 'video';

  return (
    <div>
      <Link to="/advertiser/campaigns" className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-brand-600"><ArrowLeft className="h-3.5 w-3.5" /> Back to campaigns</Link>
      <PageHeader
        title={isEdit ? 'Edit campaign' : 'Create a campaign'}
        subtitle={isEdit ? 'Update your creative, targeting, schedule or budget. Changes apply as soon as you save.' : 'Build your campaign once, then let the network match it to websites, apps and creators that fit your audience.'}
        actions={isEdit && originalStatus ? <StatusBadge status={originalStatus} /> : undefined}
      />

      {error && <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-[13px] font-medium text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span></div>}
      {isEdit && originalStatus === 'rejected' && rejectionReason && <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[13px] leading-relaxed text-amber-900"><strong>Why it was rejected:</strong> {rejectionReason} <span className="block text-[12px] text-amber-700">Fix the issue, then save to resubmit for review.</span></div>}
      {isEdit && originalStatus === 'active' && <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3.5 text-[13px] text-sky-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>This campaign is live. Saving changes updates it immediately.</span></div>}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          {/* STEP 1 */}
          <Section step="1" title="Campaign basics" desc="Choose what you want to achieve and how you want to pay.">
            <div>
              <label className="label">Campaign name</label>
              <input className="field" placeholder="e.g. Spring launch — US & Canada" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={100} />
              <p className="mt-1.5 text-[11.5px] text-slate-400">Only you and the Adverra team see this name.</p>
            </div>

            <div className="mt-5">
              <label className="label">Objective</label>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {OBJECTIVES.map((o) => {
                  const Icon = OBJECTIVE_ICONS[o.value] || Target;
                  const active = form.objective === o.value;
                  return (
                    <button type="button" key={o.value} onClick={() => set('objective', o.value)} className={cn('rounded-2xl border p-3.5 text-left transition-all', active ? 'border-brand-400 bg-brand-50/60 ring-4 ring-brand-500/10' : 'border-slate-200 bg-white hover:border-slate-300')}>
                      <div className="flex items-center justify-between"><span className={cn('grid h-8 w-8 place-items-center rounded-xl', active ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-500')}><Icon className="h-4 w-4" /></span>{active && <Check className="h-4 w-4 text-brand-600" />}</div>
                      <p className="mt-2.5 text-[13px] font-bold text-ink-900">{o.label}</p>
                      <p className="mt-0.5 text-[11.5px] leading-snug text-slate-500">{o.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <label className="label">Pricing model</label>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {PRICING_MODELS.map((p) => {
                  const Icon = PRICING_ICONS[p.value] || Target;
                  const active = form.pricing_model === p.value;
                  return (
                    <button type="button" key={p.value} onClick={() => choosePricing(p.value)} className={cn('flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all', active ? 'border-brand-400 bg-brand-50/60 ring-4 ring-brand-500/10' : 'border-slate-200 bg-white hover:border-slate-300')}>
                      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-xl', active ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-500')}><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="text-[13px] font-bold text-ink-900">{p.label}</span>{active && <Check className="h-4 w-4 text-brand-600" />}</span><span className="mt-0.5 block text-[11.5px] leading-snug text-slate-500">{p.desc}</span></span>
                    </button>
                  );
                })}
              </div>
              {isFixed && <p className="mt-2.5 rounded-xl bg-pink-50/70 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-pink-700">Creator deals are priced per approved post. Creators apply from their Opportunities page and you approve the content before any payment is released.</p>}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="label">{bidLabel}</label>
                <div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">$</span><input type="number" min="0" step="0.01" className="field pl-7" value={form.bid} onChange={(e) => set('bid', e.target.value)} /></div>
              </div>
              {isFixed ? (
                <>
                  <div><label className="label">Creator slots</label><input type="number" min="1" max="100" step="1" className="field" value={form.creator_slots} onChange={(e) => set('creator_slots', e.target.value)} /><p className="mt-1.5 text-[11.5px] text-slate-400">How many creators you want to work with.</p></div>
                  <div><label className="label">Total budget</label><div className="flex h-[42px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-ink-900">{money(fixedTotal)}</div><p className="mt-1.5 text-[11.5px] text-slate-400">Fee per post × creator slots.</p></div>
                </>
              ) : (
                <>
                  <div><label className="label">Total budget</label><div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">$</span><input type="number" min="10" step="10" className="field pl-7" value={form.budget_total} onChange={(e) => set('budget_total', e.target.value)} /></div><p className="mt-1.5 text-[11.5px] text-slate-400">Minimum $10. Delivery stops when this is spent.</p></div>
                  <div><label className="label">Daily budget</label><div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">$</span><input type="number" min="1" step="5" className="field pl-7" value={form.budget_daily} onChange={(e) => set('budget_daily', e.target.value)} /></div><p className="mt-1.5 text-[11.5px] text-slate-400">Maximum spend per day.</p></div>
                </>
              )}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div><label className="label">Start date</label><div className="relative"><Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="date" className="field pl-10" value={form.start_date} onChange={(e) => set('start_date', e.target.value)} /></div></div>
              <div><label className="label">End date</label><div className="relative"><Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="date" className="field pl-10" value={form.end_date} onChange={(e) => set('end_date', e.target.value)} /></div></div>
            </div>
            <p className="mt-2 text-[11.5px] text-slate-400">{duration > 0 ? `Campaign runs for ${duration} ${duration === 1 ? 'day' : 'days'}.` : 'Choose a valid date range.'}</p>
          </Section>

          {/* STEP 2 */}
          <Section step="2" title="Ad creative" desc="Write the ad and upload or pick an image or video. This is what your audience will see.">
            <div className="grid gap-4 lg:grid-cols-2">
              <div><label className="label">Headline</label><input className="field" placeholder="e.g. Your day, beautifully organized." value={form.headline} onChange={(e) => set('headline', e.target.value)} maxLength={90} /><p className="mt-1.5 text-[11.5px] text-slate-400">{form.headline.length}/90 characters</p></div>
              <div>
                <label className="label">Call to action</label>
                <input className="field" placeholder="Learn more" value={form.cta} onChange={(e) => set('cta', e.target.value)} maxLength={30} />
                <div className="mt-2 flex flex-wrap gap-1.5">{CTAS.map((c) => <button type="button" key={c} onClick={() => set('cta', c)} className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold transition', form.cta === c ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-500 hover:border-slate-300')}>{c}</button>)}</div>
              </div>
            </div>
            <div className="mt-4"><label className="label">Description</label><textarea className="field" rows={3} placeholder="Tell people what makes your offer worth a click…" value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={300} /><p className="mt-1.5 text-[11.5px] text-slate-400">{form.description.length}/300 characters</p></div>
            <div className="mt-4"><label className="label">Destination URL</label><input className="field" placeholder="https://your-site.com/offer" value={form.destination_url} onChange={(e) => set('destination_url', e.target.value)} /><p className="mt-1.5 text-[11.5px] text-slate-400">Where people land after clicking your ad. Make sure the page matches your promise.</p></div>

            <div className="mt-5">
              <label className="label">Creative type</label>
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                {[{ v: 'image', l: 'Image', icon: ImageIcon }, { v: 'video', l: 'Video', icon: Play }, { v: 'text', l: 'Text only', icon: Megaphone }].map((t) => (
                  <button type="button" key={t.v} onClick={() => set('creative_type', t.v)} className={cn('inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[12.5px] font-semibold transition', form.creative_type === t.v ? 'bg-white text-ink-900 shadow-sm' : 'text-slate-500 hover:text-slate-800')}><t.icon className="h-3.5 w-3.5" />{t.l}</button>
                ))}
              </div>
            </div>

            {form.creative_type !== 'text' && (
              <div className="mt-5">
                <label className="label">Creative URL</label>
                <input className="field" placeholder="https://cdn.your-site.com/banner.jpg or pick a sample below" value={form.creative_url} onChange={(e) => set('creative_url', e.target.value)} />
                <div className="mt-3 flex items-center justify-between"><p className="text-[11.5px] font-semibold text-slate-500">Or pick a ready-made creative</p>{form.creative_url && <button type="button" onClick={() => set('creative_url', '')} className="text-[11.5px] font-semibold text-rose-500 hover:text-rose-600">Remove creative</button>}</div>
                <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                  {SAMPLES.map((s) => (
                    <button type="button" key={s.url} title={s.name} onClick={() => set('creative_url', s.url)} className={cn('overflow-hidden rounded-xl border-2 transition-all', form.creative_url === s.url ? 'border-brand-500 ring-4 ring-brand-500/15' : 'border-transparent hover:border-slate-300')}>
                      <img src={s.url} alt={s.name} className="aspect-[16/10] w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center justify-between"><p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-slate-400">Live ad preview</p><Badge tone="slate">Sponsored</Badge></div>
              <div className="overflow-hidden rounded-2xl bg-ink-900 text-white shadow-card">
                {hasImage ? (
                  <div className="relative aspect-[16/8] w-full overflow-hidden bg-ink-900">
                    <img src={form.creative_url} alt="Ad creative preview" className="h-full w-full object-cover" />
                    {isVideo && <div className="absolute inset-0 grid place-items-center bg-ink-950/20"><span className="grid h-12 w-12 place-items-center rounded-full bg-white text-ink-900 shadow-lg"><Play className="ml-0.5 h-5 w-5" /></span></div>}
                  </div>
                ) : (
                  <div className="relative grid aspect-[16/6] place-items-center bg-gradient-to-br from-brand-600 via-[#8b5cf6] to-pink-500">
                    <div className="text-center"><ImageIcon className="mx-auto h-6 w-6 text-white/70" /><p className="mt-1.5 text-[11.5px] font-medium text-white/80">{form.creative_type === 'text' ? 'Text-only ad' : 'Your creative will appear here'}</p></div>
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400"><span className="h-3 w-3 rounded bg-gradient-to-br from-brand-300 to-brand-500" /> Sponsored · {form.category || 'General'}</div>
                  <p className="mt-2 font-display text-[18px] font-extrabold leading-tight tracking-tight">{form.headline || 'Your headline will appear here'}</p>
                  <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-slate-300">{form.description || 'Add a clear, useful description so people know what they will get when they click.'}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3"><span className="inline-flex rounded-full bg-brand-500 px-3.5 py-1.5 text-[12px] font-bold text-white">{form.cta || 'Learn more'} →</span><span className="max-w-[220px] truncate text-[11px] text-slate-400">{form.destination_url}</span></div>
                </div>
              </div>
            </div>
          </Section>

          {/* STEP 3 */}
          <Section step="3" title="Audience & channels" desc="Tell the network who should see your ad and where it should appear.">
            <div className="grid gap-4 sm:grid-cols-3">
              <div><label className="label">Category</label><select className="field" value={form.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
              <div><label className="label">Minimum age</label><select className="field" value={form.target_age_min} onChange={(e) => set('target_age_min', Number(e.target.value))}>{Array.from({ length: 48 }, (_, i) => i + 18).map((a) => <option key={a} value={a}>{a}</option>)}</select></div>
              <div><label className="label">Maximum age</label><select className="field" value={form.target_age_max} onChange={(e) => set('target_age_max', Number(e.target.value))}>{Array.from({ length: 48 }, (_, i) => i + 18).map((a) => <option key={a} value={a}>{a}</option>)}</select></div>
            </div>

            <div className="mt-5">
              <label className="label">Platforms</label>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {PLATFORMS.map((p) => {
                  const active = form.target_platforms.includes(p.value);
                  return (
                    <button type="button" key={p.value} onClick={() => toggleIn('target_platforms', p.value)} className={cn('flex items-center gap-3 rounded-2xl border p-3 text-left transition-all', active ? 'border-brand-400 bg-brand-50/60 ring-2 ring-brand-500/10' : 'border-slate-200 bg-white hover:border-slate-300')}>
                      <PlatformIcon platform={p.value} />
                      <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-bold text-ink-900">{p.label}</span><span className="block truncate text-[10.5px] text-slate-500">{p.desc}</span></span>
                      <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-md border', active ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300 bg-white')}>{active && <Check className="h-3.5 w-3.5" />}</span>
                    </button>
                  );
                })}
              </div>
              {isFixed && <p className="mt-2 text-[11.5px] text-pink-600">Creator deals need at least one social platform. Only creators with a verified account on a selected platform can apply.</p>}
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between"><label className="label">Target countries</label><span className="text-[11.5px] text-slate-400">{form.target_countries.length} selected</span></div>
              <div className="flex flex-wrap gap-2">
                {COUNTRIES.map((c) => {
                  const active = form.target_countries.includes(c.code);
                  return (
                    <button type="button" key={c.code} onClick={() => toggleIn('target_countries', c.code)} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-all', active ? 'border-brand-500 bg-brand-500 text-white shadow-[0_4px_12px_-6px_rgba(91,75,245,.7)]' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300')}>
                      <span className={cn('text-[10px] font-bold tracking-wide', active ? 'text-white/75' : 'text-slate-400')}>{c.code}</span>{c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <label className="label">Audience interests <span className="font-normal text-slate-400">(optional — helps match your ad to relevant sites and apps)</span></label>
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map((i) => {
                  const active = form.target_interests.includes(i);
                  return <button type="button" key={i} onClick={() => toggleIn('target_interests', i)} className={cn('rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-all', active ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300')}>{i}</button>;
                })}
              </div>
            </div>

            <div className="mt-5">
              <label className="label">Languages</label>
              <div className="flex flex-wrap gap-2">
                {LANGUAGES.map((l) => {
                  const active = form.target_languages.includes(l);
                  return <button type="button" key={l} onClick={() => toggleIn('target_languages', l)} className={cn('rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-all', active ? 'border-sky-300 bg-sky-50 text-sky-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300')}>{l}</button>;
                })}
              </div>
            </div>
          </Section>
        </div>

        {/* SUMMARY */}
        <div className="space-y-5 xl:sticky xl:top-[92px]">
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2"><h2 className="font-display text-[17px] font-bold text-ink-900">Campaign summary</h2>{isEdit && originalStatus ? <StatusBadge status={originalStatus} /> : <Badge tone="amber" dot>Ready to review</Badge>}</div>
            <div className="mt-4 space-y-0 text-[12.5px]">
              {[
                ['Name', form.name || 'Untitled campaign'], ['Objective', objectiveLabel(form.objective)],
                ['Pricing', pricingLabel(form.pricing_model)], ['Rate', isFixed ? `${money(bidNum)} per approved post` : `${money(bidNum)} ${form.pricing_model === 'CPM' ? 'per 1,000 impressions' : form.pricing_model === 'CPC' ? 'per click' : 'per conversion'}`],
                isFixed ? ['Creator slots', `${slotsNum} ${slotsNum === 1 ? 'creator' : 'creators'}`] : null,
                ['Total budget', isFixed ? money(fixedTotal) : money(Number(form.budget_total) || 0)],
                ['Daily budget', isFixed ? 'Released per approval' : money(Number(form.budget_daily) || 0)],
                ['Schedule', form.start_date && form.end_date ? `${form.start_date} → ${form.end_date}` : 'Not set'],
                ['Duration', duration > 0 ? `${duration} ${duration === 1 ? 'day' : 'days'}` : '—'],
                ['Platforms', `${form.target_platforms.length} selected`], ['Countries', `${form.target_countries.length} selected`],
                ['Age range', `${form.target_age_min}–${form.target_age_max}`],
                ['Interests', form.target_interests.length ? `${form.target_interests.length} selected` : 'Broad matching'],
              ].filter(Boolean).map((row: any) => (
                <div key={row[0]} className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 last:border-b-0"><span className="shrink-0 text-slate-500">{row[0]}</span><span className="text-right font-semibold text-ink-900">{row[1]}</span></div>
              ))}
            </div>
            {isFixed && <p className="mt-3 rounded-xl bg-pink-50/70 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-pink-700">You are only charged when you approve a creator's content. The creator receives 80% of each approved fee.</p>}

            <div className="mt-5 space-y-2.5">
              <Button onClick={() => submit(false)} loading={saving === 'submit'} disabled={!!saving} className="w-full" size="lg" icon={isEdit ? <Save className="h-4 w-4" /> : <Send className="h-4 w-4" />}>{submitLabel}</Button>
              {(!isEdit || ['draft', 'rejected'].includes(originalStatus)) && <Button variant="secondary" onClick={() => submit(true)} loading={saving === 'draft'} disabled={!!saving} className="w-full" icon={<Save className="h-4 w-4" />}>Save as draft</Button>}
              <Link to="/advertiser/campaigns" className="block"><Button type="button" variant="ghost" className="w-full">Cancel</Button></Link>
            </div>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-400">{isEdit && ['active', 'paused'].includes(originalStatus) ? 'Changes to a live campaign take effect right away.' : 'New campaigns are reviewed by our team before delivery starts. You can pause or edit them at any time.'}</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center gap-2 text-[13px] font-bold text-ink-900"><Sparkles className="h-4 w-4 text-brand-500" /> Tips for a strong campaign</div>
            <ul className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-slate-500">
              <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> Keep headlines short and specific — under 60 characters works best.</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> Use a 16:10 image (1200×750) for sharp display and native placements.</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> Make sure your landing page matches the promise in the ad.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
