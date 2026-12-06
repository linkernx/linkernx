import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { useAuth } from '../lib/store';
import { setToken } from '../lib/api';
import { Field, Logo, TrustNote } from '../components/ui';

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const { t, lang } = useLang();
  const { user, login, refresh, setUser } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const next = sp.get('next') || '/';
  const reason = sp.get('reason');

  const [form, setForm] = useState({
    full_name: '', email: '', mobile: '', password: '', confirm_password: '',
    pay_number: '', confirm_pay_number: '', pay_type: 'bkash', referral_code: ''
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleOk, setGoogleOk] = useState(false);
  const [verify, setVerify] = useState<{ demo: boolean; code?: string; required?: boolean } | null>(null);
  const [vcode, setVcode] = useState('');
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    api.get<{ configured: boolean }>('/api/auth/google-status').then(r => setGoogleOk(r.configured)).catch(() => {});
  }, []);
  useEffect(() => {
    if (user && !verify) {
      if (next.startsWith('/go/')) window.location.href = next;
      else nav(next, { replace: true });
    }
  }, [user, verify]); // eslint-disable-line

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      await login(form.email, form.password);
    } catch (e: any) {
      setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { setBusy(false); }
  };

  const doRegister = async (e: React.FormEvent) => {
    e.preventDefault(); setErrs({}); setErr(''); setBusy(true);
    try {
      const r = await api.post<{ user: any; token?: string; verification: { required: boolean; demo_mode: boolean; code?: string } }>('/api/auth/register', form);
      if (r.token) setToken(r.token);
      setUser(r.user);
      if (r.verification?.required) setVerify({ demo: r.verification.demo_mode, code: r.verification.code });
      else if (next.startsWith('/go/')) window.location.href = next;
      else nav(next, { replace: true });
    } catch (e: any) {
      if (e instanceof ApiError && e.data?.errors) setErrs(e.data.errors);
      else setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { setBusy(false); }
  };

  const submitVerify = async () => {
    setErr(''); setBusy(true);
    try {
      await api.post('/api/auth/verify-email', { code: vcode });
      await refresh();
      if (next.startsWith('/go/')) window.location.href = next;
      else nav(next, { replace: true });
    } catch (e: any) { setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error')); }
    finally { setBusy(false); }
  };

  if (verify) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-lift sm:p-8">
          <div className="mb-5 flex justify-center"><Logo /></div>
          <h1 className="text-center text-xl font-extrabold text-forest-900">{t('auth.verifyTitle')}</h1>
          <p className="mt-1 text-center text-[13px] text-slate-500">{t('auth.verifySub')}</p>
          {verify.demo && verify.code && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[12px] font-medium text-amber-800">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {t('auth.demoCode', { code: verify.code })}
            </div>
          )}
          <div className="mt-5 space-y-3">
            <Field label={t('auth.verifyCode')}>
              <input className="input text-center font-mono text-lg tracking-[.4em]" inputMode="numeric" maxLength={6} value={vcode} onChange={e => setVcode(e.target.value.replace(/\D/g, ''))} />
            </Field>
            {err && <p className="text-[12px] font-semibold text-red-600">{err}</p>}
            <button onClick={submitVerify} disabled={busy || vcode.length !== 6}
              className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white disabled:opacity-50">{t('auth.verify')}</button>
            <button onClick={() => nav(next.startsWith('/go/') ? next : '/dashboard')} className="w-full text-[12px] font-semibold text-slate-400 hover:text-slate-600">
              {lang === 'bn' ? 'এখনই করে নিন — পরে যাচাই করুন' : 'Skip for now — verify later from your dashboard'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-8">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-lift md:grid-cols-2">
        <div className="hidden flex-col justify-between bg-forest-950 p-8 text-white md:flex">
          <Logo light />
          <div>
            <h2 className="text-2xl font-extrabold leading-tight">
              {lang === 'bn' ? 'এক অ্যাকাউন্টে কেনাকাটা, ট্র্যাকিং ও ক্যাশব্যাক' : 'One account for shopping, tracking and cashback'}
            </h2>
            <ul className="mt-5 space-y-3 text-[13px] text-emerald-100/80">
              {[
                lang === 'bn' ? '✓ লিংকারনেক্স স্টোর ও পার্টনার ডিল' : '✓ Linkernx Store & Partner Deals',
                lang === 'bn' ? '✓ প্রতিটি ক্যাশব্যাক লেনদেন অডিটযোগ্য' : '✓ Every cashback transaction auditable',
                lang === 'bn' ? '✓ নিশ্চিত ক্যাশব্যাক বিকাশ/নগদে উইথড্র' : '✓ Withdraw confirmed cashback to bKash/Nagad',
                lang === 'bn' ? '✓ ডারাজ অর্ডার আইডি সাবমিশন' : '✓ Submit & track Daraz order IDs'
              ].map(x => <li key={x}>{x}</li>)}
            </ul>
          </div>
          <p className="text-[11px] text-emerald-100/50">{lang === 'bn' ? 'পাসওয়ার্ড সবসময় হ্যাশড অবস্থায় সংরক্ষিত হয়।' : 'Passwords are always stored hashed.'}</p>
        </div>

        <div className="p-6 sm:p-8">
          <div className="mb-5 md:hidden"><Logo /></div>
          {reason === 'affiliate_login' && (
            <div className="mb-4 rounded-xl bg-accent-50 p-3 text-[12px] font-medium leading-relaxed text-accent-800">
              🔒 {t('auth.affiliateLoginReason')}
            </div>
          )}
          {sp.get('admin') && (
            <div className="mb-4 rounded-xl bg-forest-50 p-3 text-[12px] font-semibold text-forest-900">🔒 {t('a.restricted')}</div>
          )}
          <h1 className="text-xl font-extrabold text-forest-900">{mode === 'login' ? t('auth.loginTitle') : t('auth.registerTitle')}</h1>
          <p className="mt-0.5 text-[13px] text-slate-500">{mode === 'login' ? t('auth.loginSub') : t('auth.registerSub')}</p>

          {mode === 'login' ? (
            <form onSubmit={doLogin} className="mt-5 space-y-3">
              <Field label={t('auth.email')}><input className="input" type="email" required autoComplete="email" value={form.email} onChange={e => set('email', e.target.value)} /></Field>
              <Field label={t('c.password')}>
                <div className="relative">
                  <input className="input pr-10" type={showPw ? 'text' : 'password'} required autoComplete="current-password" value={form.password} onChange={e => set('password', e.target.value)} />
                  <button type="button" onClick={() => setShowPw(s => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Toggle password">{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                </div>
              </Field>
              <button type="button" onClick={() => setForgot(true)} className="text-[12px] font-semibold text-brand-700 hover:underline">{t('auth.forgot')}</button>
              {forgot && <p className="rounded-lg bg-slate-50 p-2.5 text-[11.5px] leading-relaxed text-slate-500">{t('auth.forgotNote')}</p>}
              {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
              <button disabled={busy} className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white transition hover:bg-forest-800 disabled:opacity-60">
                {busy ? t('c.loading') : t('nav.login')}
              </button>
            </form>
          ) : (
            <form onSubmit={doRegister} className="mt-5 space-y-3">
              <Field label={t('auth.fullName')} error={errs.full_name}><input className={`input ${errs.full_name ? 'input-err' : ''}`} required value={form.full_name} onChange={e => set('full_name', e.target.value)} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('auth.email')} error={errs.email}><input className={`input ${errs.email ? 'input-err' : ''}`} type="email" required autoComplete="email" value={form.email} onChange={e => set('email', e.target.value)} /></Field>
                <Field label={t('auth.mobile')} error={errs.mobile}><input className={`input ${errs.mobile ? 'input-err' : ''}`} inputMode="tel" placeholder="01XXXXXXXXX" required value={form.mobile} onChange={e => set('mobile', e.target.value)} /></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('c.password')} error={errs.password}>
                  <input className={`input ${errs.password ? 'input-err' : ''}`} type="password" minLength={8} required autoComplete="new-password" value={form.password} onChange={e => set('password', e.target.value)} />
                </Field>
                <Field label={t('c.confirmPassword')} error={errs.confirm_password}>
                  <input className={`input ${errs.confirm_password ? 'input-err' : ''}`} type="password" minLength={8} required autoComplete="new-password" value={form.confirm_password} onChange={e => set('confirm_password', e.target.value)} />
                </Field>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">{lang === 'bn' ? 'পেমেন্ট তথ্য (ক্যাশব্যাক উইথড্রর জন্য)' : 'Payment details (for cashback withdrawals)'}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Field label={t('auth.payName')} error={errs.pay_number}><input className={`input ${errs.pay_number ? 'input-err' : ''}`} inputMode="tel" placeholder="01XXXXXXXXX" required value={form.pay_number} onChange={e => set('pay_number', e.target.value)} /></Field>
                  <Field label={t('auth.confirmPay')} error={errs.confirm_pay_number}><input className={`input ${errs.confirm_pay_number ? 'input-err' : ''}`} inputMode="tel" placeholder="01XXXXXXXXX" required value={form.confirm_pay_number} onChange={e => set('confirm_pay_number', e.target.value)} /></Field>
                </div>
                <div className="mt-2 flex gap-2">
                  {(['bkash', 'nagad'] as const).map(v => (
                    <button type="button" key={v} onClick={() => set('pay_type', v)}
                      className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold capitalize ${form.pay_type === v ? 'border-forest-900 bg-white text-forest-900' : 'border-slate-200 text-slate-500'}`}>{v}</button>
                  ))}
                </div>
              </div>
              <Field label={t('auth.referralOpt')} error={errs.referral_code}>
                <input className={`input uppercase ${errs.referral_code ? 'input-err' : ''}`} value={form.referral_code} onChange={e => set('referral_code', e.target.value.toUpperCase())} placeholder="LNXXXXXX" />
              </Field>
              <p className="text-[11px] text-slate-400">{t('auth.onePerMobile')}</p>
              {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
              <button disabled={busy} className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white transition hover:bg-forest-800 disabled:opacity-60">
                {busy ? t('c.loading') : t('nav.register')}
              </button>
            </form>
          )}

          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-100" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">or</span>
            <span className="h-px flex-1 bg-slate-100" />
          </div>
          <button
            onClick={() => setErr(t('auth.googleUnavailable'))}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-[13px] font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.4 6.1 29.5 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.4 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.2 5.2C36.9 39.1 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/></svg>
            {t('auth.google')}
            {!googleOk && <span className="chip bg-amber-50 text-amber-700">{lang === 'bn' ? 'সেটআপ প্রয়োজন' : 'setup required'}</span>}
          </button>
          {err && mode === 'login' && <p className="mt-2 text-center text-[11px] text-slate-400">{err.includes('Google') ? err : ''}</p>}

          <p className="mt-5 text-center text-[13px] text-slate-500">
            {mode === 'login' ? t('auth.noAccount') : t('auth.haveAccount')}{' '}
            <Link to={`${mode === 'login' ? '/register' : '/login'}${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-bold text-brand-700 hover:underline">
              {mode === 'login' ? t('nav.register') : t('nav.login')}
            </Link>
          </p>
          <div className="mt-4"><TrustNote>{lang === 'bn' ? 'আপনার পাসওয়ার্ড scrypt দিয়ে হ্যাশ করা হয় — কখনো প্লেইনটেক্সটে সংরক্ষণ হয় না।' : 'Your password is hashed with scrypt — never stored in plaintext.'}</TrustNote></div>
        </div>
      </div>
    </div>
  );
}
