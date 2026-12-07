import React from 'react';
import { Link } from 'react-router-dom';
import { HandCoins, ShieldCheck, Store } from 'lucide-react';
import { useLang } from '../i18n';
import ContactSupport from '../components/ContactSupport';

/* About RibhLife — plain, honest description of what the site is and how it
   works. No invented claims: no founding year, no customer counts, no
   "biggest/best" language. */
export default function About() {
  const { t, lang } = useLang();
  return (
    <div className="container-app py-8">
      <h1 className="text-2xl font-extrabold text-forest-900 sm:text-3xl">{t('ft.about')}</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-slate-600">{t('ft.aboutText')}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
          <Store size={20} className="text-brand-600" />
          <h2 className="mt-2 text-[15px] font-extrabold text-forest-900">
            {lang === 'bn' ? 'রিবহলাইফ স্টোর' : 'RibhLife Store'}
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">
            {lang === 'bn'
              ? 'আমাদের নিজের স্টোর থেকে সরাসরি কিনুন — ক্যাশ অন ডেলিভারি, ঢাকায় ৳৮০ ও বাইরে ৳১৩০ ডেলিভারি চার্জ।'
              : 'Buy directly from our own store — Cash on Delivery, ৳80 delivery in Dhaka and ৳130 outside.'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
          <HandCoins size={20} className="text-emerald-600" />
          <h2 className="mt-2 text-[15px] font-extrabold text-forest-900">
            {lang === 'bn' ? 'পার্টনার ডিল' : 'Partner Deals'}
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">
            {lang === 'bn'
              ? 'ফ্যাব্রিলাইফসহ যাচাইকৃত পার্টনার স্টোরে কেনাকাটা করুন — কেনাকাটা মার্চেন্ট সাইটেই শেষ হয়, আর ক্যাশব্যাক আসে যাচাইকৃত কমিশনের একটি অংশ হিসেবে।'
              : 'Shop at verified partner stores like FabriLife — the purchase happens on the merchant site, and cashback comes as a share of the verified commission.'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
          <ShieldCheck size={20} className="text-sky-600" />
          <h2 className="mt-2 text-[15px] font-extrabold text-forest-900">
            {lang === 'bn' ? 'স্বচ্ছ ক্যাশব্যাক' : 'Transparent cashback'}
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">
            {lang === 'bn'
              ? 'ক্যাশব্যাক শুধু ডেলিভারি ও রিটার্ন সময় শেষে নিশ্চিত হয় — কখনো চেকআউটে ছাড় হিসেবে কাটা হয় না।'
              : 'Cashback only confirms after delivery and the return period — it is never deducted at checkout.'}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/how-it-works" className="rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">
          {t('ft.howItWorks')}
        </Link>
        <Link to="/store" className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-600">
          {t('nav.store')}
        </Link>
      </div>

      <ContactSupport className="mt-8" />
    </div>
  );
}
