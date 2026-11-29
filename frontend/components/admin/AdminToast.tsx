'use client';

import React, { useState, useEffect } from 'react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title?: string;
  message: string;
}

export function notify(message: string, type: 'success' | 'error' | 'info' = 'info', title?: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('admin-toast', {
        detail: {
          id: `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          type,
          title: title || (type === 'error' ? 'Notice' : type === 'success' ? 'Success' : 'Information'),
          message,
        },
      })
    );
  }
}

export default function AdminToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const handleToast = (e: any) => {
      if (!e.detail) return;
      const newToast: ToastMessage = e.detail;
      setToasts((prev) => [...prev, newToast]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
      }, 4500);
    };

    window.addEventListener('admin-toast', handleToast);
    return () => window.removeEventListener('admin-toast', handleToast);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-3 max-w-sm w-full pointer-events-none px-3 sm:px-0">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto rounded-2xl border p-4 shadow-2xl backdrop-blur-xl transition-all duration-300 transform translate-y-0 animate-fadeIn flex items-start gap-3 ${
            toast.type === 'error'
              ? 'bg-slate-900/95 border-rose-500/40 text-slate-100 shadow-rose-950/30'
              : toast.type === 'success'
              ? 'bg-slate-900/95 border-emerald-500/40 text-slate-100 shadow-emerald-950/30'
              : 'bg-slate-900/95 border-sky-500/40 text-slate-100 shadow-sky-950/30'
          }`}
        >
          <div className="shrink-0 mt-0.5">
            {toast.type === 'error' && (
              <span className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">error</span>
              </span>
            )}
            {toast.type === 'success' && (
              <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">check_circle</span>
              </span>
            )}
            {toast.type === 'info' && (
              <span className="w-8 h-8 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">info</span>
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-white tracking-tight">
              {toast.title}
            </h4>
            <p className="text-[11.5px] text-slate-300 mt-0.5 leading-snug break-words">
              {toast.message}
            </p>
          </div>

          <button
            onClick={() => removeToast(toast.id)}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition cursor-pointer shrink-0"
            aria-label="Close notification"
          >
            <span className="material-symbols-outlined text-[17px]">close</span>
          </button>
        </div>
      ))}
    </div>
  );
}
