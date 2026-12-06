import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useLang } from '../i18n';

/*
 * In-app confirmation dialog that replaces window.confirm().
 * window.confirm() is blocked inside sandboxed iframes and some embedded
 * webviews, which made destructive buttons look "broken" (audit item 3).
 */

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmCtx = createContext<ConfirmFn>(async () => false);

export function useConfirm() {
  return useContext(ConfirmCtx);
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { lang } = useLang();
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((o) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
  }, []);

  const close = (result: boolean) => {
    setOpts(null);
    resolver.current?.(result);
    resolver.current = null;
  };

  useEffect(() => {
    if (!opts) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
      if (e.key === 'Enter') close(true);
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [opts]);

  const danger = opts?.danger !== false;

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {opts && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="alertdialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={() => close(false)} />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl anim-in">
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${danger ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
                <AlertTriangle size={17} />
              </span>
              <div className="min-w-0">
                <h3 className="text-[14px] font-extrabold text-slate-900">
                  {opts.title || (lang === 'bn' ? 'নিশ্চিত করুন' : 'Please confirm')}
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">{opts.message}</p>
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button onClick={() => close(false)}
                className="flex-1 rounded-xl border border-slate-200 bg-white py-2.5 text-[12.5px] font-bold text-slate-600 hover:bg-slate-50">
                {opts.cancelLabel || (lang === 'bn' ? 'বাতিল' : 'Cancel')}
              </button>
              <button onClick={() => close(true)} autoFocus
                className={`flex-1 rounded-xl py-2.5 text-[12.5px] font-bold text-white ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-forest-900 hover:bg-forest-800'}`}>
                {opts.confirmLabel || (lang === 'bn' ? 'নিশ্চিত' : 'Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmCtx.Provider>
  );
}
