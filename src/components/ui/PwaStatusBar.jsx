import React, { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { GlassButton, GlassIconPill } from './GlassPrimitives';

/**
 * Global PWA Health Layer:
 * - Shows a calm frosted banner when device goes offline (gym basements)
 * - Prompts with 1-tap refresh when a new PWA build is deployed
 */
export default function PwaStatusBar() {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError() {
      // Non-fatal in dev or restricted browsing contexts
    },
  });

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!isOffline && !needRefresh) return null;

  return (
    <div className="fixed bottom-[calc(5.8rem+env(safe-area-inset-bottom,0px))] inset-x-4 z-[75] flex flex-col items-center gap-2 pointer-events-none">
      {isOffline && (
        <div className="pointer-events-auto animate-fade-in glass-elevated w-full max-w-md rounded-2xl px-4 py-2.5 border border-amber-400/35 flex items-center gap-3">
          <GlassIconPill className="w-8 h-8 rounded-xl text-amber-300 border-amber-400/30">
            <WifiOff className="w-4 h-4" />
          </GlassIconPill>
          <p className="text-xs font-medium text-[#F4F4F5] leading-snug flex-1">
            أنت غير متصل بالإنترنت — يتم عرض آخر نسخة محفوظة من جدولك
          </p>
        </div>
      )}

      {needRefresh && (
        <div className="pointer-events-auto animate-fade-in glass-elevated w-full max-w-md rounded-2xl px-4 py-3 border border-[#DFF77B]/40 flex items-center gap-3">
          <GlassIconPill className="w-9 h-9 rounded-xl" tone="lime">
            <RefreshCw className="w-4 h-4" />
          </GlassIconPill>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#F4F4F5]">
              يتوفر تحديث جديد لتطبيق G12
            </p>
            <p className="text-[11px] text-[#A1A1AA]">
              اضغط للتحديث الفوري دون فقدان بياناتك
            </p>
          </div>
          <GlassButton
            variant="primary"
            size="sm"
            onClick={() => updateServiceWorker(true)}
            className="shrink-0"
          >
            تحديث الآن
          </GlassButton>
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
