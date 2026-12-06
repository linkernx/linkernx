import React, { useEffect, useState } from 'react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { Spinner, StatusChip } from '../../components/ui';
import { AdminHead, LoadError } from './ui';
import { useFetch } from '../../lib/useFetch';

export default function Clicks() {
  const { t, lang } = useLang();
  const [q, setQ] = useState('');
  const { data: list, error, loading, reload } = useFetch<any[]>(`/api/admin/clicks${q ? '?q=' + encodeURIComponent(q) : ''}`, [q]);



  return (
    <div>
      <AdminHead title={t('a.clicks')} sub={lang === 'bn' ? 'প্রতিটি পার্টনার ডিল ক্লিক আলাদা অভ্যন্তরীণ ক্লিক আইডি দিয়ে ট্র্যাক হয়। এই আইডি মার্চেন্টে পাঠানো হয় না।' : 'Every Partner Deal click creates a separate internal Click ID. It is not sent to the merchant.'} />
      <input className="input mb-3 max-w-sm py-2 text-[12px]" placeholder={lang === 'bn' ? 'ক্লিক আইডি, পণ্য, গ্রাহক…' : 'Click ID, product, customer…'} value={q} onChange={e => setQ(e.target.value)} />
      {loading && !list ? <Spinner /> : error && !list ? <LoadError error={error} onRetry={reload} /> : (
        <div className="table-wrap">
          <table className="table min-w-[780px]">
            <thead><tr><th>Click ID</th><th>{t('a.customers2')}</th><th>{t('c.name')}</th><th>{t('c.price')}</th><th>{t('c.date')}</th><th>{t('c.status')}</th></tr></thead>
            <tbody>
              {list.map(c => (
                <tr key={c.id}>
                  <td className="font-mono text-[11px] font-bold text-violet-700">{c.click_code}</td>
                  <td>
                    <p className="text-[12px] text-slate-700">{c.full_name}</p>
                    <p className="text-[10px] text-slate-400">{c.email}</p>
                  </td>
                  <td className="max-w-[200px] text-[11.5px] text-slate-600">{c.product_name}</td>
                  <td className="text-[12px] text-slate-600">{c.product_price != null ? `৳${c.product_price}` : '—'}</td>
                  <td className="whitespace-nowrap text-[11px] text-slate-400">{fmtDate(c.clicked_at, lang)}</td>
                  <td><StatusChip status={c.status === 'converted' ? 'commission_confirmed' : 'submitted'} label={c.status} /></td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-[12px] text-slate-400">{t('dr.noClicks')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
