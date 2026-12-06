import React from 'react';
import { Link } from 'react-router-dom';
import { fmtDate } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { useLang } from '../../i18n';
import { AdminHead, KPI, LoadError, Money } from './ui';
import { Spinner, StatusChip } from '../../components/ui';

export default function Overview() {
  const { t, lang } = useLang();
  const { data: d, error, loading, reload } = useFetch<any>('/api/admin/overview');

  return (
    <div>
      <AdminHead
        title={t('a.dashboard')}
        sub={lang === 'bn' ? 'যাচাইকৃত ডেটাবেস রেকর্ড থেকে রিয়েল-টাইম ব্যবসায়িক ওভারভিউ।' : 'Live business overview computed from verified database records.'}
      />
      {loading && !d ? <Spinner /> : error && !d ? (
        <LoadError error={error} onRetry={reload} />
      ) : !d ? (
        <LoadError error={new Error('No data returned')} onRetry={reload} />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-4">
            <KPI label={t('a.revenue')} value={<Money n={d.revenue.direct_delivered_revenue} /> as any} sub={`${d.revenue.direct_orders_delivered} ${t('c.delivered').toLowerCase()}`} tone="green" />
            <KPI label={t('a.supplierCost')} value={<Money n={d.revenue.supplier_cost_delivered} /> as any} tone="amber" />
            <KPI label={t('a.profit')} value={<Money n={d.revenue.direct_gross_profit} /> as any} tone="green" />
            <KPI label={t('a.affCommission')} value={<Money n={d.revenue.affiliate_confirmed_commission} /> as any} tone="blue" />
            <KPI label={t('a.affCashback')} value={<Money n={d.revenue.affiliate_customer_cashback} /> as any} />
            <KPI label={t('a.cashbackLiability')} value={<Money n={d.revenue.cashback_pending_liability + d.revenue.cashback_confirmed_liability} /> as any} sub={`${lang === 'bn' ? 'পেন্ডিং' : 'pending'} ${Math.round(d.revenue.cashback_pending_liability)}`} tone="amber" />
            <KPI label={t('a.referralLiability')} value={<Money n={d.revenue.referral_pending} /> as any} tone="amber" />
            <KPI label={t('a.withdrawalsPaid')} value={<Money n={d.revenue.withdrawals_paid} /> as any} />
          </div>
          <div className="mb-4 grid grid-cols-3 gap-2.5 md:grid-cols-6">
            <KPI label={t('a.totalOrders')} value={d.revenue.total_orders} />
            <KPI label={t('a.customers2')} value={d.counts.customers} />
            <KPI label={t('a.activeProducts')} value={d.counts.products} />
            <KPI label={t('a.clicksToday')} value={d.counts.affiliate_clicks_today} tone="blue" />
            <KPI label={t('a.pendingSubs')} value={d.counts.pending_submissions} tone="amber" />
            <KPI label={t('a.pendingWithdrawals')} value={d.counts.pending_withdrawals} tone="amber" />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="rounded-2xl border border-slate-100 bg-white shadow-card">
              <h2 className="border-b border-slate-50 px-4 py-3 text-[13px] font-extrabold text-slate-900">{t('a.recentOrders')}</h2>
              <div className="table-wrap border-0 shadow-none">
                <table className="table">
                  <thead><tr><th>{t('c.name')}</th><th>{t('c.total')}</th><th>{t('c.status')}</th></tr></thead>
                  <tbody>
                    {(d.recent_orders || []).map((o: any) => (
                      <tr key={o.id}>
                        <td>
                          <Link to={`/admin/orders?q=${o.code}`} className="text-[12px] font-bold text-brand-700 hover:underline">{o.code}</Link>
                          <p className="text-[10.5px] text-slate-400">{o.full_name} · {fmtDate(o.created_at, lang)}</p>
                        </td>
                        <td><Money n={o.total} /></td>
                        <td><StatusChip status={o.status} /></td>
                      </tr>
                    ))}
                    {(d.recent_orders || []).length === 0 && (
                      <tr><td colSpan={3} className="py-8 text-center text-[12px] text-slate-400">—</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="rounded-2xl border border-slate-100 bg-white shadow-card">
              <h2 className="border-b border-slate-50 px-4 py-3 text-[13px] font-extrabold text-slate-900">{t('a.recentSubs')}</h2>
              <div className="table-wrap border-0 shadow-none">
                <table className="table">
                  <thead><tr><th>{t('dr.darazOrder')}</th><th>{t('c.name')}</th><th>{t('c.status')}</th></tr></thead>
                  <tbody>
                    {(d.recent_submissions || []).map((s: any) => (
                      <tr key={s.id}>
                        <td><Link to={`/admin/daraz-orders?q=${s.daraz_order_id}`} className="font-mono text-[11.5px] font-bold text-accent-600 hover:underline">{s.daraz_order_id}</Link></td>
                        <td className="text-[12px] text-slate-600">{s.full_name}</td>
                        <td><StatusChip status={s.status} /></td>
                      </tr>
                    ))}
                    {(d.recent_submissions || []).length === 0 && (
                      <tr><td colSpan={3} className="py-8 text-center text-[12px] text-slate-400">—</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
