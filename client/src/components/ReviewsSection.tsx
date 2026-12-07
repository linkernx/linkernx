import React from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareQuote, Star } from 'lucide-react';
import { useLang } from '../i18n';

export interface CustomerReview {
  id: string | number;
  author: string;
  rating: number;
  comment: string;
  created_at?: string;
}

export default function ReviewsSection({ reviews = [] }: { reviews?: CustomerReview[] }) {
  const { lang } = useLang();

  return (
    <section className="container-app py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareQuote size={20} className="text-brand-600" />
          <h2 className="text-xl font-extrabold text-forest-900 sm:text-2xl">
            {lang === 'bn' ? 'ক্রেতাদের রিভিউ' : 'Customer Reviews'}
          </h2>
        </div>
        <span className="text-[12px] font-semibold text-slate-500">
          {lang === 'bn' ? 'শুধুমাত্র যাচাইকৃত অর্ডারের রিভিউ' : 'Verified order reviews only'}
        </span>
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-card">
          <div className="mx-auto flex max-w-md flex-col items-center">
            <div className="flex items-center gap-1 text-slate-300">
              {[1, 2, 3, 4, 5].map(n => <Star key={n} size={20} />)}
            </div>
            <p className="mt-3 text-[14px] font-bold text-slate-800">
              {lang === 'bn' ? 'এখনও কোনো রিভিউ জমা হয়নি' : 'No customer reviews yet'}
            </p>
            <p className="mt-1 text-[12.5px] text-slate-500">
              {lang === 'bn'
                ? 'আমরা কখনোই ভুয়া রিভিউ বা কাল্পনিক নাম প্রকাশ করি না। আপনার প্রথম অর্ডার ডেলিভারির পর এখান থেকেই আসল রিভিউ দেখা যাবে।'
                : 'We never publish fake reviews or invented names. Verified reviews from real delivered orders will appear here.'}
            </p>
            <Link
              to="/store"
              className="mt-4 inline-block rounded-xl bg-forest-900 px-5 py-2.5 text-[12.5px] font-bold text-white hover:bg-forest-800"
            >
              {lang === 'bn' ? 'স্টোর ঘুরে দেখুন' : 'Browse Our Store'}
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {reviews.map(r => (
            <div key={r.id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
              <div className="flex items-center gap-1 text-amber-400">
                {Array.from({ length: Math.max(1, Math.min(5, r.rating)) }).map((_, i) => (
                  <Star key={i} size={14} fill="currentColor" />
                ))}
              </div>
              <p className="mt-2.5 text-[13px] text-slate-700">{r.comment}</p>
              <p className="mt-3 text-[11.5px] font-bold text-slate-500">— {r.author}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
