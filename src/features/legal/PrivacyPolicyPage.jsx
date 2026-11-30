import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight, Lock, Database, Smartphone } from 'lucide-react';
import {
  GlassButton,
  GlassCard,
  GlassIconPill,
} from '../../components/ui/GlassPrimitives';

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-[100dvh] px-4 py-8 safe-pt safe-pb">
      <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">
        <div className="flex items-center justify-between gap-3">
          <Link to="/login">
            <GlassButton variant="glass" size="md">
              <ArrowRight className="w-4 h-4" />
              <span>العودة للتطبيق</span>
            </GlassButton>
          </Link>

          <div className="w-11 h-11 rounded-2xl p-0.5 glass-icon-pill border-[#DFF77B]/30 overflow-hidden">
            <img
              src="/logo.png"
              alt="G12"
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>
        </div>

        <GlassCard elevated className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <GlassIconPill className="w-12 h-12" tone="lime">
              <ShieldCheck className="w-6 h-6" />
            </GlassIconPill>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#F4F4F5]">
                سياسة الخصوصية — منصة G12
              </h1>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                جيم G12 • حماية بيانات المشتركين
              </p>
            </div>
          </div>

          <div className="space-y-4 text-sm text-[#D4D4D8] leading-relaxed">
            <section className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#DFF77B]" />
                <span>1. البيانات التي نجمعها</span>
              </h2>
              <p>
                عند تسجيل الدخول عبر Google، نستخدم الاسم والصورة الشخصية ومعرّف
                الحساب فقط لإنشاء ملفك الرياضي في جيم G12. كما يحفظ المشترك
                اختيارياً بياناته التدريبية (الاسم، رقم الهاتف، الطول، الوزن،
                الهدف التدريبي) لمتابعة كورسه مع الكابتن.
              </p>
            </section>

            <section className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#7CC4E8]" />
                <span>2. صور التحديث (Check-in) والإشعارات</span>
              </h2>
              <p>
                الصور الست التي يختارها المشترك لمتابعة التطور <strong>لا تُرفع
                أو تُخزّن مطلقاً</strong> على خوادمنا أو قواعد بياناتنا؛ بل تبقى
                محلياً على جهاز المشترك وتُرسل مباشرةً إلى واتساب الكابتن بموافقة
                المستخدم. وتُستخدم إشعارات التطبيق فقط لتنبيهك عند تحديث الكورس
                أو النظام الغذائي.
              </p>
            </section>

            <section className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Database className="w-4 h-4 text-[#DFF77B]" />
                <span>3. حماية البيانات وعدم مشاركتها</span>
              </h2>
              <p>
                جميع البيانات محمية بسياسات عزل صارمة (Row Level Security) بحيث لا
                يطلع على برنامجك التدريبي أو الغذائي سوى حسابك وإدارة جيم G12
                فقط، ولا نبيع أو نشارك بياناتك مع أي طرف ثالث. يمكنك طلب حذف
                حسابك وبياناتك في أي وقت عبر التواصل مع إدارة الجيم.
              </p>
            </section>
          </div>
        </GlassCard>
      </div>
    </main>
  );
}
