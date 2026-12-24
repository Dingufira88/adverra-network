import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, ExternalLink, Handshake, MessageSquare, Pencil, Plus, Sparkles, UserCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Avatar, Badge, Button, EmptyState, PageHeader, PromptModal, StatCard, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, formatDate, money, platformLabel, timeAgo } from '../../lib/utils';

export default function AdvertiserSponsorships() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<{ deal: any; action: 'reject' | 'request_changes' } | null>(null);

  const load = useCallback(async () => {
    try { setData(await api.get('/advertiser/sponsorships')); }
    catch (e: any) { toast.error(e.message || 'Could not load creator deals.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (deal: any, action: string, note?: string) => {
    setBusy(`${action}-${deal.id}`);
    try {
      await api.post(`/advertiser/sponsorships/${deal.id}`, { action, note });
      const messages: Record<string, string> = {
        accept: `${deal.creator_name} is accepted. They can now submit their content.`,
        reject: 'The creator has been notified that this deal was not selected.',
        approve_content: `Content approved. ${money((deal.compensation * (data.creator_share / 100)), 2)} was credited to ${deal.creator_name}.`,
        request_changes: 'Feedback sent. The creator can update and resubmit the content.',
      };
      toast.success(messages[action] || 'Deal updated.');
      setPrompt(null);
      await load();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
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
        <PageHeader title="Creator deals" subtitle="Review applications, approve sponsored content and release creator payments." />
        <div className="card skeleton h-[420px]" />
      </div>
    );
  }

  const { deals, summary, campaigns, creator_share } = data;
  const filtered = deals.filter((d: any) => tab === 'all' || d.status === tab);
  const tabs = [
    { value: 'all', label: 'All deals', count: counts.all || 0 }, { value: 'applied', label: 'Applications', count: counts.applied || 0 },
    { value: 'submitted', label: 'Content to review', count: counts.submitted || 0 }, { value: 'accepted', label: 'In progress', count: counts.accepted || 0 },
    { value: 'approved', label: 'Approved', count: counts.approved || 0 }, { value: 'rejected', label: 'Rejected', count: counts.rejected || 0 },
  ];

  return (
    <div>
      <PageHeader
        title="Creator deals"
        subtitle="Review applications, approve sponsored content and release creator payments — all in one pipeline."
        actions={<Link to="/advertiser/campaigns/new"><Button icon={<Plus className="h-4 w-4" />}>New creator campaign</Button></Link>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="New applications" value={summary.applications} icon={UserCheck} tone="amber" hint="Creators waiting for a decision" />
        <StatCard label="Content to review" value={summary.contentReviews} icon={MessageSquare} tone="sky" hint="Submitted links ready for approval" />
        <StatCard label="Deals in progress" value={summary.active} icon={Clock} tone="brand" hint="Accepted creators working on content" />
        <StatCard label="Approved deals" value={summary.approved} icon={Check} tone="mint" hint={`Creators keep ${creator_share}% of each deal fee`} />
      </div>

      <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-pink-100 bg-gradient-to-r from-pink-50/80 via-slate-50 to-brand-50/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-pink-600 shadow-sm"><Sparkles className="h-5 w-5" /></span>
          <div>
            <p className="font-display text-[15.5px] font-bold text-ink-900">How creator deals work</p>
            <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-slate-600">Creators apply to your fixed-fee campaign. Accept the best fits, review their published link, then approve to release payment automatically. You are only charged for approved content.</p>
          </div>
        </div>
        {campaigns.length > 0 && <div className="flex shrink-0 flex-wrap gap-2">{campaigns.slice(0, 3).map((c: any) => <Badge key={c.id} tone="pink">{c.name.length > 22 ? c.name.slice(0, 22) + '…' : c.name} · {c.spots_left} left</Badge>)}</div>}
      </div>

      <div className="mb-4"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Handshake}
            title={deals.length === 0 ? 'No creator deals yet' : 'No deals in this view'}
            text={deals.length === 0 ? 'Create a campaign with the Fixed creator deal pricing model. Verified creators can then apply to work with your brand.' : 'Try a different status filter.'}
            action={deals.length === 0 ? <Link to="/advertiser/campaigns/new"><Button icon={<Plus className="h-4 w-4" />}>Create a creator campaign</Button></Link> : undefined}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((d: any) => {
            const net = d.compensation * (creator_share / 100);
            return (
              <div key={d.id} className="card overflow-hidden">
                <div className="flex flex-col gap-5 p-5 sm:p-6 xl:flex-row xl:items-start">
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <Avatar name={d.creator_name} color={d.creator_color} size="lg" className="ring-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-[16px] font-bold text-ink-900">{d.creator_name}</h3>
                        <Badge tone="pink">{d.creator_niche || 'Creator'}</Badge>
                        <StatusBadge status={d.status} />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
                        <span className="inline-flex items-center gap-1.5"><PlatformIcon platform={d.social_platform || 'other'} size="sm" className="h-5 w-5 rounded-md" />{platformLabel(d.social_platform || 'other', true)} {d.social_handle}</span>
                        <span>· {compact(d.social_followers || 0)} followers</span>
                        <span>· applied {timeAgo(d.created_at)}</span>
                      </div>
                      {d.pitch && <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-[13px] leading-relaxed text-slate-600">“{d.pitch}”</p>}
                      {d.content_url && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
                          <span className="text-[12px] font-semibold text-slate-500">Published content:</span>
                          <a href={d.content_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 truncate text-[12.5px] font-semibold text-brand-600 hover:text-brand-700"><ExternalLink className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{d.content_url}</span></a>
                          {d.submitted_at && <span className="text-[11px] text-slate-400">· submitted {timeAgo(d.submitted_at)}</span>}
                        </div>
                      )}
                      {d.review_note && <p className="mt-2.5 text-[12px] leading-relaxed text-slate-500"><span className="font-semibold text-slate-700">Your note:</span> {d.review_note}</p>}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-row items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 px-4 py-3.5 xl:w-[210px] xl:flex-col xl:items-stretch">
                    <div className="flex items-center gap-2.5">
                      <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-200">{d.campaign_creative && <img src={d.campaign_creative} alt="" className="h-full w-full object-cover" />}</div>
                      <div className="min-w-0"><p className="max-w-[130px] truncate text-[12px] font-bold text-ink-900">{d.campaign_name}</p><p className="text-[11px] text-slate-500">ends {formatDate(d.campaign_end_date, { month: 'short', day: 'numeric' })}</p></div>
                    </div>
                    <div className="text-right xl:border-t xl:border-slate-200 xl:pt-3 xl:text-left">
                      <p className="font-display text-[20px] font-extrabold leading-none tracking-tight text-ink-900">{money(d.compensation, 0)}</p>
                      <p className="mt-1 text-[11px] text-slate-500">deal fee · creator gets {money(net, 0)}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/40 px-5 py-3.5 sm:px-6">
                  <p className="text-[11.5px] text-slate-500">
                    {d.status === 'applied' && 'Review the pitch and social account before accepting.'}
                    {d.status === 'accepted' && 'Accepted — waiting for the creator to publish and submit their content link.'}
                    {d.status === 'submitted' && 'Check the content against your brief. Approval releases payment immediately.'}
                    {d.status === 'approved' && `Approved ${d.reviewed_at ? timeAgo(d.reviewed_at) : ''}. ${money(net)} was credited to the creator.`}
                    {d.status === 'rejected' && 'This deal was not approved.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {d.status === 'applied' && (
                      <>
                        <Button size="sm" variant="dangerSoft" icon={<X className="h-3.5 w-3.5" />} onClick={() => setPrompt({ deal: d, action: 'reject' })}>Reject</Button>
                        <Button size="sm" loading={busy === `accept-${d.id}`} icon={<Check className="h-3.5 w-3.5" />} onClick={() => act(d, 'accept')}>Accept creator</Button>
                      </>
                    )}
                    {d.status === 'submitted' && (
                      <>
                        <a href={d.content_url} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="secondary" icon={<ExternalLink className="h-3.5 w-3.5" />}>Open content</Button></a>
                        <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setPrompt({ deal: d, action: 'request_changes' })}>Request changes</Button>
                        <Button size="sm" variant="dangerSoft" icon={<X className="h-3.5 w-3.5" />} onClick={() => setPrompt({ deal: d, action: 'reject' })}>Reject</Button>
                        <Button size="sm" variant="success" loading={busy === `approve_content-${d.id}`} icon={<Check className="h-3.5 w-3.5" />} onClick={() => act(d, 'approve_content')}>Approve & pay {money(net, 0)}</Button>
                      </>
                    )}
                    {d.status === 'approved' && <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-600"><Check className="h-4 w-4" /> Payment released</span>}
                    {d.status === 'accepted' && <Link to="/advertiser/campaigns"><Button size="sm" variant="ghost" icon={<ArrowRight className="h-3.5 w-3.5" />}><span className="flex-row-reverse">View campaign</span></Button></Link>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PromptModal
        open={!!prompt}
        onClose={() => setPrompt(null)}
        title={prompt?.action === 'reject' ? `Reject ${prompt?.deal?.creator_name}?` : 'Request changes to this content'}
        description={prompt?.action === 'reject' ? 'The creator will see your note. Rejected deals do not charge your budget.' : 'Tell the creator what to update. The deal returns to “Accepted” so they can resubmit a new link.'}
        label={prompt?.action === 'reject' ? 'Reason for rejection' : 'Feedback for the creator'}
        placeholder={prompt?.action === 'reject' ? 'e.g. The content is not a good fit for this campaign…' : 'e.g. Please add the required #ad disclosure and tag our brand account…'}
        confirmLabel={prompt?.action === 'reject' ? 'Reject deal' : 'Send feedback'}
        tone={prompt?.action === 'reject' ? 'danger' : 'primary'}
        loading={busy === `${prompt?.action}-${prompt?.deal?.id}`}
        onConfirm={async (note) => { if (prompt) await act(prompt.deal, prompt.action, note); }}
      />
    </div>
  );
}
