import React, { useEffect, useState } from 'react';
import { IdCard, Save, Wallet } from 'lucide-react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { Field } from '../../components/ui';

export default function Profile() {
  const { t, lang, fmt } = useLang();
  const { user, refresh, setUser } = useAuth();
  const [profile, setProfile] = useState({ full_name: user?.full_name || '', email: user?.email || '' });
  const [pay, setPay] = useState({ pay_number: user?.pay_number || '', confirm_pay_number: '', pay_type: (user?.pay_type as any) || 'bkash' });
  const [msg1, setMsg1] = useState('');
  const [msg2, setMsg2] = useState('');
  const [err2, setErr2] = useState('');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg1('');
    try {
      const r = await api.put('/api/auth/profile', profile);
      setUser(r.user); setMsg1(t('c.saved'));
    } catch (e: any) { setMsg1(e instanceof ApiError ? e.data?.error : t('c.error')); }
  };
  const savePay = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg2(''); setErr2('');
    try {
      await api.put('/api/auth/pay-number', pay);
      await refresh();
      setMsg2(t('c.saved')); setPay(p => ({ ...p, confirm_pay_number: '' }));
    } catch (e: any) { setErr2(e instanceof ApiError ? e.data?.error : t('c.error')); }
  };

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-xl font-extrabold text-forest-900"><IdCard size={20} className="text-brand-600" /> {t('dash.profile')}</h1>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-3 text-[14px] font-extrabold text-slate-900">{t('dash.profile')}</h2>
          <form onSubmit={saveProfile} className="space-y-3">
            <Field label={t('auth.fullName')}><input className="input" value={profile.full_name} onChange={e => setProfile(p => ({ ...p, full_name: e.target.value }))} /></Field>
            <Field label={t('auth.email')} hint={user?.email_verified ? '✓ verified' : (lang === 'bn' ? 'যাচাই করা হয়নি' : 'Not verified')}>
              <input className="input" type="email" value={profile.email} onChange={e => setProfile(p => ({ ...p, email: e.target.value }))} />
            </Field>
            <Field label={t('auth.mobile')} hint={lang === 'bn' ? 'মোবাইল নম্বর পরিবর্তন সাপোর্টের মাধ্যমে' : 'Mobile number changes are handled via support'}>
              <input className="input bg-slate-50" value={user?.mobile || '—'} disabled />
            </Field>
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-slate-400">{t('dash.joinDate')}: {fmtDate(user?.created_at || '', lang)}</p>
              <button className="flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white"><Save size={13} /> {t('c.save')}</button>
            </div>
            {msg1 && <p className="text-[11.5px] font-semibold text-emerald-600">{msg1}</p>}
          </form>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-extrabold text-slate-900"><Wallet size={15} className="text-brand-600" /> {t('dash.paymentNumbers')}</h2>
          <p className="mb-3 rounded-xl bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-500">
            {lang === 'bn' ? 'পেমেন্ট নম্বর পরিবর্তন লগ করা হয় এবং ক্যাশব্যাক উইথড্র এই নম্বরেই হয়।' : 'Payment-number changes are logged, and cashback withdrawals are paid to this number.'}
          </p>
          <form onSubmit={savePay} className="space-y-3">
            <Field label={t('auth.payName')}><input className="input" inputMode="tel" value={pay.pay_number} onChange={e => setPay(p => ({ ...p, pay_number: e.target.value }))} required /></Field>
            <Field label={t('auth.confirmPay')}><input className="input" inputMode="tel" value={pay.confirm_pay_number} onChange={e => setPay(p => ({ ...p, confirm_pay_number: e.target.value }))} required /></Field>
            <div className="flex gap-2">
              {(['bkash', 'rocket'] as const).map(v => (
                <button type="button" key={v} onClick={() => setPay(p => ({ ...p, pay_type: v }))}
                  className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold capitalize ${pay.pay_type === v ? 'border-forest-900 bg-forest-50 text-forest-900' : 'border-slate-200 text-slate-500'}`}>{v}</button>
              ))}
            </div>
            <button className="rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white">{t('c.save')}</button>
            {msg2 && <p className="text-[11.5px] font-semibold text-emerald-600">{msg2}</p>}
            {err2 && <p className="text-[11.5px] font-semibold text-red-600">{err2}</p>}
          </form>
        </section>
      </div>
    </div>
  );
}
