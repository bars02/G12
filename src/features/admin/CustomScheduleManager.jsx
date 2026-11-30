import React, { useEffect, useMemo, useState } from 'react';
import {
  Pill,
  Plus,
  Save,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import { STARTER_SUPPLEMENTS_TEMPLATES } from '../../lib/starterTemplates';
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

export function normalizeSections(sections = []) {
  if (!Array.isArray(sections)) return [];
  return sections.map((sec, secIdx) => ({
    title: (sec.title || '').trim() || `القسم ${secIdx + 1}`,
    items: (Array.isArray(sec.items) ? sec.items : [])
      .filter((item) => (item.text || '').trim() || (item.details || '').trim())
      .map((item, itemIdx) => ({
        order: itemIdx + 1,
        text: (item.text || '').trim(),
        details: (item.details || '').trim(),
      })),
  }));
}

export function SectionsBuilder({ sections, onChange }) {
  const handleAddSection = () => {
    onChange([
      ...sections,
      {
        title: `القسم ${sections.length + 1}`,
        items: [{ order: 1, text: '', details: '' }],
      },
    ]);
  };

  const handleUpdateSectionTitle = (secIdx, value) => {
    onChange(
      sections.map((s, i) => (i === secIdx ? { ...s, title: value } : s))
    );
  };

  const handleRemoveSection = (secIdx) => {
    onChange(sections.filter((_, i) => i !== secIdx));
  };

  const handleMoveSection = (secIdx, dir) => {
    const target = secIdx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    [copy[secIdx], copy[target]] = [copy[target], copy[secIdx]];
    onChange(copy);
  };

  const handleAddItem = (secIdx) => {
    onChange(
      sections.map((sec, i) => {
        if (i !== secIdx) return sec;
        const nextItems = Array.isArray(sec.items) ? [...sec.items] : [];
        nextItems.push({
          order: nextItems.length + 1,
          text: '',
          details: '',
        });
        return { ...sec, items: nextItems };
      })
    );
  };

  const handleUpdateItem = (secIdx, itemIdx, field, value) => {
    onChange(
      sections.map((sec, i) => {
        if (i !== secIdx) return sec;
        return {
          ...sec,
          items: sec.items.map((item, j) =>
            j === itemIdx ? { ...item, [field]: value } : item
          ),
        };
      })
    );
  };

  const handleRemoveItem = (secIdx, itemIdx) => {
    onChange(
      sections.map((sec, i) => {
        if (i !== secIdx) return sec;
        return {
          ...sec,
          items: sec.items
            .filter((_, j) => j !== itemIdx)
            .map((item, idx) => ({ ...item, order: idx + 1 })),
        };
      })
    );
  };

  const handleMoveItem = (secIdx, itemIdx, dir) => {
    onChange(
      sections.map((sec, i) => {
        if (i !== secIdx) return sec;
        const target = itemIdx + dir;
        if (target < 0 || target >= sec.items.length) return sec;
        const copy = [...sec.items];
        [copy[itemIdx], copy[target]] = [copy[target], copy[itemIdx]];
        return {
          ...sec,
          items: copy.map((item, idx) => ({ ...item, order: idx + 1 })),
        };
      })
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#F4F4F5]">
          الأقسام والمكملات المرقّمة ({sections.length})
        </h3>
        <GlassButton variant="blue" size="sm" onClick={handleAddSection}>
          <Plus className="w-4 h-4" />
          <span>إنشاء قسم</span>
        </GlassButton>
      </div>

      {sections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 py-8 text-center text-xs text-[#A1A1AA]">
          اضغط &quot;إنشاء قسم&quot; لإضافة أقسام المكملات (الصباح، قبل التمرين،
          بعد التمرين...) وعناصرها المرقّمة.
        </div>
      ) : (
        <div className="space-y-4">
          {sections.map((section, secIdx) => {
            const items = Array.isArray(section.items) ? section.items : [];
            return (
              <div
                key={secIdx}
                className="rounded-2xl bg-white/[0.035] border border-white/[0.09] p-4 space-y-3"
              >
                <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.07]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#DFF77B] shrink-0" />
                  <input
                    type="text"
                    value={section.title}
                    onChange={(e) =>
                      handleUpdateSectionTitle(secIdx, e.target.value)
                    }
                    placeholder="عنوان القسم (مثلاً: الصباح، قبل التمرين، بعد التمرين)..."
                    className="glass-input flex-1 min-h-[42px] rounded-xl px-3 text-sm font-bold"
                  />
                  <button
                    type="button"
                    disabled={secIdx === 0}
                    onClick={() => handleMoveSection(secIdx, -1)}
                    className="w-9 h-9 rounded-xl bg-white/[0.05] text-zinc-300 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                    aria-label="تحريك القسم للأعلى"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={secIdx === sections.length - 1}
                    onClick={() => handleMoveSection(secIdx, 1)}
                    className="w-9 h-9 rounded-xl bg-white/[0.05] text-zinc-300 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                    aria-label="تحريك القسم للأسفل"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(secIdx)}
                    className="w-9 h-9 rounded-xl bg-[#EF4444]/10 text-[#FCA5A5] hover:bg-[#EF4444]/20 flex items-center justify-center"
                    aria-label="حذف القسم"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {items.map((item, itemIdx) => (
                    <div
                      key={itemIdx}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl bg-black/20 border border-white/[0.06] p-2.5"
                    >
                      <div className="flex items-center gap-2 flex-1">
                        <span className="w-7 h-7 rounded-lg glass-icon-pill text-xs font-bold text-[#DFF77B] flex items-center justify-center tabular-nums shrink-0">
                          {itemIdx + 1}
                        </span>
                        <input
                          type="text"
                          value={item.text}
                          onChange={(e) =>
                            handleUpdateItem(
                              secIdx,
                              itemIdx,
                              'text',
                              e.target.value
                            )
                          }
                          placeholder="اسم المكمل (مثلاً: كرياتين 5 غرام)"
                          className="glass-input flex-1 min-h-[40px] rounded-xl px-3 text-sm"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 sm:w-5/12">
                        <input
                          type="text"
                          value={item.details || ''}
                          onChange={(e) =>
                            handleUpdateItem(
                              secIdx,
                              itemIdx,
                              'details',
                              e.target.value
                            )
                          }
                          placeholder="الجرعة / التوقيت (اختياري)"
                          className="glass-input flex-1 min-h-[40px] rounded-xl px-3 text-xs"
                        />
                        <button
                          type="button"
                          disabled={itemIdx === 0}
                          onClick={() => handleMoveItem(secIdx, itemIdx, -1)}
                          className="w-8 h-8 rounded-lg bg-white/[0.05] text-zinc-300 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center shrink-0"
                          aria-label="أعلى"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={itemIdx === items.length - 1}
                          onClick={() => handleMoveItem(secIdx, itemIdx, 1)}
                          className="w-8 h-8 rounded-lg bg-white/[0.05] text-zinc-300 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center shrink-0"
                          aria-label="أسفل"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(secIdx, itemIdx)}
                          className="w-8 h-8 rounded-lg bg-[#EF4444]/10 text-[#FCA5A5] hover:bg-[#EF4444]/20 flex items-center justify-center shrink-0"
                          aria-label="حذف العنصر"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <GlassButton
                  variant="glass"
                  size="sm"
                  onClick={() => handleAddItem(secIdx)}
                >
                  <Plus className="w-3.5 h-3.5 text-[#DFF77B]" />
                  <span>إضافة مكمل / عنصر</span>
                </GlassButton>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Module 5A: Master Supplements / Custom Schedule Templates Manager
 */
export default function CustomScheduleManager() {
  const { toast } = useToast();

  const [templates, setTemplates] = useState([]);
  const [defaultTabTitle, setDefaultTabTitle] = useState('جدول المكملات');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [isCreating, setIsCreating] = useState(false);

  const [tabTitle, setTabTitle] = useState('جدول المكملات');
  const [notes, setNotes] = useState('');
  const [sections, setSections] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      const [tplRes, settingRes] = await Promise.all([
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

      if (!active) return;

      const defTitle = settingRes.data?.value || 'جدول المكملات';
      setDefaultTabTitle(defTitle);

      if (tplRes.error) {
        toast.error('تعذر تحميل قوالب جدول المكملات.');
      } else {
        const list = tplRes.data || [];
        setTemplates(list);
        if (list[0]) {
          setSelectedId(list[0].id);
          setTabTitle(list[0].tab_title || defTitle);
          setNotes(list[0].notes || '');
          setSections(Array.isArray(list[0].sections) ? list[0].sections : []);
        }
      }
      setLoading(false);
    }

    init();
    return () => {
      active = false;
    };
  }, [toast]);

  const missingStarterSupplements = useMemo(() => {
    const existing = new Set(templates.map((t) => (t.tab_title || '').trim()));
    return STARTER_SUPPLEMENTS_TEMPLATES.filter(
      (tpl) => !existing.has(tpl.tab_title.trim())
    );
  }, [templates]);

  const handleSeedStarterSupplements = async () => {
    if (missingStarterSupplements.length === 0) return;
    setSeeding(true);
    const { data, error } = await supabase
      .from('custom_schedule_templates')
      .insert(missingStarterSupplements)
      .select('*');

    setSeeding(false);

    if (error) {
      toast.error(error.message || 'تعذر إضافة قوالب المكملات الجاهزة.');
      return;
    }

    const inserted = data || [];
    setTemplates((prev) => [...inserted, ...prev]);
    if (inserted[0]) {
      setIsCreating(false);
      setSelectedId(inserted[0].id);
      setTabTitle(inserted[0].tab_title || defaultTabTitle);
      setNotes(inserted[0].notes || '');
      setSections(
        Array.isArray(inserted[0].sections) ? inserted[0].sections : []
      );
    }
    toast.success(`تمت إضافة ${inserted.length} قوالب مكملات جاهزة وقابلة للتعديل`);
  };

  const handleSelectTemplate = (tpl) => {
    setIsCreating(false);
    setSelectedId(tpl.id);
    setTabTitle(tpl.tab_title || defaultTabTitle);
    setNotes(tpl.notes || '');
    setSections(Array.isArray(tpl.sections) ? tpl.sections : []);
  };

  const handleStartNew = () => {
    setIsCreating(true);
    setSelectedId(null);
    setTabTitle(defaultTabTitle);
    setNotes('');
    setSections([
      {
        title: 'الصباح',
        items: [{ order: 1, text: '', details: '' }],
      },
    ]);
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!tabTitle.trim()) {
      toast.error('يرجى إدخال اسم الجدول.');
      return;
    }

    setSaving(true);
    const payload = {
      tab_title: tabTitle.trim(),
      notes: notes.trim(),
      sections: normalizeSections(sections),
    };

    if (isCreating || !selectedId) {
      const { data, error } = await supabase
        .from('custom_schedule_templates')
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
      setSections(data.sections || []);
      toast.success(`تم إنشاء قالب "${data.tab_title}"`);
    } else {
      const { data, error } = await supabase
        .from('custom_schedule_templates')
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
      setSections(data.sections || []);
      toast.success('تم تحديث القالب بنجاح');
    }
  };

  const handleDeleteTemplate = async () => {
    if (!selectedId) return;
    setDeleting(true);
    const { error } = await supabase
      .from('custom_schedule_templates')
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
    toast.success('تم حذف القالب');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <GlassIconPill className="w-12 h-12" tone="lime">
            <Pill className="w-5 h-5" />
          </GlassIconPill>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-[#F4F4F5]">
              مكتبة جدول المكملات
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              يظهر جدول المكملات داخل تبويب النظام الغذائي لدى المشترك مع زر
              التبديل السريع بين النظام والمكملات
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {missingStarterSupplements.length > 0 && (
            <GlassButton
              variant="blue"
              size="md"
              loading={seeding}
              onClick={handleSeedStarterSupplements}
            >
              <Download className="w-4 h-4" />
              <span>
                إضافة قوالب المكملات ({missingStarterSupplements.length})
              </span>
            </GlassButton>
          )}
          <GlassButton variant="primary" size="md" onClick={handleStartNew}>
            <Plus className="w-4 h-4" />
            <span>قالب مكملات جديد</span>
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
                قوالب المكملات المحفوظة
              </h2>
              <GlassBadge variant="blue" className="tabular-nums">
                {templates.length}
              </GlassBadge>
            </div>

            {templates.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs text-[#A1A1AA]">
                  لا توجد قوالب مكملات بعد.
                </p>
                <GlassButton
                  variant="blue"
                  size="sm"
                  loading={seeding}
                  onClick={handleSeedStarterSupplements}
                  className="w-full"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل قوالب المكملات الجاهزة</span>
                </GlassButton>
              </div>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {templates.map((tpl) => {
                  const active = !isCreating && selectedId === tpl.id;
                  const count = Array.isArray(tpl.sections)
                    ? tpl.sections.length
                    : 0;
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
                        {tpl.tab_title}
                      </p>
                      <p className="text-[11px] text-[#A1A1AA] mt-1 tabular-nums">
                        {count} أقسام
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
                icon={Pill}
                title="ابدأ بقوالب المكملات الجاهزة أو أنشئ قالباً جديداً"
                description="أضف قوالب المكملات الجاهزة بنقرة واحدة وعدّل أي مكمل أو جرعة بحرية."
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <GlassButton
                      variant="primary"
                      loading={seeding}
                      onClick={handleSeedStarterSupplements}
                    >
                      <Download className="w-4 h-4" />
                      <span>إضافة قوالب المكملات الجاهزة</span>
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
                    {isCreating ? 'إنشاء قالب مكملات جديد' : 'تعديل القالب'}
                  </h2>
                  <div className="flex items-center gap-2">
                    {!isCreating && selectedId && (
                      <GlassButton
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteDialogOpen(true)}
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>حذف</span>
                      </GlassButton>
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
                  label="اسم الجدول (يظهر بزر التبديل داخل النظام الغذائي)"
                  required
                  placeholder="مثال: جدول المكملات"
                  value={tabTitle}
                  onChange={(e) => setTabTitle(e.target.value)}
                />

                <GlassTextarea
                  label="ملاحظات وإرشادات الاستخدام"
                  rows={2}
                  placeholder="مثال: شرب 4 لتر ماء يومياً..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <SectionsBuilder sections={sections} onChange={setSections} />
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
        title="حذف القالب"
        description="سيتم حذف هذا القالب من المكتبة فقط دون التأثير على جداول المشتركين الحالية."
        confirmText="نعم، حذف"
      />
    </div>
  );
}
