export interface PartnerStore {
  slug: string;
  name: string;
  name_bn: string;
  rate: number;
  category: string;
  category_bn: string;
  url: string;
  color: string;
  short: string;
  short_bn: string;
  steps_en: string[];
  steps_bn: string[];
}

export const PARTNER_STORES: PartnerStore[] = [
  {
    slug: 'daraz',
    name: 'Daraz',
    name_bn: 'দারাজ',
    rate: 12,
    category: 'Marketplace',
    category_bn: 'মার্কেটপ্লেস',
    url: 'https://www.daraz.com.bd',
    color: 'from-orange-500 to-amber-600',
    short: 'Electronics, fashion, home & daily essentials across Bangladesh.',
    short_bn: 'ইলেকট্রনিক্স, ফ্যাশন, হোম ও নিত্যপ্রয়োজনীয় পণ্য।',
    steps_en: [
      'Sign in to your RibhLife account so your visit can be linked.',
      'Click "Go to Shop" below to open Daraz and complete your purchase.',
      'Submit your Daraz Order ID (or upload your cash memo) in your dashboard.',
      'Cashback is confirmed after Daraz verifies the delivered order.'
    ],
    steps_bn: [
      'আপনার RibhLife অ্যাকাউন্টে সাইন ইন করুন।',
      'নিচের "Go to Shop" বাটনে ক্লিক করে দারাজ থেকে অর্ডার সম্পন্ন করুন।',
      'ড্যাশবোর্ডে আপনার দারাজ অর্ডার আইডি বা ক্যাশ মেমো জমা দিন।',
      'অর্ডার ডেলিভারি ও যাচাইয়ের পর ক্যাশব্যাক কনফার্ম হবে।'
    ]
  },
  {
    slug: 'fabrilife',
    name: 'FabriLife',
    name_bn: 'ফ্যাব্রিলাইফ',
    rate: 5,
    category: 'Fashion',
    category_bn: 'ফ্যাশন',
    url: 'https://fabrilife.com/r/LINKERNX10',
    color: 'from-violet-600 to-purple-700',
    short: "Men's premium hoodies, sweatshirts and fashion from a Bangladeshi brand.",
    short_bn: 'বাংলাদেশি ব্র্যান্ডের পুরুষদের প্রিমিয়াম হুডি, সোয়েটশার্ট ও ফ্যাশন।',
    steps_en: [
      'Sign in to RibhLife before clicking through, so your visit can be linked.',
      'Click "Go to Shop" to open FabriLife. Use code LINKERNX10 at checkout for 10% off — the code starts working once FabriLife activates the account.',
      'Complete your purchase on FabriLife and keep your order ID or receipt.',
      'Cashback is confirmed only after FabriLife verifies the fully delivered order.'
    ],
    steps_bn: [
      'ক্লিক করার আগে RibhLife-এ সাইন ইন করুন।',
      '"Go to Shop" বাটনে ক্লিক করে ফ্যাব্রিলাইফ খুলুন। চেকআউটে LINKERNX10 কোডে ১০% ছাড় — ফ্যাব্রিলাইফ অ্যাকাউন্ট চালু করলেই কোডটি কাজ করবে।',
      'ফ্যাব্রিলাইফে কেনাকাটা শেষ করে অর্ডার আইডি বা রসিদ সংরক্ষণ করুন।',
      'সম্পূর্ণ ডেলিভারি হওয়া অর্ডার ফ্যাব্রিলাইফ যাচাই করার পরই ক্যাশব্যাক কনফার্ম হবে।'
    ]
  },
  {
    slug: 'rokomari',
    name: 'Rokomari',
    name_bn: 'রকমারি',
    rate: 5,
    category: 'Books & Stationery',
    category_bn: 'বই ও স্টেশনারি',
    url: 'https://www.rokomari.com',
    color: 'from-emerald-600 to-teal-700',
    short: 'Books, academic guides, stationery and gift items.',
    short_bn: 'বই, একাডেমিক গাইড, স্টেশনারি ও গিফট আইটেম।',
    steps_en: [
      'Sign in to RibhLife before clicking through.',
      'Click "Go to Shop" to visit Rokomari and place your order.',
      'Keep your order confirmation / receipt to submit in your dashboard.',
      'Cashback moves to Available after the return window closes.'
    ],
    steps_bn: [
      'ক্লিক করার আগে RibhLife-এ সাইন ইন করুন।',
      '"Go to Shop" বাটনে ক্লিক করে রকমারি থেকে অর্ডার করুন।',
      'অর্ডার কনফার্মেশন বা রসিদ সংরক্ষণ করুন এবং ড্যাশবোর্ডে জমা দিন।',
      'রিটার্ন সময় শেষ হলে ক্যাশব্যাক ওয়ালেটে যোগ হবে।'
    ]
  },
  {
    slug: 'ajkerdeal',
    name: 'AjkerDeal',
    name_bn: 'আজকেরডিল',
    rate: 15,
    category: 'Lifestyle & Deals',
    category_bn: 'লাইফস্টাইল ও ডিল',
    url: 'https://ajkerdeal.com',
    color: 'from-rose-500 to-pink-600',
    short: 'Fashion, gadgets, accessories and everyday value deals.',
    short_bn: 'ফ্যাশন, গ্যাজেট, অ্যাক্সেসরিজ ও প্রতিদিনের ডিল।',
    steps_en: [
      'Sign in to RibhLife first.',
      'Click "Go to Shop" to open AjkerDeal and complete checkout.',
      'Upload your receipt or order ID in the cashback claim form.',
      'Cashback is credited once the merchant confirms delivery.'
    ],
    steps_bn: [
      'প্রথমে RibhLife-এ সাইন ইন করুন।',
      '"Go to Shop" বাটনে ক্লিক করে আজকেরডিল থেকে অর্ডার করুন।',
      'ক্যাশব্যাক ক্লেইম ফর্মে রসিদ বা অর্ডার আইডি জমা দিন।',
      'ডেলিভারি কনফার্ম হলে ক্যাশব্যাক যোগ হবে।'
    ]
  },
  {
    slug: 'othoba',
    name: 'Othoba',
    name_bn: 'অথবা',
    rate: 7,
    category: 'Home & Living',
    category_bn: 'হোম ও লিভিং',
    url: 'https://www.othoba.com',
    color: 'from-sky-600 to-blue-700',
    short: 'Home appliances, furniture, groceries and electronics.',
    short_bn: 'হোম অ্যাপ্লায়েন্স, ফার্নিচার, গ্রোসারি ও ইলেকট্রনিক্স।',
    steps_en: [
      'Sign in to your RibhLife account.',
      'Click "Go to Shop" to visit Othoba and place your order.',
      'Submit your order receipt or ID in your dashboard.',
      'Cashback is confirmed after successful delivery.'
    ],
    steps_bn: [
      'আপনার RibhLife অ্যাকাউন্টে সাইন ইন করুন।',
      '"Go to Shop" বাটনে ক্লিক করে অথবা থেকে অর্ডার করুন।',
      'ড্যাশবোর্ডে অর্ডারের রসিদ বা আইডি জমা দিন।',
      'সফল ডেলিভারির পর ক্যাশব্যাক কনফার্ম হবে।'
    ]
  },
  {
    slug: 'foodpanda',
    name: 'Foodpanda',
    name_bn: 'ফুডপান্ডা',
    rate: 10,
    category: 'Food & Delivery',
    category_bn: 'খাবার ও ডেলিভারি',
    url: 'https://www.foodpanda.com.bd',
    color: 'from-pink-600 to-rose-700',
    short: 'Restaurant food delivery, pandamart and daily groceries.',
    short_bn: 'রেস্টুরেন্ট খাবার ডেলিভারি, পান্ডামার্ট ও গ্রোসারি।',
    steps_en: [
      'Sign in to RibhLife before ordering.',
      'Click "Go to Shop" to open Foodpanda and place your order.',
      'Upload your order receipt screenshot in the claim form.',
      'Eligible cashback is verified and added to your wallet.'
    ],
    steps_bn: [
      'অর্ডার করার আগে RibhLife-এ সাইন ইন করুন।',
      '"Go to Shop" বাটনে ক্লিক করে ফুডপান্ডায় অর্ডার করুন।',
      'ক্লেইম ফর্মে অর্ডারের রসিদের স্ক্রিনশট আপলোড করুন।',
      'যাচাইয়ের পর ক্যাশব্যাক আপনার ওয়ালেটে যোগ হবে।'
    ]
  },
  {
    slug: 'chaldal',
    name: 'Chaldal',
    name_bn: 'চালডাল',
    rate: 8,
    category: 'Groceries',
    category_bn: 'গ্রোসারি',
    url: 'https://chaldal.com',
    color: 'from-amber-500 to-orange-600',
    short: 'Fresh groceries, household items and same-day delivery.',
    short_bn: 'তাজা বাজার, গৃহস্থালি পণ্য ও দ্রুত ডেলিভারি।',
    steps_en: [
      'Sign in to RibhLife.',
      'Click "Go to Shop" to open Chaldal and complete your grocery order.',
      'Submit your order receipt or ID in the cashback claim form.',
      'Cashback is confirmed after delivery is completed.'
    ],
    steps_bn: [
      'RibhLife-এ সাইন ইন করুন।',
      '"Go to Shop" বাটনে ক্লিক করে চালডাল থেকে বাজার অর্ডার করুন।',
      'ক্যাশব্যাক ক্লেইম ফর্মে রসিদ বা অর্ডার আইডি জমা দিন।',
      'ডেলিভারি সম্পন্ন হলে ক্যাশব্যাক কনফার্ম হবে।'
    ]
  }
];
