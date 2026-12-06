import React, { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Field, Spinner } from '../../components/ui';
import { AdminHead, LoadError, Money } from './ui';
import { useFetch } from '../../lib/useFetch';
import DarazSubmissions from './DarazSubmissions';
import Clicks from './Clicks';

/* Column mapping — we never assume Daraz uses a fixed CSV format. */
const FIELDS = ['daraz_order_id', 'product_id', 'product_name', 'sub_id', 'order_date', 'order_status', 'sales_amount', 'commission'] as const;

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some(c => c.trim() !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some(c => c.trim() !== '')) rows.push(row);
  return rows;
}

export default function DarazReports({ initialTab = 'import' }: { initialTab?: 'import' | 'submissions' | 'clicks' }) {
  const [tab, setTab] = useState<'import' | 'submissions' | 'clicks'>(initialTab);
  const { t, lang, fmt } = useLang();
  const { push } = useToast();
  const { data, error: dataErr, loading: dataLoad, reload: reloadData } = useFetch<any>('/api/admin/daraz-reports');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [filename, setFilename] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [preview, setPreview] = useState<any | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [manual, setManual] = useState(false);
  const [mOrder, setMOrder] = useState('');
  const [mCommission, setMCommission] = useState('');
  const [mSubId, setMSubId] = useState('');
  const [mStatus, setMStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => reloadData();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    const rows = parseCSV(text);
    if (rows.length < 2) return push(lang === 'bn' ? 'CSV পড়া যায়নি' : 'Could not read CSV', 'error');
    setFilename(f.name);
    setHeaders(rows[0].map(h => h.trim()));
    setRawRows(rows.slice(1));
    setPreview(null);
    // auto guess mapping
    const guess: Record<string, string> = {};
    rows[0].forEach((h, i) => {
      const low = h.trim().toLowerCase();
      if (/(order\s*id|orderid)/.test(low) && !guess.daraz_order_id) guess.daraz_order_id = String(i);
      if (/product\s*id|item\s*id/.test(low)) guess.product_id = String(i);
      if (/product\s*name|item\s*name/.test(low)) guess.product_name = String(i);
      if (/sub.?id|sub.?id.?1/.test(low)) guess.sub_id = String(i);
      if (/order.?date|date/.test(low) && !guess.order_date) guess.order_date = String(i);
      if (/status/.test(low)) guess.order_status = String(i);
      if (/(sales|gmv|price|amount)/.test(low) && !/commission/.test(low)) guess.sales_amount = String(i);
      if (/commission|payout|earning/.test(low)) guess.commission = String(i);
    });
    setMapping(guess);
  };

  const buildRows = () => rawRows.map(r => {
    const obj: any = {};
    for (const f of FIELDS) {
      const idx = mapping[f];
      if (idx !== undefined && idx !== '') obj[f] = (r[Number(idx)] || '').trim();
    }
    if (obj.commission) obj.commission = Number(String(obj.commission).replace(/[^0-9.\-]/g, '')) || 0;
    if (obj.sales_amount) obj.sales_amount = Number(String(obj.sales_amount).replace(/[^0-9.\-]/g, '')) || 0;
    return obj;
  });

  const doPreview = async () => {
    setBusy(true);
    try {
      const rows = buildRows();
      const p = await api.post('/api/admin/daraz-reports/preview', { rows });
      setPreview(p);
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
    finally { setBusy(false); }
  };

  const commit = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const rows = buildRows();
      const r = await api.post('/api/admin/daraz-reports/commit', { filename, report_from: from || undefined, report_to: to || undefined, rows });
      push(`✓ Imported ${rows.length} rows · ${r.matched} matched · ${r.unmatched} unmatched`);
      setPreview(null); setRawRows([]); setHeaders([]); setMapping({}); setFilename('');
      if (fileRef.current) fileRef.current.value = '';
      load();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
    finally { setBusy(false); }
  };

  const commitManual = async () => {
    if (!mOrder) return;
    setBusy(true);
    try {
      await api.post('/api/admin/daraz-reports/commit', {
        filename: 'manual-entry', rows: [{
          daraz_order_id: mOrder.trim(),
          sub_id: mSubId.trim() || null,
          order_status: mStatus.trim() || null,
          commission: mCommission !== '' ? Number(mCommission) : null
        }]
      });
      push(t('c.saved')); setMOrder(''); setMCommission(''); setMSubId(''); setMStatus(''); load();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <AdminHead title={t('a.darazReports')} sub={lang === 'bn' ? 'রিপোর্ট ইমপোর্ট, গ্রাহকের সাবমিশন ও ক্লিক — সব এক জায়গায়। অটো-ম্যাচ ব্যর্থ হলে ক্যাশব্যাক কখনো অটো-ক্রেডিট হয় না।' : 'Report import, customer submissions and click tracking in one place. Failed auto-matches never auto-credit cashback.'} />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {([
          ['import', lang === 'bn' ? 'রিপোর্ট ইমপোর্ট' : 'Report import'],
          ['submissions', lang === 'bn' ? 'গ্রাহক সাবমিশন' : 'Customer submissions'],
          ['clicks', lang === 'bn' ? 'ক্লিক ট্র্যাকিং' : 'Click tracking']
        ] as const).map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${tab === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{l}</button>
        ))}
      </div>

      {tab === 'submissions' ? <DarazSubmissions /> : tab === 'clicks' ? <Clicks /> : (
      <>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-900"><Upload size={14} className="text-brand-600" /> CSV import</h2>
            <button onClick={() => setManual(m => !m)} className="text-[11px] font-bold text-brand-700 hover:underline">{manual ? 'CSV' : (lang === 'bn' ? 'ম্যানুয়াল এন্ট্রি' : 'Manual entry')}</button>
          </div>

          {manual ? (
            <div className="grid gap-2 sm:grid-cols-3">
              <Field label={t('dr.darazOrder')}><input className="input font-mono" value={mOrder} onChange={e => setMOrder(e.target.value)} /></Field>
              <Field label={lang === 'bn' ? 'কমিশন (৳)' : 'Commission (৳)'}><input className="input" type="number" value={mCommission} onChange={e => setMCommission(e.target.value)} /></Field>
              <Field label={lang === 'bn' ? 'সাব-আইডি (ঐচ্ছিক)' : 'Sub-ID (optional)'}><input className="input font-mono" value={mSubId} onChange={e => setMSubId(e.target.value)} placeholder="—" /></Field>
              <Field label={lang === 'bn' ? 'অর্ডার স্ট্যাটাস (ঐচ্ছিক)' : 'Order status (optional)'}><input className="input" value={mStatus} onChange={e => setMStatus(e.target.value)} placeholder="e.g. Delivered" /></Field>
              <div className="flex items-end sm:col-span-2"><button onClick={commitManual} disabled={busy} className="w-full rounded-xl bg-forest-900 py-2.5 text-[12px] font-bold text-white">{t('c.save')}</button></div>
              <p className="text-[10.5px] leading-snug text-slate-400 sm:col-span-3">
                {lang === 'bn'
                  ? 'ম্যানুয়াল এন্ট্রি কখনো স্বয়ংক্রিয়ভাবে ক্যাশব্যাক দেয় না — মিল যাচাই করে অ্যাডমিন অনুমোদন করেন।'
                  : 'Manual entries never auto-credit cashback — an admin must review the match first.'}
              </p>
            </div>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-forest-900 px-3.5 py-2.5 text-[11.5px] font-bold text-white hover:bg-forest-800">
                  <Upload size={13} /> {lang === 'bn' ? 'CSV ফাইল বাছুন' : 'Choose CSV file'}
                  <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={onFile} className="hidden" />
                </label>
                <span className="text-[11px] text-slate-500">
                  {filename || (lang === 'bn' ? 'কোনো ফাইল বাছা হয়নি' : 'No file selected')}
                </span>
                <button onClick={doPreview} disabled={busy || !rawRows.length || !mapping.daraz_order_id}
                  className="ml-auto rounded-xl bg-brand-700 px-4 py-2.5 text-[11.5px] font-bold text-white disabled:opacity-40">
                  {busy ? (lang === 'bn' ? 'পড়া হচ্ছে…' : 'Reading…') : (lang === 'bn' ? 'প্রিভিউ দেখুন' : 'Preview import')}
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label={lang === 'bn' ? 'রিপোর্ট শুরুর তারিখ' : 'Report from'}><input type="date" className="input" value={from} onChange={e => setFrom(e.target.value)} /></Field>
                <Field label={lang === 'bn' ? 'রিপোর্ট শেষ তারিখ' : 'Report to'}><input type="date" className="input" value={to} onChange={e => setTo(e.target.value)} /></Field>
              </div>

              {headers.length > 0 && (
                <div className="mt-3">
                  <p className="mb-1.5 text-[11px] font-bold text-slate-500">{lang === 'bn' ? 'কলাম ম্যাপিং — কোন কলাম কোন ফিল্ড' : 'Column mapping — which column is which field'} ({rawRows.length} rows)</p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {FIELDS.map(f => (
                      <label key={f} className="block">
                        <span className="mb-0.5 block text-[9.5px] font-bold uppercase tracking-wide text-slate-400">{f}</span>
                        <select className="input py-1.5 text-[11px]" value={mapping[f] ?? ''} onChange={e => setMapping(m => ({ ...m, [f]: e.target.value }))}>
                          <option value="">—</option>
                          {headers.map((h, i) => <option key={i} value={i}>{h || `col ${i + 1}`}</option>)}
                        </select>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <h2 className="mb-2 text-[13px] font-extrabold text-slate-900">{t('a.darazReports')} — {lang === 'bn' ? 'ইমপোর্ট ইতিহাস' : 'Import history'}</h2>
          {dataLoad && !data ? <Spinner /> : dataErr && !data ? <LoadError error={dataErr} onRetry={reloadData} compact /> : !data || data.imports.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-slate-400">—</p>
          ) : (
            <ul className="space-y-1.5">
              {data.imports.map((i: any) => (
                <li key={i.id} className="rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <span className="font-bold text-slate-700">{i.filename || 'manual'}</span>
                    <span className="text-slate-400">{fmtDate(i.imported_at, lang)}</span>
                  </div>
                  <p className="mt-0.5 text-slate-500">{i.rows_total} rows · <span className="text-emerald-600">{i.matched} matched</span> · <span className="text-amber-600">{i.unmatched} unmatched</span> · {i.admin_name}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {preview && (
        <section className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-3 text-[11.5px] font-semibold">
            <span className="text-slate-700">{preview.total} rows</span>
            <span className="text-emerald-600">{preview.matched} ✓ matched</span>
            <span className="text-amber-600">{preview.unmatched} unmatched</span>
            <span className="text-slate-500">{preview.unable_to_verify} unable to verify</span>
            {preview.duplicates > 0 && <span className="text-red-500">{preview.duplicates} duplicates skipped</span>}
            <button onClick={commit} disabled={busy} className="ml-auto rounded-xl bg-forest-900 px-4 py-2 text-[11.5px] font-bold text-white">{lang === 'bn' ? 'ইমপোর্ট নিশ্চিত করুন' : 'Commit import'}</button>
          </div>
          <div className="table-wrap">
            <table className="table min-w-[820px]">
              <thead><tr><th>Order ID</th><th>Sub-ID</th><th>Status</th><th>Commission</th><th>Match</th><th>Note</th></tr></thead>
              <tbody>
                {preview.rows.slice(0, 100).map((r: any, i: number) => (
                  <tr key={i}>
                    <td className="font-mono text-[11px]">{r.row.daraz_order_id || '—'}</td>
                    <td className="font-mono text-[10px] text-violet-600">{r.row.sub_id || '—'}</td>
                    <td className="text-[11px]">{r.row.order_status || '—'}</td>
                    <td className="text-[11px]">{r.row.commission != null ? fmt(r.row.commission) : '—'}</td>
                    <td>
                      <span className={`chip ${r.match_status === 'matched' ? 'bg-emerald-50 text-emerald-700' : r.match_status === 'unmatched' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                        {r.duplicate ? 'duplicate' : r.match_status}
                      </span>
                    </td>
                    <td className="max-w-[260px] text-[10.5px] leading-snug text-slate-500">{r.reason || (r.submission_id ? `submission #${r.submission_id} (${r.submission_status})` : '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[10.5px] text-slate-500">{lang === 'bn' ? 'ম্যাচ হওয়া রেকর্ডও অটো ক্যাশব্যাক দেয় না — ডারাজ অর্ডার সাবমিশন পেজ থেকে অ্যাডমিনকেই কমিশন নিশ্চিত করে ক্যাশব্যাক অনুমোদন করতে হবে।' : 'Matched records still do not auto-credit cashback — an admin must confirm the commission and approve cashback from the submission page.'}</p>
        </section>
      )}

      <section className="mt-4 rounded-2xl border border-slate-100 bg-white shadow-card">
        <h2 className="border-b border-slate-50 px-4 py-3 text-[13px] font-extrabold text-slate-900">{lang === 'bn' ? 'সাম্প্রতিক রিপোর্ট রেকর্ড' : 'Recent report records'}</h2>
        {!data ? <Spinner /> : (
          <div className="table-wrap border-0">
            <table className="table min-w-[720px]">
              <thead><tr><th>Order ID</th><th>Product</th><th>Sub-ID</th><th>Status</th><th>Commission</th><th>Match</th></tr></thead>
              <tbody>
                {data.records.map((r: any) => (
                  <tr key={r.id}>
                    <td className="font-mono text-[11px] font-bold">{r.daraz_order_id || '—'}</td>
                    <td className="max-w-[180px] truncate text-[11px] text-slate-500">{r.product_name || '—'}</td>
                    <td className="font-mono text-[10px] text-violet-600">{r.sub_id || '—'}</td>
                    <td className="text-[11px]">{r.order_status || '—'}</td>
                    <td className="text-[11px]">{r.commission != null ? <Money n={r.commission} /> : '—'}</td>
                    <td><span className={`chip ${r.match_status === 'matched' ? 'bg-emerald-50 text-emerald-700' : r.match_status === 'unmatched' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{r.match_status}</span></td>
                  </tr>
                ))}
                {data.records.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-[12px] text-slate-400">—</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </>
      )}
    </div>
  );
}
