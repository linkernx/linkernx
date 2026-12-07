import React, { useEffect, useState } from 'react';
import { Copy, Gift, Share2 } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast, useAuth } from '../../lib/store';
import { Spinner, StatusChip } from '../../components/ui';

export default function Referral() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState<any | null>(null);

  useEffect(() => { api.get('/api/referral').then(setData).catch(() => {}); }, []);
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
    push(lang === 'bn' ? 'কপি হয়েছে' : 'Copied');
  };
  const link = user ? `${window.location.origin}/register?ref=${user.referral_code}` : '';

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-xl font-extrabold text-forest-900"><Gift size={20} className="text-brand-600" /> {t('dash.referral')}</h1>

      <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 text-forest-900">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('r.yourCode')}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p className="font-mono text-2xl font-extrabold tracking-[.25em]">{user?.referral_code}</p>
          <button onClick={() => copy(user?.referral_code || '')} className="rounded-lg bg-forest-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-forest-800"><Copy size={12} className="mr-1 inline" />{t('c.copy')}</button>
        </div>
        <p className="mt-2 text-[12px] text-slate-600">{data ? t('r.bonus', { n: data.bonus }) : ''}</p>
        <button onClick={() => copy(link)} className="mt-3 flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white">
          <Share2 size={13} /> {lang === 'bn' ? 'রেফারেল লিংক কপি করুন' : 'Copy referral link'}
        </button>
      </div>

      {data && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{lang === 'bn' ? 'ভিজিটর' : 'Visitors'}</p>
            <p className="mt-1 text-2xl font-extrabold text-forest-900">{data.visitors ?? data.clicks ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{lang === 'bn' ? 'সাইন-আপ' : 'Sign-ups'}</p>
            <p className="mt-1 text-2xl font-extrabold text-forest-900">{data.referred_signups?.length ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{lang === 'bn' ? 'রেফারেল আয় (৳৩০/প্রতি)' : 'Referral Earnings (৳30/ref)'}</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">{fmt((data.referral_bonuses || []).reduce((sum: number, b: any) => sum + Number(b.amount || 0), 0))}</p>
          </div>
        </div>
      )}

      {data && (
        <div className={`rounded-2xl p-3.5 text-[12px] font-semibold ${data.eligible_referrer ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
          {data.eligible_referrer ? '✓ ' + t('r.eligible') : '⚠ ' + t('r.notEligible')}
          <p className="mt-1 text-[11px] font-normal opacity-80">{t('r.eligibility')}</p>
        </div>
      )}

      {!data ? <Spinner /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <h2 className="mb-3 text-[14px] font-extrabold text-slate-900">{t('r.signups')} ({data.referred_signups.length})</h2>
            {data.referred_signups.length === 0 ? <p className="py-4 text-center text-[12px] text-slate-400">—</p> : (
              <ul className="divide-y divide-slate-50">
                {data.referred_signups.map((s: any, i: number) => (
                  <li key={i} className="flex items-center justify-between py-2 text-[12.5px]">
                    <span className="font-semibold text-slate-700">{s.full_name}</span>
                    <span className="text-[11px] text-slate-400">{fmtDate(s.created_at, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <h2 className="mb-3 text-[14px] font-extrabold text-slate-900">{t('r.rewards')}</h2>
            {data.rewards.length === 0 ? <p className="py-4 text-center text-[12px] text-slate-400">{t('r.noRewards')}</p> : (
              <ul className="divide-y divide-slate-50">
                {data.rewards.map((r: any) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="text-[12.5px] font-semibold text-slate-700">{r.referee_name}</p>
                      <p className="text-[10.5px] text-slate-400">{fmtDate(r.created_at, lang)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-extrabold text-emerald-700">+{fmt(r.amount)}</span>
                      <StatusChip status={r.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
