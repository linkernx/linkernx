import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ImagePlus, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { api, ApiError, voucherValue, voucherKind } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Field, Modal, Spinner } from '../../components/ui';
import { AdminHead, LoadError } from './ui';
import { useFetch } from '../../lib/useFetch';
import { useConfirm } from '../../components/ConfirmDialog';

export default function Content({ initialTab = 'sections' }: { initialTab?: 'sections' | 'banners' | 'vouchers' }) {
  const confirm = useConfirm();
  const { t, lang } = useLang();
  const { push } = useToast();
  const [tab, setTab] = useState<'sections' | 'banners' | 'vouchers'>(initialTab);
  const { data: sections, error: sErr, loading: sLoad, reload: sReload } = useFetch<any[]>('/api/admin/sections');
  const [banners, setBanners] = useState<any[]>([]);
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [cats, setCats] = useState<any[]>([]);
  const [modal, setModal] = useState<null | 'banner' | 'voucher' | 'section'>(null);
  const [f, setF] = useState<any>({});
  const [err, setErr] = useState('');
  const [uploading, setUploading] = useState(false);

  /* Upload an image file to the media library and return its URL. */
  const uploadImage = async (file: File): Promise<string> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = () => reject(new Error('Could not read file'));
      fr.readAsDataURL(file);
    });
    const r = await api.post<{ url: string }>('/api/admin/media', { filename: file.name, data_url: dataUrl });
    return r.url;
  };

  const pickImage = async (file?: File | null) => {
    if (!file) return;
    setErr(''); setUploading(true);
    try {
      const url = await uploadImage(file);
      setF((prev: any) => ({ ...prev, image: url }));
      push(t('c.saved'));
    } catch (e: any) {
      setErr(e instanceof ApiError ? (e.data?.error || e.message) : 'Upload failed');
    } finally { setUploading(false); }
  };

  const load = () => {
    api.get('/api/admin/banners').then(setBanners).catch(() => {});
    api.get('/api/admin/vouchers').then(setVouchers).catch(() => {});
    api.get('/api/admin/categories').then(setCats).catch(() => {});
  };
  useEffect(load, []);

  const toggleSection = async (s: any, patch: any) => {
    try { await api.put(`/api/admin/sections/${s.id}`, { ...s, ...patch }); load(); }
    catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };
  const move = async (s: any, dir: number) => {
    await toggleSection(s, { sort_order: s.sort_order + dir });
  };
  const delSection = async (s: any) => {
    const ok = await confirm({ title: t('c.delete'), message: `${s.title_en}?`, confirmLabel: t('c.delete'), danger: true });
    if (!ok) return;
    await api.del(`/api/admin/sections/${s.id}`); load();
  };

  const save = async () => {
    setErr('');
    try {
      if (modal === 'banner') {
        const body = { ...f, sort_order: Number(f.sort_order || 0), enabled: f.enabled !== false };
        if (f.id) await api.put(`/api/admin/banners/${f.id}`, body);
        else await api.post('/api/admin/banners', body);
      }
      if (modal === 'voucher') {
        await api.post('/api/admin/vouchers', {
          ...f,
          discount_pct: Number(f.discount_pct || 0),
          discount_amount: Number(f.discount_amount || 0),
          max_discount: f.max_discount === '' || f.max_discount == null ? null : Number(f.max_discount),
          min_spend: Number(f.min_spend || 0),
          active: f.active !== false
        });
      }
      if (modal === 'section') {
        const config = f.category ? { category: f.category } : {};
        if (f.id) await api.put(`/api/admin/sections/${f.id}`, { title_en: f.title_en, title_bn: f.title_bn, config, enabled: f.enabled !== false, sort_order: Number(f.sort_order ?? 50) });
        else await api.post('/api/admin/sections', { title_en: f.title_en, title_bn: f.title_bn, kind: f.kind || 'category', config, enabled: true, sort_order: Number(f.sort_order || 50) });
      }
      push(t('c.saved')); setModal(null); setF({}); load();
    } catch (e: any) { setErr(e instanceof ApiError ? e.data?.error : t('c.error')); }
  };

  const editBanner = (b: any) => { setErr(''); setF({ ...b, enabled: !!b.enabled }); setModal('banner'); };
  const editSection = (s: any) => {
    setErr('');
    let cfg: any = {};
    try { cfg = typeof s.config === 'string' ? JSON.parse(s.config || '{}') : (s.config || {}); } catch { cfg = {}; }
    setF({ ...s, category: cfg.category || '', enabled: !!s.enabled }); setModal('section');
  };
  const toggleBanner = async (b: any) => { await api.put(`/api/admin/banners/${b.id}`, { enabled: !b.enabled }); load(); };
  const delBanner = async (b: any) => { const ok = await confirm({ title: t('c.delete'), message: `${b.title_en}?`, confirmLabel: t('c.delete'), danger: true }); if (!ok) return; await api.del(`/api/admin/banners/${b.id}`); load(); };
  const toggleVoucher = async (v: any) => { await api.put(`/api/admin/vouchers/${v.id}`, { active: !v.active }); load(); };
  const delVoucher = async (v: any) => { const ok = await confirm({ title: t('c.delete'), message: `${v.code}?`, confirmLabel: t('c.delete'), danger: true }); if (!ok) return; await api.del(`/api/admin/vouchers/${v.id}`); load(); };

  return (
    <div>
      <AdminHead title={`${t('a.homepage')} · ${t('a.banners')} · ${t('a.vouchers')}`}
        sub={lang === 'bn' ? 'হোমপেজ সেকশন, ব্যানার ও ভাউচার সম্পূর্ণ ডাইনামিক — কোডে হার্ডকোড করা নেই।' : 'Homepage sections, banners and vouchers are fully dynamic — nothing promotional is hardcoded.'}
        actions={<button onClick={() => { setF({}); setModal(tab === 'sections' ? 'section' : (tab === 'banners' ? 'banner' : 'voucher')); }} className="flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2.5 text-[12px] font-bold text-white"><Plus size={14} /> {t('c.new')}</button>} />

      <div className="mb-3 flex gap-1.5">
        {[['sections', t('a.homepage')], ['banners', t('a.banners')], ['vouchers', t('a.vouchers')]].map(([v, l]) => (
          <button key={v} onClick={() => setTab(v as any)} className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${tab === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{l}</button>
        ))}
      </div>

      {tab === 'sections' && (sLoad && !sections ? <Spinner /> : sErr && !sections ? <LoadError error={sErr} onRetry={sReload} /> : !sections ? null : (
        <div className="table-wrap">
          <table className="table min-w-[760px]">
            <thead><tr><th>Section</th><th>Kind</th><th>Config</th><th>Order</th><th>Enabled</th><th /></tr></thead>
            <tbody>
              {sections.map(s => (
                <tr key={s.id} className={s.enabled ? '' : 'opacity-50'}>
                  <td>
                    <p className="text-[12px] font-bold text-slate-800">{s.title_en}</p>
                    <p className="font-bangla text-[10px] text-slate-400">{s.title_bn}</p>
                  </td>
                  <td><span className="chip bg-slate-100 text-slate-600">{s.kind}</span></td>
                  <td className="text-[10.5px] text-slate-400">
                    {(() => {
                      let cfg: any = {};
                      try { cfg = typeof s.config === 'string' ? JSON.parse(s.config || '{}') : (s.config || {}); } catch { cfg = {}; }
                      if (cfg.category) return <span className="chip bg-brand-50 text-brand-700">{cfg.category}</span>;
                      return <span className="text-slate-300">—</span>;
                    })()}
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button onClick={() => move(s, -1)} title={lang === 'bn' ? 'উপরে সরান' : 'Move up'} aria-label={lang === 'bn' ? 'উপরে সরান' : 'Move up'} className="rounded p-1 text-slate-400 hover:bg-slate-100"><ChevronUp size={13} /></button>
                      <span className="text-[11px] font-semibold text-slate-500" title={lang === 'bn' ? 'অবস্থান' : 'Position'}>{s.sort_order + 1}</span>
                      <button onClick={() => move(s, 1)} title={lang === 'bn' ? 'নিচে সরান' : 'Move down'} aria-label={lang === 'bn' ? 'নিচে সরান' : 'Move down'} className="rounded p-1 text-slate-400 hover:bg-slate-100"><ChevronDown size={13} /></button>
                    </div>
                  </td>
                  <td>
                    <button onClick={() => toggleSection(s, { enabled: !s.enabled })}
                      className={`relative h-5 w-9 rounded-full transition ${s.enabled ? 'bg-emerald-500' : 'bg-slate-300'}`} aria-label="toggle">
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${s.enabled ? 'left-[18px]' : 'left-0.5'}`} />
                    </button>
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button onClick={() => editSection(s)} className="rounded-lg bg-sky-50 px-2 py-1.5 text-[11px] font-bold text-sky-700">{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</button>
                      <button onClick={() => delSection(s)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-red-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={12} /> {t('c.delete')}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {tab === 'banners' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {banners.map(b => (
            <div key={b.id} className={`rounded-2xl border border-slate-100 bg-white p-3 shadow-card ${b.enabled ? '' : 'opacity-50'}`}>
              {b.image && (
                <img src={b.image} alt="" className="mb-2 h-24 w-full rounded-lg border border-slate-100 object-cover" />
              )}
              <p className="text-[12.5px] font-bold text-slate-800">
                {b.title_en}
                {b.layout === 'image' && (
                  <span className="ml-1.5 rounded bg-violet-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-violet-600">image only</span>
                )}
              </p>
              <p className="font-bangla text-[11px] text-slate-400">{b.title_bn}</p>
              <p className="mt-1 line-2 text-[11px] text-slate-500">{b.subtitle_en}</p>
              <div className="mt-2 flex items-center justify-between text-[10.5px] text-slate-400">
                <span>{b.link} · {lang === 'bn' ? 'অবস্থান' : 'Position'} {b.sort_order + 1}</span>
                <div className="flex gap-1">
                  <button onClick={() => editBanner(b)} className="rounded-lg bg-sky-50 px-2 py-1 text-[10px] font-bold text-sky-700">{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</button>
                  <button onClick={() => toggleBanner(b)} className={`rounded-lg px-2 py-1 text-[10px] font-bold ${b.enabled ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{b.enabled ? (lang === 'bn' ? 'নিষ্ক্রিয়' : 'Disable') : (lang === 'bn' ? 'সক্রিয়' : 'Enable')}</button>
                  <button onClick={() => delBanner(b)} className="rounded-lg bg-red-50 px-2 py-1 text-[10px] font-bold text-red-600">{t('c.delete')}</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'vouchers' && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Code</th><th>{t('c.name')}</th><th>{t('c.discount')}</th><th>Min spend</th><th>{t('c.status')}</th><th /></tr></thead>
            <tbody>
              {vouchers.map(v => (
                <tr key={v.id}>
                  <td className="font-mono text-[12px] font-extrabold text-violet-700">{v.code}</td>
                  <td>
                    <p className="text-[12px] text-slate-700">{v.title_en}</p>
                    <p className="font-bangla text-[10px] text-slate-400">{v.title_bn}</p>
                  </td>
                  <td className="text-[12px] font-bold">
                    {voucherValue(v)}
                    {voucherKind(v) === 'pct' && v.max_discount ? <span className="font-normal text-slate-400"> (max ৳{v.max_discount})</span> : null}
                  </td>
                  <td className="text-[12px]">৳{v.min_spend}</td>
                  <td>
                    <button onClick={() => toggleVoucher(v)} className={`chip ${v.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{v.active ? t('a.statusActive') : t('a.statusHidden')}</button>
                  </td>
                  <td><button onClick={() => delVoucher(v)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-red-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={12} /> {t('c.delete')}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'section' ? (f.id ? (lang === 'bn' ? 'সেকশন সম্পাদনা' : 'Edit section') : t('a.homepage')) : modal === 'banner' ? (f.id ? (lang === 'bn' ? 'ব্যানার সম্পাদনা' : 'Edit banner') : (lang === 'bn' ? 'নতুন ব্যানার' : 'New banner')) : t('a.vouchers')}>
        {modal === 'section' && (
          <div className="space-y-3">
            <Field label={t('a.nameEn')}><input className="input" value={f.title_en || ''} onChange={e => setF({ ...f, title_en: e.target.value })} /></Field>
            <Field label={t('a.nameBn')}><input className="input font-bangla" value={f.title_bn || ''} onChange={e => setF({ ...f, title_bn: e.target.value })} /></Field>
            <Field label={t('shop.category')} hint={lang === 'bn' ? 'ক্যাটাগরি সেকশনের জন্য' : 'For category sections'}>
              <select className="input" value={f.category || ''} onChange={e => setF({ ...f, category: e.target.value })}>
                <option value="">—</option>
                {cats.map(c => <option key={c.slug} value={c.slug}>{c.name_en}</option>)}
              </select>
            </Field>
            <button onClick={save} className="w-full rounded-xl bg-forest-900 py-2.5 text-[12px] font-bold text-white">{t('c.save')}</button>
          </div>
        )}
        {modal === 'banner' && (
          <div className="space-y-3">
            <Field label={t('a.nameEn')}><input className="input" value={f.title_en || ''} onChange={e => setF({ ...f, title_en: e.target.value })} /></Field>
            <Field label={t('a.nameBn')}><input className="input font-bangla" value={f.title_bn || ''} onChange={e => setF({ ...f, title_bn: e.target.value })} /></Field>
            <Field label={t('a.descEn')}><input className="input" value={f.subtitle_en || ''} onChange={e => setF({ ...f, subtitle_en: e.target.value })} /></Field>
            <Field label={t('a.descBn')}><input className="input font-bangla" value={f.subtitle_bn || ''} onChange={e => setF({ ...f, subtitle_bn: e.target.value })} /></Field>
            <Field label={lang === 'bn' ? 'হিরো ছবি' : 'Banner image'}>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-bold text-white ${uploading ? 'bg-slate-400' : 'bg-forest-900 hover:bg-forest-800'}`}>
                    <Upload size={13} /> {uploading ? (lang === 'bn' ? 'আপলোড হচ্ছে…' : 'Uploading…') : (lang === 'bn' ? 'ছবি আপলোড করুন' : 'Upload image')}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" disabled={uploading}
                      onChange={e => { pickImage(e.target.files?.[0]); e.target.value = ''; }} />
                  </label>
                  <span className="text-[10.5px] text-slate-400">{lang === 'bn' ? 'PNG/JPG/WebP, সর্বোচ্চ ৫MB' : 'PNG / JPG / WebP · max 5 MB'}</span>
                </div>
                {f.image && (
                  <div className="relative overflow-hidden rounded-xl border border-slate-100">
                    <img src={f.image} alt="" className="block max-h-40 w-full object-cover" />
                    <button type="button" onClick={() => setF({ ...f, image: '' })}
                      className="absolute right-1.5 top-1.5 rounded-full bg-black/50 p-1 text-white hover:bg-black/70" aria-label="Remove image">
                      <X size={12} />
                    </button>
                  </div>
                )}
                <input className="input font-mono text-[11px]" placeholder="/banners/example.jpg or /media/12"
                  value={f.image || ''} onChange={e => setF({ ...f, image: e.target.value })} />
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={lang === 'bn' ? 'লেআউট' : 'Layout'} hint={lang === 'bn' ? 'ছবিতে লেখা থাকলে "শুধু ছবি" বেছে নিন' : 'Pick "Image only" when the artwork already contains text'}>
                <select className="input" value={f.layout || ''} onChange={e => setF({ ...f, layout: e.target.value })}>
                  <option value="">{lang === 'bn' ? 'টেক্সট + ছবি (ডিফল্ট)' : 'Text + image (default)'}</option>
                  <option value="image">{lang === 'bn' ? 'শুধু ছবি (লেখা ছবিতে)' : 'Image only (text baked in)'}</option>
                </select>
              </Field>
              <Field label="Link"><input className="input" value={f.link || ''} onChange={e => setF({ ...f, link: e.target.value })} /></Field>
              <Field label="CTA (EN)"><input className="input" value={f.cta_en || ''} onChange={e => setF({ ...f, cta_en: e.target.value })} /></Field>
              <Field label="CTA (BN)"><input className="input font-bangla" value={f.cta_bn || ''} onChange={e => setF({ ...f, cta_bn: e.target.value })} /></Field>
            </div>
            <button onClick={save} className="w-full rounded-xl bg-forest-900 py-2.5 text-[12px] font-bold text-white">{t('c.save')}</button>
          </div>
        )}
        {modal === 'voucher' && (
          <div className="space-y-3">
            <Field label="Code"><input className="input uppercase" value={f.code || ''} onChange={e => setF({ ...f, code: e.target.value })} /></Field>
            <Field label={t('a.nameEn')}><input className="input" value={f.title_en || ''} onChange={e => setF({ ...f, title_en: e.target.value })} /></Field>
            <Field label={t('a.nameBn')}><input className="input font-bangla" value={f.title_bn || ''} onChange={e => setF({ ...f, title_bn: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={lang === 'bn' ? 'ছাড় — ফ্ল্যাট ৳ (শতাংশের চেয়ে প্রাধান্য পায়)' : 'Discount — flat ৳ (wins over %)'}>
                <input className="input" type="number" min="0" placeholder="e.g. 50" value={f.discount_amount || ''} onChange={e => setF({ ...f, discount_amount: e.target.value })} />
              </Field>
              <Field label={t('c.discount') + ' %'}><input className="input" type="number" min="0" placeholder="0" value={f.discount_pct || ''} onChange={e => setF({ ...f, discount_pct: e.target.value })} /></Field>
              <Field label={lang === 'bn' ? 'সর্বোচ্চ ছাড় ৳ (শতাংশের জন্য)' : 'Max discount ৳ (for % only)'}>
                <input className="input" type="number" min="0" placeholder={lang === 'bn' ? 'সীমা নেই' : 'no cap'} value={f.max_discount ?? ''} onChange={e => setF({ ...f, max_discount: e.target.value })} />
              </Field>
              <Field label="Min spend ৳"><input className="input" type="number" value={f.min_spend || ''} onChange={e => setF({ ...f, min_spend: e.target.value })} /></Field>
            </div>
            <Field label={lang === 'bn' ? 'মেয়াদ শেষ' : 'Expires at'}><input className="input" type="date" value={f.expires_at || ''} onChange={e => setF({ ...f, expires_at: e.target.value })} /></Field>
            <button onClick={save} className="w-full rounded-xl bg-forest-900 py-2.5 text-[12px] font-bold text-white">{t('c.save')}</button>
          </div>
        )}
        {err && <p className="mt-2 text-[11.5px] font-semibold text-red-600">{err}</p>}
      </Modal>
    </div>
  );
}
