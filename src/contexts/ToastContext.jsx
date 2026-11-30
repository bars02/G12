import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { CheckCircle2, AlertCircle, Info, Trophy, X } from 'lucide-react';

const ToastContext = createContext(null);

let toastSeq = 0;

const TOAST_STYLES = {
  success: {
    border: 'border-[#DFF77B]/35',
    iconWrap: 'bg-[#DFF77B]/15 text-[#DFF77B]',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-[#EF4444]/40',
    iconWrap: 'bg-[#EF4444]/15 text-[#EF4444]',
    Icon: AlertCircle,
  },
  celebrate: {
    border: 'border-[#DFF77B]/55 shadow-limeglow',
    iconWrap: 'bg-[#DFF77B] text-[#09090B]',
    Icon: Trophy,
  },
  info: {
    border: 'border-[#3981A8]/45',
    iconWrap: 'bg-[#3981A8]/20 text-[#7CC4E8]',
    Icon: Info,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 4000) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    if (duration > 0) {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
    }
    return id;
  }, []);

  // Stable reference: showing a toast must NEVER re-trigger data loading effects in consumers
  const toast = useMemo(
    () => ({
      success: (msg, duration = 3800) => showToast(msg, 'success', duration),
      error: (msg, duration = 5000) => showToast(msg, 'error', duration),
      info: (msg, duration = 4200) => showToast(msg, 'info', duration),
      celebrate: (msg, duration = 5500) => showToast(msg, 'celebrate', duration),
    }),
    [showToast]
  );

  const value = useMemo(
    () => ({ showToast, dismissToast, toast }),
    [showToast, dismissToast, toast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="fixed top-4 inset-x-4 z-[90] flex flex-col items-center gap-2 pointer-events-none"
      >
        {toasts.map((item) => {
          const styles = TOAST_STYLES[item.type] || TOAST_STYLES.info;
          const IconComp = styles.Icon;

          return (
            <div
              key={item.id}
              className={`pointer-events-auto animate-fade-in glass-elevated w-full max-w-md rounded-2xl px-4 py-3 flex items-center gap-3 ${styles.border}`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${styles.iconWrap}`}
              >
                <IconComp className="w-4 h-4" />
              </span>
              <p className="text-sm font-medium text-[#F4F4F5] leading-snug flex-1">
                {item.message}
              </p>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="إغلاق الإشعار"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
