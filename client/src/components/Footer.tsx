import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { Logo } from './ui';

export default function Footer() {
  const { t, pick, lang } = useLang();
  const site = useSite();
  const cats = (site?.categories || []).slice(0, 7);
  const contactNote = site?.settings?.contact ? (lang === 'bn' ? site.settings.contact.support_note_bn : site.settings.contact.support_note_en) : '';

  const serviceLinks = [
    { to: '/dashboard', label: t('nav.dashboard') },
    { to: '/dashboard/daraz-orders', label: t('dr.title') },
    { to: '/dashboard/wallet', label: t('dash.wallet') },
    { to: '/referral', label: t('nav.referral') },
    { to: '/legal/returns', label: t('ft.returns') }
  ];

  return (
    <footer className="mt-12 bg-forest-950 text-emerald-50/80">
      <div className="container-app grid grid-cols-2 gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="col-span-2 max-w-sm">
          <Logo light />
          <p className="mt-3 text-[13px] leading-relaxed">{t('ft.aboutText')}</p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-[11px] font-semibold text-emerald-100/90 ring-1 ring-white/10">
            <ShieldCheck size={14} className="text-brand-300" />
            {lang === 'bn' ? 'সার্ভার-সাইড যাচাই · অডিটেবল ক্যাশব্যাক' : 'Server-verified · auditable cashback'}
          </div>
        </div>
        <div>
          <h4 className="mb-3 text-[12px] font-bold uppercase tracking-wider text-white">{t('ft.customerService')}</h4>
          <ul className="space-y-2 text-[13px]">
            {serviceLinks.map(l => (
              <li key={l.to}><Link to={l.to} className="transition hover:text-white">{l.label}</Link></li>
            ))}
            <li><Link to="/how-it-works" className="transition hover:text-white">{t('ft.howItWorks')}</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-[12px] font-bold uppercase tracking-wider text-white">{t('ft.popularCategories')}</h4>
          <ul className="space-y-2 text-[13px]">
            {cats.map(c => <li key={c.slug}><Link to={`/category/${c.slug}`} className="transition hover:text-white">{pick(c, 'name')}</Link></li>)}
          </ul>
        </div>
        <div className="col-span-2 lg:col-span-1">
          <h4 className="mb-3 text-[12px] font-bold uppercase tracking-wider text-white">{t('ft.contact')}</h4>
          <p className="text-[13px] leading-relaxed">{contactNote || t('ft.contactNote')}</p>
          <div className="mt-3 space-y-1.5 text-[13px]">
            <Link to="/legal/privacy" className="block transition hover:text-white">{t('ft.privacy')}</Link>
            <Link to="/legal/terms" className="block transition hover:text-white">{t('ft.terms')}</Link>
            <Link to="/legal/returns" className="block transition hover:text-white">{t('ft.returns')}</Link>
            <Link to="/legal/affiliate" className="block transition hover:text-white">{t('ft.affiliateDisclosure')}</Link>
            <Link to="/legal/cashback" className="block transition hover:text-white">{t('ft.cashbackPolicy')}</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-app flex flex-col items-center justify-between gap-2 py-4 text-[11px] sm:flex-row">
          <p>© {new Date().getFullYear()} Linkernx. {t('ft.rights')}</p>
          <p className="opacity-70">{lang === 'bn' ? 'ডারাজ একটি স্বতন্ত্র মার্চেন্ট — লিংকারনেক্স ডারাজের মালিক নয়।' : 'Daraz is an independent merchant — Linkernx is not owned by or affiliated with Daraz.'}</p>
        </div>
      </div>
    </footer>
  );
}
