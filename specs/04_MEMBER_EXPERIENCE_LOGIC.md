# 04 — Member Experience & Business Logic

## 1. Passwordless Google OAuth Flow
- Login screen shows:
  - G12 circular logo (`/logo.png`) with subtle ambient lime halo.
  - Headline: `"مرحباً بك في G12"` + concise subtitle.
  - Single primary glass CTA button: **"المتابعة باستخدام Google"** (with official crisp Google SVG mark).
  - **NO email input, NO password input, NO "forgot password" anywhere.**
- Triggers `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })`.
- Works natively across iPhone Safari / iOS PWA, Android Chrome / PWA, iPad, and Desktop.

---

## 2. Approval Waiting Gate (`status === 'pending'`)
- Immediately after first Google login, the user's profile starts as `status = 'pending'`.
- Render `PendingApprovalPage.jsx`:
  - Glass card showing:
    - G12 Logo + User's Google email & auto-generated **Member ID (`G12-XXXX`)**.
    - Message: `"تم استلام طلبك بنجاح — حسابك بانتظار موافقة إدارة الجيم"`.
    - `"تحديث الحالة"` button (re-fetches `profiles` so user enters immediately once approved without needing to log out).
    - `"تسجيل الخروج"` button.
- If `status === 'suspended'`, render a clean `SuspendedPage.jsx` instructing them to contact gym administration.

---

## 3. Tab 1: Workout Course & Smart Auto-Reset Cycle (`الكورس`)
- Displays an overview strip at the top:
  - Current progress bar (e.g., `تم إنجاز 2 من 4 أيام`) + completed cycles badge (`الجولات المكتملة: 3`).
