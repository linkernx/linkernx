import React, { useEffect, useState } from 'react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Spinner, StatusChip } from '../../components/ui';
import { AdminHead, LoadError, Money } from './ui';
import { useFetch } from '../../lib/useFetch';

export default function Withdrawals() {
  const { t, lang } = useLang();
  const { push } = useToast();
  const { data: listData, error: listError, loading: listLoading, reload: reloadList } = useFetch<any[]>('/api/admin/withdrawals');
  const list = listData;

  const load = () => reloadList();

  const act = async (id: number, action: string) => {
    const note = action === 'reject' ? prompt(lang === 'bn' ? 'বাতিলের কারণ (ঐচ্ছিক):' : 'Rejection reason (optional):') || undefined : undefined;
    try {
      await api.post(`/api/admin/withdrawals/${id}/action`, { action, note });
      push(t('c.saved')); load();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };

  return (
    <div>
      <AdminHead title={t('a.withdrawals')} sub={lang === 'bn' ? 'অনুমোদন → পেমেন্ট → সম্পন্ন। ডুপ্লিকেট উইথড্র সার্ভার ব্লক করে।' : 'Approve → pay → done. Duplicate withdrawals are blocked server-side.'} />
      {listLoading && !list ? <Spinner /> : listError && !list ? <LoadError error={listError} onRetry={reloadList} /> : (
        <div className="table-wrap">
          <table className="table min-w-[780px]">
            <thead><tr><th>#</th><th>{t('a.customers2')}</th><th>{t('c.amount')}</th><th>{t('w.method')}</th><th>{t('c.date')}</th><th>{t('c.status')}</th><th>{t('c.actions')}</th></tr></thead>
            <tbody>
              {list.map(w => (
                <tr key={w.id}>
                  <td className="text-[11px] text-slate-400">{w.id}</td>
                  <td>
                    <p className="text-[12px] text-slate-700">{w.full_name}</p>
                    <p className="text-[10px] text-slate-400">{w.email}</p>
                  </td>
                  <td><Money n={w.amount} /></td>
                  <td className="text-[11.5px] capitalize">{w.method} · <span className="font-mono">{w.pay_number}</span></td>
                  <td className="whitespace-nowrap text-[11px] text-slate-400">{fmtDate(w.created_at, lang)}</td>
                  <td><StatusChip status={w.status} /></td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {w.status === 'pending' && <button onClick={() => act(w.id, 'approve')} className="rounded-lg bg-sky-100 px-2 py-1 text-[10px] font-bold text-sky-800 hover:bg-sky-200">{t('a.approve')}</button>}
                      {['pending', 'approved'].includes(w.status) && <button onClick={() => act(w.id, 'pay')} className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700">{lang === 'bn' ? 'পরিশোধ' : 'Mark paid'}</button>}
                      {w.status !== 'paid' && <button onClick={() => act(w.id, 'reject')} className="rounded-lg bg-red-50 px-2 py-1 text-[10px] font-bold text-red-600 hover:bg-red-100">{t('a.reject')}</button>}
                    </div>
                    {w.admin_note && <p className="mt-1 text-[10px] text-slate-400">{w.admin_note}</p>}
                  </td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-[12px] text-slate-400">{t('w.noWithdrawals')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
