import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { EmptyState, Spinner, StatusChip } from '../../components/ui';
import CashbackTracker from '../../components/CashbackTracker';

export default function Orders() {
  const { t, lang, fmt } = useLang();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => { api.get('/api/orders').then(setOrders).catch(() => setOrders([])); }, []);
  const list = (orders || []).filter(o => filter === 'all' ? true : filter === 'active' ? ['pending_payment', 'payment_verification', 'confirmed', 'processing', 'shipped'].includes(o.status) : o.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-forest-900">{t('dash.orders')}</h1>
          <p className="text-[12px] text-slate-500">{t('shop.sub.store')}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[['all', t('c.all')], ['active', lang === 'bn' ? 'চলমান' : 'Active'], ['delivered', t('c.delivered')], ['cancelled', t('c.cancelled')]].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)}
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold ${filter === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{l}</button>
          ))}
        </div>
      </div>

      {orders === null ? <Spinner /> : list.length === 0 ? (
        <EmptyState icon={<Package size={22} />} title={t('dash.noOrders')}
          action={<Link to="/store" className="rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white">{t('nav.store')}</Link>} />
      ) : (
        <div className="space-y-2.5">
          {list.map(o => (
            <Link key={o.id} to={`/dashboard/orders/${o.code}`} className="block rounded-2xl border border-slate-100 bg-white p-4 shadow-card transition hover:shadow-lift">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[13.5px] font-extrabold text-forest-900">{o.code}</p>
                  <p className="text-[11px] text-slate-400">{fmtDate(o.created_at, lang)} · {o.items_count} {t('c.qty')}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-extrabold text-slate-800">{fmt(o.total)}</span>
                  <StatusChip status={o.status} />
                </div>
              </div>
              {o.cashback_state && (
                <div className="mt-2 border-t border-slate-50 pt-2">
                  <CashbackTracker state={o.cashback_state} compact />
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
