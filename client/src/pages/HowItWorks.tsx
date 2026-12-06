import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, ExternalLink, Store, Wallet, XCircle } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';

export default function HowItWorks({ cashbackPage }: { cashbackPage?: boolean }) {
  const { t, lang, fmt } = useLang();
  const site = useSite();
  const pct = site?.settings.affiliate_cashback_pct ?? 40;
  const returnDays = site?.settings.return_period_days ?? 7;

  const directRules = lang === 'bn' ? [
    'ক্যাশব্যাক প্রকৃত লাভের মার্জিন থেকে নির্ধারিত হয় — মার্কেটিং সংখ্যা নয়।',
    'অর্ডার ডেলিভারির পরে ক্যাশব্যাক পেন্ডিং হয়, রিটার্ন সময়ের পরে নিশ্চিত হয়।',
    'বাতিল বা রিটার্ন করা অর্ডারে ক্যাশব্যাক পাওয়া যায় না।',
    'নিশ্চিত ক্যাশব্যাকই উইথড্র করা যায় — পেন্ডিং নয়।'
  ] : [
    'Cashback is calculated from actual profit margin — not marketing numbers.',
    `After the order is delivered, cashback becomes pending and confirms after the ${returnDays}-day return period.`,
    'Cancelled or returned orders do not earn cashback.',
    'Only confirmed cashback can be withdrawn — pending amounts cannot.'
  ];
  const affRules = lang === 'bn' ? [
    `পার্টনার ক্যাশব্যাক = যাচাইকৃত যোগ্য কমিশনের ${pct}% (ডিফল্ট ${pct}%)।`,
    'কেনাকাটা মার্চেন্টের ওয়েবসাইটে সম্পন্ন হয় — লিংকারনেক্সে নয়।',
    'লিংকারনেক্স আপনার ক্লিক আলাদা ক্লিক আইডি দিয়ে ট্র্যাক করে।',
    'মার্চেন্ট কমিশন কনফার্ম না করলে ক্যাশব্যাক নিশ্চিত হয় না — কখনো আগে থেকে গ্যারান্টি নয়।',
    'বাতিল, রিটার্ন বা আনট্র্যাকড অর্ডার সাধারণত ক্যাশব্যাক পায় না।'
  ] : [
    `Partner cashback = ${pct}% of the merchant-verified eligible commission.`,
    'Purchases are completed on the merchant\u2019s own website — not on Linkernx.',
    'Linkernx tracks your click with a unique internal Click ID.',
    'Cashback confirms only after the merchant verifies the commission — never guaranteed in advance.',
    'Cancelled, returned or untracked orders generally do not earn cashback.'
  ];

  return (
    <div className="container-app py-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-extrabold text-forest-900 sm:text-3xl">{cashbackPage ? t('nav.cashback') : t('home.howWorks')}</h1>
        <p className="mt-1 text-[13.5px] text-slate-500">{t('home.cashbackExplain.d')}</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-forest-100 bg-forest-50/50 p-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-900 text-white"><Store size={17} /></span>
              <h2 className="text-[15px] font-extrabold text-forest-900">{t('home.labelStore')}</h2>
            </div>
            <ul className="space-y-2 text-[12.5px] leading-relaxed text-slate-600">
              {directRules.map(r => <li key={r} className="flex gap-1.5"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />{r}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl border border-accent-100 bg-accent-50/60 p-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-500 text-white"><ExternalLink size={17} /></span>
              <h2 className="text-[15px] font-extrabold text-accent-700">{t('home.labelPartner')}</h2>
            </div>
            <ul className="space-y-2 text-[12.5px] leading-relaxed text-slate-600">
              {affRules.map(r => <li key={r} className="flex gap-1.5"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-accent-500" />{r}</li>)}
            </ul>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-slate-900"><Wallet size={18} className="text-brand-600" /> {t('dash.wallet')}</h2>
          <div className="grid gap-2 text-[12.5px] sm:grid-cols-3">
            {[
              { icon: Clock, label: lang === 'bn' ? 'পেন্ডিং' : 'Pending', d: lang === 'bn' ? 'যোগ্যতার অপেক্ষায় — উইথড্র করা যায় না' : 'Awaiting eligibility — not withdrawable', cls: 'bg-amber-50 text-amber-700' },
              { icon: CheckCircle2, label: lang === 'bn' ? 'নিশ্চিত' : 'Confirmed', d: lang === 'bn' ? 'যাচাই সম্পন্ন — উইথড্রযোগ্য' : 'Verified — available to withdraw', cls: 'bg-emerald-50 text-emerald-700' },
              { icon: XCircle, label: lang === 'bn' ? 'বাতিল/রিভার্সড' : 'Rejected / Reversed', d: lang === 'bn' ? 'প্রযোজ্য নয় — ওয়ালেটে যোগ হয় না' : 'Not payable — never added to balance', cls: 'bg-red-50 text-red-600' }
            ].map(({ icon: Icon, label, d, cls }) => (
              <div key={label} className={`rounded-xl p-3 ${cls}`}>
                <p className="flex items-center gap-1.5 text-[12px] font-extrabold"><Icon size={14} /> {label}</p>
                <p className="mt-0.5 text-[11px] opacity-80">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[12px] text-amber-800">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            {lang === 'bn'
              ? `উইথড্র সীমা: সর্বনিম্ন ${fmt(site?.settings.min_withdrawal ?? 500)} · শুধু বিকাশ ও নগদ।`
              : `Withdrawal: minimum ${fmt(site?.settings.min_withdrawal ?? 500)} · bKash & Nagad only.`}
          </p>
        </div>

        <div className="mt-6 text-center">
          <Link to="/store" className="rounded-xl bg-forest-900 px-6 py-3 text-sm font-bold text-white">{t('nav.store')}</Link>
          <Link to="/partner-deals" className="ml-2 rounded-xl bg-accent-500 px-6 py-3 text-sm font-bold text-white">{t('nav.partner')}</Link>
        </div>
      </div>
    </div>
  );
}
