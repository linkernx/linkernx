import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, Banknote, ChevronLeft, ChevronRight, Clock, Flame, Gift, HandCoins,
  LayoutGrid, MapPin, PackageCheck, Percent, ShieldCheck, Sparkles, Store, Tag, TicketPercent, Users
} from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { api, voucherValue } from '../lib/api';
import { useFetch } from '../lib/useFetch';
import ProductCard, { Product } from '../components/ProductCard';
import HowCashbackWorks from '../components/HowCashbackWorks';
import PartnerBoxes from '../components/PartnerBoxes';
import TrustSupport from '../components/TrustSupport';
import LimitedDrops from '../components/LimitedDrops';
import ReviewsSection, { CustomerReview } from '../components/ReviewsSection';
import FaqSection from '../components/FaqSection';
import { EmptyState, SectionHead, Spinner, ImageWithFallback } from '../components/ui';
import { Reveal } from '../components/motion';
import { getRecent } from '../lib/store';
import { isBookProduct } from './Books';

interface Banner {
  id: number; title_en: string; title_bn: string; subtitle_en: string; subtitle_bn: string;
  image: string; link: string; cta_en: string; cta_bn: string;
  layout?: 'image' | null;
}
interface Voucher {
  id: number; code: string; title_en: string; title_bn: string; desc_en: string; desc_bn: string;
  discount_pct: number; discount_amount?: number; min_spend: number; expires_at: string;
}
interface Section { key: string; kind: string; title_en: string; title_bn: string; config: any; items: any[] }

/* Skeleton shown while /api/home loads, so a reload never shows a blank
   "Loading…" page — the layout is visible immediately and fills in. */
function HomeSkeleton() {
  return (
    <div className="pb-4" aria-busy="true">
      <section className="container-app mt-4">
        <div className="-mx-3 h-[180px] animate-pulse bg-slate-100 sm:mx-0 sm:h-[280px] sm:rounded-3xl" />
      </section>
      <section className="container-app mt-8">
        <div className="mb-4 h-6 w-44 animate-pulse rounded-lg bg-slate-100" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
              <div className="aspect-square animate-pulse bg-slate-100" />
              <div className="space-y-2 p-3">
                <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      </section>
      <p className="mt-6 text-center text-[12px] font-medium text-slate-400">{'Loading…'}</p>
    </div>
  );
}

