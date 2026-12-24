import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, LifeBuoy, LogOut, Mail, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { Button, StatusBadge } from '../components/ui';
import { useAuth, roleLabel } from '../lib/auth';
import { formatDate } from '../lib/utils';

export default function PendingAccount() {
  const { user, logout, refresh } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);
  if (!user) return null;

  const status = user.status;
  const suspended = status === 'suspended';
  const rejected = status === 'rejected';
  const Icon = suspended ? ShieldAlert : rejected ? XCircle : Clock;
  const title = suspended ? 'This account is suspended.' : rejected ? 'Your application was not approved.' : 'Your application is under review.';
  const text = suspended
    ? 'Access to your workspace has been paused while our team reviews an advertising policy issue. Contact support if you believe this is a mistake.'
    : rejected
      ? 'Our team could not approve this account application at this time. Contact support if you would like more information or want to reapply.'
      : `Thanks, ${user.name.split(' ')[0]}. We review every new ${roleLabel(user.role).toLowerCase()} account to keep the network trusted. You will get access as soon as your account is approved.`;

  const check = async () => {
    setChecking(true);
    await refresh();
    setChecking(false);
    toast.info('Status checked. We will unlock your workspace as soon as you are approved.');
  };

  const signOut = () => { logout(); navigate('/login'); };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f5f6fb] px-4 py-8 sm:px-5 sm:py-10">
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-50" />
      <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-brand-200/50 blur-[110px]" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-pink-200/50 blur-[110px]" />
      <div className="relative w-full max-w-xl">
        <div className="mb-8 flex justify-center"><Logo size="lg" /></div>
        <div className="card overflow-hidden rounded-[30px]">
          <div className="px-5 pt-7 text-center sm:px-10 sm:pt-8">
            <span className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ${suspended || rejected ? 'bg-rose-50 text-rose-500' : 'bg-amber-50 text-amber-500'}`}><Icon className="h-7 w-7" /></span>
            <h1 className="mt-5 font-display text-[23px] font-extrabold leading-tight tracking-tight text-ink-900 sm:text-[26px]">{title}</h1>
            <p className="mx-auto mt-3 max-w-md text-[14px] leading-relaxed text-slate-600">{text}</p>
          </div>

          <div className="mx-5 mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:mx-10 sm:mt-7">
            <div className="grid gap-3 text-[13px] sm:grid-cols-3">
              <div><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Account</p><p className="mt-1 truncate font-semibold text-ink-900">{user.email}</p></div>
              <div><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Type</p><p className="mt-1 font-semibold text-ink-900">{roleLabel(user.role)}</p></div>
              <div><p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Status</p><div className="mt-1"><StatusBadge status={status} /></div></div>
            </div>
            {user.created_at && <p className="mt-3 border-t border-slate-200/70 pt-3 text-[11.5px] text-slate-500">Submitted on {formatDate(user.created_at)}</p>}
          </div>

          {!suspended && !rejected && (
            <div className="mx-5 mt-6 sm:mx-10">
              <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-slate-400">What happens next</p>
              <div className="mt-3 space-y-2.5">
                {['Our team checks your registration details.', 'If anything is missing, we will contact you by email.', 'Once approved, your full workspace unlocks automatically.'].map((s, i) => (
                  <div key={s} className="flex items-start gap-3 text-[13px] text-slate-600"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-600">{i + 1}</span>{s}</div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-2.5 border-t border-slate-100 bg-slate-50/50 px-5 py-5 sm:mt-8 sm:flex-row sm:items-center sm:justify-center sm:px-10 sm:py-6">
            {!suspended && !rejected && <Button variant="secondary" loading={checking} onClick={check} icon={<RefreshCw className="h-4 w-4" />}>Check status</Button>}
            <a href="mailto:support@adverra.io"><Button variant="primary" icon={<Mail className="h-4 w-4" />}>Contact support</Button></a>
            <Button variant="ghost" onClick={signOut} icon={<LogOut className="h-4 w-4" />}>Sign out</Button>
          </div>
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-[12px] text-slate-500"><LifeBuoy className="h-3.5 w-3.5" /> Want to explore right away? Sign out and use a demo account on the login page.</p>
      </div>
    </div>
  );
}
