import React, { useEffect, useState } from 'react';
import {
  Settings,
  Save,
  MessageCircle,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  Bell,
  Send,
  Tablet,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { isAdminDeviceMode, setAdminDeviceMode } from '../../lib/onboarding';
import {
  cleanWhatsAppNumber,
  isValidGymWhatsAppNumber,
  openDirectWhatsAppChat,
} from '../../lib/whatsapp';
import { notifyAllMembers } from '../../lib/notify';
import {
  GlassButton,
  GlassCard,
  GlassIconPill,
  GlassInput,
  GlassTextarea,
  Skeleton,
} from '../../components/ui/GlassPrimitives';

export default function AdminSettings() {
  const { updatePassword } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [defaultCustomTitle, setDefaultCustomTitle] = useState('جدول المكملات');

  // Change Admin Password
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [updatingPass, setUpdatingPass] = useState(false);

  // Broadcast Push Notification to all subscribed members
  const [pushTitle, setPushTitle] = useState('');
  const [pushBody, setPushBody] = useState('');
  const [sendingPush, setSendingPush] = useState(false);

  // Admin iPad / Dedicated Device Mode
  const [adminDevice, setAdminDevice] = useState(() => isAdminDeviceMode());

  useEffect(() => {
    let active = true;
    async function loadSettings() {
      setLoading(true);
      const { data, error } = await supabase
        .from('app_settings')
        .select('key, value');

      if (!active) return;

      if (error) {
        toast.error('تعذر تحميل الإعدادات.');
      } else {
        const map = {};
        (data || []).forEach((row) => {
          map[row.key] = row.value;
        });
        setWhatsappNumber(map.admin_whatsapp_number || '');
        setDefaultCustomTitle(map.default_custom_tab_title || 'جدول المكملات');
      }
      setLoading(false);
    }

    loadSettings();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sanitizedNumber = cleanWhatsAppNumber(whatsappNumber);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isValidGymWhatsAppNumber(sanitizedNumber)) {
      toast.error(
        'يرجى إدخال رقم واتساب حقيقي صحيح (مثلاً 07701234567 أو 9647701234567 — سيتم تحويل الرقم العراقي تلقائياً إلى الصيغة الدولية).'
      );
      return;
    }

    setSaving(true);
    const { error } = await supabase.from('app_settings').upsert(
      [
        { key: 'admin_whatsapp_number', value: sanitizedNumber },
        {
          key: 'default_custom_tab_title',
          value: defaultCustomTitle.trim() || 'جدول المكملات',
        },
      ],
      { onConflict: 'key' }
    );

    setSaving(false);

    if (error) {
      toast.error(error.message || 'تعذر حفظ الإعدادات.');
      return;
    }

    setWhatsappNumber(sanitizedNumber);
    toast.success('تم حفظ إعدادات المنصة بنجاح');
  };

  const handleTestWhatsApp = () => {
    if (!sanitizedNumber) {
      toast.error('أدخل رقم واتساب أولاً للتجربة.');
      return;
    }
    openDirectWhatsAppChat(
      sanitizedNumber,
      'تجربة ربط رقم استقبال واتساب لمنصة G12 ✅'
    );
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPass.length < 8) {
      toast.error('يجب أن تكون كلمة المرور 8 أحرف على الأقل.');
      return;
    }
    if (newPass !== confirmPass) {
      toast.error('كلمتا المرور غير متطابقتين.');
      return;
    }

    setUpdatingPass(true);
    try {
      await updatePassword(newPass);
      setNewPass('');
      setConfirmPass('');
      toast.success('تم تغيير كلمة مرور الإدارة بنجاح');
    } catch (err) {
      toast.error(err?.message || 'تعذر تغيير كلمة المرور.');
    } finally {
      setUpdatingPass(false);
    }
  };

  const handleBroadcastPush = async (e) => {
    e.preventDefault();
    if (!pushTitle.trim() || !pushBody.trim()) {
      toast.error('يرجى كتابة عنوان ونص الإشعار.');
      return;
    }

    setSendingPush(true);
    const res = await notifyAllMembers({
      title: pushTitle.trim(),
      body: pushBody.trim(),
      url: '/app/workout',
    });
    setSendingPush(false);

    if (res?.error) {
      toast.error(
        'تعذر الإرسال — تأكد من نشر دالة send-push ومفاتيح VAPID في Supabase.'
      );
      return;
    }

    setPushTitle('');
    setPushBody('');
    toast.success(
      `تم إرسال الإشعار بنجاح إلى ${res?.sent ?? 0} جهاز مشترك مفعّل`
    );
  };

  return (
    <div className="space-y-5 animate-fade-in max-w-3xl">
      <div className="flex items-center gap-3">
        <GlassIconPill className="w-12 h-12" tone="lime">
          <Settings className="w-5 h-5" />
        </GlassIconPill>
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#F4F4F5]">
            إعدادات منصة G12
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            ضبط رقم واتساب الاستقبال، إشعارات المشتركين، وأمان حساب الإدارة
          </p>
        </div>
      </div>

      {/* General Settings */}
      {loading ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : (
        <GlassCard elevated className="p-5 sm:p-6">
          <form onSubmit={handleSave} className="space-y-5">
            <div className="space-y-2">
              <GlassInput
                id="admin_whatsapp_number"
                label="رقم واتساب الكابتن للتواصل المباشر (عراقي أو دولي)"
                hint="يظهر للمشترك كزر محادثة واتساب مباشرة — يمكنك كتابته مثل 07701234567 أو 9647701234567 وسيحوّله النظام تلقائياً للصيغة الدولية"
                required
                dir="ltr"
                inputClassName="text-right tabular-nums"
                placeholder="07701234567 أو 9647701234567"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
              />

              {sanitizedNumber === '9647700000000' && (
                <p className="text-xs text-amber-300 bg-amber-400/10 border border-amber-400/30 rounded-xl px-3.5 py-2">
                  تنبيه: الرقم الحالي هو رقم افتراضي تجريبي — استبدله برقم
                  واتساب الجيم الحقيقي واضغط حفظ الإعدادات.
                </p>
              )}

              {sanitizedNumber && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/[0.03] border border-white/[0.07] px-3.5 py-2.5">
                  <span className="text-xs text-[#A1A1AA]">
                    الصيغة الدولية المحفوظة:{' '}
                    <code dir="ltr" className="text-[#DFF77B] tabular-nums">
                      +{sanitizedNumber}
                    </code>
                  </span>
                  <GlassButton
                    variant="glass"
                    size="sm"
                    onClick={handleTestWhatsApp}
                    className="border-[#25D366]/35 text-[#D4F9E2]"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                    <span>تجربة المحادثة</span>
                  </GlassButton>
                </div>
              )}
            </div>

            <GlassInput
              id="default_custom_tab_title"
              label="العنوان الافتراضي لجدول المكملات"
              hint="يُستخدم كعنوان مبدئي عند إنشاء جدول مكملات جديد لأي مشترك"
              value={defaultCustomTitle}
              onChange={(e) => setDefaultCustomTitle(e.target.value)}
              placeholder="جدول المكملات"
            />

            <div className="pt-2 flex justify-end border-t border-white/[0.08]">
              <GlassButton
                type="submit"
                variant="primary"
                size="md"
                loading={saving}
              >
                <Save className="w-4 h-4" />
                <span>حفظ الإعدادات</span>
              </GlassButton>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Broadcast Push Notification to All Members */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <GlassIconPill className="w-10 h-10" tone="lime">
            <Bell className="w-4 h-4" />
          </GlassIconPill>
          <div>
            <h2 className="text-sm font-bold text-[#F4F4F5]">
              إرسال إشعار عام للمشتركين (Push Notification)
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              يصل مباشرةً كإشعار على هواتف المشتركين المفعّلين للإشعارات
            </p>
          </div>
        </div>

        <form onSubmit={handleBroadcastPush} className="space-y-3">
          <GlassInput
            placeholder="عنوان الإشعار (مثلاً: تنبيه هام من إدارة G12)"
            value={pushTitle}
            onChange={(e) => setPushTitle(e.target.value)}
          />
          <GlassTextarea
            rows={2}
            placeholder="نص الرسالة للمشتركين..."
            value={pushBody}
            onChange={(e) => setPushBody(e.target.value)}
          />
          <div className="flex justify-end">
            <GlassButton
              type="submit"
              variant="blue"
              size="md"
              loading={sendingPush}
              disabled={!pushTitle.trim() || !pushBody.trim()}
            >
              <Send className="w-4 h-4" />
              <span>إرسال الإشعار للجميع</span>
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {/* iPad & Fullscreen Dedicated Admin Device Mode */}
      <GlassCard className="p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <GlassIconPill
              className="w-10 h-10"
              tone={adminDevice ? 'lime' : 'blue'}
            >
              <Tablet className="w-4 h-4" />
            </GlassIconPill>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#F4F4F5]">
                وضع جهاز الإدارة والآيباد (ملء الشاشة)
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5 leading-snug">
                لتشغيل اللوحة على الآيباد بدون شريط متصفح: افتحها من Safari ثم
                «المشاركة ← إضافة إلى الشاشة الرئيسية»
              </p>
            </div>
          </div>

          <GlassButton
            variant={adminDevice ? 'primary' : 'glass'}
            size="sm"
            onClick={() => {
              const next = !adminDevice;
              setAdminDevice(next);
              setAdminDeviceMode(next);
              toast.success(
                next
                  ? 'تم تفعيل وضع جهاز الإدارة على هذا الجهاز'
                  : 'تم إيقاف وضع جهاز الإدارة على هذا الجهاز'
              );
            }}
            className="shrink-0"
          >
            {adminDevice ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>وضع الإدارة مفعّل</span>
              </>
            ) : (
              <span>تفعيل وضع جهاز الإدارة</span>
            )}
          </GlassButton>
        </div>

        <p className="text-[11px] text-[#A1A1AA] bg-white/[0.03] border border-white/[0.07] rounded-2xl px-3.5 py-2.5 leading-relaxed">
          عند تفعيل هذا الخيار على آيباد القاعة المثبّت كـ PWA، حتى لو سجل
          الكابتن خروجاً سيعود التطبيق مباشرةً لشاشة دخول الإدارة بدلاً من واجهة
          المشتركين.
        </p>
      </GlassCard>

      {/* Admin Security & Password Change (No admin email exposed) */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <GlassIconPill className="w-10 h-10" tone="blue">
            <ShieldCheck className="w-4 h-4" />
          </GlassIconPill>
          <div>
            <h2 className="text-sm font-bold text-[#F4F4F5]">
              أمان حساب الإدارة وكلمة المرور
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              الوصول محمي بسياسات Zero-Trust RLS ومصادقة خاصة بالإدارة
            </p>
          </div>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="pt-3 border-t border-white/[0.08] space-y-3"
        >
          <p className="text-xs font-bold text-[#F4F4F5] flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#DFF77B]" />
            <span>تغيير كلمة مرور حساب الإدارة</span>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                minLength={8}
                autoComplete="new-password"
                dir="ltr"
                placeholder="كلمة المرور الجديدة (8 أحرف+)"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="glass-input w-full min-h-[44px] rounded-2xl pr-3.5 pl-10 text-sm text-right"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl text-zinc-400 hover:text-white flex items-center justify-center"
                aria-label={showPass ? 'إخفاء' : 'إظهار'}
              >
                {showPass ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            <input
              type={showPass ? 'text' : 'password'}
              minLength={8}
              autoComplete="new-password"
              dir="ltr"
              placeholder="تأكيد كلمة المرور الجديدة"
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              className="glass-input w-full min-h-[44px] rounded-2xl px-3.5 text-sm text-right"
            />
          </div>

          <div className="flex justify-end">
            <GlassButton
              type="submit"
              variant="glass"
              size="md"
              loading={updatingPass}
              disabled={!newPass || !confirmPass}
              className="border-[#DFF77B]/30 text-[#DFF77B]"
            >
              <KeyRound className="w-4 h-4" />
              <span>تحديث كلمة المرور</span>
            </GlassButton>
          </div>
        </form>
      </GlassCard>
    </div>
  );
}
