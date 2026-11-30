import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { GlassButton, GlassIconPill } from './GlassPrimitives';

const DISMISS_KEY = 'g12_pwa_install_dismissed_v1';

function isStandaloneMode() {
  if (typeof window === 'undefined') return true;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

export function PwaInstallBanner({ className = '' }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (isStandaloneMode()) return;
    const wasDismissed = localStorage.getItem(DISMISS_KEY) === '1';
    if (wasDismissed) return;

    setDismissed(false);

    if (isIosSafari()) {
      setShowIosHint(true);
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setDismissed(false);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISS_KEY, '1');
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  return (
    <div
      className={`glass-card rounded-2xl p-3.5 border border-[#DFF77B]/20 flex items-center gap-3 animate-fade-in ${className}`}
    >
      <GlassIconPill className="w-10 h-10" tone="lime">
        {deferredPrompt ? (
          <Download className="w-4 h-4" />
        ) : (
          <Share className="w-4 h-4" />
        )}
      </GlassIconPill>

      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-[#F4F4F5]">تثبيت تطبيق G12</p>
        {deferredPrompt ? (
          <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
            أضف G12 إلى شاشتك الرئيسية للوصول السريع كتطبيق أصلي.
          </p>
        ) : (
          <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
            اضغط زر المشاركة ⬆️ ثم اختر &quot;إضافة إلى الشاشة الرئيسية&quot;
          </p>
        )}
      </div>

      {deferredPrompt && (
        <GlassButton
          variant="primary"
          size="sm"
          onClick={handleInstallClick}
          className="shrink-0"
        >
          تثبيت
        </GlassButton>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
        aria-label="إخفاء"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
