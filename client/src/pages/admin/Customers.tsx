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
  const [resetInfo, setResetInfo] = useState<{ name: string; email: string; temp: string } | null>(null);
  const [resetting, setResetting] = useState<number | null>(null);
  const [resetErr, setResetErr] = useState('');
  const [creditFor, setCreditFor] = useState<any | null>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditReason, setCreditReason] = useState('Cashback');
  const [crediting, setCrediting] = useState(false);
  const [creditMsg, setCreditMsg] = useState('');
  const [creditErr, setCreditErr] = useState('');

  async function addWalletCredit() {
    if (!creditFor) return;
    const amount = Number(creditAmount);
    if (!Number.isFinite(amount) || amount <= 0) { setCreditErr(lang === 'bn' ? 'সঠিক টাকার পরিমাণ দিন' : 'Enter a valid amount'); return; }
    if (!creditReason.trim()) { setCreditErr(lang === 'bn' ? 'কারণ লিখুন' : 'Write a reason'); return; }
    if (!window.confirm(lang === 'bn' ? `${creditFor.full_name}-এর ওয়ালেটে ৳${amount} যোগ করবেন?` : `Add ৳${amount} to ${creditFor.full_name}'s wallet?`)) return;
    setCreditErr(''); setCreditMsg(''); setCrediting(true);
    try {
      const r = await api.post<any>(`/api/admin/customers/${creditFor.id}/wallet-credit`, { amount, reason: creditReason.trim() });
      setCreditMsg(lang === 'bn' ? `${creditFor.full_name}-এর ওয়ালেটে ৳${r.amount} যোগ হয়েছে। এখন available ৳${r.wallet.available}` : `৳${r.amount} added to ${creditFor.full_name}'s wallet. Available now ৳${r.wallet.available}`);
      setCreditFor(null); setCreditAmount(''); setCreditReason('Cashback');
      cReload();
    } catch (e: any) {
      setCreditErr(e?.message || 'Failed');
    } finally { setCrediting(false); }
  }

  async function resetPassword(c: any) {
    if (!window.confirm(lang === 'bn' ? `${c.full_name} (${c.email})-এর পাসওয়ার্ড রিসেট করবেন? পুরনো পাসওয়ার্ড আর কাজ করবে না।` : `Reset the password for ${c.full_name} (${c.email})? The old password will stop working.`)) return;
    setResetErr('');
    setResetting(c.id);
    try {
      const r = await api.post<{ ok: boolean; temp_password: string }>(`/api/admin/customers/${c.id}/reset-password`);
      setResetInfo({ name: c.full_name, email: c.email, temp: r.temp_password });
    } catch (e: any) {
      setResetErr(e?.message || 'Reset failed');
    } finally {
      setResetting(null);
    }
  }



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
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <input className="input max-w-xs py-2 text-[12px]" placeholder={lang === 'bn' ? 'নাম, ইমেইল, ফোন…' : 'Name, email, phone…'} value={q} onChange={e => setQ(e.target.value)} />
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11.5px] font-bold text-emerald-800 ring-1 ring-emerald-200">{lang === 'bn' ? `মোট কাস্টমার: ${(customers || []).length}` : `Total customers: ${(customers || []).length}`}</span>
            </div>
            {creditMsg && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800 ring-1 ring-emerald-200">{creditMsg}</p>}
            {creditErr && !creditFor && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{creditErr}</p>}
            {creditFor && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => { setCreditFor(null); setCreditErr(''); }}>
                <div className="w-full max-w-md rounded-2xl bg-white p-4 ring-1 ring-emerald-200" onClick={e => e.stopPropagation()}>
                  <p className="text-[15px] font-extrabold text-slate-900">Add money to wallet — {creditFor.full_name}</p>
                  <p className="mt-0.5 text-[12px] text-slate-400">{creditFor.email} · Available now <Money n={creditFor.wallet.available} /></p>
                  <input autoFocus className="input mt-3 w-full py-2.5 text-[13px]" type="number" min="1" inputMode="decimal" placeholder="Amount (৳)" value={creditAmount} onChange={e => setCreditAmount(e.target.value)} />
                  <div className="mt-2 flex gap-2">
                    <input className="input min-w-0 flex-1 py-2.5 text-[13px]" placeholder="Cashback" value={creditReason} onChange={e => setCreditReason(e.target.value)} />
                    <button type="button" disabled={crediting} onClick={addWalletCredit} className="rounded-xl bg-emerald-700 px-5 py-2.5 text-[13px] font-bold text-white disabled:opacity-60">{crediting ? 'Adding…' : 'Add'}</button>
                  </div>
                  <button type="button" onClick={() => { setCreditFor(null); setCreditErr(''); }} className="mt-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-bold text-slate-500 ring-1 ring-slate-200">Cancel</button>
                  {creditErr && <p className="mt-2 text-[12px] font-semibold text-red-600">{creditErr}</p>}
                </div>
              </div>
            )}
            {/* Mobile: customer cards (table is too wide for phones) */}
            <div className="space-y-2 md:hidden">
              {filtered.map(c => (
                <div key={c.id} className="rounded-xl bg-white p-3 ring-1 ring-slate-100">
                  <p className="text-[13px] font-bold text-slate-800">{c.full_name} {c.email_verified ? <span className="text-emerald-500">✓</span> : <span className="text-amber-400">●</span>}</p>
                  <p className="text-[11px] text-slate-400">{c.email}</p>
                  <p className="mt-1 text-[11.5px] text-slate-500">{c.mobile || '—'} · {fmtDate(c.created_at, lang)}</p>
                  <p className="mt-1 text-[12px]"><span className="font-bold text-emerald-700">{lang === 'bn' ? 'Available' : 'Available'} <Money n={c.wallet.available} /></span> <span className="text-amber-700">· {lang === 'bn' ? 'Pending' : 'Pending'} <Money n={c.wallet.pending} /></span></p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => { setCreditFor(c); setCreditAmount(''); setCreditReason('Cashback'); setCreditErr(''); setCreditMsg(''); }} className="rounded-lg bg-emerald-700 px-3 py-2 text-[11.5px] font-bold text-white">{lang === 'bn' ? 'ওয়ালেটে টাকা যোগ' : 'Add wallet money'}</button>
                    <button type="button" disabled={resetting === c.id} onClick={() => resetPassword(c)} className="rounded-lg bg-white px-3 py-2 text-[11.5px] font-bold text-brand-700 ring-1 ring-slate-200 disabled:opacity-60">{lang === 'bn' ? 'পাসওয়ার্ড রিসেট' : 'Reset password'}</button>
                  </div>
                </div>
              ))}
              {filtered.length === 0 && <p className="py-10 text-center text-[12px] text-slate-400">{t('admin.noCustomersMatch')}</p>}
            </div>
            {resetInfo && (
              <div className="mb-3 rounded-xl bg-emerald-50 p-3 text-[12px] leading-relaxed text-emerald-900 ring-1 ring-emerald-200">
                <p className="font-bold">{lang === 'bn' ? 'অস্থায়ী পাসওয়ার্ড তৈরি হয়েছে — একবারই দেখা যাবে' : 'Temporary password created — shown only once'}</p>
                <p className="mt-1">{resetInfo.name} ({resetInfo.email})</p>
                <p className="mt-1 flex flex-wrap items-center gap-2">
                  <code className="rounded bg-white px-2 py-1 font-mono text-[13px] font-bold text-slate-900 ring-1 ring-emerald-200">{resetInfo.temp}</code>
                  <button type="button" onClick={() => navigator.clipboard?.writeText(resetInfo.temp)} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">{lang === 'bn' ? 'কপি করুন' : 'Copy'}</button>
                </p>
                <p className="mt-1 text-[11.5px] text-emerald-700">{lang === 'bn' ? 'এটা গ্রাহককে WhatsApp-এ পাঠান — লগইন করে সে নিজে পাসওয়ার্ড বদলে নেবে।' : 'Send this to the customer on WhatsApp — they should change it after logging in.'}</p>
                <button type="button" onClick={() => setResetInfo(null)} className="mt-1 text-[11px] font-bold text-emerald-700 underline">{lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}</button>
              </div>
            )}
            {resetErr && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{resetErr}</p>}
            <div className="table-wrap hidden md:block">
              <table className="table min-w-[960px]">
                <thead><tr><th>{t('c.name')}</th><th>{t('c.mobile')}</th><th>{t('w.number')}</th><th>{t('r.yourCode')}</th><th>{t('dash.available')}</th><th>{t('c.pending')}</th><th>{t('c.date')}</th><th>{lang === 'bn' ? 'ওয়ালেট' : 'Wallet'}</th><th>{lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}</th></tr></thead>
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
                      <td><button type="button" onClick={() => { setCreditFor(c); setCreditAmount(''); setCreditReason('Cashback'); setCreditErr(''); setCreditMsg(''); }} className="whitespace-nowrap rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white">{lang === 'bn' ? 'টাকা যোগ' : 'Add money'}</button></td>
                      <td><button type="button" disabled={resetting === c.id} onClick={() => resetPassword(c)} className="whitespace-nowrap rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-brand-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60">{resetting === c.id ? (lang === 'bn' ? 'হচ্ছে…' : 'Resetting…') : (lang === 'bn' ? 'রিসেট করুন' : 'Reset')}</button></td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={9} className="py-10 text-center text-[12px] text-slate-400">{t('admin.noCustomersMatch')}</td></tr>}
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
