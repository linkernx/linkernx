/*
 * Phone / WhatsApp link helpers.
 *
 * WHY THIS EXISTS: the site used to build WhatsApp links with
 *   number.replace(/[^\d]/g, '')
 * which turns a local BD number like 01942172123 into 1942172123 — dropping the
 * leading 0 and never adding the 880 country code, i.e. a broken wa.me link.
 * Every phone/WhatsApp link must go through these helpers so the number the
 * owner types in Admin → Settings always produces a working link.
 */

/** Digits only, for tel: links. Keeps any country code the admin typed. */
export function telHref(raw?: string | null): string {
  return `tel:${String(raw || '').replace(/[^\d+]/g, '')}`;
}

/**
 * wa.me link with a proper international prefix.
 *   01942172123    -> 8801942172123
 *   +8801942172123 -> 8801942172123
 *   8801942172123  -> 8801942172123
 * The admin may type the number in any of these forms.
 */
export function waHref(raw?: string | null, defaultCc = '880'): string {
  let d = String(raw || '').replace(/[^\d]/g, '');
  if (!d) return '';
  if (d.startsWith(defaultCc)) return `https://wa.me/${d}`;          // already international
  if (d.startsWith('0')) return `https://wa.me/${defaultCc}${d.slice(1)}`; // local form, drop trunk 0
  if (d.length <= 10) return `https://wa.me/${defaultCc}${d}`;        // 10-digit local without 0
  return `https://wa.me/${d}`;                                        // some other country code
}

/** True when the admin has a usable support number configured. */
export function hasSupportNumber(contact?: { phone?: string; whatsapp?: string } | null): boolean {
  const c = contact || {};
  return !!(String(c.phone || '').trim() || String(c.whatsapp || '').trim());
}

/** The number to display: phone first, else WhatsApp. */
export function supportDisplay(contact?: { phone?: string; whatsapp?: string } | null): string {
  const c = contact || {};
  return String(c.phone || '').trim() || String(c.whatsapp || '').trim();
}
