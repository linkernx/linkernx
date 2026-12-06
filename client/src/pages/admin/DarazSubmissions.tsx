import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ExternalLink, FileImage } from 'lucide-react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Modal, Spinner, StatusChip } from '../../components/ui';
import { AdminHead, LoadError, Money, PrivateField } from './ui';
import { useFetch } from '../../lib/useFetch';

const STATUSES = ['submitted', 'pending_verification', 'under_review', 'commission_confirmed', 'cashback_approved', 'cashback_credited', 'rejected', 'cancelled', 'commission_reversed', 'unable_to_verify'];

export default function DarazSubmissions() {
  const { t, lang, fmt } = useLang();
  const { push } = useToast();
  const [sp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const [status, setStatus] = useState('');
  const { data: listData, error: listError, loading: listLoading, reload: reloadList } = useFetch<any[]>(`/api/admin/daraz-orders?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}) })}`, [q, status]);
  const list = listData;
  const [detail, setDetail] = useState<any | null>(null);
  const [commission, setCommission] = useState('');
  const [note, setNote] = useState('');
  const [pct, setPct] = useState(40);

  const load = () => reloadList();
  useEffect(() => { api.get('/api/admin/cashback/config').then(c => setPct(c.affiliate_cashback_pct)).catch(() => {}); }, []);

  const open = async (s: any) => {
    const d = await api.get(`/api/admin/daraz-orders/${s.id}`);
    setDetail(d); setCommission(d.verified_commission != null ? String(d.verified_commission) : ''); setNote('');
  };
  const refresh = async () => { await load(); if (detail) { const d = await api.get(`/api/admin/daraz-orders/${detail.id}`); setDetail(d); } };

  const act = async (action: string) => {
    try {
      const r = await api.post(`/api/admin/daraz-orders/${detail.id}/action`, { action, commission: commission !== '' ? Number(commission) : undefined, note: note || undefined });
      push(`✓ ${action.replaceAll('_', ' ')}${r.cashback_amount ? ` · cashback ${fmt(r.cashback_amount)}` : ''}`);
      setNote(''); refresh();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };

  return (
    <div>
      <AdminHead title={t('a.darazOrders')} sub={lang === 'bn' ? 'কমিশন যাচাইয়ের পরে ক্যাশব্যাক = যোগ্য কমিশন × ' + pct + '% — কেবল সার্ভারে গণনা হয়।' : `Cashback = eligible commission × ${pct}% — calculated securely server-side, only after verification.`} />
      <div className="mb-3 flex flex-wrap gap-2">
        <input className="input max-w-xs py-2 text-[12px]" placeholder={lang === 'bn' ? 'ডারাজ অর্ডার আইডি, নাম, ইমেইল…' : 'Daraz Order ID, name, email…'} value={q} onChange={e => setQ(e.target.value)} />
        <select className="input max-w-[220px] py-2 text-[12px]" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">{t('c.allStatus')}</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
        </select>
      </div>

      {listLoading && !list ? <Spinner /> : listError && !list ? <LoadError error={listError} onRetry={reloadList} /> : (
        <div className="table-wrap">
          <table className="table min-w-[820px]">
            <thead><tr><th>{t('dr.darazOrder')}</th><th>{t('a.customers2')}</th><th>{t('dr.clickIdCol')}</th><th>{t('dr.submittedAt')}</th><th>{t('c.status')}</th><th>🔒 Commission</th><th /></tr></thead>
            <tbody>
              {list.map(s => (
                <tr key={s.id}>
                  <td>
                    <p className="font-mono text-[11.5px] font-bold text-slate-800">{s.daraz_order_id}</p>
                    {s.product_name && <p className="max-w-[160px] truncate text-[10px] text-slate-400">{s.product_name}</p>}
                  </td>
                  <td>
                    <p className="text-[12px] text-slate-700">{s.full_name}</p>
                    <p className="text-[10px] text-slate-400">{s.email}</p>
                  </td>
                  <td className="font-mono text-[10px] text-violet-600">{s.click_code || '—'}</td>
                  <td className="whitespace-nowrap text-[11px] text-slate-400">{fmtDate(s.submitted_at, lang)}</td>
                  <td><StatusChip status={s.status} /></td>
                  <td className="text-[11.5px]">{s.verified_commission != null ? <Money n={s.verified_commission} /> : <span className="text-slate-300">—</span>}</td>
                  <td><button onClick={() => open(s)} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-200">{t('a.review')}</button></td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-[12px] text-slate-400">{t('dr.noSubmissions')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Daraz Order ${detail.daraz_order_id}` : ''} wide>
        {detail && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={detail.status} />
              <span className="text-[11.5px] text-slate-500">{detail.full_name} · {detail.email} · {detail.mobile || '—'}</span>
            </div>

            <div className="grid gap-2 text-[11.5px] text-slate-600 sm:grid-cols-2">
              <p><b>{t('dr.product')}:</b> {detail.product_name || '—'}</p>
              <p><b>{t('dr.clickIdCol')}:</b> <span className="font-mono text-violet-600">{detail.click_code || '—'}</span></p>
              <p><b>{t('dr.purchaseDate')}:</b> {detail.purchase_date || '—'}</p>
              <p><b>{t('dr.submittedAt')}:</b> {fmtDate(detail.submitted_at, lang)}</p>
              {detail.customer_note && <p className="sm:col-span-2"><b>{t('a.adminNote')}:</b> {detail.customer_note}</p>}
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
              <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-500"><FileImage size={12} /> {t('a.screenshot')}</p>
              {detail.screenshot_path ? (
                <a href={`/api/daraz-orders/${detail.id}/screenshot`} target="_blank" rel="noreferrer" className="text-[11.5px] font-semibold text-brand-700 hover:underline">↗ {lang === 'bn' ? 'স্ক্রিনশট দেখুন' : 'Open screenshot'}</a>
              ) : <p className="text-[11px] text-slate-400">{t('a.noScreenshot')}</p>}
            </div>

            {detail.report_rows?.length > 0 && (
              <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-2.5 text-[11px]">
                <p className="font-bold text-sky-800">{lang === 'bn' ? 'সংশ্লিষ্ট রিপোর্ট রেকর্ড:' : 'Related report records:'}</p>
                {detail.report_rows.map((r: any) => (
                  <p key={r.id} className="mt-0.5 text-sky-700">Order {r.daraz_order_id} · status {r.order_status || '—'} · commission {r.commission != null ? fmt(r.commission) : '—'} · {r.match_status}</p>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-3">
              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-amber-800"><AlertTriangle size={12} /> {lang === 'bn' ? 'গ্রাহকের জমা দেওয়া তথ্য নিজে কমিশন প্রমাণ করে না — মার্চেন্ট রিপোর্ট/যাচাই থেকে কমিশন নিশ্চিত করুন।' : 'Customer-submitted data alone does not prove commission — confirm from merchant reports/verification.'}</p>
              <label className="label">{t('a.eligibleCommission')}</label>
              <input className="input" type="number" value={commission} onChange={e => setCommission(e.target.value)} placeholder="e.g. 100" />
              {Number(commission) > 0 && (
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-lg bg-white p-2"><p className="text-slate-400">{t('dr.confirmedCommission')}</p><p className="font-extrabold text-teal-700">{fmt(Number(commission))}</p></div>
                  <div className="rounded-lg bg-white p-2"><p className="text-slate-400">{lang === 'bn' ? `গ্রাহক ক্যাশব্যাক (${pct}%)` : `Customer cashback (${pct}%)`}</p><p className="font-extrabold text-emerald-700">{fmt(Math.round(Number(commission) * pct) / 100)}</p></div>
                  <div className="rounded-lg bg-white p-2"><p className="text-slate-400">{lang === 'bn' ? 'লিংকারনেক্স শেয়ার' : 'Linkernx share'}</p><p className="font-extrabold text-forest-900">{fmt(Math.round(Number(commission) * (100 - pct)) / 100)}</p></div>
                </div>
              )}
            </div>

            <div>
              <label className="label">{t('a.adminNote')}</label>
              <input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder={lang === 'bn' ? 'যাচাই নোট…' : 'Verification note…'} />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => act('under_review')} className="rounded-lg bg-sky-100 px-3 py-2 text-[11px] font-bold text-sky-800 hover:bg-sky-200">{t('a.markUnderReview')}</button>
              <button onClick={() => act('commission_confirmed')} className="rounded-lg bg-teal-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-teal-700">{t('a.confirmCommission')}</button>
              <button onClick={() => act('cashback_approved')} className="rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-emerald-700">{t('a.approveCashback')}</button>
              <button onClick={() => act('cashback_credited')} className="rounded-lg bg-forest-900 px-3 py-2 text-[11px] font-bold text-white hover:bg-forest-800">{t('a.markCredited')}</button>
              <button onClick={() => act('unable_to_verify')} className="rounded-lg bg-orange-100 px-3 py-2 text-[11px] font-bold text-orange-800 hover:bg-orange-200">{t('a.unableVerify')}</button>
              <button onClick={() => act('commission_reversed')} className="rounded-lg bg-red-100 px-3 py-2 text-[11px] font-bold text-red-700 hover:bg-red-200">{t('a.reverseCommission')}</button>
              <button onClick={() => act('rejected')} className="rounded-lg bg-red-500 px-3 py-2 text-[11px] font-bold text-white hover:bg-red-600">{t('a.reject')}</button>
              <button onClick={() => act('cancelled')} className="rounded-lg bg-slate-200 px-3 py-2 text-[11px] font-bold text-slate-600 hover:bg-slate-300">{t('c.cancelled')}</button>
            </div>

            {detail.logs?.length > 0 && (
              <div>
                <p className="mb-1 text-[11px] font-bold text-slate-500">{t('a.verificationHistory')}</p>
                <ul className="space-y-1">
                  {detail.logs.map((l: any) => (
                    <li key={l.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10.5px] text-slate-500">
                      <b>{l.admin_name}</b> · {l.previous_status} → <b>{l.new_status}</b> · {fmtDate(l.created_at, lang)} {l.verification_note && <>· {l.verification_note}</>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detail.cashback_amount > 0 && (
              <PrivateField label="Cashback breakdown">
                <p className="text-[11.5px] text-amber-800">{t('dr.confirmedCommission')}: {fmt(detail.verified_commission)} · {lang === 'bn' ? 'গ্রাহক ক্যাশব্যাক' : 'Customer'}: {fmt(detail.cashback_amount)}</p>
              </PrivateField>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
