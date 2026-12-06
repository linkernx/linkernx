import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, MailWarning, Package, Radar, Wallet } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { Spinner, StatusChip, EmptyState } from '../../components/ui';

export default function Overview() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    api.get('/api/orders').then(setOrders).catch(() => setOrders([]));
    api.get('/api/daraz-stats').then(setStats).catch(() => {});
  }, []);

  const cards = [
    { label: t('dash.available'), value: fmt(user?.wallet?.available ?? 0), icon: Wallet, cls: 'from-emerald-500 to-teal-600', to: '/dashboard/wallet' },
    { label: t('dash.pendingCashback'), value: fmt(user?.wallet?.pending ?? 0), icon: Wallet, cls: 'from-amber-400 to-orange-500', to: '/dashboard/wallet' },
    { label: t('dash.orders'), value: String(orders?.length ?? '—'), icon: Package, cls: 'from-sky-500 to-blue-600', to: '/dashboard/orders' },
    { label: t('dr.totalClicks'), value: String(stats?.total_clicks ?? '—'), icon: Radar, cls: 'from-violet-500 to-purple-600', to: '/dashboard/daraz-tracking' }
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-forest-950 via-forest-900 to-brand-800 p-5 text-white sm:p-6">
        <h1 className="text-xl font-extrabold sm:text-2xl">{t('dash.welcome', { name: user?.full_name?.split(' ')[0] || '' })}</h1>
        <p className="mt-1 text-[12.5px] text-emerald-100/80">
          {lang === 'bn' ? 'সদস্য হয়েছেন' : 'Member since'} {fmtDate(user?.created_at || '', lang)}
        </p>
        {!user?.email_verified && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-amber-400/15 p-3 text-[12px] font-semibold text-amber-100 ring-1 ring-inset ring-amber-300/30">
            <MailWarning size={15} /> {t('dash.verifyNeeded')}
            <Link to="/dashboard/security" className="ml-auto rounded-lg bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/25">{t('auth.verify')} →</Link>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {cards.map(c => (
          <Link key={c.label} to={c.to} className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${c.cls} p-4 text-white shadow-card transition hover:shadow-lift`}>
            <c.icon size={18} className="opacity-80" />
            <p className="mt-2 text-lg font-extrabold tracking-tight">{c.value}</p>
            <p className="text-[10.5px] font-semibold opacity-85">{c.label}</p>
            <ArrowRight size={14} className="absolute right-3 top-3 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-extrabold text-slate-900">{t('dash.orders')}</h2>
            <Link to="/dashboard/orders" className="text-[12px] font-bold text-brand-700 hover:underline">{t('c.viewAll')} →</Link>
          </div>
          {orders === null ? <Spinner /> : orders.length === 0 ? (
            <EmptyState title={t('dash.noOrders')} action={<Link to="/store" className="rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white">{t('nav.store')}</Link>} />
          ) : (
            <ul className="divide-y divide-slate-50">
              {orders.slice(0, 4).map(o => (
                <li key={o.id}>
                  <Link to={`/dashboard/orders/${o.code}`} className="flex items-center justify-between gap-2 py-2.5 hover:bg-slate-50">
                    <div>
                      <p className="text-[12.5px] font-bold text-slate-700">{o.code}</p>
                      <p className="text-[10.5px] text-slate-400">{fmtDate(o.created_at, lang)} · {fmt(o.total)}</p>
                    </div>
                    <StatusChip status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-extrabold text-slate-900">{t('dash.darazTracking')}</h2>
            <Link to="/dashboard/daraz-tracking" className="text-[12px] font-bold text-accent-600 hover:underline">{t('c.viewAll')} →</Link>
          </div>
          {!stats ? <Spinner /> : (
            <div className="grid grid-cols-3 gap-2">
              {[
                { l: t('dr.totalClicks'), v: stats.total_clicks },
                { l: t('dr.submittedOrders'), v: stats.submitted_orders },
                { l: t('dr.pendingVerification'), v: stats.pending_verification },
                { l: t('dr.underReview'), v: stats.under_review },
                { l: t('dr.confirmedOrders'), v: stats.confirmed_orders },
                { l: t('dr.creditedCashback'), v: fmt(stats.credited_cashback) }
              ].map(x => (
                <div key={x.l} className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[14px] font-extrabold text-slate-800">{x.v}</p>
                  <p className="text-[9.5px] font-semibold leading-tight text-slate-400">{x.l}</p>
                </div>
              ))}
            </div>
          )}
          <Link to="/dashboard/daraz-orders" className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-accent-500 py-2.5 text-[12.5px] font-bold text-white hover:bg-accent-600">
            <ExternalLink size={13} /> {t('dr.submit')}
          </Link>
        </section>
      </div>
    </div>
  );
}
