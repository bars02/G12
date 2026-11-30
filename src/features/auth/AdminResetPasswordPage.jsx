import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ADMIN_BASE_PATH, ADMIN_LOGIN_PATH } from '../../lib/constants';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
} from '../../components/ui/GlassPrimitives';
import { FullScreenSplash } from '../../components/layout/ProtectedRoute';

export default function AdminResetPasswordPage() {
  const { session, loading, isAdmin, updatePassword, refreshProfile } =
    useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  const urlError = useMemo(() => {
    const desc =
      searchParams.get('error_description') || searchParams.get('error');
    if (desc) return desc;
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, '')
      );
      return hashParams.get('error_description') || hashParams.get('error');
    }
    return null;
  }, [searchParams]);

  if (loading) {
    return <FullScreenSplash label="جاري التحقق من رابط إعادة التعيين..." />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (newPassword.length < 8) {
      setErrorMsg('يجب أن تكون كلمة المرور 8 أحرف على الأقل.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(newPassword);
      await refreshProfile();
      setDone(true);
      toast.success('تم تحديث كلمة المرور بنجاح!');
    } catch (err) {
      setErrorMsg(err?.message || 'تعذر تحديث كلمة المرور. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-5 py-10 safe-pt safe-pb">
      <div className="w-full max-w-md animate-fade-in">
        <GlassCard elevated className="p-7 sm:p-8">
          {done ? (
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <GlassIconPill className="w-16 h-16" tone="lime">
                  <CheckCircle2 className="w-7 h-7" />
                </GlassIconPill>
              </div>
              <GlassBadge variant="lime">تم التحديث بنجاح</GlassBadge>
              <h1 className="text-xl font-bold text-[#F4F4F5]">
                تم تعيين كلمة المرور الجديدة
              </h1>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">
                يمكنك الآن الدخول مباشرة إلى لوحة تحكم G12 باستخدام كلمة المرور
                الجديدة.
              </p>
              <GlassButton
                variant="primary"
                size="lg"
                onClick={() =>
                  navigate(isAdmin ? ADMIN_BASE_PATH : ADMIN_LOGIN_PATH, {
                    replace: true,
                  })
                }
                className="w-full"
              >
                <span>
                  {isAdmin ? 'الدخول إلى لوحة الإدارة' : 'الذهاب لتسجيل الدخول'}
                </span>
              </GlassButton>
            </div>
          ) : urlError || !session ? (
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <GlassIconPill className="w-16 h-16" tone="danger">
                  <AlertTriangle className="w-7 h-7" />
                </GlassIconPill>
              </div>
              <h1 className="text-xl font-bold text-[#F4F4F5]">
                رابط إعادة التعيين غير صالح أو منتهي
              </h1>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">
                يرجى طلب رابط إعادة ضبط جديد من صفحة دخول الأدمن وفتحه مباشرة من
                بريدك الإلكتروني.
              </p>
              <Link to={ADMIN_LOGIN_PATH} className="block">
                <GlassButton variant="primary" size="lg" className="w-full">
                  <ArrowRight className="w-4 h-4" />
                  <span>طلب رابط جديد</span>
                </GlassButton>
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center mb-6">
                <div className="flex justify-center mb-4">
                  <GlassIconPill className="w-14 h-14" tone="lime">
                    <KeyRound className="w-6 h-6" />
                  </GlassIconPill>
                </div>
                <h1 className="text-xl font-bold text-[#F4F4F5]">
                  تعيين كلمة مرور جديدة
                </h1>
                <p className="text-xs text-[#A1A1AA] mt-1.5">
                  اختر كلمة مرور قوية (8 أحرف على الأقل) لحساب الإدارة
                </p>
              </div>

              {errorMsg && (
                <div className="mb-4 rounded-2xl bg-[#EF4444]/12 border border-[#EF4444]/35 px-4 py-3 text-xs text-[#FCA5A5]">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="new_password"
                    className="block text-xs font-medium text-[#A1A1AA] px-0.5"
                  >
                    كلمة المرور الجديدة{' '}
                    <span className="text-[#DFF77B]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="new_password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      dir="ltr"
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="glass-input w-full min-h-[46px] rounded-2xl pr-4 pl-11 py-2.5 text-sm text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center"
                      aria-label={showPassword ? 'إخفاء' : 'إظهار'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="confirm_password"
                    className="block text-xs font-medium text-[#A1A1AA] px-0.5"
                  >
                    تأكيد كلمة المرور الجديدة{' '}
                    <span className="text-[#DFF77B]">*</span>
                  </label>
                  <input
                    id="confirm_password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    dir="ltr"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="glass-input w-full min-h-[46px] rounded-2xl px-4 py-2.5 text-sm text-right"
                  />
                </div>

                <GlassButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  className="w-full"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>حفظ كلمة المرور الجديدة</span>
                </GlassButton>
              </form>
            </>
          )}
        </GlassCard>
      </div>
    </main>
  );
}
