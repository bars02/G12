# دليل تفعيل رسائل التحقق واستعادة كلمة المرور لمنصة G12 (مجاني 100%)

يدعم التطبيق كلاً من **Gmail App Password SMTP** (مجاني تماماً بدون الحاجة لشراء دومين) و**Resend SMTP** (إذا أضفت دوميناً خاصاً لاحقاً) — وكلاهما يعمل عبر **Supabase Custom SMTP** دون كتابة أي مفتاح سري في الكود الأمامي.

---

## الخطوة 1: إعداد Gmail App Password SMTP في Supabase (مجاني وبدون دومين)

> ملاحظة: الحد المجاني لـ Gmail SMTP هو ~500 إيميل يومياً (يكفي تماماً لتأكيد الحسابات واستعادة كلمة المرور لجيم كامل).

1. افتح حساب Gmail المخصص للجيم ← **إدارة حسابك على Google (Manage your Google Account)** ← **الأمان (Security)**.
2. تأكد من تفعيل **التحقق بخطوتين (2-Step Verification)**.
3. من نفس صفحة الأمان (أو ابحث في أعلى الصفحة عن **App passwords / كلمات مرور التطبيقات**):
   - أنشئ كلمة مرور تطبيق جديدة باسم: `G12 Supabase SMTP`
   - انسخ الرمز المكوّن من **16 حرفاً** (بدون مسافات).
4. افتح **Supabase Dashboard** ← **Project Settings** ← **Authentication** ← **SMTP Settings**:
   - فعّل خيار **Enable Custom SMTP**
   - **Sender email**: بريد Gmail نفسه
   - **Sender name**: `G12 Gym`
   - **Host**: `smtp.gmail.com`
   - **Port number**: `465`
   - **Username**: بريد Gmail نفسه
   - **Password**: رمز الـ 16 حرفاً الذي نسخته من App Passwords
   - **Minimum interval per user**: `60` ثانية (لمنع الاستنزاف)
   - اضغط **Save**.

---

## بديل مستقبلي: الترقية إلى Resend SMTP (عند شراء دومين خاص)

