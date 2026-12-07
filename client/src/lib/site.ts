import { useEffect, useState } from 'react';
import { api } from './api';

export interface Category { slug: string; name_en: string; name_bn: string; icon?: string; featured?: number; is_offer?: number; product_count?: number }
export interface SiteSettings {
  site_name: string; delivery_dhaka: number; delivery_outside: number; affiliate_cashback_pct: number;
  min_withdrawal: number; referral_bonus: number; demo_mode: boolean;
  payment_numbers: { bkash: { number: string; label: string }; nagad: { number: string; label: string } };
  contact: {
    support_note_en: string; support_note_bn: string;
    phone?: string; whatsapp?: string; email?: string; hours_en?: string; hours_bn?: string;
  };
  flash_sale?: { start_at: string; end_at: string; enabled: boolean };
  affiliate_disclosure_en?: string; affiliate_disclosure_bn?: string;
  direct_cashback_note_en?: string; direct_cashback_note_bn?: string;
  return_period_days?: number;
}
export interface SiteData { settings: SiteSettings; categories: Category[] }

let cache: SiteData | null = null;
let inflight: Promise<SiteData> | null = null;

export function loadSite(): Promise<SiteData> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = api.get<SiteData>('/api/public/bootstrap').then(d => { cache = d; inflight = null; return d; }).catch(e => { inflight = null; throw e; });
  }
  return inflight;
}

export function useSite() {
  // Start from the built-in defaults (real support number included) so the
  // footer, /help and checkout never render a "contact us via dashboard"
  // placeholder while /api/public/bootstrap is still waking up on a cold
  // start. The server settings replace these defaults as soon as they load.
  const [data, setData] = useState<SiteData | null>(cache ?? { settings: DEFAULT_SETTINGS, categories: [] });
  useEffect(() => {
    let alive = true;
    loadSite().then(d => { if (alive) setData(d); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return data;
}

/*
 * Fallback used only before /api/public/bootstrap answers (or if it fails).
 *
 * demo_mode is FALSE and every PAYMENT number is EMPTY on purpose:
 *  - it previously defaulted to demo_mode: true and the placeholder 01700000000,
 *    which is exactly how a "demo data / test orders" notice could flash on
 *    checkout and how a fake payment number could reach a customer.
 *  - the server is the single source of truth; this object must never invent a
 *    payment number or a mode.
 * The one exception is the SUPPORT phone below: 01942172123 is the owner's
 * real, confirmed support number (also stored in the live site settings), so
 * showing it before bootstrap answers cannot mislead anyone — it only stops
 * the footer / help page flashing "support via dashboard" on cold loads.
 */
export const DEFAULT_SETTINGS: SiteSettings = {
  site_name: 'RibhLife', delivery_dhaka: 80, delivery_outside: 130, affiliate_cashback_pct: 40,
  min_withdrawal: 500, referral_bonus: 30, demo_mode: false,
  payment_numbers: { bkash: { number: '', label: 'bKash' }, nagad: { number: '', label: 'Nagad' } },
  contact: {
    support_note_en: '', support_note_bn: '',
    phone: '01942172123', whatsapp: '01942172123', email: 'ribhlife@gmail.com',
    hours_en: 'Sat–Thu, 10:00 AM – 8:00 PM', hours_bn: 'শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা'
  },
  return_period_days: 7
};
