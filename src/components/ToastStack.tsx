import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, Undo2, X } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useTheme();

  return (
    <div
      className="fixed bottom-20 left-1/2 -translate-x-1/2 sm:bottom-auto sm:top-4 sm:right-4 sm:left-auto sm:translate-x-0 z-50 flex flex-col gap-2.5 max-w-md w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon =
            toast.tone === 'success'
              ? CheckCircle2
              : toast.tone === 'danger' || toast.tone === 'warning'
                ? AlertCircle
                : Info;
          const iconColor =
            toast.tone === 'success'
              ? 'var(--era-success)'
              : toast.tone === 'danger'
                ? 'var(--era-danger)'
                : toast.tone === 'warning'
                  ? 'var(--era-warning)'
                  : 'var(--era-accent)';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto flex items-center gap-3 px-4 py-3"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                border: '1.5px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-card)',
                boxShadow: 'var(--era-card-shadow)',
              }}
            >
              <Icon className="w-4 h-4 shrink-0" style={{ color: iconColor }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-snug">{toast.title}</p>
                {toast.message && (
                  <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                    {toast.message}
                  </p>
                )}
              </div>
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = toast.onUndo;
                    dismissToast(toast.id);
                    if (fn) void fn();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold shrink-0 whitespace-nowrap transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  {toast.undoLabel || 'Undo'}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 opacity-70 hover:opacity-100 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
