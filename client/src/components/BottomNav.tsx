import React from 'react';
import { NavLink } from 'react-router-dom';
import { BookOpen, Heart, Home, Store, User } from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth, useWishlist } from '../lib/store';

/* Mobile-only sticky bottom navigation (Home | Store | Books | Wishlist |
   Account). Rendered on small screens only — desktop keeps the header nav.
   The cart stays in the header, per the brief. Every tab leads to a real
   working page; Account goes to the dashboard when signed in, else login. */
export default function BottomNav() {
  const { t } = useLang();
  const { user } = useAuth();
  const wish = useWishlist();

  const tabs = [
    { to: '/', label: t('nav.home'), icon: Home, end: true },
    { to: '/store', label: t('nav.store'), icon: Store },
    { to: '/books', label: t('nav.books'), icon: BookOpen },
    { to: '/wishlist', label: t('nav.wishlist'), icon: Heart, badge: wish.ids.length },
    { to: user ? '/dashboard' : '/login', label: t('nav.account'), icon: User }
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      aria-label={t('nav.menu')}
    >
      <div className="grid grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to + label}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-bold transition ${
                isActive ? 'text-forest-900' : 'text-slate-400 hover:text-slate-600'
              }`
            }
          >
            <span className="relative">
              <Icon size={20} />
              {!!badge && (
                <span className="absolute -right-2 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-red-500 px-0.5 text-[8px] font-bold text-white">
                  {badge}
                </span>
              )}
            </span>
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
