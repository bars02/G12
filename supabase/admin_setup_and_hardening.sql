-- ============================================================================
-- G12 GYM PWA — ADMIN PROMOTION, SECURITY HARDENING & OFFICIAL EXERCISES SEED
-- Safe & Idempotent: Run once in Supabase SQL Editor AFTER supabase/schema.sql
-- Does NOT modify existing tables or delete any data.
-- ============================================================================

-- 1. Auto-assign role='admin' & status='approved' for your configured admin email
--    (Replace YOUR_ADMIN_EMAIL@gmail.com before executing in Supabase SQL Editor)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_primary_admin BOOLEAN;
BEGIN
  v_is_primary_admin := lower(COALESCE(NEW.email, '')) = 'your_admin_email@gmail.com';

  INSERT INTO public.profiles (id, email, full_name, avatar_url, role, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      CASE WHEN v_is_primary_admin THEN 'إدارة G12' ELSE '' END
    ),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
    CASE WHEN v_is_primary_admin THEN 'admin'::public.user_role ELSE 'member'::public.user_role END,
    CASE WHEN v_is_primary_admin THEN 'approved'::public.account_status ELSE 'pending'::public.account_status END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 2. Backfill & promote admin email if already created in auth.users
INSERT INTO public.profiles (id, email, full_name, role, status)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', 'إدارة G12'),
  'admin'::public.user_role,
  'approved'::public.account_status
FROM auth.users u
WHERE lower(u.email) = 'your_admin_email@gmail.com'
ON CONFLICT (id) DO UPDATE
SET
  role = 'admin'::public.user_role,
  status = 'approved'::public.account_status;

