import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ExternalLink, Search, Store as StoreIcon } from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth } from '../lib/store';
import { PARTNER_STORES } from '../lib/storesData';

export default function Stores() {
  const { slug } = useParams();
  const { lang } = useLang();
  const { user } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');

  const store = slug ? PARTNER_STORES.find(s => s.slug === slug) : null;

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    PARTNER_STORES.forEach(s => map.set(s.category, lang === 'bn' ? s.category_bn : s.category));
    return Array.from(map.entries());
  }, [lang]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return PARTNER_STORES.filter(s => {
      if (cat !== 'all' && s.category !== cat) return false;
      if (!query) return true;
      return (
        s.name.toLowerCase().includes(query) ||
        s.name_bn.includes(query) ||
        s.category.toLowerCase().includes(query) ||
        s.short.toLowerCase().includes(query)
      );
    });
  }, [q, cat]);

  if (slug && !store) {
    return (
      <div className="container-app py-16 text-center">
        <p className="text-4xl">🏪</p>
        <h1 className="mt-3 text-xl font-extrabold text-forest-900">
          {lang === 'bn' ? 'স্টোর পাওয়া যায়নি' : 'Store not found'}
        </h1>
        <Link to="/stores" className="mt-4 inline-block rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">
          {lang === 'bn' ? 'সব স্টোর দেখুন' : 'Back to all stores'}
        </Link>
      </div>
    );
  }

  if (store) {
    const steps = lang === 'bn' ? store.steps_bn : store.steps_en;
    return (
      <div className="container-app py-8">
        <Link to="/stores" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-500 hover:text-forest-900">
          <ArrowLeft size={15} /> {lang === 'bn' ? 'সব স্টোর' : 'All Stores'}
        </Link>

        <div className="mt-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-card sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={`grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br ${store.color} text-2xl font-extrabold text-white shadow-sm`}>
                {store.name[0]}
              </div>
              <div>
                <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  {lang === 'bn' ? store.category_bn : store.category}
                </span>
                <h1 className="mt-1 text-2xl font-extrabold text-forest-900 sm:text-3xl">
                  {lang === 'bn' ? store.name_bn : store.name}
                </h1>
                <p className="mt-1 text-[13px] text-slate-600">{lang === 'bn' ? store.short_bn : store.short}</p>
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50 px-5 py-3 text-center ring-1 ring-emerald-200">
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                {lang === 'bn' ? 'ক্যাশব্যাক রেট' : 'Cashback Rate'}
              </p>
              <p className="text-2xl font-extrabold text-emerald-800">
                {lang === 'bn' ? `সর্বোচ্চ ${store.rate}%` : `Up to ${store.rate}%`}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
            {/* Store clicks go through /go/:slug like product clicks: the
                server logs the click and signed-out visitors hit the login
                gate first, so the visit can be linked to their account. */}
            <button
              type="button"
              onClick={() => {
                const dest = '/go/' + store.slug;
                if (!user) nav(`/login?next=${encodeURIComponent(dest)}&reason=affiliate_login`);
                else window.location.href = dest;
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-forest-800"
            >
              {lang === 'bn' ? 'শপে যান ও ক্যাশব্যাক পান' : 'GO TO SHOP'} <ExternalLink size={16} />
            </button>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-100 bg-white p-6 shadow-card">
          <h2 className="text-lg font-extrabold text-forest-900">
            {lang === 'bn' ? 'কীভাবে ক্যাশব্যাক পাবেন' : 'How to get cashback'}
          </h2>
          <ol className="mt-4 space-y-3">
            {steps.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100 text-[12px] font-extrabold text-brand-700">
                  {i + 1}
                </span>
                <p className="pt-0.5 text-[13.5px] text-slate-700">{step}</p>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-[12px] text-slate-600">
            <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
            {lang === 'bn'
              ? 'ক্যাশব্যাক শুধুমাত্র সফল ডেলিভারির পর যাচাই করে ওয়ালেটে যোগ করা হয়।'
              : 'Cashback is verified and credited only after successful order delivery.'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-app py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-forest-900 sm:text-3xl">
            <StoreIcon size={24} className="text-brand-600" />
            {lang === 'bn' ? 'পার্টনার স্টোরসমূহ' : 'Partner Stores'}
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {lang === 'bn'
              ? `বাংলাদেশের ${PARTNER_STORES.length.toLocaleString('bn-BD')}টি যাচাইকৃত স্টোরে কেনাকাটা করে ক্যাশব্যাক পান।`
              : `Shop at ${PARTNER_STORES.length} verified Bangladesh stores and earn tracked cashback.`}
          </p>
        </div>
      </div>

      {/* Search + Category filter */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder={lang === 'bn' ? 'স্টোর খুঁজুন...' : 'Search stores...'}
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-[13px] text-slate-800 outline-none focus:border-brand-500"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setCat('all')}
            className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${cat === 'all' ? 'bg-forest-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            {lang === 'bn' ? 'সব' : 'All'}
          </button>
          {categories.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setCat(key)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${cat === key ? 'bg-forest-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-slate-100 bg-white p-10 text-center text-sm text-slate-400">
          {lang === 'bn' ? 'কোনো স্টোর পাওয়া যায়নি।' : 'No stores match your search.'}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(s => (
            <Link
              key={s.slug}
              to={`/stores/${s.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="relative grid h-12 w-12 place-items-center">
                    <div className={`absolute grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br ${s.color} text-lg font-extrabold text-white`}>
                      {s.name[0]}
                    </div>
                    <img
                      src={s.logo}
                      alt={s.name}
                      loading="lazy"
                      className="relative h-12 w-12 rounded-xl bg-white object-contain p-1"
                      onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                    {s.rate}% {lang === 'bn' ? 'ক্যাশব্যাক' : 'Cashback'}
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-forest-900 group-hover:text-brand-700">
                  {lang === 'bn' ? s.name_bn : s.name}
                </h2>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  {lang === 'bn' ? s.category_bn : s.category}
                </p>
                <p className="mt-2 text-[12.5px] text-slate-600">
                  {lang === 'bn' ? s.short_bn : s.short}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[12px] font-bold text-brand-700">
                <span>{lang === 'bn' ? 'বিস্তারিত ও ক্যাশব্যাক' : 'View rate & steps'}</span>
                <span>→</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
