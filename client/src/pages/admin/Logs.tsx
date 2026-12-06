import React, { useEffect, useState } from 'react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { Spinner } from '../../components/ui';
import { AdminHead, KPI, LoadError, Money } from './ui';
import { useFetch } from '../../lib/useFetch';

export default function Logs({ reports }: { reports?: boolean }) {
  const { t, lang } = useLang();
  const { data: logs, error: lErr, loading: lLoad, reload: lReload } = useFetch<any[]>(reports ? null : '/api/admin/audit-logs');
  const { data: rep, error: rErr, loading: rLoad, reload: rReload } = useFetch<any>(reports ? '/api/admin/reports/financial' : null);



  if (reports) {
    return (
      <div>
        <AdminHead title={t('a.reports')} sub={lang === 'bn' ? 'সব সংখ্যা যাচাইকৃত ডেটাবেস রেকর্ড থেকে।' : 'All figures computed from verified database records.'} />
        {rLoad && !rep ? <Spinner /> : rErr && !rep ? <LoadError error={rErr} onRetry={rReload} /> : !rep ? null : (
          <>
            <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
              <KPI label={t('a.revenue')} value={<Money n={rep.direct.revenue_delivered} /> as any} tone="green" />
              <KPI label={t('a.supplierCost')} value={<Money n={rep.direct.supplier_cost} /> as any} tone="amber" />
              <KPI label={t('a.profit')} value={<Money n={rep.direct.revenue_delivered - rep.direct.supplier_cost} /> as any} tone="green" />
              <KPI label={t('a.affCommission')} value={<Money n={rep.affiliate.confirmed_commission} /> as any} tone="blue" />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-100 bg-white shadow-card">
                <h2 className="border-b border-slate-50 px-4 py-3 text-[13px] font-extrabold">{lang === 'bn' ? 'অর্ডার স্ট্যাটাস অনুযায়ী' : 'Orders by status'}</h2>
                <div className="table-wrap rounded-none border-0 shadow-none">
                <table className="table min-w-[420px]">
                  <thead><tr><th>{t('c.status')}</th><th>Count</th><th>{t('c.total')}</th></tr></thead>
                  <tbody>
                    {rep.direct.orders_by_status.map((r: any) => (
                      <tr key={r.status}><td className="text-[12px]">{r.status.replaceAll('_', ' ')}</td><td className="text-[12px]">{r.c}</td><td><Money n={r.value} /></td></tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </section>
              <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
                <h2 className="mb-2 text-[13px] font-extrabold">{lang === 'bn' ? 'দায় ও পেমেন্ট' : 'Liabilities & payments'}</h2>
                <div className="space-y-1.5 text-[12px]">
                  {[
                    [t('a.cashbackLiability') + ' (pending)', rep.liabilities.cashback_pending],
                    ['Confirmed cashback', rep.liabilities.cashback_confirmed],
                    [t('a.referralLiability'), rep.liabilities.referral_pending],
                    [t('a.withdrawalsPaid'), rep.liabilities.withdrawals_paid],
                    ['Affiliate customer cashback', rep.affiliate.customer_cashback],
                    ['Affiliate clicks', rep.affiliate.clicks_total]
                  ].map(([l, v]: any) => (
                    <div key={l} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                      <span className="text-slate-500">{l}</span>
                      <span className="font-bold">{typeof v === 'number' && v > 1000 ? <Money n={v} /> : v}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
            {/* Only render when there is data — an empty card reads as "broken" */}
            {rep.affiliate.submissions_by_status.length > 0 && (
              <section className="mt-4 rounded-2xl border border-slate-100 bg-white shadow-card">
                <h2 className="border-b border-slate-50 px-4 py-3 text-[13px] font-extrabold">{lang === 'bn' ? 'ডারাজ সাবমিশন স্ট্যাটাস' : 'Daraz submissions by status'}</h2>
                <table className="table">
                  <thead><tr><th>{t('c.status')}</th><th>Count</th></tr></thead>
                  <tbody>
                    {rep.affiliate.submissions_by_status.map((r: any) => (
                      <tr key={r.status}><td className="text-[12px]">{r.status.replaceAll('_', ' ')}</td><td className="text-[12px] font-bold">{r.c}</td></tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      <AdminHead title={t('a.audit')} sub={lang === 'bn' ? 'সব সংবেদনশীল অ্যাডমিন অ্যাকশন রেকর্ড করা হয়।' : 'Every sensitive admin action is recorded here.'} />
      {lLoad && !logs ? <Spinner /> : lErr && !logs ? <LoadError error={lErr} onRetry={lReload} /> : (
        <div className="table-wrap">
          <table className="table min-w-[720px]">
            <thead><tr><th>{t('c.date')}</th><th>Admin</th><th>Action</th><th>Entity</th><th>Detail</th></tr></thead>
            <tbody>
              {logs.map(l => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap text-[11px] text-slate-400">{fmtDate(l.created_at, lang)}</td>
                  <td className="text-[11.5px] text-slate-600">{l.admin_name}</td>
                  <td><span className="chip bg-slate-100 font-mono text-[10px] text-slate-600">{l.action}</span></td>
                  <td className="font-mono text-[10.5px] text-slate-400">{l.entity} {l.entity_id ? '#' + l.entity_id : ''}</td>
                  <td className="max-w-[340px]">
                    <span className="block text-[11px] text-slate-600" title={String(l.detail || '')}>
                      {(() => {
                        if (!l.detail) return <span className="text-slate-300">—</span>;
                        let v: any = l.detail;
                        try { v = typeof v === 'string' ? JSON.parse(v) : v; } catch { return String(l.detail).slice(0, 90); }
                        if (v === null || typeof v !== 'object') return String(v);
                        const parts = Object.entries(v)
                          .filter(([, x]) => x !== null && x !== '' && typeof x !== 'object')
                          .slice(0, 3)
                          .map(([k, x]) => `${k.replaceAll('_', ' ')}: ${String(x).slice(0, 28)}`);
                        return parts.length ? parts.join(' · ') : '—';
                      })()}
                    </span>
                  </td>
                </tr>
              ))}
              {logs.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-[12px] text-slate-400">—</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
