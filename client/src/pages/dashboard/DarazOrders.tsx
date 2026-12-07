import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, FileImage, ShieldCheck } from 'lucide-react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { Field, Spinner, StatusChip } from '../../components/ui';
import ReceiptUploadForm from '../../components/ReceiptUploadForm';

export default function DarazOrders() {
  const { t, lang, fmt, pick } = useLang();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [clicks, setClicks] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [form, setForm] = useState({ daraz_order_id: '', product_id: '', click_code: '', purchase_date: '', customer_note: '' });
  const [screenshot, setScreenshot] = useState<string>('');
  const [shotName, setShotName] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/api/daraz-orders').then(setOrders).catch(() => setOrders([]));
  useEffect(() => {
    load();
    api.get('/api/daraz-clicks').then(setClicks).catch(() => {});
    api.get<any[]>('/api/products?type=affiliate&limit=60').then(setProducts).catch(() => {});
  }, []);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { setMsg({ type: 'err', text: lang === 'bn' ? 'স্ক্রিনশট ২MB এর কম হতে হবে' : 'Screenshot must be under 2 MB' }); return; }
    setShotName(f.name);
    const reader = new FileReader();
    reader.onload = () => setScreenshot(String(reader.result));
    reader.readAsDataURL(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try {
      await api.post('/api/daraz-orders', {
        daraz_order_id: form.daraz_order_id.trim(),
        product_id: form.product_id || undefined,
        click_code: form.click_code || undefined,
        purchase_date: form.purchase_date || undefined,
        customer_note: form.customer_note || undefined,
        screenshot: screenshot || undefined
      });
      setMsg({ type: 'ok', text: t('dr.submitted') });
      setForm({ daraz_order_id: '', product_id: '', click_code: '', purchase_date: '', customer_note: '' });
      setScreenshot(''); setShotName('');
      load();
    } catch (err: any) {
      setMsg({ type: 'err', text: err instanceof ApiError ? (err.data?.error || t('c.error')) : t('c.error') });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <ReceiptUploadForm onSuccess={load} />
      <div className="rounded-2xl border border-accent-200 bg-gradient-to-r from-accent-50 to-amber-50/70 p-5">
        <h1 className="flex items-center gap-2 text-lg font-extrabold text-accent-700"><ExternalLink size={18} /> {t('dr.title')}</h1>
        <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-600">{t('dr.instructions')}</p>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700"><ShieldCheck size={13} /> {t('dr.safeNote')}</p>
      </div>

      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5">
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label={t('dr.orderId') + ' *'}>
            <input className="input font-mono" required value={form.daraz_order_id} onChange={e => setForm(f => ({ ...f, daraz_order_id: e.target.value }))} placeholder="e.g. 123456789012" />
          </Field>
          <Field label={t('dr.product')}>
            <select className="input" value={form.product_id} onChange={e => setForm(f => ({ ...f, product_id: e.target.value }))}>
              <option value="">— {t('c.optional')} —</option>
              {products.map(p => <option key={p.id} value={p.id}>{pick(p, 'name')}</option>)}
            </select>
          </Field>
          <Field label={t('dr.clickId')} hint={clicks.length === 0 ? t('dr.noClicks') : undefined}>
            <select className="input font-mono" value={form.click_code} onChange={e => setForm(f => ({ ...f, click_code: e.target.value }))}>
              <option value="">— {t('c.optional')} —</option>
              {clicks.map(c => <option key={c.id} value={c.click_code}>{c.click_code} · {c.product_name}</option>)}
            </select>
          </Field>
          <Field label={t('dr.purchaseDate')}>
            <input type="date" className="input" value={form.purchase_date} onChange={e => setForm(f => ({ ...f, purchase_date: e.target.value }))} />
          </Field>
          <Field label={t('dr.screenshot')}>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-[12px] text-slate-500 hover:border-accent-400 hover:bg-accent-50/40">
              <FileImage size={16} className="text-accent-500" />
              <span className="truncate">{shotName || (lang === 'bn' ? 'PNG/JPG (সর্বোচ্চ ২MB)' : 'PNG/JPG (max 2 MB)')}</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onFile} className="hidden" />
            </label>
          </Field>
          <Field label={t('dr.note')}>
            <input className="input" value={form.customer_note} onChange={e => setForm(f => ({ ...f, customer_note: e.target.value }))} />
          </Field>
          <div className="sm:col-span-2">
            <button disabled={busy} className="rounded-xl bg-accent-500 px-6 py-2.5 text-[13px] font-bold text-white transition hover:bg-accent-600 disabled:opacity-60">
              {busy ? t('c.loading') : t('dr.submit')}
            </button>
          </div>
        </form>
        {msg && (
          <p className={`mt-3 rounded-xl px-3 py-2.5 text-[12px] font-semibold ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{msg.text}</p>
        )}
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-500" /> {t('dr.disclaimer')}
        </p>
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
        <h2 className="mb-3 text-[14px] font-extrabold text-slate-900">{t('dr.submittedOrders')}</h2>
        {orders === null ? <Spinner /> : orders.length === 0 ? (
          <p className="py-6 text-center text-[12.5px] text-slate-400">{t('dr.noSubmissions')}</p>
        ) : (
          <div className="space-y-2.5">
            {orders.map(o => (
              <div key={o.id} className="rounded-xl border border-slate-100 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[13px] font-bold text-slate-800">{o.daraz_order_id}</p>
                    <p className="text-[11px] text-slate-400">{o.product_name ? `${o.product_name} · ` : ''}{fmtDate(o.submitted_at, lang)}</p>
                  </div>
                  <StatusChip status={o.status} />
                </div>
                <p className="mt-1.5 text-[11.5px] text-slate-500">{t(`dr.status.${o.status}`)}</p>
                {(o.verified_commission > 0 || o.cashback_amount > 0) && (
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px]">
                    {o.verified_commission > 0 && <span className="rounded-lg bg-teal-50 px-2 py-1 font-semibold text-teal-700">{t('dr.confirmedCommission')}: {fmt(o.verified_commission)}</span>}
                    {o.cashback_amount > 0 && <span className="rounded-lg bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">{t('dr.cashbackAmount')}: {fmt(o.cashback_amount)}</span>}
                    {o.click_code && <span className="rounded-lg bg-slate-50 px-2 py-1 font-mono text-slate-500">{o.click_code}</span>}
                  </div>
                )}
                {o.status === 'rejected' && o.admin_note && (
                  <p className="mt-1.5 rounded-lg bg-red-50 px-2 py-1.5 text-[11px] text-red-600"><b>{t('dr.rejectionReason')}:</b> {o.admin_note}</p>
                )}
                {o.screenshot_path && (
                  <a href={`/api/daraz-orders/${o.id}/screenshot`} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline">
                    <FileImage size={12} /> {t('a.screenshot')}
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
        <h3 className="text-[13px] font-extrabold text-slate-800">{t('dr.howTrack')}</h3>
        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">{t('dr.trackExplain')}</p>
      </div>
    </div>
  );
}
