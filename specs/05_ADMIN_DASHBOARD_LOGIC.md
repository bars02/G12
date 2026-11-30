# 05 — Admin Dashboard (iPad-First Coach Workspace)

> Strictly protected by `profile.role === 'admin'`. Entire module lazy-loaded via `React.lazy`. Designed primarily for **iPad landscape/portrait** with smooth split-pane interactions and generous touch targets (`>= 44px`).

---

## Navigation Sidebar (5 Modules)
1. **المشتركون والطلبات** (`MembersManager`) — with live badge count of `pending` requests.
2. **مكتبة التمارين** (`ExerciseLibraryManager`) — Create muscle sections & exercises ONCE, reuse forever.
3. **الأنظمة الغذائية** (`DietManager`) — Reusable diet plan templates.
4. **الجدول الثالث المخصص** (`CustomScheduleManager`) — Reusable custom schedule templates & default tab name.
5. **الإعدادات** (`AdminSettings`) — Gym WhatsApp reception number + defaults + preview Member App toggle.

---

## Module 1: Members & Approvals (`MembersManager.jsx`)
- Filter pills:
  - `طلبات الانتظار` (`status = 'pending'`)
  - `المشتركون النشطون` (`status = 'approved'`)
  - `الموقوفون` (`status = 'suspended'`)
- Instant search bar filtering by `full_name`, `member_code` (`G12-XXXX`), `phone`, or `email`.
- **Pending Cards:** Show Google email, avatar, `member_code`, signup date, and crisp one-tap buttons:
  - `"قبول وتفعيل"` (`status = 'approved'`, lime primary CTA)
  - `"رفض / إيقاف"` (`status = 'suspended'`)
- **Approved Members List:** Clicking any member opens **`MemberDetailWorkspace.jsx`**, which has:
  - Member Summary Header (Name, `G12-XXXX`, Phone, Height, Weight, Goal, Notes, Completed Cycles, quick WhatsApp contact link, Suspend/Reactivate toggle).
  - 3 Sub-Tabs for this specific member:
    1. **الكورس التدريبي** (`CourseBuilder`)
    2. **النظام الغذائي** (`MemberDietEditor`)
    3. **الجدول الثالث** (`MemberCustomScheduleEditor`)

---

## Module 2: Exercise Library — Create Once, Reuse Forever (`ExerciseLibraryManager.jsx`)
- **iPad Split-Pane Layout:**
  - **Right Pane (RTL start): Muscle Sections (`muscle_sections`)**
    - `+ إنشاء قسم جديد` (e.g., `الصدر`, `الظهر`, `الأكتاف`, `الباي`, `التراي`, `الأرجل`, `البطن`, `الكارديو`).
    - Edit section name / Delete section (with confirmation; safe because existing courses use snapshots).
  - **Left Pane: Exercises inside Selected Section (`exercises`)**
    - `+ إضافة تمرين` (Exercise Name + optional default note).
    - Quick inline Edit & Delete.
    - Pure lightweight text — ZERO images/icons.

---

## Module 3: Interactive Workout Course Builder (`CourseBuilder.jsx`)
- **iPad-Friendly Split-Pane Builder:**
  - **Day Strip / Tabs at Top:** `اليوم الأول`, `اليوم الثاني`, `اليوم الثالث`... + `+ إضافة يوم جديد`.
    - Editable day title (default auto-named `اليوم الأول`, `اليوم الثاني`, etc.), delete day button, completion status indicator.
  - **Right Pane (Selected Day's Program):**
    - Displays exercises grouped cleanly by their Muscle Section (`الصدر`, `الباي`, etc.).
    - Each exercise card has fast inline editable inputs for:
      - `التكرارات والجولات` (`sets_reps` — e.g. `4 × 12` or `12-10-8-8`, with quick-tap preset chips like `4×12`, `4×10`, `3×15`, `3×12` for rapid iPad entry!),
      - `ملاحظة` (`notes`),
      - Reorder up/down arrows & Delete icon.
  - **Left Pane (Quick Exercise Picker from Library):**
    - Section filter pills (`الصدر`, `الظهر`, `الباي`...) at top.
    - Tap `+` on any exercise to append it immediately into the currently selected Day (pre-filling `section_name_snapshot` and `exercise_name_snapshot`).
    - Coach can effortlessly mix exercises from multiple sections into the same day (e.g., 4 exercises from `الصدر` + 2 exercises from `الباي`).
  - **Save / Live Edit:** `"حفظ التعديلات"` (or instant save with clear saved badge) pushes updates immediately to Supabase so the member sees changes live.

---

## Module 4: Diet Plans — Library + Dual-Mode Member Assignment
1. **Master Diet Templates (`DietManager.jsx`):**
   - Create/Edit/Delete reusable diet plans (`diet_templates`):
     - Plan Title (e.g., `تنشيف 2200 سعرة`, `تضخيم نظيف`),
     - General Notes (water intake, timing),
     - Dynamic Meals list (`+ إضافة وجبة`: Meal Title + Meal Content/Quantities, reorderable).
2. **Per-Member Diet Editor (`MemberDietEditor` inside `MemberDetailWorkspace`):**
   - **Mode A (Full Template Assignment):** Dropdown/Picker `"إرفاق نظام جاهز"` -> copies the entire template into `member_diets` with 1 tap (cloning it so custom edits for this trainee do NOT alter the master template).
   - **Mode B (Custom / Hybrid Meals):** Coach can add individual meals (`+ إضافة وجبة مخصصة`), edit quantities, reorder, or remove meals directly on this member's diet plan, then save.

---

## Module 5: Flexible 3rd Custom Schedule Builder
1. **Templates & Global Default (`CustomScheduleManager.jsx`):**
   - Create reusable 3rd schedule templates (`custom_schedule_templates`) with:
     - Editable Schedule Title (`tab_title` — e.g. `جدول المكملات`, `برنامج الكارديو`, `تمارين الإطالة`),
     - Dynamic Sections (`+ إنشاء قسم`),
     - Inside each section: numbered items `1, 2, 3...` (`+ إضافة عنصر`: item text + optional details).
2. **Per-Member 3rd Schedule Editor (inside `MemberDetailWorkspace`):**
   - Toggle Switch: `تفعيل وإظهار هذا الجدول للمشترك` (`is_active`).
   - Editable Title input (`tab_title`) — updates the exact tab name shown in the Member App!
   - Quick `"نسخ من قالب جاهز"` picker OR build from scratch by creating Sections and numbered items (`1, 2, 3...`).

---

## Module 6: Admin Settings (`AdminSettings.jsx`)
- **Gym WhatsApp Reception Number (`admin_whatsapp_number`):** Input with format hint (e.g. `9647701234567` without `+` or spaces) + test button.
- **Default 3rd Schedule Title (`default_custom_tab_title`).**
- **Quick Link:** `"معاينة واجهة المشترك"` so the Admin can test the trainee experience anytime.
