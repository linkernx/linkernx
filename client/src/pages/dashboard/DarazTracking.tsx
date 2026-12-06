import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, MousePointerClick, Radar } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { Spinner, StatusChip } from '../../components/ui';

export default function DarazTracking() {
  const { t, lang, fmt } = useLang();
  const [stats, setStats] = useState<any | null>(null);
  const [clicks, setClicks] = useState<any[] | null>(null);
  const [orders, setOrders] = useState<any[] | null>(null);

  useEffect(() => {
    api.get('/api/daraz-stats').then(setStats).catch(() => {});
    api.get('/api/daraz-clicks').then(setClicks).catch(() => setClicks([]));
    api.get('/api/daraz-orders').then(setOrders).catch(() => setOrders([]));
  }, []);

  const cards = stats ? [
    { l: t('dr.totalClicks'), v: stats.total_clicks, cls: 'bg-violet-50 text-violet-700' },
    { l: t('dr.submittedOrders'), v: stats.submitted_orders, cls: 'bg-sky-50 text-sky-700' },
    { l: t('dr.pendingVerification'), v: stats.pending_verification, cls: 'bg-amber-50 text-amber-700' },
    { l: t('dr.underReview'), v: stats.under_review, cls: 'bg-indigo-50 text-indigo-700' },
    { l: t('dr.confirmedOrders'), v: stats.confirmed_orders, cls: 'bg-teal-50 text-teal-700' },
    { l: t('dr.approvedCashback'), v: fmt(stats.approved_cashback), cls: 'bg-emerald-50 text-emerald-700' },
    { l: t('dr.creditedCashback'), v: fmt(stats.credited_cashback), cls: 'bg-forest-50 text-forest-900' }
  ] : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold text-forest-900"><Radar size={20} className="text-accent-500" /> {t('dash.darazTracking')}</h1>
          <p className="text-[12px] text-slate-500">{t('dr.howTrack')}</p>
        </div>
        <Link to="/dashboard/daraz-orders" className="rounded-xl bg-accent-500 px-4 py-2.5 text-[12.5px] font-bold text-white hover:bg-accent-600">
          + {t('dr.submit')}
        </Link>
      </div>

      {!stats ? <Spinner /> : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {cards.map(c => (
            <div key={c.l} className={`rounded-2xl p-3.5 ${c.cls}`}>
              <p className="text-lg font-extrabold">{c.v}</p>
              <p className="text-[10px] font-bold leading-tight opacity-80">{c.l}</p>
            </div>
          ))}
        </div>
      )}

      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
        <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-extrabold text-slate-900"><ExternalLink size={15} className="text-accent-500" /> {t('dash.darazOrders')}</h2>
        {orders === null ? <Spinner /> : orders.length === 0 ? (
          <p className="py-6 text-center text-[12.5px] text-slate-400">{t('dr.noSubmissions')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('dr.darazOrder')}</th><th>{t('c.status')}</th><th>{t('dr.confirmedCommission')}</th>
                  <th>{t('dr.cashbackAmount')}</th><th>{t('dr.clickIdCol')}</th><th>{t('dr.submittedAt')}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id}>
                    <td>
                      <p className="font-mono text-[12px] font-bold text-slate-800">{o.daraz_order_id}</p>
                      {o.product_name && <p className="text-[10.5px] text-slate-400">{o.product_name}</p>}
                    </td>
                    <td>
                      <StatusChip status={o.status} />
                      <p className="mt-1 max-w-[210px] text-[10px] leading-snug text-slate-400">{t(`dr.status.${o.status}`)}</p>
                      {o.status === 'rejected' && o.admin_note && <p className="mt-1 max-w-[210px] text-[10px] font-semibold text-red-500">{o.admin_note}</p>}
                    </td>
                    <td className="text-[12px] font-semibold text-slate-600">{o.verified_commission > 0 ? fmt(o.verified_commission) : <span className="text-slate-300">—</span>}</td>
                    <td className="text-[12px] font-semibold text-emerald-700">{o.cashback_amount > 0 ? fmt(o.cashback_amount) : <span className="text-slate-300">—</span>}</td>
                    <td className="font-mono text-[10.5px] text-slate-400">{o.click_code || '—'}</td>
                    <td className="text-[11px] text-slate-400">{fmtDate(o.submitted_at, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-[10.5px] leading-relaxed text-slate-400">{t('dr.disclaimer')}</p>
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
        <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-extrabold text-slate-900"><MousePointerClick size={15} className="text-violet-500" /> {t('dr.clickHistory')}</h2>
        {clicks === null ? <Spinner /> : clicks.length === 0 ? (
          <p className="py-6 text-center text-[12.5px] text-slate-400">{t('dr.noClicks')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{t('dr.clickIdCol')}</th><th>{t('c.name')}</th><th>{t('c.price')}</th><th>{t('c.date')}</th><th>{t('c.status')}</th></tr></thead>
              <tbody>
                {clicks.map(c => (
                  <tr key={c.id}>
                    <td className="font-mono text-[11px] font-bold text-violet-700">{c.click_code}</td>
                    <td className="text-[12px] text-slate-600">{c.product_name}</td>
                    <td className="text-[12px] text-slate-600">{c.product_price != null ? fmt(c.product_price) : '—'}</td>
                    <td className="text-[11px] text-slate-400">{fmtDate(c.clicked_at, lang)}</td>
                    <td><StatusChip status={c.status === 'converted' ? 'commission_confirmed' : 'submitted'} label={c.status === 'converted' ? (lang === 'bn' ? 'রূপান্তরিত' : 'Converted') : (lang === 'bn' ? 'রেকর্ডেড' : 'Recorded')} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
