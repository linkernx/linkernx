import React from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n';

export default function NotFound() {
  const { t, lang } = useLang();
  return (
    <div className="container-app flex flex-col items-center py-24 text-center">
      <p className="text-6xl font-black text-slate-200">404</p>
      <h1 className="mt-2 text-xl font-extrabold text-forest-900">{lang === 'bn' ? 'পেজটি পাওয়া যায়নি' : 'Page not found'}</h1>
      <p className="mt-1 text-sm text-slate-500">{lang === 'bn' ? 'লিংকটি ভুল অথবা পেজটি সরানো হয়েছে।' : 'The link may be broken or the page may have moved.'}</p>
      <div className="mt-5 flex gap-2">
        <Link to="/" className="rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">{t('nav.home')}</Link>
        <Link to="/store" className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-600">{t('nav.store')}</Link>
      </div>
    </div>
  );
}
