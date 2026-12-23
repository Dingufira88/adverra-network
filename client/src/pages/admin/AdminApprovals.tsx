import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, Clock, Globe, Megaphone, RefreshCw, Smartphone, Sparkles, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Avatar, Badge, Button, EmptyState, Modal, PageHeader, PromptModal, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, countryName, formatDate, money, objectiveLabel, pct, platformLabel, pricingLabel, timeAgo } from '../../lib/utils';

type RejectTarget = { kind: 'campaign' | 'registration' | 'property' | 'social'; id: number; title: string };

export default function AdminApprovals() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'campaigns';
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [campaign, setCampaign] = useState<any | null>(null);
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null);
  const [rejecting, setRejecting] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const d = await api.get('/admin/approvals');
      setData(d);
    } catch (e: any) { toast.error(e.message || 'Could not load approvals.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const setTab = (value: string) => setParams({ tab: value }, { replace: true });

  const approveRegistration = async (id: number, name: string) => {
    setBusy(`reg-${id}`);
    try {
      await api.post(`/admin/registrations/${id}/approve`);
      toast.success(`${name} is approved and can now access the workspace.`);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };
  const approveProperty = async (id: number, name: string) => {
    setBusy(`prop-${id}`);
    try {
      await api.post(`/admin/properties/${id}/review`, { decision: 'approve' });
      toast.success(`${name} is now verified.`);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };
  const approveSocial = async (id: number, handle: string) => {
    setBusy(`soc-${id}`);
    try {
      await api.post(`/admin/social/${id}/review`, { decision: 'approve' });
      toast.success(`${handle} is now verified.`);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };
  const approveCampaign = async (id: number, name: string) => {
    setBusy(`camp-${id}`);
    try {
      await api.post(`/admin/campaigns/${id}/review`, { decision: 'approve' });
      toast.success(`${name} was approved and is now live.`);
      setCampaign(null);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const confirmReject = async (reason: string) => {
    if (!rejectTarget) return;
    setRejecting(true);
    try {
      if (rejectTarget.kind === 'campaign') await api.post(`/admin/campaigns/${rejectTarget.id}/review`, { decision: 'reject', reason });
      if (rejectTarget.kind === 'registration') await api.post(`/admin/registrations/${rejectTarget.id}/reject`, { reason });
      if (rejectTarget.kind === 'property') await api.post(`/admin/properties/${rejectTarget.id}/review`, { decision: 'reject', reason });
      if (rejectTarget.kind === 'social') await api.post(`/admin/social/${rejectTarget.id}/review`, { decision: 'reject', reason });
      toast.success(`${rejectTarget.title} was rejected.`);
      setRejectTarget(null);
      setCampaign(null);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setRejecting(false); }
  };

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Approvals" subtitle="Review new accounts, properties, social accounts and campaigns before they go live." />
        <div className="card skeleton h-[420px]" />
      </div>
    );
  }

  const { counts } = data;
  const tabs = [
    { value: 'campaigns', label: 'Campaigns', count: counts.campaigns },
    { value: 'advertisers', label: 'Advertisers', count: counts.advertisers },
    { value: 'creators', label: 'Creators', count: counts.creators },
    { value: 'publishers', label: 'Publishers', count: counts.publishers },
    { value: 'properties', label: 'Properties', count: counts.properties },
    { value: 'social', label: 'Social accounts', count: counts.social },
  ];
  const total = counts.total;

  const ReviewActions = ({ kind, id, title, onApprove, loadingKey }: { kind: RejectTarget['kind']; id: number; title: string; onApprove: () => void; loadingKey: string }) => (
    <div className="flex shrink-0 items-center gap-2">
      <Button size="sm" variant="dangerSoft" icon={<X className="h-3.5 w-3.5" />} onClick={() => setRejectTarget({ kind, id, title })}>Reject</Button>
      <Button size="sm" loading={busy === loadingKey} icon={<Check className="h-3.5 w-3.5" />} onClick={onApprove}>Approve</Button>
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Approvals"
        subtitle="Review new accounts, properties, social accounts and campaigns before they go live."
        actions={<Button variant="secondary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>}
      />

      <div className="card mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600"><Clock className="h-5 w-5" /></span>
          <div>
            <p className="font-display text-[17px] font-bold text-ink-900">{total === 0 ? 'You are all caught up.' : `${total} ${total === 1 ? 'item is' : 'items are'} waiting for review.`}</p>
            <p className="mt-0.5 text-[12.5px] text-slate-500">Approvals take effect immediately. Rejected items notify the account owner with your reason.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-[11.5px] font-semibold text-slate-500">
          <Badge tone="amber">{counts.campaigns} campaigns</Badge>
          <Badge tone="blue">{counts.advertisers + counts.creators + counts.publishers} accounts</Badge>
          <Badge tone="violet">{counts.properties + counts.social} verifications</Badge>
        </div>
      </div>

      <div className="mb-5"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>

      {tab === 'campaigns' && (
        data.campaigns.length === 0 ? (
          <div className="card"><EmptyState icon={CheckCircle2} title="No campaigns waiting" text="All submitted campaigns have been reviewed." /></div>
        ) : (
          <div className="space-y-4">
            {data.campaigns.map((c: any) => (
              <div key={c.id} className="card flex flex-col gap-5 p-5 lg:flex-row lg:items-center sm:p-6">
                <div className="h-28 w-full shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:h-24 sm:w-40">
                  {c.creative_url ? <img src={c.creative_url} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-slate-400"><Megaphone className="h-6 w-6" /></div>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-[17px] font-bold text-ink-900">{c.name}</h3>
                    <StatusBadge status={c.status} />
                    <Badge tone="slate">{pricingLabel(c.pricing_model)}</Badge>
                  </div>
                  <p className="mt-1 text-[12.5px] text-slate-500">{c.advertiser_company || c.advertiser_name} · submitted {timeAgo(c.created_at)}</p>
                  <div className="mt-3 grid gap-x-6 gap-y-1.5 text-[12px] text-slate-600 sm:grid-cols-2 xl:grid-cols-4">
                    <p><span className="text-slate-400">Objective:</span> {objectiveLabel(c.objective)}</p>
                    <p><span className="text-slate-400">Budget:</span> {money(c.budget_total, 0)} ({money(c.budget_daily, 0)}/day)</p>
                    <p><span className="text-slate-400">Rate:</span> {c.pricing_model === 'fixed' ? `${money(c.bid, 0)} per post · ${c.creator_slots} slots` : `${money(c.bid)} ${c.pricing_model === 'CPM' ? 'per 1,000 views' : 'per ' + (c.pricing_model === 'CPC' ? 'click' : 'conversion')}`}</p>
                    <p><span className="text-slate-400">Schedule:</span> {formatDate(c.start_date, { month: 'short', day: 'numeric' })} – {formatDate(c.end_date, { month: 'short', day: 'numeric' })}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {c.target_platforms.map((p: string) => <span key={p} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600"><PlatformIcon platform={p} size="sm" className="h-4 w-4 rounded-md" />{platformLabel(p, true)}</span>)}
                    <span className="text-[11px] text-slate-400">· {c.target_countries.map((x: string) => countryName(x)).slice(0, 3).join(', ')}{c.target_countries.length > 3 ? ` +${c.target_countries.length - 3}` : ''}</span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch xl:flex-row">
                  <Button variant="secondary" size="sm" onClick={() => setCampaign(c)}>View details</Button>
                  <ReviewActions kind="campaign" id={c.id} title={c.name} loadingKey={`camp-${c.id}`} onApprove={() => approveCampaign(c.id, c.name)} />
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'advertisers' && (
        data.advertisers.length === 0 ? <div className="card"><EmptyState icon={CheckCircle2} title="No advertiser applications" text="New advertiser registrations will appear here." /></div> : (
          <div className="grid gap-4 xl:grid-cols-2">
            {data.advertisers.map((a: any) => (
              <div key={a.user_id} className="card p-5 sm:p-6">
                <div className="flex items-start gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><Megaphone className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-[17px] font-bold text-ink-900">{a.company_name}</h3>
                    <p className="mt-0.5 text-[12.5px] text-slate-500">{a.industry || 'Industry not specified'} · applied {timeAgo(a.created_at)}</p>
                  </div>
                  <Badge tone="amber" dot>Pending</Badge>
                </div>
                <div className="mt-5 grid gap-2 rounded-2xl bg-slate-50/80 p-4 text-[12.5px] sm:grid-cols-2">
                  <p><span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Contact</span><span className="mt-0.5 block font-semibold text-ink-900">{a.name}</span></p>
                  <p><span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Email</span><span className="mt-0.5 block truncate font-medium text-slate-700">{a.email}</span></p>
                  <p><span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Website</span><span className="mt-0.5 block truncate font-medium text-slate-700">{a.website || '—'}</span></p>
                  <p><span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Billing email</span><span className="mt-0.5 block truncate font-medium text-slate-700">{a.billing_email || a.email}</span></p>
                </div>
                <div className="mt-5 flex justify-end"><ReviewActions kind="registration" id={a.user_id} title={a.company_name} loadingKey={`reg-${a.user_id}`} onApprove={() => approveRegistration(a.user_id, a.company_name)} /></div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'creators' && (
        data.creators.length === 0 ? <div className="card"><EmptyState icon={CheckCircle2} title="No creator applications" text="New creator registrations will appear here." /></div> : (
          <div className="grid gap-4 xl:grid-cols-2">
            {data.creators.map((c: any) => (
              <div key={c.user_id} className="card p-5 sm:p-6">
                <div className="flex items-start gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-pink-50 text-pink-600"><Sparkles className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-[17px] font-bold text-ink-900">{c.display_name || c.name}</h3>
                    <p className="mt-0.5 text-[12.5px] text-slate-500">{c.niche || 'Creator'} · applied {timeAgo(c.created_at)}</p>
                  </div>
                  <Badge tone="amber" dot>Pending</Badge>
                </div>
                <div className="mt-4 rounded-2xl bg-slate-50/80 p-4 text-[12.5px] leading-relaxed text-slate-600">{c.bio || 'No bio provided.'}</div>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] text-slate-600">
                  <span><span className="text-slate-400">Email:</span> {c.email}</span>
                  <span><span className="text-slate-400">Connected accounts:</span> {c.social_count}</span>
                </div>
                <div className="mt-5 flex justify-end"><ReviewActions kind="registration" id={c.user_id} title={c.display_name || c.name} loadingKey={`reg-${c.user_id}`} onApprove={() => approveRegistration(c.user_id, c.display_name || c.name)} /></div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'publishers' && (
        data.publishers.length === 0 ? <div className="card"><EmptyState icon={CheckCircle2} title="No publisher applications" text="New publisher registrations will appear here." /></div> : (
          <div className="grid gap-4 xl:grid-cols-2">
            {data.publishers.map((p: any) => (
              <div key={p.user_id} className="card p-5 sm:p-6">
                <div className="flex items-start gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><Globe className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-[17px] font-bold text-ink-900">{p.company_name}</h3>
                    <p className="mt-0.5 text-[12.5px] text-slate-500">Applied {timeAgo(p.created_at)}</p>
                  </div>
                  <Badge tone="amber" dot>Pending</Badge>
                </div>
                <div className="mt-5 grid gap-2 rounded-2xl bg-slate-50/80 p-4 text-[12.5px] sm:grid-cols-2">
                  <p><span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Contact</span><span className="mt-0.5 block font-semibold text-ink-900">{p.name}</span></p>
                  <p><span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Email</span><span className="mt-0.5 block truncate font-medium text-slate-700">{p.email}</span></p>
                  <p><span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Website</span><span className="mt-0.5 block truncate font-medium text-slate-700">{p.website || '—'}</span></p>
                  <p><span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Preferred payout</span><span className="mt-0.5 block font-medium text-slate-700">{p.payout_method?.replace('_', ' ') || '—'}</span></p>
                </div>
                <div className="mt-5 flex justify-end"><ReviewActions kind="registration" id={p.user_id} title={p.company_name} loadingKey={`reg-${p.user_id}`} onApprove={() => approveRegistration(p.user_id, p.company_name)} /></div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'properties' && (
        data.properties.length === 0 ? <div className="card"><EmptyState icon={CheckCircle2} title="No properties waiting" text="New website and app verifications will appear here." /></div> : (
          <div className="card table-wrap">
            <table className="table-base">
              <thead><tr><th>Property</th><th>Owner</th><th>Type</th><th>Audience</th><th>Submitted</th><th className="text-right">Decision</th></tr></thead>
              <tbody>
                {data.properties.map((p: any) => (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <PlatformIcon platform={p.type} />
                        <div><p className="font-bold text-ink-900">{p.name}</p><p className="text-[11.5px] text-slate-500">{p.url} · {p.category}</p></div>
                      </div>
                    </td>
                    <td><p className="font-semibold text-slate-800">{p.owner_name}</p><p className="text-[11.5px] text-slate-500">{p.owner_email}</p></td>
                    <td><Badge tone="slate">{p.type === 'website' ? 'Website' : 'Mobile app'}</Badge></td>
                    <td>{compact(p.monthly_audience)} / month</td>
                    <td className="whitespace-nowrap">{timeAgo(p.created_at)}</td>
                    <td>
                      <div className="flex justify-end"><ReviewActions kind="property" id={p.id} title={p.name} loadingKey={`prop-${p.id}`} onApprove={() => approveProperty(p.id, p.name)} /></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'social' && (
        data.social.length === 0 ? <div className="card"><EmptyState icon={CheckCircle2} title="No social accounts waiting" text="New social account verifications will appear here." /></div> : (
          <div className="card table-wrap">
            <table className="table-base">
              <thead><tr><th>Account</th><th>Creator</th><th className="text-right">Followers</th><th className="text-right">Engagement</th><th>Submitted</th><th className="text-right">Decision</th></tr></thead>
              <tbody>
                {data.social.map((s: any) => (
                  <tr key={s.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <PlatformIcon platform={s.platform} />
                        <div><p className="font-bold text-ink-900">{platformLabel(s.platform, true)}</p><p className="text-[11.5px] text-slate-500">{s.handle}</p></div>
                      </div>
                    </td>
                    <td><p className="font-semibold text-slate-800">{s.creator_name}</p><p className="text-[11.5px] text-slate-500">{s.creator_email}</p></td>
                    <td className="text-right font-semibold text-ink-900">{compact(s.followers)}</td>
                    <td className="text-right">{pct(s.engagement_rate, 1)}</td>
                    <td className="whitespace-nowrap">{timeAgo(s.created_at)}</td>
                    <td><div className="flex justify-end"><ReviewActions kind="social" id={s.id} title={`${s.handle} (${platformLabel(s.platform, true)})`} loadingKey={`soc-${s.id}`} onApprove={() => approveSocial(s.id, s.handle)} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* Campaign detail modal */}
      <Modal
        open={!!campaign}
        onClose={() => setCampaign(null)}
        title={campaign?.name}
        subtitle={campaign ? `${campaign.advertiser_company || campaign.advertiser_name} · submitted ${formatDate(campaign.created_at)}` : ''}
        size="xl"
        footer={campaign && (
          <>
            <Button variant="secondary" onClick={() => setCampaign(null)}>Close</Button>
            <Button variant="dangerSoft" icon={<X className="h-4 w-4" />} onClick={() => setRejectTarget({ kind: 'campaign', id: campaign.id, title: campaign.name })}>Reject campaign</Button>
            <Button loading={busy === `camp-${campaign.id}`} icon={<Check className="h-4 w-4" />} onClick={() => approveCampaign(campaign.id, campaign.name)}>Approve & go live</Button>
          </>
        )}
      >
        {campaign && (
          <div className="grid gap-6 lg:grid-cols-[1fr_1.05fr]">
            <div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">{campaign.creative_url ? <img src={campaign.creative_url} alt="" className="aspect-[16/10] w-full object-cover" /> : <div className="grid aspect-[16/10] place-items-center text-slate-400"><Megaphone className="h-8 w-8" /></div>}</div>
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2"><Badge tone="slate">Sponsored preview</Badge><span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">{campaign.creative_type}</span></div>
                <p className="mt-3 font-display text-[18px] font-extrabold tracking-tight text-ink-900">{campaign.headline}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{campaign.description}</p>
                <span className="mt-3 inline-flex rounded-full bg-brand-500 px-3.5 py-1.5 text-[12px] font-bold text-white">{campaign.cta} →</span>
                <p className="mt-3 truncate text-[11px] text-slate-400">{campaign.destination_url}</p>
              </div>
            </div>
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Objective', objectiveLabel(campaign.objective)], ['Pricing model', pricingLabel(campaign.pricing_model)],
                  ['Total budget', money(campaign.budget_total, 0)], ['Daily budget', money(campaign.budget_daily, 0)],
                  ['Bid / rate', campaign.pricing_model === 'fixed' ? `${money(campaign.bid, 0)} / post` : money(campaign.bid)],
                  ['Schedule', `${formatDate(campaign.start_date, { month: 'short', day: 'numeric' })} – ${formatDate(campaign.end_date, { month: 'short', day: 'numeric' })}`],
                ].map(([l, v]) => <div key={l} className="rounded-xl bg-slate-50 px-3.5 py-3"><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">{l}</p><p className="mt-1 text-[13px] font-bold text-ink-900">{v}</p></div>)}
              </div>
              {campaign.pricing_model === 'fixed' && (
                <div className="flex items-center gap-3 rounded-xl border border-pink-100 bg-pink-50/70 px-4 py-3 text-[12.5px] text-pink-800"><Sparkles className="h-4 w-4 shrink-0" /><span><strong>{campaign.creator_slots} creator slots</strong> · {campaign.deal_count} creator {campaign.deal_count === 1 ? 'deal' : 'deals'} so far. Creators keep 80% of the fee.</span></div>
              )}
              <div>
                <p className="section-label">Audience & targeting</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <Badge tone="violet">Ages {campaign.target_age_min}–{campaign.target_age_max}</Badge>
                  {campaign.target_languages.map((l: string) => <Badge key={l} tone="slate">{l}</Badge>)}
                  {campaign.target_interests.map((i: string) => <Badge key={i} tone="blue">{i}</Badge>)}
                </div>
                <div className="mt-3 grid gap-2 text-[12.5px]">
                  <p><span className="text-slate-400">Countries:</span> <span className="font-medium text-slate-700">{campaign.target_countries.map((c: string) => countryName(c)).join(', ')}</span></p>
                  <p><span className="text-slate-400">Channels:</span> <span className="font-medium text-slate-700">{campaign.target_platforms.map((p: string) => platformLabel(p)).join(', ')}</span></p>
                  <p><span className="text-slate-400">Category:</span> <span className="font-medium text-slate-700">{campaign.category}</span></p>
                </div>
              </div>
              <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 px-4 py-3 text-[12.5px] leading-relaxed text-amber-900">
                Approving this campaign marks its {money(campaign.budget_total, 0)} invoice as paid and makes it eligible for delivery from its start date. Check the creative, landing page and claims before you approve.
              </div>
            </div>
          </div>
        )}
      </Modal>

      <PromptModal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.title || 'item'}?`}
        description="Give a clear reason. It is saved on the record and shown to the account owner in their dashboard."
        label="Rejection reason"
        placeholder="Explain what needs to change…"
        confirmLabel="Reject"
        tone="danger"
        loading={rejecting}
        onConfirm={confirmReject}
      />
    </div>
  );
}
