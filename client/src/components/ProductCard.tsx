import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Heart, Link2, Share2, ShoppingCart, Star, Store } from 'lucide-react';
import { useLang } from '../i18n';
import { useCart, useToast, useWishlist } from '../lib/store';
import { CashbackChip, ImageWithFallback, Price, TypeBadge } from './ui';

export interface Product {
  id: number; slug: string; product_type: 'direct' | 'affiliate';
  name_en: string; name_bn: string; desc_en?: string; desc_bn?: string;
  images: string[]; price: number; old_price?: number | null;
  stock?: number; cashback?: number; merchant?: string; rating: number; sold: number;
  category?: { slug: string; name_en: string; name_bn: string } | null;
  variants?: { name: string; options: string[] }[];
  affiliate_cashback_pct?: number;
  cashback_eligible?: string;
}

export default function ProductCard({ p, compact }: { p: Product; compact?: boolean }) {
  const { t, pick, lang, fmt } = useLang();
  const cart = useCart();
  const wish = useWishlist();
  const { push } = useToast();
  const isDirect = p.product_type === 'direct';
  const out = isDirect && (p.stock ?? 0) <= 0;
  const img = p.images?.[0] || '';
  const off = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;

  const addCart = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!isDirect || out) return;
    cart.add({
      productId: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn,
      price: p.price, image: img, stock: p.stock || 0, cashback: p.cashback || 0,
      variant: Object.fromEntries((p.variants || []).map(v => [v.name, v.options[0]]))
    });
    push(lang === 'bn' ? 'কার্টে যোগ হয়েছে' : 'Added to cart');
  };
  const toggleWish = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const added = wish.toggle(p.id);
    push(added ? (lang === 'bn' ? 'উইশলিস্টে যোগ হয়েছে' : 'Added to wishlist') : (lang === 'bn' ? 'উইশলিস্ট থেকে সরানো হয়েছে' : 'Removed from wishlist'), 'info');
  };

  /* Shareable link for this product. Direct products link to their own page;
     affiliate products link to /go/<slug> — the site's own tracked outbound
     link, which logs the click server-side and then redirects to the
     merchant. No merchant credentials are ever exposed. */
  const shareUrl = `${window.location.origin}${isDirect ? `/product/${p.slug}` : `/go/${p.slug}`}`;
  const copyText = async (text: string): Promise<boolean> => {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch { return false; }
  };
  const copyLink = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    push((await copyText(shareUrl)) ? t('c.copied') : t('c.copyFailed'));
  };
  const shareIt = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const title = pick(p, 'name');
    if (navigator.share) {
      try { await navigator.share({ title, text: title, url: shareUrl }); return; } catch { return; }
    }
    push((await copyText(shareUrl)) ? t('c.copied') : t('c.copyFailed'));
  };

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
      <Link to={`/product/${p.slug}`} className="relative block aspect-square overflow-hidden bg-slate-50">
        <ImageWithFallback src={img} alt={pick(p, 'name')} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]" />
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          <TypeBadge type={p.product_type} />
          {off > 0 && <span className="chip w-fit bg-accent-500 text-white">-{off}% {t('c.off')}</span>}
          {out && <span className="chip w-fit bg-slate-800 text-white">{t('c.outStock')}</span>}
        </div>
        <button
          onClick={toggleWish}
          aria-label={t('nav.wishlist')}
          className={`absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/95 shadow-card transition hover:scale-105 ${
            wish.has(p.id) ? 'text-red-500' : 'text-slate-400'
          }`}
        >
          <Heart size={15} fill={wish.has(p.id) ? 'currentColor' : 'none'} />
        </button>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link to={`/product/${p.slug}`} className="line-2 min-h-[38px] text-[13px] font-semibold leading-snug text-slate-800 hover:text-brand-700">
          {pick(p, 'name')}
        </Link>
        <div className="flex items-center gap-1 text-[11px] text-slate-400">
          <Star size={11} className="fill-amber-400 text-amber-400" />
          <span className="font-semibold text-slate-500">{p.rating?.toFixed(1)}</span>
          <span>· {p.sold.toLocaleString('en-US')}&nbsp;{t('c.reviews')}</span>
        </div>
        {isDirect && !out && (
          <p className="text-[11px] text-slate-400">
            {(p.stock ?? 0) <= 5 ? t('c.onlyLeft', { n: p.stock ?? 0 }) : t('c.inStock')}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <Price value={p.price} old={p.old_price} size={compact ? 'sm' : 'md'} />
          {p.old_price && p.old_price > p.price && (
            <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-extrabold text-red-600 ring-1 ring-inset ring-red-200">
              {Math.round((1 - p.price / p.old_price) * 100)}% {t('c.off')}
            </span>
          )}
        </div>
        {p.old_price && p.old_price > p.price && (
          <p className="text-[10.5px] font-semibold text-emerald-600">
            {lang === 'bn' ? 'সেভ' : 'You save'} {fmt(p.old_price - p.price)}
          </p>
        )}
        {isDirect ? (
          <div className="flex flex-wrap gap-1">
            {!!p.cashback && <CashbackChip amount={p.cashback} price={p.price} />}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1">
            <span className="chip bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200">
              <Store size={11} strokeWidth={2.5} /> {p.merchant}
            </span>
            <span className="chip bg-accent-50 text-accent-700">💰 {t('p.commissionChip', { pct: p.affiliate_cashback_pct || 40 })}</span>
          </div>
        )}
        {isDirect ? (
          <button
            onClick={addCart}
            disabled={out}
            className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-forest-900 py-2 text-[12px] font-bold text-white transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            <ShoppingCart size={13} /> {out ? t('c.outStock') : t('c.addToCart')}
          </button>
        ) : (
          <Link
            to={`/product/${p.slug}`}
            className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent-500 py-2 text-[12px] font-bold text-white transition hover:bg-accent-600"
          >
            <ExternalLink size={13} /> {t('c.shopAtPartner')}
          </Link>
        )}
        {/* Copy / Share: stacked full-width on phones so the full labels
            always fit (two-across cards are ~150px of content — side by
            side the Bengali labels clipped mid-word); side by side from sm up. */}
        <div className="mt-1.5 flex flex-col gap-1.5 sm:flex-row">
          <button
            onClick={copyLink}
            className="flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50 hover:text-forest-800"
          >
            <Link2 size={12} className="shrink-0" /> {t('c.copyLink')}
          </button>
          <button
            onClick={shareIt}
            className="flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50 hover:text-forest-800"
          >
            <Share2 size={12} className="shrink-0" /> {t('c.share')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products, cols = 4 }: { products: Product[]; cols?: 2 | 3 | 4 }) {
  const cls = cols === 2
    ? 'grid grid-cols-2 gap-3'
    : 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4';
  return (
    <div className={cls}>
      {products.map(p => <ProductCard key={p.id} p={p} />)}
    </div>
  );
}
