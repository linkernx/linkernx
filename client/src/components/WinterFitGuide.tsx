import React, { useState } from 'react';
import { Ruler, ThermometerSnowflake } from 'lucide-react';
import { useLang } from '../i18n';

export default function WinterFitGuide({ compact = false, kids = false }: { compact?: boolean; kids?: boolean }) {
  const { lang } = useLang();
  const [weight, setWeight] = useState(65);
  const [climate, setClimate] = useState<'dhaka' | 'north'>('dhaka');

  const recSize =
    weight < 55 ? 'S' :
    weight < 68 ? 'M' :
    weight < 80 ? 'L' :
    weight < 92 ? 'XL' : 'XXL';

  const warmth = climate === 'dhaka'
    ? (lang === 'bn' ? 'হালকা-মাঝারি (২৮০–৩২০ GSM ফ্লিস / লাইট জ্যাকেট)' : 'Light–Medium (280–320 GSM Fleece / Light Jacket)')
    : (lang === 'bn' ? 'ভারী উষ্ণতা (৩৮০+ GSM হুডি, প্যাডেড জ্যাকেট বা ৩০০+ GSM কমফোর্টার)' : 'Heavy Warmth (380+ GSM Hoodie, Padded Jacket or 300+ GSM Comforter)');

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-[14px] font-extrabold text-forest-900">
        <ThermometerSnowflake size={17} className="text-sky-600" />
        {lang === 'bn' ? 'উইন্টার ওয়ার্মথ ও ফিট গাইড (বাংলাদেশ)' : 'Winter Warmth & Fit Guide (Bangladesh)'}
      </div>

      {/* Kids' products never show the adult weight input or the adult
          M/L/XL table: kids' sizes are by age (2–3Y, 4–5Y…), shown in the
          size chart above this guide. */}
      {kids ? (
        <p className="mt-3 rounded-xl bg-white p-3 text-[12.5px] leading-relaxed text-slate-600 ring-1 ring-sky-100">
          {lang === 'bn'
            ? 'বাচ্চাদের সাইজ বয়স অনুযায়ী — উপরের সাইজ চার্ট দেখুন (২–৩ বছর, ৪–৫ বছর, ৬–৭ বছর, ৮–৯ বছর)। নিচে আবহাওয়া অনুযায়ী কতটা উষ্ণতা দরকার দেখে নিন।'
            : 'Kids sizes are by age — see the size chart above (2–3Y, 4–5Y, 6–7Y, 8–9Y). Pick your region below to see how much warmth is needed.'}
        </p>
      ) : null}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {!kids && (
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              {lang === 'bn' ? 'আপনার ওজন (কেজি)' : 'Your Weight (kg)'}
            </label>
            <input
              type="number"
              min={35}
              max={140}
              value={weight}
              onChange={e => setWeight(Number(e.target.value) || 60)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] font-bold outline-none focus:border-sky-500"
            />
          </div>
        )}
        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-600">
            {lang === 'bn' ? 'আবহাওয়া / অঞ্চল' : 'Weather / Region'}
          </label>
          <select
            value={climate}
            onChange={e => setClimate(e.target.value as 'dhaka' | 'north')}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] font-bold outline-none focus:border-sky-500"
          >
            <option value="dhaka">{lang === 'bn' ? 'ঢাকা / হালকা শীত (১৬–২২°C)' : 'Light Dhaka Chill (16–22°C)'}</option>
            <option value="north">{lang === 'bn' ? 'উত্তরাঞ্চল / বেশি শীত (৮–১৫°C)' : 'Colder Northern Nights (8–15°C)'}</option>
          </select>
        </div>
      </div>

      <div className="mt-3 grid gap-2 rounded-xl bg-white p-3 ring-1 ring-sky-100 sm:grid-cols-2">
        {!kids && (
          <div>
            <p className="text-[11px] font-bold text-slate-400">{lang === 'bn' ? 'প্রস্তাবিত সাইজ' : 'Recommended Size'}</p>
            <p className="text-lg font-extrabold text-forest-900">{recSize}</p>
          </div>
        )}
        <div>
          <p className="text-[11px] font-bold text-slate-400">{lang === 'bn' ? 'উষ্ণতার ধরন' : 'Recommended Warmth'}</p>
          <p className="text-[12.5px] font-bold text-sky-800">{warmth}</p>
        </div>
      </div>

      {!compact && !kids && (
        <div className="mt-3 overflow-x-auto">
          <p className="mb-1.5 flex items-center gap-1 text-[11.5px] font-bold text-slate-700">
            <Ruler size={13} /> {lang === 'bn' ? 'হুডি / জ্যাকেট মাপ (ইঞ্চি)' : 'Hoodie / Jacket Measurements (Inches)'}
          </p>
          <table className="w-full text-left text-[11.5px] text-slate-600">
            <thead>
              <tr className="border-b border-sky-100 text-slate-500">
                <th className="py-1 pr-3">Size</th>
                <th className="py-1 pr-3">Chest</th>
                <th className="py-1 pr-3">Length</th>
                <th className="py-1">Comforter GSM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50">
              <tr><td className="py-1 font-bold">M</td><td>38–40"</td><td>27"</td><td>Single: 250–300 GSM</td></tr>
              <tr><td className="py-1 font-bold">L</td><td>41–43"</td><td>28"</td><td>Double: 300–350 GSM</td></tr>
              <tr><td className="py-1 font-bold">XL</td><td>44–46"</td><td>29"</td><td>King: 350–400 GSM</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
