import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Field, Modal, Spinner, TypeBadge } from '../../components/ui';
import { useFetch } from '../../lib/useFetch';
import { AdminHead, LoadError, Money, PrivateField } from './ui';

interface P {
  id: number; slug: string; product_type: 'direct' | 'affiliate'; name_en: string; name_bn: string;
  desc_en: string; desc_bn: string; category_id: number | null; images: string[]; supplier_id: number | null;
  supplier_cost: number | null; price: number; old_price: number | null; stock: number; cashback: number;
  variants: { name: string; options: string[] }[]; delivery_info_en: string; delivery_info_bn: string;
  status: string; merchant: string | null; original_url: string | null; tracking_url: string | null;
  subid_param: string | null; est_commission: number | null; cashback_eligible: string; featured: number;
  cat_name?: string;
}

const empty = {
  name_en: '', name_bn: '', desc_en: '', desc_bn: '', product_type: 'direct', category_id: '',
  images: '', supplier_id: '', supplier_cost: '', price: '', old_price: '', stock: '0', cashback: '0',
  variantsText: '', delivery_info_en: '', delivery_info_bn: '', status: 'active', merchant: 'Daraz',
  original_url: '', tracking_url: '', subid_param: '', est_commission: '', cashback_eligible: 'manual_verification', featured: false
};

export default function Products() {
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

  useEffect(() => {
    api.get('/api/admin/categories').then(setCats).catch(() => {});
    api.get('/api/admin/suppliers').then(setSups).catch(() => {});
  }, []);

  const filtered = useMemo(() => (list || []).filter(p =>
    (!typeFilter || p.product_type === typeFilter) &&
    (!q || `${p.name_en} ${p.name_bn} ${p.slug}`.toLowerCase().includes(q.toLowerCase()))
  ), [list, q, typeFilter]);

  const openNew = () => { setEditing(null); setForm(empty); setErr(''); setModal(true); };
  const openEdit = (p: P) => {
    setEditing(p);
    setForm({
      ...empty, name_en: p.name_en, name_bn: p.name_bn, desc_en: p.desc_en, desc_bn: p.desc_bn,
      product_type: p.product_type, category_id: String(p.category_id || ''), images: (p.images || []).join('\n'),
      supplier_id: String(p.supplier_id || ''), supplier_cost: p.supplier_cost ?? '', price: String(p.price),
      old_price: p.old_price ?? '', stock: String(p.stock), cashback: String(p.cashback),
      variantsText: (p.variants || []).map(v => `${v.name}: ${v.options.join(', ')}`).join('\n'),
      delivery_info_en: p.delivery_info_en || '', delivery_info_bn: p.delivery_info_bn || '', status: p.status,
      merchant: p.merchant || 'Daraz', original_url: p.original_url || '', tracking_url: p.tracking_url || '',
      subid_param: p.subid_param || '', est_commission: p.est_commission ?? '', cashback_eligible: p.cashback_eligible,
      featured: !!p.featured
    });
    setErr(''); setModal(true);
  };

  const parseVariants = (txt: string) => txt.split('\n').filter(Boolean).map(line => {
    const [name, opts] = line.split(':');
    return { name: (name || '').trim(), options: (opts || '').split(',').map(o => o.trim()).filter(Boolean) };
  }).filter(v => v.name && v.options.length);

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
      featured: form.featured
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
    if (!confirm(`${t('c.delete')}: ${p.name_en}?`)) return;
    try {
      const r = await api.del(`/api/admin/products/${p.id}`);
      push(r.archived ? (r.message || t('c.saved')) : t('c.deleted'), r.archived ? 'info' : 'success');
      load();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };

  return (
    <div>
      <AdminHead title={t('a.products')} sub={t('a.privateNote')}
        actions={<button onClick={openNew} className="flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2.5 text-[12px] font-bold text-white hover:bg-forest-800"><Plus size={14} /> {t('a.addProduct')}</button>} />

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
                      <button onClick={() => openEdit(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-700" aria-label={t('c.edit')}><Pencil size={14} /></button>
                      <button onClick={() => del(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('c.delete')}><Trash2 size={14} /></button>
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
          <Field label={t('a.nameEn')}><input className="input" value={form.name_en} onChange={e => setForm((f: any) => ({ ...f, name_en: e.target.value }))} /></Field>
          <Field label={t('a.nameBn')}><input className="input font-bangla" value={form.name_bn} onChange={e => setForm((f: any) => ({ ...f, name_bn: e.target.value }))} /></Field>
          <Field label={t('a.descEn')}><textarea className="input" rows={3} value={form.desc_en} onChange={e => setForm((f: any) => ({ ...f, desc_en: e.target.value }))} /></Field>
          <Field label={t('a.descBn')}><textarea className="input font-bangla" rows={3} value={form.desc_bn} onChange={e => setForm((f: any) => ({ ...f, desc_bn: e.target.value }))} /></Field>
          <Field label={t('a.imageUrl')} hint={lang === 'bn' ? 'প্রতি লাইনে একটি URL' : 'One URL per line'}>
            <textarea className="input font-mono text-[11px]" rows={2} value={form.images} onChange={e => setForm((f: any) => ({ ...f, images: e.target.value }))} />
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
              <Field label={t('p.deliveryInfo')}><input className="input" value={form.delivery_info_en} onChange={e => setForm((f: any) => ({ ...f, delivery_info_en: e.target.value }))} /></Field>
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
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setModal(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-[12px] font-bold text-slate-500">{t('c.cancel')}</button>
          <button onClick={save} disabled={busy} className="rounded-xl bg-forest-900 px-5 py-2.5 text-[12px] font-bold text-white disabled:opacity-60">{busy ? t('c.saving') : t('c.save')}</button>
        </div>
      </Modal>
    </div>
  );
}
