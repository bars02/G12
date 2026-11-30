import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Dumbbell, UtensilsCrossed, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import {
  isCacheStale,
  readMemberCache,
  writeMemberCache,
} from '../../lib/memberCache';
import { GlassIconPill } from '../ui/GlassPrimitives';

function normalizeCourse(data) {
  if (!data) return null;
  const sortedDays = [...(data.course_days || [])]
    .sort((a, b) => a.day_number - b.day_number)
    .map((day) => ({
      ...day,
      course_day_exercises: [...(day.course_day_exercises || [])].sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      ),
    }));
  return { ...data, course_days: sortedDays };
}

export default function MemberShell() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();

  // Instant 0ms hydration from local device cache
  const initialCache = useMemo(
    () => readMemberCache(profile?.id),
    [profile?.id]
  );

  const [course, setCourseState] = useState(() => initialCache?.course ?? null);
  const [diet, setDiet] = useState(() => initialCache?.diet ?? null);
  const [customSchedule, setCustomSchedule] = useState(
    () => initialCache?.customSchedule ?? null
  );
  const [lastSyncedAt, setLastSyncedAt] = useState(
    () => initialCache?.syncedAt ?? null
  );
  const [dataLoading, setDataLoading] = useState(() => !initialCache?.syncedAt);
  const [syncing, setSyncing] = useState(false);
  const [syncVisualState, setSyncVisualState] = useState('idle');

  const syncingRef = useRef(false);
  const clearVisualTimerRef = useRef(null);

  const scheduleResetVisual = useCallback((ms = 2600) => {
    if (clearVisualTimerRef.current) {
      window.clearTimeout(clearVisualTimerRef.current);
    }
    clearVisualTimerRef.current = window.setTimeout(() => {
      setSyncVisualState('idle');
    }, ms);
  }, []);

  useEffect(() => {
    return () => {
      if (clearVisualTimerRef.current) {
        window.clearTimeout(clearVisualTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const cached = readMemberCache(profile?.id);
    setCourseState(cached?.course ?? null);
    setDiet(cached?.diet ?? null);
    setCustomSchedule(cached?.customSchedule ?? null);
    setLastSyncedAt(cached?.syncedAt ?? null);
    setDataLoading(!cached?.syncedAt);
  }, [profile?.id]);

  const setCourse = useCallback(
    (updater) => {
      setCourseState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (profile?.id) {
          writeMemberCache(profile.id, { course: next });
        }
        return next;
      });
    },
    [profile?.id]
  );

  const syncAllMemberData = useCallback(
    async ({ manual = false, silent = false } = {}) => {
      if (!profile?.id || syncingRef.current) return false;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (manual) {
          setSyncVisualState('offline');
          scheduleResetVisual(3200);
          toast.info(
            'أنت غير متصل بالإنترنت — يتم عرض آخر نسخة محفوظة على جهازك.'
          );
        }
        setDataLoading(false);
        return false;
      }

      syncingRef.current = true;
      setSyncing(true);
      if (manual) {
        if (clearVisualTimerRef.current) {
          window.clearTimeout(clearVisualTimerRef.current);
        }
        setSyncVisualState('syncing');
      }
      if (!silent && !lastSyncedAt) setDataLoading(true);

      const startedAt = Date.now();

      try {
        const [courseRes, dietRes, customRes] = await Promise.all([
          supabase
            .from('member_courses')
            .select(
              `
              id, title, notes, updated_at,
              course_days (
                id, day_number, title, is_completed, completed_at,
                course_day_exercises (
                  id, section_id, section_name_snapshot, exercise_id,
                  exercise_name_snapshot, sets_reps, notes, sort_order
                )
              )
            `
            )
            .eq('member_id', profile.id)
            .maybeSingle(),
          supabase
            .from('member_diets')
            .select('id, title, notes, meals, updated_at')
            .eq('member_id', profile.id)
            .maybeSingle(),
          supabase
            .from('member_custom_schedules')
            .select('id, tab_title, notes, sections, is_active, updated_at')
            .eq('member_id', profile.id)
            .maybeSingle(),
        ]);

        if (manual) {
          const elapsed = Date.now() - startedAt;
          if (elapsed < 450) {
            await new Promise((r) => setTimeout(r, 450 - elapsed));
          }
        }

        if (courseRes.error || dietRes.error || customRes.error) {
          if (manual) {
            setSyncVisualState('error');
            scheduleResetVisual(3000);
            toast.error('تعذر جلب التحديثات. تحقق من اتصالك بالإنترنت.');
          }
          return false;
        }

        const nextCourse = normalizeCourse(courseRes.data);
        const nextDiet = dietRes.data || null;
        const nextCustom = customRes.data || null;
        const now = Date.now();

        setCourseState(nextCourse);
        setDiet(nextDiet);
        setCustomSchedule(nextCustom);
        setLastSyncedAt(now);

        writeMemberCache(profile.id, {
          course: nextCourse,
          diet: nextDiet,
          customSchedule: nextCustom,
          syncedAt: now,
        });

        if (manual) {
          await refreshProfile();
          if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            navigator.serviceWorker
              .getRegistration()
              .then((reg) => reg?.update?.())
              .catch(() => {});
          }
          setSyncVisualState('done');
          scheduleResetVisual(2800);
          toast.success('تم تحديث الكورس والأنظمة الغذائية بنجاح');
        }
        return true;
      } catch {
        if (manual) {
          setSyncVisualState('error');
          scheduleResetVisual(3000);
          toast.error('تعذر الاتصال بالخادم حالياً.');
        }
        return false;
      } finally {
        syncingRef.current = false;
        setSyncing(false);
        setDataLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile?.id, lastSyncedAt, refreshProfile, scheduleResetVisual]
  );

  // Auto-sync at most once every 6 hours to protect Supabase Free-Tier bandwidth
  useEffect(() => {
    if (!profile?.id) return;
    const cached = readMemberCache(profile.id);
    if (!cached || isCacheStale(cached.syncedAt)) {
      syncAllMemberData({ silent: Boolean(cached?.syncedAt) });
    } else {
      setDataLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const hasActiveCustomSchedule = useMemo(() => {
    if (!customSchedule) return false;
    return (
      customSchedule.is_active === true &&
      Array.isArray(customSchedule.sections) &&
      customSchedule.sections.length > 0
    );
  }, [customSchedule]);

  const navItems = useMemo(
    () => [
      {
        to: '/app/workout',
        label: 'الكورس',
        Icon: Dumbbell,
      },
      {
        to: '/app/diet',
        label: hasActiveCustomSchedule ? 'الغذاء والمكملات' : 'النظام الغذائي',
        Icon: UtensilsCrossed,
      },
      {
        to: '/app/profile',
        label: 'ملفي',
        Icon: User,
      },
    ],
    [hasActiveCustomSchedule]
  );

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Clean focused tab content (Greeting, Manual Sync, and Install live inside "ملفي") */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 safe-pt pb-[calc(6.75rem+env(safe-area-inset-bottom,0px))] space-y-4">
        <Outlet
          context={{
            course,
            setCourse,
            diet,
            customSchedule,
            hasActiveCustomSchedule,
            dataLoading,
            syncing,
            syncVisualState,
            lastSyncedAt,
            syncAllMemberData,
          }}
        />
      </main>

      {/* Floating Glassmorphic Bottom Navigation Bar */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed bottom-4 inset-x-4 z-50 max-w-md mx-auto"
        style={{
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div className="glass-nav rounded-3xl p-1.5 grid grid-cols-3 gap-1">
          {navItems.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-2xl transition-colors duration-150 min-h-[56px] ${
                  isActive
                    ? 'bg-[#DFF77B]/12 text-[#DFF77B]'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.04]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <GlassIconPill
                    active={isActive}
                    className="w-8 h-8 rounded-xl"
                  >
                    <Icon className="w-4 h-4" />
                  </GlassIconPill>
                  <span className="text-[11px] font-semibold truncate max-w-full px-0.5">
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
