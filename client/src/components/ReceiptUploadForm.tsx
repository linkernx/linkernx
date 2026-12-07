import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileImage, Phone, Upload } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { useAuth, useToast } from '../lib/store';

export default function ReceiptUploadForm({ onSuccess }: { onSuccess?: () => void }) {
  const { lang } = useLang();
  const { user } = useAuth();
  const { push } = useToast();

  const [phone, setPhone] = useState(user?.mobile || '');
  const [orderId, setOrderId] = useState('');
  const [screenshot, setScreenshot] = useState<string>('');
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErr(lang === 'bn' ? 'ছবির সাইজ ২ মেগাবাইটের কম হতে হবে।' : 'Image must be under 2 MB.');
      return;
    }
    setErr('');
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setScreenshot(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!user) {
      setErr(lang === 'bn' ? 'রসিদ জমা দিতে অনুগ্রহ করে লগইন করুন।' : 'Please sign in to submit your receipt claim.');
      return;
    }
    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone.length < 6) {
      setErr(lang === 'bn' ? 'সঠিক ফোন নম্বর দিন।' : 'Please enter a valid phone number.');
      return;
    }
    if (!screenshot && !orderId.trim()) {
      setErr(lang === 'bn' ? 'রসিদের ছবি আপলোড করুন অথবা অর্ডার আইডি দিন।' : 'Please upload a receipt photo or enter an Order ID.');
      return;
    }

    setBusy(true);
    try {
      const finalOrderId = orderId.trim() || `RCPT-${Date.now().toString().slice(-6)}`;
      await api.post('/api/daraz-orders', {
        daraz_order_id: finalOrderId,
        screenshot: screenshot || undefined,
        customer_note: `Receipt claim | Phone: ${cleanPhone}`
      });
      setDone(true);
      setOrderId('');
      setScreenshot('');
      setFileName('');
      push(lang === 'bn' ? 'রসিদ জমা হয়েছে!' : 'Receipt claim submitted!');
      onSuccess?.();
    } catch (ex: any) {
      setErr(ex?.message || (lang === 'bn' ? 'জমা দেওয়া যায়নি।' : 'Could not submit receipt.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-forest-900">
            <Upload size={18} className="text-brand-600" />
            {lang === 'bn' ? 'ক্যাশব্যাকের জন্য রসিদ আপলোড করুন' : 'Upload Receipt for Cashback Claim'}
          </h3>
          <p className="mt-1 text-[12.5px] text-slate-500">
            {lang === 'bn'
              ? 'ক্যাশ মেমো বা অর্ডার আইডির ছবি ও ফোন নম্বর দিন — আমাদের দারাজ অর্ডার ট্র্যাকিংয়ে যুক্ত হবে।'
              : 'Upload your cash memo / order-ID photo and phone number. Linked directly to Daraz order tracking.'}
          </p>
        </div>
      </div>

      {done && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-[12.5px] font-semibold text-emerald-800">
          <CheckCircle2 size={16} className="shrink-0" />
          {lang === 'bn'
            ? 'আপনার রসিদ যাচাইয়ের জন্য জমা হয়েছে। ড্যাশবোর্ডে স্ট্যাটাস দেখতে পারবেন।'
            : 'Your receipt has been submitted for verification. Track its status in your dashboard.'}
        </div>
      )}

      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11.5px] font-bold text-slate-700">
            {lang === 'bn' ? 'ফোন নম্বর *' : 'Phone Number *'}
          </label>
          <div className="relative">
            <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-[13px] outline-none focus:border-brand-500"
              required
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11.5px] font-bold text-slate-700">
            {lang === 'bn' ? 'অর্ডার আইডি (ঐচ্ছিক)' : 'Order ID (optional)'}
          </label>
          <input
            type="text"
            value={orderId}
            onChange={e => setOrderId(e.target.value)}
            placeholder={lang === 'bn' ? 'যেমন: 6234891204' : 'e.g. 6234891204'}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-brand-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11.5px] font-bold text-slate-700">
            {lang === 'bn' ? 'ক্যাশ মেমো / অর্ডার আইডির ছবি' : 'Cash Memo / Order-ID Photo'}
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-[12.5px] text-slate-600 hover:border-brand-500 hover:bg-emerald-50/40">
            <span className="flex items-center gap-2 truncate">
              <FileImage size={16} className="shrink-0 text-brand-600" />
              {fileName || (lang === 'bn' ? 'ছবি নির্বাচন করুন (PNG/JPG, সর্বোচ্চ ২MB)' : 'Choose photo (PNG/JPG, max 2MB)')}
            </span>
            <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-forest-900 shadow-sm ring-1 ring-slate-200">
              {lang === 'bn' ? 'ব্রাউজ' : 'Browse'}
            </span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFile} className="hidden" />
          </label>
        </div>

        {err && <p className="text-[12px] font-semibold text-red-600 sm:col-span-2">{err}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          {!user ? (
            <Link
              to="/login?next=/dashboard/daraz-orders"
              className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-5 py-2.5 text-[13px] font-bold text-white"
            >
              {lang === 'bn' ? 'জমা দিতে সাইন ইন করুন' : 'Sign in to Submit'}
            </Link>
          ) : (
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-5 py-2.5 text-[13px] font-bold text-white hover:bg-forest-800 disabled:opacity-50"
            >
              <Upload size={14} /> {busy ? (lang === 'bn' ? 'জমা হচ্ছে...' : 'Submitting...') : (lang === 'bn' ? 'রসিদ জমা দিন' : 'Submit Receipt')}
            </button>
          )}
          <Link to="/dashboard/daraz-orders" className="text-[12px] font-bold text-brand-700 hover:underline">
            {lang === 'bn' ? 'আমার জমা দেওয়া অর্ডার দেখুন →' : 'View my submitted orders →'}
          </Link>
        </div>
      </form>
    </div>
  );
}
