import React from 'react';
import { Link } from 'react-router-dom';
import { Headphones, Clock, Mail, ShieldCheck, MessageCircle, FileText } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { telHref, waHref } from '../lib/phone';

/*
 * Trust & support block for the storefront and footer.
 *
 * IMPORTANT: the phone/WhatsApp number is intentionally NOT hard-coded. If the
 * admin has not set one, we say support runs through the dashboard instead of
 * showing a fake number. Fill it in Admin -> Settings -> Support contact.
 */
export default function TrustSupport({ className = '' }: { className?: string }) {
  const { lang } = useLang();
  const site = useSite();
  const c = site?.settings?.contact || ({} as any);

  const phone: string = String(c.phone || '').trim();
  const whatsapp: string = String(c.whatsapp || '').trim();
  const email: string = String(c.email || '').trim();

  const hours = lang === 'bn'
    ? (c.hours_bn || 'শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা')
    : (c.hours_en || 'Sat–Thu, 10:00 AM – 8:00 PM');

  const note = lang === 'bn'
    ? (c.support_note_bn || 'অর্ডার সংক্রান্ত সাপোর্ট আপনার ড্যাশবোর্ড ও অর্ডার পেজ থেকে পাওয়া যায়।')
    : (c.support_note_en || 'Order support is available from your dashboard and order pages.');

  return (
    <section className={className}>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <h2 className="mb-1 flex items-center gap-1.5 text-[17px] font-extrabold text-forest-900">
          <ShieldCheck size={17} className="text-brand-600" />
          {lang === 'bn' ? 'সাপোর্ট ও নিশ্চয়তা' : 'Support & trust'}
        </h2>
        <p className="mb-4 text-[12px] text-slate-500">
          {lang === 'bn'
            ? 'আপনার টাকা কোথায় যায় এবং সমস্যা হলে কার সাথে কথা বলবেন — সব স্পষ্ট।'
            : 'Where your money goes and who to talk to if something goes wrong — all in the open.'}
        </p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* contact channel */}
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              <Headphones size={12} /> {lang === 'bn' ? 'সাপোর্ট' : 'Support'}
            </p>
            {phone || whatsapp ? (
              <div className="space-y-0.5">
                {phone && (
                  <a href={telHref(phone)} className="block text-[12.5px] font-bold text-forest-800 hover:underline">
                    ☎ {phone}
                  </a>
                )}
                {(() => {
                  /* WhatsApp link: show the number itself, not just a label. */
                  const wa = whatsapp || phone;
                  return wa ? (
                    <a href={waHref(wa)} target="_blank" rel="noopener noreferrer"
                      className="block text-[12.5px] font-bold text-emerald-700 hover:underline">
                      <MessageCircle size={11} className="mr-1 inline" /> WhatsApp {wa}
                    </a>
                  ) : null;
                })()}
                <p className="pt-1 text-[10.5px] leading-snug text-slate-500">{note}</p>
              </div>
            ) : (
              <p className="text-[11.5px] leading-snug text-slate-600">{note}</p>
            )}
          </div>

          {/* hours */}
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              <Clock size={12} /> {lang === 'bn' ? 'সাপোর্ট সময়' : 'Support hours'}
            </p>
            <p className="text-[12px] font-semibold leading-snug text-slate-700">{hours}</p>
          </div>

          {/* email */}
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              <Mail size={12} /> {lang === 'bn' ? 'ইমেইল' : 'Email'}
            </p>
            {email ? (
              <a href={`mailto:${email}`} className="break-all text-[12px] font-bold text-forest-800 hover:underline">{email}</a>
            ) : (
              <p className="text-[11.5px] leading-snug text-slate-600">
                {lang === 'bn' ? 'ড্যাশবোর্ডের সাপোর্ট থেকে যোগাযোগ করুন।' : 'Reach us from the dashboard.'}
              </p>
            )}
          </div>

          {/* policies */}
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              <FileText size={12} /> {lang === 'bn' ? 'নীতিমালা' : 'Policies'}
            </p>
            <div className="space-y-0.5">
              <Link to="/legal/terms" className="block text-[11.5px] font-semibold text-forest-800 hover:underline">
                {lang === 'bn' ? 'শর্তাবলী' : 'Terms & Conditions'}
              </Link>
              <Link to="/legal/privacy" className="block text-[11.5px] font-semibold text-forest-800 hover:underline">
                {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
              </Link>
              <Link to="/legal/returns" className="block text-[11.5px] font-semibold text-forest-800 hover:underline">
                {lang === 'bn' ? 'রিটার্ন নীতি' : 'Return Policy'}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