إذا اشتريت دوميناً خاصاً لاحقاً (مثل `g12gym.com`) ووثّقته في [resend.com](https://resend.com):
- لا تحتاج لأي تعديل في الكود! فقط استبدل بيانات **Custom SMTP** في Supabase بـ:
  - **Host**: `smtp.resend.com`
  - **Port**: `465`
  - **Username**: `resend`
  - **Password**: مفتاح API الخاص بك من Resend (`re_...`)
  - **Sender email**: `noreply@yourdomain.com`

---

## الخطوة 2: إعدادات أمان المصادقة في Supabase (مهم جداً!)

افتح **Supabase Dashboard** ← **Authentication**:
1. **Providers ← Email**:
   - فعّل **Enable Email provider**
   - فعّل **Confirm email** *(إلزامي أمنياً لمنع انتحال الإيميلات واختطاف الحسابات قبل دخول Google!)*
   - اضبط **Minimum password length**: `8`
2. **URL Configuration**:
   - تأكد أن **Redirect URLs** تحتوي على:
     - `https://<YOUR_DOMAIN>/**`
     - `https://<YOUR_DOMAIN>/reset-password`
     - `https://<YOUR_DOMAIN>/<YOUR_ADMIN_PATH>/reset-password`

---

## الخطوة 3: قوالب البريد العربية الاحترافية (RTL)

افتح **Supabase Dashboard** ← **Authentication** ← **Email Templates** وانسخ القوالب التالية:

### 1. قالب تأكيد البريد الإلكتروني (`Confirm signup`)
- **Subject (العنوان):** `تأكيد بريدك الإلكتروني — منصة G12`
- **Body (المحتوى):**
```html
<div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; background:#09090B; color:#F4F4F5; padding:28px; border-radius:16px; max-width:520px; margin:0 auto; border:1px solid #27272A;">
  <h2 style="color:#DFF77B; margin:0 0 12px 0;">أهلاً بك في منصة G12</h2>
  <p style="color:#D4D4D8; font-size:14px; line-height:1.8; margin:0 0 20px 0;">
    شكراً لتسجيلك في منصة G12 التدريبية. اضغط على الزر أدناه لتأكيد بريدك الإلكتروني وإرسال طلب انضمامك مباشرة إلى الكابتن للموافقة:
  </p>
  <p style="text-align:center; margin:24px 0;">
    <a href="{{ .ConfirmationURL }}" style="background:#DFF77B; color:#09090B; text-decoration:none; font-weight:bold; padding:12px 26px; border-radius:12px; display:inline-block; font-size:15px;">
      تأكيد البريد الإلكتروني
    </a>
  </p>
  <p style="color:#A1A1AA; font-size:12px; line-height:1.6; margin:16px 0 0 0;">
    إذا لم تقم بإنشاء هذا الحساب يمكنك تجاهل هذه الرسالة بأمان.
  </p>
</div>
```

### 2. قالب استعادة كلمة المرور (`Reset Password`)
- **Subject (العنوان):** `إعادة تعيين كلمة المرور — منصة G12`
- **Body (المحتوى):**
```html
<div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; background:#09090B; color:#F4F4F5; padding:28px; border-radius:16px; max-width:520px; margin:0 auto; border:1px solid #27272A;">
  <h2 style="color:#DFF77B; margin:0 0 12px 0;">إعادة تعيين كلمة المرور</h2>
  <p style="color:#D4D4D8; font-size:14px; line-height:1.8; margin:0 0 20px 0;">
    تلقّينا طلباً لتغيير كلمة مرور حسابك في منصة G12. اضغط على الزر أدناه لتعيين كلمة مرور جديدة:
  </p>
  <p style="text-align:center; margin:24px 0;">
    <a href="{{ .ConfirmationURL }}" style="background:#DFF77B; color:#09090B; text-decoration:none; font-weight:bold; padding:12px 26px; border-radius:12px; display:inline-block; font-size:15px;">
      تعيين كلمة مرور جديدة
    </a>
  </p>
  <p style="color:#A1A1AA; font-size:12px; line-height:1.6; margin:16px 0 0 0;">
    الرابط صالح لمرة واحدة فقط. إذا لم تطلب تغيير كلمة المرور فتجاهل هذه الرسالة.
  </p>
</div>
```

### 3. قالب تغيير البريد الإلكتروني (`Change Email Address`)
- **Subject (العنوان):** `تأكيد تغيير البريد الإلكتروني — منصة G12`
- **Body (المحتوى):**
```html
<div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; background:#09090B; color:#F4F4F5; padding:28px; border-radius:16px; max-width:520px; margin:0 auto; border:1px solid #27272A;">
  <h2 style="color:#DFF77B; margin:0 0 12px 0;">تأكيد تغيير البريد الإلكتروني</h2>
  <p style="color:#D4D4D8; font-size:14px; line-height:1.8; margin:0 0 20px 0;">
    اضغط على الزر أدناه لتأكيد تحديث بريدك الإلكتروني في منصة G12:
  </p>
  <p style="text-align:center; margin:24px 0;">
    <a href="{{ .ConfirmationURL }}" style="background:#DFF77B; color:#09090B; text-decoration:none; font-weight:bold; padding:12px 26px; border-radius:12px; display:inline-block; font-size:15px;">
      تأكيد البريد الجديد
    </a>
  </p>
</div>
```

---

## اختياري (للحماية الإضافية من البوتات): Cloudflare Turnstile

إذا أردت إضافة حماية مجانية ضد البوتات على نموذج التسجيل بالإيميل واستعادة كلمة المرور:
1. من حسابك في **Cloudflare** ← **Turnstile** ← أنشئ Widget مجاني لموقعك واحصل على `Site Key` و`Secret Key`.
2. في **Supabase** ← **Authentication** ← **Attack Protection**: فعّل **Enable CAPTCHA protection** ← اختر **Cloudflare Turnstile** وألصق `Secret Key`.
3. في **Cloudflare Workers Build variables** أضف `VITE_TURNSTILE_SITE_KEY=<Site Key>` وأعد النشر (التطبيق سيعرضه تلقائياً بدون تعديل أي كود).
