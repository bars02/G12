import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldAlert, RefreshCw, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ADMIN_BASE_PATH } from '../../lib/constants';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
} from '../../components/ui/GlassPrimitives';
import { FullScreenSplash } from '../../components/layout/ProtectedRoute';

export default function SuspendedPage() {
  const { session, profile, loading, isAdmin, refreshProfile, signOut } =
    useAuth();
  const { toast } = useToast();
  const [refreshing, setRefreshing] = useState(false);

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

  if (profile?.status === 'pending') {
    return <Navigate to="/pending" replace />;
  }

  const handleRefresh = async () => {
    setRefreshing(true);
    const updated = await refreshProfile();
    setRefreshing(false);
    if (updated?.status === 'approved') {
      toast.success('تم إعادة تفعيل حسابك بنجاح!');
    } else {
      toast.info('الحساب لا يزال موقوفاً. يرجى التواصل مع إدارة G12.');
    }
  };

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-5 py-10 safe-pt safe-pb">
      <div className="w-full max-w-md animate-fade-in">
        <GlassCard elevated className="p-7 text-center border-[#EF4444]/30">
          <div className="flex justify-center mb-5">
            <GlassIconPill className="w-16 h-16" tone="danger">
              <ShieldAlert className="w-7 h-7" />
            </GlassIconPill>
          </div>

          <GlassBadge variant="danger" className="mb-3">
            الحساب موقوف
          </GlassBadge>

          <h1 className="text-xl font-bold text-[#F4F4F5]">
            تم إيقاف وصول هذا الحساب مؤقتاً
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-2.5 leading-relaxed">
            يرجى التواصل مع إدارة جيم G12 لتجديد الاشتراك أو إعادة تفعيل حسابك.
          </p>

          {profile?.member_code && (
            <div className="mt-5 flex items-center justify-center gap-2">
              <span className="text-xs text-[#A1A1AA]">معرّفك:</span>
              <GlassBadge variant="blue" className="tabular-nums font-bold">
                {profile.member_code}
              </GlassBadge>
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <GlassButton
              variant="glass"
              size="lg"
              loading={refreshing}
              onClick={handleRefresh}
              className="w-full"
            >
              {!refreshing && <RefreshCw className="w-4 h-4" />}
              <span>التحقق من إعادة التفعيل</span>
            </GlassButton>

            <GlassButton
              variant="danger"
              size="md"
              onClick={signOut}
              className="w-full"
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
