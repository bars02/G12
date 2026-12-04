import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Star,
  Dumbbell,
  Archive,
  X,
  Filter,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatFullArabicDate } from '../../lib/constants';
import { getCourseDurationStatus } from '../../lib/courseDates';
import { normalizeDigits } from '../../lib/whatsapp';
import { notifyMember } from '../../lib/notify';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

function isIncompleteOrUnconfirmedPending(m) {
  if (!m || m.status !== 'pending') return false;
  if (m.email_confirmed === false) return true;
  const hasName = Boolean((m.full_name || '').trim());
  const hasPhone = Boolean((m.phone || '').trim());
  return !hasName && !hasPhone;
}

/**
 * Arabic-friendly text normalization so "احمد" matches "أحمد", "فاطمه" matches "فاطمة", etc.
 */
function normalizeArabicSearch(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

function normalizePhoneDigits(raw = '') {
  return normalizeDigits(raw).replace(/\D/g, '');
}

function matchesMemberSearch(member, query) {
  const trimmed = query.trim();
  if (!trimmed) return true;

  const normQuery = normalizeArabicSearch(trimmed);
  const normName = normalizeArabicSearch(member.full_name || '');
  const normCode = (member.member_code || '').toLowerCase();

  if (normName.includes(normQuery) || normCode.includes(normQuery)) {
    return true;
  }

  const queryDigits = normalizePhoneDigits(trimmed);
  if (queryDigits.length >= 2) {
    const memberDigits = normalizePhoneDigits(member.phone || '');
    if (memberDigits.includes(queryDigits)) return true;

    // Handle local Iraqi 07X vs international 9647X transparently
    const strippedQuery = queryDigits.replace(/^00/, '').replace(/^964/, '').replace(/^0/, '');
    const strippedMember = memberDigits.replace(/^00/, '').replace(/^964/, '').replace(/^0/, '');
    if (strippedQuery.length >= 3 && strippedMember.includes(strippedQuery)) {
      return true;
    }

    // Allow searching member code by digits only (e.g. "1005" -> "G12-1005")
    if (normCode.includes(queryDigits)) return true;
  }

  return false;
}

export default function MembersManager({
  onOpenMember,
  onPendingCountChange,
}) {
  const { profile: currentAdmin } = useAuth();
  const { toast } = useToast();

  const [members, setMembers] = useState([]);
  const [courseByMemberId, setCourseByMemberId] = useState({});
  const [archiveCountByMemberId, setArchiveCountByMemberId] = useState({});
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('pending');
  // Sub-filter for active (approved) members:
  // 'all' | 'with_course' | 'without_course' | 'starred' | 'archived'
  const [memberSubFilter, setMemberSubFilter] = useState('all');
  const [showUnconfirmed, setShowUnconfirmed] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [mutatingId, setMutatingId] = useState(null);
  const [starringId, setStarringId] = useState(null);
  const searchInputRef = useRef(null);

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

      // Lightweight parallel fetches (ZERO heavy exercise/days JSONB payloads!)
      const [coursesRes, archivesRes] = await Promise.all([
        supabase.from('member_courses').select('*'),
        supabase.from('member_course_archives').select('member_id'),
      ]);

      if (Array.isArray(coursesRes.data)) {
        const courseMap = {};
        coursesRes.data.forEach((c) => {
          courseMap[c.member_id] = c;
        });
        setCourseByMemberId(courseMap);
      }

      if (Array.isArray(archivesRes.data)) {
        const arcMap = {};
        archivesRes.data.forEach((row) => {
          arcMap[row.member_id] = (arcMap[row.member_id] || 0) + 1;
        });
        setArchiveCountByMemberId(arcMap);
      } else {
        setArchiveCountByMemberId({});
      }

      const readyPending = list.filter(
        (m) => m.status === 'pending' && !isIncompleteOrUnconfirmedPending(m)
      ).length;
      onPendingCountChange?.(readyPending);

      setStatusFilter((prev) => {
        if (
          prev === 'pending' &&
          readyPending === 0 &&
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
      (m) => m.status === 'pending' && !isIncompleteOrUnconfirmedPending(m)
    ).length;
    const unconfirmed = members.filter((m) =>
      isIncompleteOrUnconfirmedPending(m)
    ).length;
    const approvedList = members.filter((m) => m.status === 'approved');
    const approved = approvedList.length;
    const suspended = members.filter((m) => m.status === 'suspended').length;

    const withCourse = approvedList.filter((m) =>
      Boolean(courseByMemberId[m.id])
    ).length;
    const withoutCourse = approvedList.filter(
      (m) => !courseByMemberId[m.id]
    ).length;
    const starred = approvedList.filter((m) => Boolean(m.is_starred)).length;
    const archived = approvedList.filter(
      (m) => (archiveCountByMemberId[m.id] || 0) > 0
    ).length;

    return {
      pending,
      unconfirmed,
      approved,
      suspended,
      withCourse,
      withoutCourse,
      starred,
      archived,
    };
  }, [members, courseByMemberId, archiveCountByMemberId]);

  useEffect(() => {
    onPendingCountChange?.(counts.pending);
  }, [counts.pending, onPendingCountChange]);

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (m.status !== statusFilter) return false;

      if (statusFilter === 'pending') {
        const isHiddenPending = isIncompleteOrUnconfirmedPending(m);
        if (!showUnconfirmed && isHiddenPending) return false;
      }

      if (statusFilter === 'approved') {
        if (memberSubFilter === 'with_course' && !courseByMemberId[m.id]) {
          return false;
        }
        if (memberSubFilter === 'without_course' && courseByMemberId[m.id]) {
          return false;
        }
        if (memberSubFilter === 'starred' && !m.is_starred) {
          return false;
        }
        if (
          memberSubFilter === 'archived' &&
          !(archiveCountByMemberId[m.id] > 0)
        ) {
          return false;
        }
      }

      return matchesMemberSearch(m, searchQuery);
    });
  }, [
    members,
    statusFilter,
    memberSubFilter,
    showUnconfirmed,
    searchQuery,
    courseByMemberId,
    archiveCountByMemberId,
  ]);

  // Helpful check: if search yields 0 inside a narrow sub-filter, count total matches across all approved
  const broaderSearchMatches = useMemo(() => {
    if (!searchQuery.trim() || filteredMembers.length > 0) return 0;
    return members.filter(
      (m) => m.status === 'approved' && matchesMemberSearch(m, searchQuery)
    ).length;
  }, [members, searchQuery, filteredMembers.length]);

  const visibleMembers = useMemo(
    () => filteredMembers.slice(0, visibleLimit),
    [filteredMembers, visibleLimit]
  );

  useEffect(() => {
    setVisibleLimit(24);
  }, [statusFilter, memberSubFilter, searchQuery]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
    searchInputRef.current?.blur?.();
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
    searchInputRef.current?.focus?.();
  };

  const handleSelectSubFilter = (subId) => {
    setStatusFilter('approved');
    setMemberSubFilter(subId);
  };

  const handleToggleStar = async (e, member) => {
    e.stopPropagation();
    if (starringId === member.id) return;

    const nextStarred = !Boolean(member.is_starred);
    setStarringId(member.id);
    const prevMembers = members;

    // Optimistic update
    setMembers((curr) =>
      curr.map((m) =>
        m.id === member.id ? { ...m, is_starred: nextStarred } : m
      )
    );

    const { error } = await supabase
      .from('profiles')
      .update({ is_starred: nextStarred })
      .eq('id', member.id);

    setStarringId(null);

    if (error) {
      setMembers(prevMembers);
      const msg = (error.message || '').toLowerCase();
      if (
        error.code === '42703' ||
        error.code === 'PGRST204' ||
        msg.includes('is_starred')
      ) {
        toast.error(
          'شغّل ملف supabase/upgrade_v4_starred_members.sql مرة واحدة في Supabase لتفعيل التمييز بنجمة.'
        );
      } else {
        toast.error(error.message || 'تعذر تحديث النجمة.');
      }
      return;
    }

    toast.success(
      nextStarred
        ? `تمت إضافة ${member.full_name || member.member_code} إلى قائمة المميزين ⭐`
        : `تمت إزالة ${member.full_name || member.member_code} من المميزين`
    );
  };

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
        title: 'تم تفعيل حسابك في G12',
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

  const subFilters = [
    {
      id: 'all',
      label: 'الكل',
      count: counts.approved,
      Icon: Users,
      activeClass: 'bg-[#DFF77B]/18 border-[#DFF77B]/50 text-[#DFF77B]',
      badgeTone: 'lime',
    },
    {
      id: 'with_course',
      label: 'لديه كورس',
      count: counts.withCourse,
      Icon: Dumbbell,
      activeClass: 'bg-[#DFF77B]/18 border-[#DFF77B]/50 text-[#DFF77B]',
      badgeTone: 'lime',
    },
    {
      id: 'without_course',
      label: 'بدون كورس',
      count: counts.withoutCourse,
      Icon: Clock,
      activeClass: 'bg-amber-400/18 border-amber-400/50 text-amber-300',
      badgeTone: 'amber',
    },
    {
      id: 'starred',
      label: 'المميزون بنجمة',
      count: counts.starred,
      Icon: Star,
      activeClass: 'bg-yellow-400/18 border-yellow-400/55 text-yellow-300',
      badgeTone: 'amber',
    },
    {
      id: 'archived',
      label: 'المؤرشفون',
      count: counts.archived,
      Icon: Archive,
      activeClass: 'bg-[#3981A8]/25 border-[#3981A8]/60 text-[#9CD4F0]',
      badgeTone: 'blue',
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
              إدارة طلبات الانضمام، تصنيف المشتركين، وبناء الكورسات والأنظمة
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

      {/* Primary Status Tabs + Smart Filter Bar + Search Bar with Search Button */}
      <GlassCard className="p-4 space-y-3.5">
        {/* Row 1: Main Status Tabs */}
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
                  ? `إخفاء غير المكتملة (${counts.unconfirmed})`
                  : `غير مكتملة / غير مؤكدة (${counts.unconfirmed})`}
              </span>
            </button>
          )}
        </div>

        {/* Row 2: Dedicated Smart Filter Strip (With Course / Without Course / Starred / Archived) */}
        <div className="pt-3 border-t border-white/[0.07] space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A1A1AA] px-0.5">
            <Filter className="w-3.5 h-3.5 text-[#DFF77B]" />
            <span>فلترة سريعة للمشتركين النشطين:</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {subFilters.map(
              ({ id, label, count, Icon, activeClass, badgeTone }) => {
                const active =
                  statusFilter === 'approved' && memberSubFilter === id;
                const isStarChip = id === 'starred';
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectSubFilter(id)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                      active
                        ? activeClass
                        : 'bg-white/[0.035] border-white/10 text-[#A1A1AA] hover:text-white hover:bg-white/[0.07]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        isStarChip
                          ? active
                            ? 'fill-yellow-300 text-yellow-300'
                            : 'text-yellow-400/80'
                          : ''
                      }`}
                    />
                    <span>{label}</span>
                    <GlassBadge
                      variant={active ? badgeTone : 'neutral'}
                      className="tabular-nums px-1.5 py-0.5 text-[10px]"
                    >
                      {count}
                    </GlassBadge>
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Row 3: Search Input + Explicit Search Button */}
        <form
          onSubmit={handleSearchSubmit}
          className="pt-2 border-t border-white/[0.07] flex items-center gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="ابحث بالاسم الصريح أو رقم الهاتف أو المعرّف (G12-1001)..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setSearchQuery(e.target.value);
              }}
              className="glass-input w-full min-h-[46px] rounded-2xl pr-11 pl-10 py-2.5 text-sm"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                aria-label="مسح البحث"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <GlassButton
            type="submit"
            variant="primary"
            size="md"
            className="min-h-[46px] px-5 shrink-0"
          >
            <Search className="w-4 h-4" />
            <span>بحث</span>
          </GlassButton>
        </form>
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
          icon={
            statusFilter === 'approved' && memberSubFilter === 'starred'
              ? Star
              : statusFilter === 'approved' && memberSubFilter === 'archived'
              ? Archive
              : Users
          }
          title={
            searchQuery
              ? 'لا توجد نتائج مطابقة للبحث في هذه القائمة'
              : statusFilter === 'pending'
              ? 'لا توجد طلبات انتظار حالياً'
              : statusFilter === 'suspended'
              ? 'لا يوجد مشتركون موقوفون'
              : memberSubFilter === 'with_course'
              ? 'لا يوجد مشتركون لديهم كورس حالياً'
              : memberSubFilter === 'without_course'
              ? 'ممتاز! جميع المشتركين النشطين لديهم كورسات'
              : memberSubFilter === 'starred'
              ? 'لا يوجد مشتركون مميزون بنجمة بعد'
              : memberSubFilter === 'archived'
              ? 'لا يوجد مشتركون لديهم كورسات مؤرشفة بعد'
              : 'لا يوجد مشتركون نشطون بعد'
          }
          description={
            searchQuery
              ? broaderSearchMatches > 0
                ? `يوجد ${broaderSearchMatches} نتيجة مطابقة في قائمة «الكل» للمشتركين النشطين.`
                : 'جرّب البحث باسم آخر أو برقم هاتف مختلف أو امسح كلمة البحث.'
              : memberSubFilter === 'starred' && statusFilter === 'approved'
              ? 'اضغط على أيقونة النجمة ⭐ بجانب أي مشترك لتمييزه وظهوره هنا في قائمة منفصلة.'
              : memberSubFilter === 'archived' && statusFilter === 'approved'
              ? 'عند أرشفة كورس لأي مشترك أثناء التجديد سيظهر هنا تلقائياً لسهولة المتابعة.'
              : 'عند تسجيل مشتركين جدد سيظهرون هنا فوراً.'
          }
          action={
            searchQuery && broaderSearchMatches > 0 ? (
              <GlassButton
                variant="primary"
                size="md"
                onClick={() => {
                  setStatusFilter('approved');
                  setMemberSubFilter('all');
                }}
              >
                <Users className="w-4 h-4" />
                <span>عرض النتائج في جميع المشتركين ({broaderSearchMatches})</span>
              </GlassButton>
            ) : searchQuery ? (
              <GlassButton
                variant="glass"
                size="md"
                onClick={handleClearSearch}
              >
                <X className="w-4 h-4" />
                <span>مسح البحث</span>
              </GlassButton>
            ) : undefined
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

              const memberCourse = courseByMemberId[member.id] || null;
              const courseDur = memberCourse
                ? getCourseDurationStatus(memberCourse)
                : null;
              const archiveCount = archiveCountByMemberId[member.id] || 0;
              const isStarred = Boolean(member.is_starred);

              return (
                <GlassCard
                  key={member.id}
                  className={`p-4 flex flex-col justify-between gap-3.5 hover:border-white/20 transition-all ${
                    isStarred ? 'border-yellow-400/35' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenMember(member)}
                      className="text-right flex-1 min-w-0 group"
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

                            {memberCourse ? (
                              <GlassBadge
                                variant={
                                  courseDur?.durationDays || courseDur?.startDate
                                    ? courseDur.badgeVariant
                                    : 'lime'
                                }
                                className="tabular-nums text-[10px]"
                              >
                                {courseDur?.durationDays ||
                                courseDur?.startDate ? (
                                  <>
                                    <Calendar className="w-3 h-3" />
                                    <span>{courseDur.label}</span>
                                  </>
                                ) : (
                                  <>
                                    <Dumbbell className="w-3 h-3" />
                                    <span>لديه كورس</span>
                                  </>
                                )}
                              </GlassBadge>
                            ) : (
                              <GlassBadge
                                variant="amber"
                                className="text-[10px]"
                              >
                                <span>بدون كورس</span>
                              </GlassBadge>
                            )}

                            {archiveCount > 0 && (
                              <GlassBadge
                                variant="blue"
                                className="tabular-nums text-[10px]"
                              >
                                <Archive className="w-3 h-3" />
                                <span>أرشيف: {archiveCount}</span>
                              </GlassBadge>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>

                    {/* 1-Tap Star VIP Button + Chevron */}
                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      {member.status === 'approved' && (
                        <button
                          type="button"
                          disabled={starringId === member.id}
                          onClick={(e) => handleToggleStar(e, member)}
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all active:scale-90 ${
                            isStarred
                              ? 'bg-yellow-400/20 border-yellow-400/50 text-yellow-300'
                              : 'bg-white/[0.04] border-white/10 text-zinc-400 hover:text-yellow-300 hover:border-yellow-400/35'
                          }`}
                          title={isStarred ? 'إزالة من المميزين' : 'تمييز بنجمة'}
                          aria-label={
                            isStarred ? 'إزالة من المميزين' : 'تمييز بنجمة'
                          }
                        >
                          <Star
                            className={`w-4 h-4 ${
                              isStarred ? 'fill-yellow-300 text-yellow-300' : ''
                            }`}
                          />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenMember(member)}
                        className="w-8 h-8 rounded-xl text-[#A1A1AA] hover:text-[#DFF77B] flex items-center justify-center"
                        aria-label="فتح ملف المشترك"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Bio Metrics */}
                  <button
                    type="button"
                    onClick={() => onOpenMember(member)}
                    className="w-full pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2 text-xs text-[#A1A1AA] hover:text-[#E4E4E7] transition-colors"
                  >
                    <span className="inline-flex items-center gap-1 truncate tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#7CC4E8] shrink-0" />
                      <span dir="ltr">{member.phone || '—'}</span>
                    </span>
                    <span className="tabular-nums shrink-0">
                      {member.height_cm ? `${member.height_cm} سم` : '—'} •{' '}
                      {member.weight_kg ? `${member.weight_kg} كغم` : '—'}
                    </span>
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
