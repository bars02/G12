import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ShieldCheck, Dumbbell } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { GlassButton, GlassCard } from '../../components/ui/GlassPrimitives';
import { PwaInstallBanner } from '../../components/ui/PwaInstallBanner';
import { FullScreenSplash } from '../../components/layout/ProtectedRoute';

function GoogleLogoSvg() {
  return (
    <svg
      className="w-5 h-5 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45c-.28 1.48-1.12 2.74-2.38 3.58v2.98h3.85c2.25-2.07 3.57-5.12 3.57-8.59z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.85-2.98c-1.07.72-2.44 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.27v3.08C3.24 21.3 7.3 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.25 14.29A7.24 7.24 0 0 1 4.87 12c0-.79.14-1.56.38-2.29V6.63H1.27A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l3.98-3.08z"
      />
      <path
        fill="#EA4335"
        d="M12 4.74c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.94 1.19 15.23 0 12 0 7.3 0 3.24 2.7 1.27 6.63l3.98 3.08C6.2 6.86 8.86 4.74 12 4.74z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const { session, loading, signInWithGoogle } = useAuth();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <FullScreenSplash />;
  }

  if (session) {
    return <Navigate to="/" replace />;
  }

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      toast.error(
        err?.message || 'تعذر بدء تسجيل الدخول عبر Google. حاول مرة أخرى.'
      );
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-5 py-10 safe-pt safe-pb relative overflow-hidden">
      {/* Ambient decorative lime & blue halos */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-120px] right-[-80px] w-80 h-80 rounded-full bg-[#DFF77B]/10 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-[-120px] left-[-80px] w-80 h-80 rounded-full bg-[#3981A8]/15 blur-[110px]"
      />

      <div className="w-full max-w-md space-y-4 animate-fade-in relative z-10">
        <GlassCard elevated className="p-7 sm:p-8 text-center">
          {/* Circular G12 Logo with Ambient Lime Halo */}
          <div className="relative mx-auto w-28 h-28 mb-6 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-[#DFF77B]/25 blur-2xl scale-110"
            />
            <div className="relative w-24 h-24 rounded-full p-1 glass-icon-pill border-[#DFF77B]/30 overflow-hidden shadow-limeglow">
              <img
                src="/logo.png"
                alt="G12 Gym"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFF77B]/10 border border-[#DFF77B]/25 text-[#DFF77B] text-xs font-medium mb-4">
            <Dumbbell className="w-3.5 h-3.5" />
            <span>منصة G12 الرسمية</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F5] tracking-tight">
            مرحباً بك في G12
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-2.5 leading-relaxed max-w-xs mx-auto">
            تابع كورسك التدريبي ونظامك الغذائي وتطورك خطوة بخطوة بواجهة سريعة
            وآمنة.
          </p>

          <div className="mt-8">
            <GlassButton
              variant="glass"
              size="lg"
              loading={submitting}
              onClick={handleGoogleSignIn}
              className="w-full bg-white/[0.09] hover:bg-white/[0.14] border-white/20 text-[#F4F4F5] font-semibold shadow-glass"
            >
              {!submitting && <GoogleLogoSvg />}
              <span>المتابعة باستخدام Google</span>
            </GlassButton>
          </div>

          <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-center gap-2 text-xs text-[#A1A1AA]">
              <ShieldCheck className="w-4 h-4 text-[#DFF77B] shrink-0" />
              <span>دخول فوري وآمن بحساب Google بدون كلمة مرور</span>
            </div>
            <div>
              <Link
                to="/privacy"
                className="text-[11px] text-[#A1A1AA]/80 hover:text-[#F4F4F5] underline underline-offset-4 transition-colors"
              >
                سياسة الخصوصية
              </Link>
            </div>
          </div>
        </GlassCard>

        <PwaInstallBanner />
      </div>
    </main>
  );
}
