import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Clock, ExternalLink, Heart, Link2, Minus, Plus, RotateCcw, Share2, ShieldCheck, ShoppingCart, Star, Store, Truck, Wallet
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { useAuth, useCart, useToast, useWishlist, pushRecent } from '../lib/store';
import { ImageWithFallback, Price, Spinner, StatusChip, TypeBadge } from '../components/ui';
import ProductCard, { Product } from '../components/ProductCard';
import { useSite } from '../lib/site';
import { specForSlug } from '../lib/specs';
import CashbackCalculator from '../components/CashbackCalculator';
import ReviewsSection, { CustomerReview } from '../components/ReviewsSection';
import WinterFitGuide from '../components/WinterFitGuide';

export interface ProductDetail extends Product {
  est_commission?: number | null;
  checked_price_bdt?: number | null;
  checked_date?: string | null;
  deal_note?: string | null;
  collection_tag?: string | null;
  video_url?: string | null;
  media_source_label?: string | null;
  category: { slug: string; name_en: string; name_bn: string } | null;
  delivery_info_en?: string; delivery_info_bn?: string;
  original_url?: string; cashback_eligible?: string;
  variants?: { name: string; options: string[] }[];
}

/* Related products: same-category items ranked by name-keyword overlap
   with this product — so a comforter shows bedding, not gadgets.
   Sold count only breaks ties. Generic words are ignored. */
const RELATED_STOP = new Set(['the', 'and', 'for', 'with', 'piece', 'pieces', 'set', 'new', 'premium', 'stylish', 'combo']);
function nameTokens(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !RELATED_STOP.has(w));
}
function relatedScore(p: Product, main: ProductDetail): number {
  const mainToks = new Set(nameTokens(main.name_en || ''));
  let score = 0;
  for (const w of nameTokens(p.name_en || '')) if (mainToks.has(w)) score += 2;
  if (p.category?.slug && p.category.slug === main.category?.slug) score += 1;
  score += Math.min(2, Math.log10((p.sold || 0) + 1));
  return score;
}

