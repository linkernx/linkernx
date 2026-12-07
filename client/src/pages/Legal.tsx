import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import ContactSupport from '../components/ContactSupport';

const DOCS: Record<string, { en: { title: string; body: string[] }; bn: { title: string; body: string[] } }> = {
  privacy: {
    en: { title: 'Privacy Policy', body: [
      'Linkernx collects only the information needed to operate your account: your name, email, mobile number, delivery details and your chosen bKash/Nagad payment number.',
      'Passwords are stored using scrypt hashing. Sessions use secure, HTTP-only cookies. We never store your password in plaintext.',
      'Your payment numbers and any changes to them are logged so customers and admins can audit account activity.',
      'Customers can only see their own orders, cashback and wallet records. Admin access is restricted to the authorized administrator account and every sensitive admin action is written to an audit log.',
      'For Partner Deals, when you click “Shop at Partner”, Linkernx records an internal Click ID, the product, and the time of your click. This record stays inside Linkernx — it is not a Daraz tracking parameter.',
      'Screenshots you upload for Daraz order verification are stored privately and are visible only to you and the Linkernx admin.'
    ] },
    bn: { title: 'প্রাইভেসি পলিসি', body: [
      'লিংকারনেক্স কেবল অ্যাকাউন্ট পরিচালনার প্রয়োজনীয় তথ্য সংগ্রহ করে: নাম, ইমেইল, মোবাইল নম্বর, ডেলিভারি তথ্য এবং আপনার নির্বাচিত বিকাশ/নগদ পেমেন্ট নম্বর।',
      'পাসওয়ার্ড scrypt হ্যাশিং দিয়ে সংরক্ষিত হয়। সেশন নিরাপদ HTTP-only কুকি ব্যবহার করে। পাসওয়ার্ড কখনো প্লেইনটেক্সটে সংরক্ষিত হয় না।',
      'আপনার পেমেন্ট নম্বর এবং এর পরিবর্তন লগ করা হয় যাতে অ্যাকাউন্ট কার্যক্রম অডিট করা যায়।',
      'গ্রাহক কেবল নিজের অর্ডার, ক্যাশব্যাক ও ওয়ালেট রেকর্ড দেখতে পারেন। অ্যাডমিন অ্যাক্সেস কেবল অনুমোদিত অ্যাডমিনিস্ট্রেটর অ্যাকাউন্টে সীমাবদ্ধ এবং প্রতিটি সংবেদনশীল অ্যাডমিন অ্যাকশন অডিট লগে লেখা হয়।',
      'পার্টনার ডিলে “পার্টনারে কিনুন” ক্লিক করলে লিংকারনেক্স একটি অভ্যন্তরীণ ক্লিক আইডি, পণ্য ও সময় রেকর্ড করে। এই রেকর্ড লিংকারনেক্সের ভেতরেই থাকে — এটি ডারাজ ট্র্যাকিং প্যারামিটার নয়।',
      'ডারাজ অর্ডার যাচাইয়ের জন্য আপলোড করা স্ক্রিনশট ব্যক্তিগতভাবে সংরক্ষিত হয় এবং কেবল আপনি ও লিংকারনেক্স অ্যাডমিন দেখতে পারেন।'
    ] }
  },
  terms: {
    en: { title: 'Terms & Conditions', body: [
      'By creating a Linkernx account you agree to provide accurate personal and payment information and to use one account per mobile number.',
      'Linkernx Store orders are fulfilled by Linkernx with products sourced from approved suppliers. Delivery charges apply as shown at checkout (Dhaka / outside Dhaka).',
      'Advance delivery payments made via bKash or Nagad are verified manually. Orders may be cancelled if a transaction ID cannot be verified.',
      'Partner Deal purchases are transactions between you and the merchant. Linkernx does not process those payments, deliveries, returns or warranties.',
      'Linkernx may update product prices, availability, cashback rates and platform rules. Material changes to your account or wallet are communicated through notifications.',
      'Accounts found abusing referrals, cashback or duplicate submissions may be restricted pending review.'
    ] },
    bn: { title: 'শর্তাবলী', body: [
      'লিংকারনেক্স অ্যাকাউন্ট তৈরি করার মাধ্যমে আপনি সঠিক ব্যক্তিগত ও পেমেন্ট তথ্য দেওয়ার এবং প্রতি মোবাইল নম্বরে একটি অ্যাকাউন্ট ব্যবহারের শর্তে সম্মত হচ্ছেন।',
      'লিংকারনেক্স স্টোর অর্ডার অনুমোদিত সাপ্লায়ার থেকে পণ্য সংগ্রহ করে লিংকারনেক্স পূরণ করে। চেকআউটে দেখানো ডেলিভারি চার্জ প্রযোজ্য (ঢাকা / ঢাকার বাইরে)।',
      'বিকাশ বা নগদে অ্যাডভান্স ডেলিভারি পেমেন্ট ম্যানুয়ালি যাচাই করা হয়। ট্রানজেকশন আইডি যাচাই না হলে অর্ডার বাতিল হতে পারে।',
      'পার্টনার ডিল কেনাকাটা আপনার ও মার্চেন্টের মধ্যে লেনদেন। লিংকারনেক্স ওই পেমেন্ট, ডেলিভারি, রিটার্ন বা ওয়ারেন্টি প্রসেস করে না।',
      'লিংকারনেক্স পণ্যের দাম, স্টক, ক্যাশব্যাক হার ও প্ল্যাটফর্মের নিয়ম আপডেট করতে পারে। গুরুত্বপূর্ণ পরিবর্তন নোটিফিকেশনের মাধ্যমে জানানো হয়।',
      'রেফারেল, ক্যাশব্যাক বা ডুপ্লিকেট সাবমিশন অপব্যবহারকারী অ্যাকাউন্ট পর্যালোচনার জন্য সীমিত করা হতে পারে।'
    ] }
  },
  returns: {
    en: { title: 'Return & Refund Policy', body: [
      'Linkernx Store products can be returned within the published return period if they are damaged, defective or incorrect, subject to verification.',
      'Cashback for a returned or cancelled order is not payable. If cashback was already released as pending, it is cancelled; if it was confirmed, it is reversed.',
      'Refunds for advance payments are processed to your bKash/Nagad number after return verification.',
      'Partner Deals returns are handled entirely by the merchant under the merchant\u2019s own return policy. Linkernx cannot approve or process those returns.'
    ] },
    bn: { title: 'রিটার্ন ও রিফান্ড নীতি', body: [
      'লিংকারনেক্স স্টোরের পণ্য ক্ষতিগ্রস্ত, ত্রুটিপূর্ণ বা ভুল হলে যাচাই সাপেক্ষে প্রকাশিত রিটার্ন সময়ের মধ্যে ফেরত দেওয়া যায়।',
      'রিটার্ন বা বাতিল অর্ডারের ক্যাশব্যাক প্রযোজ্য নয়। পেন্ডিং ক্যাশব্যাক থাকলে বাতিল হয়; নিশ্চিত হয়ে গেলে রিভার্স হয়।',
      'অ্যাডভান্স পেমেন্টের রিফান্ড রিটার্ন যাচাইয়ের পরে আপনার বিকাশ/নগদ নম্বরে প্রসেস করা হয়।',
      'পার্টনার ডিলের রিটার্ন সম্পূর্ণভাবে মার্চেন্টের নিজস্ব রিটার্ন পলিসি অনুযায়ী পরিচালিত হয়। লিংকারনেক্স এই রিটার্ন অনুমোদন বা প্রসেস করতে পারে না।'
    ] }
  },
  affiliate: {
    en: { title: 'Affiliate Disclosure', body: [
      'Linkernx participates in affiliate programs with approved merchants such as Daraz. When you buy through a Partner Deal link, Linkernx may earn a commission from the merchant.',
      'This does not change the price you pay. The merchant\u2019s price is shown on the merchant website at checkout.',
      `Customer cashback is a share of the verified eligible commission (default ${40}%) — not a discount on the product price.`,
      'Linkernx is independent and is not owned by, endorsed by, or officially affiliated with Daraz beyond the affiliate relationship.',
      'Linkernx does not assume the merchant supports Sub-ID, API, webhook or postback tracking. Verification relies on merchant commission reports and manual review. Orders that cannot be verified do not earn cashback.'
    ] },
    bn: { title: 'অ্যাফিলিয়েট ডিসক্লোজার', body: [
      'লিংকারনেক্স ডারাজসহ অনুমোদিত মার্চেন্টদের অ্যাফিলিয়েট প্রোগ্রামে অংশগ্রহণ করে। পার্টনার ডিল লিংকের মাধ্যমে কিনলে লিংকারনেক্স মার্চেন্টের কাছ থেকে কমিশন পেতে পারে।',
      'এতে আপনার দেওয়া দাম পরিবর্তন হয় না। মার্চেন্টের দাম চেকআউটে মার্চেন্ট ওয়েবসাইটে দেখানো হয়।',
      'গ্রাহক ক্যাশব্যাক যাচাইকৃত যোগ্য কমিশনের একটি অংশ (ডিফল্ট ৪০%) — পণ্যের দামে ছাড় নয়।',
      'লিংকারনেক্স স্বতন্ত্র; অ্যাফিলিয়েট সম্পর্কের বাইরে ডারাজ লিংকারনেক্সের মালিক, অনুমোদনকারী বা অফিসিয়ালভাবে সংযুক্ত নয়।',
      'লিংকারনেক্স ধরে নেয় না যে মার্চেন্ট সাব-আইডি, API, ওয়েবহুক বা পোস্টব্যাক ট্র্যাকিং সমর্থন করে। যাচাই মার্চেন্ট কমিশন রিপোর্ট ও ম্যানুয়াল পর্যালোচনার উপর নির্ভর করে। যাচাই করা যায় না এমন অর্ডারে ক্যাশব্যাক হয় না।'
    ] }
  },
  cashback: {
    en: { title: 'Cashback Policy', body: [
      'Cashback is a reward from Linkernx. Linkernx Store cashback is set per product based on actual profit margin; Partner cashback is a fixed share (default 40%) of the merchant-verified eligible commission.',
      'Wallet statuses: Pending (eligibility not yet met), Confirmed (verified and withdrawable), Paid (withdrawn), Rejected / Cancelled / Reversed (not payable).',
      'Direct store cashback confirms after successful delivery plus the return period. Cancelled and returned orders earn no cashback.',
      'Daraz (Partner) cashback confirms only after Linkernx verifies the merchant commission. Submitting an Order ID or screenshot does not by itself prove commission was received.',
      'Every wallet transaction is linked to an auditable source record. Duplicate credits are prevented by unique constraints.',
      'Minimum withdrawal is shown in your dashboard. Only bKash and Nagad withdrawals are supported, and only confirmed cashback can be withdrawn.'
    ] },
    bn: { title: 'ক্যাশব্যাক নীতি', body: [
      'ক্যাশব্যাক লিংকারনেক্সের একটি রিওয়ার্ড। লিংকারনেক্স স্টোরের ক্যাশব্যাক প্রকৃত লাভের মার্জিন অনুযায়ী প্রতি পণ্যে নির্ধারিত; পার্টনার ক্যাশব্যাক মার্চেন্ট-যাচাইকৃত যোগ্য কমিশনের নির্দিষ্ট অংশ (ডিফল্ট ৪০%)।',
      'ওয়ালেট স্ট্যাটাস: পেন্ডিং (যোগ্যতা এখনো নয়), নিশ্চিত (যাচাইকৃত ও উইথড্রযোগ্য), পরিশোধিত (উইথড্র হয়েছে), বাতিল/ক্যান্সেলড/রিভার্সড (প্রযোজ্য নয়)।',
      'ডিরেক্ট স্টোর ক্যাশব্যাক সফল ডেলিভারি ও রিটার্ন সময়ের পরে নিশ্চিত হয়। বাতিল ও রিটার্ন অর্ডারে ক্যাশব্যাক নেই।',
      'ডারাজ (পার্টনার) ক্যাশব্যাক কেবল লিংকারনেক্স মার্চেন্ট কমিশন যাচাই করার পরে নিশ্চিত হয়। অর্ডার আইডি বা স্ক্রিনশট জমা দেওয়া নিজে প্রমাণ করে না যে কমিশন পাওয়া গেছে।',
      'প্রতিটি ওয়ালেট লেনদেন একটি অডিটযোগ্য সোর্স রেকর্ডের সাথে সংযুক্ত। ইউনিক কনস্ট্রেইন্ট দিয়ে ডুপ্লিকেট ক্রেডিট প্রতিরোধ করা হয়।',
      'সর্বনিম্ন উইথড্র ড্যাশবোর্ডে দেখানো হয়। শুধু বিকাশ ও নগদ উইথড্র সমর্থিত, এবং কেবল নিশ্চিত ক্যাশব্যাক উইথড্র করা যায়।'
    ] }
  }
};

