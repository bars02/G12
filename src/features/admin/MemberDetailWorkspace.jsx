import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Dumbbell,
  UtensilsCrossed,
  Pill,
  Phone,
  MessageCircle,
  Trophy,
  Target,
  Ruler,
  Scale,
  ShieldOff,
  CheckCircle2,
  FileText,
  Archive,
  Star,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { openDirectWhatsAppChat } from '../../lib/whatsapp';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
} from '../../components/ui/GlassPrimitives';
import CourseBuilder from './CourseBuilder';
import CourseArchivePanel from './CourseArchivePanel';
import MemberDietEditor from './MemberDietEditor';
import MemberCustomScheduleEditor from './MemberCustomScheduleEditor';

export default function MemberDetailWorkspace({
  member,
  onBack,
  onMemberUpdated,
}) {
  const { profile: currentAdmin } = useAuth();
  const { toast } = useToast();

  const [subTab, setSubTab] = useState('course'); // 'course' | 'archives' | 'nutrition'
  const [nutritionView, setNutritionView] = useState('diet'); // 'diet' | 'supplements'
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [togglingStar, setTogglingStar] = useState(false);
  const [archiveCount, setArchiveCount] = useState(0);
  const [archiveRefreshKey, setArchiveRefreshKey] = useState(0);
  const [pendingCloneArchive, setPendingCloneArchive] = useState(null);

  const fetchArchiveCount = useCallback(async () => {
    const { count, error } = await supabase
      .from('member_course_archives')
      .select('id', { count: 'exact', head: true })
      .eq('member_id', member.id);

    if (!error && typeof count === 'number') {
      setArchiveCount(count);
    }
  }, [member.id]);

  useEffect(() => {
    fetchArchiveCount();
  }, [fetchArchiveCount, archiveRefreshKey]);

  const isSelf = member.id === currentAdmin?.id || member.role === 'admin';
  const isSuspended = member.status === 'suspended';
  const isStarred = Boolean(member.is_starred);

  const handleToggleStar = async () => {
    if (isSelf || togglingStar) return;
    const nextStarred = !isStarred;
    setTogglingStar(true);
    const { data, error } = await supabase
      .from('profiles')
      .update({ is_starred: nextStarred })
      .eq('id', member.id)
      .select('*')
      .single();
    setTogglingStar(false);

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (
        error.code === '42703' ||
        error.code === 'PGRST204' ||
        msg.includes('is_starred')
      ) {
        toast.error(
          'شغّل ملف supabase/upgrade_v4_starred_members.sql في Supabase لتفعيل التمييز بنجمة.'
        );
      } else {
        toast.error(error.message || 'تعذر تحديث النجمة.');
      }
      return;
    }

    onMemberUpdated?.(data);
    toast.success(
      nextStarred ? 'تمت إضافة المشترك إلى المميزين ⭐' : 'تمت إزالة النجمة'
    );
  };

  const handleToggleSuspend = async () => {
    if (isSelf) {
      toast.error('لا يمكنك إيقاف حساب الإدارة.');
      return;
    }

    const nextStatus = isSuspended ? 'approved' : 'suspended';
    setTogglingStatus(true);
    const { data, error } = await supabase
      .from('profiles')
      .update({ status: nextStatus })
      .eq('id', member.id)
      .select('*')
      .single();

    setTogglingStatus(false);

    if (error) {
      toast.error(error.message || 'تعذر تحديث حالة الحساب.');
      return;
    }

    onMemberUpdated?.(data);
    toast.success(
      nextStatus === 'approved'
        ? 'تم إعادة تفعيل حساب المشترك'
        : 'تم إيقاف حساب المشترك'
    );
  };

  const initials = (member.full_name || member.member_code || 'G')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top Bar Back Button */}
      <div className="flex items-center justify-between gap-3">
        <GlassButton variant="glass" size="md" onClick={onBack}>
          <ArrowRight className="w-4 h-4" />
          <span>العودة لقائمة المشتركين</span>
        </GlassButton>

        {!isSelf && (
          <div className="flex items-center gap-2 flex-wrap">
            {member.status === 'approved' && (
              <GlassButton
                variant="glass"
                size="md"
                loading={togglingStar}
                onClick={handleToggleStar}
                className={
                  isStarred
                    ? 'border-yellow-400/50 bg-yellow-400/15 text-yellow-200'
                    : 'border-white/15 text-[#D4D4D8]'
                }
              >
                <Star
                  className={`w-4 h-4 ${
                    isStarred ? 'fill-yellow-300 text-yellow-300' : ''
                  }`}
                />
                <span>{isStarred ? 'مشترك مميز' : 'تمييز بنجمة'}</span>
              </GlassButton>
            )}

            <GlassButton
              variant={isSuspended ? 'primary' : 'danger'}
              size="md"
              loading={togglingStatus}
              onClick={handleToggleSuspend}
            >
              {isSuspended ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>إعادة تفعيل الحساب</span>
                </>
              ) : (
                <>
                  <ShieldOff className="w-4 h-4" />
                  <span>إيقاف الحساب</span>
                </>
              )}
            </GlassButton>
          </div>
        )}
      </div>

      {/* Member Summary Header Card */}
      <GlassCard elevated className="p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {member.avatar_url ? (
              <img
                src={member.avatar_url}
                alt={member.full_name || member.member_code}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-white/15 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl glass-icon-pill flex items-center justify-center text-lg font-bold text-[#DFF77B] shrink-0">
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-[#F4F4F5] truncate">
                  {member.full_name || 'مشترك بدون اسم'}
                </h1>
                <GlassBadge variant="blue" className="tabular-nums font-bold">
                  {member.member_code}
                </GlassBadge>
                <GlassBadge
                  variant={
                    member.status === 'approved'
                      ? 'lime'
                      : member.status === 'suspended'
                      ? 'danger'
                      : 'amber'
                  }
                >
                  {member.status === 'approved'
                    ? 'نشط'
                    : member.status === 'suspended'
                    ? 'موقوف'
                    : 'قيد الانتظار'}
                </GlassBadge>
              </div>
            </div>
          </div>

          {member.phone && (
            <GlassButton
              variant="glass"
              size="md"
              onClick={() =>
                openDirectWhatsAppChat(
                  member.phone,
                  `مرحباً ${member.full_name || ''} 👋 من إدارة G12`
                )
              }
              className="border-[#25D366]/35 text-[#D4F9E2] hover:bg-[#25D366]/10 self-start lg:self-auto"
            >
              <MessageCircle className="w-4 h-4 text-[#25D366]" />
              <span>مراسلة واتساب</span>
            </GlassButton>
          )}
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-t border-white/[0.08]">
          <div className="rounded-2xl bg-white/[0.035] border border-white/[0.06] px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
              <Phone className="w-3.5 h-3.5 text-[#7CC4E8]" />
              الهاتف
            </span>
            <p
              dir="ltr"
              className="text-sm font-semibold text-[#F4F4F5] text-right tabular-nums mt-1 truncate"
            >
              {member.phone || '—'}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.035] border border-white/[0.06] px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
              <Ruler className="w-3.5 h-3.5 text-[#DFF77B]" />
              الطول
            </span>
            <p className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-1">
              {member.height_cm ? `${member.height_cm} سم` : '—'}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.035] border border-white/[0.06] px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
              <Scale className="w-3.5 h-3.5 text-[#DFF77B]" />
              الوزن
            </span>
            <p className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-1">
              {member.weight_kg ? `${member.weight_kg} كغم` : '—'}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.035] border border-white/[0.06] px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
              <Target className="w-3.5 h-3.5 text-[#7CC4E8]" />
              الهدف التدريبي
            </span>
            <p className="text-sm font-semibold text-[#F4F4F5] truncate mt-1">
              {member.training_goal || '—'}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.035] border border-white/[0.06] px-3 py-2.5 col-span-2 sm:col-span-1">
            <span className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
              <Trophy className="w-3.5 h-3.5 text-[#DFF77B]" />
              الجولات المكتملة
            </span>
            <p className="text-sm font-bold text-[#DFF77B] tabular-nums mt-1">
              {member.completed_cycles || 0}
            </p>
          </div>
        </div>

        {member.notes && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 flex items-start gap-2.5">
            <FileText className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
            <p className="text-xs text-[#E4E4E7] leading-relaxed whitespace-pre-line">
              <span className="font-semibold text-[#A1A1AA] ml-1.5">
                ملاحظات المشترك:
              </span>
              {member.notes}
            </p>
          </div>
        )}
      </GlassCard>

      {/* Main Sub-Tabs: Workout Course | Archives | Nutrition (Diet <-> Supplements) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('course')}
            className={`min-h-[48px] px-5 py-2.5 rounded-2xl text-sm font-bold border transition-all flex items-center gap-2.5 ${
              subTab === 'course'
                ? 'bg-[#DFF77B] text-[#09090B] border-[#DFF77B] shadow-limeglow'
                : 'glass-card text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <Dumbbell className="w-4 h-4" />
            <span>الكورس التدريبي</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('archives')}
            className={`min-h-[48px] px-5 py-2.5 rounded-2xl text-sm font-bold border transition-all flex items-center gap-2.5 ${
              subTab === 'archives'
                ? 'bg-[#DFF77B] text-[#09090B] border-[#DFF77B] shadow-limeglow'
                : 'glass-card text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <Archive className="w-4 h-4" />
            <span>أرشيف الكورسات</span>
            {archiveCount > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] tabular-nums font-bold ${
                  subTab === 'archives'
                    ? 'bg-[#09090B]/20 text-[#09090B]'
                    : 'bg-[#3981A8]/25 text-[#9CD4F0]'
                }`}
              >
                {archiveCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('nutrition')}
            className={`min-h-[48px] px-5 py-2.5 rounded-2xl text-sm font-bold border transition-all flex items-center gap-2.5 ${
              subTab === 'nutrition'
                ? 'bg-[#DFF77B] text-[#09090B] border-[#DFF77B] shadow-limeglow'
                : 'glass-card text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <UtensilsCrossed className="w-4 h-4" />
            <span>النظام الغذائي والمكملات</span>
          </button>
        </div>

        {/* Inner Segmented Switcher inside Nutrition tab */}
        {subTab === 'nutrition' && (
          <div className="glass-card rounded-2xl p-1 inline-grid grid-cols-2 gap-1 w-full sm:w-auto sm:min-w-[300px]">
            <button
              type="button"
              onClick={() => setNutritionView('diet')}
              className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                nutritionView === 'diet'
                  ? 'bg-[#3981A8]/35 text-[#F4F4F5] border border-[#3981A8]/60'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span>النظام الغذائي</span>
            </button>

            <button
              type="button"
              onClick={() => setNutritionView('supplements')}
              className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                nutritionView === 'supplements'
                  ? 'bg-[#3981A8]/35 text-[#F4F4F5] border border-[#3981A8]/60'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <Pill className="w-3.5 h-3.5" />
              <span>جدول المكملات</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Sub-Tab Workspace */}
      <div>
        {subTab === 'course' && (
          <CourseBuilder
            key={`course-${member.id}`}
            member={member}
            pendingCloneArchive={pendingCloneArchive}
            onCloneConsumed={() => setPendingCloneArchive(null)}
            onArchiveChanged={() => setArchiveRefreshKey((k) => k + 1)}
          />
        )}
        {subTab === 'archives' && (
          <CourseArchivePanel
            key={`archives-${member.id}-${archiveRefreshKey}`}
            member={member}
            onCountChange={setArchiveCount}
            onCloneToBuilder={(arc) => {
              setPendingCloneArchive(arc);
              setSubTab('course');
            }}
          />
        )}
        {subTab === 'nutrition' &&
          (nutritionView === 'diet' ? (
            <MemberDietEditor key={`diet-${member.id}`} member={member} />
          ) : (
            <MemberCustomScheduleEditor
              key={`supp-${member.id}`}
              member={member}
            />
          ))}
      </div>
    </div>
  );
}