function HeroCarousel({ banners }: { banners: Banner[] }) {
  const { pick, lang } = useLang();
  const [idx, setIdx] = useState(0);
  const mediaRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (banners.length < 2) return;
    const t = setInterval(() => setIdx(i => (i + 1) % banners.length), 7000);
    return () => clearInterval(t);
  }, [banners.length]);
  /* Scroll parallax: the hero media drifts a little slower than the page,
     Apple-style. rAF-throttled, passive, off for reduced motion. */
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = mediaRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const y = Math.min(26, Math.max(0, -rect.top * 0.07));
      el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(1.12)`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [idx]);
  if (!banners.length) return null;
  const b = banners[idx];

  // Campaign banners have the headline + button baked into the artwork.
  // They render image-only: no text, no CTA, no gradient laid over the image.
  const imageOnly = (b as any).layout === 'image';

  // Arrows are hidden below the sm breakpoint: on a ~366px-wide phone the
  // image-only banner is only ~122px tall, so a centred arrow sits on top of
  // the Bengali headline. Mobile users navigate with the dots + auto-advance.
  const arrows = banners.length > 1 && (
    <>
      <button onClick={() => setIdx((idx - 1 + banners.length) % banners.length)} aria-label="Previous slide"
        className="absolute left-2 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/25 p-2 text-white backdrop-blur transition hover:bg-black/40 sm:block">
        <ChevronLeft size={16} />
      </button>
      <button onClick={() => setIdx((idx + 1) % banners.length)} aria-label="Next slide"
        className="absolute right-2 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/25 p-2 text-white backdrop-blur transition hover:bg-black/40 sm:block">
        <ChevronRight size={16} />
      </button>
      <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
        {banners.map((_, i) => (
          <button key={i} onClick={() => setIdx(i)} aria-label={`Slide ${i + 1}`}
            className={`h-1.5 rounded-full transition-all ${i === idx ? 'w-6 bg-white' : 'w-1.5 bg-white/50'}`} />
        ))}
      </div>
    </>
  );

  if (imageOnly) {
    return (
      <section className="container-app mt-4" aria-roledescription="carousel">
        {/* Full-bleed on phones like other cashback sites (Munafaz /
            Rokomari): the banner escapes the page padding, so it reads
            as a big banner. Wide 2.5:1 artwork on every screen. */}
        <div className="relative -mx-3 overflow-hidden shadow-lift sm:mx-0 sm:rounded-3xl">
          {/* The campaign banner is clickable — it goes to its link (/store). */}
          <Link to={b.link || '/store'} className="block overflow-hidden" aria-label={pick(b, 'title') || 'RibhLife offer'}>
            <div key={`${b.id}-${idx}`} className="hero-reveal">
              <div className="hero-zoom">
                <img
                  ref={el => { mediaRef.current = el; }}
                  src={b.image}
                  alt={pick(b, 'title') || 'RibhLife offer'}
                  className="hero-parallax block h-auto w-full object-cover"
                  fetchPriority="high"
                />
              </div>
            </div>
          </Link>
          {arrows}
        </div>
      </section>
    );
  }

  const isPartner = b.link?.includes('partner');
  return (
    <section className="container-app mt-4" aria-roledescription="carousel">
      <div className="glass relative overflow-hidden rounded-2xl shadow-lift sm:rounded-3xl">
        <div className="grid items-center gap-0 md:grid-cols-2">
          <div key={`text-${idx}`} className="hero-reveal relative z-10 p-6 sm:p-10">
            <span className={`chip mb-3 ${isPartner ? 'bg-accent-500 text-white' : 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'}`}>
              {isPartner ? <Flame size={12} /> : <Sparkles size={12} />}
              {isPartner ? (lang === 'bn' ? 'পার্টনার ডিল' : 'PARTNER DEALS') : (lang === 'bn' ? 'রিবহলাইফ স্টোর' : 'RIBHLIFE STORE')}
            </span>
            <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-forest-900 sm:text-4xl">{pick(b, 'title')}</h1>
            <p className="mt-2 max-w-md text-[13px] leading-relaxed text-slate-600 sm:text-sm">{pick(b, 'subtitle')}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to={b.link || '/store'} className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-5 py-2.5 text-[13px] font-bold text-white shadow-md transition hover:bg-forest-800">
                {pick(b, 'cta') || (lang === 'bn' ? 'কেনাকাটা করুন' : 'Shop now')} <ArrowRight size={15} />
              </Link>
              <Link to="/cashback" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-5 py-2.5 text-[13px] font-bold text-forest-900 transition hover:bg-slate-50">
                {lang === 'bn' ? 'ক্যাশব্যাক কীভাবে কাজ করে' : 'How cashback works'}
              </Link>
            </div>
          </div>
          <div className="relative block h-[220px] overflow-hidden sm:h-[280px] md:h-[340px]">
            <div key={`media-${idx}`} className="hero-zoom absolute inset-0">
              <div ref={el => { mediaRef.current = el; }} className="hero-parallax absolute inset-0">
                <ImageWithFallback src={b.image} alt={pick(b, 'title')} className="absolute inset-0 h-full w-full object-cover" />
              </div>
            </div>
            <div className="absolute inset-0 hidden bg-gradient-to-r from-white via-white/30 to-transparent md:block" />
          </div>
        </div>
        {arrows}
      </div>
    </section>
  );
}

function CashbackStrip({ max = 16 }: { max?: number }) {
  const { lang } = useLang();
  // The % comes from /api/home (highest real cashback ratio in the live
  // catalogue) so the strip can never go stale again.
  const pct = lang === 'bn' ? String(max).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[Number(d)]) : String(max);
  return (
    <section className="container-app mt-3">
      <p className="glass rounded-xl px-4 py-2.5 text-center text-[12px] font-bold leading-snug text-forest-900 sm:text-[13px]">
        {lang === 'bn'
          ? `💰 ${pct}% পর্যন্ত ক্যাশব্যাক — ডেলিভারি ও ৭ দিনের রিটার্ন সময় শেষে ওয়ালেটে`
          : `💰 Up to ${pct}% cashback — credited to your wallet after delivery and the 7-day return window`}
      </p>
    </section>
  );
}

