import React from 'react';
import { Link } from 'react-router-dom';
import { Gift, Share2, UserCheck, Wallet } from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth } from '../lib/store';
import { useSite } from '../lib/site';
import { useToast } from '../lib/store';

export default function ReferralPublic() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const site = useSite();
  const { push } = useToast();
  const bonus = site?.settings.referral_bonus ?? 30;

  const copy = async () => {
    if (!user) return;
    const url = `${window.location.origin}/register?ref=${user.referral_code}`;
    try { await navigator.clipboard.writeText(url); } catch { /* ignore */ }
    push(lang === 'bn' ? 'রেফারেল লিংক কপি হয়েছে' : 'Referral link copied');
  };

  return (
    <div className="container-app py-8">
      <div className="mx-auto max-w-3xl text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-forest-900 to-brand-600 text-white"><Gift size={26} /></span>
        <h1 className="mt-4 text-2xl font-extrabold text-forest-900 sm:text-3xl">{t('nav.referral')}</h1>
        <p className="mx-auto mt-2 max-w-lg text-[13.5px] leading-relaxed text-slate-500">{t('r.bonus', { n: bonus })}</p>
      </div>

      <div className="mx-auto mt-8 grid max-w-4xl gap-3 sm:grid-cols-3">
        {[
          { icon: Share2, t: lang === 'bn' ? '১. কোড শেয়ার করুন' : '1. Share your code', d: lang === 'bn' ? 'বন্ধুকে আপনার রেফারেল কোড বা লিংক দিন।' : 'Send your friend your referral code or link.' },
          { icon: UserCheck, t: lang === 'bn' ? '২. বন্ধু সাইন আপ করে' : '2. Friend signs up', d: lang === 'bn' ? 'সাইন আপের সময় রেফারেল কোড দিন।' : 'They enter it when creating their account.' },
          { icon: Wallet, t: lang === 'bn' ? '৩. দুজনেই জিতুন' : '3. Everyone wins', d: lang === 'bn' ? `বন্ধু তার প্রথম অর্ডারে নিজের ক্যাশব্যাক পায়; ডেলিভারি হলে আপনার ওয়ালেটে ${fmt(bonus)} বোনাস যাবে।` : `Your friend earns their own cashback on their first order; once it is delivered, ${fmt(bonus)} goes to your wallet.` }
        ].map(({ icon: Icon, t: tk, d }) => (
          <div key={tk} className="rounded-2xl border border-slate-100 bg-white p-4 text-center shadow-card">
            <span className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon size={19} /></span>
            <p className="text-[13px] font-bold text-slate-800">{tk}</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">{d}</p>
          </div>
        ))}
      </div>

      <div className="mx-auto mt-6 max-w-md rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 text-center">
        <p className="text-[11.5px] leading-relaxed text-emerald-800">
          ⚖️ {t('r.eligibility')}
        </p>
      </div>

      <div className="mt-6 text-center">
        {user ? (
          <div className="mx-auto flex max-w-sm items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white p-3 shadow-card">
            <div className="text-left">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{t('r.yourCode')}</p>
              <p className="font-mono text-base font-extrabold tracking-widest text-forest-900">{user.referral_code}</p>
            </div>
            <button onClick={copy} className="rounded-xl bg-forest-900 px-4 py-2.5 text-[12px] font-bold text-white">{t('c.copy')}</button>
          </div>
        ) : (
          <Link to="/register" className="inline-block rounded-xl bg-forest-900 px-6 py-3 text-sm font-bold text-white">{t('nav.register')}</Link>
        )}
        {user && <Link to="/dashboard/referral" className="mt-3 block text-[12.5px] font-bold text-brand-700 hover:underline">{t('dash.referral')} →</Link>}
      </div>
    </div>
  );
}
