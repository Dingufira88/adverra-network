import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, CheckCircle2, Copy, Globe, Plus, RefreshCw, Settings2, ShieldCheck, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Button, CopyButton, EmptyState, Field, Modal, PageHeader, StatCard, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { CATEGORIES, compact, copyText, formatDate, money } from '../../lib/utils';

export default function PublisherProperties() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'website', url: '', category: 'Technology', monthly_audience: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<any | null>(null);
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try { setData(await api.get('/publisher/properties')); }
    catch (e: any) { toast.error(e.message || 'Could not load properties.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const openAdd = () => { setForm({ name: '', type: 'website', url: '', category: 'Technology', monthly_audience: '' }); setError(''); setAddOpen(true); };

  const addProperty = async () => {
    setError('');
    if (!form.name.trim()) { setError('Enter a name for your property.'); return; }
    if (!/^https?:\/\/.+/.test(form.url.trim())) { setError('Enter a valid URL starting with https://.'); return; }
    setSaving(true);
    try {
      await api.post('/publisher/properties', { ...form, name: form.name.trim(), url: form.url.trim(), monthly_audience: Number(form.monthly_audience) || 0 });
      toast.success('Property added. Verify ownership to unlock ad placements.');
      setAddOpen(false);
      await load(true);
    } catch (e: any) { setError(e.message || 'Could not add the property.'); } finally { setSaving(false); }
  };

  const openVerify = (p: any) => { setVerifyTarget(p); setCode(''); setVerifyError(''); };
  const verify = async () => {
    if (!verifyTarget) return;
    setVerifyError('');
    if (!code.trim()) { setVerifyError('Enter the verification code.'); return; }
    setVerifying(true);
    try {
      await api.post(`/publisher/properties/${verifyTarget.id}/verify`, { code: code.trim() });
      toast.success(`${verifyTarget.name} is verified. You can now create ad placements.`);
      setVerifyTarget(null);
      await load(true);
    } catch (e: any) { setVerifyError(e.message || 'Verification failed.'); } finally { setVerifying(false); }
  };

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="My properties" subtitle="Register websites and apps, verify ownership and create ad placements." />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="card skeleton h-[310px]" />)}</div>
      </div>
    );
  }

  const { properties } = data;
  const verified = properties.filter((p: any) => p.status === 'verified');
  const pending = properties.filter((p: any) => p.status === 'pending');
  const slots = verified.reduce((a: number, p: any) => a + p.slot_count, 0);

  return (
    <div>
      <PageHeader
        title="My properties"
        subtitle="Register websites and apps, verify ownership and create ad placements that earn from every visit."
        actions={
          <>
            <Button variant="secondary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={openAdd}>Add property</Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Verified properties" value={verified.length} icon={BadgeCheck} tone="mint" hint={`${pending.length} pending verification`} />
        <StatCard label="Active placements" value={slots} icon={Settings2} tone="brand" hint="Across all verified properties" />
        <StatCard label="Impressions (30 days)" value={compact(properties.reduce((a: number, p: any) => a + p.impressions, 0))} icon={ShieldCheck} tone="sky" hint="Served on verified placements" />
        <StatCard label="Revenue (30 days)" value={money(properties.reduce((a: number, p: any) => a + p.revenue, 0))} icon={Globe} tone="amber" hint="Your share of ad delivery" />
      </div>

      {properties.length === 0 ? (
        <div className="card">
          <EmptyState icon={Globe} title="Add your first website or app" text="Register a property, verify ownership with the code we generate, then create ad placements. One line of embed code is all it takes to start earning." action={<Button icon={<Plus className="h-4 w-4" />} onClick={openAdd}>Add property</Button>} />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {properties.map((p: any) => (
            <div key={p.id} className="card flex flex-col p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3"><PlatformIcon platform={p.type} size="lg" /><div className="min-w-0"><p className="truncate text-[15px] font-bold text-ink-900">{p.name}</p><p className="truncate text-[11.5px] text-slate-500">{p.type === 'website' ? 'Website' : 'Mobile app'} · {p.category}</p></div></div>
                <StatusBadge status={p.status} />
              </div>
              <p className="mt-3 truncate text-[12px] text-slate-500">{p.url}</p>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-slate-50 px-2.5 py-2.5"><p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Revenue</p><p className="mt-1 font-display text-[15px] font-extrabold text-ink-900">{money(p.revenue, 0)}</p></div>
                <div className="rounded-xl bg-slate-50 px-2.5 py-2.5"><p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Impressions</p><p className="mt-1 font-display text-[15px] font-extrabold text-ink-900">{compact(p.impressions)}</p></div>
                <div className="rounded-xl bg-slate-50 px-2.5 py-2.5"><p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">CTR</p><p className="mt-1 font-display text-[15px] font-extrabold text-ink-900">{p.ctr}%</p></div>
              </div>

              {p.status === 'pending' && (
                <div className="mt-4 rounded-xl border border-amber-200/70 bg-amber-50/70 px-3.5 py-3">
                  <p className="text-[11.5px] font-semibold text-amber-900">Ownership verification code</p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                    <span className="font-mono text-[13px] font-bold tracking-wider text-ink-900">{p.verification_code}</span>
                    <CopyButton text={p.verification_code} label="Copy" size="sm" variant="ghost" />
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-amber-800">Demo: enter this code after clicking Verify ownership. An admin can also approve the property.</p>
                </div>
              )}
              {p.status === 'verified' && (
                <p className="mt-4 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-emerald-800">{p.slot_count > 0 ? `${p.slot_count} active ${p.slot_count === 1 ? 'placement' : 'placements'} · ${compact(p.monthly_audience)} monthly audience · verified ${p.verified_at ? formatDate(p.verified_at) : ''}` : `Verified ${p.verified_at ? formatDate(p.verified_at) : ''}. Create your first placement to start serving ads.`}</p>
              )}
              {p.status === 'rejected' && <p className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-rose-700"><span className="font-semibold">Not approved:</span> {p.rejection_reason || 'Ownership could not be confirmed.'}</p>}

              <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                {p.status === 'verified' ? (
                  <>
                    <Link to={`/publisher/properties/${p.id}`} className="flex-1"><Button className="w-full" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Manage placements</span></Button></Link>
                    <Link to={`/publisher/properties/${p.id}`}><Button variant="secondary" size="icon" title="Property analytics"><Globe className="h-4 w-4" /></Button></Link>
                  </>
                ) : p.status === 'pending' ? (
                  <Button className="w-full" onClick={() => openVerify(p)} icon={<ShieldCheck className="h-4 w-4" />}>Verify ownership</Button>
                ) : (
                  <Button className="w-full" variant="secondary" onClick={() => openVerify(p)} icon={<ShieldCheck className="h-4 w-4" />}>Try verification again</Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3.5"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><ShieldCheck className="h-5 w-5" /></span><div><p className="font-display text-[15px] font-bold text-ink-900">How verification and payouts work</p><p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-slate-600">Add your property and copy its verification code. Enter the code to confirm ownership, or wait for an admin to approve it. Every verified property can host up to 8 placements. Your share of each billable impression, click or conversion is credited to your balance automatically.</p></div></div>
        <Link to="/publisher/earnings" className="shrink-0"><Button variant="secondary" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">View earnings</span></Button></Link>
      </div>

      {/* Add property modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add a website or mobile app"
        subtitle="We generate a verification code so you can confirm ownership before placements go live."
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button loading={saving} onClick={addProperty} icon={<Plus className="h-4 w-4" />}>Add property</Button></>}
      >
        {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{error}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Property name" className="sm:col-span-2"><input className="field" placeholder="e.g. The Daily Byte" value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Property type">
            <div className="grid grid-cols-2 gap-2.5">
              {[{ v: 'website', l: 'Website', icon: Globe }, { v: 'mobile_app', l: 'Mobile app', icon: Smartphone }].map((t) => (
                <button type="button" key={t.v} onClick={() => set('type', t.v)} className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition ${form.type === t.v ? 'border-brand-400 bg-brand-50/60 text-brand-700 ring-4 ring-brand-500/10' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}><t.icon className="h-4 w-4" />{t.l}</button>
              ))}
            </div>
          </Field>
          <Field label="Category"><select className="field" value={form.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
          <Field label={form.type === 'website' ? 'Website URL' : 'App website or store URL'} className="sm:col-span-2"><input className="field" placeholder="https://your-property.com" value={form.url} onChange={(e) => set('url', e.target.value)} /></Field>
          <Field label="Monthly audience" hint="Approximate monthly visitors or active users. This helps match relevant campaigns." className="sm:col-span-2"><input type="number" min="0" className="field" placeholder="e.g. 120000" value={form.monthly_audience} onChange={(e) => set('monthly_audience', e.target.value)} /></Field>
        </div>
        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-slate-50 px-4 py-3 text-[12px] leading-relaxed text-slate-500"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><span>Your property starts as <strong>Pending</strong>. You can create placements right after ownership is verified.</span></div>
      </Modal>

      {/* Verify modal */}
      <Modal
        open={!!verifyTarget}
        onClose={() => setVerifyTarget(null)}
        title={`Verify ownership of ${verifyTarget?.name || 'your property'}`}
        subtitle="Enter the verification code shown on the property card. This confirms you control the website or app."
        size="md"
        footer={<><Button variant="secondary" onClick={() => setVerifyTarget(null)}>Cancel</Button><Button loading={verifying} onClick={verify} icon={<ShieldCheck className="h-4 w-4" />}>Verify ownership</Button></>}
      >
        {verifyError && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{verifyError}</div>}
        {verifyTarget && (
          <>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Demo verification code</p><p className="mt-0.5 font-mono text-[15px] font-bold tracking-wider text-ink-900">{verifyTarget.verification_code}</p></div>
              <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={async () => { const ok = await copyText(verifyTarget.verification_code); if (ok) toast.success('Code copied.'); }}>Copy code</Button>
            </div>
            <div className="mt-4">
              <label className="label">Verification code</label>
              <input className="field font-mono uppercase tracking-wider" placeholder="ADR-XXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoFocus />
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">In production this code is placed in your site's HTML meta tag or app manifest. An admin can also verify your property from the approvals queue.</p>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
