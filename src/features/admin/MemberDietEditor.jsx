import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Save, Trash2, Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import { getDefaultMealTitle } from '../../lib/constants';
import { STARTER_DIET_TEMPLATES } from '../../lib/starterTemplates';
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
import { MealsListEditor, normalizeMeals } from './DietManager';

function cloneTemplateMeals(tpl) {
  return (Array.isArray(tpl?.meals) ? tpl.meals : []).map((m, idx) => ({
    order: idx + 1,
    title: m.title || getDefaultMealTitle(idx),
    content: m.content || '',
  }));
}

/**
 * Dual-Mode Per-Member Diet Editor:
 * - Dark Glass Template Cards (zero white native dropdowns)
 * - 1-tap Assign & Save (with overwrite confirmation if member already has a diet)
 * - Full inline customization of title, notes, and individual meals
 */
export default function MemberDietEditor({ member }) {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [assigningKey, setAssigningKey] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pendingOverwrite, setPendingOverwrite] = useState(null);

  const [templates, setTemplates] = useState([]);
  const [hasExisting, setHasExisting] = useState(false);
  const [title, setTitle] = useState('النظام الغذائي');
  const [notes, setNotes] = useState('');
  const [meals, setMeals] = useState([]);
  const [dirty, setDirty] = useState(false);

  const loadDietAndTemplates = useCallback(async () => {
    setLoading(true);
    const [dietRes, tplRes] = await Promise.all([
      supabase
        .from('member_diets')
        .select('*')
        .eq('member_id', member.id)
        .maybeSingle(),
      supabase
        .from('diet_templates')
        .select('*')
        .order('updated_at', { ascending: false }),
    ]);

    if (dietRes.error || tplRes.error) {
      toast.error('تعذر تحميل النظام الغذائي.');
    } else {
      setTemplates(tplRes.data || []);
      if (dietRes.data) {
        setHasExisting(true);
        setTitle(dietRes.data.title || 'النظام الغذائي');
        setNotes(dietRes.data.notes || '');
        setMeals(Array.isArray(dietRes.data.meals) ? dietRes.data.meals : []);
      } else {
        setHasExisting(false);
        setTitle('النظام الغذائي');
        setNotes('');
        setMeals([]);
      }
      setDirty(false);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member.id]);

  useEffect(() => {
    loadDietAndTemplates();
  }, [loadDietAndTemplates]);

  const pickerOptions = useMemo(() => {
    const source =
      templates.length > 0
        ? templates.map((t) => ({ ...t, key: t.id }))
        : STARTER_DIET_TEMPLATES.map((t, i) => ({
            ...t,
            key: `starter_${i}`,
          }));

    return source.map((t) => ({
      ...t,
      subtitle: `${Array.isArray(t.meals) ? t.meals.length : 0} وجبات`,
    }));
  }, [templates]);

  const executeTemplateAction = async (tpl, mode) => {
    const clonedMeals = cloneTemplateMeals(tpl);
    const nextTitle = tpl.title || 'النظام الغذائي';
    const nextNotes = tpl.notes || '';

    if (mode === 'edit') {
      setTitle(nextTitle);
      setNotes(nextNotes);
      setMeals(clonedMeals);
      setDirty(true);
      toast.info(`تم فتح "${nextTitle}" للتعديل — اضغط حفظ عند الانتهاء`);
      return;
    }

    setAssigningKey(tpl.key);
    const cleanMeals = normalizeMeals(clonedMeals);
    const { error } = await supabase.from('member_diets').upsert(
      {
        member_id: member.id,
        title: nextTitle,
        notes: nextNotes,
        meals: cleanMeals,
      },
      { onConflict: 'member_id' }
    );
    setAssigningKey(null);

    if (error) {
      toast.error(error.message || 'تعذر تعيين النظام الغذائي للمشترك.');
      return;
    }

    setTitle(nextTitle);
    setNotes(nextNotes);
    setMeals(cleanMeals);
    setHasExisting(true);
    setDirty(false);
    toast.success(`تم تعيين وحفظ "${nextTitle}" للمشترك بنجاح`);

    notifyMember(member.id, {
      title: 'تم تحديث نظامك الغذائي في G12',
      body: `أرفق الكابتن لك: ${nextTitle}`,
      url: '/app/diet',
    });
  };

  const requestTemplateAction = (key, mode) => {
    const tpl = pickerOptions.find((t) => t.key === key);
    if (!tpl) return;

    const hasContent = hasExisting || meals.length > 0 || dirty;
    if (hasContent) {
      setPendingOverwrite({ tpl, mode });
      return;
    }

    executeTemplateAction(tpl, mode);
  };

  const handleSaveMemberDiet = async (e) => {
    e.preventDefault();
    setSaving(true);
    const cleanTitle = title.trim() || 'النظام الغذائي';
    const cleanMeals = normalizeMeals(meals);

    const { error } = await supabase.from('member_diets').upsert(
      {
        member_id: member.id,
        title: cleanTitle,
        notes: notes.trim(),
        meals: cleanMeals,
      },
      { onConflict: 'member_id' }
    );

    setSaving(false);

    if (error) {
      toast.error(error.message || 'تعذر حفظ النظام الغذائي للمشترك.');
      return;
    }

    setTitle(cleanTitle);
    setMeals(cleanMeals);
    setHasExisting(true);
    setDirty(false);
    toast.success('تم حفظ النظام الغذائي للمشترك بنجاح');

    notifyMember(member.id, {
      title: 'تم تحديث نظامك الغذائي في G12',
      body: cleanTitle,
      url: '/app/diet',
    });
  };

  const handleDeleteMemberDiet = async () => {
    setDeleting(true);
    const { error } = await supabase
      .from('member_diets')
      .delete()
      .eq('member_id', member.id);
    setDeleting(false);
    setConfirmClearOpen(false);

    if (error) {
      toast.error(error.message || 'تعذر إزالة النظام الغذائي.');
      return;
    }

    setHasExisting(false);
    setTitle('النظام الغذائي');
    setNotes('');
    setMeals([]);
    setDirty(false);
    toast.info('تم حذف النظام الغذائي لهذا المشترك');
  };

  if (loading) {
    return <Skeleton className="h-80 rounded-3xl" />;
  }

  return (
    <div className="space-y-4">
      {/* Dark Glass Template Cards (Replaces white native <select>) */}
      <GlassCard className="p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-[#F4F4F5]">
            اختر قالباً غذائياً جاهزاً للمشترك
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            اضغط «تعيين وحفظ» ليصل المشترك فوراً كنسخة مستقلة، أو «تعديل أولاً»
            لتخصيص الكميات قبل الحفظ.
          </p>
        </div>

        <TemplatePickerCards
          options={pickerOptions}
          busyKey={assigningKey}
          onAssign={(key) => requestTemplateAction(key, 'assign')}
          onEdit={(key) => requestTemplateAction(key, 'edit')}
        />
      </GlassCard>

      {/* Per-Member Diet Editor */}
      <GlassCard elevated className="p-5">
        <form onSubmit={handleSaveMemberDiet} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#F4F4F5]">
                النظام الغذائي الخاص بالمشترك
              </h2>
              {dirty ? (
                <GlassBadge variant="amber">تعديلات غير محفوظة</GlassBadge>
              ) : hasExisting ? (
                <GlassBadge variant="lime">
                  <Check className="w-3.5 h-3.5" />
                  <span>مفعل للمشترك</span>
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
                <span>حفظ النظام الغذائي</span>
              </GlassButton>
            </div>
          </div>

          <GlassInput
            label="عنوان النظام"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            placeholder="مثال: نظام التنشيف الشخصي"
          />

          <GlassTextarea
            label="ملاحظات الكابتن"
            rows={2}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setDirty(true);
            }}
            placeholder="مثال: شرب 4 لتر ماء يومياً، التزم بالكميات المطبوخة..."
          />

          <MealsListEditor
            meals={meals}
            onChange={(nextMeals) => {
              setMeals(nextMeals);
              setDirty(true);
            }}
          />
        </form>
      </GlassCard>

      {/* Overwrite Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingOverwrite)}
        onClose={() => setPendingOverwrite(null)}
        onConfirm={() => {
          const action = pendingOverwrite;
          setPendingOverwrite(null);
          if (action) executeTemplateAction(action.tpl, action.mode);
        }}
        variant="primary"
        title="استبدال النظام الغذائي الحالي؟"
        description={`يوجد نظام غذائي حالياً لهذا المشترك. هل تريد استبداله بقالب "${pendingOverwrite?.tpl?.title || ''}"؟`}
        confirmText={
          pendingOverwrite?.mode === 'assign'
            ? 'نعم، استبدال وحفظ'
            : 'نعم، فتح للتعديل'
        }
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={handleDeleteMemberDiet}
        loading={deleting}
        title="إزالة النظام الغذائي للمشترك"
        description="سيتم حذف النظام الغذائي الحالي لهذا المشترك فقط. يمكنك إرفاق نظام جديد في أي وقت."
        confirmText="نعم، إزالة"
      />
    </div>
  );
}
