import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Sparkles, Tag } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { Spinner } from '../components/ui';

interface CollectionDef {
  slug: string; title_en: string; title_bn: string;
  maxPrice?: number | null; hasDiscount?: boolean; categorySlug?: string;
}

export const BUDGET_COLLECTIONS: CollectionDef[] = [
  { slug: 'under-299', title_en: 'Under ৳299', title_bn: '৳২৯৯-এর নিচে', maxPrice: 299 },
  { slug: 'under-499', title_en: 'Under ৳499', title_bn: '৳৪৯৯-এর নিচে', maxPrice: 499 },
  { slug: 'winter-essentials-under-999', title_en: 'Winter Essentials Under ৳999', title_bn: '৳৯৯৯-এর নিচে শীতের প্রয়োজনীয়', maxPrice: 999 },
  { slug: 'winter-gifts-under-500', title_en: 'Best Winter Gifts Under ৳500', title_bn: '৳৫০০-এর নিচে সেরা শীতের উপহার', maxPrice: 500 },
  { slug: 'best-value', title_en: 'Best Value for Money', title_bn: 'সেরা ভ্যালু ফর মানি', maxPrice: null },
  /* Smart collections (homepage sections link here) — all computed from the
     live catalogue, no invented products. */
  { slug: 'under-200', title_en: 'Under ৳200', title_bn: '৳২০০-এর নিচে', maxPrice: 200 },
  { slug: 'best-deals', title_en: 'Best Deals of the Week', title_bn: 'সপ্তাহের সেরা ডিল', hasDiscount: true },
  { slug: 'books', title_en: 'Books', title_bn: 'বই', categorySlug: 'books' }
];

export default function Collections() {
  const { slug } = useParams();
  const { lang, fmt, pick } = useLang();
  const [products, setProducts] = useState<any[] | null>(null);

  useEffect(() => {
    api.get('/api/products').then(d => setProducts(d.products || d || [])).catch(() => setProducts([]));
  }, []);

  const active = BUDGET_COLLECTIONS.find(c => c.slug === slug) || BUDGET_COLLECTIONS[0];

  const items = useMemo(() => {
    if (!products) return [];
    const out = products.filter(p => {
      if (p.collection_tag && p.collection_tag === active.slug) return true;
      if (active.categorySlug) {
        const s = String(p.category?.slug || '').toLowerCase();
        return s === active.categorySlug || s.endsWith('-books');
      }
      if (active.hasDiscount) return Number(p.old_price || 0) > Number(p.price || 0);
      if (active.maxPrice !== null && active.maxPrice !== undefined) return Number(p.price || 0) <= active.maxPrice;
      return Number(p.cashback || 0) > 0 || Number(p.est_commission || 0) > 0;
    });
    // Best deals show the biggest real discount first.
    if (active.hasDiscount) out.sort((a, b) => (1 - b.price / b.old_price) - (1 - a.price / a.old_price));
    return out;
  }, [products, active]);

  return (
    <div className="container-app py-8">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-forest-900 sm:text-3xl">
          <Tag size={22} className="text-brand-600" />
          {lang === 'bn' ? 'কালেকশন' : 'Collections'}
        </h1>
        <p className="mt-1 text-[13px] text-slate-500">
          {lang === 'bn'
            ? 'দাম, ডেলিভারি চার্জ ও ক্যাশব্যাক আলাদাভাবে দেখুন।'
            : 'Curated picks with price, delivery charge, and cashback shown separately.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {BUDGET_COLLECTIONS.map(c => (
          <Link
            key={c.slug}
            to={`/collections/${c.slug}`}
            className={`rounded-xl px-3.5 py-2 text-[12px] font-bold transition ${
              active.slug === c.slug
                ? 'bg-forest-900 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {lang === 'bn' ? c.title_bn : c.title_en}
          </Link>
        ))}
      </div>

      {!products ? (
        <div className="py-12"><Spinner /></div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-100 bg-white p-10 text-center text-sm text-slate-400">
          {lang === 'bn' ? 'এই কালেকশনে এখনও কোনো পণ্য নেই।' : 'No products in this collection yet.'}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(p => {
            const isDirect = p.product_type === 'direct';
            const deliveryText = isDirect
              ? (lang === 'bn' ? '৳৮০ ঢাকা / ৳১৩০ বাইরে' : '৳80 Dhaka / ৳130 outside')
              : (lang === 'bn' ? 'মার্চেন্ট ডেলিভারি' : 'Merchant delivery');
            const cb = Number(p.cashback || p.est_commission || 0);
            return (
              <Link
                key={p.id}
                to={`/product/${p.slug}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${isDirect ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                      {isDirect ? 'RibhLife Store' : (p.merchant || 'Partner Deal')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <Sparkles size={12} /> {cb > 0 ? `+${fmt(cb)} ${lang === 'bn' ? 'ক্যাশব্যাক' : 'cashback'}` : (lang === 'bn' ? 'ক্যাশব্যাকযোগ্য' : 'Cashback')}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-[14.5px] font-extrabold text-forest-900 line-clamp-2">
                    {pick(p, 'name')}
                  </h2>
                </div>

                <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{lang === 'bn' ? 'দাম' : 'Price'}</span>
                    <span className="font-extrabold text-slate-900">{fmt(p.price)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{lang === 'bn' ? 'ডেলিভারি' : 'Delivery'}</span>
                    <span className="font-semibold text-slate-700">{deliveryText}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{lang === 'bn' ? 'ক্যাশব্যাক' : 'Cashback'}</span>
                    <span className="font-bold text-emerald-700">{cb > 0 ? fmt(cb) : '—'}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
