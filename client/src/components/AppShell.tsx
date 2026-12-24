import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, ClipboardCheck, Compass, Handshake, LayoutDashboard, LifeBuoy, Link2, LogOut, Megaphone, Menu, Receipt, Settings,
  ShieldAlert, Users, Wallet, X, Globe, CheckCircle2, ChevronRight, type LucideIcon,
} from 'lucide-react';
import { useAuth, roleLabel, type Role } from '../lib/auth';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { Avatar, cn } from './ui';

interface NavItem { label: string; to: string; icon: LucideIcon; end?: boolean }

const NAV: Record<Role, NavItem[]> = {
  admin: [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Approvals', to: '/admin/approvals', icon: ClipboardCheck },
    { label: 'Campaigns', to: '/admin/campaigns', icon: Megaphone },
    { label: 'Users', to: '/admin/users', icon: Users },
    { label: 'Payouts', to: '/admin/payouts', icon: Wallet },
    { label: 'Finance', to: '/admin/finance', icon: Receipt },
    { label: 'Fraud center', to: '/admin/fraud', icon: ShieldAlert },
    { label: 'Support', to: '/admin/support', icon: LifeBuoy },
    { label: 'Settings', to: '/admin/settings', icon: Settings },
  ],
  advertiser: [
    { label: 'Overview', to: '/advertiser', icon: LayoutDashboard, end: true },
    { label: 'Campaigns', to: '/advertiser/campaigns', icon: Megaphone },
    { label: 'Creator deals', to: '/advertiser/sponsorships', icon: Handshake },
    { label: 'Analytics', to: '/advertiser/analytics', icon: BarChart3 },
    { label: 'Billing', to: '/advertiser/billing', icon: Receipt },
  ],
  creator: [
    { label: 'Overview', to: '/creator', icon: LayoutDashboard, end: true },
    { label: 'Social accounts', to: '/creator/accounts', icon: Link2 },
    { label: 'Opportunities', to: '/creator/opportunities', icon: Compass },
    { label: 'My deals', to: '/creator/sponsorships', icon: Handshake },
    { label: 'Earnings', to: '/creator/earnings', icon: Wallet },
  ],
  publisher: [
    { label: 'Overview', to: '/publisher', icon: LayoutDashboard, end: true },
    { label: 'My properties', to: '/publisher/properties', icon: Globe },
    { label: 'Earnings', to: '/publisher/earnings', icon: Wallet },
  ],
};

const ROLE_TAG: Record<Role, string> = {
  admin: 'Admin workspace', advertiser: 'Advertiser workspace', creator: 'Creator workspace', publisher: 'Publisher workspace',
};

export default function AppShell() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const role = (user?.role || 'advertiser') as Role;
  const nav = NAV[role] || [];
  const supportPath = role === 'admin' ? '/admin/support' : '/support';

  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const current = [...nav].sort((a, b) => b.to.length - a.to.length).find((n) => (n.end ? location.pathname === n.to : location.pathname === n.to || location.pathname.startsWith(`${n.to}/`)));

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="min-h-screen bg-[#f5f6fb]">
      {open && <div className="fixed inset-0 z-40 bg-ink-950/55 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}

      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-[266px] flex-col overflow-hidden bg-ink-900 text-white transition-transform duration-300 ease-out lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-fuchsia-500/10 blur-3xl" />

        <div className="relative flex h-[72px] items-center justify-between px-6">
          <Logo variant="light" />
          <button onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close navigation"><X className="h-4 w-4" /></button>
        </div>

        <div className="relative px-4">
          <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.04] px-3 py-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-dot" />
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-slate-300">{ROLE_TAG[role]}</span>
          </div>
        </div>

        <nav className="no-scrollbar relative mt-5 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          <p className="mb-2 px-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-500">Workspace</p>
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150',
                isActive ? 'bg-gradient-to-r from-brand-500 to-[#7563ff] text-white shadow-[0_10px_24px_-12px_rgba(124,108,255,.9)]' : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
              )}
            >
              {({ isActive }) => (
                <>
                  <item.icon className={cn('h-[17px] w-[17px] shrink-0 transition-colors', isActive ? 'text-white' : 'text-slate-500 group-hover:text-slate-200')} />
                  <span className="flex-1">{item.label}</span>
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-white/80" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="relative px-4 pb-4">
          {role === 'admin' ? (
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-3.5">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-white"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-dot" /> Network healthy</div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-400">Delivery, tracking and payouts are running normally.</p>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-3.5">
              <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-brand-500/40 blur-2xl" />
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white"><LifeBuoy className="h-3.5 w-3.5 text-brand-300" /> Need a hand?</div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-400">Our team usually replies within one business day.</p>
              <NavLink to="/support" className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-300 transition hover:text-white">Contact support <ChevronRight className="h-3.5 w-3.5" /></NavLink>
            </div>
          )}
        </div>

        <div className="relative border-t border-white/[0.07] px-4 py-4">
          <div className="flex items-center gap-3">
            <Avatar name={user?.name} color={user?.avatar_color} size="md" className="ring-white/10" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user?.profile?.company_name || roleLabel(role)}</p>
            </div>
            <button onClick={handleLogout} title="Sign out" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-[266px]">
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-2 border-b border-slate-200/70 bg-white/85 px-3 backdrop-blur-xl sm:h-[68px] sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setOpen(true)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 lg:hidden" aria-label="Open navigation"><Menu className="h-[18px] w-[18px]" /></button>
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold text-ink-900 sm:text-[16px]">{current?.label || 'Workspace'}</p>
              <p className="hidden truncate text-[11.5px] text-slate-400 sm:block">{roleLabel(role)} · Adverra network</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-600 md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse-dot" /> Live network
            </span>
            <ThemeToggle />
            <NavLink to={supportPath} title="Help & support" aria-label="Help & support" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-slate-900"><LifeBuoy className="h-[17px] w-[17px]" /></NavLink>
            <div className="hidden items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 md:flex">
              <Avatar name={user?.name} color={user?.avatar_color} size="sm" className="ring-0" />
              <div className="leading-tight">
                <p className="max-w-[140px] truncate text-[12.5px] font-semibold text-ink-900">{user?.name}</p>
                <p className="text-[10.5px] text-slate-400">{user?.profile?.company_name || roleLabel(role)}</p>
              </div>
            </div>
            <button onClick={handleLogout} title="Sign out" aria-label="Sign out" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"><LogOut className="h-[17px] w-[17px]" /></button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
