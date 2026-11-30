# دليل تفعيل الإشعارات الفورية (PWA Web Push) وحفظ الكورس الذري — G12

## 1. تشغيل ملف الترقية في Supabase SQL Editor (مرة واحدة)
1. افتح **Supabase → SQL Editor**.
2. انسخ محتوى `supabase/upgrade_v2_atomic_and_push.sql` واضغط **Run**.
3. هذا ينشئ دالة حفظ الكورس الذرية `save_member_course` وجدول اشتراكات الإشعارات `push_subscriptions` مع حماية RLS كاملة.

## 2. تفعيل إرسال الإشعارات من الخادم (Supabase Edge Function)
- أضف `VITE_VAPID_PUBLIC_KEY` (المفتاح العام) في **Netlify Environment Variables** و`.env.local`.
- **لا تضع المفتاح الخاص (`VAPID_PRIVATE_KEY`) أبداً داخل GitHub** — اضبطه فقط داخل **Supabase Secrets**:

```bash
npx supabase login
npx supabase link --project-ref <YOUR_PROJECT_REF>
npx supabase secrets set VAPID_PUBLIC_KEY="<YOUR_VAPID_PUBLIC_KEY>" VAPID_PRIVATE_KEY="<YOUR_VAPID_PRIVATE_KEY>" VAPID_SUBJECT="mailto:admin@example.com"
npx supabase functions deploy send-push
```

> **ملاحظة:** حتى قبل نشر `send-push`، يعمل زر **«تفعيل الإشعارات»** و**«تجربة وصول الإشعار الآن»** داخل ملف المشترك بدون أي أخطاء، وبمجرد نشر الدالة تصبح الإشعارات الخلفية تصل تلقائياً عند:
> - قبول حساب المشترك
> - تحديث الكورس التدريبي
> - تعيين أو تحديث النظام الغذائي أو جدول المكملات
> - إرسال إشعار عام من صفحة **الإعدادات** في لوحة الأدمن
