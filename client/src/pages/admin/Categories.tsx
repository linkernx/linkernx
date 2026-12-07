import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Field, Modal, Spinner } from '../../components/ui';
import { useConfirm } from '../../components/ConfirmDialog';
import { AdminHead } from './ui';

export default function Categories() {
  const confirm = useConfirm();
  const { t, lang } = useLang();
  const { push } = useToast();
  const [cats, setCats] = useState<any[] | null>(null);
  const [sups, setSups] = useState<any[]>([]);
  const [merchants, setMerchants] = useState<any[]>([]);
  const [tab, setTab] = useState<'cats' | 'sups' | 'merchants'>('cats');
  const [modal, setModal] = useState<null | 'cat' | 'sup' | 'merchant'>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [f, setF] = useState<any>({ name_en: '', name_bn: '', icon: '', sort_order: 99, visible: true, featured: false, contact: '', note: '', website: '' });

  const loadAll = () => {
    api.get('/api/admin/categories').then(setCats).catch(() => setCats([]));
    api.get('/api/admin/suppliers').then(setSups).catch(() => {});
    api.get('/api/admin/merchants').then(setMerchants).catch(() => {});
  };
  useEffect(loadAll, []);

  const saveCat = async () => {
    try {
      if (editId) await api.put(`/api/admin/categories/${editId}`, { ...f, sort_order: Number(f.sort_order) });
      else await api.post('/api/admin/categories', { ...f, sort_order: Number(f.sort_order) });
      push(t('c.saved')); setModal(null); loadAll();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };
  const saveSup = async () => {
    try {
      if (editId) await api.put(`/api/admin/suppliers/${editId}`, f);
      else await api.post('/api/admin/suppliers', f);
      push(t('c.saved')); setModal(null); loadAll();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };
  const saveMerchant = async () => {
    try { await api.post('/api/admin/merchants', f); push(t('c.saved')); setModal(null); loadAll(); }
    catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };
  const delCat = async (c: any) => {
    const ok = await confirm({ title: t('c.delete'), message: `${c.name_en}?`, confirmLabel: t('c.delete'), danger: true });
    if (!ok) return;
    try { await api.del(`/api/admin/categories/${c.id}`); push(t('c.deleted')); loadAll(); }
    catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };

  return (
    <div>
      <AdminHead title={t('a.categories')} sub={lang === 'bn' ? 'ডাইনামিক ক্যাটাগরি, সাপ্লায়ার ও অ্যাফিলিয়েট মার্চেন্ট ব্যবস্থাপনা।' : 'Dynamic categories, suppliers and affiliate merchants.'}
        actions={<button onClick={() => { setEditId(null); setF({ name_en: '', name_bn: '', icon: '', sort_order: 99, visible: true, featured: false, contact: '', note: '', website: '' }); setModal(tab === 'cats' ? 'cat' : tab === 'sups' ? 'sup' : 'merchant'); }}
          className="flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2.5 text-[12px] font-bold text-white"><Plus size={14} /> {t('c.new')}</button>} />

      <div className="mb-3 flex gap-1.5">
        {[['cats', t('a.categories')], ['sups', t('a.suppliers')], ['merchants', t('a.merchants')]].map(([v, l]) => (
          <button key={v} onClick={() => setTab(v as any)} className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${tab === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{l}</button>
        ))}
      </div>

      {cats === null ? <Spinner /> : tab === 'cats' ? (
        <div className="table-wrap">
          <table className="table min-w-[720px]">
            <thead><tr><th>{t('c.name')}</th><th>Slug</th><th>Products</th><th>Sort</th><th>Visible</th><th>{t('a.featured')}</th><th /></tr></thead>
            <tbody>
              {cats.map(c => (
                <tr key={c.id}>
                  <td>
                    <p className="text-[12.5px] font-bold text-slate-800">{c.icon} {c.name_en}</p>
                    <p className="font-bangla text-[11px] text-slate-400">{c.name_bn}</p>
                  </td>
                  <td className="font-mono text-[11px] text-slate-400">{c.slug}</td>
                  <td className="text-[12px]">{c.product_count}</td>
                  <td className="text-[12px]">{c.sort_order}</td>
                  <td><span className={`chip ${c.visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>{c.visible ? '✓' : '✕'}</span></td>
                  <td>{c.featured ? '⭐' : '—'}</td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => { setEditId(c.id); setF({ ...c, visible: !!c.visible, featured: !!c.featured }); setModal('cat'); }} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-brand-700"><Pencil size={12} /> {t('c.edit')}</button>
                      <button onClick={() => delCat(c)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-red-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={12} /> {t('c.delete')}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'sups' ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t('c.name')}</th><th>Contact</th><th>{t('c.note')}</th><th /></tr></thead>
            <tbody>
              {sups.map(s => (
                <tr key={s.id}>
                  <td className="text-[12.5px] font-bold text-slate-800">{s.name}</td>
                  <td className="text-[12px] text-slate-500">{s.contact || '—'}</td>
                  <td className="text-[12px] text-slate-500">{s.note || '—'}</td>
                  <td><button onClick={() => { setEditId(s.id); setF({ ...s }); setModal('sup'); }} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-brand-700"><Pencil size={12} /> {t('c.edit')}</button></td>
                </tr>
              ))}
              {sups.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-[12px] text-slate-400">—</td></tr>}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t('c.name')}</th><th>Website</th><th>{t('c.status')}</th><th>{t('c.note')}</th></tr></thead>
            <tbody>
              {merchants.map(m => (
                <tr key={m.id}>
                  <td className="text-[12.5px] font-bold text-slate-800">{m.name}</td>
                  <td className="text-[12px] text-brand-700">{m.website || '—'}</td>
                  <td><span className={`chip ${m.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{m.active ? t('a.statusActive') : t('a.statusHidden')}</span></td>
                  <td className="max-w-[380px] text-[11px] leading-relaxed text-slate-500">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'cat' ? t('a.categories') : modal === 'sup' ? t('a.suppliers') : t('a.merchants')}>
        {modal === 'cat' ? (
          <div className="space-y-3">
            <Field label={t('a.nameEn')}><input className="input" value={f.name_en || ''} onChange={e => setF({ ...f, name_en: e.target.value })} /></Field>
            <Field label={t('a.nameBn')}><input className="input font-bangla" value={f.name_bn || ''} onChange={e => setF({ ...f, name_bn: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Icon (emoji)"><input className="input" value={f.icon || ''} onChange={e => setF({ ...f, icon: e.target.value })} /></Field>
              <Field label="Sort order"><input className="input" type="number" value={f.sort_order || 0} onChange={e => setF({ ...f, sort_order: e.target.value })} /></Field>
            </div>
            <div className="flex gap-4 text-[12px] font-semibold text-slate-600">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!f.visible} onChange={e => setF({ ...f, visible: e.target.checked })} className="h-4 w-4 rounded text-brand-600" /> Visible</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!f.featured} onChange={e => setF({ ...f, featured: e.target.checked })} className="h-4 w-4 rounded text-brand-600" /> {t('a.featured')}</label>
            </div>
            <button onClick={saveCat} className="w-full rounded-xl bg-forest-900 py-2.5 text-[12px] font-bold text-white">{t('c.save')}</button>
          </div>
        ) : modal === 'sup' ? (
          <div className="space-y-3">
            <Field label={t('c.name')}><input className="input" value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Contact"><input className="input" value={f.contact || ''} onChange={e => setF({ ...f, contact: e.target.value })} /></Field>
            <Field label={t('c.note')}><textarea className="input" rows={2} value={f.note || ''} onChange={e => setF({ ...f, note: e.target.value })} /></Field>
            <button onClick={saveSup} className="w-full rounded-xl bg-forest-900 py-2.5 text-[12px] font-bold text-white">{t('c.save')}</button>
          </div>
        ) : (
          <div className="space-y-3">
            <Field label={t('c.name')}><input className="input" value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. FabriLife" /></Field>
            <Field label="Website"><input className="input" value={f.website || ''} onChange={e => setF({ ...f, website: e.target.value })} /></Field>
            <Field label={t('c.note')}><textarea className="input" rows={2} value={f.notes || ''} onChange={e => setF({ ...f, notes: e.target.value })} /></Field>
            <button onClick={saveMerchant} className="w-full rounded-xl bg-forest-900 py-2.5 text-[12px] font-bold text-white">{t('c.save')}</button>
          </div>
        )}
      </Modal>
    </div>
  );
}
