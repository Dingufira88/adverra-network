import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Compass, ExternalLink, Handshake, Link2, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Avatar, Badge, Button, EmptyState, Field, Modal, PageHeader, StatCard, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { formatDate, money, platformLabel, timeAgo } from '../../lib/utils';

export default function CreatorDeals() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [target, setTarget] = useState<any | null>(null);
  const [contentUrl, setContentUrl] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api.get('/creator/sponsorships')); }
    catch (e: any) { toast.error(e.message || 'Could not load your deals.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const openSubmit = (deal: any) => { setTarget(deal); setContentUrl(''); setError(''); };

  const submit = async () => {
    if (!target) return;
    setError('');
    if (!/^https?:\/\/.+/.test(contentUrl.trim())) { setError('Paste the full link to your published post, starting with https://.'); return; }
    setSubmitting(true);
    try {
      await api.post(`/creator/sponsorships/${target.id}/submit`, { content_url: contentUrl.trim() });
      toast.success('Content submitted. The brand will review it and release your payment on approval.');
      setTarget(null);
      await load();
    } catch (e: any) { setError(e.message || 'Could not submit your content.'); } finally { setSubmitting(false); }
  };

  const counts = useMemo(() => {
    const list = data?.deals || [];
    const c: Record<string, number> = { all: list.length };
    for (const d of list) c[d.status] = (c[d.status] || 0) + 1;
    return c;
  }, [data]);

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="My brand deals" subtitle="Track applications, submit sponsored content and see when you get paid." />
        <div className="card skeleton h-[420px]" />
      </div>
    );
  }

  const { deals, creator_share } = data;
  const filtered = deals.filter((d: any) => tab === 'all' || d.status === tab);
  const tabs = [
    { value: 'all', label: 'All deals', count: counts.all || 0 }, { value: 'accepted', label: 'Needs content', count: counts.accepted || 0 },
    { value: 'submitted', label: 'In review', count: counts.submitted || 0 }, { value: 'applied', label: 'Applied', count: counts.applied || 0 },
    { value: 'approved', label: 'Approved', count: counts.approved || 0 }, { value: 'rejected', label: 'Not selected', count: counts.rejected || 0 },
  ];
  const accepted = deals.filter((d: any) => d.status === 'accepted').length;
  const inReview = deals.filter((d: any) => d.status === 'submitted').length;
  const approved = deals.filter((d: any) => d.status === 'approved').length;
  const applied = deals.filter((d: any) => d.status === 'applied').length;

  return (
    <div>
      <PageHeader
        title="My brand deals"
        subtitle="Track applications, submit sponsored content and see when you get paid — every step is in one place."
        actions={<Link to="/creator/opportunities"><Button icon={<Compass className="h-4 w-4" />}>Find opportunities</Button></Link>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Applications sent" value={applied} icon={Send} tone="blue" hint="Waiting for the brand to reply" />
        <StatCard label="Needs your content" value={accepted} icon={Sparkles} tone="amber" hint="Accepted deals ready to publish" />
        <StatCard label="In brand review" value={inReview} icon={Clock} tone="sky" hint="Content submitted and waiting" />
        <StatCard label="Approved deals" value={approved} icon={CheckCircle2} tone="mint" hint={`You keep ${creator_share}% of each deal fee`} />
      </div>

      {deals.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-[12px] text-slate-500 shadow-card sm:px-5">
          <span className="font-bold text-ink-900">How it flows:</span>
          {['Apply', 'Brand accepts', 'Publish & submit link', 'Brand approves', 'You get paid'].map((s, i) => (
            <span key={s} className="inline-flex items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600"><span className="grid h-4 w-4 place-items-center rounded-full bg-ink-900 text-[9px] font-bold text-white">{i + 1}</span>{s}</span>{i < 4 && <span className="text-slate-300">→</span>}</span>
          ))}
        </div>
      )}

      <div className="mb-4"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState icon={Handshake} title={deals.length === 0 ? 'No brand deals yet' : 'No deals in this view'} text={deals.length === 0 ? 'Browse open opportunities and apply with your verified social account. When a brand accepts, your deal will appear here.' : 'Try a different status filter.'} action={deals.length === 0 ? <Link to="/creator/opportunities"><Button icon={<Compass className="h-4 w-4" />}>Browse opportunities</Button></Link> : undefined} />
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((d: any) => {
            const net = d.compensation * (creator_share / 100);
            return (
              <div key={d.id} className="card overflow-hidden">
                <div className="flex flex-col gap-5 p-5 sm:p-6 xl:flex-row xl:items-start">
                  <div className="h-32 w-full shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:h-28 sm:w-44">{d.campaign_creative ? <img src={d.campaign_creative} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-slate-400"><Sparkles className="h-6 w-6" /></div>}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[17px] font-bold text-ink-900">{d.campaign_name}</h3>
                      <StatusBadge status={d.status} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700"><Avatar name={d.advertiser_company} color={d.advertiser_color} size="xs" className="ring-0" />{d.advertiser_company}</span>
                      <span className="inline-flex items-center gap-1.5"><PlatformIcon platform={d.social_platform || 'other'} size="sm" className="h-5 w-5 rounded-md" />{platformLabel(d.social_platform || 'other', true)} {d.social_handle}</span>
                      <span>· {d.social_followers ? `${Number(d.social_followers).toLocaleString('en-US')} followers` : 'account'}</span>
                    </div>
                    {d.pitch && <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-[13px] leading-relaxed text-slate-600">“{d.pitch}”</p>}
                    {d.content_url && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
                        <span className="text-[12px] font-semibold text-slate-500">Your content:</span>
                        <a href={d.content_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold text-brand-600 hover:text-brand-700"><ExternalLink className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{d.content_url}</span></a>
                        {d.submitted_at && <span className="text-[11px] text-slate-400">· submitted {timeAgo(d.submitted_at)}</span>}
                      </div>
                    )}
                    {d.review_note && <p className="mt-2.5 rounded-xl bg-amber-50 px-4 py-2.5 text-[12.5px] leading-relaxed text-amber-900"><span className="font-semibold">Note from {d.advertiser_company}:</span> {d.review_note}</p>}
                  </div>
                  <div className="flex shrink-0 flex-row items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 px-4 py-3.5 xl:w-[200px] xl:flex-col xl:items-stretch">
                    <div><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">You receive</p><p className="mt-1 font-display text-[24px] font-extrabold leading-none tracking-tight text-ink-900">{money(net, 0)}</p><p className="mt-1 text-[11px] text-slate-500">from {money(d.compensation, 0)} deal fee</p></div>
                    {d.status === 'accepted' && <Button onClick={() => openSubmit(d)} icon={<Send className="h-3.5 w-3.5" />}>Submit content</Button>}
                    {d.status === 'submitted' && <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-amber-600"><Clock className="h-4 w-4" /> Waiting for review</span>}
                    {d.status === 'approved' && <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-600"><CheckCircle2 className="h-4 w-4" /> Paid to your balance</span>}
                    {d.status === 'applied' && <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-sky-600"><Clock className="h-4 w-4" /> Awaiting brand decision</span>}
                    {d.status === 'rejected' && <span className="text-[12px] font-medium text-slate-400">Not selected this time</span>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-5 py-3 text-[11.5px] text-slate-500 sm:px-6">
                  <span>
                    {d.status === 'accepted' && 'Publish your post on the selected account, then paste the public link here. Payment is released when the brand approves.'}
                    {d.status === 'submitted' && `Submitted ${d.submitted_at ? timeAgo(d.submitted_at) : ''}. The brand usually reviews within a few days.`}
                    {d.status === 'applied' && 'Your application is with the brand. If accepted, it moves to “Needs content”.'}
                    {d.status === 'approved' && `${money(net)} was added to your available balance${d.reviewed_at ? ` on ${formatDate(d.reviewed_at)}` : ''}. Withdraw it from Earnings.`}
                    {d.status === 'rejected' && 'This deal was not approved. Keep exploring other open opportunities.'}
                  </span>
                  {d.status === 'approved' && <Link to="/creator/earnings" className="font-semibold text-brand-600">Go to earnings →</Link>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title="Submit your published content"
        subtitle={target ? `${target.campaign_name} · ${target.advertiser_company} · you receive ${money(target.compensation * (creator_share / 100), 0)} on approval` : ''}
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button><Button loading={submitting} onClick={submit} icon={<Send className="h-4 w-4" />}>Submit for review</Button></>}
      >
        {target && (
          <div className="space-y-4">
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{error}</div>}
            <div className="rounded-2xl bg-slate-50 p-4 text-[12.5px] leading-relaxed text-slate-600"><span className="font-bold text-ink-900">Before you submit:</span> Make sure the post is public, follows the brief, and includes the required sponsored or gifted disclosure. You are submitting on <span className="font-semibold text-slate-800">{target.social_handle}</span>.</div>
            <Field label="Link to your published post or video" hint="For example: https://instagram.com/p/… or https://tiktok.com/@you/video/…">
              <div className="relative"><Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="field pl-10" placeholder="https://…" value={contentUrl} onChange={(e) => setContentUrl(e.target.value)} autoFocus /></div>
            </Field>
            <div className="flex items-start gap-2.5 rounded-xl bg-brand-50/70 px-4 py-3 text-[12px] leading-relaxed text-brand-800"><Badge tone="violet">Tip</Badge><span>If the brand asks for changes, the deal returns to “Needs content” with their note. You can then resubmit a new link.</span></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
