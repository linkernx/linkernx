import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Field, Spinner } from '../../components/ui';
import { AdminHead } from './ui';

export default function Settings() {
  const { t, lang } = useLang();
  const { push } = useToast();
  const [s, setS] = useState<any | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => { api.get('/api/admin/settings').then(setS).catch(() => {}); }, []);

  const save = async () => {
    setSaved(false);
    try {
      const body: any = {
        delivery_dhaka: Number(s.delivery_dhaka), delivery_outside: Number(s.delivery_outside),
        affiliate_cashback_pct: Number(s.affiliate_cashback_pct), min_withdrawal: Number(s.min_withdrawal),
        referral_bonus: Number(s.referral_bonus), return_period_days: Number(s.return_period_days),
        payment_numbers: s.payment_numbers, contact: s.contact,
        affiliate_disclosure_en: s.affiliate_disclosure_en, affiliate_disclosure_bn: s.affiliate_disclosure_bn,
        direct_cashback_note_en: s.direct_cashback_note_en, direct_cashback_note_bn: s.direct_cashback_note_bn,
        demo_mode: s.demo_mode
      };
      await api.put('/api/admin/settings', body);
      push(t('a.settingsSaved')); setSaved(true);
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };

  if (!s) return <Spinner />;

  return (
    <div>
      <AdminHead title={t('a.settings')} sub={lang === 'bn' ? 'পেমেন্ট, ডেলিভারি ও ক্যাশব্যাক কনফিগারেশন — সব সার্ভার-সাইডে প্রয়োগ হয়।' : 'Payment, delivery and cashback configuration — enforced server-side.'}
        actions={<button onClick={save} className="flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2.5 text-[12px] font-bold text-white"><Save size={14} /> {t('c.save')}</button>} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <h2 className="mb-3 text-[13px] font-extrabold text-slate-900">{lang === 'bn' ? 'ডেলিভারি চার্জ' : 'Delivery charges'}</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`${lang === 'bn' ? 'ঢাকা' : 'Dhaka'} (৳)`}><input className="input" type="number" value={s.delivery_dhaka} onChange={e => setS({ ...s, delivery_dhaka: e.target.value })} /></Field>
            <Field label={`${lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka'} (৳)`}><input className="input" type="number" value={s.delivery_outside} onChange={e => setS({ ...s, delivery_outside: e.target.value })} /></Field>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <h2 className="mb-3 text-[13px] font-extrabold text-slate-900">{lang === 'bn' ? 'ক্যাশব্যাক ও রেফারেল' : 'Cashback & referral'}</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label={lang === 'bn' ? 'অ্যাফিলিয়েট ক্যাশব্যাক %' : 'Affiliate cashback %'} hint={lang === 'bn' ? 'ডিফল্ট ৪০' : 'Default 40'}>
              <input className="input" type="number" min={1} max={100} value={s.affiliate_cashback_pct} onChange={e => setS({ ...s, affiliate_cashback_pct: e.target.value })} />
            </Field>
            <Field label={lang === 'bn' ? 'রিটার্ন সময় (দিন)' : 'Return period (days)'}>
              <input className="input" type="number" value={s.return_period_days} onChange={e => setS({ ...s, return_period_days: e.target.value })} />
            </Field>
            <Field label={lang === 'bn' ? 'রেফারেল বোনাস (৳)' : 'Referral bonus (৳)'}>
              <input className="input" type="number" value={s.referral_bonus} onChange={e => setS({ ...s, referral_bonus: e.target.value })} />
            </Field>
            <Field label={lang === 'bn' ? 'সর্বনিম্ন উইথড্র (৳)' : 'Min withdrawal (৳)'}>
              <input className="input" type="number" value={s.min_withdrawal} onChange={e => setS({ ...s, min_withdrawal: e.target.value })} />
            </Field>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <h2 className="mb-3 text-[13px] font-extrabold text-slate-900">{lang === 'bn' ? 'পেমেন্ট নম্বর (ম্যানুয়াল যাচাই)' : 'Payment numbers (manual verification)'}</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="bKash"><input className="input" value={s.payment_numbers?.bkash?.number || ''} onChange={e => setS({ ...s, payment_numbers: { ...s.payment_numbers, bkash: { ...s.payment_numbers.bkash, number: e.target.value } } })} /></Field>
            <Field label="Rocket"><input className="input" value={s.payment_numbers?.rocket?.number || ''} onChange={e => setS({ ...s, payment_numbers: { ...s.payment_numbers, rocket: { ...s.payment_numbers.rocket, number: e.target.value } } })} /></Field>
          </div>
          {/* Status-driven copy: says what is actually true right now, never "demo". */}
          {(() => {
            const bk = String(s.payment_numbers?.bkash?.number || '').trim();
            const ng = String(s.payment_numbers?.rocket?.number || '').trim();
            const missing = [!bk && 'bKash', !ng && 'Rocket'].filter(Boolean) as string[];
            if (missing.length === 0) {
              return (
                <p className="mt-2 text-[10.5px] leading-relaxed text-emerald-700">
                  ✓ {lang === 'bn'
                    ? 'উভয় নম্বর সেট করা আছে। চেকআউটে গ্রাহক এই নম্বরেই পেমেন্ট পাঠাবেন এবং ট্রানজেকশন আইডি দেবেন — প্রতিটি পেমেন্ট অ্যাডমিন ম্যানুয়ালি যাচাই করবেন।'
                    : 'Both numbers are set. At checkout customers send payment to these numbers and enter a transaction ID — every payment is verified manually by an admin.'}
                </p>
              );
            }
            return (
              <p className="mt-2 text-[10.5px] leading-relaxed text-amber-700">
                ⚠ {lang === 'bn'
                  ? `${missing.join(' ও ')} নম্বর এখনো খালি। খালি থাকলে চেকআউটে গ্রাহককে "নম্বর প্রকাশ করা হয়নি" জানিয়ে ক্যাশ অন ডেলিভারিতে পাঠানো হয়।`
                  : `${missing.join(' and ')} not set yet. While blank, checkout tells customers the number is not published and steers them to Cash on Delivery.`}
              </p>
            );
          })()}
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <h2 className="mb-3 text-[13px] font-extrabold text-slate-900">{lang === 'bn' ? 'কনটেন্ট ও ডিসক্লোজার' : 'Content & disclosure'}</h2>
          <div className="space-y-2">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wide text-emerald-700">
                {lang === 'bn' ? 'সাপোর্ট যোগাযোগ (ঐচ্ছিক)' : 'Support contact (optional)'}
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                <Field label={lang === 'bn' ? 'ফোন নম্বর' : 'Phone number'}>
                  <input className="input" inputMode="tel" placeholder={lang === 'bn' ? 'যেমন ০১৭…' : 'e.g. 017…'}
                    value={s.contact?.phone || ''} onChange={e => setS({ ...s, contact: { ...s.contact, phone: e.target.value } })} />
                </Field>
                <Field label="WhatsApp">
                  <input className="input" inputMode="tel" placeholder={lang === 'bn' ? 'ঐচ্ছিক' : 'optional'}
                    value={s.contact?.whatsapp || ''} onChange={e => setS({ ...s, contact: { ...s.contact, whatsapp: e.target.value } })} />
                </Field>
                <Field label={lang === 'bn' ? 'ইমেইল' : 'Email'}>
                  <input className="input" type="email" placeholder={lang === 'bn' ? 'ঐচ্ছিক' : 'optional'}
                    value={s.contact?.email || ''} onChange={e => setS({ ...s, contact: { ...s.contact, email: e.target.value } })} />
                </Field>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <Field label={lang === 'bn' ? 'সাপোর্ট সময় (ইংরেজি)' : 'Support hours (English)'}>
                  <input className="input" placeholder="Sat–Thu, 10:00 AM – 8:00 PM"
                    value={s.contact?.hours_en || ''} onChange={e => setS({ ...s, contact: { ...s.contact, hours_en: e.target.value } })} />
                </Field>
                <Field label={lang === 'bn' ? 'সাপোর্ট সময় (বাংলা)' : 'Support hours (Bangla)'}>
                  <input className="input font-bangla" placeholder="শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা"
                    value={s.contact?.hours_bn || ''} onChange={e => setS({ ...s, contact: { ...s.contact, hours_bn: e.target.value } })} />
                </Field>
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-emerald-700">
                {lang === 'bn'
                  ? 'এই নম্বরগুলো সাইটের সাপোর্ট ব্লক, ফুটার, নীতিমালার পেজ ও চেকআউটে দেখানো হয়। WhatsApp লিংকে ৮৮০ কোড স্বয়ংক্রিয়ভাবে যোগ হয়। খালি রাখলে "ড্যাশবোর্ডের মাধ্যমে সাপোর্ট" লেখা থাকবে — কোনো জাল নম্বর নয়।'
                  : 'These numbers appear in the site support block, footer, policy pages and checkout. WhatsApp links get the 880 country code automatically. Leave a field blank and the site shows "support via dashboard" rather than a fake number.'}
              </p>
              {(() => {
                const p0 = String(s.contact?.phone || '').trim();
                const w0 = String(s.contact?.whatsapp || '').trim();
                if (p0 && w0 && p0.replace(/\D/g, '') === w0.replace(/\D/g, '')) {
                  return (
                    <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
                      {lang === 'bn'
                        ? 'ফোন ও WhatsApp একই নম্বর — ঠিক আছে।'
                        : 'Phone and WhatsApp are the same number — that is fine.'}
                    </p>
                  );
                }
                return null;
              })()}
            </div>

            <Field label="Affiliate disclosure (EN)"><textarea className="input" rows={4} value={s.affiliate_disclosure_en || ''} onChange={e => setS({ ...s, affiliate_disclosure_en: e.target.value })} /></Field>
            <Field label="Affiliate disclosure (BN)"><textarea className="input font-bangla" rows={4} value={s.affiliate_disclosure_bn || ''} onChange={e => setS({ ...s, affiliate_disclosure_bn: e.target.value })} /></Field>
            <Field label="Contact note (EN)"><textarea className="input" rows={2} value={s.contact?.support_note_en || ''} onChange={e => setS({ ...s, contact: { ...s.contact, support_note_en: e.target.value } })} /></Field>
            <Field label="Contact note (BN)"><textarea className="input font-bangla" rows={2} value={s.contact?.support_note_bn || ''} onChange={e => setS({ ...s, contact: { ...s.contact, support_note_bn: e.target.value } })} /></Field>
          </div>
        </section>
      </div>

      <div className={`mt-4 rounded-2xl border p-4 text-[11.5px] leading-relaxed ${s.demo_mode ? 'border-amber-200 bg-amber-50/60 text-amber-800' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
        <b>{lang === 'bn' ? 'ডেমো মোড' : 'Demo mode'} — {s.demo_mode
          ? (lang === 'bn' ? 'চালু' : 'ON')
          : (lang === 'bn' ? 'বন্ধ (প্রোডাকশন)' : 'OFF (production)')}</b>
        <p className="mt-0.5">
          {s.demo_mode
            ? (lang === 'bn'
              ? 'সাইটে একটি হলুদ ডেমো ব্যানার দেখাবে এবং ক্যাশব্যাক কয়েক মিনিটে সেটেল হবে। ব্যবহারকারীদের দেখানোর আগে বন্ধ করুন।'
              : 'A yellow demo banner is shown to every visitor and cashback settles within minutes. Turn this off before real customers use the site.')
            : (lang === 'bn'
              ? 'সাইটে কোনো ডেমো ব্যানার নেই। ক্যাশব্যাক রিটার্ন পিরিয়ড শেষে সেটেল হবে।'
              : 'No demo banner is shown to visitors. Cashback settles at the end of the return period.')}
        </p>
        <label className="mt-2 flex items-center gap-2 font-bold">
          <input type="checkbox" checked={!!s.demo_mode} onChange={e => setS({ ...s, demo_mode: e.target.checked })} className="h-4 w-4 rounded text-amber-600" />
          {lang === 'bn' ? 'ডেমো মোড চালু করুন' : 'Enable demo mode'}
        </label>
      </div>
      {saved && <p className="mt-2 text-[12px] font-semibold text-emerald-600">✓ {t('a.settingsSaved')}</p>}
    </div>
  );
}
