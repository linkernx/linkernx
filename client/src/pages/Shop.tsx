import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import HowCashbackWorks from '../components/HowCashbackWorks';
import ProductCard, { Product } from '../components/ProductCard';
import { EmptyState, Spinner, TypeBadge } from '../components/ui';

type Mode = 'direct' | 'affiliate' | 'all';

export default function Shop({ mode, categoryFromRoute, searchMode }: { mode: Mode; categoryFromRoute?: boolean; searchMode?: boolean }) {
  const { t, pick } = useLang();
  const site = useSite();
  const params = useParams();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';

  const [products, setProducts] = useState<Product[] | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const PAGE = 60;
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    category: categoryFromRoute ? params.slug || '' : sp.get('category') || '',
    min: sp.get('min') || '',
    max: sp.get('max') || '',
    merchant: sp.get('merchant') || '',
    avail: sp.get('avail') || '',
    cashback: sp.get('cashback') || '',
    type: sp.get('type') || (mode === 'all' ? '' : mode),
    sort: sp.get('sort') || 'popular'
  });

  useEffect(() => {
    setFilters(f => ({ ...f, category: categoryFromRoute ? params.slug || '' : f.category }));
  }, [params.slug, categoryFromRoute]);

  // One query builder for the first page and every "Load more" page, so the
  // filters can never drift between pages.
  const buildQuery = (offset: number): Record<string, any> => ({
    q: q || undefined,
    type: mode === 'all' ? filters.type || undefined : mode,
    category: filters.category || undefined,
    min: filters.min || undefined,
    max: filters.max || undefined,
    merchant: filters.merchant || undefined,
    avail: filters.avail || undefined,
    cashback: filters.cashback || undefined,
    sort: filters.sort,
    limit: PAGE,
    offset
  });

  useEffect(() => {
    setProducts(null);
    setPage(0);
    setHasMore(true);
    api.get<Product[]>(`/api/products${qs(buildQuery(0))}`)
      .then(list => { setProducts(list); setHasMore(list.length === PAGE); })
      .catch(() => setProducts([]));
  }, [q, mode, filters]);

  const loadMore = async () => {
    if (!products || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = await api.get<Product[]>(`/api/products${qs(buildQuery((page + 1) * PAGE))}`);
      setProducts(prev => [...(prev || []), ...next]);
      setPage(p => p + 1);
      setHasMore(next.length === PAGE);
    } catch { /* keep what is already shown */ }
    finally { setLoadingMore(false); }
  };

  const title = searchMode ? t('shop.searchResults', { q }) :
    mode === 'direct' ? t('shop.title.store') :
    mode === 'affiliate' ? t('shop.title.partner') :
    categoryFromRoute ? pick((site?.categories || []).find(c => c.slug === params.slug) || {}, 'name') || t('shop.title.all') : t('shop.title.all');
  const sub = searchMode ? '' : mode === 'direct' ? t('shop.sub.store') : mode === 'affiliate' ? t('shop.sub.partner') : t('shop.sub.all');

  const set = (k: string, v: string) => setFilters(f => ({ ...f, [k]: v }));
  const activeCount = [filters.category, filters.min, filters.max, filters.merchant, filters.avail, filters.cashback, (mode === 'all' ? filters.type : '')].filter(Boolean).length;
  const reset = () => setFilters({ category: categoryFromRoute ? params.slug || '' : '', min: '', max: '', merchant: '', avail: '', cashback: '', type: mode === 'all' ? '' : mode, sort: 'popular' });

  const categoryName = useMemo(() => {
    const c = (site?.categories || []).find(c => c.slug === filters.category);
    return c ? pick(c, 'name') : null;
  }, [site, filters.category, pick]);

  const FilterPanel = (
    <div className="space-y-5">
      <div>
        <p className="label">{t('shop.category')}</p>
        <div className="max-h-52 space-y-0.5 overflow-y-auto pr-1">
          <button onClick={() => set('category', '')} className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] ${!filters.category ? 'bg-brand-50 font-bold text-brand-800' : 'text-slate-600 hover:bg-slate-50'}`}>{t('c.all')}</button>
          {(site?.categories || []).map(c => (
            <button key={c.slug} onClick={() => set('category', c.slug)}
              className={`flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] ${filters.category === c.slug ? 'bg-brand-50 font-bold text-brand-800' : 'text-slate-600 hover:bg-slate-50'}`}>
              <span>{c.icon}</span> {pick(c, 'name')}
            </button>
          ))}
        </div>
      </div>

      {mode === 'all' && (
        <div>
          <p className="label">{t('shop.productType')}</p>
          <div className="flex flex-wrap gap-1.5">
            {[['', t('c.all')], ['direct', t('home.labelStore')], ['affiliate', t('home.labelPartner')]].map(([v, l]) => (
              <button key={v} onClick={() => set('type', v)}
                className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold ${filters.type === v ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>{l}</button>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="label">{t('shop.priceRange')}</p>
        <div className="flex items-center gap-2">
          <input type="number" inputMode="numeric" value={filters.min} onChange={e => set('min', e.target.value)} placeholder={t('c.min')} className="input py-1.5 text-[13px]" />
          <span className="text-slate-300">–</span>
          <input type="number" inputMode="numeric" value={filters.max} onChange={e => set('max', e.target.value)} placeholder={t('c.max')} className="input py-1.5 text-[13px]" />
        </div>
      </div>

      <div>
        <p className="label">{t('shop.availability')} / {t('c.cashback')}</p>
        <label className="mb-1.5 flex cursor-pointer items-center gap-2 text-[13px] text-slate-600">
          <input type="checkbox" checked={filters.avail === 'in'} onChange={e => set('avail', e.target.checked ? 'in' : '')} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
          {t('shop.inStockOnly')}
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-600">
          <input type="checkbox" checked={filters.cashback === 'yes'} onChange={e => set('cashback', e.target.checked ? 'yes' : '')} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
          {t('shop.withCashback')}
        </label>
      </div>

      {(mode !== 'direct') && (
        <div>
          <p className="label">{t('shop.merchant')}</p>
          <select value={filters.merchant} onChange={e => set('merchant', e.target.value)} className="input py-1.5 text-[13px]">
            <option value="">{t('c.all')}</option>
            <option value="FabriLife">FabriLife</option>
          </select>
        </div>
      )}

      {activeCount > 0 && (
        <button onClick={reset} className="w-full rounded-xl border border-slate-200 py-2 text-[12px] font-bold text-slate-600 hover:bg-slate-50">{t('c.reset')}</button>
      )}
    </div>
  );

  return (
    <div className="container-app py-5">
      <div className={`mb-5 rounded-2xl p-4 sm:p-5 ${mode === 'affiliate' ? 'border border-accent-200 bg-gradient-to-r from-accent-50 to-amber-50/60' : 'border border-emerald-100 bg-gradient-to-r from-emerald-50 to-teal-50/60'}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2">
              {mode === 'affiliate' && <TypeBadge type="affiliate" />}
              {mode === 'direct' && <TypeBadge type="direct" />}
            </div>
            <h1 className="text-xl font-extrabold text-forest-900 sm:text-2xl">{title}</h1>
            {sub && <p className="mt-1 max-w-2xl text-[12px] text-slate-500 sm:text-[13px]">{sub}</p>}
            {categoryName && <p className="mt-1 text-[12px] font-semibold text-brand-700">{categoryName}</p>}
          </div>
          {mode === 'affiliate' && (
            <p className="hidden max-w-[240px] rounded-xl bg-white/80 p-3 text-[11px] leading-relaxed text-slate-500 sm:block">
              {t('shop.partnerNote')}
            </p>
          )}
        </div>
      </div>

      <div className="flex gap-5">
        <aside className="hidden w-56 shrink-0 lg:block">
          <div className="sticky top-36 rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[13px] font-extrabold text-slate-800">{t('c.filter')}</p>
              {activeCount > 0 && <span className="chip bg-brand-50 text-brand-700">{activeCount}</span>}
            </div>
            {FilterPanel}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-slate-500">
              {products ? `${products.length} ${t('shop.products')}` : t('c.loading')}
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => setFilterOpen(true)} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold text-slate-600 lg:hidden">
                <SlidersHorizontal size={14} /> {t('c.filter')} {activeCount > 0 && <span className="chip bg-brand-600 text-white">{activeCount}</span>}
              </button>
              <div className="relative">
                <select value={filters.sort} onChange={e => set('sort', e.target.value)} aria-label={t('c.sort')}
                  className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-8 text-[12px] font-bold text-slate-600 focus:border-brand-500 focus:outline-none">
                  {['popular', 'newest', 'price_asc', 'price_desc', 'cashback', 'featured'].map(s => (
                    <option key={s} value={s}>{t(`shop.sort.${s}`)}</option>
                  ))}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          </div>

          {products === null ? <Spinner /> : products.length === 0 ? (
            <EmptyState title={t('shop.noResults')} sub={searchMode ? q : undefined} action={
              <div className="flex flex-col items-center gap-2">
                <button onClick={reset} className="rounded-xl bg-forest-900 px-4 py-2 text-[13px] font-bold text-white">{t('c.reset')}</button>
                {searchMode && (
                  <Link to="/books" className="text-[12.5px] font-bold text-brand-700 hover:underline">{t('br.searchCta')}</Link>
                )}
              </div>
            } />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {products.map(p => <ProductCard key={p.id} p={p} compact />)}
              </div>
              {hasMore && (
                <div className="mt-6 text-center">
                  <button onClick={loadMore} disabled={loadingMore} className="rounded-xl bg-forest-900 px-8 py-3 text-[13px] font-bold text-white transition hover:bg-forest-800 disabled:opacity-60">
                    {loadingMore ? t('c.loading') : t('c.loadMore')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* cashback explainer on deal / store listing pages */}
      <HowCashbackWorks variant="compact" className="mt-8" />

      {filterOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setFilterOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-5 anim-in">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-base font-extrabold text-slate-800">{t('c.filter')}</p>
              <button onClick={() => setFilterOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label={t('c.close')}><X size={18} /></button>
            </div>
            {FilterPanel}
            <button onClick={() => setFilterOpen(false)} className="mt-5 w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white">{t('c.apply')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
