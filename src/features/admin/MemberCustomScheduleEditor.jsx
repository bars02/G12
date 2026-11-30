import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Save, Check, Eye, EyeOff, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import { STARTER_SUPPLEMENTS_TEMPLATES } from '../../lib/starterTemplates';
import { notifyMember } from '../../lib/notify';
import {
  ConfirmDialog,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassInput,
  GlassTextarea,
  Skeleton,
} from '../../components/ui/GlassPrimitives';
import { TemplatePickerCards } from '../../components/ui/TemplatePickerCards';
import { SectionsBuilder, normalizeSections } from './CustomScheduleManager';

function cloneTemplateSections(tpl) {
  return (Array.isArray(tpl?.sections) ? tpl.sections : []).map((sec) => ({
    title: sec.title || '',
    items: (Array.isArray(sec.items) ? sec.items : []).map((it, idx) => ({
      order: idx + 1,
      text: it.text || '',
      details: it.details || '',
    })),
  }));
}

/**
 * Per-Member Supplements Schedule Editor (inside Nutrition tab):
 * - Dark Glass Template Cards (zero white native dropdowns)
 * - 1-tap Assign & Save (with overwrite confirmation)
 * - Full inline editing of visibility, title, notes, sections, and numbered items
 */
export default function MemberCustomScheduleEditor({ member }) {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [assigningKey, setAssigningKey] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pendingOverwrite, setPendingOverwrite] = useState(null);

  const [templates, setTemplates] = useState([]);
  const [hasExisting, setHasExisting] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [tabTitle, setTabTitle] = useState('جدول المكملات');
  const [notes, setNotes] = useState('');
  const [sections, setSections] = useState([]);
  const [dirty, setDirty] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [schedRes, tplRes, settingRes] = await Promise.all([
      supabase
        .from('member_custom_schedules')
        .select('*')
        .eq('member_id', member.id)
        .maybeSingle(),
      supabase
        .from('custom_schedule_templates')
        .select('*')
        .order('updated_at', { ascending: false }),
      supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'default_custom_tab_title')
        .maybeSingle(),
    ]);

    const defTitle = settingRes.data?.value || 'جدول المكملات';

    if (schedRes.error || tplRes.error) {
      toast.error('تعذر تحميل بيانات جدول المكملات.');
    } else {
      setTemplates(tplRes.data || []);
      if (schedRes.data) {
        setHasExisting(true);
        setIsActive(Boolean(schedRes.data.is_active));
        setTabTitle(schedRes.data.tab_title || defTitle);
        setNotes(schedRes.data.notes || '');
        setSections(
          Array.isArray(schedRes.data.sections) ? schedRes.data.sections : []
        );
      } else {
        setHasExisting(false);
        setIsActive(true);
        setTabTitle(defTitle);
        setNotes('');
        setSections([]);
      }
      setDirty(false);
    }

    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pickerOptions = useMemo(() => {
    const source =
      templates.length > 0
        ? templates.map((t) => ({ ...t, key: t.id }))
        : STARTER_SUPPLEMENTS_TEMPLATES.map((t, i) => ({
            ...t,
            key: `starter_${i}`,
          }));

    return source.map((t) => ({
      ...t,
      title: t.tab_title || 'جدول المكملات',
      subtitle: `${Array.isArray(t.sections) ? t.sections.length : 0} أقسام`,
    }));
  }, [templates]);

  const executeTemplateAction = async (tpl, mode) => {
    const clonedSections = cloneTemplateSections(tpl);
    const nextTitle = tpl.tab_title || 'جدول المكملات';
    const nextNotes = tpl.notes || '';

    if (mode === 'edit') {
      setTabTitle(nextTitle);
      setNotes(nextNotes);
      setSections(clonedSections);
      setIsActive(true);
      setDirty(true);
      toast.info(`تم فتح "${nextTitle}" للتعديل — اضغط حفظ عند الانتهاء`);
      return;
    }

    setAssigningKey(tpl.key);
    const cleanSections = normalizeSections(clonedSections);
    const { error } = await supabase.from('member_custom_schedules').upsert(
      {
        member_id: member.id,
        tab_title: nextTitle,
        notes: nextNotes,
        sections: cleanSections,
        is_active: true,
      },
      { onConflict: 'member_id' }
    );
    setAssigningKey(null);

    if (error) {
      toast.error(error.message || 'تعذر تعيين جدول المكملات للمشترك.');
      return;
    }

    setTabTitle(nextTitle);
    setNotes(nextNotes);
    setSections(cleanSections);
    setIsActive(true);
    setHasExisting(true);
    setDirty(false);
    toast.success(`تم تعيين وحفظ "${nextTitle}" للمشترك بنجاح`);

    notifyMember(member.id, {
      title: 'تم تحديث جدول المكملات في G12',
      body: `أرفق الكابتن لك: ${nextTitle}`,
      url: '/app/diet?tab=supplements',
    });
  };

  const requestTemplateAction = (key, mode) => {
    const tpl = pickerOptions.find((t) => t.key === key);
    if (!tpl) return;

    const hasContent = hasExisting || sections.length > 0 || dirty;
    if (hasContent) {
      setPendingOverwrite({ tpl, mode });
      return;
    }

    executeTemplateAction(tpl, mode);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!tabTitle.trim()) {
      toast.error('يرجى إدخال عنوان الجدول.');
      return;
    }

    setSaving(true);
    const cleanTitle = tabTitle.trim();
    const cleanSections = normalizeSections(sections);

    const { error } = await supabase.from('member_custom_schedules').upsert(
      {
        member_id: member.id,
        tab_title: cleanTitle,
        notes: notes.trim(),
        sections: cleanSections,
        is_active: isActive,
      },
      { onConflict: 'member_id' }
    );

    setSaving(false);

    if (error) {
      toast.error(error.message || 'تعذر حفظ جدول المكملات.');
      return;
    }

    setHasExisting(true);
    setTabTitle(cleanTitle);
    setSections(cleanSections);
    setDirty(false);
    toast.success('تم حفظ جدول المكملات للمشترك بنجاح');

    if (isActive && cleanSections.length > 0) {
      notifyMember(member.id, {
        title: 'تم تحديث جدول المكملات في G12',
        body: cleanTitle,
        url: '/app/diet?tab=supplements',
      });
    }
  };

  const handleDeleteSchedule = async () => {
    setDeleting(true);
    const { error } = await supabase
      .from('member_custom_schedules')
      .delete()
      .eq('member_id', member.id);
    setDeleting(false);
    setConfirmClearOpen(false);

    if (error) {
      toast.error(error.message || 'تعذر إزالة جدول المكملات.');
      return;
    }

    setHasExisting(false);
    setIsActive(true);
    setTabTitle('جدول المكملات');
    setNotes('');
    setSections([]);
    setDirty(false);
    toast.info('تم حذف جدول المكملات لهذا المشترك');
  };

  if (loading) {
    return <Skeleton className="h-80 rounded-3xl" />;
  }

  return (
    <div className="space-y-4">
      {/* Dark Glass Template Cards */}
      <GlassCard className="p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-[#F4F4F5]">
            اختر قالب مكملات جاهز للمشترك
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            اضغط «تعيين وحفظ» ليظهر فوراً داخل تبويب النظام الغذائي لدى المشترك،
            أو «تعديل أولاً» لتخصيصه قبل الحفظ.
          </p>
        </div>

        <TemplatePickerCards
          options={pickerOptions}
          busyKey={assigningKey}
          onAssign={(key) => requestTemplateAction(key, 'assign')}
          onEdit={(key) => requestTemplateAction(key, 'edit')}
        />
      </GlassCard>

      {/* Per-Member Supplements Schedule Editor */}
      <GlassCard elevated className="p-5">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#F4F4F5]">
                جدول المكملات الخاص بالمشترك
              </h2>
              {dirty ? (
                <GlassBadge variant="amber">تعديلات غير محفوظة</GlassBadge>
              ) : hasExisting ? (
                <GlassBadge variant={isActive ? 'lime' : 'neutral'}>
                  <Check className="w-3.5 h-3.5" />
                  <span>{isActive ? 'ظاهر داخل النظام الغذائي' : 'مخفي'}</span>
                </GlassBadge>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {hasExisting && (
                <GlassButton
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmClearOpen(true)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>إزالة</span>
                </GlassButton>
              )}
              <GlassButton
                type="submit"
                variant="primary"
                size="md"
                loading={saving}
              >
                <Save className="w-4 h-4" />
                <span>حفظ جدول المكملات</span>
              </GlassButton>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsActive((v) => !v);
              setDirty(true);
            }}
            className={`w-full min-h-[54px] rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 transition-all ${
              isActive
                ? 'bg-[#DFF77B]/10 border-[#DFF77B]/40'
                : 'bg-white/[0.03] border-white/10'
            }`}
          >
            <div className="flex items-center gap-3 text-right">
              {isActive ? (
                <Eye className="w-5 h-5 text-[#DFF77B] shrink-0" />
              ) : (
                <EyeOff className="w-5 h-5 text-[#A1A1AA] shrink-0" />
              )}
              <div>
                <p className="text-sm font-bold text-[#F4F4F5]">
                  تفعيل وإظهار جدول المكملات داخل النظام الغذائي للمشترك
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  عند التفعيل يظهر زر التبديل (النظام الغذائي ⇄ جدول المكملات)
                  مباشرة لدى المشترك
                </p>
              </div>
            </div>

            <span
              className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                isActive ? 'bg-[#DFF77B] justify-start' : 'bg-white/15 justify-end'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-[#09090B] shadow" />
            </span>
          </button>

          <GlassInput
            label="اسم الزر والعنوان لدى المشترك"
            hint="الافتراضي: جدول المكملات — يمكنك تغييره إلى أي عنوان آخر"
            required
            value={tabTitle}
            onChange={(e) => {
              setTabTitle(e.target.value);
              setDirty(true);
            }}
          />

          <GlassTextarea
            label="ملاحظات وإرشادات الاستخدام"
            rows={2}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setDirty(true);
            }}
            placeholder="ملاحظات عامة للمكملات..."
          />

          <SectionsBuilder
            sections={sections}
            onChange={(nextSections) => {
              setSections(nextSections);
              setDirty(true);
            }}
          />
        </form>
      </GlassCard>

      <ConfirmDialog
        open={Boolean(pendingOverwrite)}
        onClose={() => setPendingOverwrite(null)}
        onConfirm={() => {
          const action = pendingOverwrite;
          setPendingOverwrite(null);
          if (action) executeTemplateAction(action.tpl, action.mode);
        }}
        variant="primary"
        title="استبدال جدول المكملات الحالي؟"
        description={`يوجد جدول مكملات حالياً لهذا المشترك. هل تريد استبداله بقالب "${pendingOverwrite?.tpl?.title || ''}"؟`}
        confirmText={
          pendingOverwrite?.mode === 'assign'
            ? 'نعم، استبدال وحفظ'
            : 'نعم، فتح للتعديل'
        }
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={handleDeleteSchedule}
        loading={deleting}
        title="إزالة جدول المكملات"
        description="سيتم حذف جدول المكملات الحالي لهذا المشترك فقط."
        confirmText="نعم، إزالة"
      />
    </div>
  );
}
