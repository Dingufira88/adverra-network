import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Eye, MousePointerClick, RefreshCw, Search, ShieldAlert, ShieldCheck, TrendingUp, Wallet, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, EmptyState, PageHeader, PromptModal, StatCard, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { timeAgo } from '../../lib/utils';

const RULE_ICONS: Record<string, any> = { click_velocity: MousePointerClick, duplicate_click: Copy, ctr_anomaly: TrendingUp, budget_guard: Wallet };

function Metadata({ metadata }: { metadata: any }) {
  const entries = Object.entries(metadata || {});
  if (!entries.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {entries.map(([k, v]) => (
        <span key={k} className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2 py-1 text-[11px] text-slate-600">
          <span className="font-semibold text-slate-400">{k.replace(/_/g, ' ')}:</span>
          <span className="max-w-[240px] truncate font-medium">{Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
        </span>
      ))}
    </div>
  );
}

export default function AdminFraud() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('active');
  const [busy, setBusy] = useState<number | null>(null);
  const [resolveTarget, setResolveTarget] = useState<{ alert: any; action: 'resolved' | 'dismissed' } | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const d = await api.get('/admin/fraud');
      setData(d);
    } catch (e: any) { toast.error(e.message || 'Could not load the fraud center.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const list = data?.alerts || [];
    return {
      active: list.filter((a: any) => ['open', 'investigating'].includes(a.status)).length,
      open: list.filter((a: any) => a.status === 'open').length,
      investigating: list.filter((a: any) => a.status === 'investigating').length,
      resolved: list.filter((a: any) => a.status === 'resolved').length,
      dismissed: list.filter((a: any) => a.status === 'dismissed').length,
    };
  }, [data]);

  const filtered = useMemo(() => {
    const list = data?.alerts || [];
    if (tab === 'active') return list.filter((a: any) => ['open', 'investigating'].includes(a.status));
    return list.filter((a: any) => a.status === tab);
  }, [data, tab]);

  const investigate = async (id: number) => {
    setBusy(id);
    try {
      await api.post(`/admin/fraud/${id}`, { status: 'investigating' });
      toast.success('Alert moved to investigating.');
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const confirmClose = async (note: string) => {
    if (!resolveTarget) return;
    setBusy(resolveTarget.alert.id);
    try {
      await api.post(`/admin/fraud/${resolveTarget.alert.id}`, { status: resolveTarget.action, note: note || undefined });
      toast.success(resolveTarget.action === 'resolved' ? 'Alert resolved and closed.' : 'Alert dismissed.');
      setResolveTarget(null);
      await load(true);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  if (loading || !data) {
    return (
      <div>
        <PageHeader title="Fraud center" subtitle="Detect fraudulent clicks, fake views, bot traffic and suspicious engagement before it costs anyone." />
        <div className="card skeleton h-[420px]" />
      </div>
    );
  }

  const { stats, rules } = data;
  const tabs = [
    { value: 'active', label: 'Active', count: counts.active }, { value: 'open', label: 'Open', count: counts.open },
    { value: 'investigating', label: 'Investigating', count: counts.investigating }, { value: 'resolved', label: 'Resolved', count: counts.resolved },
    { value: 'dismissed', label: 'Dismissed', count: counts.dismissed },
  ];

  return (
    <div>
      <PageHeader
        title="Fraud center"
        subtitle="Detect fraudulent clicks, fake views, bot traffic and suspicious engagement before it costs anyone."
        actions={<Button variant="secondary" loading={refreshing} onClick={() => load(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Open alerts" value={stats.open} icon={ShieldAlert} tone="rose" hint={`${counts.active} active including investigations`} />
        <StatCard label="High severity" value={stats.high} icon={AlertTriangle} tone="amber" hint="Needs attention first" />
        <StatCard label="Investigating" value={stats.investigating} icon={Eye} tone="brand" hint="Alerts being reviewed by the team" />
        <StatCard label="Blocked events" value={stats.blockedEvents} icon={ShieldCheck} tone="mint" hint={`${stats.billedEvents} clean billable events recorded`} />
      </div>

      <div className="mb-5">
        <div className="mb-3">
          <h2 className="font-display text-[17px] font-bold text-ink-900">Always-on protection rules</h2>
          <p className="mt-1 text-[12.5px] text-slate-500">These limits run on every ad request and click. Change them in Settings.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {rules.map((r: any) => {
            const Icon = RULE_ICONS[r.key] || ShieldCheck;
            return (
              <div key={r.key} className="card p-5">
                <div className="flex items-center justify-between gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-[18px] w-[18px]" /></span><Badge tone="green" dot>Active</Badge></div>
                <p className="mt-3.5 text-[13px] font-bold text-ink-900">{r.label}</p>
                <p className="mt-1 font-display text-[17px] font-extrabold tracking-tight text-brand-600">{r.value}</p>
                <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">{r.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        <p className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-400"><ShieldCheck className="h-3.5 w-3.5" /> Suspicious events are never billed and never earn partner revenue.</p>
      </div>

      {filtered.length === 0 ? (
        <div className="card"><EmptyState icon={CheckCircle2} title="No alerts in this view" text="The fraud engine is running. New alerts will appear here as soon as a rule is triggered." /></div>
      ) : (
        <div className="space-y-4">
          {filtered.map((a: any) => (
            <div key={a.id} className="card p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={a.severity} />
                    <Badge tone="slate">{a.type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}</Badge>
                    <StatusBadge status={a.status} />
                    <span className="text-[11.5px] text-slate-400">Detected {timeAgo(a.detected_at)}</span>
                  </div>
                  <h3 className="mt-2.5 font-display text-[17px] font-bold text-ink-900">{a.title}</h3>
                  <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-slate-600">{a.description}</p>
                  <Metadata metadata={a.metadata} />
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
                    {a.campaign_name && <span><span className="text-slate-400">Campaign:</span> <span className="font-semibold text-slate-700">{a.campaign_name}</span></span>}
                    {a.property_name && <span><span className="text-slate-400">Placement owner:</span> <span className="font-semibold text-slate-700">{a.property_name}</span></span>}
                  </div>
                  {a.resolution_note && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[12.5px] leading-relaxed text-slate-600">
                      <span className="font-semibold text-slate-800">Resolution note:</span> {a.resolution_note}
                      {a.resolved_at && <span className="ml-1 text-slate-400">· closed {timeAgo(a.resolved_at)}</span>}
                    </div>
                  )}
                </div>
                {['open', 'investigating'].includes(a.status) && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                    {a.status === 'open' && <Button size="sm" variant="secondary" loading={busy === a.id} icon={<Search className="h-3.5 w-3.5" />} onClick={() => investigate(a.id)}>Start investigating</Button>}
                    <Button size="sm" variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => setResolveTarget({ alert: a, action: 'resolved' })}>Resolve</Button>
                    <Button size="sm" variant="dangerSoft" icon={<X className="h-3.5 w-3.5" />} onClick={() => setResolveTarget({ alert: a, action: 'dismissed' })}>Dismiss</Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <PromptModal
        open={!!resolveTarget}
        onClose={() => setResolveTarget(null)}
        title={resolveTarget?.action === 'resolved' ? 'Resolve this alert?' : 'Dismiss this alert?'}
        description={resolveTarget?.action === 'resolved' ? 'Record what you found and the action you took. This closes the alert.' : 'Dismiss alerts that turned out to be legitimate activity. Add a short note for the record.'}
        label={resolveTarget?.action === 'resolved' ? 'Resolution note' : 'Dismissal note'}
        placeholder={resolveTarget?.action === 'resolved' ? 'e.g. Confirmed bot traffic from one IP. Traffic filtered; no payout released.' : 'e.g. Spike explained by a newsletter launch. Traffic is legitimate.'}
        confirmLabel={resolveTarget?.action === 'resolved' ? 'Resolve alert' : 'Dismiss alert'}
        tone={resolveTarget?.action === 'resolved' ? 'success' : 'primary'}
        required={false}
        loading={busy === resolveTarget?.alert?.id}
        onConfirm={confirmClose}
      />
    </div>
  );
}
