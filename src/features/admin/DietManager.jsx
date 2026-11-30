import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  UtensilsCrossed,
  Plus,
  Save,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Download,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import { getDefaultMealTitle } from '../../lib/constants';
import { STARTER_DIET_TEMPLATES } from '../../lib/starterTemplates';
import {
  ConfirmDialog,
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassInput,
  GlassTextarea,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

export function normalizeMeals(meals = []) {
  if (!Array.isArray(meals)) return [];
  return meals.map((m, idx) => ({
    order: idx + 1,
    title: (m.title || '').trim() || getDefaultMealTitle(idx),
    content: (m.content || '').trim(),
  }));
}

export function MealsListEditor({ meals, onChange }) {
  const handleAddMeal = () => {
    const nextIdx = meals.length;
    onChange([
      ...meals,
      {
        order: nextIdx + 1,
        title: getDefaultMealTitle(nextIdx),
        content: '',
      },
    ]);
  };

  const handleUpdate = (idx, field, value) => {
    onChange(
      meals.map((m, i) => (i === idx ? { ...m, [field]: value } : m))
    );
  };

  const handleRemove = (idx) => {
    onChange(
      meals
        .filter((_, i) => i !== idx)
        .map((m, i) => ({ ...m, order: i + 1 }))
    );
  };

  const handleMove = (idx, direction) => {
    const target = idx + direction;
    if (target < 0 || target >= meals.length) return;
    const copy = [...meals];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChange(copy.map((m, i) => ({ ...m, order: i + 1 })));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#F4F4F5]">
          الوجبات ({meals.length})
        </h3>
        <GlassButton variant="blue" size="sm" onClick={handleAddMeal}>
          <Plus className="w-4 h-4" />
          <span>إضافة وجبة</span>
        </GlassButton>
      </div>

      {meals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 py-8 text-center text-xs text-[#A1A1AA]">
          اضغط &quot;إضافة وجبة&quot; لإنشاء وجبات النظام الغذائي.
        </div>
      ) : (
        <div className="space-y-3">
          {meals.map((meal, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white/[0.035] border border-white/[0.08] p-3.5 space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl glass-icon-pill text-xs font-bold text-[#DFF77B] flex items-center justify-center tabular-nums shrink-0">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  value={meal.title}
                  onChange={(e) => handleUpdate(idx, 'title', e.target.value)}
                  placeholder={`الوجبة ${idx + 1}`}
                  className="glass-input flex-1 min-h-[42px] rounded-xl px-3 text-sm font-bold"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  className="w-9 h-9 rounded-xl bg-white/[0.05] text-zinc-300 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                  aria-label="تحريك للأعلى"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === meals.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  className="w-9 h-9 rounded-xl bg-white/[0.05] text-zinc-300 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                  aria-label="تحريك للأسفل"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="w-9 h-9 rounded-xl bg-[#EF4444]/10 text-[#FCA5A5] hover:bg-[#EF4444]/20 flex items-center justify-center"
                  aria-label="حذف الوجبة"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <GlassTextarea
                rows={3}
                value={meal.content}
                onChange={(e) => handleUpdate(idx, 'content', e.target.value)}
                placeholder={'اكتب مكونات وكميات الوجبة (كل صنف في سطر):\n4 بيضات مسلوقة\n80 غرام شوفان\nموزة واحدة'}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Module 4A: Master Diet Templates Manager (diet_templates)
 * Includes 1-click seeding of the 3 starter Arabic Diet Templates (100% editable)
 */
export default function DietManager() {
  const { toast } = useToast();

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [isCreating, setIsCreating] = useState(false);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [meals, setMeals] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('diet_templates')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      toast.error('تعذر تحميل قوالب الأنظمة الغذائية.');
    } else {
      const list = data || [];
      setTemplates(list);
      if (list.length > 0 && !selectedId && !isCreating) {
        const first = list[0];
        setSelectedId(first.id);
        setTitle(first.title || '');
        setNotes(first.notes || '');
        setMeals(Array.isArray(first.meals) ? first.meals : []);
      }
    }
    setLoading(false);
  }, [toast, selectedId, isCreating]);

  useEffect(() => {
    loadTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const missingStarterTemplates = useMemo(() => {
    const existingTitles = new Set(
      templates.map((t) => (t.title || '').trim())
    );
    return STARTER_DIET_TEMPLATES.filter(
      (tpl) => !existingTitles.has(tpl.title.trim())
    );
  }, [templates]);

  const handleSeedStarterTemplates = async () => {
    if (missingStarterTemplates.length === 0) return;
    setSeeding(true);
    const { data, error } = await supabase
      .from('diet_templates')
      .insert(missingStarterTemplates)
      .select('*');

    setSeeding(false);

    if (error) {
      toast.error(error.message || 'تعذر إضافة القوالب الجاهزة.');
      return;
    }

    const inserted = data || [];
    const nextList = [...inserted, ...templates];
    setTemplates(nextList);
    if (inserted[0]) {
      setIsCreating(false);
      setSelectedId(inserted[0].id);
      setTitle(inserted[0].title || '');
      setNotes(inserted[0].notes || '');
      setMeals(Array.isArray(inserted[0].meals) ? inserted[0].meals : []);
    }
    toast.success(`تمت إضافة ${inserted.length} قوالب غذائية جاهزة وقابلة للتعديل`);
  };

  const handleSelectTemplate = (tpl) => {
    setIsCreating(false);
    setSelectedId(tpl.id);
    setTitle(tpl.title || '');
    setNotes(tpl.notes || '');
    setMeals(Array.isArray(tpl.meals) ? tpl.meals : []);
  };

  const handleStartNew = () => {
    setIsCreating(true);
    setSelectedId(null);
    setTitle('');
    setNotes('');
    setMeals([
      { order: 1, title: 'الوجبة الأولى', content: '' },
      { order: 2, title: 'الوجبة الثانية', content: '' },
      { order: 3, title: 'الوجبة الثالثة', content: '' },
    ]);
  };

  const handleDuplicateTemplate = () => {
    if (!title.trim()) return;
    setIsCreating(true);
    setSelectedId(null);
    setTitle(`${title.trim()} (نسخة)`);
    toast.info('تم تجهيز نسخة جديدة — عدّلها واضغط حفظ القالب');
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('يرجى إدخال عنوان النظام الغذائي.');
      return;
    }

    setSaving(true);
    const payload = {
      title: title.trim(),
      notes: notes.trim(),
      meals: normalizeMeals(meals),
    };

    if (isCreating || !selectedId) {
      const { data, error } = await supabase
        .from('diet_templates')
        .insert(payload)
        .select('*')
        .single();

      setSaving(false);
      if (error) {
        toast.error(error.message || 'تعذر حفظ القالب.');
        return;
      }

      setTemplates((prev) => [data, ...prev]);
      setIsCreating(false);
      setSelectedId(data.id);
      setMeals(data.meals || []);
      toast.success(`تم إنشاء قالب "${data.title}"`);
    } else {
      const { data, error } = await supabase
        .from('diet_templates')
        .update(payload)
        .eq('id', selectedId)
        .select('*')
        .single();

      setSaving(false);
      if (error) {
        toast.error(error.message || 'تعذر تحديث القالب.');
        return;
      }

      setTemplates((prev) => prev.map((t) => (t.id === selectedId ? data : t)));
      setMeals(data.meals || []);
      toast.success('تم تحديث القالب الغذائي بنجاح');
    }
  };

  const handleDeleteTemplate = async () => {
    if (!selectedId) return;
    setDeleting(true);
    const { error } = await supabase
      .from('diet_templates')
      .delete()
      .eq('id', selectedId);
    setDeleting(false);
    setDeleteDialogOpen(false);

    if (error) {
      toast.error(error.message || 'تعذر حذف القالب.');
      return;
    }

    const remaining = templates.filter((t) => t.id !== selectedId);
    setTemplates(remaining);
    if (remaining[0]) {
      handleSelectTemplate(remaining[0]);
    } else {
      setSelectedId(null);
      setIsCreating(false);
    }
    toast.success('تم حذف القالب الغذائي');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <GlassIconPill className="w-12 h-12" tone="lime">
            <UtensilsCrossed className="w-5 h-5" />
          </GlassIconPill>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-[#F4F4F5]">
              مكتبة الأنظمة الغذائية
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              قوالب غذائية قابلة للتعديل الكامل والإرفاق السريع لأي مشترك مع
              إمكانية تخصيصها لكل لاعب
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {missingStarterTemplates.length > 0 && (
            <GlassButton
              variant="blue"
              size="md"
              loading={seeding}
              onClick={handleSeedStarterTemplates}
            >
              <Download className="w-4 h-4" />
              <span>
                إضافة القوالب الجاهزة ({missingStarterTemplates.length})
              </span>
            </GlassButton>
          )}
          <GlassButton variant="primary" size="md" onClick={handleStartNew}>
            <Plus className="w-4 h-4" />
            <span>قالب جديد</span>
          </GlassButton>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <Skeleton className="md:col-span-4 h-80 rounded-3xl" />
          <Skeleton className="md:col-span-8 h-96 rounded-3xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Templates List */}
          <GlassCard className="md:col-span-4 p-4 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-sm font-bold text-[#F4F4F5]">
                القوالب المحفوظة
              </h2>
              <GlassBadge variant="blue" className="tabular-nums">
                {templates.length}
              </GlassBadge>
            </div>

            {templates.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs text-[#A1A1AA]">
                  لا توجد قوالب غذائية بعد.
                </p>
                <GlassButton
                  variant="blue"
                  size="sm"
                  loading={seeding}
                  onClick={handleSeedStarterTemplates}
                  className="w-full"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل الـ 3 قوالب الجاهزة</span>
                </GlassButton>
              </div>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {templates.map((tpl) => {
                  const active = !isCreating && selectedId === tpl.id;
                  const count = Array.isArray(tpl.meals) ? tpl.meals.length : 0;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className={`w-full text-right p-3.5 rounded-2xl border transition-all ${
                        active
                          ? 'bg-[#DFF77B]/12 border-[#DFF77B]/45'
                          : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]'
                      }`}
                    >
                      <p
                        className={`text-sm font-bold truncate ${
                          active ? 'text-[#DFF77B]' : 'text-[#F4F4F5]'
                        }`}
                      >
                        {tpl.title}
                      </p>
                      <p className="text-[11px] text-[#A1A1AA] mt-1 tabular-nums">
                        {count} وجبات
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </GlassCard>

          {/* Template Editor */}
          <GlassCard elevated className="md:col-span-8 p-5">
            {!selectedId && !isCreating ? (
              <EmptyState
                icon={UtensilsCrossed}
                title="ابدأ بالقوالب الجاهزة أو أنشئ قالباً جديداً"
                description="يمكنك إضافة الـ 3 قوالب الغذائية الجاهزة (تضخيم، تنشيف، متوازن) بنقرة واحدة والتعديل على أي وجبة فيها."
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <GlassButton
                      variant="primary"
                      loading={seeding}
                      onClick={handleSeedStarterTemplates}
                    >
                      <Download className="w-4 h-4" />
                      <span>إضافة الـ 3 قوالب الجاهزة</span>
                    </GlassButton>
                    <GlassButton variant="glass" onClick={handleStartNew}>
                      <Plus className="w-4 h-4" />
                      <span>إنشاء من الصفر</span>
                    </GlassButton>
                  </div>
                }
              />
            ) : (
              <form onSubmit={handleSaveTemplate} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                  <h2 className="text-base font-bold text-[#F4F4F5]">
                    {isCreating ? 'إنشاء قالب غذائي جديد' : 'تعديل القالب'}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isCreating && selectedId && (
                      <>
                        <GlassButton
                          variant="glass"
                          size="sm"
                          onClick={handleDuplicateTemplate}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ</span>
                        </GlassButton>
                        <GlassButton
                          variant="danger"
                          size="sm"
                          onClick={() => setDeleteDialogOpen(true)}
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>حذف</span>
                        </GlassButton>
                      </>
                    )}
                    <GlassButton
                      type="submit"
                      variant="primary"
                      size="md"
                      loading={saving}
                    >
                      <Save className="w-4 h-4" />
                      <span>حفظ القالب</span>
                    </GlassButton>
                  </div>
                </div>

                <GlassInput
                  label="عنوان النظام الغذائي"
                  required
                  placeholder="مثال: تنشيف 1900 سعرة"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />

                <GlassTextarea
                  label="ملاحظات عامة (شرب الماء، التوقيت، البدائل)"
                  rows={2}
                  placeholder="مثال: شرب 3.5 لتر ماء يومياً، يسمح بالقهوة السوداء والشاي بدون سكر..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <MealsListEditor meals={meals} onChange={setMeals} />
              </form>
            )}
          </GlassCard>
        </div>
      )}

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteTemplate}
        loading={deleting}
        title="حذف القالب الغذائي"
        description="سيتم حذف هذا القالب من المكتبة فقط. أنظمة المشتركين الحالية لن تتأثر."
        confirmText="نعم، حذف"
      />
    </div>
  );
}
