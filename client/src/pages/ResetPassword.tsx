import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { Field, Logo } from '../components/ui';

/* Reset password from an emailed link: /reset-password?token=... */
export default function ResetPassword() {
  const { t } = useLang();
  const [sp] = useSearchParams();
  const token = sp.get('token') || '';
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      await api.post('/api/auth/reset-password', { token, next, confirm });
      setDone(true);
    } catch (e: any) { setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error')); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-lift sm:p-8">
        <div className="mb-5 flex justify-center"><Logo /></div>
        <h1 className="text-center text-xl font-extrabold text-forest-900">{t('auth.resetTitle')}</h1>
        <p className="mt-1 text-center text-[13px] text-slate-500">{t('auth.resetSub')}</p>
        {!token ? (
          <p className="mt-5 rounded-lg bg-red-50 px-3 py-2 text-center text-[12px] font-semibold text-red-600">{t('auth.resetInvalid')}</p>
        ) : done ? (
          <div className="mt-5 space-y-3 text-center">
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-700">{t('auth.resetDone')}</p>
            <Link to="/login" className="inline-block rounded-xl bg-forest-900 px-5 py-2.5 text-[12px] font-bold text-white">{t('nav.login')}</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-3">
            <Field label={t('c.password')}><input className="input" type="password" minLength={8} required autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} /></Field>
            <Field label={t('c.confirmPassword')}><input className="input" type="password" minLength={8} required autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></Field>
            {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white disabled:opacity-60">{busy ? t('c.loading') : t('c.save')}</button>
          </form>
        )}
        <p className="mt-5 text-center text-[13px] text-slate-500">
          <Link to="/login" className="font-bold text-brand-700 hover:underline">{t('auth.forgotBack')}</Link>
        </p>
      </div>
    </div>
  );
}
