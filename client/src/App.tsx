import { useEffect } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Compass } from 'lucide-react';
import AppShell from './components/AppShell';
import Logo from './components/Logo';
import ThemeToggle from './components/ThemeToggle';
import { Button, PageLoader } from './components/ui';
import { useAuth, roleHome, type Role } from './lib/auth';
import { useTheme } from './lib/theme';

import Landing from './pages/Landing';
import LoginPage from './pages/Login';
import Register from './pages/Register';
import PendingAccount from './pages/PendingAccount';
import Support from './pages/Support';

import AdminOverview from './pages/admin/AdminOverview';
import AdminApprovals from './pages/admin/AdminApprovals';
import AdminCampaigns from './pages/admin/AdminCampaigns';
import AdminUsers from './pages/admin/AdminUsers';
import AdminPayouts from './pages/admin/AdminPayouts';
import AdminFinance from './pages/admin/AdminFinance';
import AdminFraud from './pages/admin/AdminFraud';
import AdminSupport from './pages/admin/AdminSupport';
import AdminSettings from './pages/admin/AdminSettings';

import AdvertiserOverview from './pages/advertiser/AdvertiserOverview';
import AdvertiserCampaigns from './pages/advertiser/AdvertiserCampaigns';
import CampaignEditor from './pages/advertiser/CampaignEditor';
import AdvertiserSponsorships from './pages/advertiser/AdvertiserSponsorships';
import AdvertiserAnalytics from './pages/advertiser/AdvertiserAnalytics';
import AdvertiserBilling from './pages/advertiser/AdvertiserBilling';

import CreatorOverview from './pages/creator/CreatorOverview';
import CreatorAccounts from './pages/creator/CreatorAccounts';
import CreatorOpportunities from './pages/creator/CreatorOpportunities';
import CreatorDeals from './pages/creator/CreatorDeals';
import CreatorEarnings from './pages/creator/CreatorEarnings';

import PublisherOverview from './pages/publisher/PublisherOverview';
import PublisherProperties from './pages/publisher/PublisherProperties';
import PublisherPropertyDetail from './pages/publisher/PublisherPropertyDetail';
import PublisherEarnings from './pages/publisher/PublisherEarnings';

/** Requires a signed-in, active account. Pending/suspended/rejected users see the review screen. */
function Protected() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-[#f5f6fb]"><PageLoader label="Checking your session…" /></div>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (user.status !== 'active') {
    return <PendingAccount />;
  }
  return <Outlet />;
}

/** Restricts a nested route group to one role. Other roles are sent to their own workspace. */
function RoleGate({ role }: { role: Role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={roleHome(user.role)} replace />;
  return <Outlet />;
}

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={roleHome(user?.role)} replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); }, [pathname]);
  return null;
}

function NotFound() {
  const { user } = useAuth();
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f5f6fb] px-5 py-12">
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-50" />
      <div className="pointer-events-none absolute -left-24 top-8 h-80 w-80 rounded-full bg-brand-200/50 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-pink-200/50 blur-[100px]" />
      <div className="relative w-full max-w-lg text-center">
        <Link to="/" className="inline-block"><Logo size="lg" /></Link>
        <div className="card mt-8 px-7 py-9 sm:px-10">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Compass className="h-6 w-6" /></span>
          <p className="mt-5 text-[11.5px] font-bold uppercase tracking-[0.16em] text-brand-600">Error 404</p>
          <h1 className="mt-2 font-display text-[27px] font-extrabold tracking-tight text-ink-900">This page took a wrong turn.</h1>
          <p className="mx-auto mt-2.5 max-w-sm text-[13.5px] leading-relaxed text-slate-500">The page you are looking for does not exist, was moved, or is not part of your workspace.</p>
          <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
            <Link to={user ? roleHome(user.role) : '/'}><Button className="w-full sm:w-auto">{user ? 'Back to my workspace' : 'Back to home'}</Button></Link>
            {!user && <Link to="/login"><Button variant="secondary" className="w-full sm:w-auto">Sign in</Button></Link>}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { theme } = useTheme();
  return (
    <>
      <Toaster theme={theme} position="top-right" richColors closeButton toastOptions={{ duration: 4200 }} />
      <ScrollToTop />
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<Register />} />

        {/* Signed-in, active accounts */}
        <Route element={<Protected />}>
          <Route path="/app" element={<HomeRedirect />} />

          <Route element={<AppShell />}>
            <Route path="/support" element={<Support />} />

            {/* Admin */}
            <Route element={<RoleGate role="admin" />}>
              <Route path="/admin" element={<AdminOverview />} />
              <Route path="/admin/approvals" element={<AdminApprovals />} />
              <Route path="/admin/campaigns" element={<AdminCampaigns />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/payouts" element={<AdminPayouts />} />
              <Route path="/admin/finance" element={<AdminFinance />} />
              <Route path="/admin/fraud" element={<AdminFraud />} />
              <Route path="/admin/support" element={<AdminSupport />} />
              <Route path="/admin/settings" element={<AdminSettings />} />
            </Route>

            {/* Advertiser */}
            <Route element={<RoleGate role="advertiser" />}>
              <Route path="/advertiser" element={<AdvertiserOverview />} />
              <Route path="/advertiser/campaigns" element={<AdvertiserCampaigns />} />
              <Route path="/advertiser/campaigns/new" element={<CampaignEditor />} />
              <Route path="/advertiser/campaigns/:id/edit" element={<CampaignEditor />} />
              <Route path="/advertiser/sponsorships" element={<AdvertiserSponsorships />} />
              <Route path="/advertiser/analytics" element={<AdvertiserAnalytics />} />
              <Route path="/advertiser/billing" element={<AdvertiserBilling />} />
            </Route>

            {/* Creator */}
            <Route element={<RoleGate role="creator" />}>
              <Route path="/creator" element={<CreatorOverview />} />
              <Route path="/creator/accounts" element={<CreatorAccounts />} />
              <Route path="/creator/opportunities" element={<CreatorOpportunities />} />
              <Route path="/creator/sponsorships" element={<CreatorDeals />} />
              <Route path="/creator/earnings" element={<CreatorEarnings />} />
            </Route>

            {/* Publisher */}
            <Route element={<RoleGate role="publisher" />}>
              <Route path="/publisher" element={<PublisherOverview />} />
              <Route path="/publisher/properties" element={<PublisherProperties />} />
              <Route path="/publisher/properties/:id" element={<PublisherPropertyDetail />} />
              <Route path="/publisher/earnings" element={<PublisherEarnings />} />
            </Route>
          </Route>
        </Route>

        {/* Unknown routes */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
