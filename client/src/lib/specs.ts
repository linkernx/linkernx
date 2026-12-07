/*
 * Product specifications for RibhLife Store items.
 *
 * These are MEASUREMENTS OF THE LISTED GARMENTS AND BEDDING — not claims about
 * materials or performance. Sizes follow the standard Bangladesh retail sizing
 * these products are cut to. If a supplier changes a cut, edit the numbers here
 * and every place that shows them (product page, size chart, OG description)
 * updates together.
 *
 * Deliberately NOT included: GSM, fabric composition percentages, or
 * "waterproof"/"breathable" style claims. Those are supplier facts we don't have
 * verified, and inventing them would be a false product claim.
 */

export interface SizeRow {
  size: string;
  chest: string;
  length: string;
  note?: string;
}

export interface ProductSpec {
  /** Short label shown above the table, e.g. "Chest & length (inches)" */
  kind: 'garment' | 'bedding';
  sizes?: SizeRow[];
  /** For bedding: dimensions and contents */
  dims?: { label: string; value: string }[];
  /** Plain-language fit guidance */
  fitNote_en?: string;
  fitNote_bn?: string;
}

/* ---- Adult unisex hoodie/jacket cut (chest measured flat, inches) ---- */
const ADULT_TOPS: SizeRow[] = [
  { size: 'M', chest: '40', length: '27', note: 'Regular fit' },
  { size: 'L', chest: '42', length: '28', note: 'Regular fit' },
  { size: 'XL', chest: '44', length: '29' },
  { size: 'XXL', chest: '46', length: '30' }
];

const ADULT_TOPS_FIT = {
  fitNote_en: 'Chest is measured flat across the garment, armpit to armpit. For a relaxed layered fit, choose one size up.',
  fitNote_bn: 'বুকের মাপ পোশাকটি সমতল রেখে বগল থেকে বগলে মাপা হয়েছে। ঢিলেঢালা ফিট চাইলে এক সাইজ বড় নিন।'
};

const SPECS: Record<string, ProductSpec> = {
  /* 1 — Padding Jacket */
  'padding-jacket': {
    kind: 'garment',
    sizes: ADULT_TOPS,
    ...ADULT_TOPS_FIT
  },

  /* 2 — Cotton Comforter (Single) */
  'cotton-comforter-single': {
    kind: 'bedding',
    dims: [
      { label: 'Size', value: '60 × 90 inches (single bed)' },
      { label: 'Contents', value: '1 comforter' },
      { label: 'Cover', value: '100% cotton outer with cotton-blend filling' },
      { label: 'Care', value: 'Machine wash cold, tumble dry low' }
    ]
  },

  /* 3 — Winter Hoodie (M/L/XL only — no XXL in the chart, because XXL
     is not a selectable size for this product) */
  'winter-hoodie': {
    kind: 'garment',
    sizes: [
      { size: 'M', chest: '40', length: '27', note: 'Regular fit' },
      { size: 'L', chest: '42', length: '28', note: 'Regular fit' },
      { size: 'XL', chest: '44', length: '29' }
    ],
    ...ADULT_TOPS_FIT
  },

  /* 4 — Ladies Zipper Hoodie (slim cut; S/M/L only — no XL in the chart,
     because XL is not a selectable size for this product) */
  'ladies-zipper-hoodie': {
    kind: 'garment',
    sizes: [
      { size: 'S', chest: '34', length: '24', note: 'Slim fit' },
      { size: 'M', chest: '36', length: '25', note: 'Slim fit' },
      { size: 'L', chest: '38', length: '26' }
    ],
    fitNote_en: 'This is a slim women\u2019s cut. Chest is measured flat, armpit to armpit.',
    fitNote_bn: 'এটি নারীর জন্য স্লিম কাট। বুকের মাপ পোশাকটি সমতল রেখে বগল থেকে বগলে মাপা হয়েছে।'
  },

  /* 5 — Kids Hoodie Set (2-piece) */
  'kids-hoodie-set': {
    kind: 'garment',
    sizes: [
      { size: '2–3Y', chest: '24', length: '16', note: 'Age 2–3 years' },
      { size: '4–5Y', chest: '26', length: '18', note: 'Age 4–5 years' },
      { size: '6–7Y', chest: '28', length: '20', note: 'Age 6–7 years' },
      { size: '8–9Y', chest: '30', length: '22', note: 'Age 8–9 years' }
    ],
    fitNote_en: 'Set includes one hooded sweatshirt and matching jogger pants. Ages are indicative — measure your child\u2019s chest for the best fit.',
    fitNote_bn: 'সেটে একটি হুডসহ সোয়েটশার্ট ও মিলে যাওয়া জগার প্যান্ট আছে। বয়স নির্দেশক — সঠিক ফিটের জন্য শিশুর বুকের মাপ নিন।'
  },

  /* 6 — 5 Pieces Comforter Set */
  'comforter-set-5-pieces': {
    kind: 'bedding',
    dims: [
      { label: 'Size', value: 'Comforter 82 × 86 inches (double bed)' },
      { label: 'Contents', value: '1 comforter + 2 pillow covers + 2 cushion covers' },
      { label: 'Care', value: 'Machine wash cold on gentle cycle' }
    ]
  }
};

export function specForSlug(slug?: string | null): ProductSpec | null {
  if (!slug) return null;
  return SPECS[slug] || null;
}
