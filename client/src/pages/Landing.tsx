import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BarChart3, Check, CheckCircle2, ChevronRight, Eye, Globe, Handshake, Lock, Megaphone, MousePointerClick,
  Play, Quote, ShieldCheck, Smartphone, Sparkles, Star, Target, TrendingUp, Users, Wallet, Zap,
} from 'lucide-react';
import Logo from '../components/Logo';
import PlatformIcon from '../components/PlatformIcon';
import { Button, cn } from '../components/ui';
import { api } from '../lib/api';
import { useAuth, roleHome } from '../lib/auth';
import { compact, moneyCompact, num, SOCIAL_PLATFORMS } from '../lib/utils';

function MiniBars() {
  const bars = [38, 52, 44, 66, 58, 78, 64, 88, 72, 96];
  return (
    <div className="flex h-28 items-end gap-2">
      {bars.map((b, i) => (
        <div key={i} className="flex-1 rounded-t-lg bg-gradient-to-t from-brand-500 to-[#a99bff] transition-all duration-500" style={{ height: `${b}%`, opacity: 0.55 + i * 0.045 }} />
      ))}
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  useEffect(() => {
    api.get('/public/stats').then((d) => setStats(d.stats)).catch(() => {});
  }, []);

  const primaryHref = user ? roleHome(user.role) : '/register?role=advertiser';

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-ink-900">
      {/* NAV */}
      <header className="sticky top-0 z-50 border-b border-slate-200/60 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" aria-label="Adverra home"><Logo /></Link>
          <nav className="hidden items-center gap-8 text-[13.5px] font-semibold text-slate-600 lg:flex">
            <a href="#audiences" className="transition hover:text-ink-900">Solutions</a>
            <a href="#platform" className="transition hover:text-ink-900">Platform</a>
            <a href="#how" className="transition hover:text-ink-900">How it works</a>
            <a href="#stories" className="transition hover:text-ink-900">Stories</a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            {user ? (
              <Link to={roleHome(user.role)}><Button size="md" icon={<ArrowRight className="h-4 w-4" />}>Open dashboard</Button></Link>
            ) : (
              <>
                <Link to="/login"><Button variant="ghost" size="md" className="hidden sm:inline-flex">Log in</Button></Link>
                <Link to="/register"><Button size="md" icon={<ArrowRight className="h-4 w-4" />} className="flex-row-reverse">Get started</Button></Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden pb-16 pt-14 sm:pb-24 sm:pt-20">
        <div className="bg-grid mask-fade-b pointer-events-none absolute inset-0 opacity-70" />
        <div className="pointer-events-none absolute -left-40 top-10 h-[420px] w-[420px] rounded-full bg-brand-200/50 blur-[110px]" />
        <div className="pointer-events-none absolute -right-32 top-40 h-[460px] w-[460px] rounded-full bg-pink-200/50 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 h-[300px] w-[300px] rounded-full bg-amber-100/70 blur-[100px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1.04fr_0.96fr] lg:gap-8">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-white/80 px-3.5 py-1.5 text-[12px] font-semibold text-brand-700 shadow-sm backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-brand-500" /> AI-powered advertising & monetization network
            </span>
            <h1 className="mt-6 font-display text-[42px] font-extrabold leading-[1.04] tracking-[-0.04em] text-ink-900 sm:text-[58px] lg:text-[64px]">
              Advertising that moves at the speed of <span className="text-gradient">attention.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-slate-600 sm:text-[17px]">
              Adverra connects brands with websites, apps and creators — with smart targeting, real-time tracking, automatic revenue sharing and built-in fraud protection.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={primaryHref}>
                <Button size="lg" icon={<ArrowRight className="h-4 w-4" />} className="flex-row-reverse px-6">Start advertising</Button>
              </Link>
              <a href="#audiences"><Button size="lg" variant="secondary" icon={<ChevronRight className="h-4 w-4" />} className="flex-row-reverse px-5">Explore the network</Button></a>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <div className="flex -space-x-2.5">
                {[
                  ['Ada Okafor', '#4F46E5', 'AO'], ['Maya Chen', '#EC4899', 'MC'], ['Liam Novak', '#0EA5E9', 'LN'], ['Elena Rossi', '#14B8A6', 'ER'], ['Noah Williams', '#F97316', 'NW'],
                ].map(([name, color, ini]) => (
                  <span key={name} title={name} className="grid h-9 w-9 place-items-center rounded-full text-[10.5px] font-bold text-white ring-[2.5px] ring-white" style={{ background: color }}>{ini}</span>
                ))}
              </div>
              <div className="text-[12.5px] leading-snug text-slate-500">
                <p className="font-semibold text-ink-900">Built for modern brands, creators and publishers</p>
                <p>One network for every screen your audience loves.</p>
              </div>
            </div>
          </div>

          {/* Hero visual */}
          <div className="relative mx-auto h-[470px] w-full max-w-[560px] animate-fade-up sm:h-[540px]">
            <div className="absolute left-1/2 top-1/2 h-[390px] w-[390px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-brand-400 via-violet-400 to-pink-400 opacity-30 blur-3xl" />
            <div className="absolute right-2 top-6 h-24 w-24 rounded-full border-[14px] border-amber-300/60" />
            <div className="absolute bottom-6 left-0 h-16 w-16 rotate-12 rounded-2xl bg-mint-400/70" />

            <div className="absolute left-1/2 top-1/2 w-[88%] max-w-[430px] -translate-x-1/2 -translate-y-1/2 rotate-[-2.5deg] rounded-[28px] border border-white/70 bg-white/95 p-3.5 shadow-pop backdrop-blur">
              <div className="overflow-hidden rounded-[20px]">
                <img src="/creatives/novaflow.svg" alt="NovaFlow campaign creative" className="aspect-[16/10] w-full object-cover" />
              </div>
              <div className="px-1.5 pb-1 pt-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-[11px] font-extrabold text-white">N</span>
                    <span className="text-[13px] font-bold text-ink-900">NovaFlow</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live</span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400">Spring Launch</span>
                </div>
                <p className="mt-2.5 font-display text-[18px] font-extrabold leading-tight tracking-tight text-ink-900">Your day, beautifully organized.</p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    ['Impressions', '254K', 'text-brand-600'],
                    ['Avg. CTR', stats ? `${stats.avgCtr}%` : '2.1%', 'text-emerald-600'],
                    ['Conversions', '1,640', 'text-amber-600'],
                  ].map(([l, v, c]) => (
                    <div key={l} className="rounded-xl bg-slate-50 px-3 py-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{l}</p>
                      <p className={cn('mt-0.5 font-display text-[16px] font-extrabold tracking-tight', c)}>{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="animate-floaty absolute -left-1 top-8 hidden w-[208px] rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-pop backdrop-blur sm:block">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Target className="h-5 w-5" /></span>
                <div><p className="text-[12.5px] font-bold text-ink-900">Smart targeting</p><p className="text-[11px] text-slate-500">Tech buyers · US, CA, GB</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {['22–45', 'Productivity', 'English'].map((t) => <span key={t} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{t}</span>)}
              </div>
            </div>

            <div className="animate-floaty-slow absolute -right-2 top-24 hidden w-[210px] rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-pop backdrop-blur md:block">
              <p className="text-[11px] font-semibold text-slate-500">Paid to partners</p>
              <p className="mt-1 font-display text-[24px] font-extrabold tracking-tight text-ink-900">{stats ? `${moneyCompact(stats.partnerEarnings)}+` : '$9.2K+'}</p>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-2.5 py-2 text-[11px] font-semibold text-emerald-700">
                <TrendingUp className="h-3.5 w-3.5" /> Shared automatically on every delivery
              </div>
            </div>

            <div className="animate-floaty absolute -bottom-1 right-3 w-[236px] rounded-2xl border border-white/10 bg-ink-900 p-4 text-white shadow-pop [animation-delay:1.2s] sm:right-8">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Fraud engine</span>
                <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">Active</span>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-slate-300">Bot clicks, click spam and odd CTR spikes are flagged before billing.</p>
            </div>

            <div className="animate-floaty-slow absolute bottom-20 left-2 hidden items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-3.5 py-2.5 shadow-pop backdrop-blur sm:flex [animation-delay:0.6s]">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-pink-50 text-pink-600"><Users className="h-4 w-4" /></span>
              <div><p className="text-[11.5px] font-bold text-ink-900">Creator deal approved</p><p className="text-[10.5px] text-slate-500">$600 · paid instantly</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="relative mx-auto -mt-4 max-w-7xl px-5 sm:px-8">
        <div className="card grid grid-cols-2 overflow-hidden rounded-3xl lg:grid-cols-4">
          {[
            { value: stats ? `${compact(stats.impressions)}+` : '—', label: 'Ad impressions delivered' },
            { value: stats ? `${moneyCompact(stats.partnerEarnings)}+` : '—', label: 'Paid to creators & publishers' },
            { value: stats ? `${stats.activeCampaigns}` : '—', label: 'Campaigns live right now' },
            { value: stats ? `${stats.countries}+` : '—', label: 'Target countries across the network' },
          ].map((s, i) => (
            <div key={s.label} className={cn('px-6 py-7 sm:px-8', i % 2 === 0 && 'border-r border-slate-100', i < 2 && 'border-b border-slate-100 lg:border-b-0', i === 1 && 'lg:border-r', i === 2 && 'lg:border-r lg:border-slate-100')}>
              <p className="font-display text-[30px] font-extrabold tracking-tight text-ink-900 sm:text-[36px]">{s.value}</p>
              <p className="mt-1 text-[12.5px] font-medium text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <span className="mr-1 text-[11.5px] font-bold uppercase tracking-[0.12em] text-slate-400">Every channel, one network</span>
          {['website', 'mobile_app', ...SOCIAL_PLATFORMS.slice(0, 6)].map((p) => (
            <span key={p} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-600 shadow-sm">
              <PlatformIcon platform={p} size="sm" className="h-5 w-5 rounded-md" /> {p === 'website' ? 'Websites' : p === 'mobile_app' ? 'Mobile apps' : p === 'x' ? 'X' : p.charAt(0).toUpperCase() + p.slice(1)}
            </span>
          ))}
        </div>
      </section>

      {/* AUDIENCES */}
      <section id="audiences" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <span className="section-label text-brand-600">Three ways to grow</span>
          <h2 className="mt-3 font-display text-[34px] font-extrabold leading-tight tracking-[-0.035em] text-ink-900 sm:text-[44px]">One network. Built for everyone in the ad chain.</h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-slate-600">Whether you are spending, creating or publishing, your entire ad workflow lives in one place — with clear numbers and automatic payouts.</p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {[
            {
              role: 'advertiser', tag: 'For advertisers', title: 'Reach the right people, everywhere they scroll.', desc: 'Launch campaigns across websites, apps and social creators from one campaign builder.',
              color: 'from-[#efeaff] to-[#f8f6ff]', icon: Megaphone, iconBg: 'bg-brand-500', linkColor: 'text-brand-700', btn: 'bg-brand-500 hover:bg-brand-600',
              bullets: ['Set objectives, budgets, bids and targeting in minutes', 'Run CPM, CPC, CPA or fixed creator deals', 'Watch impressions, clicks, conversions and spend live'],
              cta: 'Start a campaign',
            },
            {
              role: 'creator', tag: 'For creators & influencers', title: 'Turn your audience into reliable income.', desc: 'Connect your social channels, discover paid brand deals and submit sponsored content — all in one dashboard.',
              color: 'from-[#fff0e8] to-[#fff8f3]', icon: Sparkles, iconBg: 'bg-[#f0678f]', linkColor: 'text-pink-700', btn: 'bg-[#e64c7f] hover:bg-[#d33d6e]',
              bullets: ['Connect Instagram, YouTube, TikTok, Facebook, X and Snapchat', 'Apply to brand deals with clear per-post pay', 'Get paid automatically when your content is approved'],
              cta: 'Join as a creator',
            },
            {
              role: 'publisher', tag: 'For publishers & app owners', title: 'Monetize every visit and every session.', desc: 'Add one line of code to your website or app, serve relevant ads and earn a share of every impression and click.',
              color: 'from-[#e7faf5] to-[#f4fdfa]', icon: Globe, iconBg: 'bg-emerald-500', linkColor: 'text-emerald-700', btn: 'bg-emerald-500 hover:bg-emerald-600',
              bullets: ['Register websites and mobile apps with ownership checks', 'Create display, native, video or interstitial placements', 'Track earnings, impressions and eCPM in real time'],
              cta: 'Monetize my property',
            },
          ].map((a) => (
            <div key={a.role} className={cn('group relative flex flex-col overflow-hidden rounded-[28px] border border-slate-200/70 bg-gradient-to-b p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-pop sm:p-8', a.color)}>
              <div className="flex items-center justify-between">
                <span className={cn('grid h-12 w-12 place-items-center rounded-2xl text-white shadow-lg', a.iconBg)}><a.icon className="h-[22px] w-[22px]" /></span>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">{a.tag}</span>
              </div>
              <h3 className="mt-6 font-display text-[24px] font-extrabold leading-[1.18] tracking-tight text-ink-900">{a.title}</h3>
              <p className="mt-3 text-[14px] leading-relaxed text-slate-600">{a.desc}</p>
              <ul className="mt-6 flex-1 space-y-3">
                {a.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-700">
                    <span className="mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-white/80 text-ink-900 shadow-sm"><Check className="h-3 w-3" /></span>{b}
                  </li>
                ))}
              </ul>
              <Link to={`/register?role=${a.role}`} className="mt-8">
                <Button className={cn('w-full border-0 text-white shadow-none', a.btn)} icon={<ArrowRight className="h-4 w-4" />} size="lg">
                  <span className="flex-row-reverse">{a.cta}</span>
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* PLATFORM BENTO */}
      <section id="platform" className="relative overflow-hidden bg-[#f7f7fc] py-24 sm:py-28">
        <div className="pointer-events-none absolute right-0 top-20 h-96 w-96 rounded-full bg-brand-200/40 blur-[110px]" />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="section-label text-brand-600">The platform</span>
            <h2 className="mt-3 font-display text-[34px] font-extrabold leading-tight tracking-[-0.035em] text-ink-900 sm:text-[44px]">Everything you need to run ads that perform.</h2>
            <p className="mt-4 text-[15.5px] leading-relaxed text-slate-600">Campaign creation, delivery, tracking, creator collabs, payouts and protection — connected by one intelligent engine.</p>
          </div>

          <div className="mt-14 grid gap-5 lg:grid-cols-3">
            <div className="card relative overflow-hidden rounded-[28px] p-7 lg:col-span-2">
              <div className="max-w-md">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Target className="h-5 w-5" /></span>
                <h3 className="mt-5 font-display text-[22px] font-extrabold tracking-tight text-ink-900">Smarter targeting, less wasted spend.</h3>
                <p className="mt-2.5 text-[14px] leading-relaxed text-slate-600">Match every campaign to the right countries, age range, interests, languages and channels. Our delivery engine only serves ads where budgets, dates and targeting line up.</p>
              </div>
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {[
                  { t: 'Audience', v: 'Tech · 22–45', c: 'bg-brand-50 text-brand-700' },
                  { t: 'Channels', v: 'Web + Social', c: 'bg-pink-50 text-pink-700' },
                  { t: 'Budget guard', v: '$600 / day', c: 'bg-emerald-50 text-emerald-700' },
                ].map((x) => (
                  <div key={x.t} className={cn('rounded-2xl px-4 py-4', x.c)}>
                    <p className="text-[10.5px] font-bold uppercase tracking-wider opacity-70">{x.t}</p>
                    <p className="mt-1 font-display text-[16px] font-extrabold tracking-tight">{x.v}</p>
                  </div>
                ))}
              </div>
              <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-brand-100/70 blur-2xl" />
            </div>

            <div className="card rounded-[28px] p-7">
              <div className="flex items-start justify-between">
                <div>
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><BarChart3 className="h-5 w-5" /></span>
                  <h3 className="mt-5 font-display text-[20px] font-extrabold tracking-tight text-ink-900">Real-time analytics</h3>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-bold text-emerald-700">Live</span>
              </div>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-600">Impressions, clicks, views, conversions and spend update as delivery happens.</p>
              <MiniBars />
            </div>

            <div className="card rounded-[28px] p-7">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-50 text-amber-600"><Wallet className="h-5 w-5" /></span>
              <h3 className="mt-5 font-display text-[20px] font-extrabold tracking-tight text-ink-900">Automatic revenue share</h3>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-600">Every billable event splits revenue between the platform and the partner — no spreadsheets, no manual invoices.</p>
              <div className="mt-6 space-y-3 rounded-2xl bg-slate-50 p-4">
                <div className="flex items-center justify-between text-[12.5px]"><span className="text-slate-500">Publisher share</span><span className="font-bold text-ink-900">70%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-white"><div className="h-full w-[70%] rounded-full bg-emerald-500" /></div>
                <div className="flex items-center justify-between text-[12.5px]"><span className="text-slate-500">Creator share</span><span className="font-bold text-ink-900">80%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-white"><div className="h-full w-[80%] rounded-full bg-pink-500" /></div>
                <p className="text-[11px] text-slate-400">Shares are configurable by the network admin.</p>
              </div>
            </div>

            <div className="card relative overflow-hidden rounded-[28px] bg-ink-900 p-7 text-white">
              <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-60" />
              <div className="relative">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-emerald-300"><ShieldCheck className="h-5 w-5" /></span>
                <h3 className="mt-5 font-display text-[20px] font-extrabold tracking-tight">Fraud defense, on by default</h3>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-300">Click velocity limits, duplicate-click detection and CTR anomaly alerts protect every advertiser budget and partner payout.</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {['Click spam', 'Bot traffic', 'Fake views', 'CTR anomalies'].map((t) => <span key={t} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-slate-200">{t}</span>)}
                </div>
              </div>
            </div>

            <div className="card rounded-[28px] p-7 lg:col-span-2">
              <div className="flex flex-col gap-7 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-pink-50 text-pink-600"><Handshake className="h-5 w-5" /></span>
                  <h3 className="mt-5 font-display text-[22px] font-extrabold tracking-tight text-ink-900">Creator collaborations without the chaos.</h3>
                  <p className="mt-2.5 text-[14px] leading-relaxed text-slate-600">Brands post fixed-fee deals. Verified creators apply, submit their content link and get paid when approved. Every step is tracked in the same pipeline.</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {['Apply', 'Get accepted', 'Publish', 'Get paid'].map((s, i) => (
                      <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-[11.5px] font-semibold text-slate-700"><span className="grid h-4 w-4 place-items-center rounded-full bg-ink-900 text-[9px] font-bold text-white">{i + 1}</span>{s}</span>
                    ))}
                  </div>
                </div>
                <div className="w-full shrink-0 space-y-2.5 sm:w-[260px]">
                  {[
                    ['Maya Chen', 'Instagram · 128K', '$600 deal approved', '#EC4899', 'MC'],
                    ['Elena Rossi', 'TikTok · 112K', 'Content submitted', '#14B8A6', 'ER'],
                    ['Nia Patel', 'YouTube · 21K', 'Application received', '#F43F5E', 'NP'],
                  ].map(([n, s, st, c, ini]) => (
                    <div key={n} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: c }}>{ini}</span>
                      <div className="min-w-0 flex-1"><p className="truncate text-[12.5px] font-bold text-ink-900">{n}</p><p className="truncate text-[11px] text-slate-500">{s}</p></div>
                      <span className="shrink-0 text-right text-[10px] font-semibold text-slate-500">{st}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="card rounded-[28px] p-7">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-50 text-sky-600"><Zap className="h-5 w-5" /></span>
              <h3 className="mt-5 font-display text-[20px] font-extrabold tracking-tight text-ink-900">One embed. Every placement.</h3>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-600">Paste a single iframe snippet into any site. Responsive banners, native cards and video ads adapt to the slot.</p>
              <div className="mt-5 overflow-hidden rounded-2xl bg-ink-900 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
                <span className="text-pink-300">&lt;iframe</span> src=<span className="text-emerald-300">"…/embed/1"</span><br />
                width=<span className="text-emerald-300">"100%"</span> height=<span className="text-emerald-300">"120"</span><br />
                style=<span className="text-emerald-300">"border:0"</span><span className="text-pink-300">&gt;&lt;/iframe&gt;</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <div className="lg:sticky lg:top-28">
            <span className="section-label text-brand-600">How it works</span>
            <h2 className="mt-3 font-display text-[34px] font-extrabold leading-tight tracking-[-0.035em] text-ink-900 sm:text-[42px]">From first click to first payout.</h2>
            <p className="mt-4 text-[15.5px] leading-relaxed text-slate-600">The network handles matching, delivery, tracking, revenue splitting and reviews — so every side can focus on growth.</p>
            <Link to="/register" className="mt-7 inline-flex"><Button size="lg" icon={<ArrowRight className="h-4 w-4" />} className="flex-row-reverse">Create your account</Button></Link>
          </div>
          <div className="space-y-4">
            {[
              { n: '01', icon: Megaphone, t: 'Create or connect', d: 'Advertisers build a campaign and upload creatives. Creators connect social accounts. Publishers register websites and apps for verification.' },
              { n: '02', icon: Target, t: 'Smart matching & delivery', d: 'Our engine reviews the campaign, then serves it only to approved inventory that matches platform, category, country, schedule and budget.' },
              { n: '03', icon: Eye, t: 'Every event is tracked', d: 'Impressions, clicks, views, conversions and installs are recorded in real time. Suspicious traffic is flagged before it is billed.' },
              { n: '04', icon: Wallet, t: 'Revenue splits & payouts', d: 'Publisher and creator shares are credited automatically. Partners request a withdrawal and admins approve and pay from one queue.' },
            ].map((s) => (
              <div key={s.n} className="card group flex gap-5 rounded-[24px] p-6 transition-all hover:-translate-y-0.5 hover:shadow-pop sm:p-7">
                <div className="flex flex-col items-center gap-3">
                  <span className="font-display text-[13px] font-extrabold tracking-wider text-brand-500">{s.n}</span>
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-500 group-hover:text-white"><s.icon className="h-5 w-5" /></span>
                </div>
                <div>
                  <h3 className="font-display text-[19px] font-extrabold tracking-tight text-ink-900">{s.t}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-slate-600">{s.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* STORIES */}
      <section id="stories" className="relative overflow-hidden bg-ink-900 py-24 text-white sm:py-28">
        <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-50" />
        <div className="pointer-events-none absolute -left-24 top-10 h-96 w-96 rounded-full bg-brand-500/25 blur-[110px]" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-pink-500/20 blur-[110px]" />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <span className="section-label text-brand-300">Stories from the network</span>
              <h2 className="mt-3 font-display text-[34px] font-extrabold leading-tight tracking-[-0.035em] sm:text-[42px]">Less busywork. More growth.</h2>
            </div>
            <div className="flex items-center gap-2 text-[12.5px] text-slate-300"><span className="flex gap-0.5">{[0, 1, 2, 3, 4].map((i) => <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />)}</span> Loved by the Adverra community</div>
          </div>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {[
              { q: 'I can see exactly which campaigns are working, pause what is not, and approve creator content in one place. Our team finally has a single source of truth for paid growth.', n: 'Ada Okafor', r: 'Head of Growth, NovaFlow', c: '#4F46E5', ini: 'AO' },
              { q: 'The deal pipeline is refreshingly simple. I apply, get accepted, post, and the payment lands after approval. I spend my time creating instead of chasing invoices.', n: 'Maya Chen', r: 'Lifestyle creator · 128K on Instagram', c: '#EC4899', ini: 'MC' },
              { q: 'We verified The Daily Byte, added our placements in minutes and watched earnings build every day. The revenue share is clear and payouts are easy to request.', n: 'Liam Novak', r: 'Founder, Northstar Media', c: '#0EA5E9', ini: 'LN' },
            ].map((t) => (
              <figure key={t.n} className="flex flex-col rounded-[26px] border border-white/10 bg-white/[0.045] p-7 backdrop-blur transition hover:bg-white/[0.07]">
                <Quote className="h-7 w-7 text-brand-300/70" />
                <blockquote className="mt-4 flex-1 text-[14.5px] leading-relaxed text-slate-200">“{t.q}”</blockquote>
                <figcaption className="mt-7 flex items-center gap-3 border-t border-white/10 pt-5">
                  <span className="grid h-10 w-10 place-items-center rounded-full text-xs font-bold text-white" style={{ background: t.c }}>{t.ini}</span>
                  <div><p className="text-[13px] font-bold text-white">{t.n}</p><p className="text-[11.5px] text-slate-400">{t.r}</p></div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-[#4f40ea] via-brand-500 to-[#a855f7] px-6 py-14 text-center text-white shadow-pop sm:px-12 sm:py-20">
          <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-40" />
          <div className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full bg-white/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-10 h-72 w-72 rounded-full bg-amber-300/25 blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11.5px] font-semibold backdrop-blur"><Sparkles className="h-3.5 w-3.5 text-amber-300" /> Your next campaign starts here</span>
            <h2 className="mt-6 font-display text-[36px] font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-[52px]">Ready to turn attention into revenue?</h2>
            <p className="mx-auto mt-4 max-w-xl text-[15.5px] leading-relaxed text-white/80">Join brands, creators, websites and apps growing together on one intelligent advertising network.</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to={user ? roleHome(user.role) : '/register?role=advertiser'}><Button size="lg" variant="secondary" className="border-0 bg-white px-6 text-brand-700 hover:bg-white" icon={<ArrowRight className="h-4 w-4" />}><span className="flex-row-reverse">Get started free</span></Button></Link>
              <Link to="/login"><Button size="lg" variant="ghost" className="border border-white/25 px-6 text-white hover:bg-white/10 hover:text-white">View a live demo</Button></Link>
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[12px] font-medium text-white/75">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" /> Free to join</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" /> No setup fees</span>
              <span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> Human-reviewed accounts</span>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200/80 bg-[#fafafe]">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-slate-500">The AI-powered advertising and monetization network for advertisers, creators, publishers and app owners.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['website', 'mobile_app', 'instagram', 'youtube', 'tiktok', 'facebook', 'x', 'snapchat'].map((p) => <PlatformIcon key={p} platform={p} size="sm" />)}
            </div>
          </div>
          {[
            { t: 'Advertisers', l: [['Create a campaign', '/register?role=advertiser'], ['Campaign analytics', '/login'], ['Creator deals', '/login'], ['Billing & invoices', '/login']] },
            { t: 'Partners', l: [['Join as a creator', '/register?role=creator'], ['Monetize a website', '/register?role=publisher'], ['Monetize an app', '/register?role=publisher'], ['Partner earnings', '/login']] },
            { t: 'Platform', l: [['How it works', '#how'], ['Fraud protection', '#platform'], ['Log in', '/login'], ['Get started', '/register']] },
          ].map((col) => (
            <div key={col.t}>
              <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-slate-400">{col.t}</p>
              <ul className="mt-4 space-y-2.5">
                {col.l.map(([label, href]) => (
                  <li key={label}>{href.startsWith('#') ? <a href={href} className="text-[13px] text-slate-600 transition hover:text-brand-600">{label}</a> : <Link to={href} className="text-[13px] text-slate-600 transition hover:text-brand-600">{label}</Link>}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-slate-200/70">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-6 text-[12px] text-slate-500 sm:flex-row sm:px-8">
            <p>© {new Date().getFullYear()} Adverra Network. Built for the open web.</p>
            <p className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> All network systems operational</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
