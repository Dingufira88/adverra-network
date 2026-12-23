import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, LifeBuoy, MessageSquare, Plus, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, Badge, Button, EmptyState, Field, Modal, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { dateTime, timeAgo } from '../lib/utils';

const CATEGORIES = [
  { value: 'payment', label: 'Payments & payouts', desc: 'Withdrawals, invoices, billing or balances' },
  { value: 'campaign', label: 'Campaigns & ads', desc: 'Campaign setup, delivery, creatives or placements' },
  { value: 'account', label: 'Account & verification', desc: 'Registration, approvals or profile details' },
  { value: 'fraud', label: 'Fraud or abuse', desc: 'Suspicious traffic, clicks or policy concerns' },
  { value: 'other', label: 'Something else', desc: 'Anything that does not fit above' },
];
const PRIORITIES = [
  { value: 'low', label: 'Low', desc: 'General question' },
  { value: 'medium', label: 'Medium', desc: 'Affecting my work' },
  { value: 'high', label: 'High', desc: 'Urgent or money at risk' },
];
const catLabel = (v: string) => CATEGORIES.find((c) => c.value === v)?.label || 'Other';

export default function Support() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [thread, setThread] = useState<any>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState({ subject: '', category: 'payment', priority: 'medium', message: '' });
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadTickets = useCallback(async (selectFirst = false) => {
    try {
      const d = await api.get('/support/tickets');
      setTickets(d.tickets);
      if (selectFirst && d.tickets.length > 0) setSelectedId((cur) => cur ?? d.tickets[0].id);
    } catch (e: any) { toast.error(e.message || 'Could not load your support tickets.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadTickets(true); }, [loadTickets]);

  const openThread = useCallback(async (id: number) => {
    setSelectedId(id);
    setThreadLoading(true);
    setThread(null);
    try { setThread(await api.get(`/support/tickets/${id}`)); }
    catch (e: any) { toast.error(e.message || 'Could not open this conversation.'); }
    finally { setThreadLoading(false); }
  }, []);

  useEffect(() => {
    if (selectedId && (!thread || thread.ticket?.id !== selectedId)) openThread(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    if (thread?.messages?.length) bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [thread?.messages?.length]);

  const selectTicket = (id: number) => {
    if (id === selectedId && thread?.ticket?.id === id) return;
    openThread(id);
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !reply.trim() || sending) return;
    setSending(true);
    try {
      const d = await api.post(`/support/tickets/${selectedId}/messages`, { message: reply.trim() });
      setThread(d);
      setReply('');
      setTickets((list) => list.map((t) => (t.id === selectedId ? { ...t, ...d.ticket, message_count: d.messages.length } : t)));
    } catch (err: any) { toast.error(err.message || 'Could not send your reply.'); } finally { setSending(false); }
  };

  const openComposer = () => { setForm({ subject: '', category: 'payment', priority: 'medium', message: '' }); setFormError(''); setComposerOpen(true); };

  const createTicket = async () => {
    setFormError('');
    if (form.subject.trim().length < 4) { setFormError('Add a short subject so we can route your request.'); return; }
    if (form.message.trim().length < 10) { setFormError('Describe your question or issue in a little more detail (at least 10 characters).'); return; }
    setCreating(true);
    try {
      const d = await api.post('/support/tickets', { ...form, subject: form.subject.trim(), message: form.message.trim() });
      setComposerOpen(false);
      toast.success('Ticket created. Our team will reply here soon.');
      await loadTickets(false);
      await openThread(d.ticket.id);
    } catch (e: any) { setFormError(e.message || 'Could not create the ticket.'); } finally { setCreating(false); }
  };

  const selectedTicket = tickets.find((t) => t.id === selectedId);
  const activeTicket = thread?.ticket || selectedTicket;

  return (
    <div>
      <PageHeader
        title="Help & support"
        subtitle="Questions about payments, campaigns, accounts or fraud? Open a ticket and our team will reply in the conversation."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={openComposer}>New ticket</Button>}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Ticket list */}
        <div className={`card overflow-hidden lg:col-span-4 ${selectedId ? 'hidden lg:block' : ''}`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <h2 className="font-display text-[16px] font-bold text-ink-900">Your tickets</h2>
            <Badge tone="slate">{tickets.length}</Badge>
          </div>
          {loading ? (
            <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-[74px] rounded-xl" />)}</div>
          ) : tickets.length === 0 ? (
            <EmptyState icon={LifeBuoy} title="No tickets yet" text="Need help? Create a ticket and our support team will get back to you in the same conversation." action={<Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openComposer}>New ticket</Button>} />
          ) : (
            <div className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto">
              {tickets.map((t) => {
                const active = t.id === selectedId;
                return (
                  <button key={t.id} type="button" onClick={() => selectTicket(t.id)} className={`block w-full px-5 py-4 text-left transition ${active ? 'bg-brand-50/60' : 'hover:bg-slate-50/70'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className={`min-w-0 flex-1 text-[13px] font-bold leading-snug ${active ? 'text-brand-700' : 'text-ink-900'}`}>{t.subject}</p>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="mt-1.5 truncate text-[11.5px] text-slate-500">{catLabel(t.category)} · {t.priority} priority</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1.5"><MessageSquare className="h-3 w-3" /> {t.message_count} {t.message_count === 1 ? 'message' : 'messages'}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {timeAgo(t.updated_at)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Conversation */}
        <div className={`card flex min-h-[520px] flex-col overflow-hidden lg:col-span-8 ${selectedId ? '' : 'hidden lg:flex'}`}>
          {!activeTicket ? (
            <div className="flex flex-1 items-center justify-center"><EmptyState icon={LifeBuoy} title="Start a conversation" text="Create a support ticket and our team will reply here. You will also see all replies from the Adverra support team in this thread." action={<Button icon={<Plus className="h-4 w-4" />} onClick={openComposer}>New ticket</Button>} /></div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-start gap-3">
                  <button type="button" onClick={() => { setSelectedId(null); setThread(null); }} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 lg:hidden" aria-label="Back to tickets"><ArrowLeft className="h-4 w-4" /></button>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-[16px] font-bold text-ink-900">{activeTicket.subject}</h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px] text-slate-500">
                      <Badge tone="slate">{catLabel(activeTicket.category)}</Badge>
                      <StatusBadge status={activeTicket.status} />
                      <span>Opened {dateTime(activeTicket.created_at)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 px-5 py-5 sm:px-6" style={{ maxHeight: '520px' }}>
                {threadLoading || !thread ? (
                  <div className="flex h-full min-h-[220px] items-center justify-center gap-2 text-[13px] text-slate-500"><Spinner /> Loading conversation…</div>
                ) : (
                  <>
                    {thread.messages.map((m: any) => {
                      const mine = m.sender_role !== 'admin';
                      return (
                        <div key={m.id} className={`flex items-end gap-2.5 ${mine ? 'justify-end' : 'justify-start'}`}>
                          {!mine && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-900 text-[10px] font-bold text-white">AD</span>}
                          <div className={`max-w-[86%] sm:max-w-[72%] ${mine ? 'items-end' : 'items-start'} flex flex-col`}>
                            <p className="mb-1 px-1 text-[11px] font-semibold text-slate-500">{mine ? 'You' : `${m.sender_name} · Adverra support`}</p>
                            <div className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-[13px] leading-relaxed shadow-sm ${mine ? 'rounded-br-md bg-brand-500 text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-700'}`}>{m.body}</div>
                            <p className="mt-1 px-1 text-[10.5px] text-slate-400">{dateTime(m.created_at)}</p>
                          </div>
                          {mine && <Avatar name={m.sender_name || user?.name} color={user?.avatar_color} size="sm" className="ring-0" />}
                        </div>
                      );
                    })}
                    {thread.ticket.status === 'resolved' && (
                      <div className="flex items-center justify-center gap-2 py-2 text-[12px] font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> This ticket was marked resolved. Reply to reopen it.</div>
                    )}
                    <div ref={bottomRef} />
                  </>
                )}
              </div>

              <form onSubmit={sendReply} className="border-t border-slate-100 bg-white px-5 py-4 sm:px-6">
                <label className="label" htmlFor="support-reply">Reply to the conversation</label>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                  <textarea id="support-reply" className="field min-h-[46px] flex-1 resize-y" rows={2} placeholder="Write your message…" value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) sendReply(e as any); }} />
                  <Button type="submit" loading={sending} disabled={!reply.trim() || threadLoading} icon={<Send className="h-4 w-4" />}>Send reply</Button>
                </div>
                <p className="mt-2 text-[11px] text-slate-400">Replies from the Adverra support team appear in this thread. We usually answer within one business day.</p>
              </form>
            </>
          )}
        </div>
      </div>

      {/* New ticket modal */}
      <Modal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        title="Open a support ticket"
        subtitle="Tell us what you need. The more detail you share, the faster we can solve it."
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setComposerOpen(false)}>Cancel</Button><Button loading={creating} onClick={createTicket} icon={<Send className="h-4 w-4" />}>Create ticket</Button></>}
      >
        {formError && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{formError}</div>}
        <div className="space-y-4">
          <Field label="Subject"><input className="field" placeholder="e.g. Payout request still pending" value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} maxLength={120} /></Field>
          <Field label="What is this about?">
            <select className="field" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
          </Field>
          <Field label="Priority">
            <div className="grid grid-cols-3 gap-2.5">
              {PRIORITIES.map((p) => (
                <button type="button" key={p.value} onClick={() => setForm((f) => ({ ...f, priority: p.value }))} className={`rounded-xl border px-3 py-2.5 text-left transition ${form.priority === p.value ? 'border-brand-400 bg-brand-50/60 ring-4 ring-brand-500/10' : 'border-slate-200 hover:border-slate-300'}`}>
                  <span className={`block text-[12.5px] font-bold ${form.priority === p.value ? 'text-brand-700' : 'text-ink-900'}`}>{p.label}</span>
                  <span className="mt-0.5 block text-[10.5px] leading-snug text-slate-500">{p.desc}</span>
                </button>
              ))}
            </div>
          </Field>
          <Field label="Message" hint="Include campaign names, payout IDs or account emails where relevant.">
            <textarea className="field min-h-[120px]" rows={5} placeholder="Describe your question or issue…" value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} maxLength={2000} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
