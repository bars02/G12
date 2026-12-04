import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Dumbbell,
  CheckCircle2,
  ChevronLeft,
  ArrowRight,
  Trophy,
  RotateCcw,
  RefreshCw,
  Check,
  Award,
  FileText,
  Flame,
  Calendar,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  formatArabicDate,
  groupExercisesBySection,
} from '../../lib/constants';
import { getCourseDurationStatus } from '../../lib/courseDates';
import {
  ConfirmDialog,
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassModal,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

function getSessionTicks(dayId) {
  try {
    const raw = sessionStorage.getItem(`g12_day_ticks_${dayId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveSessionTicks(dayId, ticks) {
  try {
    sessionStorage.setItem(`g12_day_ticks_${dayId}`, JSON.stringify(ticks));
  } catch {
    // Ignore storage quota errors
  }
}

function clearSessionTicksForDays(days = []) {
  try {
    days.forEach((d) => sessionStorage.removeItem(`g12_day_ticks_${d.id}`));
  } catch {
    // Ignore
  }
}

export default function MemberWorkoutTab() {
  const { profile, updateLocalProfile } = useAuth();
  const { toast } = useToast();
  const {
    course,
    setCourse,
    dataLoading: loading,
    syncing,
    syncAllMemberData,
  } = useOutletContext();

  const [selectedDayId, setSelectedDayId] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [celebrationCycles, setCelebrationCycles] = useState(null);
  const [checkedExercises, setCheckedExercises] = useState({});

  const fetchCourse = (silent = true) => syncAllMemberData({ silent });

  const days = useMemo(() => course?.course_days || [], [course]);
  const totalDays = days.length;
  const doneDays = useMemo(
    () => days.filter((d) => d.is_completed).length,
    [days]
  );
  const progressPercent = totalDays > 0 ? Math.round((doneDays / totalDays) * 100) : 0;
  const nextUpDayId = useMemo(
    () => days.find((d) => !d.is_completed)?.id || null,
    [days]
  );

  const durationStatus = useMemo(
    () => getCourseDurationStatus(course),
    [course]
  );

  const selectedDay = useMemo(
    () => days.find((d) => d.id === selectedDayId) || null,
    [days, selectedDayId]
  );

  useEffect(() => {
    if (selectedDay?.id) {
      setCheckedExercises(getSessionTicks(selectedDay.id));
    }
  }, [selectedDay?.id]);

  const toggleExerciseTick = (exerciseId) => {
    if (!selectedDay) return;
    setCheckedExercises((prev) => {
      const next = { ...prev, [exerciseId]: !prev[exerciseId] };
      saveSessionTicks(selectedDay.id, next);
      return next;
    });
  };

  const handleCompleteDay = async (day) => {
    if (!day || actionLoading) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      toast.info('يتطلب تسجيل إنهاء اليوم اتصالاً بالإنترنت لحفظ تقدمك.');
      return;
    }
    setActionLoading(true);

    // Optimistic update
    const prevCourse = course;
    setCourse((curr) =>
      curr
        ? {
            ...curr,
            course_days: curr.course_days.map((d) =>
              d.id === day.id
                ? { ...d, is_completed: true, completed_at: new Date().toISOString() }
                : d
            ),
          }
        : curr
    );

    const { data, error } = await supabase.rpc('complete_workout_day', {
      p_day_id: day.id,
    });

    if (error) {
      setCourse(prevCourse);
      toast.error(error.message || 'تعذر تسجيل إنهاء اليوم. حاول مجدداً.');
      setActionLoading(false);
      return;
    }

    if (data?.cycle_reset) {
      clearSessionTicksForDays(days);
      setCheckedExercises({});
      const newCycles = data.completed_cycles ?? (profile?.completed_cycles || 0) + 1;
      updateLocalProfile({ completed_cycles: newCycles });
      await fetchCourse(true);
      setSelectedDayId(null);
      setCelebrationCycles(newCycles);
    } else {
      clearSessionTicksForDays([day]);
      setCheckedExercises({});
      await fetchCourse(true);
      toast.success(`أحسنت! تم إنهاء ${day.title} بنجاح`);
      setSelectedDayId(null);
    }

    setActionLoading(false);
  };

  const handleUndoDay = async (day) => {
    if (!day || actionLoading) return;
    setActionLoading(true);

    const prevCourse = course;
    setCourse((curr) =>
      curr
        ? {
            ...curr,
            course_days: curr.course_days.map((d) =>
              d.id === day.id
                ? { ...d, is_completed: false, completed_at: null }
                : d
            ),
          }
        : curr
    );

    const { error } = await supabase.rpc('toggle_workout_day_undo', {
      p_day_id: day.id,
    });

    if (error) {
      setCourse(prevCourse);
      toast.error(error.message || 'تعذر التراجع عن إكمال اليوم.');
    } else {
      toast.info(`تم التراجع عن إكمال ${day.title}`);
      await fetchCourse(true);
    }

    setActionLoading(false);
  };

  const handleManualReset = async () => {
    setResetLoading(true);
    const { error } = await supabase.rpc('reset_my_workout_cycle');
    setResetLoading(false);
    setResetDialogOpen(false);

    if (error) {
      toast.error(error.message || 'تعذر إعادة تصفير الجولة.');
      return;
    }

    clearSessionTicksForDays(days);
    setCheckedExercises({});
    setSelectedDayId(null);
    await fetchCourse(true);
    toast.success('تم تصفير أيام الجولة بنجاح — يمكنك البدء من اليوم الأول');
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-36 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-3xl" />
      </div>
    );
  }

  if (!course || totalDays === 0) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="لا يوجد كورس تدريبي بعد"
        description="لم يتم إرفاق كورس تدريبي لحسابك حتى الآن — تواصل مع الكابتن لتجهيز جدولك، أو اضغط تحديث إذا تم إرفاقه للتو."
        action={
          <GlassButton
            variant="primary"
            size="md"
            loading={syncing}
            onClick={() => syncAllMemberData({ manual: true })}
          >
            <RefreshCw className="w-4 h-4" />
            <span>تحديث وجلب الكورس</span>
          </GlassButton>
        }
      />
    );
  }

  // Focused Day Detail View
  if (selectedDay) {
    const groupedSections = groupExercisesBySection(
      selectedDay.course_day_exercises
    );
    const totalExercises = selectedDay.course_day_exercises.length;
    const tickedCount = selectedDay.course_day_exercises.filter(
      (ex) => checkedExercises[ex.id]
    ).length;

    return (
      <div className="space-y-4 animate-fade-in">
        {/* Sticky-feel Back Header */}
        <GlassCard className="p-4">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedDayId(null)}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#A1A1AA] hover:text-[#F4F4F5] min-h-[44px] px-2 -mr-2 rounded-xl hover:bg-white/[0.05] transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              <span>أيام الكورس</span>
            </button>

            {selectedDay.is_completed ? (
              <GlassBadge variant="lime">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>مكتمل</span>
              </GlassBadge>
            ) : (
              <GlassBadge variant="blue" className="tabular-nums">
                {tickedCount} / {totalExercises} تمارين
              </GlassBadge>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-[#F4F4F5]">
                {selectedDay.title}
              </h1>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                اضغط على التمرين لتحديده أثناء الجلسة
              </p>
            </div>
            <span className="glass-icon-pill w-11 h-11 rounded-2xl flex items-center justify-center text-sm font-bold text-[#DFF77B] tabular-nums">
              {selectedDay.day_number}
            </span>
          </div>
        </GlassCard>

        {/* Grouped Exercises by Muscle Section (Pure Typography & Glass Pills — Zero Clutter) */}
        {groupedSections.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="لا توجد تمارين في هذا اليوم"
            description="لم يضف الكابتن تمارين لهذا اليوم بعد."
          />
        ) : (
          <div className="space-y-4">
            {groupedSections.map((group) => (
              <div key={group.sectionName} className="space-y-2.5">
                {/* Crisp Glass Section Header Pill */}
                <div className="flex items-center justify-between px-1">
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-card border-[#DFF77B]/25 text-xs font-bold text-[#F4F4F5]">
                    <span className="w-2 h-2 rounded-full bg-[#DFF77B]" />
                    <span>{group.sectionName}</span>
                  </span>
                  <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                    {group.items.length} تمارين
                  </span>
                </div>

                {/* Exercises inside Section */}
                <div className="space-y-2">
                  {group.items.map((ex, idx) => {
                    const isTicked = Boolean(checkedExercises[ex.id]);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => toggleExerciseTick(ex.id)}
                        className={`w-full text-right glass-card rounded-2xl p-3.5 transition-all duration-200 flex items-start gap-3 active:scale-[0.99] ${
                          isTicked
                            ? 'border-[#DFF77B]/40 bg-[#DFF77B]/[0.06]'
                            : 'hover:bg-white/[0.06]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center border transition-all shrink-0 ${
                            isTicked
                              ? 'bg-[#DFF77B] border-[#DFF77B] text-[#09090B]'
                              : 'bg-white/[0.04] border-white/15 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`text-sm font-semibold leading-snug transition-colors ${
                                isTicked
                                  ? 'text-[#A1A1AA] line-through'
                                  : 'text-[#F4F4F5]'
                              }`}
                            >
                              <span className="text-[#A1A1AA] text-xs ml-1.5 tabular-nums">
                                {idx + 1}.
                              </span>
                              {ex.exercise_name_snapshot}
                            </p>

                            <span
                              dir="ltr"
                              className={`shrink-0 px-2.5 py-1 rounded-xl text-xs font-bold tabular-nums border ${
                                isTicked
                                  ? 'bg-[#DFF77B]/15 text-[#DFF77B] border-[#DFF77B]/35'
                                  : 'bg-[#3981A8]/18 text-[#9CD4F0] border-[#3981A8]/35'
                              }`}
                            >
                              {ex.sets_reps}
                            </span>
                          </div>

                          {ex.notes && (
                            <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">
                              {ex.notes}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Primary Action Button at Bottom of Day */}
        <div className="pt-2">
          {selectedDay.is_completed ? (
            <GlassButton
              variant="glass"
              size="lg"
              loading={actionLoading}
              onClick={() => handleUndoDay(selectedDay)}
              className="w-full border-[#DFF77B]/40 text-[#DFF77B]"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>تم الإنجاز ✓ (اضغط للتراجع)</span>
            </GlassButton>
          ) : (
            <GlassButton
              variant="primary"
              size="lg"
              loading={actionLoading}
              onClick={() => handleCompleteDay(selectedDay)}
              className="w-full"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>إنهاء اليوم</span>
            </GlassButton>
          )}
        </div>
      </div>
    );
  }

  // Course Overview & Days List
  return (
    <div className="space-y-4 animate-fade-in">
      {/* Overview Strip */}
      <GlassCard elevated className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GlassIconPill className="w-12 h-12" tone="lime">
              <Dumbbell className="w-5 h-5" />
            </GlassIconPill>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-[#F4F4F5] truncate">
                {course.title || 'الكورس التدريبي'}
              </h1>
              <p className="text-xs text-[#A1A1AA] mt-0.5 tabular-nums">
                تم إنجاز {doneDays} من {totalDays} أيام
              </p>
            </div>
          </div>

          <GlassBadge variant="lime" className="tabular-nums shrink-0 py-1.5">
            <Trophy className="w-3.5 h-3.5" />
            <span>الجولات المكتملة: {profile?.completed_cycles || 0}</span>
          </GlassBadge>
        </div>

        {/* Course Duration / Remaining Days Strip */}
        {(durationStatus.durationDays || durationStatus.startDate) && (
          <div className="rounded-2xl bg-white/[0.035] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs text-[#D4D4D8] min-w-0">
              <Calendar className="w-3.5 h-3.5 text-[#7CC4E8] shrink-0" />
              <span className="tabular-nums truncate">
                {durationStatus.rangeLabel}
              </span>
            </div>
            <GlassBadge
              variant={durationStatus.badgeVariant}
              className="tabular-nums text-[11px] shrink-0"
            >
              {durationStatus.label}
            </GlassBadge>
          </div>
        )}

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-white/[0.07] overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#DFF77B] to-[#9CE88A] transition-all duration-500 shadow-limeglow"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
            <span>تقدم الجولة الحالية</span>
            <span className="tabular-nums font-semibold text-[#DFF77B]">
              {progressPercent}%
            </span>
          </div>
        </div>

        {/* Optional Coach Notes */}
        {course.notes && (
          <div className="rounded-2xl bg-[#3981A8]/12 border border-[#3981A8]/30 px-3.5 py-2.5 flex items-start gap-2.5">
            <FileText className="w-4 h-4 text-[#7CC4E8] shrink-0 mt-0.5" />
            <p className="text-xs text-[#E4E4E7] leading-relaxed whitespace-pre-line">
              {course.notes}
            </p>
          </div>
        )}
      </GlassCard>

      {/* Workout Days Cards */}
      <div className="space-y-3">
        {days.map((day) => {
          const isCompleted = Boolean(day.is_completed);
          const isNextUp = !isCompleted && day.id === nextUpDayId;
          const uniqueSections = Array.from(
            new Set(
              (day.course_day_exercises || [])
                .map((ex) => ex.section_name_snapshot)
                .filter(Boolean)
            )
          );

          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setSelectedDayId(day.id)}
              className={`w-full text-right glass-card rounded-3xl p-4 transition-all duration-200 active:scale-[0.99] block ${
                isCompleted
                  ? 'border-[#DFF77B]/45 opacity-75 hover:opacity-100'
                  : isNextUp
                  ? 'border-[#DFF77B]/45 ring-1 ring-[#3981A8]/40 shadow-[0_0_28px_rgba(223,247,123,0.11)]'
                  : 'hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {isCompleted ? (
                    <span className="w-11 h-11 rounded-2xl bg-[#DFF77B] text-[#09090B] flex items-center justify-center shrink-0 shadow-limeglow">
                      <CheckCircle2 className="w-5 h-5" />
                    </span>
                  ) : (
                    <GlassIconPill
                      className="w-11 h-11 text-sm font-bold tabular-nums"
                      tone={isNextUp ? 'lime' : 'neutral'}
                    >
                      {day.day_number}
                    </GlassIconPill>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-[#F4F4F5] truncate">
                        {day.title}
                      </h2>
                      {isCompleted && (
                        <GlassBadge variant="lime" className="text-[10px]">
                          مكتمل
                          {day.completed_at
                            ? ` • ${formatArabicDate(day.completed_at)}`
                            : ''}
                        </GlassBadge>
                      )}
                      {isNextUp && (
                        <GlassBadge variant="blue" className="text-[10px]">
                          <Flame className="w-3 h-3 text-[#DFF77B]" />
                          <span>التمرين التالي</span>
                        </GlassBadge>
                      )}
                    </div>

                    {/* Pure Typography Muscle Section Pills */}
                    <div className="flex items-center gap-1.5 flex-wrap mt-2">
                      {uniqueSections.length > 0 ? (
                        uniqueSections.map((sec) => (
                          <span
                            key={sec}
                            className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[#D4D4D8]"
                          >
                            {sec}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[#A1A1AA]">
                          لا توجد تمارين مضافة
                        </span>
                      )}
                      {day.course_day_exercises.length > 0 && (
                        <span className="text-[11px] text-[#A1A1AA] mr-1 tabular-nums">
                          ({day.course_day_exercises.length} تمارين)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <ChevronLeft className="w-5 h-5 text-[#A1A1AA] shrink-0" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Subtle Manual Cycle Reset Button */}
      {doneDays > 0 && (
        <div className="pt-1 flex justify-center">
          <GlassButton
            variant="ghost"
            size="sm"
            onClick={() => setResetDialogOpen(true)}
            className="text-xs text-[#A1A1AA]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة تصفير الجولة يدوياً</span>
          </GlassButton>
        </div>
      )}

      {/* Manual Reset Confirmation Modal */}
      <ConfirmDialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        onConfirm={handleManualReset}
        loading={resetLoading}
        variant="primary"
        title="إعادة تصفير الجولة الحالية"
        description="سيتم إعادة جميع أيام الجولة الحالية إلى غير مكتملة للبدء من اليوم الأول دون تغيير عدد الجولات المكتملة. هل تريد المتابعة؟"
        confirmText="نعم، صفّر الجولة"
      />

      {/* Celebratory Cycle Completion Modal */}
      <GlassModal
        open={celebrationCycles !== null}
        onClose={() => setCelebrationCycles(null)}
        maxWidth="max-w-sm"
      >
        <div className="text-center py-2 space-y-4">
          <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-[#DFF77B]/30 blur-2xl" />
            <div className="relative w-16 h-16 rounded-3xl bg-[#DFF77B] text-[#09090B] flex items-center justify-center shadow-limeglow">
              <Trophy className="w-8 h-8" />
            </div>
          </div>

          <GlassBadge variant="lime" className="mx-auto">
            <Award className="w-3.5 h-3.5" />
            <span>إنجاز جديد</span>
          </GlassBadge>

          <h2 className="text-lg font-bold text-[#F4F4F5] leading-relaxed">
            عاشت إيدك! أتممت الجولة رقم{' '}
            <span className="text-[#DFF77B] tabular-nums">
              {celebrationCycles}
            </span>{' '}
            — تم تصفير الأيام لبداية جولة جديدة
          </h2>

          <GlassButton
            variant="primary"
            size="lg"
            onClick={() => setCelebrationCycles(null)}
            className="w-full mt-2"
          >
            انطلق للجولة الجديدة
          </GlassButton>
        </div>
      </GlassModal>
    </div>
  );
}
