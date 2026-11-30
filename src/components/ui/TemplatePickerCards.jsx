import React from 'react';
import { CheckCircle2, PencilLine } from 'lucide-react';
import { GlassButton } from './GlassPrimitives';

/**
 * Dark glass template cards (replaces native <select> dropdowns that render white on Windows).
 * Each card offers: 1-tap "assign & save" or "open for editing before saving".
 */
export function TemplatePickerCards({
  options = [],
  onAssign,
  onEdit,
  busyKey = null,
  emptyText = 'لا توجد قوالب محفوظة بعد.',
}) {
  if (options.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 py-6 text-center text-xs text-[#A1A1AA]">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {options.map((opt) => (
        <div
          key={opt.key}
          className="rounded-2xl bg-white/[0.035] border border-white/[0.09] hover:border-[#DFF77B]/30 transition-colors p-3.5 flex flex-col justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#F4F4F5] leading-snug">
              {opt.title}
            </p>
            {opt.subtitle && (
              <p className="text-[11px] text-[#A1A1AA] mt-1 tabular-nums">
                {opt.subtitle}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <GlassButton
              variant="primary"
              size="sm"
              loading={busyKey === opt.key}
              disabled={Boolean(busyKey) && busyKey !== opt.key}
              onClick={() => onAssign(opt.key)}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>تعيين وحفظ</span>
            </GlassButton>
            <GlassButton
              variant="glass"
              size="sm"
              disabled={Boolean(busyKey)}
              onClick={() => onEdit(opt.key)}
            >
              <PencilLine className="w-3.5 h-3.5" />
              <span>تعديل أولاً</span>
            </GlassButton>
          </div>
        </div>
      ))}
    </div>
  );
}
