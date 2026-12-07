import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import ProductCard, { Product } from '../components/ProductCard';
import { EmptyState, Spinner } from '../components/ui';

/* A book is any product whose category is the books category. Only real
   products from the live catalogue are ever shown — nothing is invented.
   Today that is the single partner book; the page grows automatically as
   real books are added. */
export function isBookProduct(p: any): boolean {
  const s = String(p?.category?.slug || '').toLowerCase();
  return s === 'books' || s === 'book' || s.endsWith('-books');
}

export default function Books() {
  const { t, lang } = useLang();
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    api.get('/api/products')
      .then(d => setProducts(((d.products || d || []) as Product[]).filter(isBookProduct)))
      .catch(() => setProducts([]));
  }, []);

  return (
    <div className="container-app py-8">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-forest-900 sm:text-3xl">
          <BookOpen size={22} className="text-brand-600" />
          {t('col.books')}
        </h1>
        <p className="mt-1 text-[13px] text-slate-500">{t('col.booksSub')}</p>
      </div>

      {!products ? (
        <div className="py-12"><Spinner /></div>
      ) : products.length === 0 ? (
        <EmptyState
          title={t('books.empty')}
          sub={lang === 'bn' ? 'বই পাওয়া গেলে এখানে দেখাবে।' : 'Books will appear here when listed.'}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.map(p => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
