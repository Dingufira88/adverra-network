import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, LifeBuoy, RefreshCw, Send, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, Badge, Button, EmptyState, PageHeader, StatusBadge, Tabs } from '../../components/ui';
import { api } from '../../lib/api';
import { dateTime, timeAgo } from '../../lib/utils';

export default function AdminSupport() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState('open');
  const [sending, setSending] = useState(false);

  const loadList = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const d = await api.get('/admin/tickets');
      setTickets(d.tickets);
      setSelectedId((prev) => prev ?? (d.tickets[0]?.id ?? null));
    } catch (e: any) { toast.error(e.message || 'Could not load support tickets.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  const loadDetail = useCallback(async (id: number, silent = false) => {
    if (!silent) setDetailLoading(true);
    try {
      const d = await api.get(`/admin/tickets/${id}`);
      setDetail(d);
      setStatus(d.ticket.status);
    } catch (e: any) { toast.error(e.message || 'Could not load the ticket.'); }
    finally { setDetailLoading(false); }
  }, []);

  useEffect(() => {
    if (selectedId) { setReply(''); loadDetail(selectedId); }
  }, [selectedId, loadDetail]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: tickets.length, open: 0, in_progress: 0, resolved: 0 };
    for (const t of tickets) c[t.status] = (c[t.status] || 0) + 1;
    return c;
  }, [tickets]);

  const filtered = tickets.filter((t) => tab === 'all' || t.status === tab);

  const send = async (statusOverride?: string) => {
    if (!selectedId || !detail) return;
    const nextStatus = statusOverride || status;
    const text = reply.trim();
    if (!text && nextStatus === detail.ticket.status) { toast.error('Write a reply or change the ticket status.'); return; }
    setSending(true);
    try {
      const d = await api.post(`/admin/tickets/${selectedId}/reply`, { message: text, status: nextStatus });
      setDetail(d);
      setReply('');
      setStatus(d.ticket.status);
      toast.success(nextStatus === 'resolved' ? 'Reply sent and ticket marked resolved.' : text ? 'Reply sent to the partner.' : 'Ticket status updated.');
      await loadList(true);
    } catch (e: any) { toast.error(e.message); } finally { setSending(false); }
  };

  const tabs = [
    { value: 'all', label: 'All', count: counts.all }, { value: 'open', label: 'Open', count: counts.open },
    { value: 'in_progress', label: 'In progress', count: counts.in_progress }, { value: 'resolved', label: 'Resolved', count: counts.resolved },
  ];

  return (
    <div>
      <PageHeader
        title="Support inbox"
        subtitle="Help advertisers, creators and publishers with payments, campaigns, accounts and verification."
        actions={<Button variant="secondary" loading={refreshing} onClick={() => loadList(true)} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>}
      />

      <div className="mb-4"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>

      {loading ? <div className="card skeleton h-[480px]" /> : tickets.length === 0 ? (
        <div className="card"><EmptyState icon={LifeBuoy} title="No support tickets yet" text="When a partner contacts support, the conversation will appear here." /></div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <div className="space-y-2.5">
            {filtered.length === 0 ? (
              <div className="card"><EmptyState icon={LifeBuoy} title="No tickets here" text="Try another status filter." className="py-10" /></div>
            ) : filtered.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`w-full rounded-2xl border p-4 text-left transition-all ${selectedId === t.id ? 'border-brand-300 bg-white shadow-card ring-4 ring-brand-500/10' : 'border-slate-200/80 bg-white/70 hover:border-slate-300 hover:bg-white'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-1 text-[13.5px] font-bold text-ink-900">{t.subject}</p>
                  <StatusBadge status={t.status} />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Avatar name={t.user_name} color={t.user_role === 'creator' ? '#EC4899' : t.user_role === 'publisher' ? '#0EA5E9' : '#4F46E5'} size="xs" className="ring-0" />
                  <p className="truncate text-[11.5px] text-slate-500">{t.account_name || t.user_name} · {t.user_role}</p>
                </div>
                <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-slate-500">{t.last_message || 'No messages yet.'}</p>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400"><span className="inline-flex items-center gap-1.5"><Badge tone={t.priority === 'high' ? 'red' : t.priority === 'medium' ? 'amber' : 'slate'}>{t.priority}</Badge> {t.category}</span><span>{t.message_count} messages · {timeAgo(t.updated_at)}</span></div>
              </button>
            ))}
          </div>

          <div className="card flex min-h-[580px] flex-col overflow-hidden">
            {!selectedId || (!detail && detailLoading) ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-slate-400"><div className="skeleton h-3 w-32 rounded-full" /><div className="skeleton h-3 w-48 rounded-full" /></div>
            ) : !detail ? (
              <EmptyState icon={LifeBuoy} title="Select a ticket" text="Choose a conversation from the list to read and reply." className="flex-1" />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><h2 className="font-display text-[18px] font-bold text-ink-900">{detail.ticket.subject}</h2><StatusBadge status={detail.ticket.status} /></div>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-slate-500">
                      <span className="font-semibold text-slate-700">{detail.ticket.account_name || detail.ticket.user_name}</span>
                      <span>· {detail.ticket.user_name} ({detail.ticket.user_email})</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={detail.ticket.priority === 'high' ? 'red' : detail.ticket.priority === 'medium' ? 'amber' : 'slate'}>{detail.ticket.priority} priority</Badge>
                    <Badge tone="slate">{detail.ticket.category}</Badge>
                  </div>
                </div>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-slate-50/50 p-5 sm:p-6" style={{ maxHeight: '460px' }}>
                  {detail.messages.map((m: any) => {
                    const mine = m.sender_role === 'admin';
                    return (
                      <div key={m.id} className={`flex items-end gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}>
                        <Avatar name={m.sender_name} color={mine ? '#6C5CE7' : detail.ticket.user_role === 'creator' ? '#EC4899' : detail.ticket.user_role === 'publisher' ? '#0EA5E9' : '#4F46E5'} size="sm" className="ring-0" />
                        <div className={`max-w-[82%] ${mine ? 'items-end text-right' : ''}`}>
                          <p className="mb-1 text-[11px] text-slate-500"><span className="font-semibold text-slate-700">{mine ? 'You' : m.sender_name}</span> · {dateTime(m.created_at)}</p>
                          <div className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-left text-[13px] leading-relaxed ${mine ? 'rounded-br-md bg-brand-500 text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-700'}`}>{m.body}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-slate-100 p-4 sm:p-5">
                  <textarea className="field min-h-[86px]" placeholder="Write a helpful reply…" value={reply} onChange={(e) => setReply(e.target.value)} rows={3} />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-[11.5px] font-semibold text-slate-500" htmlFor="ticket-status">Status</label>
                      <select id="ticket-status" className="field h-9 w-auto py-0 text-[12.5px]" value={status} onChange={(e) => setStatus(e.target.value)}>
                        <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {detail.ticket.status !== 'resolved' ? (
                        <Button variant="secondary" size="sm" loading={sending} onClick={() => send('resolved')} icon={<CheckCircle2 className="h-3.5 w-3.5" />}>Mark resolved</Button>
                      ) : (
                        <Button variant="secondary" size="sm" loading={sending} onClick={() => send('open')} icon={<UserRound className="h-3.5 w-3.5" />}>Reopen ticket</Button>
                      )}
                      <Button size="sm" loading={sending} onClick={() => send()} icon={<Send className="h-3.5 w-3.5" />}>Send reply</Button>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[11px] text-slate-400">Replies are visible to the partner in their Support page immediately.</p>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
