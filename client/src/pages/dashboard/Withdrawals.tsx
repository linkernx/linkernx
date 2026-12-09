import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, Info } from 'lucide-react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { useSite } from '../../lib/site';
import { Field, Spinner, StatusChip } from '../../components/ui';

export default function Withdrawals() {
  const { t, lang, fmt } = useLang();
  const { user, refresh } = useAuth();
  const site = useSite();
  const [list, setList] = useState<any[] | null>(null);
  const [form, setForm] = useState({ amount: '', method: (user?.pay_type as any) || 'bkash', pay_number: user?.pay_number || '' });
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const min = site?.settings.min_withdrawal ?? 500;
  const available = user?.wallet?.available ?? 0;

  const load = () => api.get('/api/withdrawals').then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try {
      await api.post('/api/withdrawals', { amount: Number(form.amount), method: form.method, pay_number: form.pay_number });
      setMsg({ type: 'ok', text: t('w.requested') });
      setForm(f => ({ ...f, amount: '' }));
      await refresh(); load();
    } catch (err: any) {
      setMsg({ type: 'err', text: err instanceof ApiError ? (err.data?.error || t('c.error')) : t('c.error') });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-extrabold text-forest-900"><ArrowRightLeft size={20} className="text-brand-600" /> {t('dash.withdrawals')}</h1>
        <p className="text-[12px] text-slate-500">{t('w.minWithdrawal', { n: fmt(min).replace('৳', '') })} · {lang === 'bn' ? 'উপলব্ধ' : 'Available'}: <b>{fmt(available)}</b></p>
      </div>

      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5">
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
          <Field label={t('w.amount')}>
            <input className="input" type="number" min={min} max={available} required value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder={String(min)} />
          </Field>
          <Field label={t('w.method')}>
            <select className="input" value={form.method} onChange={e => setForm(f => ({ ...f, method: e.target.value as any }))}>
              <option value="bkash">bKash</option>
              <option value="rocket">Rocket</option>
            </select>
          </Field>
          <Field label={t('w.number')}>
            <input className="input" inputMode="tel" required value={form.pay_number} onChange={e => setForm(f => ({ ...f, pay_number: e.target.value }))} />
          </Field>
          <div className="sm:col-span-3">
            <button disabled={busy || available < min} className="rounded-xl bg-forest-900 px-6 py-2.5 text-[13px] font-bold text-white disabled:opacity-50">
              {busy ? t('c.loading') : t('w.request')}
            </button>
          </div>
        </form>
        {msg && <p className={`mt-3 rounded-xl px-3 py-2.5 text-[12px] font-semibold ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{msg.text}</p>}
        {available < min && (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-amber-50 p-3 text-[11.5px] text-amber-800">
            <Info size={14} className="mt-0.5 shrink-0" /> {lang === 'bn' ? `সর্বনিম্ন ${fmt(min)} নিশ্চিত ক্যাশব্যাক হলে উইথড্র করা যাবে।` : `You need at least ${fmt(min)} in confirmed cashback to request a withdrawal.`}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white shadow-card">
        <h2 className="border-b border-slate-50 px-4 py-3 text-[14px] font-extrabold text-slate-900">{t('dash.withdrawals')}</h2>
        {list === null ? <Spinner /> : list.length === 0 ? (
          <p className="py-10 text-center text-[12.5px] text-slate-400">{t('w.noWithdrawals')}</p>
        ) : (
          <div className="table-wrap border-0">
            <table className="table">
              <thead><tr><th>{t('c.date')}</th><th>{t('c.amount')}</th><th>{t('w.method')}</th><th>{t('c.status')}</th><th>{t('c.note')}</th></tr></thead>
              <tbody>
                {list.map(w => (
                  <tr key={w.id}>
                    <td className="whitespace-nowrap text-[11px] text-slate-400">{fmtDate(w.created_at, lang)}</td>
                    <td className="text-[13px] font-extrabold text-slate-800">{fmt(w.amount)}</td>
                    <td className="text-[12px] capitalize text-slate-600">{w.method} · {w.pay_number}</td>
                    <td><StatusChip status={w.status} /></td>
                    <td className="text-[11px] text-slate-400">{w.admin_note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
