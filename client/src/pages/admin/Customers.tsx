import React, { useEffect, useState } from 'react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { Spinner, StatusChip } from '../../components/ui';
import { AdminHead, LoadError, Money } from './ui';
import { useFetch } from '../../lib/useFetch';

export default function Customers() {
  const { t, lang, fmt } = useLang();
  const [tab, setTab] = useState<'customers' | 'referrals'>('customers');
  const { data: customers, error: cErr, loading: cLoad, reload: cReload } = useFetch<any[]>('/api/admin/customers');
  const { data: refs, error: rErr, loading: rLoad, reload: rReload } = useFetch<any>('/api/admin/referrals');
  const [q, setQ] = useState('');



  const filtered = (customers || []).filter(c => !q || `${c.full_name} ${c.email} ${c.mobile} ${c.referral_code}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <AdminHead title={t('a.customers') + ' · ' + t('a.referrals')} sub={lang === 'bn' ? 'গ্রাহক ওয়ালেট সামারি এবং রেফারেল কার্যক্রম — শুধু নিজের রেকর্ডের বাইরে অ্যাডমিন দেখে।' : 'Customer wallet summaries and referral activity — admin view only.'} />
      <div className="mb-3 flex gap-1.5">
        {[['customers', t('a.customers')], ['referrals', t('a.referrals')]].map(([v, l]) => (
          <button key={v} onClick={() => setTab(v as any)} className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${tab === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{l}</button>
        ))}
      </div>

      {tab === 'customers' ? (
        cLoad && !customers ? <Spinner /> : cErr && !customers ? <LoadError error={cErr} onRetry={cReload} /> : (
          <>
            <input className="input mb-3 max-w-xs py-2 text-[12px]" placeholder={lang === 'bn' ? 'নাম, ইমেইল, ফোন…' : 'Name, email, phone…'} value={q} onChange={e => setQ(e.target.value)} />
            <div className="table-wrap">
              <table className="table min-w-[860px]">
                <thead><tr><th>{t('c.name')}</th><th>{t('c.mobile')}</th><th>{t('w.number')}</th><th>{t('r.yourCode')}</th><th>{t('dash.available')}</th><th>{t('c.pending')}</th><th>{t('c.date')}</th></tr></thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id}>
                      <td>
                        <p className="text-[12px] font-bold text-slate-800">{c.full_name} {c.email_verified ? <span className="text-emerald-500" title="verified">✓</span> : <span className="text-amber-400" title="unverified">●</span>}</p>
                        <p className="text-[10px] text-slate-400">{c.email}</p>
                      </td>
                      <td className="text-[11.5px]">{c.mobile || '—'}</td>
                      <td className="text-[11.5px] capitalize">{c.pay_type} {c.pay_number}</td>
                      <td className="font-mono text-[11px] text-brand-700">{c.referral_code}</td>
                      <td className="text-[12px] font-bold text-emerald-700"><Money n={c.wallet.available} /></td>
                      <td className="text-[12px] text-amber-700"><Money n={c.wallet.pending} /></td>
                      <td className="whitespace-nowrap text-[11px] text-slate-400">{fmtDate(c.created_at, lang)}</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-[12px] text-slate-400">{t('admin.noCustomersMatch')}</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )
      ) : rLoad && !refs ? <Spinner /> : rErr && !refs ? <LoadError error={rErr} onRetry={rReload} /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <h2 className="mb-2 text-[13px] font-extrabold text-slate-900">{lang === 'bn' ? 'শীর্ষ রেফারার' : 'Top referrers'}</h2>
            <ul className="space-y-1.5">
              {refs.pairs.map((p: any) => (
                <li key={p.referrer_id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11.5px]">
                  <span className="font-semibold text-slate-700">{p.referrer}</span>
                  <span className="text-slate-500">{p.signups} {lang === 'bn' ? 'সাইনআপ' : 'signups'}</span>
                </li>
              ))}
              {refs.pairs.length === 0 && <li className="py-4 text-center text-[11.5px] text-slate-400">—</li>}
            </ul>
          </section>
          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <h2 className="mb-2 flex justify-between text-[13px] font-extrabold text-slate-900">
              {lang === 'bn' ? 'রিওয়ার্ড' : 'Rewards'}
              <span className="text-amber-600">{lang === 'bn' ? 'পেন্ডিং' : 'Pending'} {fmt(refs.total_pending)}</span>
            </h2>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {refs.rewards.map((r: any) => (
                <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-[11px]">
                  <div>
                    <p className="font-bold text-slate-700">{r.referrer_name} ← {r.referee_name}</p>
                    <p className="text-slate-400">{r.order_code || '—'} · {fmtDate(r.created_at, lang)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-emerald-700">{r.amount}</span>
                    <StatusChip status={r.status} />
                  </div>
                </div>
              ))}
              {refs.rewards.length === 0 && <p className="py-4 text-center text-[11.5px] text-slate-400">{t('r.noRewards')}</p>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
