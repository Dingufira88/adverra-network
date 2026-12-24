import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownRight, ArrowUpRight, Check, Copy, Inbox, Loader2, Minus, X, type LucideIcon } from 'lucide-react';
import { copyText, initials, titleCase } from '../lib/utils';

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

/* ---------------------------------- Button --------------------------------- */
type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'dangerSoft' | 'dark' | 'success';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'iconSm';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-brand-500 text-white hover:bg-brand-600 shadow-[0_8px_20px_-8px_rgba(91,75,245,.65)]',
  secondary: 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger: 'bg-rose-500 text-white hover:bg-rose-600 shadow-[0_8px_20px_-8px_rgba(244,63,94,.6)]',
  dangerSoft: 'bg-rose-50 text-rose-600 hover:bg-rose-100',
  dark: 'bg-ink-900 text-white hover:bg-ink-800 shadow-[0_8px_20px_-8px_rgba(17,19,38,.55)]',
  success: 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-[0_8px_20px_-8px_rgba(16,185,129,.6)]',
};
const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-[10px]',
  md: 'h-10 px-4 text-[13.5px] rounded-xl',
  lg: 'h-12 px-5 text-sm rounded-xl',
  icon: 'h-10 w-10 rounded-xl',
  iconSm: 'h-8 w-8 rounded-[10px]',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', loading, icon, children, className, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all duration-150 focus-visible:ring-4 focus-visible:ring-brand-500/20 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        buttonVariants[variant], buttonSizes[size], className
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

/* ---------------------------------- Badge ---------------------------------- */
export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'slate' | 'pink' | 'mint';
const toneClasses: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  mint: 'bg-teal-50 text-teal-700 ring-teal-600/10',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/10',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/10',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/10',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/10',
  pink: 'bg-pink-50 text-pink-700 ring-pink-600/10',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/10',
};
const toneDots: Record<Tone, string> = {
  green: 'bg-emerald-500', mint: 'bg-teal-500', amber: 'bg-amber-500', red: 'bg-rose-500', blue: 'bg-sky-500', violet: 'bg-violet-500', pink: 'bg-pink-500', slate: 'bg-slate-400',
};

export function Badge({ children, tone = 'slate', dot = false, className }: { children: ReactNode; tone?: Tone; dot?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset', toneClasses[tone], className)}>
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', toneDots[tone])} />}
      {children}
    </span>
  );
}

const STATUS_MAP: Record<string, { tone: Tone; label?: string }> = {
  active: { tone: 'green' }, approved: { tone: 'green' }, verified: { tone: 'green' }, paid: { tone: 'green' }, cleared: { tone: 'green' }, resolved: { tone: 'green' }, operational: { tone: 'green' },
  pending: { tone: 'amber' }, pending_review: { tone: 'amber', label: 'In review' }, submitted: { tone: 'amber' }, due: { tone: 'amber' }, open: { tone: 'amber' },
  applied: { tone: 'blue' }, accepted: { tone: 'violet' }, paused: { tone: 'blue' }, investigating: { tone: 'blue' }, in_progress: { tone: 'blue', label: 'In progress' },
  medium: { tone: 'amber', label: 'Medium' }, high: { tone: 'red', label: 'High' }, low: { tone: 'slate', label: 'Low' },
  rejected: { tone: 'red' }, cancelled: { tone: 'slate' }, suspended: { tone: 'red' }, failed: { tone: 'red' },
  draft: { tone: 'slate' }, completed: { tone: 'violet' }, void: { tone: 'slate' }, dismissed: { tone: 'slate' },
};

export function statusTone(status?: string): Tone {
  return STATUS_MAP[String(status || '').toLowerCase()]?.tone || 'slate';
}
export function statusLabel(status?: string): string {
  const key = String(status || '').toLowerCase();
  return STATUS_MAP[key]?.label || titleCase(key || '—');
}
export function StatusBadge({ status, dot = true, className }: { status?: string; dot?: boolean; className?: string }) {
  return <Badge tone={statusTone(status)} dot={dot} className={className}>{statusLabel(status)}</Badge>;
}

