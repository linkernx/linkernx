import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { useLang } from '../i18n';

const FAQS = [
  {
    q_en: 'How does RibhLife cashback work?',
    q_bn: 'RibhLife ক্যাশব্যাক কীভাবে কাজ করে?',
    a_en: 'When you buy from RibhLife Store or click through to a partner store (like Daraz, Rokomari, or Chaldal), we earn a commission and share a portion of it with you as real taka in your wallet.',
    a_bn: 'আপনি যখন RibhLife স্টোর থেকে কেনেন বা আমাদের লিংকের মাধ্যমে পার্টনার স্টোর (যেমন দারাজ, রকমারি, চালডাল) থেকে কেনাকাটা করেন, তখন আমরা সেই কমিশনের একটি অংশ আপনার ওয়ালেটে আসল টাকা হিসেবে দিই।'
  },
  {
    q_en: 'Is cashback real money or points?',
    q_bn: 'ক্যাশব্যাক কি আসল টাকা নাকি পয়েন্ট?',
    a_en: 'It is real Bangladeshi Taka (৳). There is no points system—once your cashback is confirmed, you can withdraw it directly to your bKash or Nagad account.',
    a_bn: 'এটি আসল বাংলাদেশি টাকা (৳)। কোনো পয়েন্ট সিস্টেম নেই—ক্যাশব্যাক কনফার্ম হলে আপনি সরাসরি বিকাশ বা নগদে তুলতে পারবেন।'
  },
  {
    q_en: 'How long does it take for cashback to confirm?',
    q_bn: 'ক্যাশব্যাক কনফার্ম হতে কত সময় লাগে?',
    a_en: 'For RibhLife Store orders, cashback confirms after delivery and the 7-day return window. For partner stores like Daraz, confirmation depends on the merchant verifying the delivered order (usually 2–4 weeks).',
    a_bn: 'RibhLife স্টোরের অর্ডারে ডেলিভারি এবং ৭ দিনের রিটার্ন সময় শেষে ক্যাশব্যাক কনফার্ম হয়। দারাজের মতো পার্টনার স্টোরের ক্ষেত্রে মার্চেন্ট যাচাই করার পর (সাধারণত ২–৪ সপ্তাহ) কনফার্ম হয়।'
  },
  {
    q_en: 'Why is my cashback showing as Pending?',
    q_bn: 'আমার ক্যাশব্যাক Pending দেখাচ্ছে কেন?',
    a_en: 'Pending means your order is recorded, but the return period or merchant verification is not finished yet. Once verified, it automatically moves to Available.',
    a_bn: 'Pending মানে আপনার অর্ডারটি রেকর্ড হয়েছে, কিন্তু রিটার্ন সময় বা মার্চেন্ট যাচাই এখনও শেষ হয়নি। যাচাই শেষ হলে এটি স্বয়ংক্রিয়ভাবে Available ব্যালেন্সে চলে আসবে।'
  },
  {
    q_en: 'What happens if I cancel or return an order?',
    q_bn: 'অর্ডার বাতিল বা রিটার্ন করলে কী হবে?',
    a_en: 'If an order is cancelled or returned, no commission is earned, so the pending cashback for that order is cancelled.',
    a_bn: 'অর্ডার বাতিল বা রিটার্ন করলে কোনো কমিশন পাওয়া যায় না, তাই সেই অর্ডারের পেন্ডিং ক্যাশব্যাক বাতিল হয়ে যায়।'
  },
  {
    q_en: 'How do I claim cashback with a receipt or Order ID?',
    q_bn: 'রসিদ বা অর্ডার আইডি দিয়ে কীভাবে ক্যাশব্যাক ক্লেইম করব?',
    a_en: 'Use the Receipt Upload / Order Claim form on the homepage or in your dashboard. Enter your phone number, optional Order ID, and upload a photo of your cash memo or order confirmation.',
    a_bn: 'হোমপেজ বা ড্যাশবোর্ডের রসিদ আপলোড ফর্ম ব্যবহার করুন। আপনার ফোন নম্বর, অর্ডার আইডি (যদি থাকে) এবং ক্যাশ মেমো বা অর্ডার কনফার্মেশনের ছবি আপলোড করে সাবমিট করুন।'
  },
  {
    q_en: 'What is the minimum withdrawal amount?',
    q_bn: 'সর্বনিম্ন কত টাকা উইথড্র করা যায়?',
    a_en: 'You can request a withdrawal to bKash or Nagad once your Available balance reaches ৳500.',
    a_bn: 'আপনার Available ব্যালেন্স ৫০০ টাকা হলেই আপনি বিকাশ বা নগদে উইথড্র রিকোয়েস্ট করতে পারবেন।'
  },
  {
    q_en: 'Does using RibhLife increase product prices?',
    q_bn: 'RibhLife ব্যবহার করলে কি পণ্যের দাম বেড়ে যায়?',
    a_en: 'No. You pay the exact same price on Daraz, Rokomari, or any partner store. Cashback is paid out of our affiliate commission, never added to your bill.',
    a_bn: 'না। দারাজ, রকমারি বা যেকোনো পার্টনার স্টোরে আপনি একই দামে পণ্য কিনবেন। ক্যাশব্যাক আমাদের অ্যাফিলিয়েট কমিশন থেকে দেওয়া হয়।'
  },
  {
    q_en: 'How does the Referral Program work?',
    q_bn: 'রেফারেল প্রোগ্রাম কীভাবে কাজ করে?',
    a_en: 'Share your referral link from your dashboard. When a friend signs up using your link and completes a qualifying order, you earn a ৳30 referral bonus in your wallet.',
    a_bn: 'ড্যাশবোর্ড থেকে আপনার রেফারেল লিংক শেয়ার করুন। আপনার লিংকে কেউ সাইন আপ করে প্রথম যোগ্য অর্ডার সম্পন্ন করলে আপনি ৩০ টাকা রেফারেল বোনাস পাবেন।'
  },
  {
    q_en: 'Who do I contact if my cashback is missing?',
    q_bn: 'ক্যাশব্যাক না পেলে কার সাথে যোগাযোগ করব?',
    a_en: 'Call or WhatsApp our support team at 01942172123, or email ribhlife@gmail.com (Sat–Thu, 10:00 AM – 8:00 PM) with your Order ID and receipt.',
    a_bn: 'আপনার অর্ডার আইডি ও রসিদসহ আমাদের সাপোর্ট টিমে কল বা হোয়াটসঅ্যাপ করুন: 01942172123, অথবা ইমেইল করুন: ribhlife@gmail.com (শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা)।'
  }
];

export default function FaqSection({ compact = false }: { compact?: boolean }) {
  const { lang } = useLang();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className={compact ? '' : 'container-app py-10'}>
      <div className="mb-5 flex items-center gap-2">
        <HelpCircle size={20} className="text-brand-600" />
        <h2 className="text-xl font-extrabold text-forest-900 sm:text-2xl">
          {lang === 'bn' ? 'সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)' : 'Frequently Asked Questions'}
        </h2>
      </div>
      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white shadow-card">
        {FAQS.map((item, idx) => {
          const isOpen = open === idx;
          return (
            <div key={idx} className="px-5 py-3.5">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <span className="text-[13.5px] font-bold text-slate-900">
                  {idx + 1}. {lang === 'bn' ? item.q_bn : item.q_en}
                </span>
                <ChevronDown
                  size={16}
                  className={`shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-brand-600' : ''}`}
                />
              </button>
              {isOpen && (
                <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
                  {lang === 'bn' ? item.a_bn : item.a_en}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
