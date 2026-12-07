import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Info } from 'lucide-react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { useSite } from '../../lib/site';
import { Field, Modal, Spinner, StatusChip } from '../../components/ui';

export default function BookRequests() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const site = useSite();
  const [requests, setRequests] = useState<any[] | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  /* place-order modal state (same fields as checkout) */
  const [ordering, setOrdering] = useState<any | null>(null);
  const [ship, setShip] = useState({ name: '', phone: '', address: '', area: 'dhaka' });
  const [payMethod, setPayMethod] = useState<'bkash' | 'nagad' | 'cod'>('cod');
  const [trxId, setTrxId] = useState('');
  const [payNumber, setPayNumber] = useState('');
  const [orderErr, setOrderErr] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);
  const [placed, setPlaced] = useState<{ code: string; status: string } | null>(null);

  const load = () => api.get('/api/book-requests').then(setRequests).catch(() => setRequests([]));
  useEffect(() => { load(); }, []);

  const openOrder = (r: any) => {
    setOrdering(r);
    setShip({
      name: r.ship_name || user?.full_name || '',
      phone: r.phone || user?.mobile || '',
      address: r.ship_address || '',
      area: r.ship_area || 'dhaka'
    });
    setPayMethod('cod'); setTrxId(''); setPayNumber(user?.pay_number || '');
    setOrderErr(''); setPlaced(null);
  };

  const confirmPrice = async (r: any) => {
    setMsg(null); setBusyId(r.id);
    try {
      await api.post(`/api/book-requests/${r.id}/confirm`);
      setMsg({ type: 'ok', text: t('br.confirmedNote') });
      load();
    } catch (e: any) {
      setMsg({ type: 'err', text: e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error') });
    } finally { setBusyId(null); }
  };

  const delivery = ship.area === 'dhaka' ? (site?.settings.delivery_dhaka ?? 80) : (site?.settings.delivery_outside ?? 130);
  const payNum = site?.settings.payment_numbers?.[payMethod === 'cod' ? 'bkash' : payMethod]?.number || '';
  const placeOrder = async () => {
    if (!ordering) return;
    setOrderErr('');
    if (!ship.name.trim() || !ship.phone.trim() || !ship.address.trim()) { setOrderErr(lang === 'bn' ? 'ডেলিভারি তথ্য পূরণ করুন' : 'Please fill in delivery information'); return; }
    if (payMethod !== 'cod' && !trxId.trim()) { setOrderErr(lang === 'bn' ? 'ট্রানজেকশন আইডি দিন' : 'Enter the transaction ID'); return; }
    setOrderBusy(true);
    try {
      const res = await api.post<{ order_code: string; status: string }>(`/api/book-requests/${ordering.id}/place-order`, {
        ship: { name: ship.name, phone: ship.phone, address: ship.address, area: ship.area },
        pay_method: payMethod, trx_id: trxId || undefined, pay_number: payNumber || undefined
      });
      setPlaced({ code: res.order_code, status: res.status });
      load();
    } catch (e: any) {
      setOrderErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { setOrderBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 sm:p-5">
        <h1 className="flex items-center gap-2 text-lg font-extrabold text-forest-900"><BookOpen size={18} className="text-brand-600" /> {t('br.myRequests')}</h1>
        <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-600">{t('br.sub')}</p>
        <p className="mt-2 text-[11.5px] font-semibold text-amber-700">⚠ {t('br.noPromise')}</p>
        <Link to="/books" className="mt-3 inline-block rounded-xl bg-forest-900 px-4 py-2 text-[12.5px] font-bold text-white hover:bg-forest-800">{t('br.requestCta')}</Link>
      </div>

      {msg && (
        <p className={`rounded-xl px-3 py-2.5 text-[12px] font-semibold ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{msg.text}</p>
      )}

      {requests === null ? <Spinner /> : requests.length === 0 ? (
        <p className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-[12.5px] text-slate-400 shadow-card">{t('br.noRequests')}</p>
      ) : (
        <div className="space-y-2.5">
          {requests.map(r => (
            <div key={r.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[14px] font-extrabold text-slate-900">{r.title}</p>
                  <p className="text-[12px] text-slate-500">
                    {lang === 'bn' ? 'লেখক: ' : 'Author: '}{r.author}
                    {r.publisher ? ` · ${r.publisher}` : ''}{r.edition ? ` · ${r.edition}` : ''}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{fmtDate(r.created_at, lang)} · {r.phone}</p>
                </div>
                <StatusChip status={r.status} label={t(`br.status.${r.status}`)} />
              </div>

              <p className="mt-2 text-[12px] text-slate-500">{t(`br.status.${r.status}`)}</p>

              {r.status === 'quoted' && (
                <div className="mt-3 rounded-xl bg-emerald-50 p-3">
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px]">
                    <span><b className="text-slate-500">{t('br.quotedPrice')}:</b> <b className="text-emerald-800">{fmt(r.quoted_price)}</b></span>
                    {r.cashback_amount != null && <span><b className="text-slate-500">{t('c.cashback')}:</b> <b className="text-emerald-800">{fmt(r.cashback_amount)}</b></span>}
                    {r.store_name && <span><b className="text-slate-500">{t('br.foundAt')}:</b> {r.store_name}</span>}
                    {r.delivery_estimate && <span><b className="text-slate-500">{t('br.deliveryEstimate')}:</b> {r.delivery_estimate}</span>}
                  </div>
                  {r.cashback_amount > 0 && <p className="mt-1.5 text-[11.5px] font-semibold text-emerald-600">💰 {t('br.cashbackAfterDelivery', { n: fmt(r.cashback_amount) })}</p>}
                  <button onClick={() => confirmPrice(r)} disabled={busyId === r.id}
                    className="mt-3 rounded-xl bg-forest-900 px-5 py-2.5 text-[12.5px] font-bold text-white hover:bg-forest-800 disabled:opacity-60">
                    {busyId === r.id ? t('c.loading') : t('br.confirmPrice')}
                  </button>
                </div>
              )}

              {r.status === 'confirmed' && (
                <div className="mt-3">
                  <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-700">{t('br.confirmedNote')}</p>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-slate-600">
                    <span><b>{t('br.quotedPrice')}:</b> {fmt(r.quoted_price)}</span>
                    {r.cashback_amount != null && <span><b>{t('c.cashback')}:</b> <b className="text-emerald-700">{fmt(r.cashback_amount)}</b></span>}
                    {r.store_name && <span><b>{t('br.foundAt')}:</b> {r.store_name}</span>}
                    {r.delivery_estimate && <span><b>{t('br.deliveryEstimate')}:</b> {r.delivery_estimate}</span>}
                  </div>
                  {r.cashback_amount > 0 && <p className="mt-1.5 text-[11.5px] font-semibold text-emerald-600">💰 {t('br.cashbackAfterDelivery', { n: fmt(r.cashback_amount) })}</p>}
                  <button onClick={() => openOrder(r)} className="mt-3 rounded-xl bg-forest-900 px-5 py-2.5 text-[12.5px] font-bold text-white hover:bg-forest-800">
                    {t('br.placeOrder')}
                  </button>
                </div>
              )}

              {(r.status === 'ordered' || r.status === 'delivered') && r.order_code && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[12px] font-bold text-slate-700">{r.order_code}</span>
                  <Link to={`/dashboard/orders/${r.order_code}`} className="text-[12.5px] font-bold text-brand-700 hover:underline">{t('br.viewOrder')} →</Link>
                </div>
              )}

              {r.status === 'not_available' && (
                <p className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-[12px] font-semibold text-red-600">{t('br.status.not_available')}</p>
              )}
              {r.admin_note && r.status !== 'not_available' && (
                <p className="mt-2 text-[11.5px] text-slate-400">{r.admin_note}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ---- place order (same fields as checkout) ---- */}
      <Modal open={!!ordering} onClose={() => { setOrdering(null); setPlaced(null); }} title={ordering ? `${t('br.placeOrder')} — ${ordering.title}` : ''}>
        {ordering && !placed && (
          <div className="space-y-3">
            <div className="rounded-xl bg-slate-50 p-3 text-[12.5px] text-slate-600">
              <div className="flex justify-between"><span>{t('br.quotedPrice')}</span><b>{fmt(ordering.quoted_price)}</b></div>
              <div className="flex justify-between"><span>{t('c.delivery')}</span><b>{fmt(delivery)}</b></div>
              {ordering.cashback_amount > 0 && (
                <div className="flex justify-between text-emerald-700"><span>{t('c.cashback')}</span><b>+{fmt(ordering.cashback_amount)}</b></div>
              )}
              <div className="mt-1 flex justify-between border-t border-slate-200 pt-1.5 text-[14px]"><span className="font-extrabold">{t('c.total')}</span><b className="font-extrabold text-forest-900">{fmt(ordering.quoted_price + delivery)}</b></div>
              {ordering.cashback_amount > 0 && <p className="mt-1 text-[11.5px] font-semibold text-emerald-600">💰 {t('br.cashbackAfterDelivery', { n: fmt(ordering.cashback_amount) })}</p>}
              {payMethod !== 'cod' && <p className="mt-1 text-[11.5px] text-amber-700">{t('co.advance')}: {fmt(delivery)}</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('co.fullName')}><input className="input" value={ship.name} onChange={e => setShip(s => ({ ...s, name: e.target.value }))} /></Field>
              <Field label={t('co.phone')}><input className="input" inputMode="tel" value={ship.phone} onChange={e => setShip(s => ({ ...s, phone: e.target.value }))} /></Field>
            </div>
            <Field label={t('co.address')}>
              <textarea className="input" rows={2} value={ship.address} onChange={e => setShip(s => ({ ...s, address: e.target.value }))} />
            </Field>
            <div>
              <p className="label">{t('co.area')}</p>
              <div className="grid grid-cols-2 gap-2">
                {([['dhaka', t('co.dhaka', { n: site?.settings.delivery_dhaka ?? 80 })], ['outside', t('co.outside', { n: site?.settings.delivery_outside ?? 130 })]] as const).map(([v, l]) => (
                  <button key={v} onClick={() => setShip(s => ({ ...s, area: v }))}
                    className={`rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition ${ship.area === v ? 'border-forest-900 bg-forest-50 text-forest-900' : 'border-slate-200 text-slate-600'}`}>{l}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="label">{t('co.payment')}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {([['bkash', '🟪 ' + t('co.bkash')], ['nagad', '🟧 ' + t('co.nagad')], ['cod', '💵 ' + t('co.cod')]] as const).map(([v, l]) => (
                  <button key={v} onClick={() => setPayMethod(v)}
                    className={`rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition ${payMethod === v ? 'border-forest-900 bg-forest-50 text-forest-900' : 'border-slate-200 text-slate-600'}`}>{l}</button>
                ))}
              </div>
            </div>
            {payMethod !== 'cod' && (
              <div className="space-y-3">
                {payNum ? (
                  <div className="rounded-xl bg-sky-50 p-3 text-[12px] leading-relaxed text-sky-800">
                    <p className="flex items-start gap-1.5"><Info size={14} className="mt-0.5 shrink-0" />
                      {t('co.payInstruction', { n: delivery, num: payNum, method: payMethod === 'bkash' ? t('co.bkash') : t('co.nagad') })}
                    </p>
                  </div>
                ) : (
                  <p className="rounded-xl bg-amber-50 p-3 text-[12px] leading-relaxed text-amber-800">
                    {lang === 'bn' ? 'মোবাইল ব্যাংকিং নম্বর এখনো সেট করা হয়নি। ক্যাশ অন ডেলিভারি বেছে নিন, অথবা অর্ডারের পরে ড্যাশবোর্ডে পেমেন্ট নির্দেশনা পাবেন।' : 'Mobile-banking numbers have not been published yet. Choose Cash on Delivery, or place the order and you will receive payment instructions in your dashboard.'}
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t('co.trxId')}><input className="input font-mono" value={trxId} onChange={e => setTrxId(e.target.value)} placeholder="e.g. 8N7A2K9XYZ" /></Field>
                  <Field label={t('auth.payName') + ' (' + t('c.optional') + ')'}><input className="input" inputMode="tel" value={payNumber} onChange={e => setPayNumber(e.target.value)} /></Field>
                </div>
                <p className="text-[11px] text-amber-700">⚠ {lang === 'bn' ? 'পেমেন্ট ম্যানুয়ালি যাচাই করা হয়। কোনো স্বয়ংক্রিয় পেমেন্ট গেটওয়ে সংযুক্ত নেই।' : 'Payments are verified manually. No automated payment gateway is connected.'}</p>
              </div>
            )}
            {payMethod === 'cod' && <p className="rounded-xl bg-emerald-50 p-3 text-[12px] text-emerald-800">{t('co.codNote')}</p>}
            {orderErr && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{orderErr}</p>}
            <button onClick={placeOrder} disabled={orderBusy}
              className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white transition hover:bg-forest-800 disabled:opacity-60">
              {orderBusy ? t('c.loading') : t('br.placeOrder')}
            </button>
          </div>
        )}
        {ordering && placed && (
          <div className="py-4 text-center">
            <p className="text-4xl">✅</p>
            <h3 className="mt-3 text-lg font-extrabold text-forest-900">{t('br.orderPlaced')}</h3>
            <p className="mt-1 font-mono text-[13px] font-bold text-slate-700">{placed.code}</p>
            <p className="mt-2 rounded-xl bg-amber-50 px-4 py-2.5 text-[12px] font-semibold text-amber-800">
              {placed.status === 'payment_verification' ? t('co.payVerifyNote') : t('co.codNote')}
            </p>
            <Link to={`/dashboard/orders/${placed.code}`} className="mt-5 inline-block rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">{t('br.viewOrder')}</Link>
          </div>
        )}
      </Modal>
    </div>
  );
}
