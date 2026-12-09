import { Link } from 'react-router-dom';
import { useLang } from '../i18n';
import { PARTNER_STORES } from '../lib/storesData';

/* Partner brand boxes on the home page, like other cashback/deal sites:
   one white box per partner with its real logo, name, category and
   cashback rate. Clicking a box goes to that store's page, where the
   affiliate link (Go to Shop) lives. */
export default function PartnerBoxes() {
  const { lang } = useLang();
  return (
    <section className="container-app mt-10">
      <div className="mb-4 flex items-center gap-3 rounded-2xl border-l-4 border-accent-500 bg-accent-50/70 p-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-extrabold text-accent-700 sm:text-[22px]">
            {lang === 'bn' ? 'পার্টনার স্টোর' : 'Partner Stores'}
          </h2>
          <p className="text-[12px] text-slate-500">
            {lang === 'bn'
              ? 'বক্সে ক্লিক করলেই ওই স্টোরের Affiliate লিংকে যাবেন'
              : 'Tap a box to open that store’s affiliate link'}
          </p>
        </div>
        <Link to="/stores" className="shrink-0 text-[13px] font-bold text-accent-700 hover:underline">
          {lang === 'bn' ? 'সব দেখুন' : 'View all'} →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {PARTNER_STORES.map(s => (
          <Link
            key={s.slug}
            to={`/stores/${s.slug}`}
            className="group flex flex-col items-center rounded-2xl border border-slate-100 bg-white p-4 text-center shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
          >
            <span className="relative grid h-14 w-full place-items-center">
              <span className={`absolute grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br ${s.color} text-lg font-extrabold text-white`}>
                {s.name[0]}
              </span>
              <img
                src={s.logo}
                alt={s.name}
                loading="lazy"
                className="relative max-h-12 w-auto max-w-[150px] bg-white object-contain"
                onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
            </span>
            <span className="mt-3 text-[14px] font-extrabold text-forest-900 group-hover:text-brand-700">
              {lang === 'bn' ? s.name_bn : s.name}
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">
              {lang === 'bn' ? s.category_bn : s.category}
            </span>
            <span className="mt-2 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
              {s.rate}% {lang === 'bn' ? 'ক্যাশব্যাক' : 'Cashback'}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
