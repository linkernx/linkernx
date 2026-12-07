import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightLeft, HandCoins, Info, Wallet as WalletIcon } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { useSite } from '../../lib/site';
import { Spinner, StatusChip } from '../../components/ui';
import Withdrawals from './Withdrawals';

export default function Wallet() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const site = useSite();
  const [data, setData] = useState<any | null>(null);
  const [tab, setTab] = useState<'wallet' | 'withdrawals'>('wallet');
  const [stmtFilter, setStmtFilter] = useState<'all' | 'earned' | 'pending' | 'paid' | 'referral'>('all');

  useEffect(() => { api.get('/api/wallet').then(setData).catch(() => {}); }, []);

  const s = data?.summary || { available: user?.wallet?.available || 0, pending: user?.wallet?.pending || 0, confirmed: 0, paid: 0 };

  const sourceLabel = (tx: any) => {
    if (tx.source_type === 'direct') return lang === 'bn' ? `অর্ডার ${tx.source?.code || ''}` : `Order ${tx.source?.code || ''}`;
    if (tx.source_type === 'affiliate') return lang === 'bn' ? `পার্টনার অর্ডার ${tx.source?.daraz_order_id || ''}` : `Partner order ${tx.source?.daraz_order_id || ''}`;
    if (tx.source_type === 'referral') return lang === 'bn' ? 'রেফারেল বোনাস' : 'Referral bonus';
    if (tx.source_type === 'withdrawal') return lang === 'bn' ? `উইথড্র → ${tx.source?.method || ''}` : `Withdrawal → ${tx.source?.method || ''}`;
    return tx.source_type;
  };

  const tabs = [
    ['wallet', lang === 'bn' ? 'ওয়ালেট' : 'Wallet'],
    ['withdrawals', lang === 'bn' ? 'উত্তোলন' : 'Withdrawals']
  ] as const;

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-xl font-extrabold text-forest-900"><WalletIcon size={20} className="text-brand-600" /> {t('dash.wallet')}</h1>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${tab === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{l}</button>
        ))}
      </div>

      {tab === 'withdrawals' ? <Withdrawals /> : (
      <>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { l: t('dash.available'), v: fmt(s.available), cls: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white' },
          { l: t('dash.pendingCashback'), v: fmt(s.pending), cls: 'bg-amber-50 text-amber-800' },
          { l: t('dash.confirmedCashback'), v: fmt(s.confirmed), cls: 'bg-emerald-50 text-emerald-800' },
          { l: t('dash.paidCashback'), v: fmt(s.paid), cls: 'bg-slate-100 text-slate-700' }
        ].map(c => (
          <div key={c.l} className={`rounded-2xl p-4 ${c.cls}`}>
            <p className="text-lg font-extrabold">{c.v}</p>
            <p className="text-[10.5px] font-bold opacity-80">{c.l}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-3.5">
        <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-emerald-800"><Info size={14} className="mt-0.5 shrink-0" /> {t('dash.ledgerNote')}</p>
        <Link to="/dashboard/withdrawals" className="flex shrink-0 items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white hover:bg-forest-800">
          <ArrowRightLeft size={13} /> {t('w.withdraw')}
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-100 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-50 px-4 py-3">
          <h2 className="flex items-center gap-1.5 text-[14px] font-extrabold text-slate-900">
            <HandCoins size={15} className="text-brand-600" /> {lang === 'bn' ? 'ওয়ালেট স্টেটমেন্ট' : 'Wallet Statement'}
          </h2>
          <div className="flex flex-wrap gap-1">
            {([
              ['all', lang === 'bn' ? 'সব' : 'All'],
              ['earned', lang === 'bn' ? 'অর্জিত' : 'Earned'],
              ['pending', lang === 'bn' ? 'পেন্ডিং' : 'Pending'],
              ['paid', lang === 'bn' ? 'পরিশোধিত' : 'Paid'],
              ['referral', lang === 'bn' ? 'রেফারেল বোনাস' : 'Referral bonus']
            ] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setStmtFilter(k)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${stmtFilter === k ? 'bg-forest-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
        {!data ? <Spinner /> : (() => {
          const txs = (data.transactions || []).filter((tx: any) => {
            if (stmtFilter === 'all') return true;
            if (stmtFilter === 'referral') return tx.source_type === 'referral';
            if (stmtFilter === 'pending') return tx.status === 'pending';
            if (stmtFilter === 'paid') return tx.status === 'paid' || tx.source_type === 'withdrawal';
            if (stmtFilter === 'earned') return tx.source_type !== 'withdrawal' && (tx.status === 'available' || tx.status === 'confirmed' || tx.status === 'approved');
            return true;
          });
          return txs.length === 0 ? (
            <p className="py-10 text-center text-[12.5px] text-slate-400">{t('dash.noWalletTx')}</p>
          ) : (
            <div className="table-wrap border-0 shadow-none">
              <table className="table">
                <thead><tr><th>{t('c.date')}</th><th>{t('w.source')}</th><th>{t('c.amount')}</th><th>{t('c.status')}</th></tr></thead>
                <tbody>
                  {txs.map((tx: any) => (
                    <tr key={tx.id}>
                      <td className="whitespace-nowrap text-[11px] text-slate-400">{fmtDate(tx.created_at, lang)}</td>
                      <td>
                        <p className="text-[12px] font-semibold text-slate-700">{sourceLabel(tx)}</p>
                        {tx.note && <p className="text-[10px] text-slate-400">{tx.note}</p>}
                      </td>
                      <td className={`text-[13px] font-extrabold ${tx.source_type === 'withdrawal' ? 'text-red-600' : 'text-emerald-700'}`}>
                        {tx.source_type === 'withdrawal' ? '−' : '+'}{fmt(Math.abs(tx.amount))}
                      </td>
                      <td><StatusChip status={tx.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}
      </section>
      <p className="text-[11px] text-slate-400">{lang === 'bn' ? 'সর্বনিম্ন উইথড্র' : 'Minimum withdrawal'}: {fmt(site?.settings.min_withdrawal ?? 500)}</p>
      </>
      )}
    </div>
  );
}
