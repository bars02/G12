import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  User,
  Save,
  Camera,
  Images,
  X,
  Send,
  MessageCircle,
  LogOut,
  Trophy,
  Eye,
  EyeOff,
  Trash2,
  Bell,
  BellOff,
  BellRing,
  Download,
  Smartphone,
  CheckCircle2,
  Copy,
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
import {
  CHECKIN_PHOTO_SLOTS,
  TRAINING_GOAL_PRESETS,
} from '../../lib/constants';
import {
  buildCheckinMessage,
  copyTextSafely,
  isValidGymWhatsAppNumber,
  openDirectWhatsAppChat,
  sendHybridWhatsAppCheckin,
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
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [adminWhatsApp, setAdminWhatsApp] = useState('');
  const [showMessagePreview, setShowMessagePreview] = useState(false);

  // Web Push Notification status
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushPermission, setPushPermission] = useState(() =>
    getNotificationPermission()
  );
  const [pushBusy, setPushBusy] = useState(false);
  const pushSupported = isPushSupported();
  const iosNeedsInstall = isIosBrowserNeedsInstall();

  // 6 local-only photo slots (ZERO Supabase storage usage)
  const [photoSlots, setPhotoSlots] = useState(() => Array(6).fill(null));
  const photoSlotsRef = useRef(photoSlots);
  photoSlotsRef.current = photoSlots;

  const multiFileInputRef = useRef(null);
  const slotInputRefs = useRef([]);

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

  // Revoke all object URLs on unmount to keep memory clean
  useEffect(() => {
    return () => {
      photoSlotsRef.current.forEach((slot) => {
        if (slot?.previewUrl) {
          URL.revokeObjectURL(slot.previewUrl);
        }
      });
    };
  }, []);

  const selectedFiles = useMemo(
    () => photoSlots.filter(Boolean).map((s) => s.file),
    [photoSlots]
  );

  const formattedMessage = useMemo(
    () =>
      buildCheckinMessage({
        member_code: profile?.member_code,
        ...form,
      }),
    [profile?.member_code, form]
  );

  const validateProfileFields = (requireBodyMetrics = false) => {
    const fullName = form.full_name.trim();
    const phone = form.phone.trim();
    const heightNum =
      String(form.height_cm).trim() === '' ? null : Number(form.height_cm);
    const weightNum =
      String(form.weight_kg).trim() === '' ? null : Number(form.weight_kg);

    if (!fullName) {
      toast.error('يرجى إدخال الاسم الكامل.');
      return null;
    }
    if (!phone || phone.length < 7) {
      toast.error('يرجى إدخال رقم هاتف صحيح.');
      return null;
    }
    if (requireBodyMetrics && (heightNum === null || Number.isNaN(heightNum))) {
      toast.error('يرجى إدخال الطول (سم) قبل الإرسال.');
      return null;
    }
    if (requireBodyMetrics && (weightNum === null || Number.isNaN(weightNum))) {
      toast.error('يرجى إدخال الوزن (كغم) قبل الإرسال.');
      return null;
    }
    if (heightNum !== null && (Number.isNaN(heightNum) || heightNum < 50 || heightNum > 260)) {
      toast.error('يرجى إدخال طول صحيح بين 50 و 260 سم.');
      return null;
    }
    if (weightNum !== null && (Number.isNaN(weightNum) || weightNum < 20 || weightNum > 350)) {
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
    const payload = validateProfileFields(false);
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

  const handleSingleSlotChange = (index, fileList) => {
    const file = fileList?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('يرجى اختيار ملف صورة صالح فقط.');
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setPhotoSlots((prev) => {
      const next = [...prev];
      if (next[index]?.previewUrl) {
        URL.revokeObjectURL(next[index].previewUrl);
      }
      next[index] = { file, previewUrl };
      return next;
    });
  };

  const handleMultiFilesChange = (fileList) => {
    const files = Array.from(fileList || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (!files.length) {
      toast.error('لم يتم اختيار صور صالحة.');
      return;
    }

    const incoming = files.slice(0, 6);
    setPhotoSlots((prev) => {
      const next = [...prev];
      let fileIdx = 0;

      // First fill empty slots
      for (let i = 0; i < 6 && fileIdx < incoming.length; i += 1) {
        if (!next[i]) {
          const file = incoming[fileIdx++];
          next[i] = { file, previewUrl: URL.createObjectURL(file) };
        }
      }

      // If more files remain, replace starting from slot 0
      for (let i = 0; i < 6 && fileIdx < incoming.length; i += 1) {
        if (next[i]?.previewUrl) {
          URL.revokeObjectURL(next[i].previewUrl);
        }
        const file = incoming[fileIdx++];
        next[i] = { file, previewUrl: URL.createObjectURL(file) };
      }

      return next;
    });

    if (files.length > 6) {
      toast.info('تم أخذ أول 6 صور فقط (الحد الأقصى 6 صور).');
    }
  };

  const handleRemoveSlot = (index) => {
    setPhotoSlots((prev) => {
      const next = [...prev];
      if (next[index]?.previewUrl) {
        URL.revokeObjectURL(next[index].previewUrl);
      }
      next[index] = null;
      return next;
    });
  };

  const handleClearAllPhotos = () => {
    setPhotoSlots((prev) => {
      prev.forEach((slot) => {
        if (slot?.previewUrl) URL.revokeObjectURL(slot.previewUrl);
      });
      return Array(6).fill(null);
    });
  };

  const handleHybridWhatsAppSend = async () => {
    const payload = validateProfileFields(true);
    if (!payload) return;

    if (!isValidGymWhatsAppNumber(adminWhatsApp)) {
      toast.error(
        'رقم واتساب استقبال الجيم غير مضبوط بعد — أبلغ الإدارة بضبطه من إعدادات اللوحة.'
      );
      return;
    }

    const message = buildCheckinMessage({
      member_code: profile?.member_code,
      ...payload,
    });

    // Save profile in background so we do NOT expire the mobile user gesture required by navigator.share!
    persistProfile(payload).catch(() => {});

    setSendingWhatsApp(true);
    try {
      const result = await sendHybridWhatsAppCheckin({
        adminWhatsAppNumber: adminWhatsApp,
        message,
        files: selectedFiles,
      });

      if (result.method === 'web_share') {
        toast.success(
          'اختر واتساب ← محادثة الكابتن لإرسال الصور والبيانات',
          5500
        );
      } else if (result.method === 'wa_me') {
        toast.info(
          selectedFiles.length > 0
            ? 'تم فتح محادثة واتساب الكابتن مع بياناتك — أرفق الصور داخل المحادثة'
            : 'تم فتح محادثة واتساب الكابتن مع بياناتك جاهزة للإرسال',
          5500
        );
      }
    } catch (err) {
      toast.error(err?.message || 'حدث خطأ أثناء فتح واتساب.');
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const handleDirectWhatsApp = () => {
    if (!isValidGymWhatsAppNumber(adminWhatsApp)) {
      toast.error(
        'رقم واتساب استقبال الجيم غير مضبوط بعد — أبلغ الإدارة بضبطه من إعدادات اللوحة.'
      );
      return;
    }

    const payload = validateProfileFields(false);
    if (payload) {
      persistProfile(payload).catch(() => {});
    }

    openDirectWhatsAppChat(adminWhatsApp, formattedMessage);
  };

  const handleCopyMessageOnly = async () => {
    const ok = await copyTextSafely(formattedMessage);
    if (ok) {
      toast.success('تم نسخ نص بياناتك بنجاح — يمكنك لصقه داخل واتساب');
    } else {
      toast.error('تعذر النسخ التلقائي.');
    }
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
            variant="glass"
            size="md"
            loading={savingProfile}
            className="w-full border-white/15"
          >
            <Save className="w-4 h-4 text-[#DFF77B]" />
            <span>حفظ البيانات</span>
          </GlassButton>
        </form>
      </GlassCard>

      {/* 6-Photo Hybrid WhatsApp Check-In (ZERO Supabase Storage) */}
      <GlassCard elevated className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <GlassIconPill className="w-10 h-10" tone="lime">
              <Camera className="w-4 h-4" />
            </GlassIconPill>
            <div>
              <h2 className="text-base font-bold text-[#F4F4F5]">
                إرسال التحديث والـ 6 صور للكابتن
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5 tabular-nums">
                تم اختيار {selectedFiles.length} من 6 صور • تُرسل مباشرة عبر
                واتساب بدون تخزين سحابي
              </p>
            </div>
          </div>

          {selectedFiles.length > 0 && (
            <button
              type="button"
              onClick={handleClearAllPhotos}
              className="p-2 rounded-xl text-xs text-zinc-400 hover:text-[#FCA5A5] hover:bg-[#EF4444]/10 transition-colors"
              title="مسح الصور"
              aria-label="مسح جميع الصور"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Multi-File Quick Picker */}
        <div>
          <input
            ref={multiFileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              handleMultiFilesChange(e.target.files);
              e.target.value = '';
            }}
          />
          <GlassButton
            variant="blue"
            size="md"
            onClick={() => multiFileInputRef.current?.click()}
            className="w-full"
          >
            <Images className="w-4 h-4" />
            <span>اختيار 6 صور دفعة واحدة</span>
          </GlassButton>
        </div>

        {/* 2x3 Glass Photo Slots Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {CHECKIN_PHOTO_SLOTS.map((slotMeta, index) => {
            const slot = photoSlots[index];
            return (
              <div
                key={slotMeta.id}
                className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-white/10 bg-white/[0.035] group"
              >
                <input
                  ref={(el) => {
                    slotInputRefs.current[index] = el;
                  }}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleSingleSlotChange(index, e.target.files);
                    e.target.value = '';
                  }}
                />

                {slot ? (
                  <>
                    <img
                      src={slot.previewUrl}
                      alt={slotMeta.label}
                      onClick={() => slotInputRefs.current[index]?.click()}
                      className="w-full h-full object-cover cursor-pointer"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-2.5 py-2 pointer-events-none">
                      <span className="text-[11px] font-semibold text-white">
                        {slotMeta.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(index)}
                      className="absolute top-2 left-2 w-7 h-7 rounded-full bg-black/70 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-[#EF4444] transition-colors"
                      aria-label={`حذف صورة ${slotMeta.label}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => slotInputRefs.current[index]?.click()}
                    className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.05] transition-colors"
                  >
                    <span className="w-10 h-10 rounded-2xl glass-icon-pill flex items-center justify-center">
                      <Camera className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-medium text-center">
                      {slotMeta.label}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Collapsible Message Preview + Explicit Copy Button */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowMessagePreview((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
          >
            {showMessagePreview ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span>
              {showMessagePreview
                ? 'إخفاء معاينة الرسالة'
                : 'معاينة رسالة البيانات'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyMessageOnly}
            className="inline-flex items-center gap-1.5 text-xs text-[#7CC4E8] hover:text-[#DFF77B] transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>نسخ نص البيانات</span>
          </button>
        </div>

        {showMessagePreview && (
          <pre className="rounded-2xl bg-black/40 border border-white/[0.08] p-3.5 text-xs text-[#D4D4D8] whitespace-pre-wrap leading-relaxed font-sans">
            {formattedMessage}
          </pre>
        )}

        {/* Hybrid WhatsApp Action Buttons */}
        <div className="space-y-2.5 pt-1">
          <GlassButton
            variant="primary"
            size="lg"
            loading={sendingWhatsApp}
            onClick={handleHybridWhatsAppSend}
            className="w-full"
          >
            <Send className="w-4 h-4" />
            <span>
              {selectedFiles.length > 0
                ? `مشاركة البيانات والـ ${selectedFiles.length} صور إلى واتساب`
                : 'إرسال البيانات إلى واتساب الكابتن'}
            </span>
          </GlassButton>

          <GlassButton
            variant="glass"
            size="md"
            onClick={handleDirectWhatsApp}
            className="w-full border-[#25D366]/30 text-[#D4F9E2] hover:bg-[#25D366]/10"
          >
            <MessageCircle className="w-4 h-4 text-[#25D366]" />
            <span>فتح محادثة واتساب الكابتن مباشرة</span>
          </GlassButton>
        </div>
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
