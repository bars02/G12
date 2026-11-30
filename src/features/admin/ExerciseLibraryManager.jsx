import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dumbbell,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Search,
  Layers,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import {
  ConfirmDialog,
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassInput,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

export default function ExerciseLibraryManager() {
  const { toast } = useToast();

  const [sections, setSections] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSectionId, setSelectedSectionId] = useState(null);

  // Add/Edit Section state
  const [newSectionName, setNewSectionName] = useState('');
  const [addingSection, setAddingSection] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState(null);
  const [editingSectionName, setEditingSectionName] = useState('');

  // Add/Edit Exercise state
  const [newExName, setNewExName] = useState('');
  const [newExNote, setNewExNote] = useState('');
  const [addingExercise, setAddingExercise] = useState(false);
  const [editingExId, setEditingExId] = useState(null);
  const [editingExName, setEditingExName] = useState('');
  const [editingExNote, setEditingExNote] = useState('');
  const [searchEx, setSearchEx] = useState('');

  // Confirm delete state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    const [secRes, exRes] = await Promise.all([
      supabase
        .from('muscle_sections')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('exercises')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

    if (secRes.error || exRes.error) {
      toast.error('تعذر تحميل مكتبة التمارين.');
    } else {
      const secs = secRes.data || [];
      setSections(secs);
      setExercises(exRes.data || []);
      setSelectedSectionId((prev) =>
        prev && secs.some((s) => s.id === prev) ? prev : secs[0]?.id || null
      );
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const exerciseCountBySection = useMemo(() => {
    const map = {};
    exercises.forEach((ex) => {
      map[ex.section_id] = (map[ex.section_id] || 0) + 1;
    });
    return map;
  }, [exercises]);

  const selectedSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) || null,
    [sections, selectedSectionId]
  );

  const visibleExercises = useMemo(() => {
    if (!selectedSectionId) return [];
    const q = searchEx.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (ex.section_id !== selectedSectionId) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        (ex.default_note || '').toLowerCase().includes(q)
      );
    });
  }, [exercises, selectedSectionId, searchEx]);

  const handleCreateSection = async (e) => {
    e.preventDefault();
    const name = newSectionName.trim();
    if (!name) return;

    setAddingSection(true);
    const nextOrder =
      sections.length > 0
        ? Math.max(...sections.map((s) => s.sort_order ?? 0)) + 1
        : 1;

    const { data, error } = await supabase
      .from('muscle_sections')
      .insert({ name, sort_order: nextOrder })
      .select('*')
      .single();

    setAddingSection(false);

    if (error) {
      toast.error(
        error.code === '23505'
          ? 'يوجد قسم بنفس الاسم بالفعل.'
          : error.message || 'تعذر إنشاء القسم.'
      );
      return;
    }

    setSections((prev) => [...prev, data]);
    setSelectedSectionId(data.id);
    setNewSectionName('');
    toast.success(`تم إنشاء قسم "${data.name}"`);
  };

  const handleSaveSectionName = async (sectionId) => {
    const name = editingSectionName.trim();
    if (!name) return;

    const { data, error } = await supabase
      .from('muscle_sections')
      .update({ name })
      .eq('id', sectionId)
      .select('*')
      .single();

    if (error) {
      toast.error(
        error.code === '23505'
          ? 'يوجد قسم آخر بنفس الاسم.'
          : error.message || 'تعذر تعديل القسم.'
      );
      return;
    }

    setSections((prev) => prev.map((s) => (s.id === sectionId ? data : s)));
    setEditingSectionId(null);
    toast.success('تم تعديل اسم القسم');
  };

  const handleAddExercise = async (e) => {
    e.preventDefault();
    const name = newExName.trim();
    if (!name || !selectedSectionId) return;

    setAddingExercise(true);
    const sectionExercises = exercises.filter(
      (ex) => ex.section_id === selectedSectionId
    );
    const nextOrder =
      sectionExercises.length > 0
        ? Math.max(...sectionExercises.map((ex) => ex.sort_order ?? 0)) + 1
        : 1;

    const { data, error } = await supabase
      .from('exercises')
      .insert({
        section_id: selectedSectionId,
        name,
        default_note: newExNote.trim(),
        sort_order: nextOrder,
      })
      .select('*')
      .single();

    setAddingExercise(false);

    if (error) {
      toast.error(error.message || 'تعذر إضافة التمرين.');
      return;
    }

    setExercises((prev) => [...prev, data]);
    setNewExName('');
    setNewExNote('');
    toast.success(`تمت إضافة "${data.name}" إلى المكتبة`);
  };

  const handleSaveExercise = async (exId) => {
    const name = editingExName.trim();
    if (!name) return;

    const { data, error } = await supabase
      .from('exercises')
      .update({ name, default_note: editingExNote.trim() })
      .eq('id', exId)
      .select('*')
      .single();

    if (error) {
      toast.error(error.message || 'تعذر تحديث التمرين.');
      return;
    }

    setExercises((prev) => prev.map((ex) => (ex.id === exId ? data : ex)));
    setEditingExId(null);
    toast.success('تم تحديث التمرين');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    if (deleteTarget.type === 'section') {
      const { error } = await supabase
        .from('muscle_sections')
        .delete()
        .eq('id', deleteTarget.id);

      setDeleting(false);
      if (error) {
        toast.error(error.message || 'تعذر حذف القسم.');
        return;
      }

      const remaining = sections.filter((s) => s.id !== deleteTarget.id);
      setSections(remaining);
      setExercises((prev) =>
        prev.filter((ex) => ex.section_id !== deleteTarget.id)
      );
      if (selectedSectionId === deleteTarget.id) {
        setSelectedSectionId(remaining[0]?.id || null);
      }
      toast.success('تم حذف القسم بنجاح (كورسات المشتركين الحالية محفوظة)');
    } else {
      const { error } = await supabase
        .from('exercises')
        .delete()
        .eq('id', deleteTarget.id);

      setDeleting(false);
      if (error) {
        toast.error(error.message || 'تعذر حذف التمرين.');
        return;
      }

      setExercises((prev) => prev.filter((ex) => ex.id !== deleteTarget.id));
      toast.success('تم حذف التمرين من المكتبة');
    }

    setDeleteTarget(null);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <GlassIconPill className="w-12 h-12" tone="lime">
          <Dumbbell className="w-5 h-5" />
        </GlassIconPill>
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#F4F4F5]">
            مكتبة التمارين والأقسام
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            أنشئ الأقسام والتمارين مرة واحدة وأعد استخدامها في كورسات جميع
            المشتركين بنقرة واحدة
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <Skeleton className="md:col-span-5 h-96 rounded-3xl" />
          <Skeleton className="md:col-span-7 h-96 rounded-3xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Right Pane (RTL start): Muscle Sections */}
          <GlassCard className="md:col-span-5 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#DFF77B]" />
                <span>الأقسام العضلية</span>
              </h2>
              <GlassBadge variant="blue" className="tabular-nums">
                {sections.length} أقسام
              </GlassBadge>
            </div>

            {/* Create Section Form */}
            <form onSubmit={handleCreateSection} className="flex gap-2">
              <input
                type="text"
                placeholder="اسم قسم جديد (مثلاً: الكارديو)..."
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                className="glass-input flex-1 min-h-[44px] rounded-2xl px-3.5 py-2 text-sm"
              />
              <GlassButton
                type="submit"
                variant="primary"
                size="md"
                loading={addingSection}
                disabled={!newSectionName.trim()}
              >
                <Plus className="w-4 h-4" />
                <span>إنشاء</span>
              </GlassButton>
            </form>

            {/* Sections List */}
            <div className="space-y-2 max-h-[60vh] overflow-y-auto pl-1">
              {sections.map((section) => {
                const isSelected = section.id === selectedSectionId;
                const isEditing = editingSectionId === section.id;

                return (
                  <div
                    key={section.id}
                    className={`rounded-2xl border transition-all p-2.5 flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#DFF77B]/12 border-[#DFF77B]/40'
                        : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          value={editingSectionName}
                          onChange={(e) =>
                            setEditingSectionName(e.target.value)
                          }
                          className="glass-input flex-1 min-h-[40px] rounded-xl px-3 text-sm"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSectionName(section.id)}
                          className="w-10 h-10 rounded-xl bg-[#DFF77B] text-[#09090B] flex items-center justify-center"
                          aria-label="حفظ"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSectionId(null)}
                          className="w-10 h-10 rounded-xl bg-white/10 text-zinc-300 flex items-center justify-center"
                          aria-label="إلغاء"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedSectionId(section.id)}
                          className="flex-1 min-h-[40px] text-right flex items-center justify-between gap-2 px-1.5"
                        >
                          <span
                            className={`text-sm font-bold ${
                              isSelected ? 'text-[#DFF77B]' : 'text-[#F4F4F5]'
                            }`}
                          >
                            {section.name}
                          </span>
                          <GlassBadge
                            variant={isSelected ? 'lime' : 'neutral'}
                            className="tabular-nums text-[11px]"
                          >
                            {exerciseCountBySection[section.id] || 0}
                          </GlassBadge>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSectionId(section.id);
                              setEditingSectionName(section.name);
                            }}
                            className="w-9 h-9 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                            aria-label="تعديل القسم"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                type: 'section',
                                id: section.id,
                                name: section.name,
                              })
                            }
                            className="w-9 h-9 rounded-xl text-zinc-400 hover:text-[#FCA5A5] hover:bg-[#EF4444]/15 flex items-center justify-center transition-colors"
                            aria-label="حذف القسم"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}

              {sections.length === 0 && (
                <p className="text-xs text-[#A1A1AA] text-center py-6">
                  ابدأ بإنشاء أول قسم عضلي من الحقل أعلاه.
                </p>
              )}
            </div>
          </GlassCard>

          {/* Left Pane: Exercises inside Selected Section */}
          <GlassCard elevated className="md:col-span-7 p-5 space-y-4">
            {!selectedSection ? (
              <EmptyState
                icon={Dumbbell}
                title="اختر قسماً لعرض تمارينه"
                description="اضغط على أي قسم من القائمة لإضافة أو تعديل تمارينه."
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                  <div>
                    <h2 className="text-lg font-bold text-[#F4F4F5]">
                      تمارين قسم: {selectedSection.name}
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-0.5 tabular-nums">
                      {exerciseCountBySection[selectedSection.id] || 0} تمرين
                      محفوظ
                    </p>
                  </div>

                  <div className="relative w-full sm:w-56">
                    <Search className="w-4 h-4 text-[#A1A1AA] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      placeholder="بحث داخل القسم..."
                      value={searchEx}
                      onChange={(e) => setSearchEx(e.target.value)}
                      className="glass-input w-full min-h-[42px] rounded-xl pr-10 pl-3 text-xs"
                    />
                  </div>
                </div>

                {/* Add Exercise Form */}
                <form
                  onSubmit={handleAddExercise}
                  className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <GlassInput
                      placeholder="اسم التمرين (مثلاً: بنش برس مستوي بار)"
                      value={newExName}
                      onChange={(e) => setNewExName(e.target.value)}
                    />
                    <GlassInput
                      placeholder="ملاحظة افتراضية (اختياري)"
                      value={newExNote}
                      onChange={(e) => setNewExNote(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end">
                    <GlassButton
                      type="submit"
                      variant="primary"
                      size="md"
                      loading={addingExercise}
                      disabled={!newExName.trim()}
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة تمرين</span>
                    </GlassButton>
                  </div>
                </form>

                {/* Exercises List */}
                <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pl-1">
                  {visibleExercises.length === 0 ? (
                    <div className="text-center py-8 text-sm text-[#A1A1AA]">
                      {searchEx
                        ? 'لا توجد تمارين مطابقة للبحث.'
                        : `لا توجد تمارين مضافة في قسم "${selectedSection.name}" بعد.`}
                    </div>
                  ) : (
                    visibleExercises.map((ex, idx) => {
                      const isEditing = editingExId === ex.id;

                      return (
                        <div
                          key={ex.id}
                          className="rounded-2xl bg-white/[0.035] border border-white/[0.08] p-3.5"
                        >
                          {isEditing ? (
                            <div className="space-y-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <GlassInput
                                  value={editingExName}
                                  onChange={(e) =>
                                    setEditingExName(e.target.value)
                                  }
                                  placeholder="اسم التمرين"
                                  autoFocus
                                />
                                <GlassInput
                                  value={editingExNote}
                                  onChange={(e) =>
                                    setEditingExNote(e.target.value)
                                  }
                                  placeholder="ملاحظة افتراضية"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <GlassButton
                                  variant="glass"
                                  size="sm"
                                  onClick={() => setEditingExId(null)}
                                >
                                  إلغاء
                                </GlassButton>
                                <GlassButton
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleSaveExercise(ex.id)}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>حفظ</span>
                                </GlassButton>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-[#F4F4F5]">
                                  <span className="text-xs text-[#A1A1AA] ml-2 tabular-nums">
                                    {idx + 1}.
                                  </span>
                                  {ex.name}
                                </p>
                                {ex.default_note && (
                                  <p className="text-xs text-[#A1A1AA] mt-1">
                                    {ex.default_note}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExId(ex.id);
                                    setEditingExName(ex.name);
                                    setEditingExNote(ex.default_note || '');
                                  }}
                                  className="w-10 h-10 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                                  aria-label="تعديل التمرين"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: 'exercise',
                                      id: ex.id,
                                      name: ex.name,
                                    })
                                  }
                                  className="w-10 h-10 rounded-xl text-zinc-400 hover:text-[#FCA5A5] hover:bg-[#EF4444]/15 flex items-center justify-center transition-colors"
                                  aria-label="حذف التمرين"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </GlassCard>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={
          deleteTarget?.type === 'section'
            ? `حذف قسم "${deleteTarget?.name}"`
            : `حذف تمرين "${deleteTarget?.name}"`
        }
        description={
          deleteTarget?.type === 'section'
            ? 'سيتم حذف القسم وجميع التمارين المرتبطة به من المكتبة فقط. كورسات المشتركين الحالية لن تتأثر لأنها محفوظة بنسخ مستقلة.'
            : 'سيتم حذف هذا التمرين من المكتبة فقط دون التأثير على كورسات المشتركين الحالية.'
        }
        confirmText="نعم، حذف"
      />
    </div>
  );
}
