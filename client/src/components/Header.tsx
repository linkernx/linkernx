import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronDown, Heart, LayoutGrid, LogOut, Menu, Search, ShoppingCart, User, X
} from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth, useCart, useWishlist } from '../lib/store';
import { useSite } from '../lib/site';
import { api } from '../lib/api';
import { Logo, TypeBadge } from './ui';

interface Sug { type: string; label: string; label_bn: string; slug: string; product_type?: string }

export default function Header() {
  const { t, pick, lang, setLang } = useLang();
  const { user, logout } = useAuth();
  const cart = useCart();
  const wish = useWishlist();
  const site = useSite();
  const nav = useNavigate();

  const [q, setQ] = useState('');
  const [sugs, setSugs] = useState<Sug[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const debounce = useRef<any>(null);

  /* search suggestions with debounce */
  useEffect(() => {
    if (!q.trim()) { setSugs([]); return; }
    clearTimeout(debounce.current);
    debounce.current = setTimeout(async () => {
      try {
        const r = await api.get<{ suggestions: Sug[] }>(`/api/search?q=${encodeURIComponent(q)}`);
        setSugs(r.suggestions.slice(0, 7));
      } catch { setSugs([]); }
    }, 220);
    return () => clearTimeout(debounce.current);
  }, [q]);

  /* click-outside closes menus — prevents search overlay conflicts */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const submitSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!q.trim()) return;
    setSearchOpen(false);
    nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  const searchBar = (
    <div ref={searchRef} className="relative w-full">
      <form onSubmit={submitSearch} role="search" className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={e => { setQ(e.target.value); setSearchOpen(true); }}
          onFocus={() => setSearchOpen(true)}
          placeholder={t('nav.searchPlaceholder')}
          aria-label={t('nav.searchPlaceholder')}
          className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-10 pr-20 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
        {q && (
          <button type="button" onClick={() => { setQ(''); setSugs([]); }} className="absolute right-14 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label={t('c.close')}>
            <X size={14} />
          </button>
        )}
        <button type="submit" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-forest-900 px-3 py-1.5 text-[12px] font-bold text-white hover:bg-forest-800">
          {t('c.search')}
        </button>
      </form>
      {searchOpen && (sugs.length > 0 || q.trim()) && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-xl border border-slate-100 bg-white shadow-lift">
          {sugs.length === 0 ? (
            <p className="px-4 py-3 text-[13px] text-slate-400">{t('c.loading')}</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1">
              {sugs.map((s, i) => (
                <li key={i}>
                  {s.type === 'product' ? (
                    <Link to={`/product/${s.slug}`} onClick={() => setSearchOpen(false)} className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-slate-50">
                      <span className="line-2 flex-1 text-[13px] font-medium text-slate-700">{pick(s, 'label')}</span>
                      {s.product_type && <TypeBadge type={s.product_type} />}
                    </Link>
                  ) : (
                    <Link to={`/category/${s.slug}`} onClick={() => setSearchOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50">
                      <LayoutGrid size={13} className="text-brand-600" /> {pick(s, 'label')}
                    </Link>
                  )}
                </li>
              ))}
              <li>
                <button onClick={() => submitSearch()} className="w-full px-4 py-2.5 text-left text-[13px] font-bold text-brand-700 hover:bg-brand-50">
                  {t('c.search')} “{q}” →
                </button>
              </li>
            </ul>
          )}
        </div>
      )}
    </div>
  );

  const navLinks = [
    { to: '/store', label: t('nav.store') },
    { to: '/stores', label: lang === 'bn' ? 'স্টোরসমূহ' : 'Stores' },
    { to: '/partner-deals', label: t('nav.partner') },
    { to: '/products', label: t('nav.all') },
    { to: '/cashback', label: t('nav.cashback') },
    { to: '/vouchers', label: t('nav.vouchers') },
    { to: '/referral', label: t('nav.referral') }
  ];

  return (
    <>
      {/* top promo strip */}
      <div className="border-b border-emerald-100 bg-emerald-50 text-forest-900">
        <div className="container-app flex h-8 items-center justify-between gap-2 text-[11px] font-medium">
          <p className="min-w-0 flex-1 truncate opacity-90">
            {/* Mobile gets the short version so nothing is cut off mid-word */}
            <span className="sm:hidden">
              {lang === 'bn' ? '🚚 ৳৮০ ঢাকায় · ৳১৩০ বাইরে' : '🚚 ৳80 Dhaka · ৳130 outside'}
            </span>
            <span className="hidden sm:inline">
              {lang === 'bn' ? '🚚 ঢাকায় ৳৮০ · বাইরে ৳১৩০ · ক্যাশব্যাক সহ ডেলিভারি' : '🚚 Delivery ৳80 in Dhaka · ৳130 outside · Cashback on delivered orders'}
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-1" role="group" aria-label={t('nav.language')}>
            <button onClick={() => setLang('en')} className={`rounded px-1.5 py-0.5 transition ${lang === 'en' ? 'bg-forest-900 font-bold text-white' : 'opacity-75 hover:opacity-100'}`}>English</button>
            <span className="opacity-40">|</span>
            <button onClick={() => setLang('bn')} className={`rounded px-1.5 py-0.5 font-bangla transition ${lang === 'bn' ? 'bg-forest-900 font-bold text-white' : 'opacity-75 hover:opacity-100'}`}>বাংলা</button>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur">
        <div className="container-app flex h-16 items-center gap-2 sm:gap-4">
          <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileMenu(true)} aria-label={t('nav.menu')}>
            <Menu size={20} />
          </button>
          <Logo />
          <div className="hidden flex-1 md:block">{searchBar}</div>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            <div className="relative" ref={accountRef}>
              <button
                onClick={() => setAccountOpen(o => !o)}
                className="flex items-center gap-1.5 rounded-xl px-2 py-2 text-slate-600 hover:bg-slate-100"
                aria-label={t('nav.account')}
                aria-expanded={accountOpen}
              >
                <User size={20} />
                <span className="hidden text-[12px] font-bold sm:block">{user ? user.full_name.split(' ')[0] : t('nav.login')}</span>
                <ChevronDown size={13} className={`hidden transition sm:block ${accountOpen ? 'rotate-180' : ''}`} />
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-56 overflow-hidden rounded-xl border border-slate-100 bg-white py-1.5 shadow-lift anim-in">
                  {user ? (
                    <>
                      <div className="border-b border-slate-100 px-4 py-2.5">
                        <p className="text-[13px] font-bold text-slate-800">{user.full_name}</p>
                        <p className="truncate text-[11px] text-slate-400">{user.email}</p>
                      </div>
                      <Link to="/dashboard" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50">{t('nav.dashboard')}</Link>
                      <Link to="/dashboard/wallet" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50">{t('dash.wallet')}</Link>
                      {user.role === 'admin' && (
                        <Link to="/admin" onClick={() => setAccountOpen(false)} className="block bg-forest-50 px-4 py-2 text-[13px] font-bold text-forest-800 hover:bg-forest-100">{t('nav.admin')} →</Link>
                      )}
                      <button onClick={() => { logout(); setAccountOpen(false); }} className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50">
                        <LogOut size={14} /> {t('nav.logout')}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-bold text-forest-900 hover:bg-slate-50">{t('nav.login')}</Link>
                      <Link to="/register" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50">{t('nav.register')}</Link>
                    </>
                  )}
                </div>
              )}
            </div>
            <Link to="/wishlist" className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100" aria-label={t('nav.wishlist')}>
              <Heart size={20} />
              {wish.ids.length > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{wish.ids.length}</span>}
            </Link>
            <Link to="/cart" className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100" aria-label={t('nav.cart')}>
              <ShoppingCart size={20} />
              {cart.count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent-500 px-1 text-[9px] font-bold text-white">{cart.count}</span>}
            </Link>
          </div>
        </div>
        {/* mobile search row */}
        <div className="container-app pb-2.5 md:hidden">{searchBar}</div>

        {/* desktop category nav */}
        <nav className="hidden border-t border-slate-100 lg:block" aria-label="Primary">
          <div className="container-app flex items-center gap-1">
            <div className="relative">
              <button
                onClick={() => setCatsOpen(o => !o)}
                onBlur={() => setTimeout(() => setCatsOpen(false), 150)}
                className="flex items-center gap-1.5 rounded-b-lg px-3 py-2.5 text-[13px] font-bold text-forest-900 hover:bg-slate-50"
                aria-expanded={catsOpen}
              >
                <LayoutGrid size={15} className="text-brand-600" /> {t('nav.categories')} <ChevronDown size={13} className={catsOpen ? 'rotate-180' : ''} />
              </button>
              {catsOpen && (
                <div className="absolute left-0 top-full z-50 grid w-[560px] grid-cols-3 gap-0.5 rounded-xl border border-slate-100 bg-white p-2 shadow-lift anim-in">
                  {(site?.categories || []).map(c => (
                    <Link key={c.slug} to={`/category/${c.slug}`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-brand-50 hover:text-brand-800">
                      <span className="text-base">{c.icon}</span> {pick(c, 'name')}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {navLinks.map(l => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) =>
                `rounded-b-lg border-b-2 px-3 py-2.5 text-[13px] font-semibold transition ${
                  isActive ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-600 hover:text-forest-900'
                }`}>
                {l.label}
                {l.to === '/partner-deals' && <span className="ml-1 rounded bg-accent-100 px-1 py-0.5 text-[9px] font-extrabold text-accent-700">HOT</span>}
              </NavLink>
            ))}
            <div className="ml-auto flex items-center gap-1.5 py-1.5 text-[12px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              {lang === 'bn' ? 'ক্যাশব্যাক ওয়ালেট লাইভ' : 'Cashback wallet live'}
            </div>
          </div>
        </nav>
      </header>

      {/* mobile drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileMenu(false)} />
          <div className="absolute inset-y-0 left-0 w-[84%] max-w-xs overflow-y-auto bg-white p-4 anim-in">
            <div className="mb-4 flex items-center justify-between">
              <Logo size="sm" />
              <button onClick={() => setMobileMenu(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={t('c.close')}><X size={18} /></button>
            </div>
            <div className="space-y-0.5">
              {navLinks.map(l => (
                <Link key={l.to} to={l.to} onClick={() => setMobileMenu(false)} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-brand-50">{l.label}</Link>
              ))}
            </div>
            <p className="mb-2 mt-5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">{t('nav.categories')}</p>
            <div className="space-y-0.5">
              {(site?.categories || []).map(c => (
                <Link key={c.slug} to={`/category/${c.slug}`} onClick={() => setMobileMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-slate-600 hover:bg-slate-50">
                  <span>{c.icon}</span> {pick(c, 'name')}
                </Link>
              ))}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {!user && <Link to="/login" onClick={() => setMobileMenu(false)} className="rounded-xl border border-slate-200 py-2.5 text-center text-[13px] font-bold text-slate-700">{t('nav.login')}</Link>}
              {!user && <Link to="/register" onClick={() => setMobileMenu(false)} className="rounded-xl bg-forest-900 py-2.5 text-center text-[13px] font-bold text-white">{t('nav.register')}</Link>}
              {user && <Link to="/dashboard" onClick={() => setMobileMenu(false)} className="col-span-2 rounded-xl bg-forest-900 py-2.5 text-center text-[13px] font-bold text-white">{t('nav.dashboard')}</Link>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
