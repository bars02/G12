import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  Lock,
  Database,
  Smartphone,
  Ban,
  Dumbbell,
} from 'lucide-react';
import {
  GlassButton,
  GlassCard,
  GlassIconPill,
} from '../../components/ui/GlassPrimitives';

export default function PrivacyPolicyPage() {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/login');
    }
  };

  return (
    <main className="min-h-[100dvh] px-4 py-8 safe-pt safe-pb">
      <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">
        <div className="flex items-center justify-between gap-3">
          <GlassButton variant="glass" size="md" onClick={handleBack}>
            <ArrowRight className="w-4 h-4" />
            <span>العودة للتطبيق</span>
          </GlassButton>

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
                سياسة الخصوصية وتعريف المنصة — G12
              </h1>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                منصة رياضية مجانية مرافقة لمشتركي جيم G12
              </p>
            </div>
          </div>

          <div className="space-y-4 text-sm text-[#D4D4D8] leading-relaxed">
            <section className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[#DFF77B]" />
                <span>1. فكرة عمل المنصة</span>
              </h2>
              <p>
                منصة <strong>G12</strong> هي أداة رقمية بسيطة ومجانية مخصصة
                لمشتركي <strong>جيم G12 الرياضي</strong> فقط، تتيح للمشترك بعد
                موافقة إدارة الجيم عرض جدوله التدريبي اليومي، والنظام الغذائي،
                وجدول المكملات المخصّص له من قبل مدرب الجيم، ومتابعة إنجاز أيام
                التمرين بسهولة.
              </p>
            </section>

            <section className="rounded-2xl bg-[#DFF77B]/[0.06] border border-[#DFF77B]/25 p-4 space-y-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Ban className="w-4 h-4 text-[#DFF77B]" />
                <span>2. منصة غير مادية (خالية من أي تعاملات مالية أو بيع)</span>
              </h2>
              <p>
                هذه المنصة <strong>ليست متجراً إلكترونياً ولا منصة تداول</strong>،
                ولا يتم بداخلها أي دفع إلكتروني، أو بيع أو شراء منتجات، أو جمع
                معلومات بطاقات مصرفية، أو معاملات مالية من أي نوع، كما لا تحتوي
                على إعلانات أو روابط ربحية خارجية. استخدام المنصة مجاني بالكامل
                لأغراض التنظيم الرياضي فقط.
              </p>
            </section>

            <section className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#7CC4E8]" />
                <span>3. البيانات التي تُجمع وطريقة استخدامها</span>
              </h2>
              <p>
                عند تسجيل الدخول بحساب Google، يُستخدم الحساب فقط للتحقق من هوية
                المشترك وإنشاء معرّف رياضي له (`G12-XXXX`). ويدخل المشترك
                اختيارياً بياناته التدريبية الأساسية (الاسم، رقم الهاتف، الطول،
                الوزن، والهدف الرياضي) ليتمكن الكابتن من إعداد جدوله المناسب.
              </p>
            </section>

            <section className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#7CC4E8]" />
                <span>4. خصوصية الصور والإشعارات</span>
              </h2>
              <p>
                صور متابعة التطور التي يختارها المشترك <strong>لا تُرفع ولا
                تُخزّن مطلقاً</strong> على أي خادم أو قاعدة بيانات، بل تبقى
                محلياً على جهاز المشترك ويختار هو بنفسه مشاركتها مباشرة مع
                الكابتن عبر واتساب. وتُستخدم الإشعارات الاختيارية فقط لتنبيه
                المشترك عند تحديث جدوله التدريبي أو الغذائي.
              </p>
            </section>

            <section className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-2">
              <h2 className="text-base font-bold text-[#F4F4F5] flex items-center gap-2">
                <Database className="w-4 h-4 text-[#DFF77B]" />
                <span>5. حماية البيانات وحقوق المشترك</span>
              </h2>
              <p>
                جميع بيانات الجداول محمية بعزل تام (Row Level Security) بحيث لا
                يرى جدولك سوى حسابك وإدارة جيم G12 فقط، ولا نبيع أو نشارك أي
                بيانات مع أطراف ثالثة. يمكنك في أي وقت طلب تعديل أو حذف حسابك
                وبياناتك بالكامل عبر التواصل المباشر مع إدارة جيم G12.
              </p>
            </section>
          </div>
        </GlassCard>
      </div>
    </main>
  );
}
