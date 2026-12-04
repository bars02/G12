import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Calendar,
  ChevronDown,
  ChevronUp,
  Copy,
  Dumbbell,
  Trash2,
  Trophy,
  FileText,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import {
  formatFullArabicDate,
  groupExercisesBySection,
} from '../../lib/constants';
import { formatDaysArabic, formatIsoDateShort } from '../../lib/courseDates';
import {
  ConfirmDialog,
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

export default function CourseArchivePanel({
  member,
  onCloneToBuilder,
  onCountChange,
}) {
  const { toast } = useToast();

  const [archives, setArchives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadArchives = useCallback(async () => {
    setLoading(true);
    setMissingTable(false);
    const { data, error } = await supabase
      .from('member_course_archives')
      .select('*')
      .eq('member_id', member.id)
      .order('archived_at', { ascending: false });

    if (error) {
      if (
        error.code === '42P01' ||
        (error.message || '').toLowerCase().includes('member_course_archives')
      ) {
        setMissingTable(true);
      } else {
        toast.error('تعذر تحميل أرشيف الكورسات.');
      }
      setArchives([]);
      onCountChange?.(0);
    } else {
      const list = data || [];
      setArchives(list);
      onCountChange?.(list.length);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member.id]);

  useEffect(() => {
    loadArchives();
  }, [loadArchives]);

  const handleDeleteArchive = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    const { error: rpcErr } = await supabase.rpc('delete_course_archive', {
      p_archive_id: deleteTarget.id,
    });

    if (rpcErr) {
      const { error: fallbackErr } = await supabase
        .from('member_course_archives')
        .delete()
        .eq('id', deleteTarget.id);
      if (fallbackErr) {
        toast.error(fallbackErr.message || 'تعذر حذف الكورس المؤرشف.');
        setDeleting(false);
        return;
      }
    }

    setDeleting(false);
    setDeleteTarget(null);
    toast.success('تم حذف الكورس من الأرشيف');
    loadArchives();
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-28 rounded-3xl" />
      </div>
    );
  }

  if (missingTable) {
    return (
      <EmptyState
        icon={Archive}
        title="الأرشيف بانتظار تفعيل ترقية قاعدة البيانات"
        description="شغّل ملف supabase/upgrade_v3_auth_duration_archive.sql مرة واحدة في Supabase SQL Editor لتفعيل أرشيف الكورسات ومدة الكورس."
      />
    );
  }

  if (archives.length === 0) {
    return (
      <EmptyState
        icon={Archive}
        title="لا توجد كورسات مؤرشفة لهذا المشترك بعد"
        description="عند تجديد كورس المشترك من تبويب «الكورس التدريبي»، اضغط «أرشفة وتجديد» لحفظ نسخة كاملة من الكورس بتاريخه وتمارينه هنا للمتابعة."
      />
    );
  }

  return (
    <div className="space-y-3.5 animate-fade-in">
      {archives.map((arc) => {
        const isExpanded = expandedId === arc.id;
        const days = Array.isArray(arc.days_snapshot) ? arc.days_snapshot : [];
        const totalExercises = days.reduce(
          (sum, d) => sum + (Array.isArray(d.exercises) ? d.exercises.length : 0),
          0
        );
        const dateRange =
          arc.start_date && arc.end_date
            ? `${formatIsoDateShort(arc.start_date)} ← ${formatIsoDateShort(arc.end_date)}`
            : arc.start_date
            ? `بدأ في ${formatIsoDateShort(arc.start_date)}`
            : `أُرشف في ${formatFullArabicDate(arc.archived_at)}`;

        return (
          <GlassCard key={arc.id} elevated className="overflow-hidden">
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <GlassIconPill className="w-11 h-11 shrink-0" tone="blue">
                    <Archive className="w-5 h-5" />
                  </GlassIconPill>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-[#F4F4F5] truncate">
                        {arc.title || 'كورس مؤرشف'}
                      </h3>
                      <GlassBadge variant="blue" className="tabular-nums text-[11px]">
                        {arc.duration_days
                          ? formatDaysArabic(arc.duration_days)
                          : 'مدة مفتوحة'}
                      </GlassBadge>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap text-xs text-[#A1A1AA] mt-1.5 tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#D4D4D8]">
                        <Calendar className="w-3.5 h-3.5 text-[#DFF77B]" />
                        <span>{dateRange}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Dumbbell className="w-3.5 h-3.5 text-[#7CC4E8]" />
                        <span>
                          {days.length} أيام • {totalExercises} تمرين
                        </span>
                      </span>
                      {arc.completed_cycles_snapshot > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Trophy className="w-3.5 h-3.5 text-[#DFF77B]" />
                          <span>{arc.completed_cycles_snapshot} جولات</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <GlassButton
                    variant="glass"
                    size="sm"
                    onClick={() => setExpandedId(isExpanded ? null : arc.id)}
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>إخفاء التمارين</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>عرض التمارين</span>
                      </>
                    )}
                  </GlassButton>

                  <GlassButton
                    variant="blue"
                    size="sm"
                    onClick={() => onCloneToBuilder?.(arc)}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ ككورس جديد</span>
                  </GlassButton>

                  <GlassButton
                    variant="danger"
                    size="sm"
                    onClick={() => setDeleteTarget(arc)}
                    aria-label="حذف من الأرشيف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </GlassButton>
                </div>
              </div>

              {arc.notes && (
                <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] px-3.5 py-2 flex items-start gap-2 text-xs text-[#D4D4D8]">
                  <FileText className="w-3.5 h-3.5 text-[#7CC4E8] shrink-0 mt-0.5" />
                  <p className="whitespace-pre-line leading-relaxed">
                    {arc.notes}
                  </p>
                </div>
              )}
            </div>

            {/* Expandable Full Archived Workout Snapshot */}
            {isExpanded && (
              <div className="border-t border-white/[0.08] bg-black/25 p-4 sm:p-5 space-y-4">
                {days.length === 0 ? (
                  <p className="text-xs text-[#A1A1AA] text-center py-3">
                    لم يحتوِ هذا الكورس على أيام مسجلة.
                  </p>
                ) : (
                  days.map((day, idx) => {
                    const groups = groupExercisesBySection(day.exercises || []);
                    return (
                      <div
                        key={`${arc.id}_day_${idx}`}
                        className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.07]">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-xl glass-icon-pill text-xs font-bold text-[#DFF77B] flex items-center justify-center tabular-nums">
                              {day.day_number || idx + 1}
                            </span>
                            <h4 className="text-sm font-bold text-[#F4F4F5]">
                              {day.title}
                            </h4>
                          </div>
                          <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                            {(day.exercises || []).length} تمارين
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {groups.map((grp) => (
                            <div key={grp.sectionName} className="space-y-1.5">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-[#DFF77B]/20 text-[11px] font-bold text-[#DFF77B]">
                                {grp.sectionName}
                              </span>
                              <div className="space-y-1">
                                {grp.items.map((ex, exIdx) => (
                                  <div
                                    key={`${idx}_${grp.sectionName}_${exIdx}`}
                                    className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-xl bg-white/[0.025]"
                                  >
                                    <div className="min-w-0">
                                      <span className="text-[#F4F4F5] font-medium">
                                        {exIdx + 1}. {ex.exercise_name_snapshot}
                                      </span>
                                      {ex.notes && (
                                        <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                                          {ex.notes}
                                        </p>
                                      )}
                                    </div>
                                    <span
                                      dir="ltr"
                                      className="shrink-0 px-2 py-0.5 rounded-lg bg-[#3981A8]/20 text-[#9CD4F0] text-[11px] font-bold tabular-nums"
                                    >
                                      {ex.sets_reps}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </GlassCard>
        );
      })}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteArchive}
        loading={deleting}
        title={`حذف "${deleteTarget?.title}" من الأرشيف`}
        description="سيتم حذف هذا الكورس المؤرشف نهائياً ولا يمكن استرجاعه. هل أنت متأكد؟"
        confirmText="نعم، حذف نهائي"
      />
    </div>
  );
}
