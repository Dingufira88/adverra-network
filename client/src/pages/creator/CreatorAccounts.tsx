import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Info, Link2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import PlatformIcon from '../../components/PlatformIcon';
import { Badge, Button, EmptyState, Field, Modal, PageHeader, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { compact, formatDate, platformLabel, timeAgo } from '../../lib/utils';

const PLATFORM_OPTIONS = ['instagram', 'youtube', 'tiktok', 'facebook', 'x', 'snapchat', 'other'];

export default function CreatorAccounts() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ platform: 'instagram', handle: '', url: '', followers: '', engagement_rate: '' });
  const [disconnectTarget, setDisconnectTarget] = useState<any | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const load = useCallback(async () => {
    try { const d = await api.get('/creator/accounts'); setAccounts(d.accounts); }
    catch (e: any) { toast.error(e.message || 'Could not load social accounts.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const openModal = () => { setForm({ platform: 'instagram', handle: '', url: '', followers: '', engagement_rate: '' }); setError(''); setOpen(true); };

  const connect = async () => {
    setError('');
    if (!form.handle.trim()) { setError('Enter your account handle.'); return; }
    if (form.followers === '' || Number(form.followers) < 0) { setError('Enter your follower count.'); return; }
    setSaving(true);
    try {
      await api.post('/creator/accounts', { platform: form.platform, handle: form.handle.trim(), url: form.url.trim(), followers: Number(form.followers), engagement_rate: Number(form.engagement_rate) || 0 });
      toast.success('Account connected and sent for verification.');
      setOpen(false);
      await load();
    } catch (e: any) { setError(e.message || 'Could not connect the account.'); } finally { setSaving(false); }
  };

  const disconnect = async () => {
    if (!disconnectTarget) return;
    setDisconnecting(true);
    try {
      await api.delete(`/creator/accounts/${disconnectTarget.id}`);
      toast.success(`${disconnectTarget.handle} was disconnected.`);
      setDisconnectTarget(null);
      await load();
    } catch (e: any) { toast.error(e.message); } finally { setDisconnecting(false); }
  };

  const verified = accounts.filter((a) => a.status === 'verified');
  const pending = accounts.filter((a) => a.status === 'pending');
  const rejected = accounts.filter((a) => a.status === 'rejected');

  return (
    <div>
      <PageHeader
        title="Social accounts"
        subtitle="Connect the channels you create on. Verified accounts unlock brand deals that match your platform and audience."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={openModal}>Connect account</Button>}
      />

      <div className="mb-5 grid gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:grid-cols-3 sm:p-6">
        {[
          { icon: Link2, title: '1. Connect your account', text: 'Add your handle, profile link, follower count and engagement rate.', tone: 'bg-brand-50 text-brand-600' },
          { icon: ShieldCheck, title: '2. We verify ownership', text: 'Our team checks the account. Verified badges usually appear quickly.', tone: 'bg-amber-50 text-amber-600' },
          { icon: CheckCircle2, title: '3. Apply to brand deals', text: 'Use verified accounts to apply for paid collaborations that fit your niche.', tone: 'bg-emerald-50 text-emerald-600' },
        ].map((s) => (
          <div key={s.title} className="flex items-start gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${s.tone}`}><s.icon className="h-[18px] w-[18px]" /></span>
            <div><p className="text-[13px] font-bold text-ink-900">{s.title}</p><p className="mt-1 text-[12px] leading-relaxed text-slate-500">{s.text}</p></div>
          </div>
        ))}
      </div>

      {loading ? <div className="card skeleton h-[320px]" /> : accounts.length === 0 ? (
        <div className="card">
          <EmptyState icon={Link2} title="Connect your first social account" text="Instagram, YouTube, TikTok, Facebook, X, Snapchat and other platforms are supported. Verified accounts can apply for brand sponsorships." action={<Button icon={<Plus className="h-4 w-4" />} onClick={openModal}>Connect account</Button>} />
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-[12px] font-semibold text-slate-500">
            <Badge tone="green" dot>{verified.length} verified</Badge><Badge tone="amber" dot>{pending.length} pending</Badge>{rejected.length > 0 && <Badge tone="red" dot>{rejected.length} rejected</Badge>}
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {accounts.map((a) => {
              const canDisconnect = !['applied', 'accepted', 'submitted', 'approved'].includes(a.deal_state || '');
              return (
                <div key={a.id} className="card flex flex-col p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3"><PlatformIcon platform={a.platform} size="lg" /><div><p className="text-[14px] font-bold text-ink-900">{platformLabel(a.platform, true)}</p><p className="text-[12.5px] text-slate-500">{a.handle}</p></div></div>
                    <StatusBadge status={a.status} />
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 px-3.5 py-3"><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Followers</p><p className="mt-1 font-display text-[19px] font-extrabold text-ink-900">{compact(a.followers)}</p></div>
                    <div className="rounded-xl bg-slate-50 px-3.5 py-3"><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Engagement</p><p className="mt-1 font-display text-[19px] font-extrabold text-ink-900">{Number(a.engagement_rate).toFixed(1)}%</p></div>
                  </div>
                  {a.status === 'pending' && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-[12px] leading-relaxed text-amber-800"><Clock className="mt-0.5 h-4 w-4 shrink-0" /><span>Submitted {timeAgo(a.created_at)}. Our team is verifying ownership — this usually takes less than a day.</span></div>
                  )}
                  {a.status === 'verified' && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-emerald-50 px-3.5 py-3 text-[12px] leading-relaxed text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><span>Verified {a.verified_at ? formatDate(a.verified_at) : ''}. You can use this account to apply for deals on {platformLabel(a.platform, true)}.</span></div>
                  )}
                  {a.status === 'rejected' && (
                    <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-3 text-[12px] leading-relaxed text-rose-700"><span className="font-semibold">Not verified:</span> {a.rejection_reason || 'We could not confirm ownership of this account.'}</div>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-5">
                    {a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-brand-600 hover:text-brand-700"><ExternalLink className="h-3.5 w-3.5 shrink-0" /><span className="truncate">View profile</span></a> : <span />}
                    <Button size="sm" variant="dangerSoft" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDisconnectTarget(a)}>Disconnect</Button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Connect a social account"
        subtitle="In production this opens the platform's secure OAuth flow. In this demo, enter your account details and our team will verify them."
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={saving} onClick={connect} icon={<Plus className="h-4 w-4" />}>Connect account</Button></>}
      >
        {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{error}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Platform"><select className="field" value={form.platform} onChange={(e) => set('platform', e.target.value)}>{PLATFORM_OPTIONS.map((p) => <option key={p} value={p}>{platformLabel(p, true)}</option>)}</select></Field>
          <Field label="Handle or username"><input className="field" placeholder="@yourhandle" value={form.handle} onChange={(e) => set('handle', e.target.value)} /></Field>
          <Field label="Profile URL" hint="We use this link to check ownership." className="sm:col-span-2"><input className="field" placeholder="https://instagram.com/yourhandle" value={form.url} onChange={(e) => set('url', e.target.value)} /></Field>
          <Field label="Followers"><input type="number" min="0" className="field" placeholder="e.g. 45000" value={form.followers} onChange={(e) => set('followers', e.target.value)} /></Field>
          <Field label="Engagement rate (%)" hint="Average likes, comments and shares as a share of followers."><input type="number" min="0" max="100" step="0.1" className="field" placeholder="e.g. 4.8" value={form.engagement_rate} onChange={(e) => set('engagement_rate', e.target.value)} /></Field>
        </div>
        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-slate-50 px-4 py-3 text-[12px] leading-relaxed text-slate-500"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>We never ask for your social media password. The account starts as <strong>Pending</strong> until an admin verifies it.</span></div>
      </Modal>

      <Modal
        open={!!disconnectTarget}
        onClose={() => setDisconnectTarget(null)}
        title={`Disconnect ${disconnectTarget?.handle || 'this account'}?`}
        subtitle="You will no longer be able to apply to deals that require this platform. Your existing deals stay in your history."
        size="sm"
        footer={<><Button variant="secondary" onClick={() => setDisconnectTarget(null)}>Keep account</Button><Button variant="danger" loading={disconnecting} onClick={disconnect} icon={<Trash2 className="h-4 w-4" />}>Disconnect</Button></>}
      >
        <p className="text-[13px] leading-relaxed text-slate-600">If you have active or completed deals linked to this account, the system will not let you disconnect it.</p>
      </Modal>
    </div>
  );
}
