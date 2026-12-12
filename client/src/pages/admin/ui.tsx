import React from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';
import { useLang } from '../../i18n';
import { Link } from 'react-router-dom';

export function AdminHead({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-lg font-extrabold tracking-tight text-forest-900 sm:text-xl">{title}</h1>
        {sub && <p className="mt-0.5 text-[12px] text-slate-500">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function KPI({ label, value, sub, tone = 'default', to }: { label: string; value: any; sub?: string; tone?: 'default' | 'green' | 'amber' | 'red' | 'blue'; to?: string }) {
  const tones = {
    default: 'bg-white text-slate-800 border-slate-100',
    green: 'bg-emerald-50 text-emerald-900 border-emerald-100',
    amber: 'bg-amber-50 text-amber-900 border-amber-100',
    red: 'bg-red-50 text-red-900 border-red-100',
    blue: 'bg-sky-50 text-sky-900 border-sky-100'
  };
  const inner = (<>
      <p className="text-[17px] font-extrabold leading-tight">{value}</p>
      <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wide opacity-60">{label}</p>
      {sub && <p className="mt-0.5 text-[10px] opacity-50">{sub}</p>}
    </>);
  const cls = `block rounded-2xl border p-3.5 shadow-card ${tones[tone]}`;
  return to ? <Link to={to} aria-label={label} className={`${cls} cursor-pointer transition hover:shadow-md active:scale-[.98]`}>{inner}</Link>
            : <div className={cls}>{inner}</div>;
}

export function PrivateField({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-2.5">
      <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-700">🔒 {label}</p>
      {children}
    </div>
  );
}

export function Money({ n }: { n: number | null | undefined }) {
  const { fmt } = useLang();
  return <span className="whitespace-nowrap font-semibold tabular-nums">{fmt(n ?? 0)}</span>;
}

/**
 * Visible failure state — replaces the old silent `catch(() => setX([]))`
 * pattern that made API problems look like "0 products".
 */
export function LoadError({ error, onRetry, compact }: { error: any; onRetry?: () => void; compact?: boolean }) {
  const { t, lang } = useLang();
  const status = error?.status;
  const isAuth = status === 401 || status === 403;
  const isNetwork = !status;
  const title = isAuth
    ? (lang === 'bn' ? 'সেশন মেয়াদোত্তীর্ণ বা অনুমতিহীন' : 'Session expired or not authorized')
    : isNetwork
      ? (lang === 'bn' ? 'API-তে পৌঁছানো যায়নি' : 'Could not reach the API')
      : `${lang === 'bn' ? 'লোড ব্যর্থ হয়েছে' : 'Failed to load'} (${status})`;
  const detail = error?.data?.error || error?.message || '';

  return (
    <div className={`rounded-2xl border border-red-200 bg-red-50/70 ${compact ? 'p-3' : 'p-5'} text-center`}>
      <span className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-full bg-white text-red-500 shadow-card">
        {isNetwork ? <WifiOff size={18} /> : <AlertTriangle size={18} />}
      </span>
      <p className="text-[13px] font-extrabold text-red-700">{title}</p>
      {detail && <p className="mx-auto mt-1 max-w-md text-[11.5px] text-red-600/80">{detail}</p>}
      {isAuth && (
        <p className="mx-auto mt-1 max-w-md text-[11px] text-red-600/70">
          {lang === 'bn'
            ? 'আবার লগ ইন করুন — সেশন কুকি বা টোকেন পাওয়া যায়নি।'
            : 'Please sign in again — the session cookie/token was not accepted.'}
        </p>
      )}
      <div className="mt-3 flex items-center justify-center gap-2">
        {onRetry && (
          <button onClick={onRetry} className="flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2 text-[11.5px] font-bold text-white hover:bg-forest-800">
            <RefreshCw size={13} /> {t('c.reset') === 'Reset' ? 'Retry' : 'আবার চেষ্টা'}
          </button>
        )}
        {isAuth && (
          <a href="/login?next=/admin" className="rounded-xl border border-red-300 bg-white px-4 py-2 text-[11.5px] font-bold text-red-700">
            {t('nav.login')}
          </a>
        )}
      </div>
    </div>
  );
}

export function TableEmpty({ cols, text }: { cols: number; text: string }) {
  return <tr><td colSpan={cols} className="py-10 text-center text-[12px] text-slate-400">{text}</td></tr>;
}
