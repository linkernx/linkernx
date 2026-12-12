import React, { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ConfirmProvider } from './components/ConfirmDialog';
import Header from './components/Header';
import Footer from './components/Footer';
import BottomNav from './components/BottomNav';
import { DemoBanner, Spinner } from './components/ui';
import { useAuth } from './lib/store';
import { useLang } from './i18n';

import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import Checkout from './pages/Checkout';
import Auth from './pages/Auth';
import ResetPassword from './pages/ResetPassword';
import Wishlist from './pages/Wishlist';
import Legal from './pages/Legal';
import Vouchers from './pages/Vouchers';
import ReferralPublic from './pages/ReferralPublic';
import HowItWorks from './pages/HowItWorks';
import About from './pages/About';
import Stores from './pages/Stores';
import Help from './pages/Help';
import Collections from './pages/Collections';
import Books from './pages/Books';
import NotFound from './pages/NotFound';

/* customer dashboard */
import DashboardLayout from './pages/dashboard/Layout';
import Overview from './pages/dashboard/Overview';
import Orders from './pages/dashboard/Orders';
import OrderDetail from './pages/dashboard/OrderDetail';
import BookRequests from './pages/dashboard/BookRequests';
import Wallet from './pages/dashboard/Wallet';
import Referral from './pages/dashboard/Referral';
import Withdrawals from './pages/dashboard/Withdrawals';
import Notifications from './pages/dashboard/Notifications';
import Profile from './pages/dashboard/Profile';
import Security from './pages/dashboard/Security';

/* admin (lazy so customers never download it) */
const AdminApp = lazy(() => import('./pages/admin/AdminApp'));

function ScrollTop() {
  const { pathname } = useLocation();
  React.useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as any }); }, [pathname]);
  return null;
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}
function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}&admin=1`} replace />;
  if (user.role !== 'admin') return <Navigate to="/admin-denied" replace />;
  return <>{children}</>;
}

function AdminDenied() {
  const { t } = useLang();
  return (
    <div className="container-app py-24 text-center">
      <p className="text-6xl">🔒</p>
      <h1 className="mt-4 text-2xl font-extrabold text-forest-900">{t('a.accessDenied')}</h1>
      <p className="mt-1 text-sm text-slate-500">{t('a.accessDeniedSub')}</p>
      <a href="/" className="mt-6 inline-block rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">{t('nav.home')}</a>
    </div>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith('/admin');
  const isAuth = pathname === '/login' || pathname === '/register' || pathname === '/signup';
  return (
    <ConfirmProvider>
    <div className="flex min-h-screen flex-col">
      <ScrollTop />
      {!isAdmin && <Header />}
      {!isAdmin && !isAuth && <DemoBanner />}
      <main key={pathname} className="flex-1 page-in">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/store" element={<Shop mode="direct" />} />
          <Route path="/stores" element={<Stores />} />
          <Route path="/stores/:slug" element={<Stores />} />
          <Route path="/help" element={<Help />} />
          <Route path="/about" element={<About />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/collections/:slug" element={<Collections />} />
          <Route path="/books" element={<Books />} />
          <Route path="/partner-deals" element={<Shop mode="affiliate" />} />
          <Route path="/products" element={<Shop mode="all" />} />
          <Route path="/category/:slug" element={<Shop mode="all" categoryFromRoute />} />
          <Route path="/search" element={<Shop mode="all" searchMode />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/cashback" element={<HowItWorks cashbackPage />} />
          {/* /how-it-works was the same page as /cashback — one page now. */}
          <Route path="/how-it-works" element={<Navigate to="/cashback" replace />} />
          {/* Guessed / old URLs redirect to the real routes instead of 404. */}
          <Route path="/account" element={<Navigate to="/dashboard" replace />} />
          <Route path="/terms" element={<Navigate to="/legal/terms" replace />} />
          <Route path="/privacy" element={<Navigate to="/legal/privacy" replace />} />
          <Route path="/return-policy" element={<Navigate to="/legal/returns" replace />} />
          <Route path="/orders" element={<Navigate to="/dashboard/orders" replace />} />
          <Route path="/vouchers" element={<Vouchers />} />
          <Route path="/referral" element={<ReferralPublic />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          {/* /signup is an alias for /register — the address people expect. */}
          <Route path="/signup" element={<Auth mode="register" />} />
          <Route path="/legal/:doc" element={<Legal />} />

          <Route path="/dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
            <Route index element={<Overview />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:code" element={<OrderDetail />} />
            <Route path="book-requests" element={<BookRequests />} />
            <Route path="wallet" element={<Wallet />} />
            <Route path="referral" element={<Referral />} />
            {/* withdrawals now live inside the Wallet page */}
            <Route path="withdrawals" element={<Navigate to="/dashboard/wallet" replace />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile />} />
            <Route path="security" element={<Security />} />
          </Route>

          <Route path="/admin-denied" element={<AdminDenied />} />
          <Route path="/admin/*" element={<RequireAdmin><Suspense fallback={<Spinner />}><AdminApp /></Suspense></RequireAdmin>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!isAdmin && <Footer />}
      {/* Mobile bottom nav (sm and below only) + spacer so it never covers
          the footer or page content on phones. */}
      {!isAdmin && <BottomNav />}
      {!isAdmin && <div className="h-14 shrink-0 sm:hidden" aria-hidden />}
    </div>
    </ConfirmProvider>
  );
}
