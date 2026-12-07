import React, { useState } from 'react';
import { Check, Copy, Share2, TrendingUp } from 'lucide-react';
import { useLang } from '../i18n';
import { useToast } from '../lib/store';

interface Props {
  productName: string;
  linkernxPrice: number;
  productDesc?: string;
  productUrl: string;
}

export default function ResellerCalculator({ productName, linkernxPrice, productDesc = '', productUrl }: Props) {
  const { lang, fmt } = useLang();
  const { push } = useToast();
  // No pre-filled selling price: the calculator must not show a "+৳150"
  // profit before the reseller has typed anything. Profit is ৳0 until
  // a price is entered.
  const [sellPrice, setSellPrice] = useState('');
  const [copiedDesc, setCopiedDesc] = useState(false);

  const hasPrice = sellPrice.trim() !== '' && Number(sellPrice) > 0;
  const numericSell = Number(sellPrice) || 0;
  const profit = hasPrice ? numericSell - linkernxPrice : 0;

  const readyDesc = `${productName}\nPrice: ৳${numericSell || linkernxPrice}\n${productDesc ? productDesc.slice(0, 180) : 'Quality product available for delivery across Bangladesh.'}\nOrder via: ${productUrl}`;

  const copyDesc = async () => {
    try { await navigator.clipboard.writeText(readyDesc); } catch { /* ignore */ }
    setCopiedDesc(true);
    push(lang === 'bn' ? 'বিবরণ কপি হয়েছে' : 'Product description copied');
    setTimeout(() => setCopiedDesc(false), 2000);
  };

  const shareReseller = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: productName, text: readyDesc, url: productUrl });
        return;
      } catch { /* fallback to copy */ }
    }
    copyDesc();
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[13.5px] font-extrabold text-forest-900">
          <TrendingUp size={16} className="text-brand-600" />
          {lang === 'bn' ? 'রিসেলার প্রফিট ক্যালকুলেটর' : 'Reseller Profit Calculator'}
        </h3>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-600">
          {lang === 'bn' ? 'ক্যাশব্যাক থেকে আলাদা' : 'Separate from customer cashback'}
        </span>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-600">
            {lang === 'bn' ? 'আপনার বিক্রয় মূল্য (৳)' : 'Your Selling Price (৳)'}
          </label>
          <input
            type="number"
            min={0}
            value={sellPrice}
            onChange={e => setSellPrice(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] font-bold text-slate-900 outline-none focus:border-brand-500"
          />
        </div>
        <div className="rounded-xl bg-slate-50 px-3.5 py-2">
          <p className="text-[11px] font-bold text-slate-500">
            {lang === 'bn' ? `সম্ভাব্য লাভ (RibhLife মূল্য ${fmt(linkernxPrice)})` : `Potential Profit (vs ${fmt(linkernxPrice)})`}
          </p>
          <p className={`text-lg font-extrabold ${!hasPrice ? 'text-slate-400' : profit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
            {hasPrice ? (profit >= 0 ? `+${fmt(profit)}` : fmt(profit)) : fmt(0)}
          </p>
          {!hasPrice && (
            <p className="text-[10.5px] font-medium text-slate-400">
              {lang === 'bn' ? 'উপরে আপনার বিক্রয় মূল্য লিখুন' : 'Enter your selling price above to see your profit'}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={copyDesc}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
        >
          {copiedDesc ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
          {copiedDesc ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'প্রোডাক্ট বিবরণ কপি করুন' : 'Copy Description')}
        </button>
        <button
          type="button"
          onClick={shareReseller}
          className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-3.5 py-2 text-[12px] font-bold text-white hover:bg-forest-800"
        >
          <Share2 size={14} /> {lang === 'bn' ? 'রিসেলার হিসেবে শেয়ার করুন' : 'Share as Reseller'}
        </button>
      </div>
    </div>
  );
}
