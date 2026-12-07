import React from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import {
  Bell, BookOpen, Gift, HandCoins, Home, IdCard, Package, Radar, ShieldCheck, UserRound, Wallet, ArrowRightLeft, ExternalLink
} from 'lucide-react';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';

export default function DashboardLayout() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();

  /* The customer's actual tasks — nothing else in the main list. */
  const links = [
    { to: '/dashboard', end: true, icon: Home, label: t('dash.overview') },
    { to: '/dashboard/orders', icon: Package, label: t('dash.orders') },
    { to: '/dashboard/book-requests', icon: BookOpen, label: t('br.myRequests') },
    { to: '/dashboard/daraz-orders', icon: ExternalLink, label: t('dr.title') },
    { to: '/dashboard/wallet', icon: Wallet, label: t('dash.wallet') },
    { to: '/dashboard/referral', icon: Gift, label: t('dash.referral') }
  ];

  /* Account management lives below the divider — needed, but not daily tasks. */
  const accountLinks = [
    { to: '/dashboard/notifications', icon: Bell, label: t('dash.notifications') },
    { to: '/dashboard/profile', icon: UserRound, label: t('dash.profile') },
    { to: '/dashboard/security', icon: ShieldCheck, label: t('dash.security') }
  ];

  return (
    <div className="container-app py-5">
      <div className="grid min-w-0 gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="min-w-0">
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <div className="mb-3 flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-forest-900 text-sm font-extrabold text-white">
                {user?.full_name?.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-extrabold text-slate-800">{user?.full_name}</p>
                <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
              </div>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-emerald-50 p-2.5">
                <p className="text-[9px] font-bold uppercase tracking-wide text-emerald-600">{lang === 'bn' ? 'উপলব্ধ' : 'Available'}</p>
                <p className="text-[13px] font-extrabold text-emerald-800">{fmt(user?.wallet?.available ?? 0)}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-2.5">
                <p className="text-[9px] font-bold uppercase tracking-wide text-amber-600">{t('c.pending')}</p>
                <p className="text-[13px] font-extrabold text-amber-800">{fmt(user?.wallet?.pending ?? 0)}</p>
              </div>
            </div>
            <nav className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:block lg:space-y-0.5 lg:overflow-visible">
              {links.map(({ to, end, icon: Icon, label }) => (
                <NavLink key={to} to={to} end={end}
                  className={({ isActive }) => `flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-[12.5px] font-semibold transition ${
                    isActive ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}>
                  <Icon size={15} /> {label}
                </NavLink>
              ))}

              <div className="my-2 hidden border-t border-slate-100 lg:block" />
              <p className="mb-1 mt-3 hidden px-3 text-[9.5px] font-bold uppercase tracking-wider text-slate-400 lg:block">
                {lang === 'bn' ? 'অ্যাকাউন্ট' : 'Account'}
              </p>
              {accountLinks.map(({ to, icon: Icon, label }) => (
                <NavLink key={to} to={to}
                  className={({ isActive }) => `flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-[12.5px] font-semibold transition ${
                    isActive ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}>
                  <Icon size={15} /> {label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="mt-3 hidden rounded-2xl border border-emerald-100 bg-emerald-50/60 p-3.5 text-[11.5px] leading-relaxed text-emerald-800 lg:block">
            <HandCoins size={16} className="mb-1.5" />
            {lang === 'bn'
              ? 'পেন্ডিং ক্যাশব্যাক উইথড্র করা যায় না — যোগ্যতা পূরণ হলে নিশ্চিত হয়।'
              : 'Pending cashback is not withdrawable — it confirms when eligibility is met.'}
          </div>
        </aside>
        <div className="min-w-0 overflow-hidden"><Outlet /></div>
      </div>
    </div>
  );
}
