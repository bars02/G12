-- ============================================================================
-- G12 GYM PWA — V3 UPGRADE:
--   1. Course Duration (start_date, duration_days, end_date — or open-ended)
--   2. Admin-Only Course Archives (member_course_archives + Zero-Trust RLS)
--   3. Atomic RPCs: save_member_course (with duration), archive_member_course,
--      delete_member_course, delete_course_archive
--   4. Auth Hardening: Real user-entered name/phone (never Google display name),
--      keeps Google avatar_url, tracks email_confirmed for Email/Password signups
--
-- Safe & Idempotent: Run once in Supabase SQL Editor AFTER schema.sql & v2.
-- Does NOT drop existing tables, does NOT touch existing member/admin data.
-- ============================================================================

-- 1. COURSE DURATION COLUMNS ON member_courses
ALTER TABLE public.member_courses
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS duration_days INTEGER,
  ADD COLUMN IF NOT EXISTS end_date DATE;

DO $$ BEGIN
  ALTER TABLE public.member_courses
    ADD CONSTRAINT chk_member_courses_duration_days
    CHECK (duration_days IS NULL OR (duration_days >= 1 AND duration_days <= 365));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_member_courses_end_date
  ON public.member_courses(end_date)
  WHERE end_date IS NOT NULL;

-- 2. EMAIL CONFIRMATION TRACKING ON profiles (Default TRUE so existing users stay unaffected)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_confirmed BOOLEAN NOT NULL DEFAULT true;

-- Sync existing profiles with auth.users confirmation state safely
UPDATE public.profiles p
SET email_confirmed = (u.email_confirmed_at IS NOT NULL)
FROM auth.users u
WHERE u.id = p.id
  AND p.status = 'pending'
  AND p.role = 'member';

-- 3. ADMIN-ONLY COURSE ARCHIVES TABLE (Immutable JSONB Snapshot)
CREATE TABLE IF NOT EXISTS public.member_course_archives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'الكورس التدريبي',
  notes TEXT DEFAULT '',
  start_date DATE,
  duration_days INTEGER,
  end_date DATE,
  completed_cycles_snapshot INTEGER NOT NULL DEFAULT 0,
  days_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_course_archives_member_archived
  ON public.member_course_archives(member_id, archived_at DESC);

ALTER TABLE public.member_course_archives ENABLE ROW LEVEL SECURITY;

-- Strict Zero-Trust RLS: Admin ONLY (members cannot read, insert, update, or delete archives)
DROP POLICY IF EXISTS "course_archives_admin_all" ON public.member_course_archives;
CREATE POLICY "course_archives_admin_all" ON public.member_course_archives
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. AUTH TRIGGERS: REAL USER NAME/PHONE + GOOGLE AVATAR + EMAIL CONFIRMATION SYNC
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_custom_name TEXT;
  v_custom_phone TEXT;
  v_avatar TEXT;
  v_confirmed BOOLEAN;
BEGIN
  -- Read ONLY explicit G12 form metadata (never auto-copy Google display name)
  v_custom_name := left(trim(COALESCE(NEW.raw_user_meta_data->>'g12_full_name', '')), 120);
  v_custom_phone := left(trim(COALESCE(NEW.raw_user_meta_data->>'g12_phone', '')), 30);
  -- Keep Google profile photo when available
  v_avatar := COALESCE(
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_user_meta_data->>'picture',
    ''
  );
  v_confirmed := (NEW.email_confirmed_at IS NOT NULL);

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    phone,
    avatar_url,
    role,
    status,
    email_confirmed
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    v_custom_name,
    v_custom_phone,
    v_avatar,
    'member',
    'pending',
    v_confirmed
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_user_email_confirmed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    UPDATE public.profiles
    SET email_confirmed = true
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_email_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_email_confirmed();

-- Harden sensitive column protection (prevent members from spoofing email_confirmed)
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  NEW.role := OLD.role;
  NEW.status := OLD.status;
  NEW.member_code := OLD.member_code;
  NEW.email := OLD.email;
  NEW.completed_cycles := OLD.completed_cycles;
  NEW.email_confirmed := OLD.email_confirmed;
  RETURN NEW;
END;
$$;

