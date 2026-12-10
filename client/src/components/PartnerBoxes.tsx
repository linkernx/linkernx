import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n';
import { PARTNER_STORES } from '../lib/storesData';

/* Partner brand boxes on the home page, in the style of other cashback
   sites (Munafaz "Top Cashback Stores"): a big white card per partner
   with its real logo, name, category, the cashback rate in orange, and
   a full-width orange "Earn Cashback" button. On phones the cards scroll
   sideways like Munafaz; on larger screens they sit in a grid. Clicking
   a box goes to that store's page, where the affiliate link (Go to Shop)
   lives. Layout follows the reference; colours and copy stay RibhLife's.
   The real brand logo is the visual — the coloured letter tile only
   appears if the logo image fails to load. */
function PartnerLogo({ s }: { s: (typeof PARTNER_STORES)[number] }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative grid h-16 w-full place-items-center">
      {failed ? (
        <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${s.color} text-xl font-extrabold text-white`}>
          {s.name[0]}
        </span>
      ) : (
        <img
          src={s.logo}
          alt={s.name}
          loading="lazy"
          className="relative max-h-14 w-auto max-w-[160px] bg-white object-contain"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
export default function PartnerBoxes() {
  const { lang } = useLang();
  return (
    <section className="container-app mt-10">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[20px] font-extrabold text-forest-900 sm:text-[22px]">
          {lang === 'bn' ? 'টপ ক্যাশব্যাক স্টোর' : 'Top Cashback Stores'}
        </h2>
        <Link to="/stores" className="shrink-0 rounded-full bg-orange-500 px-4 py-1.5 text-[13px] font-bold text-white transition hover:bg-orange-600">
          {lang === 'bn' ? 'সব দেখুন' : 'View All'}
        </Link>
      </div>
      <div className="no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
        {PARTNER_STORES.map(s => (
          <Link
            key={s.slug}
            to={`/stores/${s.slug}`}
            className="group flex w-[210px] shrink-0 snap-start flex-col items-center rounded-3xl border border-slate-100 bg-white p-5 text-center shadow-card transition hover:-translate-y-0.5 hover:shadow-lift sm:w-auto"
          >
            <PartnerLogo s={s} />
            <span className="mt-3 text-[15px] font-extrabold text-forest-900 group-hover:text-brand-700">
              {lang === 'bn' ? s.name_bn : s.name}
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">
              {lang === 'bn' ? s.category_bn : s.category}
            </span>
            <span className="mt-2 text-[18px] font-extrabold text-orange-600">
              {s.rate}% {lang === 'bn' ? 'ক্যাশব্যাক' : 'Cashback'}
            </span>
            <span className="mt-3 w-full rounded-full bg-orange-500 px-4 py-2 text-[13px] font-bold text-white transition group-hover:bg-orange-600">
              {lang === 'bn' ? 'ক্যাশব্যাক নিন' : 'Earn Cashback'}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