-- 3. Harden toggle_workout_day_undo so suspended users cannot undo days
CREATE OR REPLACE FUNCTION public.toggle_workout_day_undo(p_day_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member_id UUID;
BEGIN
  IF NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Account pending approval';
  END IF;

  SELECT mc.member_id INTO v_member_id
  FROM public.course_days cd
  JOIN public.member_courses mc ON mc.id = cd.course_id
  WHERE cd.id = p_day_id;

  IF v_member_id IS NULL OR (v_member_id <> auth.uid() AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.course_days
  SET is_completed = false, completed_at = NULL
  WHERE id = p_day_id;

  RETURN jsonb_build_object('day_id', p_day_id, 'is_completed', false);
END;
$$;

-- 4. Revoke anonymous (unauthenticated) EXECUTE privileges on workout RPCs
REVOKE ALL ON FUNCTION public.complete_workout_day(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_workout_day(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.toggle_workout_day_undo(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_workout_day_undo(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.reset_my_workout_cycle() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_my_workout_cycle() TO authenticated;

-- ============================================================================
-- 5. SEED OFFICIAL G12 GYM EXERCISE LIBRARY (60 ORGANIZED EXERCISES)
-- ============================================================================
INSERT INTO public.muscle_sections (name, sort_order) VALUES
  ('الصدر', 1),
  ('الظهر', 2),
  ('الأكتاف', 3),
  ('الباي', 4),
  ('التراي', 5),
  ('الأرجل', 6),
  ('البطن', 7)
ON CONFLICT (name) DO NOTHING;

WITH seed_data(section_name, ex_name, sort_order) AS (
  VALUES
    -- الصدر (13 تمرين)
    ('الصدر', 'بنج بريس حديد أعلى', 1),
    ('الصدر', 'بنج بريس حديد مستوي', 2),
    ('الصدر', 'بنج بريس حديد أسفل', 3),
    ('الصدر', 'بنج بريس دمبلص أعلى', 4),
    ('الصدر', 'بنج بريس دمبلص مستوي', 5),
    ('الصدر', 'بنج بريس دمبلص أسفل', 6),
    ('الصدر', 'بنج بريس همر أعلى', 7),
    ('الصدر', 'بنج بريس همر مستوي', 8),
    ('الصدر', 'بنج بريس همر أسفل', 9),
    ('الصدر', 'بلوفر', 10),
    ('الصدر', 'فراشة أمامي', 11),
    ('الصدر', 'فتح دمبلص', 12),
    ('الصدر', 'جمع بكرات', 13),

    -- الظهر (10 تمارين)
    ('الظهر', 'سحب بكرة من الأعلى', 1),
    ('الظهر', 'سحب بكرة من الأمام', 2),
    ('الظهر', 'سحب بكرة من الأسفل', 3),
    ('الظهر', 'سحب همر من الأعلى', 4),
    ('الظهر', 'سحب همر من الأمام', 5),
    ('الظهر', 'سحب T إسناد الصدر', 6),
    ('الظهر', 'سحب T منحني', 7),
    ('الظهر', 'سحب جهاز منحني', 8),
    ('الظهر', 'سحب حديد', 9),
    ('الظهر', 'سحب دمبلص', 10),

    -- الأكتاف (18 تمرين)
    ('الأكتاف', 'بريس دمبلص اعتيادي', 1),
    ('الأكتاف', 'بريس دمبلص متقابل', 2),
    ('الأكتاف', 'بريس جهاز أمامي', 3),
    ('الأكتاف', 'بريس جهاز متقابل', 4),
    ('الأكتاف', 'بريس حديد اعتيادي', 5),
    ('الأكتاف', 'بريس حديد مقلوب', 6),
    ('الأكتاف', 'نشر أمامي دمبلص', 7),
    ('الأكتاف', 'نشر أمامي حديد', 8),
    ('الأكتاف', 'نشر أمامي بكرة', 9),
    ('الأكتاف', 'نشر أمامي قرص', 10),
    ('الأكتاف', 'بريس سمث', 11),
    ('الأكتاف', 'نشر دمبلص جانبي', 12),
    ('الأكتاف', 'نشر بكرة جانبي', 13),
    ('الأكتاف', 'نشر جهاز جانبي', 14),
    ('الأكتاف', 'نشر فراشة خلفي', 15),
    ('الأكتاف', 'نشر دمبلص خلفي', 16),
    ('الأكتاف', 'نشر بكرة خلفي', 17),
    ('الأكتاف', 'هز الأكتاف', 18),

    -- الباي / بايسبس (6 تمارين)
    ('الباي', 'كيرل حديد وسط', 1),
    ('الباي', 'كيرل حديد ضيق', 2),
    ('الباي', 'كيرل حديد واسع', 3),
    ('الباي', 'كيرل دمبلص', 4),
    ('الباي', 'كيرل بكرة', 5),
    ('الباي', 'كيرل لاري', 6),

    -- التراي / ترايسبس (5 تمارين)
    ('التراي', 'ترايسبس بكرة', 1),
    ('التراي', 'ترايسبس حديد ضيق', 2),
    ('التراي', 'ترايسبس حديد وسط', 3),
    ('التراي', 'ترايسبس حديد', 4),
    ('التراي', 'ترايسبس جهاز', 5),

    -- الأرجل (8 تمارين)
    ('الأرجل', 'ترايسبس سيقان أمامي', 1),
    ('الأرجل', 'كيرل سيقان خلفي', 2),
    ('الأرجل', 'ليك بريس ماكنة', 3),
    ('الأرجل', 'هاك باك جهاز', 4),
    ('الأرجل', 'هاك باك', 5),
    ('الأرجل', 'دبني', 6),
    ('الأرجل', 'دواخل', 7),
    ('الأرجل', 'خوارج', 8)
)
INSERT INTO public.exercises (section_id, name, default_note, sort_order)
SELECT s.id, d.ex_name, '', d.sort_order
FROM seed_data d
JOIN public.muscle_sections s ON s.name = d.section_name
WHERE NOT EXISTS (
  SELECT 1
  FROM public.exercises e
  WHERE e.section_id = s.id
    AND e.name = d.ex_name
);

-- 6. Verification: check Admin profile & exercise counts per section
SELECT
  s.sort_order,
  s.name AS section_name,
  COUNT(e.id) AS exercises_count
FROM public.muscle_sections s
LEFT JOIN public.exercises e ON e.section_id = s.id
GROUP BY s.id, s.sort_order, s.name
ORDER BY s.sort_order;
