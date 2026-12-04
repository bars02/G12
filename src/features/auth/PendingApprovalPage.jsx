import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Clock,
  RefreshCw,
  LogOut,
  Hash,
  Save,
  CheckCircle2,
  Pencil,
  User,
  Phone,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import { normalizeDigits } from '../../lib/whatsapp';
import { ADMIN_BASE_PATH } from '../../lib/constants';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassInput,
} from '../../components/ui/GlassPrimitives';
import { FullScreenSplash } from '../../components/layout/ProtectedRoute';

export default function PendingApprovalPage() {
  const {
    session,
    profile,
    loading,
    isAdmin,
    refreshProfile,
    updateLocalProfile,
    signOut,
  } = useAuth();
  const { toast } = useToast();

  const [refreshing, setRefreshing] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [savedOnce, setSavedOnce] = useState(
    Boolean((profile?.full_name || '').trim() && (profile?.phone || '').trim())
  );
  const [editingInfo, setEditingInfo] = useState(
    !Boolean((profile?.full_name || '').trim() && (profile?.phone || '').trim())
  );

  useEffect(() => {
    if (!profile) return;
    setFullName((prev) => prev || profile.full_name || '');
    setPhone((prev) => prev || profile.phone || '');
    if ((profile.full_name || '').trim() && (profile.phone || '').trim()) {
      setSavedOnce(true);
      setEditingInfo(false);
    }
  }, [profile]);

  if (loading) {
    return <FullScreenSplash />;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (isAdmin) {
    return <Navigate to={ADMIN_BASE_PATH} replace />;
  }

  if (profile?.status === 'approved') {
    return <Navigate to="/app/workout" replace />;
  }

  if (profile?.status === 'suspended') {
    return <Navigate to="/suspended" replace />;
  }

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanPhone = normalizeDigits(phone).trim();

    if (!cleanName || cleanName.length < 3) {
      toast.error('يرجى إدخال اسمك الكامل ليتمكن الكابتن من التعرف عليك.');
      return;
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 10) {
      toast.error('يرجى إدخال رقم هاتف صحيح.');
      return;
    }

    setSavingInfo(true);
    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: cleanName.slice(0, 120),
        phone: cleanPhone.slice(0, 30),
      })
      .eq('id', profile.id)
      .select('*')
      .single();
    setSavingInfo(false);

    if (error) {
      toast.error(error.message || 'تعذر حفظ بياناتك. حاول مجدداً.');
      return;
    }

    updateLocalProfile(data);
    setSavedOnce(true);
    setEditingInfo(false);
    toast.success('تم حفظ اسمك ورقم هاتفك وإرسالهما للإدارة للموافقة');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    const updated = await refreshProfile();
    setRefreshing(false);
    if (updated?.status === 'approved' || updated?.role === 'admin') {
      toast.success('تم تفعيل حسابك بنجاح! أهلاً بك في G12');
    } else if (updated?.status === 'suspended') {
      toast.error('حسابك موقوف حالياً. يرجى مراجعة إدارة الجيم.');
    } else {
      toast.info('طلبك لا يزال قيد المراجعة من إدارة الجيم.');
    }
  };

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-5 py-10 safe-pt safe-pb">
      <div className="w-full max-w-md animate-fade-in">
        <GlassCard elevated className="p-6 sm:p-7 text-center">
          <div className="flex items-center justify-center gap-3 mb-5">
            <div className="w-16 h-16 rounded-full p-1 glass-icon-pill border-[#DFF77B]/30 overflow-hidden">
              <img
                src="/logo.png"
                alt="G12"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <GlassIconPill className="w-12 h-12" tone="lime">
              <Clock className="w-5 h-5" />
            </GlassIconPill>
          </div>

          <GlassBadge variant="amber" className="mb-3">
            بانتظار الموافقة
          </GlassBadge>

          <h1 className="text-xl font-bold text-[#F4F4F5] leading-snug">
            تم استلام طلبك بنجاح — حسابك بانتظار موافقة إدارة الجيم
          </h1>

          {/* Member Code Pill (No email displayed) */}
          <div className="mt-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA]">
              <Hash className="w-3.5 h-3.5 text-[#7CC4E8]" />
              معرّف المشترك
            </span>
            <GlassBadge variant="blue" className="tabular-nums font-bold">
              {profile?.member_code || 'G12-...'}
            </GlassBadge>
          </div>

          {/* Confirmed Name & Phone Summary (or Fallback Form if missing) */}
          {savedOnce && !editingInfo ? (
            <div className="mt-5 rounded-2xl bg-white/[0.03] border border-[#DFF77B]/25 p-4 text-right space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <GlassBadge variant="lime" className="text-[10px]">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>تم إرسال بياناتك للكابتن</span>
                </GlassBadge>
                <button
                  type="button"
                  onClick={() => setEditingInfo(true)}
                  className="text-xs text-[#7CC4E8] hover:text-[#DFF77B] inline-flex items-center gap-1 transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  <span>تعديل</span>
                </button>
              </div>
              <div className="space-y-1.5 pt-1">
                <p className="text-sm font-bold text-[#F4F4F5] flex items-center gap-2">
                  <User className="w-4 h-4 text-[#DFF77B] shrink-0" />
                  <span>{profile?.full_name || fullName}</span>
                </p>
                <p className="text-xs text-[#A1A1AA] flex items-center gap-2 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#7CC4E8] shrink-0" />
                  <span dir="ltr">{profile?.phone || phone}</span>
                </p>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSaveDetails}
              className="mt-5 rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3 text-right"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#F4F4F5]">
                  أكمل اسمك ورقم هاتفك لتسريع الموافقة
                </p>
                {savedOnce && (
                  <button
                    type="button"
                    onClick={() => setEditingInfo(false)}
                    className="text-xs text-[#A1A1AA] hover:text-white"
                  >
                    إلغاء
                  </button>
                )}
              </div>

              <GlassInput
                id="pending_full_name"
                label="الاسم الكامل"
                required
                placeholder="مثال: علي حسين محمد"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />

              <GlassInput
                id="pending_phone"
                label="رقم الهاتف"
                required
                type="tel"
                dir="ltr"
                inputClassName="text-right tabular-nums"
                placeholder="077XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />

              <GlassButton
                type="submit"
                variant="blue"
                size="md"
                loading={savingInfo}
                className="w-full"
              >
                <Save className="w-4 h-4" />
                <span>{savedOnce ? 'حفظ التعديل' : 'حفظ وإرسال للإدارة'}</span>
              </GlassButton>
            </form>
          )}

          <div className="mt-5 space-y-2.5">
            <GlassButton
              variant="primary"
              size="lg"
              loading={refreshing}
              onClick={handleRefresh}
              className="w-full"
            >
              {!refreshing && <RefreshCw className="w-4 h-4" />}
              <span>تحديث الحالة</span>
            </GlassButton>

            <GlassButton
              variant="glass"
              size="md"
              onClick={signOut}
              className="w-full text-zinc-300"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    </main>
  );
}