/* --------------------------------- Avatar ---------------------------------- */
export function Avatar({ name, color, size = 'md', className }: { name?: string; color?: string | null; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const sizes = { xs: 'h-6 w-6 text-[9px]', sm: 'h-8 w-8 text-[11px]', md: 'h-9 w-9 text-xs', lg: 'h-11 w-11 text-sm', xl: 'h-16 w-16 text-lg' };
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-sm ring-2 ring-white/70', sizes[size], className)}
      style={{ background: `linear-gradient(135deg, ${color || '#6D5DF6'}, ${shade(color || '#6D5DF6', -24)})` }}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
function shade(hex: string, amt: number) {
  try {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    const clamp = (v: number) => Math.max(0, Math.min(255, v));
    const r = clamp((n >> 16) + amt), g = clamp(((n >> 8) & 255) + amt), b = clamp((n & 255) + amt);
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
  } catch { return hex; }
}

/* ---------------------------------- Modal ---------------------------------- */
const modalSizes = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl', xxl: 'sm:max-w-5xl' };

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', className }: {
  open: boolean; onClose: () => void; title?: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; size?: keyof typeof modalSizes; className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-5" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink-950/55 backdrop-blur-[3px]" onClick={onClose} />
      <div className={cn('relative z-10 flex max-h-[93vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-pop animate-fade-up sm:rounded-3xl', modalSizes[size], className)}>
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0">
              {title && <h3 className="font-display text-lg font-bold text-ink-900">{title}</h3>}
              {subtitle && <div className="mt-1 text-[13px] leading-relaxed text-slate-500">{subtitle}</div>}
            </div>
            <button onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer &&         <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-4">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

/* ---------------------------------- Tabs ----------------------------------- */
export interface TabItem { value: string; label: string; count?: number }
export function Tabs({ tabs, value, onChange, className }: { tabs: TabItem[]; value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={cn('no-scrollbar flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1', className)}>
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            onClick={() => onChange(t.value)}
            className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[12.5px] font-semibold transition-all',
              active ? 'bg-white text-ink-900 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none', active ? 'bg-brand-50 text-brand-600' : 'bg-slate-200/70 text-slate-500')}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------- StatCard --------------------------------- */
const statTones: Record<string, string> = {
  brand: 'bg-brand-50 text-brand-600', mint: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600',
  sky: 'bg-sky-50 text-sky-600', rose: 'bg-rose-50 text-rose-600', pink: 'bg-pink-50 text-pink-600', slate: 'bg-slate-100 text-slate-600',
};

export function StatCard({ label, value, icon: Icon, tone = 'brand', delta, hint, deltaLabel = 'vs previous 7 days', loading }: {
  label: string; value: ReactNode; icon?: LucideIcon; tone?: keyof typeof statTones; delta?: number | null; hint?: string; deltaLabel?: string; loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="card p-4 sm:p-5">
        <div className="flex items-center justify-between"><div className="skeleton h-3.5 w-20 rounded-full sm:w-24" /><div className="skeleton h-8 w-8 rounded-xl sm:h-9 sm:w-9" /></div>
        <div className="skeleton mt-4 h-7 w-24 rounded-lg sm:h-8 sm:w-32" /><div className="skeleton mt-3 h-3 w-full max-w-32 rounded-full sm:max-w-36" />
      </div>
    );
  }
  return (
    <div className="card group p-4 transition-shadow hover:shadow-[0_16px_40px_-24px_rgba(16,18,40,.28)] sm:p-5">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <p className="text-[11.5px] font-semibold leading-snug text-slate-500 sm:text-[12.5px]">{label}</p>
        {Icon && <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-xl transition-transform group-hover:scale-105 sm:h-9 sm:w-9', statTones[tone])}><Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" /></span>}
      </div>
      <p className="mt-2.5 break-words font-display text-[20px] font-extrabold leading-none tracking-tight text-ink-900 sm:mt-3 sm:text-[28px]">{value}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 sm:mt-3.5 sm:text-[11.5px]">
        {delta !== undefined && delta !== null && (
          <span className={cn('inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold',
            delta > 0 ? 'bg-emerald-50 text-emerald-600' : delta < 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500')}>
            {delta > 0 ? <ArrowUpRight className="h-3 w-3" /> : delta < 0 ? <ArrowDownRight className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
            {Math.abs(delta).toFixed(1)}%
          </span>
        )}
        <span>{delta !== undefined && delta !== null ? deltaLabel : hint || ''}</span>
        {delta !== undefined && delta !== null && hint ? <span className="text-slate-400">· {hint}</span> : null}
      </div>
    </div>
  );
}

/* ------------------------------ Page utilities ----------------------------- */
export function PageHeader({ title, subtitle, actions, className }: { title: string; subtitle?: string; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-5 flex flex-col justify-between gap-3.5 sm:mb-6 sm:flex-row sm:items-end sm:gap-4', className)}>
      <div className="min-w-0">
        <h1 className="font-display text-[24px] font-extrabold tracking-tight text-ink-900 sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-slate-500 sm:text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 [&>*]:max-w-full">{actions}</div>}
    </div>
  );
}

export function ProgressBar({ value, tone = 'brand', className }: { value: number; tone?: 'brand' | 'mint' | 'amber' | 'rose' | 'sky' | 'slate'; className?: string }) {
  const tones = { brand: 'bg-brand-500', mint: 'bg-emerald-500', amber: 'bg-amber-400', rose: 'bg-rose-500', sky: 'bg-sky-500', slate: 'bg-slate-400' };
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className={cn('h-full rounded-full transition-all duration-500', tones[tone])} style={{ width: `${Math.max(0, Math.min(100, value || 0))}%` }} />
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action, className }: { icon?: LucideIcon; title: string; text?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Icon className="h-6 w-6" /></div>
      <h3 className="mt-4 font-display text-[15px] font-bold text-ink-900">{title}</h3>
      {text && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-slate-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-brand-500', className)} />;
}

export function PageLoader({ label = 'Loading your workspace…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <Spinner className="h-7 w-7" />
      <p className="text-[13px] font-medium text-slate-500">{label}</p>
    </div>
  );
}

export function CopyButton({ text, label = 'Copy', size = 'sm', variant = 'secondary', className }: { text: string; label?: string; size?: ButtonSize; variant?: ButtonVariant; className?: string }) {
  const [copied, setCopied] = useState(false);
  const doCopy = async () => {
    const ok = await copyText(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };
  return (
    <Button variant={variant} size={size} onClick={doCopy} icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} className={className}>
      {copied ? 'Copied' : label}
    </Button>
  );
}

/* ------------------------------- PromptModal ------------------------------- */
export function PromptModal({ open, onClose, title, description, label, placeholder, confirmLabel = 'Confirm', tone = 'primary', required = true, loading, onConfirm }: {
  open: boolean; onClose: () => void; title: string; description?: string; label?: string; placeholder?: string;
  confirmLabel?: string; tone?: 'primary' | 'danger' | 'success'; required?: boolean; loading?: boolean; onConfirm: (value: string) => void | Promise<void>;
}) {
  const [text, setText] = useState('');
  useEffect(() => { if (open) setText(''); }, [open]);
  const submit = async () => {
    if (required && !text.trim()) return;
    await onConfirm(text.trim());
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={description}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant={tone} loading={loading} disabled={required && !text.trim()} onClick={submit}>{confirmLabel}</Button>
        </>
      }
    >
      <label className="label">{label || 'Add a note'} {!required && <span className="font-normal text-slate-400">(optional)</span>}</label>
      <textarea className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} rows={4} autoFocus />
    </Modal>
  );
}

/* ---------------------------- Styled field helpers ------------------------- */
export function Field({ label, hint, error, children, className }: { label?: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}</label>}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p> : hint ? <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{hint}</p> : null}
    </div>
  );
}
