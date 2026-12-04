import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import { clearAllMemberCaches } from '../../lib/memberCache';
import {
  clearPendingOnboarding,
  setAdminDeviceMode,
} from '../../lib/onboarding';
import {
  ADMIN_BASE_PATH,
  ALLOWED_ADMIN_EMAILS,
} from '../../lib/constants';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassInput,
} from '../../components/ui/GlassPrimitives';
import { FullScreenSplash } from '../../components/layout/ProtectedRoute';

export default function AdminLoginPage() {
  const {
    session,
    loading,
    isAdmin,
    signInWithPassword,
    sendPasswordResetEmail,
    refreshProfile,
    signOut,
  } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'sent'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (loading) {
    return <FullScreenSplash />;
  }

  if (session && isAdmin) {
    return <Navigate to={ADMIN_BASE_PATH} replace />;
  }

  const normalizedEmail = email.trim().toLowerCase();

  const handleAdminSignIn = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!normalizedEmail || !password) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    if (
      ALLOWED_ADMIN_EMAILS.length > 0 &&
      !ALLOWED_ADMIN_EMAILS.includes(normalizedEmail)
    ) {
      setErrorMsg('هذا البريد الإلكتروني غير مصرح له بالدخول إلى لوحة الإدارة.');
      return;
    }

    setSubmitting(true);
    try {
      // If a member session is currently active in this browser, cleanly clear it first
      // so the coach never gets stuck in a cached member session.
      if (session && !isAdmin) {
        await supabase.auth.signOut();
      }
      try {
        sessionStorage.clear();
        clearPendingOnboarding();
        clearAllMemberCaches();
      } catch {
        // Ignore storage errors
      }

      const authData = await signInWithPassword(normalizedEmail, password);
      const userId = authData?.user?.id;

      if (!userId) {
        throw new Error('تعذر التحقق من بيانات الجلسة.');
      }

      // Verify Zero-Trust DB role === 'admin' immediately
      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('role, email, status')
        .eq('id', userId)
        .maybeSingle();

      if (profErr) {
        await supabase.auth.signOut();
        throw new Error('تعذر قراءة صلاحيات الحساب من قاعدة البيانات.');
      }

      if (!prof || prof.role !== 'admin') {
        await supabase.auth.signOut();
        setErrorMsg(
          'تم التحقق من كلمة المرور لكن هذا الحساب لم يُرقَّ إلى admin بعد في جدول profiles.'
        );
        setSubmitting(false);
        return;
      }

      await refreshProfile();
      setAdminDeviceMode(true);
      toast.success('أهلاً بك في لوحة تحكم G12');
      navigate(ADMIN_BASE_PATH, { replace: true });
    } catch (err) {
      const raw = (err?.message || '').toLowerCase();
      if (raw.includes('invalid login credentials')) {
        setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      } else if (raw.includes('email not confirmed')) {
        setErrorMsg('البريد الإلكتروني غير مؤكد في Supabase Auth.');
      } else {
        setErrorMsg(err?.message || 'تعذر تسجيل الدخول. حاول مرة أخرى.');
      }
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!normalizedEmail) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني الإداري.');
      return;
    }

    if (
      ALLOWED_ADMIN_EMAILS.length > 0 &&
      !ALLOWED_ADMIN_EMAILS.includes(normalizedEmail)
    ) {
      setErrorMsg('هذا البريد غير مسجل كبريد إداري مصرح به.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(normalizedEmail);
      setMode('sent');
      toast.success('تم إرسال رابط إعادة ضبط كلمة المرور إلى بريدك.');
    } catch (err) {
      const raw = (err?.message || '').toLowerCase();
      if (raw.includes('rate limit') || raw.includes('too many')) {
        setErrorMsg('يرجى الانتظار دقيقة قبل طلب رابط جديد.');
      } else {
        setErrorMsg(err?.message || 'تعذر إرسال رابط إعادة التعيين.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-5 py-10 safe-pt safe-pb relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-120px] right-[-80px] w-80 h-80 rounded-full bg-[#DFF77B]/10 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-[-120px] left-[-80px] w-80 h-80 rounded-full bg-[#3981A8]/16 blur-[110px]"
      />

      <div className="w-full max-w-md space-y-4 animate-fade-in relative z-10">
        <GlassCard elevated className="p-7 sm:p-8">
          {/* Logo & Admin Badge */}
          <div className="text-center mb-6">
            <div className="relative mx-auto w-24 h-24 mb-4 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[#DFF77B]/20 blur-2xl scale-110"
              />
              <div className="relative w-20 h-20 rounded-full p-1 glass-icon-pill border-[#DFF77B]/35 overflow-hidden shadow-limeglow">
                <img
                  src="/logo.png"
                  alt="G12 Admin"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
            </div>

            <GlassBadge variant="blue" className="mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>بوابة إدارة G12</span>
            </GlassBadge>

            <h1 className="text-2xl font-bold text-[#F4F4F5]">
              {mode === 'login' && 'تسجيل دخول الأدمن'}
              {mode === 'forgot' && 'إعادة ضبط كلمة المرور'}
              {mode === 'sent' && 'تحقق من بريدك الإلكتروني'}
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">
              {mode === 'login' &&
                'مخصص لإدارة الجيم بالبريد الإلكتروني وكلمة المرور'}
              {mode === 'forgot' &&
                'أدخل البريد الإداري وسنرسل لك رابطاً آمناً لتعيين كلمة مرور جديدة'}
              {mode === 'sent' &&
                'تم إرسال رابط إعادة التعيين بنجاح إلى البريد الإداري'}
            </p>
          </div>

          {session && !isAdmin && (
            <div className="mb-4 rounded-2xl bg-amber-400/12 border border-amber-400/35 px-4 py-3 text-xs text-amber-200 leading-relaxed space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <p>
                  هذا المتصفح مسجّل دخول حالياً بحساب مشترك. أدخل بيانات الإدارة
                  أدناه وسيتم تبديل الجلسة تلقائياً بدون الحاجة لمسح السجل.
                </p>
              </div>
              <GlassButton
                variant="glass"
                size="sm"
                onClick={async () => {
                  await signOut();
                  toast.info('تم تسجيل الخروج من حساب المشترك');
                }}
                className="w-full border-amber-400/30 text-amber-100"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل خروج من حساب المشترك الآن</span>
              </GlassButton>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 rounded-2xl bg-[#EF4444]/12 border border-[#EF4444]/35 px-4 py-3 text-xs text-[#FCA5A5] leading-relaxed">
              {errorMsg}
            </div>
          )}

          {/* Mode 1: Email & Password Login */}
          {mode === 'login' && (
            <form onSubmit={handleAdminSignIn} className="space-y-4">
              <GlassInput
                id="admin_email"
                type="email"
                label="البريد الإلكتروني الإداري"
                required
                autoComplete="email"
                dir="ltr"
                inputClassName="text-right"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <label
                    htmlFor="admin_password"
                    className="text-xs font-medium text-[#A1A1AA]"
                  >
                    كلمة المرور <span className="text-[#DFF77B]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setMode('forgot');
                    }}
                    className="text-xs font-medium text-[#7CC4E8] hover:text-[#DFF77B] transition-colors"
                  >
                    نسيت كلمة المرور؟
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="admin_password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    dir="ltr"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="glass-input w-full min-h-[46px] rounded-2xl pr-4 pl-11 py-2.5 text-sm text-right"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                    aria-label={
                      showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full mt-2"
              >
                {!submitting && <Lock className="w-4 h-4" />}
                <span>دخول لوحة الإدارة</span>
              </GlassButton>
            </form>
          )}

          {/* Mode 2: Request Password Reset */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <GlassInput
                id="reset_email"
                type="email"
                label="البريد الإلكتروني الإداري"
                required
                autoComplete="email"
                dir="ltr"
                inputClassName="text-right"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                {!submitting && <KeyRound className="w-4 h-4" />}
                <span>إرسال رابط إعادة الضبط</span>
              </GlassButton>

              <GlassButton
                variant="glass"
                size="md"
                onClick={() => {
                  setErrorMsg('');
                  setMode('login');
                }}
                className="w-full"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة لتسجيل الدخول</span>
              </GlassButton>
            </form>
          )}

          {/* Mode 3: Reset Link Sent Confirmation */}
          {mode === 'sent' && (
            <div className="space-y-4 text-center">
              <div className="flex justify-center">
                <GlassIconPill className="w-14 h-14" tone="lime">
                  <CheckCircle2 className="w-6 h-6" />
                </GlassIconPill>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-1.5">
                <p className="text-xs text-[#A1A1AA] flex items-center justify-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#DFF77B]" />
                  <span>تم الإرسال إلى:</span>
                </p>
                <p dir="ltr" className="text-sm font-bold text-[#F4F4F5]">
                  {normalizedEmail}
                </p>
                <p className="text-xs text-[#A1A1AA] pt-1 leading-relaxed">
                  افتح بريدك (وتحقق من مجلد الرسائل غير المرغوب فيها Spam إن لم
                  تجدها) ثم اضغط على الرابط لتعيين كلمة مرور جديدة.
                </p>
              </div>

              <GlassButton
                variant="glass"
                size="md"
                onClick={() => {
                  setErrorMsg('');
                  setMode('login');
                }}
                className="w-full"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة لصفحة الدخول</span>
              </GlassButton>
            </div>
          )}

          {/* Back to Member Google Login */}
          <div className="mt-6 pt-4 border-t border-white/[0.08] text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
            >
              <span>تسجيل دخول المشتركين عبر Google</span>
            </Link>
          </div>
        </GlassCard>
      </div>
    </main>
  );
}
