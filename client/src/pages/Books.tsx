import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { useAuth } from '../lib/store';
import { useSite } from '../lib/site';
import ProductCard, { Product } from '../components/ProductCard';
import { EmptyState, Field, Spinner } from '../components/ui';

/* A book is any product whose category is the books category. Only real
   products from the live catalogue are ever shown — nothing is invented.
   Today that is the single partner book; the page grows automatically as
   real books are added. */
export function isBookProduct(p: any): boolean {
  const s = String(p?.category?.slug || '').toLowerCase();
  return s === 'books' || s === 'book' || s.endsWith('-books');
}

export default function Books() {
  const { t, lang } = useLang();
  const { user } = useAuth();
  const site = useSite();
  const [products, setProducts] = useState<Product[] | null>(null);

  /* ---- book request form (signed-in customers only, like the /go/ gate) ---- */
  const [form, setForm] = useState({ title: '', author: '', publisher: '', edition: '', phone: '', notes: '', ship_address: '', ship_area: 'dhaka' });
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (user?.mobile && !form.phone) setForm(f => ({ ...f, phone: user.mobile }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.mobile]);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try {
      await api.post('/api/book-requests', {
        title: form.title.trim(), author: form.author.trim(),
        publisher: form.publisher.trim() || undefined, edition: form.edition.trim() || undefined,
        phone: form.phone.trim(), notes: form.notes.trim() || undefined,
        ship_name: user?.full_name || undefined,
        ship_address: form.ship_address.trim() || undefined, ship_area: form.ship_address.trim() ? form.ship_area : undefined
      });
      setMsg({ type: 'ok', text: t('br.submitted') });
      setForm({ title: '', author: '', publisher: '', edition: '', phone: user?.mobile || '', notes: '', ship_address: '', ship_area: 'dhaka' });
    } catch (err: any) {
      setMsg({ type: 'err', text: err instanceof ApiError ? (err.data?.error || t('c.error')) : t('c.error') });
    } finally { setBusy(false); }
  };

  useEffect(() => {
    // Fetch the books category directly (limit 120 covers the whole
    // category). The old unfiltered /api/products call only returned the
    // first 60 products by sales, so the single book (0 sold) never
    // appeared and the page wrongly said "no books listed".
    api.get('/api/products?category=books&limit=120')
      .then(d => setProducts(((d.products || d || []) as Product[]).filter(isBookProduct)))
      .catch(() => setProducts([]));
  }, []);

  return (
    <div className="container-app py-8">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-forest-900 sm:text-3xl">
          <BookOpen size={22} className="text-brand-600" />
          {t('col.books')}
        </h1>
        <p className="mt-1 text-[13px] text-slate-500">{t('col.booksSub')}</p>
      </div>

      {!products ? (
        <div className="py-12"><Spinner /></div>
      ) : products.length === 0 ? (
        <EmptyState
          title={t('books.empty')}
          sub={lang === 'bn' ? 'বই পাওয়া গেলে এখানে দেখাবে।' : 'Books will appear here when listed.'}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.map(p => <ProductCard key={p.id} p={p} />)}
        </div>
      )}

      {/* ---- Request a book that is not listed ---- */}
      <section className="mt-10 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 shadow-card sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-forest-900">
          <BookOpen size={18} className="text-brand-600" /> {t('br.title')}
        </h2>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-slate-600">{t('br.sub')}</p>
        <ol className="mt-3 space-y-1 text-[12.5px] leading-relaxed text-slate-600">
          <li>{t('br.how1')}</li>
          <li>{t('br.how2')}</li>
          <li>{t('br.how3')}</li>
        </ol>

        {!user ? (
          <p className="mt-4 rounded-xl bg-white px-4 py-3 text-[13px] font-semibold text-slate-600">
            <Link to={`/login?next=${encodeURIComponent('/books')}`} className="font-bold text-brand-700 hover:underline">{t('br.loginRequired')}</Link>
          </p>
        ) : (
          <form onSubmit={submitRequest} className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label={t('br.bookTitle') + ' *'}>
              <input className="input" required value={form.title} onChange={e => set('title', e.target.value)} placeholder={lang === 'bn' ? 'যেমন: পদ্মা নদীর মাঝি' : 'e.g. Before the Coffee Gets Cold'} />
            </Field>
            <Field label={t('br.author') + ' *'}>
              <input className="input" required value={form.author} onChange={e => set('author', e.target.value)} placeholder={lang === 'bn' ? 'যেমন: মানিক বন্দ্যোপাধ্যায়' : 'e.g. Toshikazu Kawaguchi'} />
            </Field>
            <Field label={t('br.publisher') + ' (' + t('c.optional') + ')'}>
              <input className="input" value={form.publisher} onChange={e => set('publisher', e.target.value)} />
            </Field>
            <Field label={t('br.edition') + ' (' + t('c.optional') + ')'}>
              <input className="input" value={form.edition} onChange={e => set('edition', e.target.value)} placeholder={lang === 'bn' ? 'যেমন: ২০২৪ সংস্করণ' : 'e.g. 2024 edition'} />
            </Field>
            <Field label={t('br.phone') + ' *'} hint={t('br.phoneHint')}>
              <input className="input" required inputMode="tel" placeholder="01XXXXXXXXX" value={form.phone} onChange={e => set('phone', e.target.value)} />
            </Field>
            <Field label={t('br.shipAddress') + ' (' + t('c.optional') + ')'}>
              <input className="input" value={form.ship_address} onChange={e => set('ship_address', e.target.value)} placeholder={lang === 'bn' ? 'বাসা, রোড, এলাকা, জেলা' : 'House, road, area, district'} />
            </Field>
            {form.ship_address.trim() && (
              <Field label={t('br.shipArea')}>
                <div className="grid grid-cols-2 gap-2">
                  {([['dhaka', t('co.dhaka', { n: site?.settings.delivery_dhaka ?? 80 })], ['outside', t('co.outside', { n: site?.settings.delivery_outside ?? 130 })]] as const).map(([v, l]) => (
                    <button key={v} type="button" onClick={() => set('ship_area', v)}
                      className={`rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition ${form.ship_area === v ? 'border-forest-900 bg-forest-50 text-forest-900' : 'border-slate-200 bg-white text-slate-600'}`}>{l}</button>
                  ))}
                </div>
              </Field>
            )}
            <Field label={t('br.notes') + ' (' + t('c.optional') + ')'}>
              <input className="input" value={form.notes} onChange={e => set('notes', e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <button disabled={busy} className="rounded-xl bg-forest-900 px-6 py-2.5 text-[13px] font-bold text-white transition hover:bg-forest-800 disabled:opacity-60">
                {busy ? t('c.loading') : t('br.submit')}
              </button>
              <Link to="/dashboard/book-requests" className="ml-3 text-[12.5px] font-bold text-brand-700 hover:underline">{t('br.myRequests')} →</Link>
            </div>
            {msg && (
              <p className={`rounded-xl px-3 py-2.5 text-[12px] font-semibold sm:col-span-2 ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{msg.text}</p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
