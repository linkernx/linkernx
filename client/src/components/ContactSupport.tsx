import React from 'react';
import { Link } from 'react-router-dom';
import { Headphones, MessageCircle } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { telHref, waHref, supportDisplay } from '../lib/phone';

/*
 * "Contact support" card shown on every legal / policy page (Terms, Privacy,
 * Returns, Disclosure, Cashback policy). This is the contact/support section
 * referenced from the footer links, so the owner's real number lives here too.
 */
export default function ContactSupport({ className = '' }: { className?: string }) {
  const { lang } = useLang();
  const site = useSite();
  const c: any = site?.settings?.contact || {};
  const num = supportDisplay(c);
  const wa = c.whatsapp || c.phone || '';
  const email = String(c.email || '').trim();
  const hours = lang === 'bn'
    ? (c.hours_bn || 'শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা')
    : (c.hours_en || 'Sat–Thu, 10:00 AM – 8:00 PM');

  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-card ${className}`}>
      <h2 className="mb-1 flex items-center gap-1.5 text-[15px] font-extrabold text-forest-900">
        <Headphones size={15} className="text-brand-600" />
        {lang === 'bn' ? 'সাপোর্টে যোগাযোগ' : 'Contact support'}
      </h2>
      <p className="mb-3 text-[12px] text-slate-500">
        {lang === 'bn'
          ? 'নীতি, অর্ডার বা ক্যাশব্যাক নিয়ে কোনো প্রশ্ন থাকলে সরাসরি ফোন বা হোয়াটসঅ্যাপ করুন।'
          : 'Questions about a policy, an order or your cashback? Call or message us directly.'}
      </p>

      {num || wa || email ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {num && (
            <a href={telHref(c.phone || num)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-3.5 py-2 text-[12.5px] font-bold text-white hover:bg-forest-800">
              ☎ {num}
            </a>
          )}
          {wa && (
            <a href={waHref(wa)} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-[12.5px] font-bold text-white hover:bg-emerald-700">
              <MessageCircle size={12} /> WhatsApp {wa}
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-[12.5px] font-bold text-forest-900 ring-1 ring-slate-200 hover:bg-slate-200">
              ✉ {email}
            </a>
          )}
        </div>
      ) : (
        <p className="text-[12px] text-slate-600">{c.support_note_en || 'Support is available from your dashboard and order pages.'}</p>
      )}

      <p className="mt-3 text-[11.5px] font-semibold text-slate-500">
        {lang === 'bn' ? 'সাপোর্ট সময়: ' : 'Support hours: '}{hours}
      </p>
    </section>
  );
}