-- 5. ATOMIC RPC: save_member_course (Now with Duration & Start/End Dates)
-- Drop previous 4-arg signature first so PostgREST never hits overload ambiguity (PGRST203)
DROP FUNCTION IF EXISTS public.save_member_course(UUID, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.save_member_course(UUID, TEXT, TEXT, JSONB, DATE, INTEGER);

CREATE OR REPLACE FUNCTION public.save_member_course(
  p_member_id UUID,
  p_title TEXT,
  p_notes TEXT,
  p_days JSONB,
  p_start_date DATE DEFAULT NULL,
  p_duration_days INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course_id UUID;
  v_day JSONB;
  v_ex JSONB;
  v_day_id UUID;
  v_day_idx INTEGER := 0;
  v_ex_idx INTEGER;
  v_kept_day_ids UUID[] := ARRAY[]::UUID[];
  v_sec_id UUID;
  v_ex_id UUID;
  v_start_date DATE;
  v_duration INTEGER;
  v_end_date DATE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  IF p_duration_days IS NOT NULL THEN
    IF p_duration_days < 1 OR p_duration_days > 365 THEN
      RAISE EXCEPTION 'Duration must be between 1 and 365 days';
    END IF;
    v_duration := p_duration_days;
    v_start_date := COALESCE(p_start_date, CURRENT_DATE);
    v_end_date := v_start_date + v_duration;
  ELSE
    v_duration := NULL;
    v_start_date := p_start_date;
    v_end_date := NULL;
  END IF;

  -- Upsert course header with duration fields
  INSERT INTO public.member_courses (
    member_id,
    title,
    notes,
    start_date,
    duration_days,
    end_date
  )
  VALUES (
    p_member_id,
    COALESCE(NULLIF(trim(p_title), ''), 'الكورس التدريبي'),
    COALESCE(trim(p_notes), ''),
    v_start_date,
    v_duration,
    v_end_date
  )
  ON CONFLICT (member_id) DO UPDATE
  SET
    title = EXCLUDED.title,
    notes = EXCLUDED.notes,
    start_date = EXCLUDED.start_date,
    duration_days = EXCLUDED.duration_days,
    end_date = EXCLUDED.end_date,
    updated_at = now()
  RETURNING id INTO v_course_id;

  -- Upsert each day in order and sync its exercises atomically
  FOR v_day IN SELECT value FROM jsonb_array_elements(COALESCE(p_days, '[]'::jsonb))
  LOOP
    v_day_idx := v_day_idx + 1;
    v_day_id := NULL;

    IF (v_day->>'id') IS NOT NULL
       AND (v_day->>'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN
      UPDATE public.course_days
      SET
        day_number = v_day_idx,
        title = COALESCE(NULLIF(trim(v_day->>'title'), ''), 'اليوم ' || v_day_idx)
      WHERE id = (v_day->>'id')::UUID
        AND course_id = v_course_id
      RETURNING id INTO v_day_id;
    END IF;

    IF v_day_id IS NULL THEN
      INSERT INTO public.course_days (course_id, day_number, title)
      VALUES (
        v_course_id,
        v_day_idx,
        COALESCE(NULLIF(trim(v_day->>'title'), ''), 'اليوم ' || v_day_idx)
      )
      RETURNING id INTO v_day_id;
    END IF;

    v_kept_day_ids := array_append(v_kept_day_ids, v_day_id);

    DELETE FROM public.course_day_exercises WHERE day_id = v_day_id;

    v_ex_idx := 0;
    FOR v_ex IN SELECT value FROM jsonb_array_elements(COALESCE(v_day->'exercises', '[]'::jsonb))
    LOOP
      IF NULLIF(trim(COALESCE(v_ex->>'exercise_name_snapshot', '')), '') IS NULL THEN
        CONTINUE;
      END IF;

      v_sec_id := NULL;
      IF (v_ex->>'section_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        v_sec_id := (v_ex->>'section_id')::UUID;
      END IF;

      v_ex_id := NULL;
      IF (v_ex->>'exercise_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        v_ex_id := (v_ex->>'exercise_id')::UUID;
      END IF;

      INSERT INTO public.course_day_exercises (
        day_id,
        section_id,
        section_name_snapshot,
        exercise_id,
        exercise_name_snapshot,
        sets_reps,
        notes,
        sort_order
      ) VALUES (
        v_day_id,
        v_sec_id,
        COALESCE(NULLIF(trim(v_ex->>'section_name_snapshot'), ''), 'عام'),
        v_ex_id,
        trim(v_ex->>'exercise_name_snapshot'),
        COALESCE(NULLIF(trim(v_ex->>'sets_reps'), ''), '4 × 12'),
        COALESCE(trim(v_ex->>'notes'), ''),
        v_ex_idx
      );

      v_ex_idx := v_ex_idx + 1;
    END LOOP;
  END LOOP;

  IF array_length(v_kept_day_ids, 1) IS NULL THEN
    DELETE FROM public.course_days WHERE course_id = v_course_id;
  ELSE
    DELETE FROM public.course_days
    WHERE course_id = v_course_id
      AND NOT (id = ANY(v_kept_day_ids));
  END IF;

  RETURN jsonb_build_object(
    'course_id', v_course_id,
    'days_count', v_day_idx,
    'start_date', v_start_date,
    'duration_days', v_duration,
    'end_date', v_end_date
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_member_course(UUID, TEXT, TEXT, JSONB, DATE, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_member_course(UUID, TEXT, TEXT, JSONB, DATE, INTEGER) TO authenticated;

-- 6. ATOMIC RPC: archive_member_course (Snapshot Active Course -> Optional Clear for Renewal)
CREATE OR REPLACE FUNCTION public.archive_member_course(
  p_member_id UUID,
  p_clear_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course RECORD;
  v_cycles INTEGER := 0;
  v_days_snapshot JSONB;
  v_archive_id UUID;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  SELECT id, title, notes, start_date, duration_days, end_date, updated_at
  INTO v_course
  FROM public.member_courses
  WHERE member_id = p_member_id;

  IF v_course.id IS NULL THEN
    RAISE EXCEPTION 'لا يوجد كورس نشط لهذا المشترك لأرشفته';
  END IF;

  SELECT COALESCE(completed_cycles, 0)
  INTO v_cycles
  FROM public.profiles
  WHERE id = p_member_id;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'day_number', d.day_number,
        'title', d.title,
        'is_completed', d.is_completed,
        'completed_at', d.completed_at,
        'exercises', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'section_id', e.section_id,
              'section_name_snapshot', e.section_name_snapshot,
              'exercise_id', e.exercise_id,
              'exercise_name_snapshot', e.exercise_name_snapshot,
              'sets_reps', e.sets_reps,
              'notes', e.notes,
              'sort_order', e.sort_order
            )
            ORDER BY e.sort_order ASC
          )
          FROM public.course_day_exercises e
          WHERE e.day_id = d.id
        ), '[]'::jsonb)
      )
      ORDER BY d.day_number ASC
    ),
    '[]'::jsonb
  )
  INTO v_days_snapshot
  FROM public.course_days d
  WHERE d.course_id = v_course.id;

  INSERT INTO public.member_course_archives (
    member_id,
    title,
    notes,
    start_date,
    duration_days,
    end_date,
    completed_cycles_snapshot,
    days_snapshot
  )
  VALUES (
    p_member_id,
    COALESCE(NULLIF(trim(v_course.title), ''), 'الكورس التدريبي'),
    COALESCE(v_course.notes, ''),
    COALESCE(v_course.start_date, v_course.updated_at::DATE),
    v_course.duration_days,
    COALESCE(
      v_course.end_date,
      CASE
        WHEN v_course.duration_days IS NOT NULL
        THEN COALESCE(v_course.start_date, v_course.updated_at::DATE) + v_course.duration_days
        ELSE CURRENT_DATE
      END
    ),
    v_cycles,
    v_days_snapshot
  )
  RETURNING id INTO v_archive_id;

  IF p_clear_active THEN
    DELETE FROM public.member_courses WHERE id = v_course.id;
  END IF;

  RETURN jsonb_build_object(
    'archive_id', v_archive_id,
    'cleared', p_clear_active,
    'days_count', jsonb_array_length(v_days_snapshot)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.archive_member_course(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_member_course(UUID, BOOLEAN) TO authenticated;

-- 7. ATOMIC RPC: delete_member_course (Hard Delete Active Course Without Archiving)
CREATE OR REPLACE FUNCTION public.delete_member_course(p_member_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  DELETE FROM public.member_courses WHERE member_id = p_member_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_member_course(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_member_course(UUID) TO authenticated;

-- 8. ATOMIC RPC: delete_course_archive (Admin Deletes a Single Archived Course)
CREATE OR REPLACE FUNCTION public.delete_course_archive(p_archive_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  DELETE FROM public.member_course_archives WHERE id = p_archive_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_course_archive(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_course_archive(UUID) TO authenticated;

-- 9. VERIFICATION SUMMARY
SELECT 'member_course_archives_ready' AS check_item, EXISTS (
  SELECT 1 FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name = 'member_course_archives'
) AS ok
UNION ALL
SELECT 'course_duration_columns_ready' AS check_item, EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'member_courses' AND column_name = 'duration_days'
) AS ok
UNION ALL
SELECT 'profiles_email_confirmed_ready' AS check_item, EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'email_confirmed'
) AS ok
UNION ALL
SELECT 'archive_member_course_rpc_ready' AS check_item, EXISTS (
  SELECT 1 FROM pg_proc WHERE proname = 'archive_member_course'
) AS ok
UNION ALL
SELECT 'delete_member_course_rpc_ready' AS check_item, EXISTS (
  SELECT 1 FROM pg_proc WHERE proname = 'delete_member_course'
) AS ok;
