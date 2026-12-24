import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, CheckCircle2, Code2, ExternalLink, Eye, Globe, MousePointerClick, Plus, RefreshCw, Settings2, ShieldCheck, Smartphone, Trash2, Users, Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Badge, Button, CopyButton, EmptyState, Field, Modal, PageHeader, StatCard, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, formatDate, money, titleCase } from '../../lib/utils';

const PLACEMENTS = ['header', 'sidebar', 'in-feed', 'article', 'home', 'rewarded', 'other'];
const FORMATS = ['display', 'native', 'video', 'interstitial'];
const SIZES = ['728x90', '300x250', '320x100', '640x360', 'responsive'];

function previewHeight(format: string) {
  if (format === 'video') return 320;
  if (format === 'native') return 170;
  if (format === 'interstitial') return 360;
  return 140;
}

export default function PublisherPropertyDetail() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [code, setCode] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', placement: 'in-feed', format: 'display', size: 'responsive' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [slotToDelete, setSlotToDelete] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      setData(await api.get(`/publisher/properties/${id}`));
      setNotFound(false);
    } catch (e: any) {
      if (!silent) setNotFound(true);
      else toast.error(e.message || 'Could not refresh this property.');
    } finally { setLoading(false); setRefreshing(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const verify = async () => {
    setVerifyError('');
    if (!code.trim()) { setVerifyError('Enter the verification code shown above.'); return; }
    setVerifying(true);
    try {
      const d = await api.post(`/publisher/properties/${id}/verify`, { code: code.trim() });
      toast.success(d.message || 'Ownership verified. You can now create ad placements.');
      setCode('');
      await load(true);
    } catch (e: any) { setVerifyError(e.message || 'Verification failed.'); } finally { setVerifying(false); }
  };

  const openAdd = () => { setForm({ name: '', placement: 'in-feed', format: 'display', size: 'responsive' }); setFormError(''); setAddOpen(true); };
  const setFormField = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const addSlot = async () => {
    setFormError('');
    if (form.name.trim().length < 2) { setFormError('Give this placement a clear name, e.g. “Homepage leaderboard”.'); return; }
    setSaving(true);
    try {
      await api.post(`/publisher/properties/${id}/slots`, { ...form, name: form.name.trim() });
      toast.success('Placement created. Copy the snippet and paste it on your property.');
      setAddOpen(false);
      await load(true);
    } catch (e: any) { setFormError(e.message || 'Could not create the placement.'); } finally { setSaving(false); }
  };

  const deleteSlot = async () => {
    if (!slotToDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/publisher/slots/${slotToDelete.id}`);
      toast.success(`“${slotToDelete.name}” was removed.`);
      setSlotToDelete(null);
      await load(true);
    } catch (e: any) { toast.error(e.message || 'Could not remove the placement.'); } finally { setDeleting(false); }
  };

  if (loading) {
    return (
      <div>
        <div className="skeleton mb-4 h-5 w-36 rounded-full" />
        <div className="card skeleton mb-5 h-[92px]" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card skeleton h-[136px]" />)}</div>
        <div className="card skeleton mt-5 h-[360px]" />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="card">
        <EmptyState icon={Globe} title="Property not found" text="This property does not exist or does not belong to your account." action={<Link to="/publisher/properties"><Button variant="secondary" icon={<ArrowLeft className="h-4 w-4" />}>Back to properties</Button></Link>} />
      </div>
    );
  }

  const { property, slots, embedBase } = data;
  const verified = property.status === 'verified';
  const base = String(embedBase || '').replace(/\/$/, '');
  const embedUrlFor = (slot: any) => `${base}/api/ads/embed/${slot.id}${property.type === 'mobile_app' ? '?fallback=web' : ''}`;
  const snippetFor = (slot: any) => `<iframe src="${embedUrlFor(slot)}" width="100%" height="${previewHeight(slot.format)}" style="border:0" loading="lazy" title="Adverra ad"></iframe>`;

  return (
    <div>
      <Link to="/publisher/properties" className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-ink-900"><ArrowLeft className="h-3.5 w-3.5" /> Back to properties</Link>

      <PageHeader
        title={property.name}
        subtitle={`${property.url} · ${property.type === 'website' ? 'Website' : 'Mobile app'} · ${property.category}`}
        actions={
          <>
            <StatusBadge status={property.status} />
            <Button variant="secondary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
            {verified && <Button icon={<Plus className="h-4 w-4" />} onClick={openAdd}>New placement</Button>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Revenue (30 days)" value={money(property.revenue)} icon={Wallet} tone="mint" hint={`${money(property.ecpm)} average eCPM`} />
        <StatCard label="Impressions (30 days)" value={compact(property.impressions)} icon={Eye} tone="sky" hint={`${slots.length} active ${slots.length === 1 ? 'placement' : 'placements'}`} />
        <StatCard label="Clicks (30 days)" value={compact(property.clicks)} icon={MousePointerClick} tone="amber" hint={`${property.ctr}% click-through rate`} />
        <StatCard label="Monthly audience" value={compact(property.monthly_audience)} icon={Users} tone="brand" hint={`${property.type === 'website' ? 'Website' : 'Mobile app'} · added ${formatDate(property.created_at)}`} />
      </div>

      {!verified && (
        <div className="card mt-5 p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex max-w-2xl items-start gap-3.5">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${property.status === 'rejected' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'}`}>{property.status === 'rejected' ? <AlertCircle className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}</span>
              <div>
                <h2 className="font-display text-[18px] font-bold text-ink-900">{property.status === 'rejected' ? 'This property was not approved' : 'Verify ownership to start earning'}</h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                  {property.status === 'rejected' && property.rejection_reason ? <><span className="font-semibold text-rose-700">Reason:</span> {property.rejection_reason}. </> : null}
                  Confirm you control <span className="font-semibold text-slate-800">{property.url}</span> by entering the verification code below. Once verified, you can create ad placements, copy the embed snippet and go live.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2"><span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Your code</span><span className="font-mono text-[14px] font-bold tracking-wider text-ink-900">{property.verification_code}</span></div>
                  <CopyButton text={property.verification_code} label="Copy code" variant="secondary" />
                </div>
                <p className="mt-3 text-[11.5px] leading-relaxed text-slate-400">Demo mode: copy the code, paste it in the field and verify. In production this code is added to your site's HTML or app manifest, and an admin can also verify the property during review.</p>
              </div>
            </div>
            <div className="w-full shrink-0 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 lg:w-[320px]">
              <label className="label">Verification code</label>
              <input className="field font-mono uppercase tracking-wider" placeholder="ADR-XXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') verify(); }} />
              {verifyError && <p className="mt-1.5 text-xs font-medium text-rose-600">{verifyError}</p>}
              <Button loading={verifying} onClick={verify} className="mt-3 w-full" icon={<ShieldCheck className="h-4 w-4" />}>Verify ownership</Button>
              <p className="mt-2.5 text-center text-[11px] text-slate-400">No placements can serve until the property is verified.</p>
            </div>
          </div>
        </div>
      )}

      {verified && (
        <div className="mt-6">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-[20px] font-extrabold tracking-tight text-ink-900">Ad placements</h2>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-slate-500">Create a placement, copy its embed snippet and paste it where the ad should appear. Adverra picks the best paying active campaign for each visitor automatically.</p>
            </div>
            <Badge tone="green" dot>{slots.length} of 8 placements used</Badge>
          </div>

          {slots.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Settings2}
                title="No ad placements yet"
                text="Create your first placement (for example a homepage leaderboard or an in-feed native card). We will generate the embed snippet and a live preview for it."
                action={<Button icon={<Plus className="h-4 w-4" />} onClick={openAdd}>Create first placement</Button>}
              />
            </div>
          ) : (
            <div className="grid gap-5 xl:grid-cols-2">
              {slots.map((slot: any) => {
                const snippet = snippetFor(slot);
                const url = embedUrlFor(slot);
                return (
                  <div key={slot.id} className="card flex flex-col overflow-hidden">
                    <div className="flex items-start justify-between gap-3 p-5 pb-4 sm:px-6">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-[16px] font-bold text-ink-900">{slot.name}</h3>
                          <Badge tone="slate">{titleCase(slot.placement)}</Badge>
                          <Badge tone="violet">{titleCase(slot.format)}</Badge>
                          <Badge tone="blue">{slot.size}</Badge>
                        </div>
                        <p className="mt-2 inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
                          <span className="inline-flex items-center gap-1.5"><Eye className="h-3.5 w-3.5" /> {compact(slot.live_impressions)} live impressions</span>
                          <span className="inline-flex items-center gap-1.5"><MousePointerClick className="h-3.5 w-3.5" /> {compact(slot.live_clicks)} live clicks</span>
                          <span className="text-slate-400">created {formatDate(slot.created_at, { month: 'short', day: 'numeric' })}</span>
                        </p>
                      </div>
                      <Button variant="dangerSoft" size="iconSm" title="Remove placement" onClick={() => setSlotToDelete(slot)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>

                    <div className="flex flex-1 flex-col gap-4 px-5 pb-5 sm:px-6">
                      <div className="grid gap-4 lg:grid-cols-12">
                        <div className="lg:col-span-7">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-slate-400"><Code2 className="h-3.5 w-3.5" /> Embed snippet</span>
                            <CopyButton text={snippet} label="Copy snippet" size="sm" variant="secondary" />
                          </div>
                          <pre className="max-h-[148px] overflow-auto whitespace-pre-wrap break-all rounded-xl bg-ink-900 p-3.5 font-mono text-[11px] leading-relaxed text-slate-200">{snippet}</pre>
                          <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-600 hover:text-brand-700"><ExternalLink className="h-3.5 w-3.5" /> Open ad preview in a new tab</a>
                        </div>
                        <div className="lg:col-span-5">
                          <p className="mb-2 text-[11.5px] font-bold uppercase tracking-wider text-slate-400">Live preview</p>
                          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-2">
                            <iframe key={`${slot.id}-${slot.format}`} src={url} title={`${slot.name} preview`} width="100%" height={previewHeight(slot.format)} loading="lazy" className="block w-full rounded-lg border-0 bg-white" />
                          </div>
                        </div>
                      </div>
                      <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-slate-500">
                        {property.type === 'mobile_app'
                          ? 'This is a web preview of your mobile app placement. Embed the snippet in a WebView or use the mobile SDK; the preview falls back to web creatives.'
                          : 'Paste the snippet into your site where the ad should render. Each preview load counts as a real impression and adds live stats above.'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3.5"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><Wallet className="h-5 w-5" /></span><div><p className="font-display text-[15px] font-bold text-ink-900">Payments and revenue share</p><p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-slate-600">Your share is credited to your publisher balance automatically as ads deliver. You can track every transaction and request a payout from the Earnings page once you reach the minimum threshold.</p></div></div>
        <Link to="/publisher/earnings" className="shrink-0"><Button variant="secondary">View earnings</Button></Link>
      </div>

      {/* New placement modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Create an ad placement"
        subtitle={`Placements go live on ${property.name} as soon as you paste the snippet. A property can have up to 8 active placements.`}
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button loading={saving} onClick={addSlot} icon={<Plus className="h-4 w-4" />}>Create placement</Button></>}
      >
        {formError && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{formError}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Placement name" hint="Something you will recognise in your code, like “Homepage leaderboard”." className="sm:col-span-2"><input className="field" placeholder="e.g. Homepage leaderboard" value={form.name} onChange={(e) => setFormField('name', e.target.value)} /></Field>
          <Field label="Page placement">
            <select className="field" value={form.placement} onChange={(e) => setFormField('placement', e.target.value)}>{PLACEMENTS.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}</select>
          </Field>
          <Field label="Creative size">
            <select className="field" value={form.size} onChange={(e) => setFormField('size', e.target.value)}>{SIZES.map((s) => <option key={s} value={s}>{s === 'responsive' ? 'Responsive (fits container)' : s}</option>)}</select>
          </Field>
          <Field label="Ad format" hint="Display works everywhere. Native blends into feeds. Video needs a 640×360 or responsive space. Interstitial is best for apps." className="sm:col-span-2">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {FORMATS.map((f) => (
                <button type="button" key={f} onClick={() => setFormField('format', f)} className={`rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition ${form.format === f ? 'border-brand-400 bg-brand-50/60 text-brand-700 ring-4 ring-brand-500/10' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>{titleCase(f)}</button>
              ))}
            </div>
          </Field>
        </div>
        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-slate-50 px-4 py-3 text-[12px] leading-relaxed text-slate-500">
          {property.type === 'mobile_app' ? <Smartphone className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>After creating the placement, you get an embed snippet and a live preview. Unfilled slots show a house ad so your layout never breaks.</span>
        </div>
      </Modal>

      {/* Delete placement modal */}
      <Modal
        open={!!slotToDelete}
        onClose={() => setSlotToDelete(null)}
        title={`Remove “${slotToDelete?.name || 'placement'}”?`}
        subtitle="The embed snippet will stop serving ads immediately. Historical stats stay in your reports."
        size="sm"
        footer={<><Button variant="secondary" onClick={() => setSlotToDelete(null)}>Keep placement</Button><Button variant="danger" loading={deleting} onClick={deleteSlot} icon={<Trash2 className="h-4 w-4" />}>Remove placement</Button></>}
      >
        <p className="text-[13px] leading-relaxed text-slate-600">If the snippet is still on your site, visitors will see an empty space where the ad used to be. Remember to remove the code from your property as well.</p>
      </Modal>
    </div>
  );
}
