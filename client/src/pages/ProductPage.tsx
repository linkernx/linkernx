import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Clock, ExternalLink, Heart, Link2, Minus, Plus, RotateCcw, Share2, ShieldCheck, ShoppingCart, Star, Store, Truck, Wallet
} from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { useAuth, useCart, useToast, useWishlist, pushRecent } from '../lib/store';
import { ImageWithFallback, Price, Spinner, StatusChip, TypeBadge } from '../components/ui';
import ProductCard, { Product } from '../components/ProductCard';
import { useSite } from '../lib/site';
import { specForSlug } from '../lib/specs';
import CashbackCalculator from '../components/CashbackCalculator';
import ResellerCalculator from '../components/ResellerCalculator';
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
  const [imgIdx, setImgIdx] = useState(0);
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [related, setRelated] = useState<Product[]>([]);
  const [redirecting, setRedirecting] = useState(false);
  const spec = specForSlug(p?.slug);
  // The Winter Warmth & Fit Guide only makes sense on clothing: garments
  // (spec kind) or hoodie/jacket products (e.g. the affiliate hoodie, which
  // has no spec row). Never on the book, sunscreen, watch or neckband.
  const isClothing = spec?.kind === 'garment' || /hoodie|jacket/i.test(`${p?.slug || ''} ${p?.name_en || ''}`);

  useEffect(() => {
    setP(null); setErr(false); setImgIdx(0); setQty(1);
    api.get<ProductDetail>(`/api/products/${slug}`).then(d => {
      setP(d); pushRecent(d.slug);
      setVariants(Object.fromEntries((d.variants || []).map(v => [v.name, v.options[0]])));
      if (d.category) api.get<Product[]>(`/api/products?category=${d.category.slug}&limit=6`).then(r => setRelated(r.filter(x => x.id !== d.id).slice(0, 4))).catch(() => {});
    }).catch(() => setErr(true));
  }, [slug]);

  if (err) return <div className="container-app py-24 text-center"><p className="text-lg font-bold text-slate-600">{t('c.notFound')}</p><Link to="/products" className="link mt-3 inline-block">{t('c.back')}</Link></div>;
  if (!p) return <Spinner />;

  const isDirect = p.product_type === 'direct';
  const out = isDirect && (p.stock ?? 0) <= 0;
  const pct = p.affiliate_cashback_pct || site?.settings.affiliate_cashback_pct || 40;
  const images = p.images?.length ? p.images : [''];

  const addToCart = (buyNow = false) => {
    if (!isDirect || out) return;
    cart.add({
      productId: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn,
      price: p.price, image: images[0], stock: p.stock || 0, cashback: p.cashback || 0,
      variant: variants, qty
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

  /* Copy / Share live on the detail page only (Daraz-style), not on the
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
    <div className="container-app py-5">
      <nav className="mb-3 flex flex-wrap items-center gap-1.5 text-[12px] text-slate-400" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-700">{t('nav.home')}</Link><span>/</span>
        {p.category && <><Link to={`/category/${p.category.slug}`} className="hover:text-brand-700">{pick(p.category, 'name')}</Link><span>/</span></>}
        <span className="line-2 font-medium text-slate-600">{pick(p, 'name')}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* gallery */}
        <div>
          <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-slate-50">
            <ImageWithFallback src={images[imgIdx]} alt={pick(p, 'name')} className="aspect-square w-full object-cover" />
            <div className="absolute left-3 top-3"><TypeBadge type={p.product_type} /></div>
            {/* Photo provenance: real uploaded photos vs supplier images */}
            {(() => {
              const first = images[imgIdx] || '';
              const isActual = p.media_source_label === 'actual' || first.startsWith('/media/') || first.startsWith('/uploads/');
              return (
                <div className="absolute bottom-3 left-3">
                  <span className={`chip ${isActual ? 'bg-emerald-600 text-white' : 'bg-white/90 text-slate-600'}`}>
                    {isActual
                      ? (lang === 'bn' ? '📷 আসল পণ্যের ছবি' : '📷 Actual product photo')
                      : (lang === 'bn' ? 'সাপ্লায়ারের ছবি' : 'Supplier image')}
                  </span>
                </div>
              );
            })()}
            <button onClick={() => { const added = wish.toggle(p.id); push(added ? (lang === 'bn' ? 'উইশলিস্টে যোগ' : 'Added to wishlist') : (lang === 'bn' ? 'সরানো হয়েছে' : 'Removed'), 'info'); }}
              className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white shadow-card ${wish.has(p.id) ? 'text-red-500' : 'text-slate-400'}`}
              aria-label={t('nav.wishlist')}>
              <Heart size={17} fill={wish.has(p.id) ? 'currentColor' : 'none'} />
            </button>
          </div>
          {images.length > 1 && (
            <div className="mt-2 flex gap-2">
              {images.map((im, i) => (
                <button key={i} onClick={() => setImgIdx(i)} className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${i === imgIdx ? 'border-brand-600' : 'border-transparent'}`}>
                  <ImageWithFallback src={im} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* info */}
        <div>
          <h1 className="text-xl font-extrabold leading-snug text-slate-900 sm:text-2xl">{pick(p, 'name')}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12px] text-slate-500">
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
              <span className={`chip ${out ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>{out ? t('c.outStock') : t('c.inStock')}</span>
            ) : (
              <StatusChip status="pending_verification" label={lang === 'bn' ? 'ম্যানুয়াল যাচাই' : 'Manual verification'} />
            )}
          </div>

          <div className="mt-4 rounded-2xl border border-slate-100 bg-gradient-to-br from-white to-emerald-50/40 p-4">
            <Price value={p.price} old={p.old_price} size="lg" />
            {isDirect && !!p.cashback && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
                <Wallet size={14} /> {t('p.cashbackDirect', { n: fmt(p.cashback).replace('৳', ''), pct: Math.round((p.cashback / p.price) * 100).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US') })}
              </p>
            )}
            {!isDirect && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-slate-500">
                <ExternalLink size={13} className="text-accent-500" />
                {lang === 'bn' ? `মার্চেন্ট: ${p.merchant}` : `Merchant: ${p.merchant}`} · {lang === 'bn' ? `যোগ্য কমিশনের সর্বোচ্চ ${pct}% ক্যাশব্যাক` : `Up to ${pct}% of commission back`}
              </p>
            )}
          </div>

          {/* variants */}
          {isDirect && (p.variants || []).map(v => (
            <div key={v.name} className="mt-4">
              <p className="label">{v.name}</p>
              <div className="flex flex-wrap gap-1.5">
                {v.options.map(o => (
                  <button key={o} onClick={() => setVariants(x => ({ ...x, [v.name]: o }))}
                    className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition ${variants[v.name] === o ? 'border-forest-900 bg-forest-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'}`}>
                    {o}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {/* quantity + actions */}
          {isDirect ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-xl border border-slate-200">
                <button onClick={() => setQty(q => Math.max(1, q - 1))} className="px-3 py-2.5 text-slate-500 hover:bg-slate-50" aria-label="Decrease"><Minus size={14} /></button>
                <span className="w-9 text-center text-sm font-bold">{qty}</span>
                <button onClick={() => setQty(q => Math.min(p.stock || 1, q + 1))} className="px-3 py-2.5 text-slate-500 hover:bg-slate-50" aria-label="Increase"><Plus size={14} /></button>
              </div>
              <button onClick={() => addToCart(false)} disabled={out}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-forest-900 px-5 py-2.5 text-sm font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-40 sm:flex-none">
                <ShoppingCart size={16} /> {t('c.addToCart')}
              </button>
              <button onClick={() => addToCart(true)} disabled={out}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-forest-900 px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-forest-800 disabled:opacity-40 sm:flex-none">
                {t('c.buyNow')}
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <div className="rounded-xl border border-accent-200 bg-accent-50 p-3.5 text-[12px] leading-relaxed text-accent-800">
                <p className="flex items-start gap-1.5 font-semibold">
                  <ExternalLink size={14} className="mt-0.5 shrink-0" />
                  {t('p.affiliateNotice', { m: p.merchant || 'Daraz' })}
                </p>
                <p className="mt-1.5 text-[11px] opacity-80">{t('p.priceNote')}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                  {lang === 'bn' ? 'এই বাটনে যা হবে' : 'What this button does'}
                </p>
                <ul className="space-y-1 text-[11.5px] leading-snug text-slate-600">
                  <li className="flex gap-1.5">
                    <span className="mt-[3px] h-1 w-1 shrink-0 rounded-full bg-accent-500" />
                    {lang === 'bn'
                      ? `আপনি রিবহলাইফ ছেড়ে ${p.merchant || 'Daraz'}-এর ওয়েবসাইটে যাবেন — কেনাকাটা সেখানেই শেষ হবে।`
                      : `You leave RibhLife and go to the ${p.merchant || 'Daraz'} website — the purchase happens there, not here.`}
                  </li>
                  <li className="flex gap-1.5">
                    <span className="mt-[3px] h-1 w-1 shrink-0 rounded-full bg-accent-500" />
                    {lang === 'bn'
                      ? 'রিবহলাইফ আপনার ক্লিক রেকর্ড করে, তারপর ক্যাশব্যাকের জন্য আলাদা সময়সূচি প্রযোজ্য।'
                      : 'RibhLife records your click; cashback then follows a different timeline.'}
                  </li>
                </ul>
              </div>

              {/* Daraz Sanity-Check Card */}
              <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5 text-[12px]">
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
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent-500 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-accent-600 disabled:opacity-60">
                <ExternalLink size={16} /> {redirecting ? t('c.loading') : (lang === 'bn' ? `${p.merchant || 'Daraz'}-এ যান` : `Continue to ${p.merchant || 'Daraz'}`)}
              </button>
              <p className="text-center text-[10.5px] font-semibold text-accent-700">
                {lang === 'bn' ? '↗ আপনি রিবহলাইফ থেকে বেরিয়ে যাবেন' : '↗ Opens the merchant site — you are leaving RibhLife'}
              </p>
              {!user && (
                <p className="text-center text-[11px] font-semibold text-slate-500">🔒 {t('p.loginToEarn')}</p>
              )}
              <div className="rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
                <b className="text-slate-700">{t('p.cashbackInfo')}:</b> {t('p.cashbackAffiliate', { pct })}
              </div>
            </div>
          )}

          {/* Copy / Share — detail page only (Daraz-style) */}
          <div className="mt-4 flex gap-2">
            <button
              onClick={copyLink}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-[12px] font-bold text-slate-600 transition hover:bg-slate-50 hover:text-forest-800"
            >
              <Link2 size={14} className="shrink-0" /> {t('c.copyLink')}
            </button>
            <button
              onClick={shareIt}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-[12px] font-bold text-slate-600 transition hover:bg-slate-50 hover:text-forest-800"
            >
              <Share2 size={14} className="shrink-0" /> {t('c.share')}
            </button>
          </div>

          {/* trust rows */}
          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-[12px] text-slate-600">
            {isDirect ? (
              <>
                <p className="flex items-start gap-2">
                  <Truck size={15} className="mt-0.5 shrink-0 text-brand-600" />
                  <span>
                    {lang === 'bn' ? 'ডেলিভারি চার্জ: ' : 'Delivery: '}
                    <b>{fmt(dDhaka)}</b> {lang === 'bn' ? 'ঢাকায়' : 'inside Dhaka'} ·{' '}
                    <b>{fmt(dOutside)}</b> {lang === 'bn' ? 'ঢাকার বাইরে' : 'outside Dhaka'}
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <Clock size={15} className="mt-0.5 shrink-0 text-brand-600" />
                  <span>
                    {lang === 'bn'
                      ? 'ডেলিভারি সময় (আনুমানিক): ঢাকায় ২–৩ কর্মদিবস, বাইরে ৩–৫ কর্মদিবস'
                      : 'Delivery time (estimated): 2–3 working days in Dhaka, 3–5 working days outside Dhaka'}
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <RotateCcw size={15} className="mt-0.5 shrink-0 text-brand-600" />
                  <span>
                    {lang === 'bn'
                      ? `${returnDays} দিনের রিটার্ন/এক্সচেঞ্জ — পণ্য ক্ষতিগ্রস্ত, ত্রুটিপূর্ণ বা ভুল হলে। ক্যাশব্যাক ওই সময় শেষে নিশ্চিত হয়।`
                      : `${returnDays}-day return or exchange if the item arrives damaged, defective or wrong. Cashback confirms after that window.`}
                  </span>
                </p>
                <p className="flex items-center gap-2"><ShieldCheck size={15} className="text-brand-600" /> {t('p.secureCheckout')}</p>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2"><Truck size={15} className="text-accent-500" /> {lang === 'bn' ? 'ডেলিভারি ও রিটার্ন মার্চেন্ট পরিচালনা করে' : 'Delivery & returns are handled by the merchant'}</p>
                <p className="flex items-center gap-2"><ShieldCheck size={15} className="text-accent-500" /> {lang === 'bn' ? 'আপনার ক্লিক রিবহলাইফে রেকর্ড হয়' : 'Your click is recorded on RibhLife'}</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* size chart / dimensions */}
      {spec && (
        <div className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
          <h2 className="mb-1 text-base font-extrabold text-slate-900">
            {spec.kind === 'garment'
              ? (lang === 'bn' ? 'সাইজ চার্ট (ইঞ্চি)' : 'Size chart (inches)')
              : (lang === 'bn' ? 'মাপ ও বিবরণ' : 'Dimensions & details')}
          </h2>
          <p className="mb-3 text-[11.5px] text-slate-400">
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
      <div className="mt-8 rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
        <h2 className="mb-2 text-base font-extrabold text-slate-900">{t('c.description')}</h2>
        <p className="text-[13.5px] leading-relaxed text-slate-600">{pick(p, 'desc') || (lang === 'bn' ? 'বিবরণ শীঘ্রই আসছে।' : 'Description coming soon.')}</p>
        {!isDirect && (
          <p className="mt-3 rounded-lg bg-slate-50 p-3 text-[11.5px] leading-relaxed text-slate-500">
            {lang === 'bn' ? site?.settings.affiliate_disclosure_bn : site?.settings.affiliate_disclosure_en}
          </p>
        )}
      </div>

      {/* Calculators & Winter Fit Guide */}
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <CashbackCalculator
          itemPrice={Number(p.price || 0)}
          deliveryCharge={p.product_type === 'direct' ? 80 : 0}
          estimatedCashback={Number(p.cashback || p.est_commission || 0)}
          currentAvailable={user?.wallet?.available || 0}
          affiliate={!isDirect}
          affiliatePct={pct}
          merchant={p.merchant || 'Daraz'}
        />
        <ResellerCalculator
          productName={pick(p, 'name')}
          linkernxPrice={Number(p.price || 0)}
          productDesc={pick(p, 'desc')}
          productUrl={typeof window !== 'undefined' ? window.location.href : ''}
        />
      </div>
      {isClothing && (
        <div className="mt-5">
          <WinterFitGuide />
        </div>
      )}

      {related.length > 0 && (
        <div className="mt-8">
          <h2 className="section-title mb-3">{t('p.relatedProducts')}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {related.map(r => <ProductCard key={r.id} p={r} />)}
          </div>
        </div>
      )}

      {/* mobile sticky action */}
      {isDirect && !out && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-100 bg-white/95 p-3 backdrop-blur safe-b sm:hidden">
          <div className="flex items-center gap-2">
            <div className="flex-1"><Price value={p.price * qty} /></div>
            <button onClick={() => addToCart(false)} className="rounded-xl border-2 border-forest-900 px-4 py-2.5 text-[13px] font-bold text-forest-900">{t('c.addToCart')}</button>
            <button onClick={() => addToCart(true)} className="rounded-xl bg-forest-900 px-5 py-2.5 text-[13px] font-bold text-white">{t('c.buyNow')}</button>
          </div>
        </div>
      )}
      {isDirect && !out && <div className="h-20 sm:hidden" />}
    </div>
  );
}
