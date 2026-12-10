import React, { useState } from 'react';
import { Calculator, Wallet } from 'lucide-react';
import { useLang } from '../i18n';

interface Props {
  itemPrice: number;
  deliveryCharge?: number;
  deliveryOutside?: number;
  estimatedCashback: number;
  currentAvailable?: number;
  /* Partner (affiliate) deals: no exact ৳ estimate exists before the
     merchant confirms the commission, so the estimator must say that
     instead of showing a misleading "−৳0 / 0%". */
  affiliate?: boolean;
  affiliatePct?: number;
  merchant?: string;
}

export default function CashbackCalculator({
  itemPrice,
  deliveryCharge = 80,
  deliveryOutside = 130,
  estimatedCashback,
  currentAvailable = 0,
  affiliate = false,
  affiliatePct = 40,
  merchant = 'FabriLife'
}: Props) {
  const { lang, fmt } = useLang();
  /* The buyer picks the area at checkout (Dhaka ৳80 / outside ৳130), so
     the estimator lets them pick it here too instead of silently
     assuming Dhaka. The charge is the delivery fee, not an advance
     payment: with bKash/Rocket only the delivery charge is sent in
     advance, and with COD nothing is paid before delivery. */
  const [area, setArea] = useState<'dhaka' | 'outside'>('dhaka');
  const charge = area === 'dhaka' ? deliveryCharge : deliveryOutside;
  const totalPay = itemPrice + charge;
  const netCost = Math.max(0, totalPay - estimatedCashback);
  const projectedBalance = currentAvailable + estimatedCashback;
  const minCashout = 500;
  const pct = Math.min(100, Math.round((projectedBalance / minCashout) * 100));
  const remaining = Math.max(0, minCashout - projectedBalance);

  /* Signature header band: deep forest with a gold "Profit in Every Step"
     tag — the estimator is where RibhLife's cashback identity lives. */
  const header = (
    <div className="flex items-center gap-2.5 bg-gradient-to-r from-forest-950 via-forest-900 to-emerald-800 px-4 py-3.5 text-white sm:px-5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-300 text-forest-950">
        <Calculator size={15} strokeWidth={2.5} />
      </span>
      <span className="min-w-0 flex-1 text-[13.5px] font-extrabold leading-snug">
        {lang === 'bn' ? 'ক্যাশব্যাক ও নেট খরচ ক্যালকুলেটর' : 'Cashback & Net Cost Estimator'}
      </span>
      <span className="hidden shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-300 ring-1 ring-amber-300/50 sm:inline-block">
        Profit in Every Step
      </span>
    </div>
  );

  if (affiliate) {
    return (
      <div className="overflow-hidden rounded-[1.5rem] bg-white shadow-card ring-1 ring-emerald-100">
        {header}
        <div className="p-4 sm:p-5">
          <div className="space-y-2 text-[12.5px]">
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'bn' ? 'পণ্যের দাম' : 'Item price'}</span>
              <span className="font-semibold text-slate-800">{fmt(itemPrice)}</span>
            </div>
            <div className="flex justify-between border-t border-emerald-100 pt-2 font-bold text-slate-900">
              <span>{lang === 'bn' ? `${merchant}-এ আপনি দেবেন` : `You pay on ${merchant}`}</span>
              <span>{fmt(itemPrice)}</span>
            </div>
          </div>
          <div className="mt-3 rounded-xl bg-emerald-50/70 p-3 text-[12px] leading-relaxed text-slate-600 ring-1 ring-emerald-100">
            <p className="font-bold text-forest-900">
              {lang === 'bn'
                ? `পার্টনার ডিল — নিশ্চিত কমিশনের সর্বোচ্চ ${affiliatePct}% পর্যন্ত`
                : `Partner deal — up to ${affiliatePct}% of confirmed commission`}
            </p>
            <p className="mt-1">
              {lang === 'bn'
                ? `আপনার ক্যাশব্যাক হবে ${merchant} নিশ্চিত করা কমিশনের ${affiliatePct}%। ${merchant} অর্ডার নিশ্চিত করার আগে সঠিক টাকার অঙ্ক বলা যায় না — তাই এখানে কোনো আনুমানিক ৳ দেখানো হয়নি। কেনার পর আপনার অর্ডার আইডি জমা দিন, যাচাই হলে ক্যাশব্যাক ওয়ালেটে যোগ হবে।`
                : `Your cashback is ${affiliatePct}% of the commission ${merchant} confirms after delivery. No exact ৳ amount can be estimated before the merchant confirms it, so none is shown here. Buy on ${merchant}, then submit your Order ID — cashback is added to your wallet once verified.`}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[1.5rem] bg-white shadow-card ring-1 ring-emerald-100">
      {header}
      <div className="p-4 sm:p-5">
        <div className="space-y-2 text-[12.5px]">
          <div className="flex justify-between text-slate-600">
            <span>{lang === 'bn' ? 'পণ্যের দাম' : 'Item price'}</span>
            <span className="font-semibold text-slate-800">{fmt(itemPrice)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">{lang === 'bn' ? 'আপনার এলাকা' : 'Your area'}</span>
            <span className="flex overflow-hidden rounded-full ring-1 ring-emerald-200">
              {([['dhaka', lang === 'bn' ? 'ঢাকা' : 'Dhaka', fmt(deliveryCharge)], ['outside', lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka', fmt(deliveryOutside)]] as const).map(([v, name, amount]) => (
                <button key={v} type="button" onClick={() => setArea(v)}
                  className={`px-3 py-1.5 text-[11.5px] font-bold transition ${area === v ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600'}`}>{name}<span className="ml-1">{amount}</span></button>
              ))}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>{lang === 'bn' ? 'ডেলিভারি চার্জ' : 'Delivery charge'}</span>
            <span className="font-semibold text-slate-800">+{fmt(charge)}</span>
          </div>
          <div className="flex justify-between border-t border-emerald-100 pt-2 font-bold text-slate-900">
            <span>{lang === 'bn' ? 'মোট দিতে হবে' : 'Total to pay'}</span>
            <span>{fmt(totalPay)}</span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>{lang === 'bn' ? 'ডেলিভারির পর আনুমানিক ক্যাশব্যাক' : 'Estimated cashback after delivery'}</span>
            <span className="font-extrabold">−{fmt(estimatedCashback)}</span>
          </div>
          <div className="flex justify-between rounded-xl bg-forest-950 px-3 py-2.5 font-extrabold text-white">
            <span>{lang === 'bn' ? 'চূড়ান্ত নেট খরচ' : 'Eventual net cost'}</span>
            <span className="text-amber-300">{fmt(netCost)}</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            {lang === 'bn'
              ? 'bKash/Rocket-এ শুধু ডেলিভারি চার্জ আগে পাঠাতে হয়, বাকিটা ডেলিভারির সময়। COD-তে আগে কিছুই লাগে না।'
              : 'With bKash/Rocket you send only the delivery charge in advance; the rest is paid on delivery. With COD, nothing is paid in advance.'}
          </p>
        </div>

        <div className="mt-3.5 border-t border-emerald-100 pt-3">
          <div className="flex items-center justify-between text-[11.5px] font-bold text-slate-700">
            <span className="flex items-center gap-1">
              <Wallet size={13} className="text-emerald-700" />
              {lang === 'bn' ? '৳৫০০ উইথড্র লক্ষ্য' : 'Progress to ৳500 cashout'}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-amber-400 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {remaining === 0
              ? (lang === 'bn' ? '✓ ডেলিভারি ও রিটার্ন সময় শেষে ৳৫০০ হবে — তখন তুলতে পারবেন' : '✓ You will reach ৳500 after delivery and the return window — then you can withdraw')
              : (lang === 'bn' ? `আর ${fmt(remaining)} ক্যাশব্যাক হলেই ৳৫০০ হবে — তখন তুলতে পারবেন` : `${fmt(remaining)} more cashback and you'll reach ৳500 — then you can withdraw`)}
          </p>
        </div>
      </div>
    </div>
  );
}