- Lists all assigned days in order (`اليوم الأول`, `اليوم الثاني`, `اليوم الثالث`, `اليوم الرابع`...).
- **Visual Day Differentiation (Never Forget Yesterday's Workout):**
  - **Completed Days:** Distinct lime accent border (`#DFF77B`), filled lime checkmark icon, `"مكتمل"` badge + completion date, slightly dimmed opacity so active days pop.
  - **Next Up Day (first uncompleted day):** Highlighted with subtle blue/lime glow and `"التمرين التالي"` pill so the trainee opens it immediately.
  - **Upcoming Days:** Clean neutral frosted glass cards.
- **Inside a Day (Expandable or Full Sheet View):**
  - Automatically group `course_day_exercises` by `section_name_snapshot` preserving order:
    - Example: Header pill **الصدر** -> 4 exercises underneath; Header pill **الباي** -> 2 exercises underneath.
  - Each exercise row shows:
    - Local session checkbox (stored in `sessionStorage` so trainee can tick off exercises during their gym session),
    - Exercise Name (`exercise_name_snapshot`),
    - Sets × Reps pill (`sets_reps`, e.g., `4 × 12`),
    - Optional coach note (`notes`).
  - **Primary Action Button at Bottom of Day:**
    - If not completed: **"إنهاء اليوم"** -> calls `supabase.rpc('complete_workout_day', { p_day_id: day.id })`.
    - If completed: **"تم الإنجاز ✓ (اضغط للتراجع)"** -> calls `supabase.rpc('toggle_workout_day_undo', { p_day_id: day.id })`.
- **Automatic Cycle Reset:**
  - When `complete_workout_day` returns `{ cycle_reset: true, completed_cycles: N }`:
    - Show a sleek celebratory glass modal/toast: `"عاشت إيدك! أتممت الجولة رقم N — تم تصفير الأيام لبداية جولة جديدة"`.
    - Refresh course days so all days reset cleanly to uncompleted for the next round.
- Include a subtle secondary button `"إعادة تصفير الجولة يدوياً"` (with confirmation dialog) calling `reset_my_workout_cycle`.

---

## 4. Tab 2: Diet / Nutrition Plan (`النظام الغذائي`)
- If no diet is assigned yet, display a clean empty state: `"لم يتم إرفاق نظام غذائي بعد — تواصل مع الكابتن"`.
- When assigned, display:
  - Plan Title (`member_diets.title`) + optional Coach Notes banner (`member_diets.notes`).
  - Clean vertical list of Meal Glass Cards (`الوجبة الأولى`, `الوجبة الثانية`, etc.) with crisp line breaks and bulleted readability.

---

## 5. Tab 3: Dynamic 3rd Custom Schedule (`member_custom_schedules.tab_title`)
- **Dynamic Visibility:** Only show this tab in the bottom navigation if `member_custom_schedules` exists AND `is_active === true` AND `sections.length > 0`.
- **Dynamic Title:** The tab label & page header read directly from `member_custom_schedules.tab_title` (e.g., `"المكملات"`, `"الكارديو"`, `"الاستشفاء"`).
- Renders each Admin-created Section as a glass card, containing a clean numbered list (`1`, `2`, `3`...) inside frosted number badges with item text and optional details.

---

## 6. Tab 4: Profile & 6-Photo Hybrid WhatsApp Check-In (`ملفي`)
- **Profile Form (Saved to `profiles`):**
  - Display read-only `member_code` (`G12-XXXX`) in a blue frosted pill.
  - Editable inputs:
    1. `الاسم الكامل` (`full_name` — required)
    2. `رقم الهاتف` (`phone` — required)
    3. `الطول (سم)` (`height_cm` — numeric)
    4. `الوزن (كغم)` (`weight_kg` — numeric)
    5. `الهدف التدريبي` (`training_goal` — extra field 1, e.g., تضخيم / تنشيف / لياقة / زيادة قوة)
    6. `ملاحظات إضافية` (`notes` — extra field 2, e.g., إصابات، أوقات التمرين، حساسيات)
  - `"حفظ البيانات"` button saves directly to Supabase `profiles`.
- **6-Photo Body Check-In to WhatsApp (ZERO Database Storage):**
  - Clean 2×3 glass grid of 6 photo slots:
    1. `أمامي`
    2. `خلفي`
    3. `جانبي أيمن`
    4. `جانبي أيسر`
    5. `إضافية 1`
    6. `إضافية 2`
  - Also provide a convenient `"اختيار 6 صور دفعة واحدة"` multi-file input (`multiple accept="image/*"`) that populates up to 6 slots automatically, plus individual slot tap/replace/remove.
  - Validate file types (`image/*`) and show crisp local thumbnails with a counter (`تم اختيار X من 6 صور`).
  - **WhatsApp Message Template (Auto-Generated):**
    ```text
    📋 بيانات مشترك G12
    🆔 المعرّف: {member_code}
    👤 الاسم: {full_name}
    📱 الهاتف: {phone}
    📏 الطول: {height_cm} سم
    ⚖️ الوزن: {weight_kg} كغم
    🎯 الهدف: {training_goal}
    📝 ملاحظات: {notes}
    ```
  - **Hybrid Send Logic (`src/lib/whatsapp.js`):**
    - Fetch `admin_whatsapp_number` from `app_settings`.
    - Validate required fields (`full_name`, `phone`, `height_cm`, `weight_kg`) and save profile to Supabase first.
    - **Primary Action ("إرسال البيانات والـ 6 صور إلى واتساب"):**
      1. Copy the formatted message to clipboard automatically (`navigator.clipboard.writeText`) as a safety net (some Android/iOS WhatsApp versions ignore `text` when sharing multiple `files`).
      2. Check `navigator.canShare && files.length > 0 && navigator.canShare({ files })`:
         - If supported (Mobile Safari / Chrome / PWA): trigger `await navigator.share({ files, text: formattedMessage, title: 'G12 Check-in' })` and show a clear helper toast: `"تم نسخ بياناتك — اختر واتساب ثم محادثة الكابتن وأرسل الصور والرسالة"`.
         - Also display a clear **Secondary Direct Button**: `"فتح محادثة واتساب الكابتن مباشرة"` linking to `https://wa.me/{cleanPhone}?text={encodeURIComponent(formattedMessage)}` (perfect for desktop browsers or when the user wants to jump straight to the gym's exact WhatsApp chat).
