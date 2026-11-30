import React, { useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { UtensilsCrossed, Pill, FileText, RefreshCw } from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

export default function MemberDietTab() {
  const {
    diet,
    customSchedule,
    hasActiveCustomSchedule,
    dataLoading,
    syncing,
    syncAllMemberData,
  } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialView =
    searchParams.get('tab') === 'supplements' ? 'supplements' : 'diet';
  const [activeView, setActiveView] = useState(initialView);

  useEffect(() => {
    if (searchParams.get('tab') === 'supplements' && hasActiveCustomSchedule) {
      setActiveView('supplements');
    }
  }, [searchParams, hasActiveCustomSchedule]);

  useEffect(() => {
    if (!dataLoading && !hasActiveCustomSchedule && activeView === 'supplements') {
      setActiveView('diet');
    }
  }, [dataLoading, hasActiveCustomSchedule, activeView]);

  const handleSwitchView = (nextView) => {
    setActiveView(nextView);
    if (nextView === 'supplements') {
      setSearchParams({ tab: 'supplements' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  if (dataLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-3xl" />
        <Skeleton className="h-32 w-full rounded-3xl" />
      </div>
    );
  }

  const meals = Array.isArray(diet?.meals)
    ? [...diet.meals].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [];
  const hasDiet = Boolean(diet && (meals.length > 0 || diet.notes));

  const supplementSections = Array.isArray(customSchedule?.sections)
    ? customSchedule.sections
    : [];
  const supplementsLabel = customSchedule?.tab_title || 'جدول المكملات';

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Frosted Segmented Switcher between Diet Plan & Supplements Schedule */}
      {hasActiveCustomSchedule && (
        <div
          role="tablist"
          aria-label="التبديل بين النظام الغذائي وجدول المكملات"
          className="glass-card rounded-2xl p-1.5 grid grid-cols-2 gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'diet'}
            onClick={() => handleSwitchView('diet')}
            className={`min-h-[44px] rounded-xl px-3 py-2 text-sm font-bold flex items-center justify-center gap-2 transition-all duration-200 ${
              activeView === 'diet'
                ? 'bg-[#DFF77B] text-[#09090B] shadow-limeglow'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.04]'
            }`}
          >
            <UtensilsCrossed className="w-4 h-4 shrink-0" />
            <span className="truncate">النظام الغذائي</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'supplements'}
            onClick={() => handleSwitchView('supplements')}
            className={`min-h-[44px] rounded-xl px-3 py-2 text-sm font-bold flex items-center justify-center gap-2 transition-all duration-200 ${
              activeView === 'supplements'
                ? 'bg-[#DFF77B] text-[#09090B] shadow-limeglow'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.04]'
            }`}
          >
            <Pill className="w-4 h-4 shrink-0" />
            <span className="truncate">{supplementsLabel}</span>
          </button>
        </div>
      )}

      {/* VIEW 1: Diet Plan */}
      {activeView === 'diet' &&
        (!hasDiet ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="لا يوجد نظام غذائي بعد"
            description="لم يتم إرفاق نظام غذائي بعد — تواصل مع الكابتن، أو اضغط تحديث إذا تم إرفاقه للتو."
            action={
              <GlassButton
                variant="primary"
                size="md"
                loading={syncing}
                onClick={() => syncAllMemberData({ manual: true })}
              >
                <RefreshCw className="w-4 h-4" />
                <span>تحديث وجلب النظام</span>
              </GlassButton>
            }
          />
        ) : (
          <div className="space-y-4 animate-fade-in">
            <GlassCard elevated className="p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <GlassIconPill className="w-12 h-12" tone="lime">
                    <UtensilsCrossed className="w-5 h-5" />
                  </GlassIconPill>
                  <div className="min-w-0">
                    <h1 className="text-lg font-bold text-[#F4F4F5] truncate">
                      {diet.title || 'النظام الغذائي'}
                    </h1>
                    <p className="text-xs text-[#A1A1AA] mt-0.5 tabular-nums">
                      {meals.length} وجبات يومية مخصصة لك
                    </p>
                  </div>
                </div>

                <GlassBadge variant="blue" className="tabular-nums shrink-0">
                  {meals.length} وجبات
                </GlassBadge>
              </div>

              {diet.notes && (
                <div className="rounded-2xl bg-[#DFF77B]/[0.08] border border-[#DFF77B]/25 px-3.5 py-3 flex items-start gap-2.5">
                  <FileText className="w-4 h-4 text-[#DFF77B] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#F4F4F5] leading-relaxed whitespace-pre-line">
                    {diet.notes}
                  </p>
                </div>
              )}
            </GlassCard>

            <div className="space-y-3">
              {meals.map((meal, index) => {
                const lines = (meal.content || '')
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean);

                return (
                  <GlassCard
                    key={`${meal.order ?? index}-${index}`}
                    className="p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-2xl glass-icon-pill border-[#DFF77B]/30 text-[#DFF77B] font-bold text-sm flex items-center justify-center tabular-nums shrink-0">
                        {index + 1}
                      </span>
                      <h2 className="text-base font-bold text-[#F4F4F5]">
                        {meal.title || `الوجبة ${index + 1}`}
                      </h2>
                    </div>

                    {lines.length > 0 && (
                      <ul className="space-y-1.5 pr-1">
                        {lines.map((line, lineIdx) => (
                          <li
                            key={lineIdx}
                            className="flex items-start gap-2.5 text-sm text-[#E4E4E7] leading-relaxed"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#DFF77B] mt-2 shrink-0" />
                            <span>{line.replace(/^[-•*]\s*/, '')}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </GlassCard>
                );
              })}
            </div>
          </div>
        ))}

      {/* VIEW 2: Supplements / Custom Schedule */}
      {activeView === 'supplements' && hasActiveCustomSchedule && (
        <div className="space-y-4 animate-fade-in">
          <GlassCard elevated className="p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <GlassIconPill className="w-12 h-12" tone="lime">
                  <Pill className="w-5 h-5" />
                </GlassIconPill>
                <div className="min-w-0">
                  <h1 className="text-lg font-bold text-[#F4F4F5] truncate">
                    {supplementsLabel}
                  </h1>
                  <p className="text-xs text-[#A1A1AA] mt-0.5 tabular-nums">
                    {supplementSections.length} أقسام مخصصة من الكابتن
                  </p>
                </div>
              </div>

              <GlassBadge variant="blue" className="tabular-nums shrink-0">
                {supplementSections.length} أقسام
              </GlassBadge>
            </div>

            {customSchedule.notes && (
              <div className="rounded-2xl bg-[#3981A8]/14 border border-[#3981A8]/35 px-3.5 py-3 flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-[#7CC4E8] shrink-0 mt-0.5" />
                <p className="text-xs text-[#F4F4F5] leading-relaxed whitespace-pre-line">
                  {customSchedule.notes}
                </p>
              </div>
            )}
          </GlassCard>

          <div className="space-y-3.5">
            {supplementSections.map((section, secIdx) => {
              const items = Array.isArray(section.items)
                ? [...section.items].sort(
                    (a, b) => (a.order ?? 0) - (b.order ?? 0)
                  )
                : [];

              return (
                <GlassCard
                  key={`${section.title || 'sec'}-${secIdx}`}
                  className="p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#DFF77B]" />
                      <h2 className="text-base font-bold text-[#F4F4F5]">
                        {section.title || `القسم ${secIdx + 1}`}
                      </h2>
                    </div>
                    <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                      {items.length} عناصر
                    </span>
                  </div>

                  {items.length > 0 ? (
                    <ol className="space-y-2.5">
                      {items.map((item, itemIdx) => (
                        <li
                          key={`${item.order ?? itemIdx}-${itemIdx}`}
                          className="flex items-start gap-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3"
                        >
                          <span className="w-7 h-7 rounded-xl glass-icon-pill border-[#DFF77B]/30 text-[#DFF77B] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {itemIdx + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[#F4F4F5] leading-snug">
                              {item.text}
                            </p>
                            {item.details && (
                              <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed whitespace-pre-line">
                                {item.details}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-[#A1A1AA]">
                      لا توجد عناصر في هذا القسم.
                    </p>
                  )}
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
