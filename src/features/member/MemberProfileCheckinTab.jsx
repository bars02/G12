import React, { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  User,
  Save,
  MessageCircle,
  LogOut,
  Trophy,
  Bell,
  BellOff,
  BellRing,
  Download,
  Smartphone,
  CheckCircle2,
  RefreshCw,
  Check,
  WifiOff,
  ShieldCheck,
  ChevronLeft,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { usePwaInstall } from '../../contexts/PwaInstallContext';
import { formatSyncTimeArabic } from '../../lib/memberCache';
import { TRAINING_GOAL_PRESETS } from '../../lib/constants';
import {
  isValidGymWhatsAppNumber,
  normalizeDigits,
  openDirectWhatsAppChat,
} from '../../lib/whatsapp';
import {
  getCurrentPushSubscription,
  getNotificationPermission,
  isIosBrowserNeedsInstall,
  isPushSupported,
  showLocalTestNotification,
  subscribeToPush,
  unsubscribeFromPush,
} from '../../lib/push';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassInput,
  GlassTextarea,
} from '../../components/ui/GlassPrimitives';

export default function MemberProfileCheckinTab() {
  const { profile, updateLocalProfile, signOut } = useAuth();
  const { toast } = useToast();
  const { isInstalled, isIos, canPromptInstall, promptInstall } =
    usePwaInstall();
  const {
    syncing,
    syncVisualState,
    lastSyncedAt,
    syncAllMemberData,
  } = useOutletContext();

  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    phone: profile?.phone || '',
    height_cm: profile?.height_cm ?? '',
    weight_kg: profile?.weight_kg ?? '',
    training_goal: profile?.training_goal || '',
    notes: profile?.notes || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [adminWhatsApp, setAdminWhatsApp] = useState('');

  // Web Push Notification status
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushPermission, setPushPermission] = useState(() =>
    getNotificationPermission()
  );
  const [pushBusy, setPushBusy] = useState(false);
  const pushSupported = isPushSupported();
  const iosNeedsInstall = isIosBrowserNeedsInstall();

  // Sync form if profile refreshes
  useEffect(() => {
    if (!profile) return;
    setForm({
      full_name: profile.full_name || '',
      phone: profile.phone || '',
      height_cm: profile.height_cm ?? '',
      weight_kg: profile.weight_kg ?? '',
      training_goal: profile.training_goal || '',
      notes: profile.notes || '',
    });
  }, [
    profile?.id,
    profile?.full_name,
    profile?.phone,
    profile?.height_cm,
    profile?.weight_kg,
    profile?.training_goal,
    profile?.notes,
  ]);

  // Load gym WhatsApp number & check active Push subscription
  useEffect(() => {
    let mounted = true;
    supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'admin_whatsapp_number')
      .maybeSingle()
      .then(({ data }) => {
        if (mounted && data?.value) {
          setAdminWhatsApp(data.value);
        }
      });

    getCurrentPushSubscription().then((sub) => {
      if (mounted) {
        setPushSubscribed(Boolean(sub));
        setPushPermission(getNotificationPermission());
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  const validateProfileFields = () => {
    const fullName = form.full_name.trim();
    const phone = normalizeDigits(form.phone).trim();
    const heightNum =
      String(form.height_cm).trim() === '' ? null : Number(form.height_cm);
    const weightNum =
      String(form.weight_kg).trim() === '' ? null : Number(form.weight_kg);

    if (!fullName) {
      toast.error('يرجى إدخال الاسم الكامل.');
      return null;
    }
    if (!phone || phone.replace(/\D/g, '').length < 7) {
      toast.error('يرجى إدخال رقم هاتف صحيح.');
      return null;
    }
    if (
      heightNum !== null &&
      (Number.isNaN(heightNum) || heightNum < 50 || heightNum > 260)
    ) {
      toast.error('يرجى إدخال طول صحيح بين 50 و 260 سم.');
      return null;
    }
    if (
      weightNum !== null &&
      (Number.isNaN(weightNum) || weightNum < 20 || weightNum > 350)
    ) {
      toast.error('يرجى إدخال وزن صحيح بين 20 و 350 كغم.');
      return null;
    }

    return {
      full_name: fullName.slice(0, 120),
      phone: phone.slice(0, 30),
      height_cm: heightNum,
      weight_kg: weightNum,
      training_goal: form.training_goal.trim().slice(0, 160),
      notes: form.notes.trim().slice(0, 1000),
    };
  };

  const persistProfile = async (payload) => {
    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', profile.id)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    updateLocalProfile(data);
    return data;
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const payload = validateProfileFields();
    if (!payload) return;

    setSavingProfile(true);
    try {
      await persistProfile(payload);
      toast.success('تم حفظ بياناتك بنجاح');
    } catch (err) {
      toast.error(err?.message || 'تعذر حفظ البيانات. حاول مجدداً.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDirectWhatsApp = () => {
    if (!isValidGymWhatsAppNumber(adminWhatsApp)) {
      toast.error(
        'رقم واتساب الكابتن غير مضبوط بعد — أبلغ الإدارة بضبطه من إعدادات اللوحة.'
      );
      return;
    }

    const displayName = (form.full_name || profile?.full_name || '').trim();
    const code = profile?.member_code || '';
    const greeting = displayName
      ? `مرحباً كابتن، أنا ${displayName}${code ? ` (${code})` : ''}`
      : code
      ? `مرحباً كابتن، معرّفي في G12 هو ${code}`
      : 'مرحباً كابتن';

    openDirectWhatsAppChat(adminWhatsApp, greeting);
  };

  const handleTogglePush = async () => {
    setPushBusy(true);
    try {
      if (pushSubscribed) {
        await unsubscribeFromPush();
        setPushSubscribed(false);
        toast.info('تم إيقاف إشعارات التطبيق على هذا الجهاز.');
      } else {
        await subscribeToPush(profile?.id);
        setPushSubscribed(true);
        setPushPermission(getNotificationPermission());
        toast.success('تم تفعيل الإشعارات بنجاح! ستصلك تحديثات الكابتن فوراً.');
      }
    } catch (err) {
      setPushPermission(getNotificationPermission());
      toast.error(err?.message || 'تعذر تغيير حالة الإشعارات.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestLocalPush = async () => {
    try {
      await showLocalTestNotification();
      toast.success('تم إرسال إشعار تجريبي إلى جهازك.');
    } catch (err) {
      toast.error(err?.message || 'تعذر إرسال الإشعار التجريبي.');
    }
  };

  const avatarInitials = (form.full_name || profile?.member_code || 'G')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  const firstName = (form.full_name || '').trim().split(/\s+/)[0] || 'بطل G12';
  const syncedLabel = useMemo(
    () => formatSyncTimeArabic(lastSyncedAt),
    [lastSyncedAt]
  );

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Member Identity, Greeting & 1-Tap Manual Sync with Live Progress Bar */}
      <GlassCard elevated className="overflow-hidden">
        <div className="p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={form.full_name || 'G12 Member'}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl object-cover border border-white/15 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl glass-icon-pill flex items-center justify-center text-base font-bold text-[#DFF77B] shrink-0">
                {avatarInitials}
              </div>
            )}

            <div className="min-w-0">
              <h1 className="text-base font-bold text-[#F4F4F5] truncate">
                أهلاً، {firstName}
              </h1>
              <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                <GlassBadge variant="blue" className="tabular-nums font-bold">
                  {profile?.member_code}
                </GlassBadge>
                <GlassBadge variant="lime" className="tabular-nums">
                  <Trophy className="w-3 h-3" />
                  <span>{profile?.completed_cycles || 0} جولات</span>
                </GlassBadge>
              </div>
              {syncedLabel && (
                <p className="text-[11px] text-[#A1A1AA] mt-1.5 tabular-nums">
                  آخر تحديث: {syncedLabel}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => syncAllMemberData({ manual: true })}
            disabled={syncing}
            className={`min-h-[42px] px-3.5 py-2 rounded-2xl border active:scale-95 transition-colors flex items-center gap-1.5 text-xs font-bold shrink-0 disabled:opacity-75 ${
              syncVisualState === 'done'
                ? 'bg-[#DFF77B] text-[#09090B] border-[#DFF77B] shadow-limeglow'
                : syncVisualState === 'offline'
                ? 'bg-amber-400/15 text-amber-300 border-amber-400/35'
                : 'glass-icon-pill border-[#DFF77B]/25 text-[#DFF77B] hover:bg-[#DFF77B]/12'
            }`}
            aria-label="تحديث الكورس والبيانات"
          >
            {syncVisualState === 'done' ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>تم</span>
              </>
            ) : syncVisualState === 'offline' ? (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span>بدون نت</span>
              </>
            ) : (
              <>
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
                />
                <span>{syncing ? 'جاري...' : 'تحديث'}</span>
              </>
            )}
          </button>
        </div>

        {/* Live Animated Sync Progress Bar */}
        {syncVisualState !== 'idle' && (
          <div className="border-t border-white/[0.07] bg-black/25">
            <div className="h-[3px] w-full bg-white/[0.06] overflow-hidden relative">
              {syncVisualState === 'syncing' && (
                <div className="absolute inset-y-0 right-0 w-1/2 rounded-full bg-gradient-to-l from-[#DFF77B] via-[#9CE88A] to-[#3981A8] animate-sync-bar" />
              )}
              {syncVisualState === 'done' && (
                <div className="h-full w-full bg-[#DFF77B]" />
              )}
              {syncVisualState === 'offline' && (
                <div className="h-full w-full bg-amber-400/80" />
              )}
              {syncVisualState === 'error' && (
                <div className="h-full w-full bg-[#EF4444]" />
              )}
            </div>
            <div className="px-4 py-1.5 text-[11px]">
              {syncVisualState === 'syncing' && (
                <span className="text-[#DFF77B] font-medium">
                  جاري مزامنة الكورس والنظام الغذائي والمكملات...
                </span>
              )}
              {syncVisualState === 'done' && (
                <span className="text-[#DFF77B] font-semibold">
                  تم جلب أحدث نسخة وحفظها للعمل بدون إنترنت ✓
                </span>
              )}
              {syncVisualState === 'offline' && (
                <span className="text-amber-300 font-medium">
                  لا يوجد اتصال — يتم عرض النسخة المحفوظة على جهازك
                </span>
              )}
              {syncVisualState === 'error' && (
                <span className="text-[#FCA5A5] font-medium">
                  تعذر التحديث حالياً — حاول مجدداً بعد قليل
                </span>
              )}
            </div>
          </div>
        )}
      </GlassCard>

      {/* Direct WhatsApp Contact with Coach (Clean & Direct — No 6-photo uploader) */}
      <GlassCard elevated className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          <GlassIconPill className="w-10 h-10 border-[#25D366]/30 text-[#25D366]">
            <MessageCircle className="w-4 h-4" />
          </GlassIconPill>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#F4F4F5]">
              التواصل المباشر مع الكابتن
            </h2>
            <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
              افتح محادثة واتساب مباشرة مع الكابتن للاستفسار أو إرسال متابعتك
            </p>
          </div>
        </div>

        <GlassButton
          variant="glass"
          size="lg"
          onClick={handleDirectWhatsApp}
          className="w-full border-[#25D366]/35 bg-[#25D366]/[0.09] hover:bg-[#25D366]/[0.16] text-[#D4F9E2]"
        >
          <MessageCircle className="w-5 h-5 text-[#25D366]" />
          <span>فتح محادثة واتساب مع الكابتن</span>
        </GlassButton>
      </GlassCard>

      {/* PWA Push Notifications Control Card */}
      <GlassCard className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GlassIconPill
              className="w-10 h-10"
              tone={pushSubscribed ? 'lime' : 'blue'}
            >
              {pushSubscribed ? (
                <BellRing className="w-4 h-4" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
            </GlassIconPill>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#F4F4F5]">
                إشعارات التحديثات والكورس
              </h2>
              <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
                {pushSubscribed
                  ? 'مفعّلة — ستصلك تنبيهات فور تحديث الكورس أو النظام الغذائي'
                  : 'فعّل الإشعارات لتصلك تحديثات الكابتن مباشرةً على هاتفك'}
              </p>
            </div>
          </div>

          {pushSupported && !iosNeedsInstall && (
            <GlassButton
              variant={pushSubscribed ? 'glass' : 'primary'}
              size="sm"
              loading={pushBusy}
              onClick={handleTogglePush}
              className="shrink-0"
            >
              {pushSubscribed ? (
                <>
                  <BellOff className="w-3.5 h-3.5" />
                  <span>إيقاف</span>
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5" />
                  <span>تفعيل</span>
                </>
              )}
            </GlassButton>
          )}
        </div>

        {iosNeedsInstall && (
          <p className="text-[11px] text-amber-300/90 bg-amber-400/10 border border-amber-400/25 rounded-xl px-3 py-2 leading-relaxed">
            على أجهزة iPhone: لتفعيل الإشعارات اضغط زر المشاركة ⬆️ ثم اختر
            &quot;إضافة إلى الشاشة الرئيسية&quot; وافتح التطبيق منها.
          </p>
        )}

        {pushPermission === 'denied' && !iosNeedsInstall && (
          <p className="text-[11px] text-[#FCA5A5] bg-[#EF4444]/10 border border-[#EF4444]/25 rounded-xl px-3 py-2 leading-relaxed">
            الإشعارات محظورة من إعدادات المتصفح. افتح إعدادات الموقع وفعّل إذن
            الإشعارات ثم أعد المحاولة.
          </p>
        )}

        {pushSubscribed && (
          <div className="flex justify-end pt-1">
            <GlassButton
              variant="ghost"
              size="sm"
              onClick={handleTestLocalPush}
              className="text-xs text-[#DFF77B]"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>تجربة وصول الإشعار الآن</span>
            </GlassButton>
          </div>
        )}
      </GlassCard>

      {/* Profile Form */}
      <GlassCard className="p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <GlassIconPill className="w-10 h-10" tone="blue">
            <User className="w-4 h-4" />
          </GlassIconPill>
          <div>
            <h2 className="text-base font-bold text-[#F4F4F5]">
              البيانات الشخصية والقياسات
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              تُحفظ مباشرة للكابتن لمتابعة تطورك
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <GlassInput
            id="full_name"
            label="الاسم الكامل"
            required
            placeholder="مثال: علي حسين محمد"
            value={form.full_name}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, full_name: e.target.value }))
            }
          />

          <GlassInput
            id="phone"
            label="رقم الهاتف"
            required
            type="tel"
            dir="ltr"
            inputClassName="text-right tabular-nums"
            placeholder="077XXXXXXXX"
            value={form.phone}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, phone: e.target.value }))
            }
          />

          <div className="grid grid-cols-2 gap-3">
            <GlassInput
              id="height_cm"
              label="الطول (سم)"
              type="number"
              step="0.5"
              min="50"
              max="260"
              inputMode="decimal"
              inputClassName="tabular-nums"
              placeholder="178"
              value={form.height_cm}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, height_cm: e.target.value }))
              }
            />
            <GlassInput
              id="weight_kg"
              label="الوزن (كغم)"
              type="number"
              step="0.1"
              min="20"
              max="350"
              inputMode="decimal"
              inputClassName="tabular-nums"
              placeholder="80.5"
              value={form.weight_kg}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, weight_kg: e.target.value }))
              }
            />
          </div>

          <div className="space-y-2">
            <GlassInput
              id="training_goal"
              label="الهدف التدريبي"
              placeholder="تضخيم / تنشيف / لياقة / زيادة قوة"
              value={form.training_goal}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, training_goal: e.target.value }))
              }
            />
            <div className="flex flex-wrap gap-1.5">
              {TRAINING_GOAL_PRESETS.map((goal) => {
                const active = form.training_goal === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, training_goal: goal }))
                    }
                    className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                      active
                        ? 'bg-[#DFF77B]/18 border-[#DFF77B]/45 text-[#DFF77B]'
                        : 'bg-white/[0.04] border-white/10 text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {goal}
                  </button>
                );
              })}
            </div>
          </div>

          <GlassTextarea
            id="notes"
            label="ملاحظات إضافية"
            rows={3}
            placeholder="إصابات سابقة، أوقات التمرين المفضلة، حساسيات غذائية..."
            value={form.notes}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, notes: e.target.value }))
            }
          />

          <GlassButton
            type="submit"
            variant="primary"
            size="md"
            loading={savingProfile}
            className="w-full"
          >
            <Save className="w-4 h-4" />
            <span>حفظ البيانات</span>
          </GlassButton>
        </form>
      </GlassCard>

      {/* Permanent PWA Install Card inside Profile (iPhone & Android) */}
      <GlassCard className="p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <GlassIconPill
            className="w-10 h-10"
            tone={isInstalled ? 'lime' : 'blue'}
          >
            {isInstalled ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Smartphone className="w-4 h-4" />
            )}
          </GlassIconPill>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#F4F4F5]">
              تثبيت تطبيق G12 على هاتفك
            </h2>
            <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
              {isInstalled
                ? 'التطبيق مثبّت ويعمل كـ PWA على جهازك ✓'
                : isIos
                ? 'ثبّت التطبيق على شاشة الآيفون للعمل بدون إنترنت'
                : 'ثبّت التطبيق على شاشتك الرئيسية للفتح الفوري بدون إنترنت'}
            </p>
          </div>
        </div>

        {isInstalled ? (
          <GlassBadge variant="lime" className="shrink-0">
            مثبّت ✓
          </GlassBadge>
        ) : (
          <GlassButton
            variant="primary"
            size="sm"
            onClick={promptInstall}
            className="shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{canPromptInstall ? 'تثبيت الآن' : 'طريقة التثبيت'}</span>
          </GlassButton>
        )}
      </GlassCard>

      {/* Privacy Policy Link inside Profile */}
      <Link to="/privacy" className="block">
        <GlassCard className="p-4 flex items-center justify-between gap-3 hover:border-white/20 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <GlassIconPill className="w-10 h-10" tone="blue">
              <ShieldCheck className="w-4 h-4" />
            </GlassIconPill>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#F4F4F5]">
                سياسة الخصوصية وتعريف المنصة
              </h2>
              <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                منصة رياضية مجانية بدون أي تعاملات مالية أو بيع
              </p>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-[#A1A1AA] shrink-0" />
        </GlassCard>
      </Link>

      {/* Sign Out */}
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
  );
}
