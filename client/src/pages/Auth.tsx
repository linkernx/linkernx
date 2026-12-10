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
  const [verify, setVerify] = useState<{ demo: boolean; code?: string; required?: boolean } | null>(null);
  const [vcode, setVcode] = useState('');
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotErr, setForgotErr] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNext, setForgotNext] = useState('');
  const [forgotConfirm, setForgotConfirm] = useState('');
  const [forgotDone, setForgotDone] = useState(false);
  const [forgotResetErr, setForgotResetErr] = useState('');
  const [forgotResetBusy, setForgotResetBusy] = useState(false);

  const sendForgot = async () => {
    setForgotErr(''); setForgotBusy(true);
    try {
      await api.post('/api/auth/forgot-password', { email: forgotEmail });
      setForgotSent(true);
    } catch (e: any) {
      const msg = e instanceof ApiError ? (e.data?.error || '') : '';
      setForgotErr(msg === 'email_not_configured' || msg === 'email_failed' ? t('auth.forgotNote') : (msg || t('c.error')));
    } finally { setForgotBusy(false); }
  };

  const submitForgotReset = async () => {
    setForgotResetErr(''); setForgotResetBusy(true);
    try {
      await api.post('/api/auth/reset-password', { email: forgotEmail, code: forgotCode, next: forgotNext, confirm: forgotConfirm });
      setForgotDone(true);
    } catch (e: any) {
      setForgotResetErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { setForgotResetBusy(false); }
  };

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
        <div className="hidden flex-col justify-between bg-emerald-50 p-8 text-forest-900 md:flex">
          <Logo />
          <div>
            <h2 className="text-2xl font-extrabold leading-tight">
              {lang === 'bn' ? 'এক অ্যাকাউন্টে কেনাকাটা, ট্র্যাকিং ও ক্যাশব্যাক' : 'One account for shopping, tracking and cashback'}
            </h2>
            <ul className="mt-5 space-y-3 text-[13px] text-slate-600">
              {[
                lang === 'bn' ? '✓ রিবহলাইফ স্টোর ও পার্টনার ডিল' : '✓ RibhLife Store & Partner Deals',
                lang === 'bn' ? '✓ প্রতিটি ক্যাশব্যাক লেনদেন অডিটযোগ্য' : '✓ Every cashback transaction auditable',
                lang === 'bn' ? '✓ নিশ্চিত ক্যাশব্যাক বিকাশ/রকেটে উইথড্র' : '✓ Withdraw confirmed cashback to bKash/Rocket',
                lang === 'bn' ? '✓ পার্টনার ডিলে ক্যাশব্যাক' : '✓ Cashback on partner deals'
              ].map(x => <li key={x}>{x}</li>)}
            </ul>
          </div>
          <p className="text-[11px] text-slate-400">{lang === 'bn' ? 'পাসওয়ার্ড সবসময় হ্যাশড অবস্থায় সংরক্ষিত হয়।' : 'Passwords are always stored hashed.'}</p>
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
            forgot ? (
              <div className="mt-5 space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <h2 className="text-[15px] font-extrabold text-forest-900">{t('auth.forgot')}</h2>
                {forgotDone ? (
                  <p className="text-[12px] font-semibold leading-relaxed text-emerald-700">{t('auth.resetDone')}</p>
                ) : forgotSent ? (
                  <>
                    <p className="text-[12px] font-semibold leading-relaxed text-emerald-700">{t('auth.forgotSent')}</p>
                    <Field label={t('auth.resetCode')}><input className="input text-center font-mono text-lg tracking-[.4em]" inputMode="numeric" maxLength={6} value={forgotCode} onChange={e => setForgotCode(e.target.value.replace(/\D/g, ''))} /></Field>
                    <Field label={t('c.password')}><input className="input" type="password" minLength={8} required autoComplete="new-password" value={forgotNext} onChange={e => setForgotNext(e.target.value)} /></Field>
                    <Field label={t('c.confirmPassword')}><input className="input" type="password" minLength={8} required autoComplete="new-password" value={forgotConfirm} onChange={e => setForgotConfirm(e.target.value)} /></Field>
                    {forgotResetErr && <p className="text-[11.5px] font-semibold leading-relaxed text-red-600">{forgotResetErr}</p>}
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={submitForgotReset} disabled={forgotResetBusy || forgotCode.length !== 6 || !forgotNext} className="rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white disabled:opacity-60">{forgotResetBusy ? t('c.loading') : t('auth.resetSave')}</button>
                      <button type="button" onClick={sendForgot} disabled={forgotBusy} className="text-[12px] font-semibold text-slate-500 hover:underline disabled:opacity-60">{t('auth.resend')}</button>
                    </div>
                  </>
                ) : (
                  <>
                    <Field label={t('auth.email')}><input className="input" type="email" required value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} /></Field>
                    {forgotErr && <p className="text-[11.5px] font-semibold leading-relaxed text-red-600">{forgotErr}</p>}
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={sendForgot} disabled={forgotBusy || !forgotEmail} className="rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white disabled:opacity-60">{forgotBusy ? t('c.loading') : t('auth.forgotSend')}</button>
                      <button type="button" onClick={() => setForgot(false)} className="text-[12px] font-semibold text-slate-500 hover:underline">{t('auth.forgotBack')}</button>
                    </div>
                  </>
                )}
                <button type="button" onClick={() => setForgot(false)} className="text-[12px] font-semibold text-slate-500 hover:underline">{t('auth.forgotBack')}</button>
              </div>
            ) : (
            <form onSubmit={doLogin} className="mt-5 space-y-3">
              <Field label={t('auth.email')}><input className="input" type="email" required autoComplete="email" value={form.email} onChange={e => set('email', e.target.value)} /></Field>
              <Field label={t('c.password')}>
                <div className="relative">
                  <input className="input pr-10" type={showPw ? 'text' : 'password'} required autoComplete="current-password" value={form.password} onChange={e => set('password', e.target.value)} />
                  <button type="button" onClick={() => setShowPw(s => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Toggle password">{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                </div>
              </Field>
              <button type="button" onClick={() => { setForgotEmail(form.email); setForgotSent(false); setForgotErr(''); setForgotCode(''); setForgotNext(''); setForgotConfirm(''); setForgotDone(false); setForgotResetErr(''); setForgot(v => !v); }} className="text-[12px] font-semibold text-brand-700 hover:underline">{t('auth.forgot')}</button>
              {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
              <button disabled={busy} className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white transition hover:bg-forest-800 disabled:opacity-60">
                {busy ? t('c.loading') : t('nav.login')}
              </button>
            </form>
            )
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
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">{lang === 'bn' ? 'পেমেন্ট তথ্য (ঐচ্ছিক — ক্যাশব্যাক উইথড্রর জন্য)' : 'Payment details (optional — for cashback withdrawals)'}</p>
                <p className="mb-2 text-[11px] leading-relaxed text-slate-400">{lang === 'bn' ? 'এখন না দিলে পরে প্রোফাইল থেকে বা উইথড্র করার সময় দিতে পারবেন।' : 'You can add this later from your profile or when you withdraw.'}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Field label={t('auth.payName')} error={errs.pay_number}><input className={`input ${errs.pay_number ? 'input-err' : ''}`} inputMode="tel" placeholder="01XXXXXXXXX" value={form.pay_number} onChange={e => set('pay_number', e.target.value)} /></Field>
                  <Field label={t('auth.confirmPay')} error={errs.confirm_pay_number}><input className={`input ${errs.confirm_pay_number ? 'input-err' : ''}`} inputMode="tel" placeholder="01XXXXXXXXX" value={form.confirm_pay_number} onChange={e => set('confirm_pay_number', e.target.value)} /></Field>
                </div>
                <div className="mt-2 flex gap-2">
                  {(['bkash', 'rocket'] as const).map(v => (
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

          {/* Google Sign-In removed: no OAuth credentials exist on this
              deployment, so the button only showed "setup required" and did
              nothing when clicked. Email + password sign-in is the way in. */}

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
