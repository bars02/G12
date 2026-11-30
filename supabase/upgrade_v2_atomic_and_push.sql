-- ============================================================================
-- G12 GYM PWA — V2 UPGRADE: ATOMIC COURSE SAVE RPC + WEB PUSH SUBSCRIPTIONS
-- Safe & Idempotent: Run once in Supabase SQL Editor AFTER supabase/schema.sql
-- Does NOT modify existing tables' data or drop any tables.
-- ============================================================================

-- 1. Atomic Course Save RPC (Single Transaction — never leaves a half-saved course)
--    Preserves is_completed & completed_at for kept days!
CREATE OR REPLACE FUNCTION public.save_member_course(
  p_member_id UUID,
  p_title TEXT,
  p_notes TEXT,
  p_days JSONB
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
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  -- Upsert course header
  INSERT INTO public.member_courses (member_id, title, notes)
  VALUES (
    p_member_id,
    COALESCE(NULLIF(trim(p_title), ''), 'الكورس التدريبي'),
    COALESCE(trim(p_notes), '')
  )
  ON CONFLICT (member_id) DO UPDATE
  SET
    title = EXCLUDED.title,
    notes = EXCLUDED.notes,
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

    -- Sync exercises for this day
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

  -- Remove days deleted by coach (keeping remaining days untouched)
  IF array_length(v_kept_day_ids, 1) IS NULL THEN
    DELETE FROM public.course_days WHERE course_id = v_course_id;
  ELSE
    DELETE FROM public.course_days
    WHERE course_id = v_course_id
      AND NOT (id = ANY(v_kept_day_ids));
  END IF;

  RETURN jsonb_build_object(
    'course_id', v_course_id,
    'days_count', v_day_idx
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_member_course(UUID, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_member_course(UUID, TEXT, TEXT, JSONB) TO authenticated;

-- 2. Web Push Subscriptions Table (Zero-Trust RLS)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON public.push_subscriptions(user_id);

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_subs_own_all" ON public.push_subscriptions;
CREATE POLICY "push_subs_own_all" ON public.push_subscriptions
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "push_subs_admin_select" ON public.push_subscriptions;
CREATE POLICY "push_subs_admin_select" ON public.push_subscriptions
  FOR SELECT
  USING (public.is_admin());

-- Verification output
SELECT 'save_member_course_ready' AS check_item, EXISTS (
  SELECT 1 FROM pg_proc WHERE proname = 'save_member_course'
) AS ok
UNION ALL
SELECT 'push_subscriptions_table_ready' AS check_item, EXISTS (
  SELECT 1 FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name = 'push_subscriptions'
) AS ok;
