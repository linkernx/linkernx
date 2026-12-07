import React from 'react';
import { Link } from 'react-router-dom';
import { PackageCheck, Clock, Wallet, ArrowRight, ExternalLink } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';

/*
 * "How cashback & Daraz deals work" — the honest 4-step explainer.
 *
 * Every number here is read from settings (return window, withdrawal minimum,
 * delivery charges) so the copy can never drift from what the backend enforces.
 * Used on the homepage, the store/deals pages and checkout.
 */
export default function HowCashbackWorks({
  variant = 'full',
  className = ''
}: {
  variant?: 'full' | 'compact';
  className?: string;
}) {
  const { lang } = useLang();
  const site = useSite();
  const s = site?.settings;
  const days = s?.return_period_days ?? 7;
  const minWithdraw = s?.min_withdrawal ?? 500;
  const affiliatePct = s?.affiliate_cashback_pct ?? 40;

  const steps = [
    {
      icon: PackageCheck,
      title_en: 'You order — cashback is not yours yet',
      title_bn: 'আপনি অর্ডার করলেন — ক্যাশব্যাক এখনো পাননি',
      body_en: 'Your cashback is only earned once the order is successfully delivered. It is never added at checkout, and it never reduces the price you pay.',
      body_bn: 'অর্ডার সফলভাবে ডেলিভারি হলেই ক্যাশব্যাক অর্জিত হয়। চেকআউটে এটি যোগ হয় না এবং আপনি যে দাম দেন তা থেকে কাটা হয় না।'
    },
    {
      icon: Clock,
      title_en: `Return window: ${days} days`,
      title_bn: `রিটার্ন সময়: ${days} দিন`,
      body_en: `After delivery you have ${days} days to return or exchange. Your cashback shows as Pending during this window because a returned order earns nothing.`,
      body_bn: `ডেলিভারির পর ${days} দিন রিটার্ন বা এক্সচেঞ্জের সময় থাকে। এই সময়ে ক্যাশব্যাক "পেন্ডিং" থাকে, কারণ ফেরত দেওয়া অর্ডারে ক্যাশব্যাক হয় না।`
    },
    {
      icon: Wallet,
      title_en: `Confirmed into your wallet — withdraw from ৳${minWithdraw}`,
      title_bn: `ওয়ালেটে নিশ্চিত — ৳${minWithdraw} থেকে উত্তোলন`,
      body_en: `Once the ${days}-day window passes with no return, the cashback moves to Available in your wallet. You can withdraw to bKash or Nagad once you have at least ৳${minWithdraw}.`,
      body_bn: `${days} দিন পার হয়ে গেলে (কোনো রিটার্ন ছাড়া) ক্যাশব্যাক আপনার ওয়ালেটে "উপলব্ধ" হয়। কমপক্ষে ৳${minWithdraw} হলে বিকাশ বা নগদে উত্তোলন করতে পারবেন।`
    }
  ];

  const darazRules = [
    {
      en: `Daraz deals are different: you buy on Daraz, not here. Your cashback is a share (up to ${affiliatePct}%) of the commission Daraz actually confirms — never a discount on the price.`,
      bn: `ডারাজ ডিল আলাদা: আপনি ডারাজে কিনবেন, এখানে নয়। আপনার ক্যাশব্যাক ডারাজ যে কমিশন নিশ্চিত করে তার একটি অংশ (সর্বোচ্চ ${affiliatePct}%) — দামের ছাড় নয়।`
    },
    {
      en: 'Tracking needs you to sign in to Linkernx before clicking through, and to submit your Daraz Order ID afterwards. A click that is not tracked cannot earn cashback.',
      bn: 'ট্র্যাকিংয়ের জন্য ক্লিক করার আগে লিংকারনেক্সে লগইন থাকতে হবে এবং পরে আপনার ডারাজ অর্ডার আইডি জমা দিতে হবে। যে ক্লিক ট্র্যাক হয়নি, তার ক্যাশব্যাক পাওয়া যায় না।'
    },
    {
      en: 'Daraz confirms orders on its own schedule — usually after the merchant marks the order delivered, which can take weeks. Linkernx never guesses or pre-approves that amount.',
      bn: 'ডারাজ তার নিজস্ব সময়সূচিতে অর্ডার নিশ্চিত করে — সাধারণত মার্চেন্ট ডেলিভারি চিহ্নিত করার পর, যাতে সপ্তাহ লেগে যেতে পারে। লিংকার্নেক্স কখনোই অনুমান করে বা আগে থেকে অনুমোদন করে না।'
    },
    {
      en: 'Returns and refunds on Daraz purchases follow the Daraz seller\u2019s policy. We cannot process them.',
      bn: 'ডারাজে কেনা পণ্যের রিটার্ন ও রিফান্ড ডারাজ সেলারের নীতি অনুযায়ী হয়। আমরা তা প্রক্রিয়া করতে পারি না।'
    }
  ];

  if (variant === 'compact') {
    return (
      <section className={`rounded-2xl border border-slate-200 bg-white p-4 ${className}`}>
        <h2 className="mb-2 text-[13px] font-extrabold text-slate-900">
          {lang === 'bn' ? 'ক্যাশব্যাক কীভাবে কাজ করে' : 'How cashback works'}
        </h2>
        <ol className="space-y-1.5 text-[11.5px] leading-snug text-slate-600">
          <li>1. {lang === 'bn' ? 'অর্ডার করুন ও ডেলিভারি নিন' : 'Order and get it delivered'}</li>
          <li>2. {lang === 'bn' ? `${days} দিনের রিটার্ন সময়` : `${days}-day return window`}</li>
          <li>3. {lang === 'bn' ? 'ওয়ালেটে নিশ্চিত হয়' : 'Confirmed into your wallet'}</li>
          <li>4. {lang === 'bn' ? `৳${minWithdraw}+ হলে উত্তোলন` : `Withdraw from ৳${minWithdraw}`}</li>
        </ol>
        <Link to="/how-it-works" className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-bold text-brand-700 hover:underline">
          {lang === 'bn' ? 'বিস্তারিত' : 'Full details'} <ArrowRight size={11} />
        </Link>
      </section>
    );
  }

  return (
    <section className={`container-app mt-10 ${className}`}>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[19px] font-extrabold text-forest-900 sm:text-[21px]">
            {lang === 'bn' ? 'ক্যাশব্যাক ও ডারাজ ডিল কীভাবে কাজ করে' : 'How cashback & Daraz deals work'}
          </h2>
          <Link to="/how-it-works" className="text-[12px] font-bold text-brand-700 hover:underline">
            {lang === 'bn' ? 'সম্পূর্ণ নিয়ম' : 'Full rules'} →
          </Link>
        </div>
        <p className="mb-5 text-[12.5px] text-slate-500">
          {lang === 'bn'
            ? 'কোনো লুকানো শর্ত নেই। প্রতিটি ধাপ নিচে দেওয়া।'
            : 'No hidden conditions. Every step is below.'}
        </p>

        {/* numbered steps */}
        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map((st, i) => {
            const Icon = st.icon;
            return (
              <li key={st.title_en} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-forest-900 text-white">
                    <Icon size={15} />
                  </span>
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-100 text-[11px] font-extrabold text-brand-800">
                    {i + 1}
                  </span>
                </div>
                <p className="text-[12.5px] font-extrabold leading-snug text-slate-800">
                  {lang === 'bn' ? st.title_bn : st.title_en}
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
                  {lang === 'bn' ? st.body_bn : st.body_en}
                </p>
              </li>
            );
          })}
        </ol>

        {/* Daraz rules */}
        <div className="mt-4 rounded-xl border border-accent-200 bg-accent-50/60 p-4">
          <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-extrabold text-accent-800">
            <ExternalLink size={13} />
            {lang === 'bn' ? 'ডারাজ ডিলের আলাদা নিয়ম' : 'Daraz deals follow different rules'}
          </p>
          <ul className="space-y-1.5">
            {darazRules.map((r, i) => (
              <li key={i} className="flex gap-1.5 text-[11.5px] leading-relaxed text-accent-900/80">
                <span className="mt-[3px] h-1 w-1 shrink-0 rounded-full bg-accent-500" />
                <span>{lang === 'bn' ? r.bn : r.en}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
