import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  ChevronLeft,
  Phone,
  Trophy,
  RefreshCw,
  RotateCcw,
  Calendar,
  Mail,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatFullArabicDate } from '../../lib/constants';
import { getCourseDurationStatus } from '../../lib/courseDates';
import { notifyMember } from '../../lib/notify';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

export default function MembersManager({
  onOpenMember,
  onPendingCountChange,
}) {
  const { profile: currentAdmin } = useAuth();
  const { toast } = useToast();

  const [members, setMembers] = useState([]);
  const [courseByMemberId, setCourseByMemberId] = useState({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [showUnconfirmed, setShowUnconfirmed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [mutatingId, setMutatingId] = useState(null);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    // Paginated fetch handles gyms scaling past PostgREST's 1000-row single-response cap
    const pageSize = 1000;
    let allRows = [];
    let from = 0;
    let fetchError = null;

    while (true) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'member')
        .order('created_at', { ascending: false })
        .range(from, from + pageSize - 1);

      if (error) {
        fetchError = error;
        break;
      }

      const chunk = data || [];
      allRows = allRows.concat(chunk);
      if (chunk.length < pageSize) break;
      from += pageSize;
    }

    if (fetchError) {
      toast.error('تعذر تحميل قائمة المشتركين.');
    } else {
      const list = allRows.filter((m) => m.role !== 'admin');
      setMembers(list);

      const { data: coursesData } = await supabase
        .from('member_courses')
        .select('*');
      if (Array.isArray(coursesData)) {
        const courseMap = {};
        coursesData.forEach((c) => {
          courseMap[c.member_id] = c;
        });
        setCourseByMemberId(courseMap);
      }

      const confirmedPending = list.filter(
        (m) => m.status === 'pending' && m.email_confirmed !== false
      ).length;
      onPendingCountChange?.(confirmedPending);

      setStatusFilter((prev) => {
        if (
          prev === 'pending' &&
          confirmedPending === 0 &&
          list.some((m) => m.status === 'approved')
        ) {
          return 'approved';
        }
        return prev;
      });
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onPendingCountChange]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const counts = useMemo(() => {
    const pending = members.filter(
      (m) => m.status === 'pending' && m.email_confirmed !== false
    ).length;
    const unconfirmed = members.filter(
      (m) => m.status === 'pending' && m.email_confirmed === false
    ).length;
    const approved = members.filter((m) => m.status === 'approved').length;
    const suspended = members.filter((m) => m.status === 'suspended').length;
    return { pending, unconfirmed, approved, suspended };
  }, [members]);

  useEffect(() => {
    onPendingCountChange?.(counts.pending);
  }, [counts.pending, onPendingCountChange]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (m.status !== statusFilter) return false;
      if (statusFilter === 'pending') {
        const isUnconfirmed = m.email_confirmed === false;
        if (!showUnconfirmed && isUnconfirmed) return false;
      }
      if (!q) return true;
      return (
        (m.full_name || '').toLowerCase().includes(q) ||
        (m.member_code || '').toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q)
      );
    });
  }, [members, statusFilter, showUnconfirmed, searchQuery]);

  const visibleMembers = useMemo(
    () => filteredMembers.slice(0, visibleLimit),
    [filteredMembers, visibleLimit]
  );

  useEffect(() => {
    setVisibleLimit(24);
  }, [statusFilter, searchQuery]);

  const handleChangeStatus = async (member, nextStatus) => {
    if (member.id === currentAdmin?.id && nextStatus === 'suspended') {
      toast.error('لا يمكنك إيقاف حساب الإدارة الخاص بك.');
      return;
    }

    setMutatingId(member.id);
    const prevMembers = members;

    setMembers((curr) =>
      curr.map((m) => (m.id === member.id ? { ...m, status: nextStatus } : m))
    );

    const { error } = await supabase
      .from('profiles')
      .update({ status: nextStatus })
      .eq('id', member.id);

    setMutatingId(null);

    if (error) {
      setMembers(prevMembers);
      toast.error(error.message || 'تعذر تحديث حالة المشترك.');
      return;
    }

    if (nextStatus === 'approved') {
      toast.success(`تم قبول وتفعيل ${member.full_name || member.member_code}`);
      notifyMember(member.id, {
        title: 'تم تفعيل حسابك في G12 🎉',
        body: 'يمكنك الآن الدخول ومتابعة كورسك التدريبي ونظامك الغذائي.',
        url: '/app/workout',
      });
    } else if (nextStatus === 'suspended') {
      toast.info(`تم إيقاف حساب ${member.full_name || member.member_code}`);
    }
  };

  const tabs = [
    {
      id: 'pending',
      label: 'طلبات الانتظار',
      count: counts.pending,
      Icon: Clock,
      tone: 'amber',
    },
    {
      id: 'approved',
      label: 'المشتركون النشطون',
      count: counts.approved,
      Icon: CheckCircle2,
      tone: 'lime',
    },
    {
      id: 'suspended',
      label: 'الموقوفون',
      count: counts.suspended,
      Icon: ShieldAlert,
      tone: 'danger',
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <GlassIconPill className="w-12 h-12" tone="lime">
            <Users className="w-5 h-5" />
          </GlassIconPill>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-[#F4F4F5]">
              المشتركون والطلبات
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              إدارة طلبات الانضمام وبناء الكورسات والأنظمة الغذائية لكل مشترك
            </p>
          </div>
        </div>

        <GlassButton
          variant="glass"
          size="md"
          onClick={fetchMembers}
          loading={loading}
          className="self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          <span>تحديث</span>
        </GlassButton>
      </div>

      {/* Filter Pills + Search */}
      <GlassCard className="p-4 space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map(({ id, label, count, Icon, tone }) => {
            const active = statusFilter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`min-h-[44px] px-4 py-2 rounded-2xl text-sm font-semibold border transition-all flex items-center gap-2 ${
                  active
                    ? 'bg-[#DFF77B]/16 border-[#DFF77B]/45 text-[#DFF77B]'
                    : 'bg-white/[0.04] border-white/10 text-[#A1A1AA] hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
                <GlassBadge
                  variant={active ? 'lime' : tone}
                  className="tabular-nums px-2 py-0.5 text-[11px]"
                >
                  {count}
                </GlassBadge>
              </button>
            );
          })}

          {statusFilter === 'pending' && counts.unconfirmed > 0 && (
            <button
              type="button"
              onClick={() => setShowUnconfirmed((v) => !v)}
              className={`min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-semibold border transition-all flex items-center gap-2 ${
                showUnconfirmed
                  ? 'bg-[#3981A8]/20 border-[#3981A8]/50 text-[#9CD4F0]'
                  : 'bg-white/[0.03] border-white/10 text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>
                {showUnconfirmed
                  ? `إخفاء غير المؤكدة (${counts.unconfirmed})`
                  : `بانتظار تأكيد الإيميل (${counts.unconfirmed})`}
              </span>
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            placeholder="ابحث بالاسم، رقم الهاتف، أو المعرّف (G12-1001)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="glass-input w-full min-h-[46px] rounded-2xl pr-11 pl-4 py-2.5 text-sm"
          />
        </div>
      </GlassCard>

      {/* Members Grid (Zero emails displayed anywhere) */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <Skeleton className="h-40 rounded-3xl" />
          <Skeleton className="h-40 rounded-3xl" />
          <Skeleton className="h-40 rounded-3xl" />
        </div>
      ) : filteredMembers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            searchQuery
              ? 'لا توجد نتائج مطابقة للبحث'
              : statusFilter === 'pending'
              ? 'لا توجد طلبات انتظار حالياً'
              : statusFilter === 'approved'
              ? 'لا يوجد مشتركون نشطون بعد'
              : 'لا يوجد مشتركون موقوفون'
          }
          description={
            searchQuery
              ? 'جرّب البحث باسم آخر أو معرّف مشترك مختلف.'
              : 'عند تسجيل مشتركين جدد سيظهرون هنا فوراً.'
          }
        />
      ) : (
        <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleMembers.map((member) => {
            const initials = (member.full_name || member.member_code || 'G')
              .trim()
              .slice(0, 2)
              .toUpperCase();

            if (member.status === 'pending') {
              return (
                <GlassCard
                  key={member.id}
                  elevated
                  className="p-4 flex flex-col justify-between gap-4 border-amber-400/25"
                >
                  <div className="flex items-start gap-3">
                    {member.avatar_url ? (
                      <img
                        src={member.avatar_url}
                        alt={member.full_name || member.member_code}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-2xl object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl glass-icon-pill flex items-center justify-center text-sm font-bold text-[#DFF77B] shrink-0">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#F4F4F5] truncate">
                          {member.full_name || 'مشترك جديد'}
                        </h3>
                        <GlassBadge
                          variant="blue"
                          className="tabular-nums text-[10px] shrink-0"
                        >
                          {member.member_code}
                        </GlassBadge>
                      </div>

                      {member.phone && (
                        <p className="text-xs text-[#E4E4E7] mt-1.5 flex items-center gap-1.5 tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-[#7CC4E8] shrink-0" />
                          <span dir="ltr">{member.phone}</span>
                        </p>
                      )}

                      <p className="text-[11px] text-[#A1A1AA]/80 mt-1">
                        تاريخ التسجيل: {formatFullArabicDate(member.created_at)}
                      </p>
                      {member.email_confirmed === false && (
                        <GlassBadge
                          variant="amber"
                          className="mt-1.5 text-[10px]"
                        >
                          <Mail className="w-3 h-3" />
                          <span>لم يؤكد بريده الإلكتروني بعد</span>
                        </GlassBadge>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.07]">
                    <GlassButton
                      variant="primary"
                      size="md"
                      loading={mutatingId === member.id}
                      onClick={() => handleChangeStatus(member, 'approved')}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>قبول وتفعيل</span>
                    </GlassButton>
                    <GlassButton
                      variant="danger"
                      size="md"
                      loading={mutatingId === member.id}
                      onClick={() => handleChangeStatus(member, 'suspended')}
                    >
                      <XCircle className="w-4 h-4" />
                      <span>رفض / إيقاف</span>
                    </GlassButton>
                  </div>
                </GlassCard>
              );
            }

            return (
              <GlassCard
                key={member.id}
                className="p-4 flex flex-col justify-between gap-3.5 hover:border-white/20 transition-all"
              >
                <button
                  type="button"
                  onClick={() => onOpenMember(member)}
                  className="text-right w-full group"
                >
                  <div className="flex items-start gap-3">
                    {member.avatar_url ? (
                      <img
                        src={member.avatar_url}
                        alt={member.full_name || member.member_code}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-2xl object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl glass-icon-pill flex items-center justify-center text-sm font-bold text-[#DFF77B] shrink-0">
                        {initials}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-[#F4F4F5] group-hover:text-[#DFF77B] transition-colors truncate">
                        {member.full_name || 'بدون اسم بعد'}
                      </h3>

                      <div className="flex items-center gap-1.5 flex-wrap mt-2">
                        <GlassBadge
                          variant="blue"
                          className="tabular-nums text-[10px] font-bold"
                        >
                          {member.member_code}
                        </GlassBadge>
                        <GlassBadge
                          variant="neutral"
                          className="tabular-nums text-[10px]"
                        >
                          <Trophy className="w-3 h-3 text-[#DFF77B]" />
                          <span>{member.completed_cycles || 0} جولات</span>
                        </GlassBadge>
                        {courseByMemberId[member.id] && (() => {
                          const dur = getCourseDurationStatus(
                            courseByMemberId[member.id]
                          );
                          if (!dur.durationDays && !dur.startDate) return null;
                          return (
                            <GlassBadge
                              variant={dur.badgeVariant}
                              className="tabular-nums text-[10px]"
                            >
                              <Calendar className="w-3 h-3" />
                              <span>{dur.label}</span>
                            </GlassBadge>
                          );
                        })()}
                      </div>
                    </div>

                    <ChevronLeft className="w-5 h-5 text-[#A1A1AA] group-hover:text-[#DFF77B] shrink-0 mt-1 transition-colors" />
                  </div>

                  {/* Quick Bio Metrics */}
                  <div className="mt-3 pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2 text-xs text-[#A1A1AA]">
                    <span className="inline-flex items-center gap-1 truncate tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#7CC4E8] shrink-0" />
                      <span dir="ltr">{member.phone || '—'}</span>
                    </span>
                    <span className="tabular-nums shrink-0">
                      {member.height_cm ? `${member.height_cm} سم` : '—'} •{' '}
                      {member.weight_kg ? `${member.weight_kg} كغم` : '—'}
                    </span>
                  </div>
                </button>

                {member.status === 'suspended' && (
                  <div className="pt-1 flex items-center gap-2">
                    <GlassButton
                      variant="primary"
                      size="sm"
                      loading={mutatingId === member.id}
                      onClick={() => handleChangeStatus(member, 'approved')}
                      className="flex-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إعادة تفعيل</span>
                    </GlassButton>
                    <GlassButton
                      variant="glass"
                      size="sm"
                      onClick={() => onOpenMember(member)}
                    >
                      عرض الملف
                    </GlassButton>
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>

        {filteredMembers.length > visibleLimit && (
          <div className="flex justify-center pt-2">
            <GlassButton
              variant="glass"
              size="md"
              onClick={() => setVisibleLimit((n) => n + 24)}
            >
              <span>
                عرض المزيد ({filteredMembers.length - visibleLimit} متبقٍ)
              </span>
            </GlassButton>
          </div>
        )}
        </div>
      )}
    </div>
  );
}
