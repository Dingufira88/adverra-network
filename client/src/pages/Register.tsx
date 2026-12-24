import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, Globe, Handshake, Lock, Mail, Megaphone, Sparkles, User } from 'lucide-react';
import { toast } from 'sonner';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { Button, cn } from '../components/ui';
import { useAuth, roleHome, type Role } from '../lib/auth';
import { INTERESTS } from '../lib/utils';

const ROLES: { value: 'advertiser' | 'creator' | 'publisher'; label: string; desc: string; icon: any; color: string }[] = [
  { value: 'advertiser', label: 'Advertiser', desc: 'I want to run campaigns', icon: Megaphone, color: 'text-brand-600 bg-brand-50' },
  { value: 'creator', label: 'Creator', desc: 'I want paid brand deals', icon: Sparkles, color: 'text-pink-600 bg-pink-50' },
  { value: 'publisher', label: 'Publisher', desc: 'I want to monetize traffic', icon: Globe, color: 'text-emerald-600 bg-emerald-50' },
];

const SIDE_COPY: Record<string, { title: string; desc: string; bullets: string[] }> = {
  advertiser: { title: 'Launch campaigns that reach the right people.', desc: 'Bring your brand to websites, apps and creators through one campaign builder with clear, live results.', bullets: ['Set budgets, bids, targeting and creatives', 'Run CPM, CPC, CPA or fixed creator deals', 'Track every impression, click and conversion'] },
  creator: { title: 'Create sponsored stories. Get paid on approval.', desc: 'Connect your social channels, find brand deals that fit your audience and submit content in a simple pipeline.', bullets: ['Connect Instagram, YouTube, TikTok and more', 'Apply to fixed-fee brand collaborations', 'Withdraw your earnings once approved'] },
  publisher: { title: 'Turn your traffic into predictable revenue.', desc: 'Register your website or app, add a single embed snippet and earn a share of every ad delivered.', bullets: ['Verify ownership and create ad placements', 'Serve responsive display, native and video ads', 'Track impressions, eCPM and earnings daily'] },
};

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialRole = (params.get('role') === 'creator' || params.get('role') === 'publisher') ? params.get('role') as Role : 'advertiser';
  const [role, setRole] = useState<'advertiser' | 'creator' | 'publisher'>(initialRole as any);
  const [form, setForm] = useState({ name: '', email: '', password: '', company: '', website: '', industry: '', niche: 'Lifestyle', bio: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const r = params.get('role');
    if (r === 'advertiser' || r === 'creator' || r === 'publisher') setRole(r);
  }, [params]);

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.email.trim() || !form.password) { setError('Please fill in your name, email and password.'); return; }
    if (form.password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if ((role === 'advertiser' || role === 'publisher') && !form.company.trim()) { setError(role === 'advertiser' ? 'Enter your company or brand name.' : 'Enter your company or publisher name.'); return; }
    setLoading(true);
    try {
      const payload: Record<string, any> = { name: form.name.trim(), email: form.email.trim(), password: form.password, role };
      if (role === 'advertiser') Object.assign(payload, { company: form.company.trim(), website: form.website.trim(), industry: form.industry.trim() });
      if (role === 'creator') Object.assign(payload, { niche: form.niche, bio: form.bio.trim() });
      if (role === 'publisher') Object.assign(payload, { company: form.company.trim(), website: form.website.trim() });
      const user = await register(payload);
      toast.success('Account created. Your application is now under review.');
      navigate(roleHome(user.role), { replace: true });
    } catch (err: any) {
      setError(err.message || 'Could not create your account.');
    } finally { setLoading(false); }
  };

  const copy = SIDE_COPY[role];

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.06fr_0.94fr]">
      <div className="flex min-h-screen flex-col px-4 py-6 sm:px-10 sm:py-7 lg:px-14">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="w-fit"><Logo /></Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/login" className="hidden text-[13px] font-semibold text-slate-500 transition hover:text-brand-600 sm:inline">Already have an account? <span className="text-brand-600">Log in</span></Link>
            <Link to="/login" className="text-[13px] font-semibold text-brand-600 sm:hidden">Log in</Link>
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[500px] flex-1 flex-col justify-center py-7 sm:py-8">
          <h1 className="font-display text-[27px] font-extrabold tracking-tight text-ink-900 sm:text-[32px]">Create your Adverra account.</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-slate-500 sm:text-[14px]">Choose how you want to grow. New accounts are reviewed by our team before activation.</p>

          <div className="mt-5 grid grid-cols-3 gap-2 sm:mt-6 sm:gap-2.5">
            {ROLES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setRole(r.value)}
                className={cn('rounded-2xl border p-2.5 text-left transition-all sm:p-3', role === r.value ? 'border-brand-400 bg-brand-50/60 ring-4 ring-brand-500/10' : 'border-slate-200 bg-white hover:border-slate-300')}
              >
                <span className={cn('grid h-8 w-8 place-items-center rounded-[10px]', r.color)}><r.icon className="h-4 w-4" /></span>
                <span className="mt-2 block text-[12px] font-bold text-ink-900 sm:text-[12.5px]">{r.label}</span>
                <span className="mt-0.5 block text-[10px] leading-snug text-slate-500 sm:text-[10.5px]">{r.desc}</span>
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">{error}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="name">Full name</label>
                <div className="relative"><User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input id="name" className="field pl-10" placeholder="Your name" value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
              </div>
              <div>
                <label className="label" htmlFor="reg-email">Work email</label>
                <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input id="reg-email" type="email" className="field pl-10" placeholder="you@company.com" value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
              </div>
            </div>

            {role === 'advertiser' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label">Company or brand name</label><input className="field" placeholder="e.g. NovaFlow" value={form.company} onChange={(e) => set('company', e.target.value)} /></div>
                <div><label className="label">Website <span className="font-normal text-slate-400">(optional)</span></label><input className="field" placeholder="https://brand.com" value={form.website} onChange={(e) => set('website', e.target.value)} /></div>
                <div className="sm:col-span-2"><label className="label">Industry <span className="font-normal text-slate-400">(optional)</span></label><input className="field" placeholder="e.g. SaaS, Beauty, Travel" value={form.industry} onChange={(e) => set('industry', e.target.value)} /></div>
              </div>
            )}
            {role === 'creator' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label">Your main niche</label><select className="field" value={form.niche} onChange={(e) => set('niche', e.target.value)}>{[...new Set(['Lifestyle', 'Technology', 'Beauty', 'Travel', 'Fitness & Wellness', 'Food', ...INTERESTS])].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
                <div className="sm:col-span-2"><label className="label">Short bio <span className="font-normal text-slate-400">(optional)</span></label><input className="field" placeholder="Tell brands what your audience loves" value={form.bio} onChange={(e) => set('bio', e.target.value)} /></div>
              </div>
            )}
            {role === 'publisher' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label">Company or publisher name</label><input className="field" placeholder="e.g. Northstar Media" value={form.company} onChange={(e) => set('company', e.target.value)} /></div>
                <div><label className="label">Website <span className="font-normal text-slate-400">(optional)</span></label><input className="field" placeholder="https://your-site.com" value={form.website} onChange={(e) => set('website', e.target.value)} /></div>
              </div>
            )}

            <div>
              <label className="label" htmlFor="reg-password">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="reg-password" type={show ? 'text' : 'password'} className="field pl-10 pr-11" placeholder="At least 8 characters" value={form.password} onChange={(e) => set('password', e.target.value)} />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600" aria-label="Toggle password visibility">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
              <p className="mt-1.5 text-[11.5px] text-slate-400">Use 8 or more characters. Your password is stored as a secure hash.</p>
            </div>

            <Button type="submit" size="lg" loading={loading} className="w-full" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Create my {role} account</span></Button>
            <p className="text-center text-[11.5px] leading-relaxed text-slate-400">By creating an account you agree to Adverra's advertising policies and terms of service.</p>
          </form>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-ink-900 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-50" />
        <div className="pointer-events-none absolute -right-24 top-10 h-[400px] w-[400px] rounded-full bg-brand-500/35 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-[380px] w-[380px] rounded-full bg-pink-500/20 blur-[110px]" />
        <div className="relative flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-[11.5px] font-semibold text-slate-200"><Handshake className="h-3.5 w-3.5 text-amber-300" /> Grow with the network</span>
          <span className="flex items-center gap-2 text-[11.5px] font-medium text-slate-400"><Lock className="h-3.5 w-3.5" /> Reviewed accounts</span>
        </div>

        <div className="relative">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-brand-300">{role === 'advertiser' ? 'For advertisers' : role === 'creator' ? 'For creators' : 'For publishers'}</p>
          <h2 className="mt-4 max-w-lg font-display text-[38px] font-extrabold leading-[1.1] tracking-[-0.035em] xl:text-[44px]">{copy.title}</h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-300">{copy.desc}</p>
          <ul className="mt-8 space-y-3">
            {copy.bullets.map((b) => (
              <li key={b} className="flex items-center gap-3 text-[14px] text-slate-200">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300"><Check className="h-3.5 w-3.5" /></span>{b}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative rounded-[26px] border border-white/10 bg-white/[0.05] p-2 backdrop-blur">
          <img src={role === 'creator' ? '/creatives/lumo-collab.svg' : role === 'publisher' ? '/creatives/orbit-city.svg' : '/creatives/novaflow.svg'} alt="" className="aspect-[16/8] w-full rounded-[20px] object-cover" />
          <div className="flex items-center justify-between px-3 py-3">
            <p className="text-[12px] font-semibold text-slate-200">{role === 'creator' ? 'Creator collaborations' : role === 'publisher' ? 'Premium website & app placements' : 'Multi-platform campaigns'}</p>
            <span className="flex items-center gap-1.5 text-[11px] text-slate-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Live on Adverra</span>
          </div>
        </div>
      </div>
    </div>
  );
}
