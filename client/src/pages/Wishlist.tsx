import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { useWishlist } from '../lib/store';
import ProductCard, { Product } from '../components/ProductCard';
import { EmptyState, Spinner } from '../components/ui';

export default function Wishlist() {
  const { t } = useLang();
  const wish = useWishlist();
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    if (!wish.ids.length) { setProducts([]); return; }
    api.get<Product[]>('/api/products?limit=120').then(all => {
      // wishlist may contain products not in first page; fetch each id individually if needed
      const found = all.filter(p => wish.ids.includes(p.id));
      setProducts(found);
    }).catch(() => setProducts([]));
  }, [wish.ids.join(',')]); // eslint-disable-line

  return (
    <div className="container-app py-6">
      <h1 className="mb-5 text-xl font-extrabold text-forest-900 sm:text-2xl">{t('nav.wishlist')}</h1>
      {products === null ? <Spinner /> : products.length === 0 ? (
        <EmptyState icon={<Heart size={22} />} title={t('nav.wishlist')} sub={t('shop.noResults')}
          action={<Link to="/products" className="rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">{t('nav.all')}</Link>} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.map(p => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