export default function Legal() {
  const { doc } = useParams();
  const { lang, fmt } = useLang();
  const site = useSite();
  const d = DOCS[doc || 'privacy'] || DOCS.privacy;
  const content = d[lang];
  const kicker = site?.settings.affiliate_cashback_pct ?? 40;

  return (
    <div className="container-app py-8">
      <div className="mx-auto max-w-3xl">
        <nav className="mb-3 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-400">
          {Object.entries(DOCS).map(([k, v]) => (
            <Link key={k} to={`/legal/${k}`} className={`rounded-full px-3 py-1.5 ${doc === k || (!doc && k === 'privacy') ? 'bg-forest-900 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
              {v[lang].title}
            </Link>
          ))}
        </nav>
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-2xl font-extrabold text-forest-900">{content.title}</h1>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{lang === 'bn' ? 'সর্বশেষ আপডেট: ডিসেম্বর ২০২৬' : 'Last updated: December 2026'}</p>
          <div className="mt-5 space-y-3.5">
            {content.body.map((p, i) => (
              <p key={i} className="text-[13px] leading-relaxed text-slate-600">{p.replace('default 40%', `default ${kicker}%`)}</p>
            ))}
          </div>
          <ContactSupport className="mt-5" />

          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-400">
            {lang === 'bn' ? 'এই লেখাগুলো ব্যবহারিক সারাংশ — প্রোডাকশনে যাওয়ার আগে যোগ্য আইনজীবী দিয়ে যাচাই করান।' : 'These texts are practical summaries — have them reviewed by a qualified lawyer before launching to production.'}
          </p>
        </div>
      </div>
    </div>
  );
}
