import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, getToken, setToken } from './api';

/* ------------------------------------------------------------------ */
/* TOASTS                                                              */
/* ------------------------------------------------------------------ */
type Toast = { id: number; msg: string; type: 'success' | 'error' | 'info' };
const ToastCtx = createContext<{ push: (msg: string, type?: Toast['type']) => void }>({ push: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(1);
  const push = useCallback((msg: string, type: Toast['type'] = 'success') => {
    const id = idRef.current++;
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3">
        {toasts.map(t => (
          <div key={t.id}
            className={`pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-xl px-4 py-3 text-sm font-semibold shadow-lift anim-in ${
              t.type === 'success' ? 'bg-white text-forest-900 ring-1 ring-emerald-200' : t.type === 'error' ? 'bg-white text-red-700 ring-1 ring-red-200' : 'bg-white text-slate-800 ring-1 ring-slate-200'
            }`}>
            <span className="mt-0.5">{t.type === 'success' ? '✓' : t.type === 'error' ? '!' : 'i'}</span>
            <span className="flex-1">{t.msg}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ------------------------------------------------------------------ */
/* AUTH                                                                */
/* ------------------------------------------------------------------ */
export interface Wallet { available: number; pending: number }
export interface User {
  id: number; full_name: string; email: string; mobile: string | null;
  pay_number: string | null; pay_type: string | null; referral_code: string;
  role: 'customer' | 'admin'; email_verified: boolean; provider: string;
  created_at: string; wallet: Wallet;
}
const AuthCtx = createContext<{
  user: User | null; loading: boolean; refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (u: User | null) => void;
}>(null as any);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      const r = await api.get<{ user: User | null }>('/api/auth/me');
      setUser(r.user);
    } catch (e: any) {
      // 401 = genuinely signed out; anything else (offline/transient) keeps state
      if (e instanceof ApiError && e.status === 401) { setUser(null); setToken(null); }
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const login = async (email: string, password: string) => {
    const r = await api.post<{ user: User; token?: string }>('/api/auth/login', { email, password });
    if (r.token) setToken(r.token);
    setUser(r.user); return r.user;
  };
  const logout = async () => {
    try { await api.post('/api/auth/logout'); } catch { /* ignore */ }
    setToken(null); setUser(null);
  };
  return <AuthCtx.Provider value={{ user, loading, refresh, login, logout, setUser }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);

/* ------------------------------------------------------------------ */
/* CART (localStorage, server revalidates prices at checkout)          */
/* ------------------------------------------------------------------ */
export interface CartItem {
  productId: number; slug: string; name_en: string; name_bn: string;
  price: number; image: string; qty: number; stock: number;
  cashback: number; variant: Record<string, string>;
}
const CartCtx = createContext<{
  items: CartItem[]; count: number; subtotal: number;
  add: (item: Omit<CartItem, 'qty'> & { qty?: number }) => void;
  setQty: (productId: number, variantKey: string, qty: number) => void;
  remove: (productId: number, variantKey: string) => void;
  clear: () => void;
}>(null as any);

const vkey = (it: CartItem) => it.productId + '|' + Object.values(it.variant || {}).join(',');

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try { return JSON.parse(localStorage.getItem('lnx_cart') || '[]'); } catch { return []; }
  });
  useEffect(() => { localStorage.setItem('lnx_cart', JSON.stringify(items)); }, [items]);
  const add: any = (item: any) => {
    setItems(prev => {
      const k = item.productId + '|' + Object.values(item.variant || {}).join(',');
      const found = prev.find(p => vkey(p) === k);
      if (found) {
        const qty = Math.min(item.stock, found.qty + (item.qty || 1));
        return prev.map(p => (vkey(p) === k ? { ...p, qty } : p));
      }
      return [...prev, { ...item, qty: Math.min(item.stock, item.qty || 1) }];
    });
  };
  const setQty = (productId: number, key: string, qty: number) => {
    setItems(prev => prev.map(p => (vkey(p) === productId + '|' + key ? { ...p, qty: Math.max(1, Math.min(p.stock, qty)) } : p)));
  };
  const remove = (productId: number, key: string) => setItems(prev => prev.filter(p => vkey(p) !== productId + '|' + key));
  const clear = () => setItems([]);
  const count = useMemo(() => items.reduce((s, i) => s + i.qty, 0), [items]);
  const subtotal = useMemo(() => items.reduce((s, i) => s + i.qty * i.price, 0), [items]);
  return <CartCtx.Provider value={{ items, count, subtotal, add, setQty, remove, clear }}>{children}</CartCtx.Provider>;
}
export const useCart = () => useContext(CartCtx);

/* ------------------------------------------------------------------ */
/* WISHLIST                                                            */
/* ------------------------------------------------------------------ */
const WishCtx = createContext<{
  ids: number[]; toggle: (id: number) => boolean; has: (id: number) => boolean;
}>({ ids: [], toggle: () => false, has: () => false });

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem('lnx_wish') || '[]'); } catch { return []; }
  });
  useEffect(() => { localStorage.setItem('lnx_wish', JSON.stringify(ids)); }, [ids]);
  const toggle = (id: number) => {
    let added = false;
    setIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      added = true; return [...prev, id];
    });
    return added;
  };
  const has = (id: number) => ids.includes(id);
  return <WishCtx.Provider value={{ ids, toggle, has }}>{children}</WishCtx.Provider>;
}
export const useWishlist = () => useContext(WishCtx);

/* ------------------------------------------------------------------ */
/* RECENTLY VIEWED                                                     */
/* ------------------------------------------------------------------ */
export function pushRecent(slug: string) {
  try {
    const list: string[] = JSON.parse(localStorage.getItem('lnx_recent') || '[]');
    const next = [slug, ...list.filter(s => s !== slug)].slice(0, 12);
    localStorage.setItem('lnx_recent', JSON.stringify(next));
  } catch { /* ignore */ }
}
export function getRecent(): string[] {
  try { return JSON.parse(localStorage.getItem('lnx_recent') || '[]'); } catch { return []; }
}

export { ApiError };
