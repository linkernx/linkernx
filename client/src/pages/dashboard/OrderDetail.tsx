import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, CreditCard, MapPin, Truck } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { ImageWithFallback, Spinner, StatusChip } from '../../components/ui';
import CashbackTracker from '../../components/CashbackTracker';
import { useSite } from '../../lib/site';

const STEPS = ['payment_verification', 'confirmed', 'processing', 'shipped', 'delivered'];

export default function OrderDetail() {
  const { code } = useParams();
  const { t, lang, fmt, pick } = useLang();
  const site = useSite();
  const [o, setO] = useState<any | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => { api.get(`/api/orders/${code}`).then(setO).catch(() => setErr(true)); }, [code]);

  if (err) return <div className="py-16 text-center text-sm font-semibold text-slate-500">{t('c.notFound')} · <Link to="/dashboard/orders" className="link">{t('dash.orders')}</Link></div>;
  if (!o) return <Spinner />;

  const stepIdx = o.status === 'delivered' ? 4 : o.status === 'returned' || o.status === 'cancelled' ? -1 : Math.max(0, STEPS.indexOf(o.status === 'pending_payment' ? 'payment_verification' : o.status));
  const returnDays = site?.settings.return_period_days ?? 7;

  return (
    <div className="space-y-4">
      <Link to="/dashboard/orders" className="inline-flex items-center gap-1 text-[12px] font-bold text-slate-500 hover:text-brand-700"><ArrowLeft size={14} /> {t('dash.orders')}</Link>

      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold text-forest-900">{o.code}</h1>
            <p className="text-[11.5px] text-slate-400">{fmtDate(o.created_at, lang)}</p>
          </div>
          <StatusChip status={o.status} />
        </div>

        {['returned', 'cancelled'].includes(o.status) ? (
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-[12px] font-semibold text-slate-500">
            {o.status === 'cancelled' ? t('dr.status.cancelled') : t('dr.status.cancelled')} {t('o.noCashback')}
          </div>
        ) : (
          <div className="mt-5">
            <div className="relative flex justify-between">
              <div className="absolute left-3 right-3 top-3 h-0.5 bg-slate-100" />
              <div className="absolute left-3 top-3 h-0.5 bg-brand-500 transition-all" style={{ width: `${(Math.max(0, stepIdx) / (STEPS.length - 1)) * 100}%`, maxWidth: 'calc(100% - 24px)' }} />
              {STEPS.map((s, i) => (
                <div key={s} className="relative z-10 flex flex-col items-center gap-1.5" style={{ width: `${100 / STEPS.length}%` }}>
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ring-4 ring-white ${i <= stepIdx ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-400'}`}>{i < stepIdx ? '✓' : i + 1}</span>
                  <span className={`text-center text-[9.5px] font-semibold leading-tight ${i <= stepIdx ? 'text-brand-800' : 'text-slate-400'}`}>{t(`o.status.${s}`)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <h2 className="mb-3 text-[14px] font-extrabold text-slate-900">{t('o.items')}</h2>
            <div className="space-y-2.5">
              {o.items.map((it: any) => (
                <div key={it.id} className="flex gap-3">
                  <Link to={`/product/${it.slug}`} className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-50">
                    <ImageWithFallback src={it.images?.[0]} alt={pick(it, 'name')} className="h-full w-full object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="line-2 text-[12.5px] font-semibold text-slate-700">{pick(it, 'name')}</p>
                    <p className="text-[11px] text-slate-400">{it.variant ? JSON.parse(it.variant) && Object.entries(JSON.parse(it.variant)).map(([k, v]) => `${k}: ${v}`).join(' · ') : ''} × {it.qty}</p>
                  </div>
                  <p className="text-[12.5px] font-bold text-slate-700">{fmt(it.price * it.qty)}</p>
                </div>
              ))}
            </div>
            <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[12.5px]">
              <div className="flex justify-between"><dt className="text-slate-500">{t('c.subtotal')}</dt><dd>{fmt(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t('c.delivery')}</dt><dd>{fmt(o.delivery_charge)}</dd></div>
              <div className="flex justify-between text-[14px] font-extrabold"><dt>{t('c.total')}</dt><dd className="text-forest-900">{fmt(o.total)}</dd></div>
            </dl>
          </section>

          {/* three-stage tracker: delivered -> return window -> wallet */}
          {o.cashback_state && <CashbackTracker state={o.cashback_state} />}

          {o.cashback && (
            <section className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-600">{t('o.cashbackFor')}</p>
                  <p className="text-lg font-extrabold text-emerald-800">{fmt(o.cashback.amount)}</p>
                </div>
                <StatusChip status={o.cashback.status} />
              </div>
              {o.cashback.status === 'pending' && (
                <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-emerald-700">
                  <Clock size={13} /> {t('o.cashbackPending')} ({t('o.returnPeriod')}: {t('o.days', { n: returnDays })})
                </p>
              )}
            </section>
          )}
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold text-slate-900"><Truck size={15} className="text-brand-600" /> {t('co.shipping')}</h2>
            <p className="text-[12.5px] font-semibold text-slate-700">{o.ship_name}</p>
            <p className="text-[12px] text-slate-500">{o.ship_phone}</p>
            <p className="mt-1 flex items-start gap-1 text-[12px] text-slate-500"><MapPin size={13} className="mt-0.5 shrink-0" /> {o.ship_address}, {o.ship_area === 'dhaka' ? (lang === 'bn' ? 'ঢাকা' : 'Dhaka') : (lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka')}</p>
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold text-slate-900"><CreditCard size={15} className="text-brand-600" /> {t('o.payMethod')}</h2>
            <p className="text-[12.5px] font-semibold capitalize text-slate-700">{o.pay_method === 'cod' ? t('co.cod') : o.pay_method}</p>
            {o.trx_id && <p className="mt-0.5 text-[11.5px] text-slate-400">{t('o.trxId')}: <span className="font-mono">{o.trx_id}</span></p>}
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-700">
                  {lang === 'bn' ? 'অ্যাডভান্স পেমেন্ট স্ট্যাটাস:' : 'Advance Status:'}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                  o.payment_status === 'verified' || o.status === 'confirmed'
                    ? 'bg-emerald-100 text-emerald-800'
                    : o.status === 'shipped' || o.status === 'delivered'
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {o.status === 'shipped' || o.status === 'delivered'
                    ? (lang === 'bn' ? 'প্যাকড / ডিসপ্যাচড' : 'Packed/Dispatched')
                    : o.payment_status === 'verified' || o.status === 'confirmed'
                    ? (lang === 'bn' ? 'ভেরিফায়েড' : 'Verified')
                    : (lang === 'bn' ? 'অ্যাডভান্স যাচাই পেন্ডিং' : 'Advance Pending Verification')}
                </span>
              </div>
              <p className="mt-2 text-slate-600">
                bKash / Rocket: <span className="font-mono font-bold text-slate-900">01871016476</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText('01871016476')}
                  className="ml-2 rounded bg-white px-2 py-0.5 text-[10.5px] font-bold text-brand-700 ring-1 ring-slate-200 hover:bg-slate-100"
                >
                  {lang === 'bn' ? 'কপি' : 'Copy'}
                </button>
              </p>
              <p className="mt-1 text-[10.5px] text-slate-500">
                {lang === 'bn'
                  ? 'TrxID ফরম্যাট: ৮–১২ অক্ষরের আলফানিউমেরিক কোড (যেমন: 8N7A2K9XYZ)।'
                  : 'TrxID format: 8–12 alphanumeric characters (e.g. 8N7A2K9XYZ).'}
              </p>
            </div>
            {o.payments?.map((pm: any) => (
              <div key={pm.created_at} className="mt-1.5 flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                <span className="text-[11px] font-semibold capitalize text-slate-500">{pm.method} · {fmt(pm.amount)}</span>
                <StatusChip status={pm.status} label={pm.status} />
              </div>
            ))}
          </section>

          {o.admin_note && (
            <section className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4 text-[12px] text-amber-800">
              <b>{t('c.note')}:</b> {o.admin_note}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
