import React, { useState } from 'react';
import { KeyRound, MailCheck, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { Field, TrustNote } from '../../components/ui';

export default function Security() {
  const { t, lang } = useLang();
  const { user, refresh } = useAuth();
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [code, setCode] = useState('');
  const [vMsg, setVMsg] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [busy, setBusy] = useState(false);

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault(); setPwMsg(null); setBusy(true);
    try {
      await api.put('/api/auth/password', pw);
      setPwMsg({ ok: true, text: t('c.saved') }); setPw({ current: '', next: '', confirm: '' });
    } catch (e: any) { setPwMsg({ ok: false, text: e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error') }); }
    finally { setBusy(false); }
  };
  /* TEMPORARY (2026-12-08): admin forgot the current password, so the
     form above cannot be used. Admin session IS the authorization.
     REMOVE this section and its endpoint once a new password is set. */
  const [adminPw, setAdminPw] = useState({ next: '', confirm: '' });
  const [adminPwMsg, setAdminPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const setOwnPw = async (e: React.FormEvent) => {
    e.preventDefault(); setAdminPwMsg(null); setBusy(true);
    try {
      await api.put('/api/admin/set-own-password', adminPw);
      setAdminPwMsg({ ok: true, text: t('c.saved') }); setAdminPw({ next: '', confirm: '' });
    } catch (e: any) { setAdminPwMsg({ ok: false, text: e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error') }); }
    finally { setBusy(false); }
  };
  const verify = async () => {
    setVMsg('');
    try { await api.post('/api/auth/verify-email', { code }); await refresh(); setVMsg('✓ ' + t('c.saved')); }
    catch (e: any) { setVMsg(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error')); }
  };
  const resend = async () => {
    const r = await api.post('/api/auth/resend-code');
    if (r.code) setDemoCode(r.code);
  };

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-xl font-extrabold text-forest-900"><ShieldCheck size={20} className="text-brand-600" /> {t('dash.security')}</h1>

      {!user?.email_verified && (
        <section className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
          <h2 className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-amber-800"><MailCheck size={15} /> {t('auth.verifyTitle')}</h2>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <input className="input max-w-[160px] text-center font-mono tracking-[.3em]" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" />
            <button onClick={verify} disabled={code.length !== 6} className="rounded-xl bg-forest-900 px-4 py-2.5 text-[12px] font-bold text-white disabled:opacity-50">{t('auth.verify')}</button>
            <button onClick={resend} className="text-[11.5px] font-bold text-amber-700 hover:underline">{t('auth.resend')}</button>
          </div>
          {demoCode && <p className="mt-2 text-[11px] font-semibold text-amber-700">{t('auth.demoCode', { code: demoCode })}</p>}
          {vMsg && <p className="mt-1 text-[11.5px] font-semibold text-amber-800">{vMsg}</p>}
        </section>
      )}

      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5">
        <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-extrabold text-slate-900"><KeyRound size={15} className="text-brand-600" /> {t('c.password')}</h2>
        <form onSubmit={changePw} className="grid gap-3 sm:grid-cols-3">
          <Field label={lang === 'bn' ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}><input className="input" type="password" required value={pw.current} onChange={e => setPw(p => ({ ...p, current: e.target.value }))} /></Field>
          <Field label={lang === 'bn' ? 'নতুন পাসওয়ার্ড' : 'New password'}><input className="input" type="password" minLength={8} required value={pw.next} onChange={e => setPw(p => ({ ...p, next: e.target.value }))} /></Field>
          <Field label={t('c.confirmPassword')}><input className="input" type="password" minLength={8} required value={pw.confirm} onChange={e => setPw(p => ({ ...p, confirm: e.target.value }))} /></Field>
          <div className="sm:col-span-3">
            <button disabled={busy} className="rounded-xl bg-forest-900 px-5 py-2.5 text-[12px] font-bold text-white disabled:opacity-60">{busy ? t('c.loading') : t('c.save')}</button>
            {pwMsg && <p className={`mt-2 text-[11.5px] font-semibold ${pwMsg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{pwMsg.text}</p>}
          </div>
        </form>
        <div className="mt-3"><TrustNote>{lang === 'bn' ? 'পাসওয়ার্ড scrypt দিয়ে হ্যাশ করা হয় এবং কখনো লগ বা ক্লায়েন্টে সংরক্ষণ হয় না।' : 'Passwords are hashed with scrypt and never logged or stored client-side.'}</TrustNote></div>
      </section>

      {user?.role === 'admin' && (
        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-extrabold text-slate-900"><KeyRound size={15} className="text-brand-600" /> {lang === 'bn' ? 'অ্যাডমিন পাসওয়ার্ড বদলান (বর্তমান পাসওয়ার্ড ছাড়া)' : 'Change admin password (without current password)'}</h2>
          <form onSubmit={setOwnPw} className="grid gap-3 sm:grid-cols-2">
            <Field label={lang === 'bn' ? 'নতুন পাসওয়ার্ড' : 'New password'}><input className="input" type="password" minLength={8} required value={adminPw.next} onChange={e => setAdminPw(p => ({ ...p, next: e.target.value }))} /></Field>
            <Field label={t('c.confirmPassword')}><input className="input" type="password" minLength={8} required value={adminPw.confirm} onChange={e => setAdminPw(p => ({ ...p, confirm: e.target.value }))} /></Field>
            <div className="sm:col-span-2">
              <button disabled={busy} className="rounded-xl bg-forest-900 px-5 py-2.5 text-[12px] font-bold text-white disabled:opacity-60">{busy ? t('c.loading') : t('c.save')}</button>
              {adminPwMsg && <p className={`mt-2 text-[11.5px] font-semibold ${adminPwMsg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{adminPwMsg.text}</p>}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
