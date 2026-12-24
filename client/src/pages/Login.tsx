import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { Button, Spinner } from '../components/ui';
import { useAuth, roleHome, roleLabel, type Role } from '../lib/auth';

const DEMOS: { role: Role; email: string; name: string; color: string; initials: string }[] = [
  { role: 'admin', email: 'admin@adverra.io', name: 'Ava Sterling', color: '#6C5CE7', initials: 'AS' },
  { role: 'advertiser', email: 'ada@novaflow.io', name: 'Ada Okafor · NovaFlow', color: '#4F46E5', initials: 'AO' },
  { role: 'creator', email: 'maya@creators.io', name: 'Maya Chen', color: '#EC4899', initials: 'MC' },
  { role: 'publisher', email: 'liam@publishers.io', name: 'Liam Novak · Northstar', color: '#0EA5E9', initials: 'LN' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  const finish = (role: string, name: string) => {
    toast.success(`Welcome back, ${name.split(' ')[0]}!`);
    navigate(roleHome(role), { replace: true });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      finish(user.role, user.name);
    } catch (err: any) {
      setError(err.message || 'Could not sign you in.');
    } finally { setLoading(false); }
  };

  const quickLogin = async (demo: typeof DEMOS[number]) => {
    setError('');
    setDemoLoading(demo.role);
    try {
      const user = await login(demo.email, 'demo1234');
      finish(user.role, user.name);
    } catch (err: any) {
      setError(err.message || 'Could not sign you in.');
    } finally { setDemoLoading(null); }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.04fr_0.96fr]">
      {/* Form side */}
      <div className="flex min-h-screen flex-col px-4 py-6 sm:px-10 sm:py-7 lg:px-14">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="w-fit"><Logo /></Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col justify-center py-8 sm:py-10">
          <h1 className="font-display text-[28px] font-extrabold tracking-tight text-ink-900 sm:text-[32px]">Welcome back.</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-slate-500">Sign in to your workspace and pick up where you left off.</p>

          <div className="mt-7">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-slate-400">Explore with a demo account</p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500">Password: demo1234</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {DEMOS.map((d) => (
                <button
                  key={d.role}
                  type="button"
                  disabled={!!demoLoading}
                  onClick={() => quickLogin(d)}
                  className="group flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card disabled:opacity-60"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[11px] font-bold text-white" style={{ background: d.color }}>{d.initials}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-bold text-ink-900">{roleLabel(d.role)}</span>
                    <span className="block truncate text-[10.5px] text-slate-500">{d.name}</span>
                  </span>
                  {demoLoading === d.role ? <Spinner className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />}
                </button>
              ))}
            </div>
          </div>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" /><span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">or use your email</span><span className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate>
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{error}</div>}
            <div>
              <label className="label" htmlFor="email">Email address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="email" type="email" autoComplete="email" className="field pl-10" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" className="field pl-10 pr-11" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" size="lg" loading={loading} className="w-full" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Sign in to Adverra</span></Button>
          </form>

          <p className="mt-6 text-center text-[13px] text-slate-500">
            New to Adverra? <Link to="/register" className="font-semibold text-brand-600 transition hover:text-brand-700">Create an account</Link>
          </p>
        </div>
        <p className="text-center text-[11.5px] text-slate-400">Protected by account status checks and encrypted passwords.</p>
      </div>

      {/* Visual side */}
      <div className="relative hidden overflow-hidden bg-ink-900 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-50" />
        <div className="pointer-events-none absolute -right-28 -top-24 h-[430px] w-[430px] rounded-full bg-brand-500/35 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-[420px] w-[420px] rounded-full bg-pink-500/20 blur-[110px]" />

        <div className="relative flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-[11.5px] font-semibold text-slate-200"><Sparkles className="h-3.5 w-3.5 text-amber-300" /> The intelligent ad network</span>
          <span className="flex items-center gap-2 text-[11.5px] font-medium text-slate-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-dot" /> Network live</span>
        </div>

        <div className="relative mx-auto w-full max-w-[470px]">
          <div className="rotate-[-2deg] rounded-[28px] border border-white/15 bg-white/[0.07] p-3 shadow-pop backdrop-blur-xl">
            <img src="/creatives/novaflow.svg" alt="NovaFlow campaign creative" className="aspect-[16/9] w-full rounded-[20px] object-cover" />
            <div className="flex items-center justify-between px-2 pb-1 pt-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-500 text-[12px] font-extrabold">N</span>
                <div><p className="text-[13px] font-bold">NovaFlow Spring Launch</p><p className="text-[11px] text-slate-400">Technology · 4 channels</p></div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Active</span>
            </div>
          </div>
          <div className="absolute -right-4 -top-7 rotate-[4deg] rounded-2xl border border-white/15 bg-white/95 px-4 py-3 text-ink-900 shadow-pop">
            <p className="text-[10.5px] font-semibold text-slate-500">Creator payout</p>
            <p className="mt-0.5 font-display text-[20px] font-extrabold tracking-tight">$480.00</p>
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"><TrendingUp className="h-3 w-3" /> Paid automatically</p>
          </div>
          <div className="absolute -bottom-9 -left-4 flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/95 px-4 py-3 text-ink-900 shadow-pop">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><ShieldCheck className="h-4.5 w-4.5" /></span>
            <div><p className="text-[12px] font-bold">Fraud engine active</p><p className="text-[10.5px] text-slate-500">Bad clicks blocked before billing</p></div>
          </div>
        </div>

        <div className="relative">
          <p className="font-display text-[26px] font-extrabold leading-snug tracking-tight">“One dashboard for campaigns, creators, placements and payouts. It just makes the whole network feel simple.”</p>
          <div className="mt-4 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-sky-600 text-xs font-bold">LN</span>
            <div><p className="text-[13px] font-bold">Liam Novak</p><p className="text-[11.5px] text-slate-400">Founder, Northstar Media</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}