function TrustStrip() {
  const { t } = useLang();
  const items = [
    { icon: BadgeCheck, t: 'home.trust1.t', d: 'home.trust1.d', to: '/cashback' },
    { icon: ShieldCheck, t: 'home.trust2.t', d: 'home.trust2.d', to: '/help' },
    { icon: HandCoins, t: 'home.trust3.t', d: 'home.trust3.d', to: '/dashboard/wallet' },
    { icon: MapPin, t: 'home.trust4.t', d: 'home.trust4.d', to: '/about' }
  ];
  return (
    <section className="container-app mt-4">
      <div className="glass grid grid-cols-2 gap-2 rounded-2xl p-3 sm:grid-cols-4 sm:gap-3">
        {items.map(({ icon: Icon, t: tk, d: dk, to }) => (
          <Link key={tk} to={to} className="flex items-start gap-2.5 rounded-xl border border-white/60 bg-white/55 p-2.5 backdrop-blur-md transition duration-500 hover:-translate-y-0.5 hover:bg-white/85 hover:shadow-sm active:scale-[0.98]">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-forest-900 text-white"><Icon size={16} /></span>
            <div className="min-w-0">
              <p className="text-[12px] font-bold text-forest-900">{t(tk)}</p>
              <p className="text-[11px] leading-snug text-slate-500">{t(dk)}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Shortcuts() {
  const { t, lang } = useLang();
  const items = [
    { to: '/store', icon: Store, label: t('nav.store'), bg: 'bg-forest-50 text-forest-800' },
    { to: '/partner-deals', icon: Flame, label: t('nav.partner'), bg: 'bg-accent-50 text-accent-700' },
    { to: '/dashboard/wallet', icon: HandCoins, label: t('nav.cashback'), bg: 'bg-emerald-50 text-emerald-700' },
    { to: '/products?sort=popular', icon: Percent, label: t('nav.hot'), bg: 'bg-rose-50 text-rose-600' },
    { to: '/vouchers', icon: TicketPercent, label: t('nav.vouchers'), bg: 'bg-violet-50 text-violet-700' },
    { to: '/referral', icon: Users, label: t('nav.referral'), bg: 'bg-sky-50 text-sky-700' },
    { to: '/products', icon: LayoutGrid, label: t('nav.categories'), bg: 'bg-amber-50 text-amber-700' }
  ];
  return (
    <section className="container-app mt-4">
      <div className="no-scrollbar -mx-3 flex gap-2.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-7 sm:px-0">
        {items.map(it => (
          <Link key={it.to + it.label} to={it.to}
            className="glass group flex w-[86px] shrink-0 flex-col items-center gap-2 rounded-2xl p-3 transition duration-500 hover:-translate-y-1 hover:shadow-lift sm:w-auto">
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${it.bg} transition duration-500 group-hover:scale-110`}><it.icon size={18} /></span>
            <span className="text-center text-[11px] font-bold leading-tight text-slate-600">{it.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function VoucherRow({ vouchers }: { vouchers: Voucher[] }) {
  const { t, pick, lang } = useLang();
  const [copied, setCopied] = useState<number | null>(null);
  const copy = async (v: Voucher) => {
    try { await navigator.clipboard.writeText(v.code); } catch { /* ignore */ }
    setCopied(v.id); setTimeout(() => setCopied(null), 1600);
  };
  return (
    <section className="container-app mt-8">
      <SectionHead title={t('home.specialOffers')} link="/vouchers" />
      <div className="grid gap-2.5 sm:grid-cols-2">
        {vouchers.slice(0, 2).map(v => (
          <div key={v.id} className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-dashed border-violet-200 bg-gradient-to-r from-violet-50 to-white p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-600 text-white"><Gift size={20} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-extrabold text-slate-800">{pick(v, 'title')}</p>
              <p className="line-2 text-[11px] text-slate-500">{pick(v, 'desc')}</p>
              <p className="mt-0.5 text-[10px] font-semibold text-violet-600">
                {voucherValue(v)} {t('c.off')} · {lang === 'bn' ? 'সর্বনিম্ন' : 'Min'} ৳{v.min_spend}
                {v.expires_at ? <> · {lang === 'bn' ? 'শেষ' : 'till'} {String(v.expires_at).slice(0, 10)}</> : null}
              </p>
            </div>
            <button onClick={() => copy(v)} className="shrink-0 rounded-lg border border-violet-300 bg-white px-2.5 py-1.5 text-[11px] font-extrabold tracking-wide text-violet-700 transition hover:bg-violet-50">
              {copied === v.id ? t('c.copied') : v.code}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function FlashSale({ items, settings }: { items: Product[]; settings: any }) {
  const { t, lang } = useLang();
  const [left, setLeft] = useState({ d: 0, h: 0, m: 0, s: 0 });
  useEffect(() => {
    // Countdown target: the explicit end date from settings (the server
    // normalises it to tonight 23:59:59 Dhaka time), otherwise end of today.
    const explicit = settings?.flash_sale?.end_at
      ? new Date(settings.flash_sale.end_at.replace(' ', 'T') + 'Z').getTime()
      : null;
    const endOfToday = () => {
      const d = new Date();
      d.setHours(23, 59, 59, 999);
      return d.getTime();
    };
    const tick = () => {
      const end = explicit && explicit > Date.now() ? explicit : endOfToday();
      const ms = Math.max(0, end - Date.now());
      // BUG FIX: the old code capped the countdown at 86,399,999 ms
      // (23:59:59). Whenever the stored end was more than 24h away the
      // capped value never changed, so the timer looked frozen at 23:59:59.
      // Show real days instead of capping.
      setLeft({
        d: Math.floor(ms / 864e5),
        h: Math.floor((ms % 864e5) / 36e5),
        m: Math.floor((ms % 36e5) / 6e4),
        s: Math.floor((ms % 6e4) / 1000)
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [settings]);
  if (!items.length) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <section className="mt-8">
      <div className="container-app">
        <div className="overflow-hidden rounded-2xl border border-rose-200 bg-rose-50">
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div className="flex items-center gap-2 text-rose-700">
              <Flame size={19} className="animate-pulse" />
              <h2 className="text-base font-extrabold sm:text-lg">{t('home.flashSale')}</h2>
            </div>
            <div className="flex items-center gap-1 text-rose-700">
              <Clock size={13} />
              <span className="mr-1 hidden text-[11px] font-semibold sm:block">{t('home.endsIn')}</span>
              {left.d > 0 && <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[12px] font-bold tabular-nums ring-1 ring-rose-200">{left.d}d</span>}
              {[left.h, left.m, left.s].map((n, i) => (
                <span key={i} className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[12px] font-bold tabular-nums ring-1 ring-rose-200">{pad(n)}</span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-px bg-white px-0 sm:grid-cols-6">
            {items.map((p, i) => (
              <Reveal key={p.id} delay={(i % 6) * 60} className="h-full">
              <Link to={`/product/${p.slug}`} className="group block h-full bg-white p-2.5 transition hover:bg-rose-50/50">
                <div className="relative mb-1.5 aspect-square overflow-hidden rounded-lg bg-slate-50">
                  <ImageWithFallback src={p.images?.[0]} alt={lang === 'bn' ? p.name_bn : p.name_en} className="h-full w-full object-cover transition group-hover:scale-105" />
                </div>
                <p className="line-2 text-[11px] font-semibold leading-tight text-slate-700">{lang === 'bn' ? p.name_bn : p.name_en}</p>
                <p className="mt-1 text-[12px] font-extrabold text-rose-600">৳{p.price.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}</p>
              </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const { t, lang } = useLang();
  const steps = [
    { icon: '🛍️', t: 'home.step1.t', d: 'home.step1.d' },
    { icon: '💳', t: 'home.step2.t', d: 'home.step2.d' },
    { icon: '💰', t: 'home.step3.t', d: 'home.step3.d' },
    { icon: '📲', t: 'home.step4.t', d: 'home.step4.d' }
  ];
  return (
    <section className="container-app mt-10">
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-6 text-forest-900 sm:p-8">
        <div className="mb-6 text-center">
          <h2 className="text-xl font-extrabold sm:text-2xl">{t('home.howWorks')}</h2>
          <p className="mx-auto mt-1 max-w-xl text-[13px] text-slate-600">{t('home.cashbackExplain.d')}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.t} className="rounded-xl bg-white p-4 ring-1 ring-slate-200 transition hover:bg-emerald-50/50">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-2xl">{s.icon}</span>
                <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-100 text-[11px] font-extrabold text-emerald-700">{i + 1}</span>
              </div>
              <p className="text-[13px] font-bold">{t(s.t)}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{t(s.d)}</p>
            </div>
          ))}
        </div>

        {/* Honest cashback timing + exclusions (competitor pattern) */}
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">
              {lang === 'bn' ? 'ট্র্যাক হয়' : 'Tracks in'}
            </p>
            <p className="mt-0.5 text-[12px] font-bold text-forest-900">{lang === 'bn' ? '১–৩ কর্মদিবস' : '1–3 working days'}</p>
          </div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">
              {lang === 'bn' ? 'নিশ্চিত হয়' : 'Confirms in'}
            </p>
            <p className="mt-0.5 text-[12px] font-bold text-forest-900">{lang === 'bn' ? 'রিটার্ন পিরিয়ড শেষে' : 'After the return period'}</p>
          </div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">
              {lang === 'bn' ? 'প্রযোজ্য নয়' : 'Excludes'}
            </p>
            <p className="mt-0.5 text-[11px] font-bold leading-snug text-forest-900">
              {lang === 'bn' ? 'ডেলিভারি চার্জ, বাতিল অর্ডার, গিফট কার্ড' : 'Delivery fees, cancelled orders, gift cards'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Smart collections — computed from the live catalogue, nothing invented.
   Sections render only when they have real matching products. Like any
   marketplace, a product may also appear in its usual rail above; that is
   normal for collections (Rokomari does the same). */
function SmartCollections() {
  const { t } = useLang();
  const [products, setProducts] = useState<Product[] | null>(null);
  useEffect(() => {
    api.get('/api/products')
      .then(d => setProducts(((d.products || d || []) as Product[])))
      .catch(() => setProducts([]));
  }, []);
  if (!products) return null;
  const under200 = products.filter(p => Number(p.price || 0) < 200);
  const bestDeals = products
    .filter(p => Number(p.old_price || 0) > Number(p.price || 0))
    .sort((a, b) => (1 - b.price / (b.old_price || b.price)) - (1 - a.price / (a.old_price || a.price)));
  const books = products.filter(isBookProduct);
  const sections = [
    { key: 'under200', title: t('col.under200'), sub: t('col.under200Sub'), link: '/collections/under-200', items: under200 },
    { key: 'bestDeals', title: t('col.bestDeals'), sub: t('col.bestDealsSub'), link: '/collections/best-deals', items: bestDeals },
    { key: 'books', title: t('col.books'), sub: t('col.booksSub'), link: '/collections/books', items: books }
  ].filter(s => s.items.length > 0);
  if (!sections.length) return null;
  return (
    <>
      {sections.map(s => (
        <section key={s.key} className="container-app mt-10">
          <SectionHead title={s.title} sub={s.sub} link={s.link} />
          <HomeGrid items={s.items} />
        </section>
      ))}
    </>
  );
}

/* Daraz-style "see everything" grid: every product in the store, newest
   first, with a Load more button paging through the full catalogue — so
   new stock is never hidden behind the 60-row default. */
function AllProducts() {
  const { t } = useLang();
  const [items, setItems] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const PAGE = 60;

  useEffect(() => {
    api.get(`/api/products?sort=newest&limit=${PAGE}&offset=0`)
      .then(d => {
        const list = ((d.products || d || []) as Product[]);
        setItems(list);
        setHasMore(list.length === PAGE);
      })
      .catch(() => setItems([]))
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded || !items.length) return null;

  const more = async () => {
    setLoadingMore(true);
    try {
      const d = await api.get(`/api/products?sort=newest&limit=${PAGE}&offset=${items.length}`);
      const list = ((d.products || d || []) as Product[]);
      setItems(prev => [...prev, ...list]);
      setHasMore(list.length === PAGE);
    } catch { /* keep what is already shown */ }
    finally { setLoadingMore(false); }
  };

  return (
    <section className="container-app mt-10">
      <SectionHead title={t('home.allProducts')} sub={t('home.allProductsSub')} link="/products?sort=newest" />
      <HomeGrid items={items} />
      {hasMore && (
        <div className="mt-5 text-center">
          <button onClick={more} disabled={loadingMore} className="rounded-xl bg-forest-900 px-8 py-3 text-[13px] font-bold text-white transition hover:bg-forest-800 disabled:opacity-60">
            {loadingMore ? t('c.loading') : t('c.loadMore')}
          </button>
          <p className="mt-2 text-[12px] font-semibold text-slate-500">{t('home.showingProducts', { n: items.length })}</p>
        </div>
      )}
    </section>
  );
}

function Newsletter() {
  const { t, lang } = useLang();
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/api/newsletter', { email }); setDone(true); } catch { setDone(true); }
  };
  return (
    <section className="container-app mt-10">
      <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-brand-100 bg-gradient-to-r from-brand-50 via-emerald-50 to-teal-50 p-6 sm:flex-row sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold text-forest-900 sm:text-xl">{t('home.newsletter')}</h2>
          <p className="mt-1 text-[13px] text-slate-600">{t('home.newsletterSub')}</p>
        </div>
        {done ? (
          <p className="rounded-xl bg-white px-4 py-3 text-[13px] font-bold text-emerald-700 shadow-card">✓ {t('home.subscribed')}</p>
        ) : (
          <form onSubmit={submit} className="flex w-full max-w-md gap-2">
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" aria-label={t('c.email')}
              className="input flex-1 bg-white" />
            <button className="shrink-0 rounded-xl bg-forest-900 px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-forest-800">{t('home.subscribe')}</button>
          </form>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const { t, pick, lang } = useLang();
  const site = useSite();
  const { data, error, loading, reload } = useFetch<{ sections: Section[]; maxCashbackPct?: number }>('/api/home');
  const { data: reviewsData } = useFetch<{ reviews: CustomerReview[] }>('/api/reviews?limit=6');
  const [recent, setRecent] = useState<Product[]>([]);

  useEffect(() => {
    const slugs = getRecent().slice(0, 6);
    if (slugs.length) {
      Promise.all(slugs.map(s => api.get(`/api/products/${s}`).catch(() => null)))
        .then(items => setRecent((items.filter(Boolean) as unknown) as Product[]));
    }
  }, []);

  const byKey = useMemo(() => {
    const m: Record<string, Section> = {};
    (data?.sections || []).forEach(s => { m[s.key] = s; });
    return m;
  }, [data]);

  if (loading && !data) return <HomeSkeleton />;
  if (error && !data) {
    return (
      <div className="container-app py-16">
        <div className="mx-auto max-w-md rounded-2xl border border-red-200 bg-red-50/70 p-6 text-center">
          <p className="text-3xl">⚠️</p>
          <h1 className="mt-2 text-base font-extrabold text-red-700">
            {lang === 'bn' ? 'স্টোর লোড করা যায়নি' : 'The store could not load'}
          </h1>
          <p className="mt-1 text-[12px] text-red-600/80">
            {(error as any)?.data?.error || (error as any)?.message || (lang === 'bn' ? 'API-তে পৌঁছানো যায়নি' : 'Cannot reach the API')}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button onClick={reload} className="rounded-xl bg-forest-900 px-5 py-2.5 text-[12.5px] font-bold text-white">
              {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
            </button>
            <button onClick={() => window.location.reload()} className="rounded-xl border border-red-300 bg-white px-5 py-2.5 text-[12.5px] font-bold text-red-700">
              {lang === 'bn' ? 'রিলোড' : 'Reload'}
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (!data) return <HomeSkeleton />;

  const hero = byKey['hero'];
  // Deduplicate across sections: a product appears only once per page load.
  const seen = new Set<number>();
  const get = (k: string) => {
    const items = (byKey[k]?.items || []) as Product[];
    const fresh = items.filter(p => !seen.has(p.id));
    fresh.forEach(p => seen.add(p.id));
    return fresh;
  };

  /* Resolve every rail exactly once, in the order it appears on the page,
     so each product is shown at most once and empty rails disappear. */
  const dailyRail = byKey['daily'] ? get('daily') : [];
  const flashRail = byKey['flash'] ? get('flash') : [];
  const storeRail = byKey['store'] ? get('store') : [];
  const partnerRail = byKey['partner'] ? get('partner') : [];
  const customRails = data.sections
    .filter(sec => sec.kind === 'category')
    .map(sec => ({ sec, items: (sec.items as Product[]).filter(p => !seen.has(p.id)).filter(p => (seen.add(p.id), true)) }));
  const featuredRail = byKey['featured'] ? get('featured') : [];
  const recommendedRail = byKey['recommended'] ? get('recommended') : [];

  return (
    <div className="pb-4">
      {/* Brand promise — the visible hero headline. */}
      <section className="container-app mt-4 text-center">
        <h1 className="rise-in text-[22px] font-extrabold leading-tight tracking-tight text-forest-900 sm:text-[28px]">Profit in Every Step</h1>
        <p className="rise-in-late mt-1 text-[13px] font-medium text-slate-500">
          {lang === 'bn'
            ? 'প্রতিটি কেনাকাটায় ক্যাশব্যাক — স্টোর থেকে কিনুন, পার্টনার ডিলেও ক্যাশব্যাক পান'
            : 'Cashback on every purchase — shop our store and earn on partner deals too'}
        </p>
      </section>
      {hero && <HeroCarousel banners={hero.items as Banner[]} />}
      <Reveal><CashbackStrip max={data?.maxCashbackPct || 16} /></Reveal>
      {byKey['trust'] && <Reveal blur><TrustStrip /></Reveal>}
      {byKey['shortcuts'] && <Reveal delay={80}><Shortcuts /></Reveal>}
      {byKey['vouchers'] && <Reveal><VoucherRow vouchers={(byKey['vouchers']?.items || []) as unknown as Voucher[]} /></Reveal>}

      {dailyRail.length > 0 && (
        <section className="container-app mt-8">
          <SectionHead title={t('home.dailyDeals')} sub={lang === 'bn' ? 'আজকের সবচেয়ে জনপ্রিয় পণ্য' : 'Today’s most popular products'} link="/products?sort=popular" />
          <HomeGrid items={dailyRail} />
        </section>
      )}

      {flashRail.length > 0 && <FlashSale items={flashRail} settings={site?.settings} />}

      {featuredRail.length > 0 && (
        <section className="container-app mt-8">
          <SectionHead title={t('home.featured')} link="/products?sort=featured" />
          <HomeGrid items={featuredRail} />
        </section>
      )}

      {storeRail.length > 0 && (
        <section className="container-app mt-10">
          <div className="mb-4 flex items-center gap-3 rounded-2xl border-l-4 border-forest-800 bg-forest-50/60 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-900 text-white"><Store size={19} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[20px] font-extrabold text-forest-900 sm:text-[22px]">{pick(byKey['store'], 'title')}</h2>
              <p className="text-[12px] text-slate-500">{t('home.storeSub')}</p>
            </div>
            <Link to="/store" className="shrink-0 text-[13px] font-bold text-forest-800 hover:underline">{t('c.viewAll')} →</Link>
          </div>
          <HomeGrid items={storeRail} />
        </section>
      )}

      {partnerRail.length > 0 && (
        <section className="container-app mt-10">
          <div className="mb-4 flex items-center gap-3 rounded-2xl border-l-4 border-accent-500 bg-accent-50/70 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-500 text-white"><Flame size={19} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[20px] font-extrabold text-accent-700 sm:text-[22px]">{pick(byKey['partner'], 'title')}</h2>
              <p className="text-[12px] text-slate-500">{t('home.partnerSub')}</p>
            </div>
            <Link to="/partner-deals" className="shrink-0 text-[13px] font-bold text-accent-700 hover:underline">{t('c.viewAll')} →</Link>
          </div>
          <HomeGrid items={partnerRail} />
        </section>
      )}

      <Reveal blur><PartnerBoxes /></Reveal>

      <SmartCollections />

      {customRails.filter(r => r.items.length > 0).map(({ sec, items }) => (
        <section key={sec.key} className="container-app mt-10">
          <SectionHead title={pick(sec, 'title')} link={`/category/${sec.config?.category}`} />
          <HomeGrid items={items} />
        </section>
      ))}

      {recommendedRail.length > 0 && (
        <section className="container-app mt-10">
          <SectionHead title={t('home.recommended')} link="/products?sort=popular" />
          <HomeGrid items={recommendedRail} />
        </section>
      )}

      <AllProducts />

      {recent.length > 0 && (
        <section className="container-app mt-10">
          <SectionHead title={t('home.recentlyViewed')} link="/products" />
          <HomeGrid items={recent as any} />
        </section>
      )}

      {/* The honest explainer — shown whenever the how-it-works section is on */}
      {byKey['howitworks'] && <Reveal blur><HowCashbackWorks /></Reveal>}
      {byKey['howitworks'] && <Reveal blur><HowItWorks /></Reveal>}
      <Reveal><LimitedDrops /></Reveal>
      <Reveal blur><ReviewsSection reviews={reviewsData?.reviews || []} /></Reveal>
      <Reveal><FaqSection /></Reveal>
      <Reveal><TrustSupport className="container-app mt-10" /></Reveal>
      {byKey['newsletter'] && <Reveal blur><Newsletter /></Reveal>}
    </div>
  );
}

function HomeGrid({ items }: { items: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((p, i) => (
        <Reveal key={p.id} delay={(i % 4) * 70} className="h-full">
          <ProductCard p={p} />
        </Reveal>
      ))}
    </div>
  );
}
