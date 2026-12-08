import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Languages, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Field, Modal, Spinner, TypeBadge } from '../../components/ui';
import { useFetch } from '../../lib/useFetch';
import { AdminHead, LoadError, Money, PrivateField } from './ui';
import Categories from './Categories';
import { useConfirm } from '../../components/ConfirmDialog';

interface P {
  id: number; slug: string; product_type: 'direct' | 'affiliate'; name_en: string; name_bn: string;
  desc_en: string; desc_bn: string; category_id: number | null; images: string[]; supplier_id: number | null;
  supplier_cost: number | null; price: number; old_price: number | null; stock: number; cashback: number;
  variants: { name: string; options: string[] }[]; delivery_info_en: string; delivery_info_bn: string;
  status: string; merchant: string | null; original_url: string | null; tracking_url: string | null;
  subid_param: string | null; est_commission: number | null; cashback_eligible: string; featured: number;
  supplier_url: string | null; cat_name?: string;
}

const empty = {
  name_en: '', name_bn: '', desc_en: '', desc_bn: '', product_type: 'direct', category_id: '',
  images: '', supplier_id: '', supplier_cost: '', price: '', old_price: '', stock: '0', cashback: '0',
  variantsText: '', delivery_info_en: '', delivery_info_bn: '', status: 'active', merchant: 'FabriLife',
  original_url: '', tracking_url: '', subid_param: '', est_commission: '', cashback_eligible: 'manual_verification', featured: false,
  supplier_url: ''
};

