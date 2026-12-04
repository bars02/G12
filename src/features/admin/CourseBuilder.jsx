import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Save,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Search,
  Dumbbell,
  Check,
  Copy,
  Pencil,
  Calendar,
  Archive,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import { notifyMember } from '../../lib/notify';
import {
  SETS_REPS_PRESETS,
  getDefaultDayTitle,
  groupExercisesBySection,
} from '../../lib/constants';
import {
  COURSE_DURATION_PRESETS,
  addDaysToIsoDate,
  formatDaysArabic,
  formatIsoDateShort,
  getCourseDurationStatus,
  getTodayIsoDate,
} from '../../lib/courseDates';
import {
  ConfirmDialog,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassInput,
  GlassModal,
  GlassTextarea,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

let tempIdCounter = 0;
const makeTempId = (prefix) => `${prefix}_${Date.now()}_${++tempIdCounter}`;

export default function CourseBuilder({
  member,
  pendingCloneArchive = null,
  onCloneConsumed,
  onArchiveChanged,
}) {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [deletingCourse, setDeletingCourse] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);

  // Course state
  const [courseId, setCourseId] = useState(null);
  const [courseTitle, setCourseTitle] = useState('الكورس التدريبي');
  const [courseNotes, setCourseNotes] = useState('');
  const [startDate, setStartDate] = useState(() => getTodayIsoDate());
  const [durationDays, setDurationDays] = useState(''); // '' = open-ended, or numeric string e.g. '45'
  const [days, setDays] = useState([]);
  const [removedDayIds, setRemovedDayIds] = useState([]);
  const [selectedDayId, setSelectedDayId] = useState(null);
  const [dayToDelete, setDayToDelete] = useState(null);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [deleteCourseDialogOpen, setDeleteCourseDialogOpen] = useState(false);

  // Inline custom exercise quick-add inside active day
  const [customSecName, setCustomSecName] = useState('');
  const [customExName, setCustomExName] = useState('');
  const [customSetsReps, setCustomSetsReps] = useState('4 × 12');

  // Master Library state (Left Picker Pane)
  const [sections, setSections] = useState([]);
  const [libraryExercises, setLibraryExercises] = useState([]);
  const [pickerSectionId, setPickerSectionId] = useState('all');
  const [pickerSearch, setPickerSearch] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    const [courseRes, secRes, exRes] = await Promise.all([
      supabase
        .from('member_courses')
        .select(
          `
          *,
          course_days (
            id, day_number, title, is_completed, completed_at,
            course_day_exercises (
              id, section_id, section_name_snapshot, exercise_id,
              exercise_name_snapshot, sets_reps, notes, sort_order
            )
          )
        `
        )
        .eq('member_id', member.id)
        .maybeSingle(),
      supabase
        .from('muscle_sections')
        .select('*')
        .order('sort_order', { ascending: true }),
      supabase
        .from('exercises')
        .select('*')
        .order('sort_order', { ascending: true }),
    ]);

    if (courseRes.error || secRes.error || exRes.error) {
      toast.error('تعذر تحميل بيانات الكورس ومكتبة التمارين.');
      setLoading(false);
      return;
    }

    const secs = secRes.data || [];
    setSections(secs);
    setLibraryExercises(exRes.data || []);
    if (secs[0] && !customSecName) {
      setCustomSecName(secs[0].name);
    }

    if (courseRes.data) {
      const sortedDays = [...(courseRes.data.course_days || [])]
        .sort((a, b) => a.day_number - b.day_number)
        .map((d) => ({
          id: d.id,
          isNew: false,
          day_number: d.day_number,
          title: d.title,
          is_completed: d.is_completed,
          completed_at: d.completed_at,
          exercises: [...(d.course_day_exercises || [])]
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
            .map((ex) => ({
              localId: ex.id,
              section_id: ex.section_id,
              section_name_snapshot: ex.section_name_snapshot,
              exercise_id: ex.exercise_id,
              exercise_name_snapshot: ex.exercise_name_snapshot,
              sets_reps: ex.sets_reps || '4 × 12',
              notes: ex.notes || '',
            })),
        }));

      setCourseId(courseRes.data.id);
      setCourseTitle(courseRes.data.title || 'الكورس التدريبي');
      setCourseNotes(courseRes.data.notes || '');
      setStartDate(
        courseRes.data.start_date
          ? String(courseRes.data.start_date).slice(0, 10)
          : getTodayIsoDate()
      );
      setDurationDays(
        courseRes.data.duration_days !== null &&
          courseRes.data.duration_days !== undefined
          ? String(courseRes.data.duration_days)
          : ''
      );
      setDays(sortedDays);
      setSelectedDayId((prev) =>
        prev && sortedDays.some((d) => d.id === prev)
          ? prev
          : sortedDays[0]?.id || null
      );
    } else {
      const initialDayId = makeTempId('day');
      setCourseId(null);
      setCourseTitle('الكورس التدريبي');
      setCourseNotes('');
      setStartDate(getTodayIsoDate());
      setDurationDays('');
      setDays([
        {
          id: initialDayId,
          isNew: true,
          day_number: 1,
          title: getDefaultDayTitle(1),
          is_completed: false,
          completed_at: null,
          exercises: [],
        },
      ]);
      setSelectedDayId(initialDayId);
    }

    setRemovedDayIds([]);
    setDirty(false);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Apply cloned archived course into editor draft when coach clicks "نسخ ككورس جديد"
  useEffect(() => {
    if (!pendingCloneArchive || loading) return;
    const rawDays = Array.isArray(pendingCloneArchive.days_snapshot)
      ? pendingCloneArchive.days_snapshot
      : [];
    const clonedDays =
      rawDays.length > 0
        ? rawDays.map((d, idx) => ({
            id: makeTempId('day'),
            isNew: true,
            day_number: idx + 1,
            title: d.title || getDefaultDayTitle(idx + 1),
            is_completed: false,
            completed_at: null,
            exercises: (d.exercises || []).map((ex) => ({
              localId: makeTempId('ex'),
              section_id: ex.section_id || null,
              section_name_snapshot: ex.section_name_snapshot || 'عام',
              exercise_id: ex.exercise_id || null,
              exercise_name_snapshot: ex.exercise_name_snapshot || '',
              sets_reps: ex.sets_reps || '4 × 12',
              notes: ex.notes || '',
            })),
          }))
        : [
            {
              id: makeTempId('day'),
              isNew: true,
              day_number: 1,
              title: getDefaultDayTitle(1),
              is_completed: false,
              completed_at: null,
              exercises: [],
            },
          ];

    setCourseTitle(pendingCloneArchive.title || 'الكورس التدريبي');
    setCourseNotes(pendingCloneArchive.notes || '');
    setStartDate(getTodayIsoDate());
    setDurationDays(
      pendingCloneArchive.duration_days
        ? String(pendingCloneArchive.duration_days)
        : ''
    );
    setDays(clonedDays);
    setSelectedDayId(clonedDays[0]?.id || null);
    setDirty(true);
    toast.info('تم نسخ الكورس المؤرشف كمسودة — راجعه ثم اضغط «حفظ التعديلات»');
    onCloneConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCloneArchive, loading]);

  const parsedDurationDays = useMemo(() => {
    const trimmed = String(durationDays).trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    if (!Number.isInteger(n) || n < 1 || n > 365) return NaN;
    return n;
  }, [durationDays]);

  const computedEndDate = useMemo(() => {
    if (!parsedDurationDays || Number.isNaN(parsedDurationDays)) return null;
    return addDaysToIsoDate(startDate || getTodayIsoDate(), parsedDurationDays);
  }, [startDate, parsedDurationDays]);

  const liveDurationStatus = useMemo(
    () =>
      getCourseDurationStatus({
        start_date: startDate || null,
        duration_days:
          parsedDurationDays && !Number.isNaN(parsedDurationDays)
            ? parsedDurationDays
            : null,
        end_date: computedEndDate,
      }),
    [startDate, parsedDurationDays, computedEndDate]
  );

  const sectionNameById = useMemo(() => {
    const map = {};
    sections.forEach((s) => {
      map[s.id] = s.name;
    });
    return map;
  }, [sections]);

  const selectedDay = useMemo(
    () => days.find((d) => d.id === selectedDayId) || null,
    [days, selectedDayId]
  );

  const groupedDayExercises = useMemo(() => {
    if (!selectedDay) return [];
    const normalized = selectedDay.exercises.map((ex, idx) => ({
      ...ex,
      sort_order: idx,
    }));
    return groupExercisesBySection(normalized);
  }, [selectedDay]);

  const addedCountsInDay = useMemo(() => {
    const map = {};
    (selectedDay?.exercises || []).forEach((ex) => {
      if (ex.exercise_id) {
        map[ex.exercise_id] = (map[ex.exercise_id] || 0) + 1;
      }
    });
    return map;
  }, [selectedDay]);

  const filteredLibraryExercises = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return libraryExercises.filter((ex) => {
      if (pickerSectionId !== 'all' && ex.section_id !== pickerSectionId) {
        return false;
      }
      if (!q) return true;
      const secName = (sectionNameById[ex.section_id] || '').toLowerCase();
      return (
        ex.name.toLowerCase().includes(q) ||
        secName.includes(q) ||
        (ex.default_note || '').toLowerCase().includes(q)
      );
    });
  }, [libraryExercises, pickerSectionId, pickerSearch, sectionNameById]);

  const handleAddDay = () => {
    const nextNumber = days.length + 1;
    const newDay = {
      id: makeTempId('day'),
      isNew: true,
      day_number: nextNumber,
      title: getDefaultDayTitle(nextNumber),
      is_completed: false,
      completed_at: null,
      exercises: [],
    };
    setDays((prev) => [...prev, newDay]);
    setSelectedDayId(newDay.id);
    setDirty(true);
  };

  const handleDuplicateSelectedDay = () => {
    if (!selectedDay) return;
    const nextNumber = days.length + 1;
    const clonedDay = {
      id: makeTempId('day'),
      isNew: true,
      day_number: nextNumber,
      title: getDefaultDayTitle(nextNumber),
      is_completed: false,
      completed_at: null,
      exercises: selectedDay.exercises.map((ex) => ({
        ...ex,
        localId: makeTempId('ex'),
      })),
    };
    setDays((prev) => [...prev, clonedDay]);
    setSelectedDayId(clonedDay.id);
    setDirty(true);
    toast.info(`تم نسخ تمارين ${selectedDay.title} إلى ${clonedDay.title}`);
  };

  const handleDeleteDayConfirmed = () => {
    if (!dayToDelete) return;
    if (!dayToDelete.isNew) {
      setRemovedDayIds((prev) => [...prev, dayToDelete.id]);
    }
    const remaining = days
      .filter((d) => d.id !== dayToDelete.id)
      .map((d, idx) => ({ ...d, day_number: idx + 1 }));
    setDays(remaining);
    if (selectedDayId === dayToDelete.id) {
      setSelectedDayId(remaining[0]?.id || null);
    }
    setDayToDelete(null);
    setDirty(true);
  };

  const updateSelectedDay = (updater) => {
    if (!selectedDayId) return;
    setDays((prev) =>
      prev.map((d) => (d.id === selectedDayId ? updater(d) : d))
    );
    setDirty(true);
  };

  const handleAppendLibraryExercise = (libEx) => {
    if (!selectedDay) {
      toast.info('أنشئ أو اختر يوماً أولاً لإضافة التمارين.');
      return;
    }

    const sectionName = sectionNameById[libEx.section_id] || 'عام';
    const newEntry = {
      localId: makeTempId('ex'),
      section_id: libEx.section_id,
      section_name_snapshot: sectionName,
      exercise_id: libEx.id,
      exercise_name_snapshot: libEx.name,
      sets_reps: '4 × 12',
      notes: libEx.default_note || '',
    };

    updateSelectedDay((day) => ({
      ...day,
      exercises: [...day.exercises, newEntry],
    }));
  };

  const handleAddCustomExerciseToDay = (e) => {
    e.preventDefault();
    if (!selectedDay) return;
    const exName = customExName.trim();
    if (!exName) return;

    const secName = customSecName.trim() || sections[0]?.name || 'تمارين عامة';
    const matchedSection = sections.find((s) => s.name === secName);

    const newEntry = {
      localId: makeTempId('ex'),
      section_id: matchedSection?.id || null,
      section_name_snapshot: secName,
      exercise_id: null,
      exercise_name_snapshot: exName,
      sets_reps: customSetsReps.trim() || '4 × 12',
      notes: '',
    };

    updateSelectedDay((day) => ({
      ...day,
      exercises: [...day.exercises, newEntry],
    }));
    setCustomExName('');
  };

  const handleUpdateExerciseField = (localId, field, value) => {
    updateSelectedDay((day) => ({
      ...day,
      exercises: day.exercises.map((ex) =>
        ex.localId === localId ? { ...ex, [field]: value } : ex
      ),
    }));
  };

  const handleRemoveExercise = (localId) => {
    updateSelectedDay((day) => ({
      ...day,
      exercises: day.exercises.filter((ex) => ex.localId !== localId),
    }));
  };

  const handleMoveExerciseWithinSection = (localId, sectionName, direction) => {
    updateSelectedDay((day) => {
      const list = [...day.exercises];
      const sectionIndices = list
        .map((ex, idx) =>
          (ex.section_name_snapshot || '').trim() === sectionName ? idx : -1
        )
        .filter((idx) => idx !== -1);

      const posInSection = sectionIndices.findIndex(
        (idx) => list[idx].localId === localId
      );
      if (posInSection === -1) return day;

      const swapPos = posInSection + direction;
      if (swapPos < 0 || swapPos >= sectionIndices.length) return day;

      const idxA = sectionIndices[posInSection];
      const idxB = sectionIndices[swapPos];
      [list[idxA], list[idxB]] = [list[idxB], list[idxA]];

      return { ...day, exercises: list };
    });
  };

  const handleSaveCourse = async () => {
    if (Number.isNaN(parsedDurationDays)) {
      toast.error('يرجى إدخال مدة كورس صحيحة بين 1 و 365 يوماً أو تركها مفتوحة.');
      return;
    }

    setSaving(true);
    try {
      const cleanCourseTitle = courseTitle.trim() || 'الكورس التدريبي';
      const cleanCourseNotes = courseNotes.trim();
      const effectiveStartDate = parsedDurationDays
        ? startDate || getTodayIsoDate()
        : startDate || null;
      const effectiveEndDate = parsedDurationDays
        ? addDaysToIsoDate(effectiveStartDate, parsedDurationDays)
        : null;

      // Prepare atomic JSONB payload for save_member_course RPC
      const daysPayload = days.map((day, idx) => ({
        id: day.isNew ? null : day.id,
        title: day.title.trim() || getDefaultDayTitle(idx + 1),
        exercises: day.exercises
          .filter((ex) => (ex.exercise_name_snapshot || '').trim())
          .map((ex) => ({
            section_id: ex.section_id || null,
            section_name_snapshot:
              (ex.section_name_snapshot || 'عام').trim() || 'عام',
            exercise_id: ex.exercise_id || null,
            exercise_name_snapshot: ex.exercise_name_snapshot.trim(),
            sets_reps: (ex.sets_reps || '4 × 12').trim() || '4 × 12',
            notes: (ex.notes || '').trim(),
          })),
      }));

      // Try atomic PostgreSQL RPC v3 (with duration fields) first
      let { data: rpcResult, error: rpcErr } = await supabase.rpc(
        'save_member_course',
        {
          p_member_id: member.id,
          p_title: cleanCourseTitle,
          p_notes: cleanCourseNotes,
          p_days: daysPayload,
          p_start_date: effectiveStartDate,
          p_duration_days: parsedDurationDays,
        }
      );

      // Graceful backwards fallback if v3 SQL hasn't been executed yet (tries v2 4-arg RPC)
      if (
        rpcErr &&
        (rpcErr.code === 'PGRST202' ||
          (rpcErr.message || '').toLowerCase().includes('save_member_course'))
      ) {
        const legacyRpc = await supabase.rpc('save_member_course', {
          p_member_id: member.id,
          p_title: cleanCourseTitle,
          p_notes: cleanCourseNotes,
          p_days: daysPayload,
        });
        rpcResult = legacyRpc.data;
        rpcErr = legacyRpc.error;
        if (!rpcErr && parsedDurationDays) {
          toast.info(
            'تم حفظ التمارين — شغّل upgrade_v3_auth_duration_archive.sql لحفظ مدة الكورس في قاعدة البيانات.'
          );
        }
      }

      let activeCourseId = rpcResult?.course_id || courseId;

      if (rpcErr) {
        const isMissingRpc =
          rpcErr.code === 'PGRST202' ||
          (rpcErr.message || '').toLowerCase().includes('save_member_course');

        if (!isMissingRpc) {
          throw rpcErr;
        }

        // Direct fallback if neither v2 nor v3 RPC exists
        const { data: courseRow, error: courseErr } = await supabase
          .from('member_courses')
          .upsert(
            {
              member_id: member.id,
              title: cleanCourseTitle,
              notes: cleanCourseNotes,
            },
            { onConflict: 'member_id' }
          )
          .select('id')
          .single();

        if (courseErr) throw courseErr;
        activeCourseId = courseRow.id;

        if (removedDayIds.length > 0) {
          const { error: delErr } = await supabase
            .from('course_days')
            .delete()
            .in('id', removedDayIds);
          if (delErr) throw delErr;
        }

        for (let i = 0; i < days.length; i += 1) {
          const day = days[i];
          const dayNumber = i + 1;
          const cleanTitle = day.title.trim() || getDefaultDayTitle(dayNumber);
          let realDayId = day.id;

          if (day.isNew) {
            const { data: insertedDay, error: insDayErr } = await supabase
              .from('course_days')
              .insert({
                course_id: activeCourseId,
                day_number: dayNumber,
                title: cleanTitle,
              })
              .select('id')
              .single();
            if (insDayErr) throw insDayErr;
            realDayId = insertedDay.id;
          } else {
            const { error: updDayErr } = await supabase
              .from('course_days')
              .update({ day_number: dayNumber, title: cleanTitle })
              .eq('id', realDayId);
            if (updDayErr) throw updDayErr;
          }

          const { error: delExErr } = await supabase
            .from('course_day_exercises')
            .delete()
            .eq('day_id', realDayId);
          if (delExErr) throw delExErr;

          const rowsToInsert = daysPayload[i].exercises.map((ex, exIdx) => ({
            day_id: realDayId,
            ...ex,
            sort_order: exIdx,
          }));

          if (rowsToInsert.length > 0) {
            const { error: insExErr } = await supabase
              .from('course_day_exercises')
              .insert(rowsToInsert);
            if (insExErr) throw insExErr;
          }
        }
      }

      setCourseId(activeCourseId);
      setLastSavedAt(new Date());
      toast.success('تم حفظ الكورس التدريبي وتحديثه مباشرة للمشترك');
      notifyMember(member.id, {
        title: 'تم تحديث كورسك التدريبي في G12',
        body: parsedDurationDays
          ? `${cleanCourseTitle} (${days.length} أيام • ${formatDaysArabic(parsedDurationDays)})`
          : `${cleanCourseTitle} (${days.length} أيام)`,
        url: '/app/workout',
      });
      await loadData();
      onArchiveChanged?.();
    } catch (err) {
      toast.error(err?.message || 'تعذر حفظ الكورس التدريبي.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveCourse = async (clearActive) => {
    if (!courseId) return;
    setArchiving(true);
    try {
      const { error } = await supabase.rpc('archive_member_course', {
        p_member_id: member.id,
        p_clear_active: clearActive,
      });

      if (error) {
        if (
          error.code === 'PGRST202' ||
          (error.message || '').toLowerCase().includes('archive_member_course')
        ) {
          throw new Error(
            'شغّل ملف supabase/upgrade_v3_auth_duration_archive.sql في Supabase أولاً لتفعيل الأرشفة.'
          );
        }
        throw error;
      }

      setArchiveModalOpen(false);
      onArchiveChanged?.();

      if (clearActive) {
        toast.success(
          'تمت أرشفة الكورس السابق بنجاح — يمكنك الآن بناء الكورس الجديد'
        );
        await loadData();
      } else {
        setStartDate(getTodayIsoDate());
        setDirty(true);
        toast.success(
          'تم حفظ نسخة في الأرشيف وتحديث تاريخ البداية لليوم — عدّل الكورس واضغط حفظ'
        );
      }
    } catch (err) {
      toast.error(err?.message || 'تعذر أرشفة الكورس.');
    } finally {
      setArchiving(false);
    }
  };

  const handleDeleteCourseConfirmed = async () => {
    setDeletingCourse(true);
    try {
      const { error: rpcErr } = await supabase.rpc('delete_member_course', {
        p_member_id: member.id,
      });

      if (rpcErr) {
        const isMissing =
          rpcErr.code === 'PGRST202' ||
          (rpcErr.message || '').toLowerCase().includes('delete_member_course');
        if (!isMissing) throw rpcErr;

        const { error: delErr } = await supabase
          .from('member_courses')
          .delete()
          .eq('member_id', member.id);
        if (delErr) throw delErr;
      }

      setDeleteCourseDialogOpen(false);
      toast.success('تم حذف كورس المشترك نهائياً');
      onArchiveChanged?.();
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'تعذر حذف الكورس.');
    } finally {
      setDeletingCourse(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Skeleton className="lg:col-span-7 h-96 rounded-3xl" />
          <Skeleton className="lg:col-span-5 h-96 rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Course Meta & Save Strip */}
      <GlassCard className="p-4 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <GlassInput
              label="عنوان الكورس التدريبي"
              value={courseTitle}
              onChange={(e) => {
                setCourseTitle(e.target.value);
                setDirty(true);
              }}
              placeholder="مثال: كورس تضخيم 4 أيام"
            />
            <GlassTextarea
              label="ملاحظات عامة للكورس"
              rows={1}
              value={courseNotes}
              onChange={(e) => {
                setCourseNotes(e.target.value);
                setDirty(true);
              }}
              placeholder="مثال: راحة 60-90 ثانية بين الجولات..."
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {dirty ? (
              <GlassBadge variant="amber">تعديلات غير محفوظة</GlassBadge>
            ) : lastSavedAt || courseId ? (
              <GlassBadge variant="lime">
                <Check className="w-3.5 h-3.5" />
                <span>محفوظ</span>
              </GlassBadge>
            ) : null}

            {courseId && (
              <>
                <GlassButton
                  variant="blue"
                  size="md"
                  onClick={() => setArchiveModalOpen(true)}
                  title="أرشفة الكورس الحالي وتجديده"
                >
                  <Archive className="w-4 h-4" />
                  <span>أرشفة وتجديد</span>
                </GlassButton>

                <GlassButton
                  variant="danger"
                  size="md"
                  onClick={() => setDeleteCourseDialogOpen(true)}
                  title="حذف الكورس نهائياً بدون أرشفة"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف الكورس</span>
                </GlassButton>
              </>
            )}

            <GlassButton
              variant="primary"
              size="md"
              loading={saving}
              onClick={handleSaveCourse}
            >
              <Save className="w-4 h-4" />
              <span>حفظ التعديلات</span>
            </GlassButton>
          </div>
        </div>

        {/* Course Duration & Auto-Calculated Date Range Strip */}
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F4F4F5] ml-1">
                <Calendar className="w-4 h-4 text-[#DFF77B]" />
                <span>مدة الكورس:</span>
              </span>

              {COURSE_DURATION_PRESETS.map((preset) => {
                const isSelected =
                  preset.days === null
                    ? String(durationDays).trim() === ''
                    : Number(durationDays) === preset.days;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setDurationDays(preset.days === null ? '' : String(preset.days));
                      if (preset.days !== null && !startDate) {
                        setStartDate(getTodayIsoDate());
                      }
                      setDirty(true);
                    }}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold border transition-all tabular-nums ${
                      isSelected
                        ? 'bg-[#DFF77B]/18 border-[#DFF77B]/50 text-[#DFF77B]'
                        : 'bg-white/[0.04] border-white/10 text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="course_duration_days"
                  className="text-[11px] text-[#A1A1AA] shrink-0"
                >
                  أيام مخصصة:
                </label>
                <input
                  id="course_duration_days"
                  type="number"
                  min="1"
                  max="365"
                  inputMode="numeric"
                  dir="ltr"
                  placeholder="مفتوح"
                  value={durationDays}
                  onChange={(e) => {
                    setDurationDays(e.target.value);
                    if (e.target.value && !startDate) {
                      setStartDate(getTodayIsoDate());
                    }
                    setDirty(true);
                  }}
                  className="glass-input w-20 min-h-[38px] rounded-xl px-2.5 text-xs text-center tabular-nums"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="course_start_date"
                  className="text-[11px] text-[#A1A1AA] shrink-0"
                >
                  تاريخ البدء:
                </label>
                <input
                  id="course_start_date"
                  type="date"
                  dir="ltr"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDirty(true);
                  }}
                  className="glass-input min-h-[38px] rounded-xl px-2.5 text-xs tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-white/[0.06] text-xs">
            <span className="text-[#D4D4D8] tabular-nums">
              {parsedDurationDays && !Number.isNaN(parsedDurationDays) && computedEndDate ? (
                <>
                  الفترة المحسوبة تلقائياً:{' '}
                  <strong className="text-[#F4F4F5]">
                    {formatIsoDateShort(startDate || getTodayIsoDate())} ←{' '}
                    {formatIsoDateShort(computedEndDate)}
                  </strong>{' '}
                  ({formatDaysArabic(parsedDurationDays)})
                </>
              ) : (
                'الكورس بمدة مفتوحة بدون تاريخ انتهاء محدد'
              )}
            </span>

            <GlassBadge
              variant={liveDurationStatus.badgeVariant}
              className="tabular-nums text-[11px]"
            >
              {liveDurationStatus.label}
            </GlassBadge>
          </div>
        </div>

        {/* Dynamic Day Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar pt-1 border-t border-white/[0.07]">
          {days.map((day) => {
            const active = day.id === selectedDayId;
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => setSelectedDayId(day.id)}
                className={`min-h-[44px] px-4 py-2 rounded-2xl text-sm font-semibold border transition-all flex items-center gap-2 shrink-0 ${
                  active
                    ? 'bg-[#DFF77B]/16 border-[#DFF77B]/50 text-[#DFF77B]'
                    : 'bg-white/[0.04] border-white/10 text-[#A1A1AA] hover:text-white'
                }`}
              >
                {day.is_completed && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#DFF77B]" />
                )}
                <span>{day.title}</span>
                <span className="text-[11px] opacity-75 tabular-nums">
                  ({day.exercises.length})
                </span>
              </button>
            );
          })}

          <GlassButton
            variant="blue"
            size="md"
            onClick={handleAddDay}
            className="shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة يوم جديد</span>
          </GlassButton>
        </div>
      </GlassCard>

      {/* iPad Split-Pane Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Right Pane (RTL start): Selected Day's Program */}
        <GlassCard elevated className="lg:col-span-7 p-4 md:p-5 space-y-4">
          {!selectedDay ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-sm text-[#A1A1AA]">
                لا توجد أيام في الكورس حالياً.
              </p>
              <GlassButton variant="primary" onClick={handleAddDay}>
                <Plus className="w-4 h-4" />
                <span>إضافة اليوم الأول</span>
              </GlassButton>
            </div>
          ) : (
            <>
              {/* Day Title Editor + Duplicate + Delete */}
              <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-white/[0.08]">
                <span className="w-10 h-10 rounded-2xl glass-icon-pill text-sm font-bold text-[#DFF77B] flex items-center justify-center tabular-nums shrink-0">
                  {selectedDay.day_number}
                </span>
                <input
                  type="text"
                  value={selectedDay.title}
                  onChange={(e) =>
                    updateSelectedDay((d) => ({ ...d, title: e.target.value }))
                  }
                  className="glass-input flex-1 min-w-[150px] min-h-[44px] rounded-2xl px-3.5 text-sm font-bold"
                  placeholder="عنوان اليوم..."
                />
                {selectedDay.is_completed && (
                  <GlassBadge variant="lime">أنجزه المشترك ✓</GlassBadge>
                )}
                <GlassButton
                  variant="glass"
                  size="sm"
                  onClick={handleDuplicateSelectedDay}
                  title="نسخ هذا اليوم"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ</span>
                </GlassButton>
                <GlassButton
                  variant="danger"
                  size="sm"
                  onClick={() => setDayToDelete(selectedDay)}
                  aria-label="حذف اليوم"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف</span>
                </GlassButton>
              </div>

              {/* Quick Inline Custom Exercise Form */}
              <form
                onSubmit={handleAddCustomExerciseToDay}
                className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <select
                  value={customSecName}
                  onChange={(e) => setCustomSecName(e.target.value)}
                  className="glass-input min-h-[40px] rounded-xl px-3 text-xs bg-[#141418] sm:w-28"
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                  {sections.length === 0 && (
                    <option value="تمارين عامة">تمارين عامة</option>
                  )}
                </select>
                <input
                  type="text"
                  value={customExName}
                  onChange={(e) => setCustomExName(e.target.value)}
                  placeholder="أو اكتب تمريناً مخصصاً سريعاً لهذا اليوم..."
                  className="glass-input flex-1 min-h-[40px] rounded-xl px-3 text-xs"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={customSetsReps}
                  onChange={(e) => setCustomSetsReps(e.target.value)}
                  placeholder="4 × 12"
                  className="glass-input sm:w-24 min-h-[40px] rounded-xl px-2.5 text-xs text-center tabular-nums"
                />
                <GlassButton
                  type="submit"
                  variant="glass"
                  size="sm"
                  disabled={!customExName.trim()}
                  className="border-[#DFF77B]/30 text-[#DFF77B] shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </GlassButton>
              </form>

              {/* Grouped Exercises inside Selected Day (Every field editable inline) */}
              {groupedDayExercises.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 py-12 px-4 text-center space-y-2">
                  <Dumbbell className="w-7 h-7 text-[#A1A1AA] mx-auto" />
                  <p className="text-sm font-semibold text-[#F4F4F5]">
                    هذا اليوم فارغ حالياً
                  </p>
                  <p className="text-xs text-[#A1A1AA]">
                    اضغط على زر{' '}
                    <span className="text-[#DFF77B] font-bold">+</span> بجانب أي
                    تمرين من المكتبة أو اكتب تمريناً مخصصاً أعلاه.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedDayExercises.map((group) => (
                    <div key={group.sectionName} className="space-y-2.5">
                      <div className="flex items-center justify-between px-1">
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-[#DFF77B]/25 text-xs font-bold text-[#DFF77B]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#DFF77B]" />
                          <span>{group.sectionName}</span>
                        </span>
                        <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                          {group.items.length} تمارين
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {group.items.map((ex, itemIdx) => (
                          <div
                            key={ex.localId}
                            className="rounded-2xl bg-white/[0.035] border border-white/[0.09] p-3.5 space-y-3"
                          >
                            {/* Editable Exercise Name Row */}
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#A1A1AA] tabular-nums shrink-0">
                                {itemIdx + 1}.
                              </span>
                              <div className="relative flex-1 min-w-0">
                                <input
                                  type="text"
                                  value={ex.exercise_name_snapshot}
                                  onChange={(e) =>
                                    handleUpdateExerciseField(
                                      ex.localId,
                                      'exercise_name_snapshot',
                                      e.target.value
                                    )
                                  }
                                  aria-label="اسم التمرين"
                                  className="glass-input w-full min-h-[40px] rounded-xl pr-3 pl-8 text-sm font-bold text-[#F4F4F5]"
                                />
                                <Pencil className="w-3.5 h-3.5 text-[#A1A1AA]/60 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={itemIdx === 0}
                                  onClick={() =>
                                    handleMoveExerciseWithinSection(
                                      ex.localId,
                                      group.sectionName,
                                      -1
                                    )
                                  }
                                  className="w-9 h-9 rounded-xl bg-white/[0.05] text-zinc-300 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                                  aria-label="تحريك للأعلى"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={itemIdx === group.items.length - 1}
                                  onClick={() =>
                                    handleMoveExerciseWithinSection(
                                      ex.localId,
                                      group.sectionName,
                                      1
                                    )
                                  }
                                  className="w-9 h-9 rounded-xl bg-white/[0.05] text-zinc-300 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                                  aria-label="تحريك للأسفل"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveExercise(ex.localId)
                                  }
                                  className="w-9 h-9 rounded-xl bg-[#EF4444]/10 text-[#FCA5A5] hover:bg-[#EF4444]/20 flex items-center justify-center"
                                  aria-label="حذف التمرين"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Sets & Reps + Note Inputs */}
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                              <div className="sm:col-span-5">
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={ex.sets_reps}
                                  onChange={(e) =>
                                    handleUpdateExerciseField(
                                      ex.localId,
                                      'sets_reps',
                                      e.target.value
                                    )
                                  }
                                  placeholder="4 × 12"
                                  className="glass-input w-full min-h-[42px] rounded-xl px-3 text-sm font-semibold text-center tabular-nums"
                                />
                              </div>
                              <div className="sm:col-span-7">
                                <input
                                  type="text"
                                  value={ex.notes}
                                  onChange={(e) =>
                                    handleUpdateExerciseField(
                                      ex.localId,
                                      'notes',
                                      e.target.value
                                    )
                                  }
                                  placeholder="ملاحظة (مثلاً: قبضة واسعة / نزول بطيء)..."
                                  className="glass-input w-full min-h-[42px] rounded-xl px-3 text-xs"
                                />
                              </div>
                            </div>

                            {/* Quick-tap iPad Preset Chips */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {SETS_REPS_PRESETS.map((preset) => {
                                const activePreset = ex.sets_reps === preset;
                                return (
                                  <button
                                    key={preset}
                                    type="button"
                                    dir="ltr"
                                    onClick={() =>
                                      handleUpdateExerciseField(
                                        ex.localId,
                                        'sets_reps',
                                        preset
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums border transition-all ${
                                      activePreset
                                        ? 'bg-[#DFF77B]/20 border-[#DFF77B]/45 text-[#DFF77B]'
                                        : 'bg-white/[0.03] border-white/10 text-[#A1A1AA] hover:text-white'
                                    }`}
                                  >
                                    {preset}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </GlassCard>

        {/* Left Pane: Quick Exercise Picker from Master Library */}
        <GlassCard className="lg:col-span-5 p-4 space-y-3.5 lg:sticky lg:top-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#F4F4F5]">
              اختيار سريع من المكتبة
            </h3>
            <GlassBadge variant="blue" className="tabular-nums">
              {filteredLibraryExercises.length} تمرين
            </GlassBadge>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="ابحث عن تمرين أو عضلة..."
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              className="glass-input w-full min-h-[44px] rounded-2xl pr-10 pl-3.5 text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setPickerSectionId('all')}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all shrink-0 ${
                pickerSectionId === 'all'
                  ? 'bg-[#DFF77B]/18 border-[#DFF77B]/45 text-[#DFF77B]'
                  : 'bg-white/[0.04] border-white/10 text-[#A1A1AA] hover:text-white'
              }`}
            >
              الكل
            </button>
            {sections.map((sec) => {
              const active = pickerSectionId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setPickerSectionId(sec.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all shrink-0 ${
                    active
                      ? 'bg-[#DFF77B]/18 border-[#DFF77B]/45 text-[#DFF77B]'
                      : 'bg-white/[0.04] border-white/10 text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {sec.name}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 max-h-[58vh] overflow-y-auto pl-1">
            {filteredLibraryExercises.length === 0 ? (
              <div className="text-center py-8 px-3 text-xs text-[#A1A1AA] leading-relaxed">
                {libraryExercises.length === 0
                  ? 'مكتبة التمارين فارغة حالياً. شغّل ملف التمارين الجاهز أو أضفها من قسم "مكتبة التمارين".'
                  : 'لا توجد تمارين مطابقة للبحث في هذا القسم.'}
              </div>
            ) : (
              filteredLibraryExercises.map((ex) => {
                const countInDay = addedCountsInDay[ex.id] || 0;
                return (
                  <div
                    key={ex.id}
                    className="rounded-2xl bg-white/[0.03] border border-white/[0.07] hover:border-white/15 p-3 flex items-center justify-between gap-2.5 transition-all"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#F4F4F5] truncate">
                        {ex.name}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[#A1A1AA]">
                          {sectionNameById[ex.section_id] || 'عام'}
                        </span>
                        {countInDay > 0 && (
                          <span className="text-[11px] text-[#DFF77B] font-semibold tabular-nums">
                            مضاف ({countInDay})
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAppendLibraryExercise(ex)}
                      disabled={!selectedDay}
                      className="w-11 h-11 rounded-2xl bg-[#DFF77B] text-[#09090B] hover:bg-[#e7fb95] active:scale-95 disabled:opacity-40 flex items-center justify-center shrink-0 transition-all shadow-limeglow"
                      aria-label={`إضافة ${ex.name}`}
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </GlassCard>
      </div>

      <ConfirmDialog
        open={Boolean(dayToDelete)}
        onClose={() => setDayToDelete(null)}
        onConfirm={handleDeleteDayConfirmed}
        title={`حذف "${dayToDelete?.title}"`}
        description="سيتم إزالة هذا اليوم وجميع تمارينه عند حفظ التعديلات. هل أنت متأكد؟"
        confirmText="نعم، حذف اليوم"
      />

      {/* Archive & Renew Course Modal */}
      <GlassModal
        open={archiveModalOpen}
        onClose={() => !archiving && setArchiveModalOpen(false)}
        title="أرشفة الكورس وتجديده"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5 space-y-1.5 text-xs text-[#D4D4D8]">
            <p className="font-bold text-[#F4F4F5]">{courseTitle}</p>
            <p className="text-[#A1A1AA] tabular-nums">
              {parsedDurationDays && computedEndDate
                ? `الفترة: ${formatIsoDateShort(startDate)} ← ${formatIsoDateShort(computedEndDate)} (${formatDaysArabic(parsedDurationDays)})`
                : `تاريخ البدء: ${formatIsoDateShort(startDate)} • مدة مفتوحة`}
            </p>
            <p className="text-[#A1A1AA] leading-relaxed pt-1">
              سيتم حفظ نسخة كاملة ومجمّدة من هذا الكورس (جميع الأيام والتمارين
              والتواريخ) داخل تبويب «أرشيف الكورسات» في ملف هذا المشترك للمتابعة
              المستقبلية.
            </p>
          </div>

          {dirty && (
            <p className="text-xs text-amber-300 bg-amber-400/10 border border-amber-400/30 rounded-xl px-3 py-2">
              تنبيه: لديك تعديلات غير محفوظة؛ ستُؤرشف النسخة المحفوظة حالياً في
              قاعدة البيانات. اضغط «حفظ التعديلات» أولاً إذا أردت أرشفة آخر
              تعديل.
            </p>
          )}

          <div className="space-y-2.5">
            <GlassButton
              variant="primary"
              size="lg"
              loading={archiving}
              onClick={() => handleArchiveCourse(true)}
              className="w-full"
            >
              <Archive className="w-4 h-4" />
              <span>أرشفة الكورس وبدء كورس جديد فارغ</span>
            </GlassButton>

            <GlassButton
              variant="blue"
              size="md"
              loading={archiving}
              onClick={() => handleArchiveCourse(false)}
              className="w-full"
            >
              <RefreshCw className="w-4 h-4" />
              <span>حفظ نسخة في الأرشيف مع إبقاء الكورس للتعديل</span>
            </GlassButton>

            <GlassButton
              variant="ghost"
              size="sm"
              disabled={archiving}
              onClick={() => setArchiveModalOpen(false)}
              className="w-full text-[#A1A1AA]"
            >
              إلغاء
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* Hard Delete Entire Active Course Confirm Dialog */}
      <ConfirmDialog
        open={deleteCourseDialogOpen}
        onClose={() => !deletingCourse && setDeleteCourseDialogOpen(false)}
        onConfirm={handleDeleteCourseConfirmed}
        loading={deletingCourse}
        title="حذف كورس المشترك نهائياً"
        description="سيتم حذف الكورس التدريبي الحالي بجميع أيامه وتمارينه بدون حفظ نسخة في الأرشيف. إذا أردت الاحتفاظ بسجل تاريخي للمشترك اختر «أرشفة وتجديد» بدلاً من الحذف."
        confirmText="نعم، حذف الكورس نهائياً"
      />
    </div>
  );
}
