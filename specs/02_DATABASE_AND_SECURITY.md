# 02 — Database Schema & Zero-Trust Security

> The complete, production-ready SQL script is already provided in `supabase/schema.sql`. Frontend code MUST align strictly with the exact table names, columns, enums, and RPC signatures below.

---

## 1. Core Tables & Contracts
1. **`app_settings`**
   - `key` (text PK), `value` (text), `updated_at`
   - Default keys seeded:
     - `'admin_whatsapp_number'` (e.g. `'9647XXXXXXXXX'` — international format without `+`)
     - `'default_custom_tab_title'` (e.g. `'جدول المكملات'`)
2. **`profiles`**
   - `id` (UUID PK -> `auth.users(id)`), `member_code` (text UNIQUE, auto-generated `G12-1001`, `G12-1002`...), `email`, `avatar_url`, `role` (`'member' | 'admin'`), `status` (`'pending' | 'approved' | 'suspended'`), `full_name`, `phone`, `height_cm`, `weight_kg`, `training_goal`, `notes`, `completed_cycles` (int default 0), `created_at`, `updated_at`.
3. **`muscle_sections`**
   - `id` (UUID PK), `name` (text UNIQUE), `sort_order` (int), `created_at`.
4. **`exercises`**
   - `id` (UUID PK), `section_id` (UUID FK -> `muscle_sections(id)` ON DELETE CASCADE), `name` (text), `default_note` (text), `sort_order` (int).
5. **`member_courses`**
   - `id` (UUID PK), `member_id` (UUID UNIQUE FK -> `profiles(id)` ON DELETE CASCADE), `title` (text default `'الكورس التدريبي'`), `notes` (text), `updated_at`.
6. **`course_days`**
   - `id` (UUID PK), `course_id` (UUID FK -> `member_courses(id)` ON DELETE CASCADE), `day_number` (int), `title` (text — e.g. `'اليوم الأول'`), `is_completed` (boolean default false), `completed_at` (timestamptz).
7. **`course_day_exercises`**
   - `id` (UUID PK), `day_id` (UUID FK -> `course_days(id)` ON DELETE CASCADE), `section_id` (UUID nullable FK -> `muscle_sections(id)` ON DELETE SET NULL), `section_name_snapshot` (text NOT NULL), `exercise_id` (UUID nullable FK -> `exercises(id)` ON DELETE SET NULL), `exercise_name_snapshot` (text NOT NULL), `sets_reps` (text NOT NULL — e.g. `'4 × 12'`), `notes` (text), `sort_order` (int).
8. **`diet_templates`**
   - `id` (UUID PK), `title` (text), `notes` (text), `meals` (JSONB array: `[{"order": 1, "title": "الوجبة الأولى", "content": "..."}]`), `created_at`, `updated_at`.
9. **`member_diets`**
   - `id` (UUID PK), `member_id` (UUID UNIQUE FK -> `profiles(id)` ON DELETE CASCADE), `title` (text), `notes` (text), `meals` (JSONB array), `updated_at`.
10. **`custom_schedule_templates`**
    - `id` (UUID PK), `tab_title` (text), `notes` (text), `sections` (JSONB array: `[{"title": "القسم", "items": [{"order": 1, "text": "...", "details": "..."}]}]`), `created_at`, `updated_at`.
11. **`member_custom_schedules`**
    - `id` (UUID PK), `member_id` (UUID UNIQUE FK -> `profiles(id)` ON DELETE CASCADE), `tab_title` (text), `notes` (text), `sections` (JSONB array), `is_active` (boolean default true), `updated_at`.

---

## 2. Atomic PostgreSQL RPCs (Use Directly from Frontend)
1. **`complete_workout_day(p_day_id uuid)`** -> returns `JSONB`:
   ```json
   {
     "day_id": "...",
     "is_completed": true,
     "cycle_reset": true,
     "completed_cycles": 3
   }
   ```
   - Verifies the calling user owns `p_day_id` and has `status = 'approved'`.
   - Marks the day completed (`is_completed = true, completed_at = now()`).
   - Atomically checks if ALL days in that course are now completed. If yes:
     - Increments `profiles.completed_cycles` by 1,
     - Resets `is_completed = false, completed_at = null` on all days in that course,
     - Returns `"cycle_reset": true` and the new `"completed_cycles"` count so the UI triggers the celebratory toast/modal.
2. **`toggle_workout_day_undo(p_day_id uuid)`** -> Allows a member to uncheck a day they accidentally tapped before the full cycle finishes.
3. **`reset_my_workout_cycle()`** -> Allows an approved member to manually reset their current cycle back to Day 1.

---

## 3. Security & Zero-Trust Enforcement
- **RLS Enabled on 100% of Tables.**
- **`is_admin()` SECURITY DEFINER Helper:** Prevents infinite RLS recursion on `profiles`.
- **Anti-Privilege-Escalation Trigger (`protect_profile_sensitive_columns`):** Even if a malicious user sends a direct Supabase API `PATCH` trying to change their own `role`, `status`, `member_code`, or `completed_cycles`, the database trigger rejects/reverts it unless `is_admin()` is true.
- **Strict Environment Hygiene:** Frontend uses ONLY `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. NEVER reference `service_role`.
- **Input Sanitization:** Validate heights, weights, phone numbers, and text lengths client-side; avoid `dangerouslySetInnerHTML` everywhere.