export default function Products() {
  const confirm = useConfirm();
  const [uploading, setUploading] = useState(false);
  const [tab, setTab] = useState<'products' | 'taxonomy'>('products');

  /* Upload a product image to the DB-backed media library (survives redeploys). */
  const pickImage = async (file?: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result));
        fr.onerror = () => reject(new Error('read failed'));
        fr.readAsDataURL(file);
      });
      const r = await api.post<{ url: string }>('/api/admin/media', { filename: file.name, data_url: dataUrl });
      setForm((f: any) => ({ ...f, images: [f.images, r.url].filter(Boolean).join('\n') }));
      push(t('c.saved'));
    } catch (e: any) {
      push(e instanceof ApiError ? (e.data?.error || e.message) : 'Upload failed', 'error');
    } finally { setUploading(false); }
  };
  const { t, lang, fmt } = useLang();
  const { push } = useToast();
  const { data: listData, error: listError, loading: listLoading, reload: reloadList } = useFetch<P[]>('/api/admin/products');
  const list = listData;
  const load = () => reloadList();
  const [cats, setCats] = useState<any[]>([]);
  const [sups, setSups] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<P | null>(null);
  const [form, setForm] = useState<any>(empty);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  /* One-language entry (2026-12-08): which fields were auto-translated
     (editable — the note under them says so), per-field busy flags, and
     the last translation failure note. */
  const [autoMark, setAutoMark] = useState<Record<string, boolean>>({});
  const [trBusy, setTrBusy] = useState<Record<string, boolean>>({});
  const [trErr, setTrErr] = useState('');

  useEffect(() => {
    api.get('/api/admin/categories').then(setCats).catch(() => {});
    api.get('/api/admin/suppliers').then(setSups).catch(() => {});
  }, []);

  // Arriving from the Dashboard "Add Product" shortcut opens the form immediately.
  const [sp] = useSearchParams();
  const wantsNew = sp.get('new') === '1';
  useEffect(() => {
    if (wantsNew) openNew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsNew]);

  const filtered = useMemo(() => (list || []).filter(p =>
    (!typeFilter || p.product_type === typeFilter) &&
    (!q || `${p.name_en} ${p.name_bn} ${p.slug}`.toLowerCase().includes(q.toLowerCase()))
  ), [list, q, typeFilter]);

  const openNew = () => { setEditing(null); setForm(empty); setErr(''); setAutoMark({}); setTrErr(''); setModal(true); };
  const openEdit = (p: P) => {
    setEditing(p);
    setForm({
      ...empty, name_en: p.name_en, name_bn: p.name_bn, desc_en: p.desc_en, desc_bn: p.desc_bn,
      product_type: p.product_type, category_id: String(p.category_id || ''), images: (p.images || []).join('\n'),
      supplier_id: String(p.supplier_id || ''), supplier_cost: p.supplier_cost ?? '', price: String(p.price),
      old_price: p.old_price ?? '', stock: String(p.stock), cashback: String(p.cashback),
      variantsText: (p.variants || []).map(v => `${v.name}: ${v.options.join(', ')}`).join('\n'),
      delivery_info_en: p.delivery_info_en || '', delivery_info_bn: p.delivery_info_bn || '', status: p.status,
      merchant: p.merchant || 'FabriLife', original_url: p.original_url || '', tracking_url: p.tracking_url || '',
      subid_param: p.subid_param || '', est_commission: p.est_commission ?? '', cashback_eligible: p.cashback_eligible,
      featured: !!p.featured, supplier_url: p.supplier_url || ''
    });
    setErr(''); setAutoMark({}); setTrErr(''); setModal(true);
  };

  const parseVariants = (txt: string) => txt.split('\n').filter(Boolean).map(line => {
    const [name, opts] = line.split(':');
    return { name: (name || '').trim(), options: (opts || '').split(',').map(o => o.trim()).filter(Boolean) };
  }).filter(v => v.name && v.options.length);

  /* ---------- one-language entry: auto-translation ---------- */
  const setField = (key: string, value: string) => {
    setForm((f: any) => ({ ...f, [key]: value }));
    setAutoMark(m => (m[key] ? { ...m, [key]: false } : m));
  };
  /* Translate in the admin's own browser first: Google's free endpoint
     works from a normal phone/browser IP. Falls back to the server
     endpoint (which tries Google, LibreTranslate, then MyMemory). */
  const translateText = async (text: string, from: 'en' | 'bn', to: 'en' | 'bn'): Promise<string> => {
    try {
      const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`;
      const r = await fetch(u);
      if (!r.ok) throw new Error('google ' + r.status);
      const j = await r.json();
      const out = (j?.[0] || []).map((s: any) => s?.[0] || '').join('').trim();
      if (!out) throw new Error('google empty');
      return out;
    } catch {
      const r = await api.post<{ text: string }>('/api/admin/translate', { text, from, to });
      if (!r.text) throw new Error('empty');
      return r.text;
    }
  };
  /* Fill the other language of a pair by translation. Auto mode (blur)
     only fills an empty target and never overwrites text the admin typed.
     The button (force) re-fills even an auto-filled target. */
  const translateInto = async (fromKey: string, toKey: string, fromLang: 'en' | 'bn', toLang: 'en' | 'bn', force = false) => {
    const src = String(form[fromKey] || '').trim();
    if (!src) return;
    if (String(form[toKey] || '').trim() && !force) return;
    setTrBusy(b => ({ ...b, [toKey]: true }));
    setTrErr('');
    try {
      const out = await translateText(src, fromLang, toLang);
      setForm((f: any) => {
        const now = String(f[toKey] || '').trim();
        if (now && !force) return f; // the admin typed something meanwhile — keep it
        return { ...f, [toKey]: out };
      });
      setAutoMark(m => ({ ...m, [toKey]: true }));
    } catch {
      setTrErr(t('a.translateFailed'));
    } finally {
      setTrBusy(b => ({ ...b, [toKey]: false }));
    }
  };
  const trBtn = (fromKey: string, toKey: string, fromLang: 'en' | 'bn', toLang: 'en' | 'bn') => (
    <button type="button" disabled={trBusy[toKey] || !String(form[fromKey] || '').trim()}
      onClick={() => translateInto(fromKey, toKey, fromLang, toLang, true)}
      className="mt-1.5 flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-100 disabled:opacity-50">
      <Languages size={12} /> {trBusy[toKey] ? t('a.translating') : `${t('a.translate')} → ${toLang === 'bn' ? 'বাংলা' : 'English'}`}
    </button>
  );

  const save = async () => {
    setErr(''); setBusy(true);
    const body: any = {
      name_en: form.name_en, name_bn: form.name_bn, desc_en: form.desc_en, desc_bn: form.desc_bn,
      product_type: form.product_type, category_id: form.category_id || null,
      images: form.images.split('\n').map((s: string) => s.trim()).filter(Boolean),
      supplier_id: form.supplier_id || null, supplier_cost: form.supplier_cost === '' ? null : Number(form.supplier_cost),
      price: Number(form.price), old_price: form.old_price === '' ? null : Number(form.old_price),
      stock: Number(form.stock), cashback: Number(form.cashback), variants: parseVariants(form.variantsText),
      delivery_info_en: form.delivery_info_en, delivery_info_bn: form.delivery_info_bn, status: form.status,
      featured: form.featured,
      supplier_url: String(form.supplier_url || '').trim() || null
    };
    if (form.product_type === 'affiliate') {
      Object.assign(body, { merchant: form.merchant, original_url: form.original_url, tracking_url: form.tracking_url, subid_param: form.subid_param || null, est_commission: form.est_commission === '' ? null : Number(form.est_commission), cashback_eligible: form.cashback_eligible });
    }
    try {
      if (editing) await api.put(`/api/admin/products/${editing.id}`, body);
      else await api.post('/api/admin/products', body);
      push(t('c.saved')); setModal(false); load();
    } catch (e: any) { setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error')); }
    finally { setBusy(false); }
  };

  const del = async (p: P) => {
    const ok = await confirm({
      title: t('c.delete'),
      message: `${p.name_en} — ${lang === 'bn' ? 'মুছে ফেলতে চান? এটি ফেরানো যাবে না।' : 'Delete this product? This cannot be undone.'}`,
      confirmLabel: t('c.delete'),
      danger: true
    });
    if (!ok) return;
    try {
      const r = await api.del(`/api/admin/products/${p.id}`);
      push(r.archived ? (r.message || t('c.saved')) : t('c.deleted'), r.archived ? 'info' : 'success');
      load();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };

  return (
    <div>
      <AdminHead title={t('a.products')} sub={t('a.privateNote')}
        actions={tab === 'products' ? <button onClick={openNew} className="flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2.5 text-[12px] font-bold text-white hover:bg-forest-800"><Plus size={14} /> {t('a.addProduct')}</button> : undefined} />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {([
          ['products', lang === 'bn' ? 'প্রোডাক্ট' : 'Products'],
          ['taxonomy', lang === 'bn' ? 'ক্যাটাগরি ও সাপ্লায়ার' : 'Categories & Suppliers']
        ] as const).map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${tab === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{l}</button>
        ))}
      </div>

      {tab === 'taxonomy' ? <Categories /> : (
      <>
      <div className="mb-3 flex flex-wrap gap-2">
        <input className="input max-w-xs py-2 text-[12px]" placeholder={t('a.searchProducts')} value={q} onChange={e => setQ(e.target.value)} />
        {[['', t('c.all')], ['direct', t('home.labelStore')], ['affiliate', t('home.labelPartner')]].map(([v, l]) => (
          <button key={v} onClick={() => setTypeFilter(v)}
            className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${typeFilter === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{l}</button>
        ))}
      </div>

      {listLoading && !list ? <Spinner /> : listError && !list ? (
        <LoadError error={listError} onRetry={reloadList} />
      ) : (
        <div className="table-wrap">
          <table className="table min-w-[820px]">
            <thead>
              <tr><th>Product</th><th>{t('shop.productType')}</th><th>{t('c.price')}</th><th>🔒 Cost</th><th>{t('c.stock')}</th><th>{t('c.cashback')}</th><th>{t('c.status')}</th><th /></tr>
            </thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <img src={p.images?.[0]} alt="" className="h-9 w-9 rounded-lg object-cover" onError={e => ((e.target as HTMLImageElement).style.opacity = '0')} />
                      <div className="min-w-0">
                        <p className="line-2 max-w-[220px] text-[12px] font-bold text-slate-800">{lang === 'bn' ? p.name_bn : p.name_en}</p>
                        <p className="text-[10px] text-slate-400">{p.cat_name} · #{p.id}</p>
                      </div>
                    </div>
                  </td>
                  <td><TypeBadge type={p.product_type} /></td>
                  <td><Money n={p.price} /></td>
                  <td className="text-[11.5px] text-amber-700">{p.supplier_cost != null ? <Money n={p.supplier_cost} /> : '—'}</td>
                  <td className="text-[12px]">{p.product_type === 'direct' ? p.stock : 'N/A'}</td>
                  <td className="text-[12px]">{p.product_type === 'direct' ? <Money n={p.cashback} /> : '—'}</td>
                  <td><span className={`chip ${p.status === 'active' ? 'bg-emerald-50 text-emerald-700' : p.status === 'hidden' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700'}`}>{p.status}</span></td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(p)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-sky-600 hover:bg-sky-50 hover:text-sky-800"><Pencil size={12} /> {t('c.edit')}</button>
                      <button onClick={() => del(p)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-red-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={12} /> {t('c.delete')}</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-[12px] text-slate-400">{t('shop.noResults')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? t('a.editProduct') : t('a.addProduct')} wide>
        <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-[11.5px] font-semibold text-emerald-800">{t('a.oneLangHint')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('shop.productType')}>
            <select className="input" disabled={!!editing} value={form.product_type} onChange={e => setForm((f: any) => ({ ...f, product_type: e.target.value }))}>
              <option value="direct">{t('home.labelStore')}</option>
              <option value="affiliate">{t('home.labelPartner')}</option>
            </select>
          </Field>
          <Field label={t('shop.category')}>
            <select className="input" value={form.category_id} onChange={e => setForm((f: any) => ({ ...f, category_id: e.target.value }))}>
              <option value="">—</option>
              {cats.map(c => <option key={c.id} value={c.id}>{c.name_en}</option>)}
            </select>
          </Field>
          <Field label={t('a.nameEn')} hint={autoMark.name_en ? t('a.autoTranslated') : undefined}>
            <input className="input" value={form.name_en} onChange={e => setField('name_en', e.target.value)} onBlur={() => translateInto('name_en', 'name_bn', 'en', 'bn')} />
            {trBtn('name_en', 'name_bn', 'en', 'bn')}
          </Field>
          <Field label={t('a.nameBn')} hint={autoMark.name_bn ? t('a.autoTranslated') : undefined}>
            <input className="input font-bangla" value={form.name_bn} onChange={e => setField('name_bn', e.target.value)} onBlur={() => translateInto('name_bn', 'name_en', 'bn', 'en')} />
            {trBtn('name_bn', 'name_en', 'bn', 'en')}
          </Field>
          <Field label={t('a.descEn')} hint={autoMark.desc_en ? t('a.autoTranslated') : undefined}>
            <textarea className="input" rows={3} value={form.desc_en} onChange={e => setField('desc_en', e.target.value)} onBlur={() => translateInto('desc_en', 'desc_bn', 'en', 'bn')} />
            {trBtn('desc_en', 'desc_bn', 'en', 'bn')}
          </Field>
          <Field label={t('a.descBn')} hint={autoMark.desc_bn ? t('a.autoTranslated') : undefined}>
            <textarea className="input font-bangla" rows={3} value={form.desc_bn} onChange={e => setField('desc_bn', e.target.value)} onBlur={() => translateInto('desc_bn', 'desc_en', 'bn', 'en')} />
            {trBtn('desc_bn', 'desc_en', 'bn', 'en')}
          </Field>
          <Field label={lang === 'bn' ? 'প্রোডাক্ট ছবি' : 'Product images'}>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-bold text-white ${uploading ? 'bg-slate-400' : 'bg-forest-900 hover:bg-forest-800'}`}>
                  <Upload size={13} /> {uploading ? (lang === 'bn' ? 'আপলোড হচ্ছে…' : 'Uploading…') : (lang === 'bn' ? 'ছবি আপলোড করুন' : 'Upload image')}
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" disabled={uploading}
                    onChange={e => { pickImage(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                <span className="text-[10.5px] text-slate-400">{lang === 'bn' ? 'PNG/JPG/WebP · সর্বোচ্চ ৫MB' : 'PNG / JPG / WebP · max 5 MB'}</span>
              </div>
              {form.images && (
                <div className="flex flex-wrap gap-2">
                  {form.images.split('\n').filter(Boolean).slice(0, 4).map((src: string, i: number) => (
                    <span key={i} className="relative">
                      <img src={src} alt="" className="h-16 w-16 rounded-lg border border-slate-200 object-cover" />
                      <button type="button" onClick={() => setForm((f: any) => ({ ...f, images: f.images.split('\n').filter((_: string, j: number) => j !== i).join('\n') }))}
                        className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-red-600 text-white" aria-label="Remove">
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <textarea className="input font-mono text-[11px]" rows={2} placeholder={lang === 'bn' ? 'অথবা প্রতি লাইনে একটি URL' : 'Or one image URL per line'}
                value={form.images} onChange={e => setForm((f: any) => ({ ...f, images: e.target.value }))} />
            </div>
          </Field>
          <Field label={t('c.price') + ' (৳)'}><input className="input" type="number" value={form.price} onChange={e => setForm((f: any) => ({ ...f, price: e.target.value }))} /></Field>
          <Field label={t('a.oldPrice') + ' (৳)'}><input className="input" type="number" value={form.old_price} onChange={e => setForm((f: any) => ({ ...f, old_price: e.target.value }))} /></Field>

          {form.product_type === 'direct' ? (
            <>
              <Field label={t('c.stock')}><input className="input" type="number" value={form.stock} onChange={e => setForm((f: any) => ({ ...f, stock: e.target.value }))} /></Field>
              <Field label={t('c.cashback') + ' (৳)'}><input className="input" type="number" value={form.cashback} onChange={e => setForm((f: any) => ({ ...f, cashback: e.target.value }))} /></Field>
              <Field label={t('a.supplier')}>
                <select className="input" value={form.supplier_id} onChange={e => setForm((f: any) => ({ ...f, supplier_id: e.target.value }))}>
                  <option value="">—</option>
                  {sups.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              <PrivateField label={t('a.privateCost')}>
                <input className="input border-amber-200" type="number" value={form.supplier_cost} onChange={e => setForm((f: any) => ({ ...f, supplier_cost: e.target.value }))} />
              </PrivateField>
              <Field label="Variants" hint={lang === 'bn' ? 'প্রতি লাইনে: Size: M, L, XL' : 'One per line: Size: M, L, XL'}>
                <textarea className="input font-mono text-[11px]" rows={2} value={form.variantsText} onChange={e => setForm((f: any) => ({ ...f, variantsText: e.target.value }))} />
              </Field>
              <Field label={t('p.deliveryInfo')} hint={autoMark.delivery_info_en ? t('a.autoTranslated') : undefined}>
                <input className="input" value={form.delivery_info_en} onChange={e => setField('delivery_info_en', e.target.value)} onBlur={() => translateInto('delivery_info_en', 'delivery_info_bn', 'en', 'bn')} />
                {trBtn('delivery_info_en', 'delivery_info_bn', 'en', 'bn')}
              </Field>
              <Field label={t('a.deliveryInfoBn')} hint={autoMark.delivery_info_bn ? t('a.autoTranslated') : undefined}>
                <input className="input font-bangla" value={form.delivery_info_bn} onChange={e => setField('delivery_info_bn', e.target.value)} onBlur={() => translateInto('delivery_info_bn', 'delivery_info_en', 'bn', 'en')} />
                {trBtn('delivery_info_bn', 'delivery_info_en', 'bn', 'en')}
              </Field>
            </>
          ) : (
            <>
              <Field label={t('shop.merchant')}><input className="input" value={form.merchant} onChange={e => setForm((f: any) => ({ ...f, merchant: e.target.value }))} /></Field>
              <Field label={t('a.merchantUrl')}><input className="input font-mono text-[11px]" value={form.original_url} onChange={e => setForm((f: any) => ({ ...f, original_url: e.target.value }))} /></Field>
              <Field label={t('a.trackingUrl')}><input className="input font-mono text-[11px]" value={form.tracking_url} onChange={e => setForm((f: any) => ({ ...f, tracking_url: e.target.value }))} /></Field>
              <Field label={t('a.subid')} hint={lang === 'bn' ? 'শুধু অফিসিয়ালি সমর্থিত হলে পূরণ করুন' : 'Only if the merchant officially supports it'}>
                <input className="input font-mono text-[11px]" value={form.subid_param} onChange={e => setForm((f: any) => ({ ...f, subid_param: e.target.value }))} placeholder="leave empty" />
              </Field>
              <PrivateField label={t('a.privateCommission')}>
                <input className="input border-amber-200" type="number" value={form.est_commission} onChange={e => setForm((f: any) => ({ ...f, est_commission: e.target.value }))} />
              </PrivateField>
              <Field label={t('a.cashbackEligibility')}>
                <select className="input" value={form.cashback_eligible} onChange={e => setForm((f: any) => ({ ...f, cashback_eligible: e.target.value }))}>
                  <option value="manual_verification">{t('a.manualVerification')}</option>
                  <option value="eligible">{t('c.approved')}</option>
                </select>
              </Field>
            </>
          )}

          <Field label={lang === 'bn' ? 'সাপ্লায়ার লিংক (শুধু অ্যাডমিন দেখবে)' : 'Supplier link (admin only)'}
            hint={lang === 'bn' ? 'ShopBase প্রোডাক্ট পেজের লিংক — কাস্টমার কখনো দেখবে না, অর্ডার কনফার্ম করার সময় শুধু অ্যাডমিনের কাজে লাগবে।' : 'ShopBase product page link — customers never see it; only the admin uses it when confirming an order.'}>
            <input className="input font-mono text-[11px]" value={form.supplier_url} onChange={e => setForm((f: any) => ({ ...f, supplier_url: e.target.value }))} placeholder="https://shopbasebd.com/store/products/details/..." />
          </Field>

          <Field label={t('c.status')}>
            <select className="input" value={form.status} onChange={e => setForm((f: any) => ({ ...f, status: e.target.value }))}>
              <option value="active">{t('a.statusActive')}</option>
              <option value="hidden">{t('a.statusHidden')}</option>
              <option value="archived">{t('a.statusArchived')}</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 self-end pb-2.5 text-[12px] font-semibold text-slate-600">
            <input type="checkbox" checked={form.featured} onChange={e => setForm((f: any) => ({ ...f, featured: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            {t('a.featured')}
          </label>
        </div>
        {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
        {trErr && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-700">{trErr}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setModal(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-[12px] font-bold text-slate-500">{t('c.cancel')}</button>
          <button onClick={save} disabled={busy} className="rounded-xl bg-forest-900 px-5 py-2.5 text-[12px] font-bold text-white disabled:opacity-60">{busy ? t('c.saving') : t('c.save')}</button>
        </div>
      </Modal>
      </>
      )}
    </div>
  );
}
