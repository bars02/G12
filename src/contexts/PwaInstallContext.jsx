import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Share, PlusSquare, MoreVertical, Smartphone } from 'lucide-react';
import {
  GlassButton,
  GlassIconPill,
  GlassModal,
} from '../components/ui/GlassPrimitives';

const PwaInstallContext = createContext(null);

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator.standalone === true
  );
}

function detectIos() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function detectAndroid() {
  if (typeof window === 'undefined') return false;
  return /Android/i.test(window.navigator.userAgent || '');
}

export function PwaInstallProvider({ children }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => detectStandalone());
  const [guideOpen, setGuideOpen] = useState(false);

  const isIos = useMemo(() => detectIos(), []);
  const isAndroid = useMemo(() => detectAndroid(), []);

  useEffect(() => {
    const media = window.matchMedia?.('(display-mode: standalone)');
    const syncStandalone = () => setIsInstalled(detectStandalone());

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setGuideOpen(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    media?.addEventListener?.('change', syncStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      media?.removeEventListener?.('change', syncStandalone);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (isInstalled) return 'installed';

    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setDeferredPrompt(null);
        setIsInstalled(true);
        return 'accepted';
      }
      return 'dismissed';
    }

    // For iOS Safari or browsers without beforeinstallprompt, open clear visual guide
    setGuideOpen(true);
    return 'guide';
  }, [deferredPrompt, isInstalled]);

  const value = useMemo(
    () => ({
      isInstalled,
      isIos,
      isAndroid,
      canPromptInstall: Boolean(deferredPrompt),
      promptInstall,
      openInstallGuide: () => setGuideOpen(true),
    }),
    [isInstalled, isIos, isAndroid, deferredPrompt, promptInstall]
  );

  return (
    <PwaInstallContext.Provider value={value}>
      {children}

      {/* Visual Install Guide Modal (iPhone Safari & Android Fallback) */}
      <GlassModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="تثبيت تطبيق G12 على هاتفك"
        subtitle={
          isIos
            ? 'لأجهزة آيفون وآيباد (Safari)'
            : 'لأجهزة أندرويد والمتصفحات الأخرى'
        }
        maxWidth="max-w-sm"
      >
        {isIos ? (
          <div className="space-y-4">
            <div className="flex justify-center">
              <GlassIconPill className="w-14 h-14" tone="lime">
                <Smartphone className="w-6 h-6" />
              </GlassIconPill>
            </div>
            <ol className="space-y-3 text-sm text-[#E4E4E7]">
              <li className="flex items-start gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3">
                <span className="w-7 h-7 rounded-xl glass-icon-pill text-[#DFF77B] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  1
                </span>
                <p className="leading-relaxed">
                  افتح الموقع في متصفح <strong>Safari</strong> ثم اضغط على زر
                  المشاركة{' '}
                  <Share className="w-4 h-4 inline text-[#7CC4E8] mx-0.5" /> في
                  الشريط السفلي.
                </p>
              </li>
              <li className="flex items-start gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3">
                <span className="w-7 h-7 rounded-xl glass-icon-pill text-[#DFF77B] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  2
                </span>
                <p className="leading-relaxed">
                  مرّر للأسفل واختر{' '}
                  <strong>«إضافة إلى الشاشة الرئيسية»</strong>{' '}
                  <PlusSquare className="w-4 h-4 inline text-[#DFF77B] mx-0.5" />{' '}
                  (Add to Home Screen).
                </p>
              </li>
              <li className="flex items-start gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3">
                <span className="w-7 h-7 rounded-xl glass-icon-pill text-[#DFF77B] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  3
                </span>
                <p className="leading-relaxed">
                  اضغط <strong>«إضافة» (Add)</strong> بالأعلى، وسيظهر تطبيق G12
                  على شاشتك الرئيسية ويعمل بدون إنترنت!
                </p>
              </li>
            </ol>

            <GlassButton
              variant="primary"
              size="md"
              onClick={() => setGuideOpen(false)}
              className="w-full"
            >
              فهمت
            </GlassButton>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-center">
              <GlassIconPill className="w-14 h-14" tone="lime">
                <Smartphone className="w-6 h-6" />
              </GlassIconPill>
            </div>
            <ol className="space-y-3 text-sm text-[#E4E4E7]">
              <li className="flex items-start gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3">
                <span className="w-7 h-7 rounded-xl glass-icon-pill text-[#DFF77B] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  1
                </span>
                <p className="leading-relaxed">
                  اضغط على قائمة المتصفح{' '}
                  <MoreVertical className="w-4 h-4 inline text-[#DFF77B]" /> في
                  الأعلى (يفضّل متصفح <strong>Chrome</strong>).
                </p>
              </li>
              <li className="flex items-start gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3">
                <span className="w-7 h-7 rounded-xl glass-icon-pill text-[#DFF77B] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  2
                </span>
                <p className="leading-relaxed">
                  اختر <strong>«تثبيت التطبيق»</strong> أو{' '}
                  <strong>«إضافة إلى الشاشة الرئيسية»</strong> ثم أكّد التثبيت.
                </p>
              </li>
            </ol>

            <GlassButton
              variant="primary"
              size="md"
              onClick={() => setGuideOpen(false)}
              className="w-full"
            >
              فهمت
            </GlassButton>
          </div>
        )}
      </GlassModal>
    </PwaInstallContext.Provider>
  );
}

export function usePwaInstall() {
  const ctx = useContext(PwaInstallContext);
  if (!ctx) {
    throw new Error('usePwaInstall must be used within PwaInstallProvider');
  }
  return ctx;
}
