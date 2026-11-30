# دليل تشغيل ونشر منصة G12 (Supabase + GitHub + Netlify)

## 1. إعداد قاعدة البيانات (Supabase)
1. افتح مشروعك في **Supabase** → اذهب إلى **SQL Editor**.
2. انسخ محتوى الملف `supabase/schema.sql` بالكامل واضغط **Run**.
3. تم إنشاء الجداول، الأقسام الافتراضية (الصدر، الظهر، الأكتاف، الباي، التراي، الأرجل، البطن)، ودوال إتمام الجولات وحماية RLS تلقائياً.

## 2. تفعيل تسجيل الدخول المباشر عبر Google
1. من **Google Cloud Console** أنشئ **OAuth 2.0 Client ID (Web Application)**.
2. أضف رابط الاستدعاء التالي في Authorized Redirect URIs:
   `https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback`
3. من **Supabase → Authentication → Providers → Google**:
   - فعّل Google وأدخل `Client ID` و `Client Secret`.
4. من **Supabase → Authentication → URL Configuration**:
   - ضع رابط موقعك على Netlify داخل **Site URL**.
   - أضف في **Redirect URLs**:
     - `https://<your-site>.netlify.app/**`
     - `http://localhost:5173/**`

## 3. ترقية حسابك إلى أدمن (Admin)
1. سجّل دخول أول مرة في التطبيق بحسابك على جوجل.
2. افتح **Supabase → Table Editor → profiles**.
3. ابحث عن إيميلك وغيّر:
   - `role` من `member` إلى `admin`
   - `status` من `pending` إلى `approved`
4. حدّث الصفحة وستفتح لك لوحة تحكم الأدمن مباشرة!

## 4. النشر على GitHub و Netlify
1. ارفع الفولدر على مستودع **GitHub**.
2. اربط المستودع في **Netlify** (سيقرأ إعدادات البناء من `netlify.toml` تلقائياً).
3. في إعدادات Netlify (**Environment variables**) أضف:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. بعد النشر، ادخل إلى **الإعدادات** في لوحة الأدمن وأضف رقم واتساب الجيم بصيغة دولية بدون علامة `+` (مثلاً `9647701234567`).