export default function ProductPage() {
  const { slug } = useParams();
  const { t, pick, fmt, lang, setLang } = useLang();
  const { user } = useAuth();
  const cart = useCart();
  const wish = useWishlist();
  const { push } = useToast();
  const nav = useNavigate();
  const site = useSite();
  const dDhaka = site?.settings?.delivery_dhaka ?? 80;
  const dOutside = site?.settings?.delivery_outside ?? 130;
  const returnDays = site?.settings?.return_period_days ?? 7;

  const [p, setP] = useState<ProductDetail | null>(null);
  const [err, setErr] = useState(false);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [imgIdx, setImgIdx] = useState(0);
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const spec = specForSlug(p?.slug);
  // The Winter Warmth & Fit Guide only makes sense on clothing: garments
  // (spec kind) or hoodie/jacket products (e.g. the affiliate hoodie, which
  // has no spec row). Never on the book, sunscreen, watch or neckband.
  const isClothing = spec?.kind === 'garment' || /hoodie|jacket/i.test(`${p?.slug || ''} ${p?.name_en || ''}`);

  useEffect(() => {
    setP(null); setErr(false); setImgIdx(0); setQty(1);
    setReviews([]); setReviewMsg(null); setReviewComment(''); setReviewRating(5);
    api.get<ProductDetail>(`/api/products/${slug}`).then(d => {
      setP(d); pushRecent(d.slug);
      // Size must be chosen explicitly — never silently default it.
      // Other variants (e.g. Color) keep the old first-option default.
      setVariants(Object.fromEntries((d.variants || []).map(v => [v.name, v.name.toLowerCase() === 'size' ? '' : v.options[0]])));
      setSizeError(false);
      if (d.category) api.get<Product[]>(`/api/products?category=${d.category.slug}&limit=30`).then(r => setRelated(r.filter(x => x.id !== d.id).sort((a, b) => relatedScore(b, d) - relatedScore(a, d)).slice(0, 4))).catch(() => {});
      api.get<{ reviews: CustomerReview[] }>(`/api/products/${slug}/reviews`).then(r => setReviews(r.reviews || [])).catch(() => {});
    }).catch(() => setErr(true));
  }, [slug]);

  if (err) return <div className="container-app py-24 text-center"><p className="text-lg font-bold text-slate-600">{t('c.notFound')}</p><Link to="/products" className="link mt-3 inline-block">{t('c.back')}</Link></div>;
  if (!p) return <Spinner />;

  const isDirect = p.product_type === 'direct';
  const out = isDirect && (p.stock ?? 0) <= 0;
  const pct = p.affiliate_cashback_pct || site?.settings.affiliate_cashback_pct || 40;
  const images = p.images?.length ? p.images : [''];
  const cbPct = isDirect && p.cashback ? Math.round((p.cashback / p.price) * 100) : 0;
  const offPct = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;

  /* Size selection: real data only, from the product's variants. When a
     product has a Size variant the customer must pick one explicitly —
     no silent default — before Add to Cart / Buy Now will work. */
  const sizeVariant = (p.variants || []).find(v => v.name.toLowerCase() === 'size');
  const sizeName = sizeVariant ? sizeVariant.name : 'Size';
  /* Kids' products get the kids version of the fit guide (age sizes, no
     adult weight/size table). Detected from the category, the name, or
     age-style size options like 2-3Y. */
  const isKids = p.category?.slug === 'kids-baby'
    || /kid|baby|infant|child/i.test(`${p.slug} ${p.name_en}`)
    || (sizeVariant?.options || []).some(o => /\d+\s*-\s*\d+\s*Y/i.test(o));
  const sizeOptions = sizeVariant ? sizeVariant.options : [];
  const sizeNeeded = sizeOptions.length > 0;
  const sizeChosen = !sizeNeeded || !!variants[sizeName];

  const addToCart = (buyNow = false) => {
    if (!isDirect || out) return;
    if (sizeNeeded && !sizeChosen) {
      setSizeError(true);
      push(lang === 'bn' ? 'সাইজ সিলেক্ট করুন' : 'Please select a size');
      document.getElementById('size-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Never send an unchosen (empty) variant value to the cart/order.
    const cleanVariant = Object.fromEntries(Object.entries(variants).filter(([, v]) => v));
    cart.add({
      productId: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn,
      price: p.price, image: images[0], stock: p.stock || 0, cashback: p.cashback || 0,
      variant: cleanVariant, qty
    });
    if (buyNow) nav('/checkout');
    else push(lang === 'bn' ? 'কার্টে যোগ হয়েছে' : 'Added to cart');
  };

  const goPartner = () => {
    if (!user) {
      nav(`/login?next=${encodeURIComponent('/go/' + p.slug)}&reason=affiliate_login`);
      return;
    }
    setRedirecting(true);
    // Internal RibhLife tracking route — it records the click server-side then redirects.
    window.location.href = '/go/' + p.slug;
  };

  /* Copy / Share live on the detail page only (detail-page only), not on the
     product card. Direct products share their own page; affiliate products
     share /go/<slug> — the tracked outbound link (login gate + click
     logging unchanged). */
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
  const copyLink = async () => {
    push((await copyText(shareUrl)) ? t('c.copied') : t('c.copyFailed'));
  };
  const shareIt = async () => {
    const title = pick(p, 'name');
    if (navigator.share) {
      try { await navigator.share({ title, text: title, url: shareUrl }); return; } catch { return; }
    }
    push((await copyText(shareUrl)) ? t('c.copied') : t('c.copyFailed'));
  };

  return (
    <div className="container-app py-5 sm:py-7">
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-[12px] text-slate-400" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-700">{t('nav.home')}</Link><span>/</span>
        {p.category && <><Link to={`/category/${p.category.slug}`} className="hover:text-brand-700">{pick(p.category, 'name')}</Link><span>/</span></>}
        <span className="line-2 font-medium text-slate-600">{pick(p, 'name')}</span>
      </nav>

      {/* ── Hero card: gallery + buy box, one signature RibhLife card ── */}
      <div className="overflow-hidden rounded-[1.75rem] bg-white shadow-lift ring-1 ring-slate-100">
        {/* Signature brand accent: deep forest → emerald → gold */}
        <div className="h-1.5 bg-gradient-to-r from-forest-950 via-emerald-600 to-amber-400" />
        <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-2 lg:gap-10 lg:p-8">

          {/* gallery */}
          <div>
            <div className="relative overflow-hidden rounded-[1.25rem] bg-slate-50 ring-1 ring-slate-100">
              <ImageWithFallback src={images[imgIdx]} alt={pick(p, 'name')} className="aspect-square w-full object-cover" />
              <div className="absolute left-3 top-3"><TypeBadge type={p.product_type} /></div>
              {/* Photo provenance: badge only for real uploaded photos; no badge otherwise */}
              {(() => {
                const first = images[imgIdx] || '';
                const isActual = p.media_source_label === 'actual' || first.startsWith('/media/') || first.startsWith('/uploads/');
                if (!isActual) return null;
                return (
                  <div className="absolute bottom-3 left-3">
                    <span className="chip bg-emerald-600 text-white shadow-md">
                      {lang === 'bn' ? '📷 আসল পণ্যের ছবি' : '📷 Actual product photo'}
                    </span>
                  </div>
                );
              })()}
              {images.length > 1 && (
                <div className="absolute bottom-3 right-3">
                  <span className="chip bg-slate-900/70 text-white backdrop-blur">{imgIdx + 1} / {images.length}</span>
                </div>
              )}
              <button onClick={() => { const added = wish.toggle(p.id); push(added ? (lang === 'bn' ? 'উইশলিস্টে যোগ' : 'Added to wishlist') : (lang === 'bn' ? 'সরানো হয়েছে' : 'Removed'), 'info'); }}
                className={`absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/95 shadow-md ring-1 ring-slate-100 ${wish.has(p.id) ? 'text-red-500' : 'text-slate-400'}`}
                aria-label={t('nav.wishlist')}>
                <Heart size={18} fill={wish.has(p.id) ? 'currentColor' : 'none'} />
              </button>
            </div>
            {images.length > 1 && (
              <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
                {images.map((im, i) => (
                  <button key={i} onClick={() => setImgIdx(i)} className={`h-[68px] w-[68px] shrink-0 overflow-hidden rounded-xl ${i === imgIdx ? 'ring-2 ring-forest-700 ring-offset-2 ring-offset-white' : 'ring-1 ring-slate-200'}`}>
                    <ImageWithFallback src={im} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* info */}
          <div className="min-w-0">
            {p.category && (
              <Link to={`/category/${p.category.slug}`} className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest-700 hover:text-forest-800">
                {pick(p.category, 'name')}
              </Link>
            )}
            <h1 className="mt-1.5 text-[22px] font-extrabold leading-snug tracking-tight text-slate-900 sm:text-[28px] sm:leading-[1.3]">{pick(p, 'name')}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-slate-500">
              {/* The schema defaults rating to 4.5, so a 0-sold product would
                  show a fake "4.5 · 0 বিক্রি". Hide the rating until the
                  product has actually sold; show "no reviews yet" instead. */}
              {(p.sold ?? 0) > 0 ? (
                <>
                  <span className="flex items-center gap-1"><Star size={13} className="fill-amber-400 text-amber-400" /><b className="text-slate-700">{p.rating?.toFixed(1)}</b></span>
                  <span>{p.sold} {t('c.reviews')}</span>
                </>
              ) : (
                <span className="text-slate-400">{t('c.noReviewsYet')}</span>
              )}
              {isDirect ? (
                <span className={`chip ${out ? 'bg-red-50 text-red-600 ring-1 ring-inset ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'}`}>{out ? t('c.outStock') : t('c.inStock')}</span>
              ) : (
                <StatusChip status="pending_verification" label={lang === 'bn' ? 'ম্যানুয়াল যাচাই' : 'Manual verification'} />
              )}
            </div>

            {/* Price + signature cashback reward band */}
            <div className="mt-5 overflow-hidden rounded-2xl ring-1 ring-emerald-100">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 bg-white px-4 pt-4 sm:px-5">
                <span className="text-[32px] font-extrabold leading-none tracking-tight text-forest-950 sm:text-4xl">{fmt(p.price)}</span>
                {p.old_price && p.old_price > p.price && (
                  <>
                    <span className="font-baloo text-base font-semibold text-slate-400 line-through decoration-1">{fmt(p.old_price)}</span>
                    <span className="chip bg-accent-500 text-white">−{offPct}%</span>
                  </>
                )}
              </div>
              {isDirect && !!p.cashback ? (
                <div className="mt-3.5 bg-gradient-to-br from-forest-950 via-forest-900 to-emerald-800 px-4 py-3.5 text-white sm:px-5">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-300 text-forest-950 shadow-md">
                      <Wallet size={20} strokeWidth={2.25} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-emerald-200/90">
                        {lang === 'bn' ? 'এই অর্ডারে আপনার ক্যাশব্যাক' : 'Your cashback on this order'}
                      </p>
                      <p className="mt-0.5 text-[19px] font-extrabold leading-tight text-amber-300">
                        {fmt(p.cashback)} <span className="text-[13px] font-bold text-amber-200/90">({cbPct}%)</span>
                      </p>
                    </div>
                    <span className="hidden shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-300 ring-1 ring-amber-300/50 sm:inline-block">
                      Profit in Every Step
                    </span>
                  </div>
                  <p className="mt-2.5 text-[11.5px] leading-relaxed text-emerald-100/85">
                    {t('p.cashbackDirect', { n: fmt(p.cashback).replace('৳', ''), pct: cbPct.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US') })}
                  </p>
                </div>
              ) : !isDirect ? (
                <div className="mt-3.5 bg-gradient-to-br from-forest-950 via-forest-900 to-emerald-800 px-4 py-3.5 text-white sm:px-5">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-300 text-forest-950 shadow-md">
                      <ExternalLink size={19} strokeWidth={2.25} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-emerald-200/90">
                        {lang === 'bn' ? `পার্টনার ডিল · ${p.merchant}` : `Partner deal · ${p.merchant}`}
                      </p>
                      <p className="mt-0.5 text-[15px] font-extrabold leading-tight text-amber-300">
                        {lang === 'bn' ? `যোগ্য কমিশনের সর্বোচ্চ ${pct}% ক্যাশব্যাক` : `Up to ${pct}% of commission back`}
                      </p>
                    </div>
                    <span className="hidden shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-300 ring-1 ring-amber-300/50 sm:inline-block">
                      Profit in Every Step
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Buying happens in the order box at the bottom of the page,
                after the customer has read everything — not up here. */}

            {/* Affiliate products keep their merchant button up here; direct
                products are bought from the order box at the bottom of the
                page, after the customer has read everything. */}
            {!isDirect && (
              <div className="mt-6 space-y-3">
                <div className="rounded-2xl border border-accent-200 bg-accent-50 p-4 text-[12px] leading-relaxed text-accent-800">
                  <p className="flex items-start gap-1.5 font-semibold">
                    <ExternalLink size={14} className="mt-0.5 shrink-0" />
                    {t('p.affiliateNotice', { m: p.merchant || 'FabriLife' })}
                  </p>
                  <p className="mt-1.5 text-[11px] opacity-80">{t('p.priceNote')}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                    {lang === 'bn' ? 'এই বাটনে যা হবে' : 'What this button does'}
                  </p>
                  <ul className="space-y-1 text-[11.5px] leading-snug text-slate-600">
                    <li className="flex gap-1.5">
                      <span className="mt-[3px] h-1 w-1 shrink-0 rounded-full bg-accent-500" />
                      {lang === 'bn'
                        ? `আপনি রিবহলাইফ ছেড়ে ${p.merchant || 'FabriLife'}-এর ওয়েবসাইটে যাবেন — কেনাকাটা সেখানেই শেষ হবে।`
                        : `You leave RibhLife and go to the ${p.merchant || 'FabriLife'} website — the purchase happens there, not here.`}
                    </li>
                    <li className="flex gap-1.5">
                      <span className="mt-[3px] h-1 w-1 shrink-0 rounded-full bg-accent-500" />
                      {lang === 'bn'
                        ? 'রিবহলাইফ আপনার ক্লিক রেকর্ড করে, তারপর ক্যাশব্যাকের জন্য আলাদা সময়সূচি প্রযোজ্য।'
                        : 'RibhLife records your click; cashback then follows a different timeline.'}
                    </li>
                  </ul>
                </div>

                {/* Price-check card */}
                <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4 text-[12px]">
                  <p className="font-extrabold text-sky-900">
                    {lang === 'bn' ? '✓ RibhLife স্যানিটি-চেক' : '✓ RibhLife Sanity-Check'}
                  </p>
                  <div className="mt-1.5 space-y-1 text-slate-700">
                    <p>
                      <span className="font-semibold">{lang === 'bn' ? 'চেক করা দাম:' : 'Checked price:'}</span>{' '}
                      {fmt(p.checked_price_bdt || p.price)}
                      {p.checked_date ? ` (${p.checked_date})` : ''}
                    </p>
                    {p.deal_note && (
                      <p><span className="font-semibold">{lang === 'bn' ? 'নোট:' : 'Deal note:'}</span> {p.deal_note}</p>
                    )}
                    <p className="text-[11px] font-semibold text-sky-800">
                      {lang === 'bn'
                        ? '⚡ একই সেশনে চেকআউট সম্পন্ন করুন যাতে অ্যাফিলিয়েট ট্র্যাকিং সঠিকভাবে কাজ করে।'
                        : '⚡ Complete checkout in the same browser session so affiliate tracking registers.'}
                    </p>
                  </div>
                </div>

                <button onClick={goPartner} disabled={redirecting}
                  className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-accent-500 px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-accent-600 disabled:opacity-60">
                  <ExternalLink size={16} className="shrink-0" /> {redirecting ? t('c.loading') : (lang === 'bn' ? `${p.merchant || 'FabriLife'}-এ যান` : `Continue to ${p.merchant || 'FabriLife'}`)}
                </button>
                <p className="text-center text-[10.5px] font-semibold text-accent-700">
                  {lang === 'bn' ? '↗ আপনি রিবহলাইফ থেকে বেরিয়ে যাবেন' : '↗ Opens the merchant site — you are leaving RibhLife'}
                </p>
                {!user && (
                  <p className="text-center text-[11px] font-semibold text-slate-500">🔒 {t('p.loginToEarn')}</p>
                )}
                <div className="rounded-2xl bg-slate-50 p-3.5 text-[11px] leading-relaxed text-slate-500">
                  <b className="text-slate-700">{t('p.cashbackInfo')}:</b> {t('p.cashbackAffiliate', { pct })}
                </div>
              </div>
            )}

            {/* Copy / Share — detail page only (detail-page only) */}
            <div className="mt-4 flex gap-2.5">
              <button
                onClick={copyLink}
                className="flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-slate-200 bg-white py-3 text-[12.5px] font-extrabold text-slate-600 transition hover:bg-slate-50 hover:text-forest-800"
              >
                <Link2 size={14} className="shrink-0" /> {t('c.copyLink')}
              </button>
              <button
                onClick={shareIt}
                className="flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-slate-200 bg-white py-3 text-[12.5px] font-extrabold text-slate-600 transition hover:bg-slate-50 hover:text-forest-800"
              >
                <Share2 size={14} className="shrink-0" /> {t('c.share')}
              </button>
            </div>

            {/* Delivery & returns — one tidy card */}
            <div className="mt-5 rounded-2xl bg-slate-50/80 p-4 ring-1 ring-slate-100">
              <p className="flex items-center gap-2 text-[13px] font-extrabold text-slate-900">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-forest-900 text-white"><Truck size={14} /></span>
                {lang === 'bn' ? 'ডেলিভারি ও রিটার্ন' : 'Delivery & Returns'}
              </p>
              {isDirect ? (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-100">
                      <p className="text-[11px] font-semibold text-slate-500">{lang === 'bn' ? 'ঢাকায়' : 'Inside Dhaka'}</p>
                      <p className="text-[15px] font-extrabold text-forest-900">{fmt(dDhaka)}</p>
                    </div>
                    <div className="rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-100">
                      <p className="text-[11px] font-semibold text-slate-500">{lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka'}</p>
                      <p className="text-[15px] font-extrabold text-forest-900">{fmt(dOutside)}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2 text-[12px] leading-relaxed text-slate-600">
                    <p className="flex items-start gap-2">
                      <Clock size={15} className="mt-0.5 shrink-0 text-forest-700" />
                      <span>
                        {/* The product's own delivery info when the admin set one
                            (e.g. 2–4 days Dhaka / 3–6 outside); otherwise the
                            same standard promise, so the page can never disagree
                            with the API field again. */}
                        {pick(p, 'delivery_info')
                          ? pick(p, 'delivery_info')
                          : (lang === 'bn'
                            ? 'ডেলিভারি সময় (আনুমানিক): ঢাকায় ২–৪ কর্মদিবস, বাইরে ৩–৬ কর্মদিবস'
                            : 'Delivery time (estimated): 2–4 working days in Dhaka, 3–6 working days outside Dhaka')}
                      </span>
                    </p>
                    <p className="flex items-start gap-2">
                      <RotateCcw size={15} className="mt-0.5 shrink-0 text-forest-700" />
                      <span>
                        {lang === 'bn'
                          ? `${returnDays} দিনের রিটার্ন/এক্সচেঞ্জ — পণ্য ক্ষতিগ্রস্ত, ত্রুটিপূর্ণ বা ভুল হলে। ক্যাশব্যাক ওই সময় শেষে নিশ্চিত হয়।`
                          : `${returnDays}-day return or exchange if the item arrives damaged, defective or wrong. Cashback confirms after that window.`}
                      </span>
                    </p>
                    <p className="flex items-center gap-2"><ShieldCheck size={15} className="shrink-0 text-forest-700" /> {t('p.secureCheckout')}</p>
                  </div>
                </>
              ) : (
                <div className="mt-3 space-y-2 text-[12px] text-slate-600">
                  <p className="flex items-center gap-2"><Truck size={15} className="shrink-0 text-accent-500" /> {lang === 'bn' ? 'ডেলিভারি ও রিটার্ন মার্চেন্ট পরিচালনা করে' : 'Delivery & returns are handled by the merchant'}</p>
                  <p className="flex items-center gap-2"><ShieldCheck size={15} className="shrink-0 text-accent-500" /> {lang === 'bn' ? 'আপনার ক্লিক রিবহলাইফে রেকর্ড হয়' : 'Your click is recorded on RibhLife'}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* size chart / dimensions */}
      {spec && (
        <div className="mt-8 rounded-[1.5rem] bg-white p-5 shadow-card ring-1 ring-slate-100 sm:p-6">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest-700">
            {lang === 'bn' ? 'মাপ' : 'Measurements'}
          </p>
          <h2 className="mt-1 text-lg font-extrabold tracking-tight text-slate-900">
            {spec.kind === 'garment'
              ? (lang === 'bn' ? 'সাইজ চার্ট (ইঞ্চি)' : 'Size chart (inches)')
              : (lang === 'bn' ? 'মাপ ও বিবরণ' : 'Dimensions & details')}
          </h2>
          <div className="mt-2 h-1 w-10 rounded-full bg-gradient-to-r from-forest-700 to-amber-400" />
          <p className="mb-3 mt-3 text-[11.5px] text-slate-400">
            {spec.kind === 'garment'
              ? (lang === 'bn' ? 'চেস্ট = বগল থেকে বগল (সমতল), লেংথ = কাঁধ থেকে নিচ পর্যন্ত' : 'Chest = armpit to armpit (flat), Length = shoulder to hem')
              : (lang === 'bn' ? 'নিচের মাপগুলো এই পণ্যের জন্য প্রযোজ্য' : 'Measurements below apply to this item')}
          </p>

          {spec.kind === 'garment' && spec.sizes ? (
            <div className="table-wrap border-0 shadow-none">
              <table className="table min-w-[380px]">
                <thead>
                  <tr>
                    <th>{lang === 'bn' ? 'সাইজ' : 'Size'}</th>
                    <th>{lang === 'bn' ? 'চেস্ট' : 'Chest'}</th>
                    <th>{lang === 'bn' ? 'লেংথ' : 'Length'}</th>
                    <th>{lang === 'bn' ? 'নোট' : 'Note'}</th>
                  </tr>
                </thead>
                <tbody>
                  {spec.sizes.map(r => (
                    <tr key={r.size}>
                      <td className="font-extrabold text-slate-800">{r.size}</td>
                      <td>{r.chest}&#8243;</td>
                      <td>{r.length}&#8243;</td>
                      <td className="text-[11.5px] text-slate-500">{r.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <dl className="grid gap-1.5 sm:grid-cols-2">
              {(spec.dims || []).map(d => (
                <div key={d.label} className="rounded-xl bg-slate-50 px-3 py-2">
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{d.label}</dt>
                  <dd className="text-[12px] font-semibold text-slate-700">{d.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {(spec.fitNote_en || spec.fitNote_bn) && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-800">
              {lang === 'bn' ? spec.fitNote_bn : spec.fitNote_en}
            </p>
          )}
        </div>
      )}

      {/* description */}
      <div className="mt-8 rounded-[1.5rem] bg-white p-5 shadow-card ring-1 ring-slate-100 sm:p-6">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest-700">
          {lang === 'bn' ? 'পণ্য সম্পর্কে' : 'About this product'}
        </p>
        <h2 className="mt-1 text-lg font-extrabold tracking-tight text-slate-900">{t('c.description')}</h2>
        <div className="mt-2 h-1 w-10 rounded-full bg-gradient-to-r from-forest-700 to-amber-400" />
        <p className="mt-3 text-[14px] leading-[1.9] text-slate-600">{pick(p, 'desc') || (lang === 'bn' ? 'বিবরণ শীঘ্রই আসছে।' : 'Description coming soon.')}</p>
        {!isDirect && (
          <p className="mt-3 rounded-lg bg-slate-50 p-3 text-[11.5px] leading-relaxed text-slate-500">
            {lang === 'bn' ? site?.settings.affiliate_disclosure_bn : site?.settings.affiliate_disclosure_en}
          </p>
        )}
      </div>

      {/* Cashback calculator & Winter Fit Guide */}
      <div className="mt-8">
        <CashbackCalculator
          itemPrice={Number(p.price || 0)}
          deliveryCharge={dDhaka}
          deliveryOutside={dOutside}
          estimatedCashback={Number(p.cashback || p.est_commission || 0)}
          currentAvailable={user?.wallet?.available || 0}
          affiliate={!isDirect}
          affiliatePct={pct}
          merchant={p.merchant || 'FabriLife'}
        />
      </div>
      {isClothing && (
        <div className="mt-5">
          <WinterFitGuide kids={isKids} />
        </div>
      )}

      {/* ── Order box: the ONLY place to buy on this page. It sits after the
          photo, price, size chart, description and estimator, and ABOVE the
          reviews, so the customer reads the key details first, confirms,
          and then orders. ── */}
      {isDirect && (
        <div className="mt-8 overflow-hidden rounded-[1.5rem] bg-white shadow-card ring-1 ring-slate-100">
          <div className="h-1.5 bg-gradient-to-r from-forest-950 via-emerald-600 to-amber-400" />
          <div className="p-5 sm:p-6">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest-700">
              {lang === 'bn' ? 'অর্ডার করুন' : 'Place your order'}
            </p>
            <h2 className="mt-1 text-lg font-extrabold tracking-tight text-slate-900">
              {lang === 'bn' ? 'যাচাই করে অর্ডার করুন' : 'Confirm & order'}
            </h2>
            <div className="mt-2 h-1 w-10 rounded-full bg-gradient-to-r from-forest-700 to-amber-400" />
            {/* price recap */}
            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-[26px] font-extrabold leading-none tracking-tight text-forest-950">{fmt(p.price * qty)}</span>
              {!!p.cashback && (
                <span className="text-[12.5px] font-bold text-emerald-700">
                  {lang === 'bn' ? `ক্যাশব্যাকের পর ${fmt(Math.max(0, p.price * qty - p.cashback * qty))}` : `${fmt(Math.max(0, p.price * qty - p.cashback * qty))} after cashback`}
                </span>
              )}
              {out && (
                <span className="chip bg-red-50 text-red-600 ring-1 ring-inset ring-red-200">{t('c.outStock')}</span>
              )}
            </div>
            {/* size selector — only when the product really has sizes */}
            {sizeNeeded && (
              <div id="size-picker" className="mt-5">
                <p className="label">
                  {lang === 'bn' ? 'সাইজ' : 'Size'} <span className="text-red-600">*</span>
                  <span className="ml-2 text-[11px] font-semibold text-slate-400">
                    {lang === 'bn' ? 'সাইজ সিলেক্ট করা আবশ্যক' : 'Required — please choose'}
                  </span>
                </p>
                <div className={`flex flex-wrap gap-2 rounded-2xl p-1 ${sizeError ? 'ring-2 ring-red-400' : ''}`}>
                  {sizeOptions.map(o => (
                    <button key={o} onClick={() => { setVariants(x => ({ ...x, [sizeName]: o })); setSizeError(false); }}
                      className={`rounded-full border px-4 py-2 text-[12.5px] font-bold transition ${variants[sizeName] === o ? 'border-forest-900 bg-forest-900 text-white shadow-md' : 'border-slate-200 bg-white text-slate-600 hover:border-forest-700 hover:text-forest-800'}`}>
                      {o}
                    </button>
                  ))}
                </div>
                {sizeError && (
                  <p className="mt-2 text-[12px] font-bold text-red-600">
                    {lang === 'bn' ? 'অর্ডার করার আগে সাইজ সিলেক্ট করুন' : 'Please select a size before ordering'}
                  </p>
                )}
              </div>
            )}
            {/* other variants (e.g. Color) — first option pre-selected as before */}
            {(p.variants || []).filter(v => v.name.toLowerCase() !== 'size').map(v => (
              <div key={v.name} className="mt-5">
                <p className="label">{v.name}</p>
                <div className="flex flex-wrap gap-2">
                  {v.options.map(o => (
                    <button key={o} onClick={() => setVariants(x => ({ ...x, [v.name]: o }))}
                      className={`rounded-full border px-4 py-2 text-[12.5px] font-bold transition ${variants[v.name] === o ? 'border-forest-900 bg-forest-900 text-white shadow-md' : 'border-slate-200 bg-white text-slate-600 hover:border-forest-700 hover:text-forest-800'}`}>
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {/* quantity */}
            <div className="mt-5 flex items-center gap-3">
              <p className="text-[12px] font-extrabold uppercase tracking-wide text-slate-500">
                {lang === 'bn' ? 'পরিমাণ' : 'Quantity'}
              </p>
              <div className="flex items-center rounded-full border border-slate-200 bg-white shadow-sm">
                <button onClick={() => setQty(q => Math.max(1, q - 1))} className="px-3.5 py-2.5 text-slate-500 hover:text-forest-800" aria-label="Decrease"><Minus size={15} /></button>
                <span className="w-8 text-center text-sm font-extrabold text-slate-900">{qty}</span>
                <button onClick={() => setQty(q => Math.min(p.stock || 1, q + 1))} className="px-3.5 py-2.5 text-slate-500 hover:text-forest-800" aria-label="Increase"><Plus size={15} /></button>
              </div>
            </div>
            {/* Buttons never wrap: each takes half the row, one line, no wrap. */}
            <div className="mt-3.5 flex gap-2.5">
              <button onClick={() => addToCart(false)} disabled={out}
                className="flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-forest-900 bg-white px-2 py-3 text-[13px] font-extrabold text-forest-900 shadow-sm transition hover:bg-forest-50 disabled:opacity-40 sm:text-sm">
                <ShoppingCart size={15} className="shrink-0" /> {t('c.addToCart')}
              </button>
              <button onClick={() => addToCart(true)} disabled={out}
                className="flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-forest-900 px-2 py-3 text-[13px] font-extrabold text-white shadow-lift transition hover:bg-forest-800 disabled:opacity-40 sm:text-sm">
                {t('c.buyNow')}
              </button>
            </div>
            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11.5px] font-bold text-emerald-700">
              <ShieldCheck size={13} className="shrink-0" />
              {lang === 'bn' ? 'ক্যাশ অন ডেলিভারি উপলব্ধ — আগে কিছুই দিতে হবে না' : 'Cash on Delivery available — pay nothing in advance'}
            </p>
          </div>
        </div>
      )}

      {/* reviews — real verified-purchase reviews, never fake ones */}
      <div className="mt-8">
        <ReviewsSection reviews={reviews} />
        <div className="mt-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
          <p className="text-[14px] font-extrabold text-forest-900">
            {lang === 'bn' ? 'আপনার রিভিউ দিন' : 'Write your review'}
          </p>
          {user ? (
            <>
              <p className="mt-1 text-[12px] text-slate-500">
                {lang === 'bn'
                  ? 'শুধুমাত্র ডেলিভারি হওয়া অর্ডারের ক্রেতারা রিভিউ দিতে পারেন।'
                  : 'Only customers with a delivered order for this product can review it.'}
              </p>
              <div className="mt-3 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" onClick={() => setReviewRating(n)} aria-label={`${n} star`} className="p-0.5">
                    <Star size={22} className={n <= reviewRating ? 'text-amber-400' : 'text-slate-300'} fill={n <= reviewRating ? 'currentColor' : 'none'} />
                  </button>
                ))}
                <span className="ml-2 text-[12.5px] font-bold text-slate-600">{reviewRating}/5</span>
              </div>
              <textarea
                value={reviewComment}
                onChange={e => setReviewComment(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder={lang === 'bn' ? 'পণ্যটি কেমন লেগেছে লিখুন…' : 'How was the product?'}
                className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-forest-600"
              />
              {reviewMsg && (
                <p className={`mt-2 rounded-lg px-3 py-2 text-[12px] font-semibold ${reviewMsg.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{reviewMsg.text}</p>
              )}
              <button
                type="button"
                disabled={reviewBusy}
                onClick={async () => {
                  setReviewMsg(null); setReviewBusy(true);
                  try {
                    const r = await api.post<{ review: CustomerReview }>('/api/reviews', { slug, rating: reviewRating, comment: reviewComment });
                    setReviews(prev => [r.review, ...prev.filter(x => x.id !== r.review.id)]);
                    setReviewComment('');
                    setReviewMsg({ type: 'ok', text: lang === 'bn' ? 'ধন্যবাদ! আপনার রিভিউ প্রকাশিত হয়েছে।' : 'Thank you! Your review is published.' });
                  } catch (e: any) {
                    setReviewMsg({ type: 'err', text: e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error') });
                  } finally { setReviewBusy(false); }
                }}
                className="mt-3 rounded-xl bg-forest-900 px-5 py-2.5 text-[12.5px] font-bold text-white hover:bg-forest-800 disabled:opacity-60"
              >
                {reviewBusy ? t('c.loading') : (lang === 'bn' ? 'রিভিউ জমা দিন' : 'Submit review')}
              </button>
            </>
          ) : (
            <p className="mt-1 text-[12.5px] text-slate-500">
              {lang === 'bn' ? 'রিভিউ দিতে ' : 'Please '}
              <Link to={`/login?next=${encodeURIComponent(`/product/${slug}`)}`} className="font-bold text-brand-700 hover:underline">{lang === 'bn' ? 'লগইন করুন' : 'log in'}</Link>
              {lang === 'bn' ? ' — ডেলিভারি হওয়া অর্ডারের পর এখানেই রিভিউ দিতে পারবেন।' : ' to review — after your order is delivered you can review it here.'}
            </p>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-8">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest-700">
            {lang === 'bn' ? 'আপনার জন্য আরও' : 'More for you'}
          </p>
          <h2 className="section-title mt-1">{t('p.relatedProducts')}</h2>
          <div className="mt-2 h-1 w-10 rounded-full bg-gradient-to-r from-forest-700 to-amber-400" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {related.map(r => <ProductCard key={r.id} p={r} />)}
          </div>
        </div>
      )}

    </div>
  );
}
