import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Copy, Flame } from 'lucide-react';
import { useLang } from '../i18n';
import { useToast } from '../lib/store';

interface DropItem {
  id: string;
  storeSlug: string;
  title_en: string;
  title_bn: string;
  badge_en: string;
  badge_bn: string;
  note_en: string;
  note_bn: string;
  hoursLeft: number;
}

const DROPS: DropItem[] = [
  {
    id: 'drop-daraz-12',
    storeSlug: 'daraz',
    title_en: 'Daraz Electronics & Fashion — Up to 12% Cashback',
    title_bn: 'দারাজ ইলেকট্রনিক্স ও ফ্যাশন — সর্বোচ্চ ১২% ক্যাশব্যাক',
    badge_en: '12% Cashback',
    badge_bn: '১২% ক্যাশব্যাক',
    note_en: 'Copy link & shop via Daraz, then submit your Order ID.',
    note_bn: 'লিংক কপি করে দারাজে শপিং করুন এবং অর্ডার আইডি জমা দিন।',
    hoursLeft: 18
  },
  {
    id: 'drop-ajkerdeal-15',
    storeSlug: 'ajkerdeal',
    title_en: 'AjkerDeal Lifestyle & Gadgets — Up to 15% Cashback',
    title_bn: 'আজকেরডিল লাইফস্টাইল ও গ্যাজেট — সর্বোচ্চ ১৫% ক্যাশব্যাক',
    badge_en: '15% Cashback',
    badge_bn: '১৫% ক্যাশব্যাক',
    note_en: 'Limited-window boosted rate on eligible AjkerDeal orders.',
    note_bn: 'সীমিত সময়ের জন্য আজকেরডিলে বর্ধিত ক্যাশব্যাক রেট।',
    hoursLeft: 9
  },
  {
    id: 'drop-foodpanda-10',
    storeSlug: 'foodpanda',
    title_en: 'Foodpanda Meals & Pandamart — Up to 10% Cashback',
    title_bn: 'ফুডপান্ডা খাবার ও পান্ডামার্ট — সর্বোচ্চ ১০% ক্যাশব্যাক',
    badge_en: '10% Cashback',
    badge_bn: '১০% ক্যাশব্যাক',
    note_en: 'Upload your order receipt screenshot after delivery.',
    note_bn: 'ডেলিভারির পর অর্ডারের রসিদের স্ক্রিনশট আপলোড করুন।',
    hoursLeft: 6
  }
];

function useCountdown(targetMs: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(0, targetMs - now);
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${String(h).padStart(2, '0')}h : ${String(m).padStart(2, '0')}m : ${String(s).padStart(2, '0')}s`;
}

function DropCard({ d }: { d: DropItem }) {
  const { lang } = useLang();
  const { push } = useToast();
  const [copied, setCopied] = useState(false);
  /*
   * BUG FIX: the deadline used to be computed at mount (now + hoursLeft),
   * so every reload reset the timer to the full 18h/9h/6h — it was never a
   * real deadline. Persist the deadline in localStorage per drop: on the
   * first visit it is set once, then it survives reloads; when it expires
   * a fresh window starts.
   */
  const [target] = useState(() => {
    const key = `ribhlife-drop-${d.id}`;
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved && saved > Date.now()) return saved;
      const t = Date.now() + d.hoursLeft * 3600 * 1000;
      localStorage.setItem(key, String(t));
      return t;
    } catch { return Date.now() + d.hoursLeft * 3600 * 1000; }
  });
  const timer = useCountdown(target);

  const copyLink = async () => {
    const url = `${window.location.origin}/stores/${d.storeSlug}`;
    try { await navigator.clipboard.writeText(url); } catch { /* ignore */ }
    setCopied(true);
    push(lang === 'bn' ? 'লিংক কপি হয়েছে!' : 'Deal link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-800 ring-1 ring-amber-200">
            {lang === 'bn' ? d.badge_bn : d.badge_en}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-mono text-[11px] font-bold text-slate-700">
            <Clock size={12} className="text-rose-500" /> {timer}
          </span>
        </div>
        <h3 className="mt-3 text-[15px] font-extrabold text-forest-900">
          {lang === 'bn' ? d.title_bn : d.title_en}
        </h3>
        <p className="mt-1.5 text-[12.5px] text-slate-500">
          {lang === 'bn' ? d.note_bn : d.note_en}
        </p>
      </div>
      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest-900 px-3 py-2 text-[12px] font-bold text-white hover:bg-forest-800"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied!') : (lang === 'bn' ? 'লিংক কপি করুন' : 'Copy Link')}
        </button>
        <Link
          to={`/stores/${d.storeSlug}`}
          className="rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
        >
          {lang === 'bn' ? 'দেখুন' : 'View'}
        </Link>
      </div>
    </div>
  );
}

export default function LimitedDrops() {
  const { lang } = useLang();
  return (
    <section className="container-app py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame size={20} className="text-rose-500" />
          <h2 className="text-xl font-extrabold text-forest-900 sm:text-2xl">
            {lang === 'bn' ? 'সীমিত সময়ের ড্রপস' : 'Limited-Time Drops'}
          </h2>
        </div>
        <Link to="/stores" className="text-[12.5px] font-bold text-brand-700 hover:underline">
          {lang === 'bn' ? 'সব স্টোর দেখুন →' : 'View all stores →'}
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {DROPS.map(d => <DropCard key={d.id} d={d} />)}
      </div>
    </section>
  );
}
