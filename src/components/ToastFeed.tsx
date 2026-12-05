import React from 'react';
import { ToastItem } from '../types/game';

interface ToastFeedProps {
  toasts: ToastItem[];
}

export const ToastFeed: React.FC<ToastFeedProps> = ({ toasts }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed top-20 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => {
        const toneCls =
          t.tone === 'emerald'
            ? 'border-emerald-500/45 bg-slate-950/90 text-emerald-200'
            : t.tone === 'amber'
              ? 'border-amber-500/45 bg-slate-950/90 text-amber-200'
              : t.tone === 'rose'
                ? 'border-rose-500/45 bg-slate-950/90 text-rose-200'
                : 'border-sky-500/45 bg-slate-950/90 text-sky-200';
        return (
          <div
            key={t.id}
            className={`rounded-xl border px-4 py-2 text-center shadow-xl backdrop-blur-md ${toneCls}`}
          >
            <div className="text-xs font-extrabold">{t.title}</div>
            {t.subtitle && <div className="text-[11px] opacity-85">{t.subtitle}</div>}
          </div>
        );
      })}
    </div>
  );
};
