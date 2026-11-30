import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePwaInstall } from '../../contexts/PwaInstallContext';
import { GlassButton, GlassIconPill } from './GlassPrimitives';

const DISMISS_KEY = 'g12_pwa_install_dismissed_v1';

export function PwaInstallBanner({ className = '' }) {
  const { isInstalled, isIos, canPromptInstall, promptInstall } =
    usePwaInstall();
  const [dismissed, setDismissed] = useState(
    () => typeof localStorage !== 'undefined' && localStorage.getItem(DISMISS_KEY) === '1'
  );

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore
    }
  };

  if (isInstalled || dismissed || (!canPromptInstall && !isIos)) {
    return null;
  }

  return (
    <div
      className={`glass-card rounded-2xl p-3.5 border border-[#DFF77B]/20 flex items-center gap-3 animate-fade-in ${className}`}
    >
      <GlassIconPill className="w-10 h-10" tone="lime">
        {canPromptInstall ? (
          <Download className="w-4 h-4" />
        ) : (
          <Share className="w-4 h-4" />
        )}
      </GlassIconPill>

      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-[#F4F4F5]">تثبيت تطبيق G12</p>
        {canPromptInstall ? (
          <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
            أضف G12 إلى شاشتك الرئيسية للوصول السريع والعمل بدون إنترنت.
          </p>
        ) : (
          <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
            اضغط زر المشاركة ⬆️ ثم اختر &quot;إضافة إلى الشاشة الرئيسية&quot;
          </p>
        )}
      </div>

      <GlassButton
        variant="primary"
        size="sm"
        onClick={promptInstall}
        className="shrink-0"
      >
        تثبيت
      </GlassButton>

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
