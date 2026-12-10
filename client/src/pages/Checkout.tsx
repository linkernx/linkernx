import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { useAuth, useCart } from '../lib/store';
import { useSite } from '../lib/site';
import { telHref, waHref, supportDisplay } from '../lib/phone';
import { Field, Price, Spinner } from '../components/ui';

export default function Checkout() {
  const { t, fmt, lang } = useLang();
  const { user } = useAuth();
  const cart = useCart();
  const site = useSite();
  const nav = useNavigate();

  const [ship, setShip] = useState({ name: user?.full_name || '', phone: user?.mobile || '', address: '', area: 'dhaka' });
  const [payMethod, setPayMethod] = useState<'bkash' | 'rocket' | 'cod'>('cod');
  const [trxId, setTrxId] = useState('');
  const [payNumber, setPayNumber] = useState(user?.pay_number || '');
  const [voucher, setVoucher] = useState('');
  const [voucherApplied, setVoucherApplied] = useState<{ code: string; discount: number } | null>(null);
  const [voucherErr, setVoucherErr] = useState('');
  // An applied voucher survives navigating away and back within the same
  // tab session (sessionStorage). Only the CODE is stored — the discount is
  // always re-validated against the current cart subtotal on restore, and
  // the server re-computes it again at order time, so a stale amount can
  // never be charged.
  const VOUCHER_KEY = 'ribhlife-voucher';
  const voucherRestored = useRef(false);
  useEffect(() => {
    if (voucherRestored.current || !cart.items.length) return;
    voucherRestored.current = true;
    let code = '';
    try { code = sessionStorage.getItem(VOUCHER_KEY) || ''; } catch { /* ignore */ }
    if (!code) return;
    setVoucher(code);
    const q = `code=${encodeURIComponent(code)}&spend=${cart.subtotal}`;
    api.get<any>('/api/public/voucher?' + q).then(r => {
      if (r?.valid && Number(r.discount || 0) > 0) setVoucherApplied({ code: r.code, discount: Number(r.discount) });
      else { try { sessionStorage.removeItem(VOUCHER_KEY); } catch { /* ignore */ } }
    }).catch(() => { /* leave the voucher box empty on restore failure */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ code: string; status: string } | null>(null);

  const delivery = ship.area === 'dhaka' ? (site?.settings.delivery_dhaka ?? 80) : (site?.settings.delivery_outside ?? 130);
  const discount = voucherApplied?.discount || 0;
  const total = Math.max(0, cart.subtotal - discount) + delivery;
  const advance = payMethod === 'cod' ? 0 : delivery;
  const payNum = site?.settings.payment_numbers?.[payMethod === 'cod' ? 'bkash' : payMethod]?.number || '';

  const applyVoucher = async () => {
    setVoucherErr('');
    if (!voucher.trim()) return;
    // Send the cart subtotal so the server can return the EXACT money off
    // (a flat "৳50 off" voucher cannot be computed without it).
    try {
      const q = `code=${encodeURIComponent(voucher.trim())}&spend=${cart.subtotal}`;
      const r = await api.get<any>('/api/public/voucher?' + q).catch(() => null);
      if (!r) { setVoucherErr(lang === 'bn' ? 'ভাউচার যাচাই করা যায়নি — আবার চেষ্টা করুন।' : 'Could not check the voucher — please try again.'); return; }
      if (!r.valid) {
        if (r.reason === 'not_found') setVoucherErr(lang === 'bn' ? 'এই কোডটি নেই।' : 'That voucher code does not exist.');
        else if (r.reason === 'expired') setVoucherErr(lang === 'bn' ? 'এই ভাউচারের মেয়াদ শেষ।' : 'That voucher has expired.');
        else if (r.reason === 'min_spend') setVoucherErr(lang === 'bn' ? `সর্বনিম্ন ৳${r.min_spend} অর্ডার লাগবে।` : `This voucher needs a minimum order of ৳${r.min_spend}.`);
        else setVoucherErr(t('cart.voucherInvalid'));
        return;
      }
      const off = Number(r.discount || 0);
      if (!off) { setVoucherErr(lang === 'bn' ? 'এই অর্ডারে এই ভাউচার কোনো ছাড় দেয় না।' : 'This voucher gives no discount on this order.'); return; }
      setVoucherApplied({ code: r.code, discount: off });
      try { sessionStorage.setItem(VOUCHER_KEY, r.code); } catch { /* ignore */ }
    } catch {
      setVoucherErr(lang === 'bn' ? 'ভাউচার যাচাই করা যায়নি।' : 'Could not check the voucher.');
    }
  };

  const placeOrder = async () => {
    setErr('');
    if (!ship.name.trim() || !ship.phone.trim() || !ship.address.trim()) { setErr(lang === 'bn' ? 'ডেলিভারি তথ্য পূরণ করুন' : 'Please fill in delivery information'); return; }
    if (payMethod !== 'cod' && payNum && !trxId.trim()) { setErr(lang === 'bn' ? 'ট্রানজেকশন আইডি দিন' : 'Enter the transaction ID'); return; }
    setBusy(true);
    try {
      const r = await api.post<{ order_code: string; status: string }>('/api/checkout', {
        items: cart.items.map(i => ({ productId: i.productId, qty: i.qty, variant: i.variant })),
        ship: { name: ship.name, phone: ship.phone, address: ship.address, area: ship.area },
        pay_method: payMethod, trx_id: trxId || undefined, pay_number: payNumber || undefined,
        customer_note: note || undefined, voucher_code: voucherApplied?.code
      });
      cart.clear();
      try { sessionStorage.removeItem(VOUCHER_KEY); } catch { /* ignore */ }
      setDone({ code: r.order_code, status: r.status });
    } catch (e: any) {
      setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="container-app flex flex-col items-center py-16 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-600"><CheckCircle2 size={32} /></span>
        <h1 className="mt-4 text-xl font-extrabold text-forest-900 sm:text-2xl">{t('co.success')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('co.successSub', { code: done.code })}</p>
        <p className="mt-3 max-w-md rounded-xl bg-amber-50 px-4 py-2.5 text-[12px] font-semibold text-amber-800">
          {done.status === 'payment_verification' ? t('co.payVerifyNote') : t('co.codNote')}
        </p>
        <div className="mt-6 flex gap-2">
          <Link to={`/dashboard/orders/${done.code}`} className="rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">{t('dash.orders')}</Link>
          <Link to="/store" className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-600">{t('cart.continue')}</Link>
        </div>
      </div>
    );
  }

  if (!cart.items.length) {
    return <div className="container-app py-16 text-center">
      <p className="text-lg font-bold text-slate-600">{t('cart.empty')}</p>
      <Link to="/store" className="link mt-3 inline-block">{t('cart.continue')}</Link>
    </div>;
  }

  return (
    <div className="container-app py-6">
      <h1 className="mb-5 text-xl font-extrabold text-forest-900 sm:text-2xl">{t('co.title')}</h1>
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5">
            <h2 className="mb-4 text-base font-extrabold text-slate-900">{t('co.shipping')}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('co.fullName')}><input className="input" value={ship.name} onChange={e => setShip(s => ({ ...s, name: e.target.value }))} /></Field>
              <Field label={t('co.phone')}><input className="input" inputMode="tel" placeholder="01XXXXXXXXX" value={ship.phone} onChange={e => setShip(s => ({ ...s, phone: e.target.value }))} /></Field>
            </div>
            <div className="mt-3">
              <Field label={t('co.address')}>
                <textarea className="input" rows={2} value={ship.address} onChange={e => setShip(s => ({ ...s, address: e.target.value }))} placeholder={lang === 'bn' ? 'বাসা, রোড, এলাকা, জেলা' : 'House, road, area, district'} />
              </Field>
            </div>
            <div className="mt-3">
              <p className="label">{t('co.area')}</p>
              <div className="grid grid-cols-2 gap-2">
                {([['dhaka', t('co.dhaka', { n: site?.settings.delivery_dhaka ?? 80 })], ['outside', t('co.outside', { n: site?.settings.delivery_outside ?? 130 })]] as const).map(([v, l]) => (
                  <button key={v} onClick={() => setShip(s => ({ ...s, area: v }))}
                    className={`rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition ${ship.area === v ? 'border-forest-900 bg-forest-50 text-forest-900' : 'border-slate-200 text-slate-600'}`}>{l}</button>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5">
            <h2 className="mb-3 text-base font-extrabold text-slate-900">{t('co.payment')}</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {([
                ['cod', t('co.cod'), 'border-emerald-600 bg-emerald-600 text-white', 'border-emerald-200 text-emerald-700'],
                ['bkash', t('co.bkash'), 'border-[#e2136e] bg-[#e2136e] text-white', 'border-pink-200 text-[#e2136e]'],
                ['rocket', t('co.rocket'), 'border-[#8c3494] bg-[#8c3494] text-white', 'border-purple-200 text-[#8c3494]']
              ] as const).map(([v, l, on, off]) => (
                <button key={v} onClick={() => setPayMethod(v)}
                  className={`rounded-xl border px-3 py-2.5 text-[12.5px] font-bold transition ${payMethod === v ? on : `border-slate-200 bg-white ${off}`}`}>{l}</button>
              ))}
            </div>

            {payMethod !== 'cod' ? (
              <div className="mt-3 space-y-3">
                {payNum ? (
                  <div className="rounded-xl bg-sky-50 p-3 text-[12px] leading-relaxed text-sky-800">
                    <p className="mb-1.5 flex flex-wrap items-baseline gap-1.5">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wide text-sky-700">
                        {payMethod === 'bkash' ? t('co.bkash') : t('co.rocket')} {lang === 'bn' ? 'নম্বর' : 'number'}
                      </span>
                      <span className="font-mono text-[15px] font-extrabold tracking-wide text-sky-900">{payNum}</span>
                    </p>
                    <p className="flex items-start gap-1.5"><Info size={14} className="mt-0.5 shrink-0" />
                      {t('co.payInstruction', { n: advance, num: payNum, method: payMethod === 'bkash' ? t('co.bkash') : t('co.rocket') })}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-50 p-3 text-[12px] leading-relaxed text-amber-800">
                    <p className="flex items-start gap-1.5"><Info size={14} className="mt-0.5 shrink-0" />
                      {lang === 'bn'
                        ? 'মোবাইল ব্যাংকিং নম্বর এখনো সেট করা হয়নি। অর্ডার করার পর আপনার ড্যাশবোর্ডে পেমেন্ট নির্দেশনা পাবেন, অথবা ক্যাশ অন ডেলিভারি বেছে নিন।'
                        : 'Mobile-banking numbers have not been published yet. Choose Cash on Delivery, or place the order and you will receive payment instructions in your dashboard.'}
                    </p>
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t('co.trxId')}><input className="input font-mono" value={trxId} onChange={e => setTrxId(e.target.value)} placeholder="e.g. 8N7A2K9XYZ" /></Field>
                  <Field label={t('auth.payName') + ' (' + t('c.optional') + ')'}><input className="input" inputMode="tel" value={payNumber} onChange={e => setPayNumber(e.target.value)} /></Field>
                </div>
                <p className="text-[11px] text-amber-700">⚠ {lang === 'bn' ? 'পেমেন্ট ম্যানুয়ালি যাচাই করা হয়। কোনো স্বয়ংক্রিয় পেমেন্ট গেটওয়ে সংযুক্ত নেই।' : 'Payments are verified manually. No automated payment gateway is connected.'}</p>
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-[12px] text-emerald-800">{t('co.codNote')}</p>
            )}

            <div className="mt-3">
              <Field label={t('co.note')}>
                <textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} />
              </Field>
            </div>
          </section>

          {/* trust line — only claims the site actually offers */}
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl border border-slate-100 bg-white px-4 py-3 text-center text-[12px] font-bold text-slate-600 shadow-card">
            <ShieldCheck size={15} className="text-emerald-700" />
            {lang === 'bn' ? 'নিরাপদ পেমেন্ট • সহজ রিটার্ন • ৭ দিনের রিটার্ন' : 'Safe and Secure Payments • Easy Returns • 7-Day Return'}
          </p>
        </div>

        <div className="h-fit rounded-2xl border border-slate-100 bg-white p-4 shadow-card lg:sticky lg:top-36">
          <h2 className="mb-3 text-base font-extrabold text-slate-900">{t('co.summary')}</h2>
          <div className="space-y-1.5 border-b border-slate-100 pb-3 text-[12.5px]">
            {cart.items.map(it => (
              <div key={it.productId + Object.values(it.variant || {}).join(',')} className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="line-2 text-slate-600">{lang === 'bn' ? it.name_bn : it.name_en} × {it.qty}</span>
                  {it.variant && Object.keys(it.variant).length > 0 && (
                    <span className="mt-0.5 block truncate text-[11.5px] font-semibold text-forest-700">
                      {Object.entries(it.variant).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                    </span>
                  )}
                </div>
                <span className="shrink-0 font-semibold">{fmt(it.price * it.qty)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <p className="label">{t('cart.voucher')}</p>
            <div className="flex gap-2">
              <input className="input py-1.5 text-[12.5px] uppercase" value={voucher} onChange={e => { setVoucher(e.target.value); setVoucherErr(''); }} placeholder={lang === 'bn' ? 'ভাউচার কোড লিখুন' : 'Enter voucher code'} />
              <button type="button" onClick={applyVoucher} className="shrink-0 rounded-xl border border-slate-200 px-3 text-[12px] font-bold text-slate-600 hover:bg-slate-50">{t('cart.applyVoucher')}</button>
            </div>
            {voucherErr && <p className="mt-1 text-[11px] font-semibold text-red-600">{voucherErr}</p>}
            {voucherApplied && <p className="mt-1 text-[11px] font-semibold text-emerald-600">{t('cart.voucherApplied', { c: voucherApplied.code })} (−{fmt(voucherApplied.discount)})</p>}
          </div>
          <dl className="mt-3 space-y-1.5 text-[13px]">
            <div className="flex justify-between"><dt className="text-slate-500">{t('c.subtotal')}</dt><dd className="font-semibold">{fmt(cart.subtotal)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-emerald-600"><dt>{t('c.discount')}</dt><dd className="font-semibold">−{fmt(discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-slate-500">{t('c.delivery')}</dt><dd className="font-semibold">{fmt(delivery)}</dd></div>
            <div className="flex justify-between border-t border-slate-100 pt-2 text-base"><dt className="font-extrabold">{t('c.total')}</dt><dd className="font-extrabold text-forest-900">{fmt(total)}</dd></div>
            {cart.items.reduce((a, i) => a + i.cashback * i.qty, 0) > 0 && (
              <div className="mt-1 rounded-lg bg-emerald-50 px-2.5 py-2">
                <div className="flex justify-between text-[12px] font-bold text-emerald-700">
                  <dt>💰 {lang === 'bn' ? 'ক্যাশব্যাক পাবেন' : 'Cashback you will earn'}</dt>
                  <dd>{fmt(cart.items.reduce((a, i) => a + i.cashback * i.qty, 0))}</dd>
                </div>
                <p className="mt-0.5 text-[10.5px] leading-snug text-emerald-600">
                  {lang === 'bn'
                    ? 'ডেলিভারির পর ও রিটার্ন পিরিয়ড শেষে আপনার ওয়ালেটে যোগ হবে — অর্ডারের সময় কাটা হয় না।'
                    : 'Added to your wallet after delivery and the return period — it is not deducted from this total.'}
                </p>
              </div>
            )}
            {payMethod !== 'cod' && <div className="flex justify-between text-[11.5px] text-amber-700"><dt>{t('co.advance')}</dt><dd className="font-bold">{fmt(advance)}</dd></div>}
          </dl>
          {err && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
          <button onClick={placeOrder} disabled={busy}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-forest-900 py-3 text-sm font-bold text-white transition hover:bg-forest-800 disabled:opacity-60">
            <ShieldCheck size={16} /> {busy ? t('c.loading') : t('co.placeOrder')}
          </button>

          {/* help line — owner's real support number, never a placeholder */}
          {(() => {
            const c: any = site?.settings?.contact || {};
            const num = supportDisplay(c);
            const wa = c.whatsapp || c.phone || '';
            if (!num && !wa) return null;
            return (
              <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                <span>{lang === 'bn' ? 'সমস্যা হচ্ছে?' : 'Need help with your order?'}</span>
                {num && <a href={telHref(c.phone || num)} className="font-bold text-forest-800 hover:underline">☎ {num}</a>}
                {wa && <a href={waHref(wa)} target="_blank" rel="noopener noreferrer" className="font-bold text-emerald-700 hover:underline">WhatsApp</a>}
              </p>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
