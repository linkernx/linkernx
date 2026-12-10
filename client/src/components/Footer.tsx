import React from 'react';
import { Link } from 'react-router-dom';
import { Facebook, ShieldCheck, MessageCircle } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { telHref, waHref, supportDisplay } from '../lib/phone';
import { Logo } from './ui';

/*
 * Footer: one consistent light theme — white panel, dark text, brand green
 * headings. Same content as before (links, support, copyright); only colours changed.
 * Long-form legal copy lives on the /legal/* pages instead of here.
 */
export default function Footer() {
  const { t, pick, lang } = useLang();
  const site = useSite();
  const cats = (site?.categories || []).slice(0, 6);

  const serviceLinks = [
    { to: '/about', label: t('ft.about') },
    { to: '/cashback', label: t('ft.howItWorks') },
    { to: '/cashback', label: t('nav.cashback') },
    { to: '/help', label: t('nav.faq') },
    { to: '/referral', label: t('nav.referral') },
    { to: '/dashboard/orders', label: t('dash.orders') },
    { to: '/legal/returns', label: t('ft.returns') },
    { to: '/legal/terms', label: t('ft.terms') },
    { to: '/legal/privacy', label: t('ft.privacy') }
  ];

  const payBadges = [
    { key: 'cod', labelBn: 'ক্যাশ অন ডেলিভারি', labelEn: 'Cash on Delivery', color: 'bg-forest-600' },
    { key: 'bkash', label: 'bKash', color: 'bg-[#e2136e]' },
    { key: 'rocket', label: 'Rocket', color: 'bg-[#8c3494]' }
  ];

  // Only link to social accounts that actually exist. Facebook is the real
  // LE - Linkernx Page; there is no RibhLife Instagram or YouTube account,
  // so those icons were removed instead of linking to the platforms' homepages.
  const socials = [
    { href: 'https://www.facebook.com/linkernx', label: 'Facebook', Icon: Facebook }
  ];

  return (
    <footer className="mt-14 border-t border-slate-200 bg-white text-slate-600">
      {/* ---- main footer: four airy columns ---- */}
      <div className="container-app grid grid-cols-1 gap-x-10 gap-y-10 py-8 sm:grid-cols-2 lg:grid-cols-4 lg:py-16">
        {/* Customer Service */}
        <div>
          <h4 className="mb-5 text-[15px] font-bold tracking-wide text-forest-900">
            {t('ft.customerService')}
          </h4>
          <ul className="space-y-3.5 text-[12px] leading-none">
            {serviceLinks.map(l => (
              <li key={l.to}>
                <Link to={l.to} className="text-slate-600 transition hover:text-forest-900">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Popular categories — desktop only, keeps the mobile footer short */}
        <div className="hidden sm:block">
          <h4 className="mb-5 text-[15px] font-bold tracking-wide text-forest-900">
            {t('ft.popularCategories')}
          </h4>
          <ul className="space-y-3.5 text-[12px] leading-none">
            {cats.map(c => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} className="text-slate-600 transition hover:text-forest-900">
                  {pick(c, 'name')}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Payment methods — desktop only, keeps the mobile footer short */}
        <div className="hidden sm:block">
          <h4 className="mb-5 text-[15px] font-bold tracking-wide text-forest-900">
            {lang === 'bn' ? 'পেমেন্ট' : 'Payment Methods'}
          </h4>
          <div className="flex flex-col items-start gap-3">
            {payBadges.map(b => (
              <span
                key={b.key}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10.5px] font-bold leading-none text-white shadow-sm ${b.color}`}
              >
                <ShieldCheck size={11} className="shrink-0 opacity-90" />
                {b.label || (lang === 'bn' ? b.labelBn : b.labelEn)}
              </span>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
            {lang === 'bn' ? 'সব পেমেন্ট ম্যানুয়ালি যাচাই করা হয়।' : 'All payments are verified manually.'}
          </p>
        </div>

        {/* Follow us — desktop only, keeps the mobile footer short */}
        <div className="hidden sm:block">
          <h4 className="mb-5 text-[15px] font-bold tracking-wide text-forest-900">
            {lang === 'bn' ? 'ফলো করুন' : 'Follow Us'}
          </h4>
          <div className="flex items-center gap-3">
            {socials.map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500 ring-1 ring-slate-200 transition hover:bg-emerald-50 hover:text-forest-800"
              >
                <Icon size={15} />
              </a>
            ))}
          </div>
          <p className="mt-4 max-w-[190px] text-[11px] leading-relaxed text-slate-400">
            {lang === 'bn'
              ? 'নতুন অফার ও ক্যাশব্যাক আপডেট পেতে ফলো করুন।'
              : 'Follow for new offers and cashback updates.'}
          </p>
        </div>
      </div>

      {/* ---- support strip: real numbers only if the admin set them ---- */}
      <div className="container-app border-t border-slate-100 py-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11.5px] text-slate-500">
          <span className="font-bold text-forest-900">{lang === 'bn' ? 'সাপোর্ট' : 'Support'}</span>
          {(() => {
            const c: any = site?.settings?.contact || {};
            const num = supportDisplay(c);
            const email = String(c.email || '').trim();
            if (!num && !email) return <span>{lang === 'bn' ? 'ড্যাশবোর্ড ও অর্ডার পেজের মাধ্যমে' : 'Via your dashboard and order pages'}</span>;
            const wa = c.whatsapp || c.phone || num;
            return (
              <>
                {num && <a href={telHref(c.phone || num)} className="font-semibold text-forest-900 hover:text-forest-700">☎ {num}</a>}
                {num && (
                  <a href={waHref(wa)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-semibold text-forest-900 hover:text-forest-700">
                    <MessageCircle size={11} /> WhatsApp
                  </a>
                )}
                {email && (
                  <a href={`mailto:${email}`} className="font-semibold text-forest-900 hover:text-forest-700">✉ {email}</a>
                )}
              </>
            );
          })()}
          <span className="text-slate-400">
            {lang === 'bn'
              ? (site?.settings?.contact?.hours_bn || 'শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা')
              : (site?.settings?.contact?.hours_en || 'Sat–Thu, 10:00 AM – 8:00 PM')}
          </span>
          <Link to="/legal/terms" className="hover:text-forest-900">{lang === 'bn' ? 'শর্তাবলী' : 'Terms'}</Link>
          <Link to="/legal/privacy" className="hover:text-forest-900">{lang === 'bn' ? 'গোপনীয়তা' : 'Privacy'}</Link>
        </div>
      </div>

      {/* ---- one-line brand line (replaces the long About paragraph) ---- */}
      <div className="container-app border-t border-slate-100">
        <div className="flex flex-col items-start gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <p className="max-w-md text-[11.5px] leading-relaxed text-slate-500">
              {lang === 'bn'
                ? 'Profit in Every Step — বাংলাদেশের হাইব্রিড শপিং প্ল্যাটফর্ম, সরাসরি কিনুন ও ট্র্যাকড ক্যাশব্যাক নিন।'
                : 'Profit in Every Step — Bangladesh\u2019s hybrid shopping platform \u2014 buy direct, earn tracked cashback.'}
            </p>
          </div>
          <Link
            to="/legal/privacy"
            className="text-[11.5px] font-semibold text-slate-500 transition hover:text-forest-900"
          >
            {t('ft.privacy')}
          </Link>
        </div>
      </div>

      {/* ---- bottom bar: white, hairline divider ---- */}
      <div className="border-t border-slate-100 bg-white">
        <div className="container-app flex flex-col items-center justify-between gap-3 py-4 sm:flex-row">
          <p className="text-[11.5px] font-semibold text-slate-500">
            {`© RibhLife ${new Date().getFullYear()}`}
          </p>
          <div className="flex items-center gap-2">
            {socials.map(({ href, label, Icon }) => (
              <a
                key={`b-${label}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="grid h-7 w-7 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-forest-800"
              >
                <Icon size={13} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
