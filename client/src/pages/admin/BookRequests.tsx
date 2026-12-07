import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { useSite } from '../../lib/site';
import { Modal, Spinner, StatusChip } from '../../components/ui';
import { AdminHead, LoadError, Money } from './ui';
import { useFetch } from '../../lib/useFetch';

const STATUSES = ['pending', 'quoted', 'confirmed', 'ordered', 'delivered', 'not_available'];

export default function BookRequests() {
  const { t, lang, fmt } = useLang();
  const { push } = useToast();
  const site = useSite();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data: listData, error: listError, loading: listLoading, reload: reloadList } = useFetch<any[]>(`/api/admin/book-requests?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}) })}`, [q, status]);
  const list = listData;
  const [detail, setDetail] = useState<any | null>(null);
  const [quotedPrice, setQuotedPrice] = useState('');
  const [buyCost, setBuyCost] = useState('');
  const [storeName, setStoreName] = useState('');
  const [deliveryEstimate, setDeliveryEstimate] = useState('');
  const [note, setNote] = useState('');

  /* create-order form (same fields as checkout; prefilled from the request) */
  const [ship, setShip] = useState({ name: '', phone: '', address: '', area: 'dhaka' });
  const [payMethod, setPayMethod] = useState<'bkash' | 'nagad' | 'cod'>('cod');
  const [trxId, setTrxId] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);

  const open = async (s: any) => {
    const d = await api.get(`/api/admin/book-requests/${s.id}`);
    setDetail(d);
    setQuotedPrice(d.quoted_price != null ? String(d.quoted_price) : '');
    setBuyCost(d.buy_cost != null ? String(d.buy_cost) : '');
    setStoreName(d.store_name || '');
    setDeliveryEstimate(d.delivery_estimate || '');
    setNote('');
    setShip({
      name: d.ship_name || d.full_name || '',
      phone: d.phone || d.mobile || '',
      address: d.ship_address || '',
      area: d.ship_area || 'dhaka'
    });
    setPayMethod('cod'); setTrxId('');
  };
  const refresh = async () => {
    await reloadList();
    if (detail) { const d = await api.get(`/api/admin/book-requests/${detail.id}`); setDetail(d); }
  };

  const quote = async () => {
    if (!detail) return;
    try {
      const r = await api.post(`/api/admin/book-requests/${detail.id}/quote`, {
        quoted_price: Number(quotedPrice), buy_cost: buyCost === '' ? undefined : Number(buyCost),
        store_name: storeName, delivery_estimate: deliveryEstimate || undefined, admin_note: note || undefined
      });
      push(`✓ ${t('a.quotePrice')} · ${fmt(r.quoted_price)} · ${t('c.cashback')} ${fmt(r.cashback_amount)}`);
      if (r.margin_warning) push(t('br.noMarginWarn'), 'error');
      setNote(''); refresh();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };

  /* Live cashback preview: 40% of (quoted price − buy cost), whole taka. */
  const qPrice = Number(quotedPrice);
  const qCost = Number(buyCost);
  const qCashback = qPrice > 0 && buyCost !== '' && Number.isFinite(qCost) && qCost >= 0
    ? Math.max(0, Math.round(0.4 * (qPrice - qCost))) : null;
  const qNoMargin = qCashback !== null && qCost >= qPrice;
  const notAvailable = async () => {
    if (!detail) return;
    try {
      await api.post(`/api/admin/book-requests/${detail.id}/not-available`, { admin_note: note || undefined });
      push(`✓ ${t('br.status.not_available')}`);
      setNote(''); refresh();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };
  const createOrder = async () => {
    if (!detail) return;
    if (!ship.name.trim() || !ship.phone.trim() || !ship.address.trim()) { push(lang === 'bn' ? 'ডেলিভারি তথ্য পূরণ করুন' : 'Please fill in delivery information', 'error'); return; }
    if (payMethod !== 'cod' && !trxId.trim()) { push(lang === 'bn' ? 'ট্রানজেকশন আইডি দিন' : 'Enter the transaction ID', 'error'); return; }
    setOrderBusy(true);
    try {
      const r = await api.post(`/api/admin/book-requests/${detail.id}/create-order`, {
        ship: { name: ship.name, phone: ship.phone, address: ship.address, area: ship.area },
        pay_method: payMethod, trx_id: trxId || undefined
      });
      push(`✓ ${t('br.orderPlaced')} · ${r.order_code}`);
      refresh();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
    finally { setOrderBusy(false); }
  };

  return (
    <div>
      <AdminHead title={t('a.bookRequests')} sub={lang === 'bn' ? 'সাইটে নেই এমন বইয়ের অনুরোধ — দোকান চেক করে আসল দাম জানান, তারপর অর্ডার করুন। দাম জানানোর আগে কখনো দাম বা ক্যাশব্যাকের প্রতিশ্রুতি দেবেন না।' : 'Requests for books that are not listed — check the bookstores, quote a real price, then order. Never promise a price or cashback before quoting.'} />
      <div className="mb-3 flex flex-wrap gap-2">
        <input className="input max-w-xs py-2 text-[12px]" placeholder={lang === 'bn' ? 'বই, লেখক, ফোন, নাম, ইমেইল…' : 'Book, author, phone, name, email…'} value={q} onChange={e => setQ(e.target.value)} />
        <select className="input max-w-[220px] py-2 text-[12px]" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">{t('c.allStatus')}</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
        </select>
      </div>

      {listLoading && !list ? <Spinner /> : listError && !list ? <LoadError error={listError} onRetry={reloadList} /> : (
        <div className="table-wrap">
          <table className="table min-w-[820px]">
            <thead><tr><th>{t('br.bookTitle')}</th><th>{t('a.customers2')}</th><th>{t('br.quotedPrice')}</th><th>{t('c.date')}</th><th>{t('c.status')}</th><th /></tr></thead>
            <tbody>
              {list.map(s => (
                <tr key={s.id}>
                  <td>
                    <p className="text-[12px] font-bold text-slate-800">{s.title}</p>
                    <p className="max-w-[200px] truncate text-[10.5px] text-slate-400">{s.author}{s.publisher ? ` · ${s.publisher}` : ''}</p>
                  </td>
                  <td>
                    <p className="text-[12px] text-slate-700">{s.full_name}</p>
                    <p className="text-[10px] text-slate-400">{s.email} · {s.phone}</p>
                  </td>
                  <td className="text-[11.5px]">{s.quoted_price != null ? <Money n={s.quoted_price} /> : <span className="text-slate-300">—</span>}</td>
                  <td className="whitespace-nowrap text-[11px] text-slate-400">{fmtDate(s.created_at, lang)}</td>
                  <td><StatusChip status={s.status} label={t(`br.status.${s.status}`)} /></td>
                  <td><button onClick={() => open(s)} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-200">{t('a.review')}</button></td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-[12px] text-slate-400">{t('a.noBookRequests')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `${detail.title}` : ''} wide>
        {detail && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={detail.status} label={t(`br.status.${detail.status}`)} />
              <span className="text-[11.5px] text-slate-500">{detail.full_name} · {detail.email} · {detail.phone}</span>
            </div>

            <div className="grid gap-2 text-[11.5px] text-slate-600 sm:grid-cols-2">
              <p><b>{t('br.author')}:</b> {detail.author}</p>
              <p><b>{t('br.publisher')}:</b> {detail.publisher || '—'}</p>
              <p><b>{t('br.edition')}:</b> {detail.edition || '—'}</p>
              <p><b>{t('c.date')}:</b> {fmtDate(detail.created_at, lang)}</p>
              {detail.ship_address && <p className="sm:col-span-2"><b>{t('br.shipAddress')}:</b> {detail.ship_address} ({detail.ship_area || '—'})</p>}
              {detail.notes && <p className="sm:col-span-2"><b>{t('c.note')}:</b> {detail.notes}</p>}
              {detail.quoted_price != null && (
                <p className="sm:col-span-2"><b>{t('br.quotedPrice')}:</b> {fmt(detail.quoted_price)}
                  {detail.buy_cost != null && <span className="text-slate-400"> · {t('br.buyCost')}: {fmt(detail.buy_cost)}</span>}
                  {detail.cashback_amount != null && <span className="font-bold text-emerald-700"> · {t('c.cashback')}: {fmt(detail.cashback_amount)}</span>}
                </p>
              )}
              {detail.admin_note && <p className="sm:col-span-2"><b>{t('a.adminNote')}:</b> {detail.admin_note}</p>}
              {detail.order_code && (
                <p className="sm:col-span-2"><b>{t('br.viewOrder')}:</b>{' '}
                  <Link to="/admin/orders" className="font-mono font-bold text-brand-700 hover:underline">{detail.order_code}</Link>
                  {detail.order && <span className="text-slate-400"> · {detail.order.status} · {fmt(detail.order.total)}</span>}
                </p>
              )}
            </div>

            {['pending', 'quoted'].includes(detail.status) && (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-emerald-800"><BookOpen size={12} /> {t('a.quotePrice')}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="label">{t('br.quotedPrice')} (৳) *</label>
                    <input className="input" type="number" min="1" value={quotedPrice} onChange={e => setQuotedPrice(e.target.value)} placeholder="e.g. 450" />
                  </div>
                  <div>
                    <label className="label">{t('br.buyCost')} (৳) *</label>
                    <input className="input" type="number" min="0" value={buyCost} onChange={e => setBuyCost(e.target.value)} placeholder="e.g. 380" />
                    <p className="mt-1 text-[10.5px] text-slate-400">{t('br.buyCostHint')}</p>
                  </div>
                  <div>
                    <label className="label">{t('a.storeFoundAt')} *</label>
                    <input className="input" value={storeName} onChange={e => setStoreName(e.target.value)} placeholder="e.g. Rokomari" />
                  </div>
                  <div>
                    <label className="label">{t('br.deliveryEstimate')}</label>
                    <input className="input" value={deliveryEstimate} onChange={e => setDeliveryEstimate(e.target.value)} placeholder={lang === 'bn' ? 'যেমন: ৩–৫ কর্মদিবস' : 'e.g. 3–5 working days'} />
                  </div>
                </div>
                {qCashback !== null && (
                  <div className={`mt-2 rounded-lg px-3 py-2 text-[12px] font-bold ${qNoMargin ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
                    {t('br.cashbackPreview')}: {fmt(qCashback)}
                    {qNoMargin && <span className="mt-0.5 block font-semibold">⚠ {t('br.noMarginWarn')}</span>}
                  </div>
                )}
                <div className="mt-2">
                  <label className="label">{t('a.adminNote')}</label>
                  <input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder={lang === 'bn' ? 'গ্রাহককে দেখানো নোট…' : 'Note shown to the customer…'} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button onClick={quote} className="rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-emerald-700">{t('a.quotePrice')}</button>
                  <button onClick={notAvailable} className="rounded-lg bg-red-100 px-3 py-2 text-[11px] font-bold text-red-700 hover:bg-red-200">{t('a.markNotAvailable')}</button>
                </div>
              </div>
            )}

            {detail.status === 'confirmed' && (
              <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-3">
                <p className="mb-2 text-[11px] font-bold text-sky-800">{t('a.createOrder')} — {t('br.quotedPrice')}: {fmt(detail.quoted_price)} {detail.store_name ? `· ${detail.store_name}` : ''}{detail.cashback_amount > 0 ? ` · ${t('c.cashback')}: ${fmt(detail.cashback_amount)}` : ''}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="label">{t('co.fullName')}</label>
                    <input className="input" value={ship.name} onChange={e => setShip(s => ({ ...s, name: e.target.value }))} />
                  </div>
                  <div>
                    <label className="label">{t('co.phone')}</label>
                    <input className="input" inputMode="tel" value={ship.phone} onChange={e => setShip(s => ({ ...s, phone: e.target.value }))} />
                  </div>
                </div>
                <div className="mt-2">
                  <label className="label">{t('co.address')}</label>
                  <input className="input" value={ship.address} onChange={e => setShip(s => ({ ...s, address: e.target.value }))} />
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="label">{t('co.area')}</label>
                    <select className="input" value={ship.area} onChange={e => setShip(s => ({ ...s, area: e.target.value }))}>
                      <option value="dhaka">{t('co.dhaka', { n: site?.settings.delivery_dhaka ?? 80 })}</option>
                      <option value="outside">{t('co.outside', { n: site?.settings.delivery_outside ?? 130 })}</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">{t('co.payment')}</label>
                    <select className="input" value={payMethod} onChange={e => setPayMethod(e.target.value as any)}>
                      <option value="cod">{t('co.cod')}</option>
                      <option value="bkash">{t('co.bkash')}</option>
                      <option value="nagad">{t('co.nagad')}</option>
                    </select>
                  </div>
                </div>
                {payMethod !== 'cod' && (
                  <div className="mt-2">
                    <label className="label">{t('co.trxId')}</label>
                    <input className="input font-mono" value={trxId} onChange={e => setTrxId(e.target.value)} placeholder="e.g. 8N7A2K9XYZ" />
                  </div>
                )}
                <button onClick={createOrder} disabled={orderBusy} className="mt-3 rounded-lg bg-forest-900 px-4 py-2 text-[11px] font-bold text-white hover:bg-forest-800 disabled:opacity-60">
                  {orderBusy ? t('c.loading') : t('a.createOrder')}
                </button>
              </div>
            )}

            {detail.events?.length > 0 && (
              <div>
                <p className="mb-1 text-[11px] font-bold text-slate-500">{t('a.quoteHistory')}</p>
                <ul className="space-y-1">
                  {detail.events.map((ev: any) => (
                    <li key={ev.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10.5px] text-slate-500">
                      <b>{ev.actor_name || ev.actor_role || '—'}</b> · {ev.previous_status ? `${ev.previous_status} → ` : ''}<b>{ev.new_status}</b> · {fmtDate(ev.created_at, lang)}{ev.note && <> · {ev.note}</>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
