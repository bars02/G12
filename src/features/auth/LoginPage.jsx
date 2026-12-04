import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ShieldCheck,
  Dumbbell,
  ArrowLeft,
  ArrowRight,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  KeyRound,
  User,
  Phone,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeDigits } from '../../lib/whatsapp';
import {
  clearPendingOnboarding,
  consumeAuthRedirectNotice,
  saveGoogleAuthIntent,
  savePendingOnboarding,
} from '../../lib/onboarding';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassInput,
} from '../../components/ui/GlassPrimitives';
import TurnstileWidget, {
  TURNSTILE_SITE_KEY,
} from '../../components/ui/TurnstileWidget';
import { FullScreenSplash } from '../../components/layout/ProtectedRoute';

function GoogleLogoSvg() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function LoginPage() {
  const {
    session,
    loading,
    signInWithGoogle,
    signInWithPassword,
    signUpWithEmail,
    resendSignupVerification,
    sendMemberPasswordResetEmail,
  } = useAuth();
  const { toast } = useToast();

  // Primary view mode:
  // 'signup' (2-step: Name+Phone -> Google or Email/Password)
  // 'signin' (returning member: Google or Email/Password)
  // 'verify_sent' (after Email/Password signup confirmation sent)
  // 'forgot' | 'forgot_sent' (member password recovery)
  const [mode, setMode] = useState('signup');
  const [signupStep, setSignupStep] = useState(1); // 1 = Name+Phone, 2 = Auth Method
  const [showEmailSignupForm, setShowEmailSignupForm] = useState(false);

  // Step 1 fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // Email & Password fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Action & feedback states
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [unconfirmedEmail, setUnconfirmedEmail] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // Optional Cloudflare Turnstile state
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  // If redirected back after trying Google "لدي حساب بالفعل" with an unregistered account
  useEffect(() => {
    const notice = consumeAuthRedirectNotice();
    if (notice === 'google_not_registered') {
      setMode('signup');
      setSignupStep(1);
      setShowEmailSignupForm(false);
      setInfoNotice(
        'هذا الحساب غير مسجّل لدينا بعد — أدخل اسمك الكامل ورقم هاتفك أولاً ثم اضغط «التالي» لإكمال التسجيل كمشترك جديد.'
      );
    }
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (loading) {
    return <FullScreenSplash />;
  }

  if (session) {
    return <Navigate to="/" replace />;
  }

  const normalizedPhone = normalizeDigits(phone).replace(/\s+/g, ' ').trim();
  const phoneDigitsOnly = normalizedPhone.replace(/\D/g, '');
  const normalizedEmail = email.trim().toLowerCase();

  const resetCaptcha = () => {
    setCaptchaToken('');
    setCaptchaResetKey((k) => k + 1);
  };

  const switchMode = (nextMode) => {
    setErrorMsg('');
    setInfoNotice('');
    setUnconfirmedEmail('');
    setMode(nextMode);
    if (nextMode === 'signup') {
      setSignupStep(1);
      setShowEmailSignupForm(false);
    }
    resetCaptcha();
  };

  const handleStep1Continue = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = fullName.trim();
    if (cleanName.length < 3) {
      setErrorMsg('يرجى إدخال اسمك الكامل (3 أحرف على الأقل) ليتمكن الكابتن من التعرف عليك.');
      return;
    }

    if (phoneDigitsOnly.length < 10 || phoneDigitsOnly.length > 15) {
      setErrorMsg('يرجى إدخال رقم هاتف صحيح (مثال: 077XXXXXXXX).');
      return;
    }

    setFullName(cleanName);
    setPhone(normalizedPhone);
    setSignupStep(2);
  };

  const handleGoogleAuth = async (isNewSignupFlow) => {
    setErrorMsg('');
    setInfoNotice('');
    setGoogleSubmitting(true);
    try {
      if (isNewSignupFlow) {
        savePendingOnboarding({
          full_name: fullName.trim(),
          phone: normalizedPhone,
        });
        saveGoogleAuthIntent('signup');
      } else {
        clearPendingOnboarding();
        saveGoogleAuthIntent('signin');
      }
      await signInWithGoogle();
    } catch (err) {
      toast.error(
        err?.message || 'تعذر بدء تسجيل الدخول عبر Google. حاول مرة أخرى.'
      );
      setGoogleSubmitting(false);
    }
  };

  const handleEmailSignUp = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!EMAIL_RE.test(normalizedEmail)) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('يجب أن تكون كلمة المرور 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين.');
      return;
    }
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setErrorMsg('يرجى إكمال التحقق الأمني أولاً.');
      return;
    }

    setSubmitting(true);
    try {
      savePendingOnboarding({
        full_name: fullName.trim(),
        phone: normalizedPhone,
      });

      const res = await signUpWithEmail({
        email: normalizedEmail,
        password,
        fullName: fullName.trim(),
        phone: normalizedPhone,
        captchaToken: captchaToken || undefined,
      });

      if (res.needsEmailVerification) {
        setCooldown(60);
        setMode('verify_sent');
        toast.success('تم إرسال رابط التفعيل إلى بريدك الإلكتروني');
      } else {
        toast.success('تم إنشاء حسابك بنجاح');
      }
    } catch (err) {
      const raw = (err?.message || '').toLowerCase();
      if (raw.includes('rate limit') || raw.includes('too many')) {
        setErrorMsg('تم إرسال عدة طلبات مؤخراً — يرجى الانتظار دقيقة والمحاولة مجدداً.');
      } else if (raw.includes('already registered')) {
        setErrorMsg(
          'هذا البريد مسجّل مسبقاً. انتقل إلى «تسجيل الدخول» أو استخدم «نسيت كلمة المرور؟».'
        );
      } else {
        setErrorMsg(err?.message || 'تعذر إنشاء الحساب حالياً. حاول مرة أخرى.');
      }
      resetCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSignIn = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setUnconfirmedEmail('');

    if (!EMAIL_RE.test(normalizedEmail) || !password) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setErrorMsg('يرجى إكمال التحقق الأمني أولاً.');
      return;
    }

    setSubmitting(true);
    try {
      clearPendingOnboarding();
      await signInWithPassword(
        normalizedEmail,
        password,
        captchaToken || undefined
      );
    } catch (err) {
      const raw = (err?.message || '').toLowerCase();
      if (raw.includes('email not confirmed')) {
        setUnconfirmedEmail(normalizedEmail);
        setErrorMsg(
          'حسابك بانتظار تأكيد البريد الإلكتروني. افتح رسالة التفعيل في بريدك أو أعد إرسالها أدناه.'
        );
      } else if (raw.includes('invalid login credentials')) {
        setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      } else if (raw.includes('rate limit') || raw.includes('too many')) {
        setErrorMsg('محاولات كثيرة مؤخراً — يرجى الانتظار دقيقة ثم المحاولة.');
      } else {
        setErrorMsg(err?.message || 'تعذر تسجيل الدخول. حاول مرة أخرى.');
      }
      resetCaptcha();
      setSubmitting(false);
    }
  };

  const handleResendVerification = async (targetEmail) => {
    if (cooldown > 0) return;
    const recipient = (targetEmail || normalizedEmail).trim().toLowerCase();
    if (!EMAIL_RE.test(recipient)) {
      toast.error('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await resendSignupVerification(recipient, captchaToken || undefined);
      setCooldown(60);
      toast.success('تمت إعادة إرسال رابط التحقق إلى بريدك الإلكتروني');
    } catch (err) {
      const raw = (err?.message || '').toLowerCase();
      if (raw.includes('rate limit') || raw.includes('too many')) {
        setErrorMsg('يرجى الانتظار دقيقة قبل إعادة الإرسال.');
      } else {
        setErrorMsg(err?.message || 'تعذر إعادة إرسال رابط التحقق.');
      }
    } finally {
      resetCaptcha();
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!EMAIL_RE.test(normalizedEmail)) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني المرتبط بحسابك.');
      return;
    }
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setErrorMsg('يرجى إكمال التحقق الأمني أولاً.');
      return;
    }

    setSubmitting(true);
    try {
      await sendMemberPasswordResetEmail(
        normalizedEmail,
        captchaToken || undefined
      );
      setCooldown(60);
      setMode('forgot_sent');
      toast.success('إذا كان البريد مسجلاً لدينا فسيصلك رابط إعادة التعيين الآن');
    } catch (err) {
      const raw = (err?.message || '').toLowerCase();
      if (raw.includes('rate limit') || raw.includes('too many')) {
        setErrorMsg('يرجى الانتظار دقيقة قبل طلب رابط جديد.');
      } else {
        setErrorMsg(err?.message || 'تعذر إرسال رابط إعادة التعيين.');
      }
      resetCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-5 py-8 safe-pt safe-pb relative overflow-hidden">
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
        <GlassCard elevated className="p-6 sm:p-7">
          {/* Circular G12 Logo & Header */}
          <div className="text-center mb-5">
            <div className="relative mx-auto w-24 h-24 mb-4 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[#DFF77B]/22 blur-2xl scale-110"
              />
              <div className="relative w-20 h-20 rounded-full p-1 glass-icon-pill border-[#DFF77B]/30 overflow-hidden shadow-limeglow">
                <img
                  src="/logo.png"
                  alt="G12 Gym"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFF77B]/10 border border-[#DFF77B]/25 text-[#DFF77B] text-xs font-medium mb-3">
              <Dumbbell className="w-3.5 h-3.5" />
              <span>منصة G12 الرسمية</span>
            </div>

            <h1 className="text-2xl font-bold text-[#F4F4F5] tracking-tight">
              {mode === 'signup' &&
                (signupStep === 1 ? 'مرحباً بك في G12' : 'اختر طريقة التسجيل')}
              {mode === 'signin' && 'تسجيل الدخول إلى G12'}
              {mode === 'verify_sent' && 'أكّد بريدك الإلكتروني'}
              {mode === 'forgot' && 'استعادة كلمة المرور'}
              {mode === 'forgot_sent' && 'تحقق من بريدك الإلكتروني'}
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">
              {mode === 'signup' &&
                signupStep === 1 &&
                'أدخل اسمك الكامل ورقم هاتفك أولاً حتى يتعرف عليك الكابتن مباشرة'}
              {mode === 'signup' &&
                signupStep === 2 &&
                'أكمل إنشاء حسابك عبر Google أو بالبريد الإلكتروني وكلمة المرور'}
              {mode === 'signin' &&
                'ادخل مباشرة بحسابك المسجّل لمتابعة كورسك التدريبي ونظامك الغذائي'}
              {mode === 'verify_sent' &&
                'أرسلنا رسالة تحتوي على رابط التفعيل إلى بريدك الإلكتروني'}
              {mode === 'forgot' &&
                'أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لتعيين كلمة مرور جديدة'}
              {mode === 'forgot_sent' &&
                'إذا كان البريد مسجّلاً لدينا فقد أرسلنا إليه رابط إعادة تعيين كلمة المرور'}
            </p>
          </div>

          {/* Primary Mode Switcher (New Member vs Returning Member) */}
          {(mode === 'signup' || mode === 'signin') && (
            <div className="mb-5 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-1 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`min-h-[42px] rounded-xl text-xs font-bold transition-all ${
                  mode === 'signup'
                    ? 'bg-[#DFF77B] text-[#09090B] shadow-limeglow'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                مشترك جديد
              </button>
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`min-h-[42px] rounded-xl text-xs font-bold transition-all ${
                  mode === 'signin'
                    ? 'bg-[#DFF77B] text-[#09090B] shadow-limeglow'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                لدي حساب بالفعل
              </button>
            </div>
          )}

          {/* Info Notice (e.g. redirected from Sign-in Google to New Member Signup) */}
          {infoNotice && (
            <div className="mb-4 rounded-2xl bg-amber-400/12 border border-amber-400/35 px-4 py-3 text-xs text-amber-200 leading-relaxed">
              {infoNotice}
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="mb-4 rounded-2xl bg-[#EF4444]/12 border border-[#EF4444]/35 px-4 py-3 text-xs text-[#FCA5A5] leading-relaxed space-y-2">
              <p>{errorMsg}</p>
              {unconfirmedEmail && (
                <GlassButton
                  variant="glass"
                  size="sm"
                  disabled={cooldown > 0}
                  loading={submitting}
                  onClick={() => handleResendVerification(unconfirmedEmail)}
                  className="w-full border-amber-400/35 text-amber-200"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {cooldown > 0
                      ? `إعادة الإرسال بعد ${cooldown} ثانية`
                      : 'إعادة إرسال رابط التفعيل الآن'}
                  </span>
                </GlassButton>
              )}
            </div>
          )}

          {/* ==============================================================
              MODE 1A: SIGNUP STEP 1 — NAME & PHONE FIRST
             ============================================================== */}
          {mode === 'signup' && signupStep === 1 && (
            <form onSubmit={handleStep1Continue} className="space-y-4">
              <div className="flex items-center justify-between text-[11px] text-[#A1A1AA] px-1">
                <span className="font-semibold text-[#DFF77B]">
                  الخطوة 1 من 2 — بياناتك الأساسية
                </span>
                <span className="tabular-nums">1 / 2</span>
              </div>

              <GlassInput
                id="signup_full_name"
                label="الاسم الكامل"
                required
                autoComplete="name"
                placeholder="مثال: علي حسين محمد"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />

              <GlassInput
                id="signup_phone"
                label="رقم الهاتف"
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                inputClassName="text-right tabular-nums"
                placeholder="077XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />

              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                className="w-full mt-1"
              >
                <span>التالي</span>
                <ArrowLeft className="w-4 h-4" />
              </GlassButton>
            </form>
          )}

          {/* ==============================================================
              MODE 1B: SIGNUP STEP 2 — GOOGLE OR EMAIL + PASSWORD
             ============================================================== */}
          {mode === 'signup' && signupStep === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] text-[#A1A1AA] px-1">
                <span className="font-semibold text-[#DFF77B]">
                  الخطوة 2 من 2 — ربط الحساب
                </span>
                <span className="tabular-nums">2 / 2</span>
              </div>

              {/* Confirmed Identity Summary Pill */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.09] px-3.5 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0 space-y-1 text-right">
                  <p className="text-xs font-bold text-[#F4F4F5] flex items-center gap-1.5 truncate">
                    <User className="w-3.5 h-3.5 text-[#DFF77B] shrink-0" />
                    <span className="truncate">{fullName}</span>
                  </p>
                  <p className="text-xs text-[#A1A1AA] flex items-center gap-1.5 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#7CC4E8] shrink-0" />
                    <span dir="ltr">{normalizedPhone}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setSignupStep(1);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#E4E4E7] flex items-center gap-1 shrink-0 transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  <span>تعديل</span>
                </button>
              </div>

              {/* Option 1: Continue with Google */}
              <GlassButton
                variant="glass"
                size="lg"
                loading={googleSubmitting}
                onClick={() => handleGoogleAuth(true)}
                className="w-full bg-white/[0.09] hover:bg-white/[0.14] border-white/20 text-[#F4F4F5] font-semibold shadow-glass"
              >
                {!googleSubmitting && <GoogleLogoSvg />}
                <span>المتابعة باستخدام Google</span>
              </GlassButton>

              {/* Divider */}
              <div className="relative flex items-center justify-center py-0.5">
                <div className="border-t border-white/[0.1] w-full" />
                <span className="px-3 text-[11px] text-[#A1A1AA] bg-[#141418] rounded-full shrink-0">
                  أو بالبريد وكلمة المرور
                </span>
                <div className="border-t border-white/[0.1] w-full" />
              </div>

              {!showEmailSignupForm ? (
                <GlassButton
                  variant="blue"
                  size="lg"
                  onClick={() => {
                    setErrorMsg('');
                    setShowEmailSignupForm(true);
                  }}
                  className="w-full"
                >
                  <Mail className="w-4 h-4" />
                  <span>التسجيل بالإيميل وكلمة المرور</span>
                </GlassButton>
              ) : (
                <form onSubmit={handleEmailSignUp} className="space-y-3.5 animate-fade-in">
                  <GlassInput
                    id="signup_email"
                    type="email"
                    label="البريد الإلكتروني"
                    required
                    autoComplete="email"
                    dir="ltr"
                    inputClassName="text-right"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />

                  <div className="space-y-1.5">
                    <label
                      htmlFor="signup_password"
                      className="block text-xs font-medium text-[#A1A1AA] px-0.5"
                    >
                      كلمة المرور (8 أحرف على الأقل){' '}
                      <span className="text-[#DFF77B]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="signup_password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        dir="ltr"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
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
                      htmlFor="signup_confirm_password"
                      className="block text-xs font-medium text-[#A1A1AA] px-0.5"
                    >
                      تأكيد كلمة المرور{' '}
                      <span className="text-[#DFF77B]">*</span>
                    </label>
                    <input
                      id="signup_confirm_password"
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

                  <TurnstileWidget
                    onToken={setCaptchaToken}
                    resetKey={captchaResetKey}
                  />

                  <GlassButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={submitting}
                    className="w-full"
                  >
                    {!submitting && <Lock className="w-4 h-4" />}
                    <span>إنشاء الحساب وإرسال التحقق</span>
                  </GlassButton>
                </form>
              )}
            </div>
          )}

          {/* ==============================================================
              MODE 2: RETURNING MEMBER SIGN IN (GOOGLE OR EMAIL + PASSWORD)
             ============================================================== */}
          {mode === 'signin' && (
            <div className="space-y-4">
              <GlassButton
                variant="glass"
                size="lg"
                loading={googleSubmitting}
                onClick={() => handleGoogleAuth(false)}
                className="w-full bg-white/[0.09] hover:bg-white/[0.14] border-white/20 text-[#F4F4F5] font-semibold shadow-glass"
              >
                {!googleSubmitting && <GoogleLogoSvg />}
                <span>المتابعة باستخدام Google</span>
              </GlassButton>

              <div className="relative flex items-center justify-center py-0.5">
                <div className="border-t border-white/[0.1] w-full" />
                <span className="px-3 text-[11px] text-[#A1A1AA] bg-[#141418] rounded-full shrink-0">
                  أو الدخول بالبريد وكلمة المرور
                </span>
                <div className="border-t border-white/[0.1] w-full" />
              </div>

              <form onSubmit={handleEmailSignIn} className="space-y-3.5">
                <GlassInput
                  id="signin_email"
                  type="email"
                  label="البريد الإلكتروني"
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
                      htmlFor="signin_password"
                      className="text-xs font-medium text-[#A1A1AA]"
                    >
                      كلمة المرور <span className="text-[#DFF77B]">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-[#7CC4E8] hover:text-[#DFF77B] transition-colors"
                    >
                      نسيت كلمة المرور؟
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      id="signin_password"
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

                <TurnstileWidget
                  onToken={setCaptchaToken}
                  resetKey={captchaResetKey}
                />

                <GlassButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  className="w-full"
                >
                  {!submitting && <Lock className="w-4 h-4" />}
                  <span>تسجيل الدخول</span>
                </GlassButton>
              </form>
            </div>
          )}

          {/* ==============================================================
              MODE 3: EMAIL VERIFICATION SENT
             ============================================================== */}
          {mode === 'verify_sent' && (
            <div className="space-y-4 text-center">
              <div className="flex justify-center">
                <GlassIconPill className="w-14 h-14" tone="lime">
                  <CheckCircle2 className="w-6 h-6" />
                </GlassIconPill>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-2">
                <GlassBadge variant="lime" className="mx-auto">
                  <Mail className="w-3.5 h-3.5" />
                  <span>بانتظار تأكيد البريد</span>
                </GlassBadge>
                <p dir="ltr" className="text-sm font-bold text-[#F4F4F5] pt-1">
                  {normalizedEmail}
                </p>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  افتح رسالة التفعيل في بريدك (وتفقد مجلد الرسائل غير المرغوب
                  فيها Spam إن لم تجدها) ثم اضغط الرابط لإرسال طلبك مباشرةً إلى
                  إدارة G12.
                </p>
              </div>

              <GlassButton
                variant="blue"
                size="md"
                disabled={cooldown > 0}
                loading={submitting}
                onClick={() => handleResendVerification(normalizedEmail)}
                className="w-full"
              >
                <RefreshCw className="w-4 h-4" />
                <span>
                  {cooldown > 0
                    ? `إعادة الإرسال بعد ${cooldown} ثانية`
                    : 'إعادة إرسال رابط التحقق'}
                </span>
              </GlassButton>

              <GlassButton
                variant="glass"
                size="md"
                onClick={() => switchMode('signin')}
                className="w-full"
              >
                <ArrowRight className="w-4 h-4" />
                <span>الذهاب لتسجيل الدخول</span>
              </GlassButton>
            </div>
          )}

          {/* ==============================================================
              MODE 4: MEMBER FORGOT PASSWORD
             ============================================================== */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <GlassInput
                id="member_reset_email"
                type="email"
                label="البريد الإلكتروني"
                required
                autoComplete="email"
                dir="ltr"
                inputClassName="text-right"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <TurnstileWidget
                onToken={setCaptchaToken}
                resetKey={captchaResetKey}
              />

              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                {!submitting && <KeyRound className="w-4 h-4" />}
                <span>إرسال رابط استعادة كلمة المرور</span>
              </GlassButton>

              <GlassButton
                variant="glass"
                size="md"
                onClick={() => switchMode('signin')}
                className="w-full"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة لتسجيل الدخول</span>
              </GlassButton>
            </form>
          )}

          {/* ==============================================================
              MODE 5: MEMBER RESET EMAIL SENT
             ============================================================== */}
          {mode === 'forgot_sent' && (
            <div className="space-y-4 text-center">
              <div className="flex justify-center">
                <GlassIconPill className="w-14 h-14" tone="lime">
                  <CheckCircle2 className="w-6 h-6" />
                </GlassIconPill>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-1.5">
                <p dir="ltr" className="text-sm font-bold text-[#F4F4F5]">
                  {normalizedEmail}
                </p>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  افتح بريدك (وتحقق من مجلد Spam إن لم تجد الرسالة) واضغط على
                  الرابط لتعيين كلمة مرور جديدة لحسابك.
                </p>
              </div>

              <GlassButton
                variant="glass"
                size="md"
                onClick={() => switchMode('signin')}
                className="w-full"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة لصفحة الدخول</span>
              </GlassButton>
            </div>
          )}

          {/* Footer: Security Note + Privacy Policy Link (NO install banner, NO admin link) */}
          <div className="mt-6 pt-4 border-t border-white/[0.08] space-y-2.5 text-center">
            <div className="flex items-center justify-center gap-2 text-xs text-[#A1A1AA]">
              <ShieldCheck className="w-4 h-4 text-[#DFF77B] shrink-0" />
              <span>بياناتك محمية ومشفّرة بالكامل داخل منصة G12</span>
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
      </div>
    </main>
  );
}
