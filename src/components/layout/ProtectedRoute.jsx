import React from 'react';
import { Navigate } from 'react-router-dom';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  ADMIN_BASE_PATH,
  ADMIN_LOGIN_PATH,
  ADMIN_RESET_PATH,
} from '../../lib/constants';
import { isAdminDeviceMode } from '../../lib/onboarding';
import {
  GlassButton,
  GlassCard,
  GlassIconPill,
} from '../ui/GlassPrimitives';

export function FullScreenSplash({ label = 'جاري تحميل G12...' }) {
  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 px-5">
      <div className="relative w-20 h-20 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-[#DFF77B]/20 blur-xl animate-pulse" />
        <div className="relative w-16 h-16 rounded-full p-1 glass-icon-pill border-[#DFF77B]/35 overflow-hidden">
          <img
            src="/logo.png"
            alt="G12"
            className="w-full h-full object-cover rounded-full"
          />
        </div>
      </div>
      <p className="text-xs font-medium text-[#A1A1AA] animate-pulse">
        {label}
      </p>
    </div>
  );
}

export function HomeRedirect() {
  const {
    session,
    profile,
    loading,
    isAdmin,
    isPasswordRecovery,
    profileError,
    refreshProfile,
    signOut,
  } = useAuth();

  if (!isSupabaseConfigured) {
    return <MissingConfigView />;
  }

  if (loading) {
    return <FullScreenSplash />;
  }

  if (isPasswordRecovery) {
    return (
      <Navigate to={isAdmin ? ADMIN_RESET_PATH : '/reset-password'} replace />
    );
  }

  if (!session) {
    return (
      <Navigate
        to={isAdminDeviceMode() ? ADMIN_LOGIN_PATH : '/login'}
        replace
      />
    );
  }

  if (!profile && profileError) {
    return (
      <ProfileLoadErrorView
        message={profileError}
        onRetry={refreshProfile}
        onSignOut={signOut}
      />
    );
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

  return <Navigate to="/pending" replace />;
}

export function ProtectedRoute({
  children,
  requireAdmin = false,
  requireApproved = false,
}) {
  const {
    session,
    profile,
    loading,
    isAdmin,
    isApproved,
    profileError,
    refreshProfile,
    signOut,
  } = useAuth();

  if (!isSupabaseConfigured) {
    return <MissingConfigView />;
  }

  if (loading) {
    return <FullScreenSplash />;
  }

  if (!session) {
    return <Navigate to={requireAdmin ? ADMIN_LOGIN_PATH : '/login'} replace />;
  }

  if (!profile) {
    return (
      <ProfileLoadErrorView
        message={profileError || 'تعذر التحقق من بيانات الحساب.'}
        onRetry={refreshProfile}
        onSignOut={signOut}
      />
    );
  }

  if (requireAdmin && !isAdmin) {
    // Route cleanly to Admin Login so the coach can switch out of a cached member
    // session without being bounced back to /pending or having to wipe browser history.
    return <Navigate to={ADMIN_LOGIN_PATH} replace />;
  }

  if (requireApproved && !isApproved) {
    if (profile.status === 'suspended') {
      return <Navigate to="/suspended" replace />;
    }
    return <Navigate to="/pending" replace />;
  }

  return children;
}

function ProfileLoadErrorView({ message, onRetry, onSignOut }) {
  return (
    <main className="min-h-[100dvh] flex items-center justify-center p-5">
      <GlassCard elevated className="max-w-md w-full p-6 text-center space-y-4">
        <div className="flex justify-center">
          <GlassIconPill className="w-14 h-14" tone="danger">
            <AlertTriangle className="w-6 h-6" />
          </GlassIconPill>
        </div>
        <h2 className="text-lg font-bold text-[#F4F4F5]">
          تعذر تحميل بيانات حسابك
        </h2>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">{message}</p>
        <div className="flex flex-col gap-2.5 pt-2">
          <GlassButton variant="primary" onClick={onRetry} className="w-full">
            <RefreshCw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </GlassButton>
          <GlassButton variant="glass" onClick={onSignOut} className="w-full">
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </GlassButton>
        </div>
      </GlassCard>
    </main>
  );
}

function MissingConfigView() {
  return (
    <main className="min-h-[100dvh] flex items-center justify-center p-5">
      <GlassCard elevated className="max-w-md w-full p-6 text-center space-y-3">
        <div className="flex justify-center">
          <GlassIconPill className="w-14 h-14" tone="danger">
            <AlertTriangle className="w-6 h-6" />
          </GlassIconPill>
        </div>
        <h2 className="text-lg font-bold text-[#F4F4F5]">
          إعدادات Supabase غير مكتملة
        </h2>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          يرجى ضبط المتغيرين{' '}
          <code dir="ltr" className="text-[#DFF77B]">
            VITE_SUPABASE_URL
          </code>{' '}
          و{' '}
          <code dir="ltr" className="text-[#DFF77B]">
            VITE_SUPABASE_ANON_KEY
          </code>{' '}
          في بيئة التشغيل.
        </p>
      </GlassCard>
    </main>
  );
}
