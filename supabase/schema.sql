-- ============================================================================
-- G12 GYM PWA — COMPLETE PRODUCTION DATABASE SCHEMA & ZERO-TRUST RLS
-- Target: Supabase PostgreSQL (Free-Tier Optimized — Zero Binary Storage)
-- ============================================================================

-- 1. EXTENSIONS & ENUMS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('member', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.account_status AS ENUM ('pending', 'approved', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Sequential readable member ID generator (G12-1001, G12-1002, ...)
CREATE SEQUENCE IF NOT EXISTS public.member_code_seq START WITH 1001 INCREMENT BY 1;

-- ============================================================================
-- 2. TABLES
-- ============================================================================

-- 2.1 Global App Settings (Gym WhatsApp Number & Defaults)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (key, value) VALUES
  ('admin_whatsapp_number', '9647700000000'),
  ('default_custom_tab_title', 'جدول المكملات')
ON CONFLICT (key) DO NOTHING;

-- 2.2 User Profiles (Synced with auth.users via Google OAuth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  member_code TEXT UNIQUE NOT NULL DEFAULT ('G12-' || nextval('public.member_code_seq')::TEXT),
  email TEXT NOT NULL,
  avatar_url TEXT,
  role public.user_role NOT NULL DEFAULT 'member',
  status public.account_status NOT NULL DEFAULT 'pending',
  full_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  height_cm NUMERIC(5,1),
  weight_kg NUMERIC(5,1),
  training_goal TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  completed_cycles INTEGER NOT NULL DEFAULT 0 CHECK (completed_cycles >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_member_code ON public.profiles(member_code);

-- 2.3 Master Muscle Sections (Create Once, Reuse Forever)
CREATE TABLE IF NOT EXISTS public.muscle_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.4 Master Exercises Library (Create Once, Reuse Forever)
CREATE TABLE IF NOT EXISTS public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES public.muscle_sections(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  default_note TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_exercises_section_id ON public.exercises(section_id);

-- 2.5 Member Assigned Workout Courses
CREATE TABLE IF NOT EXISTS public.member_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'الكورس التدريبي',
  notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.6 Course Days (Dynamic: Day 1, Day 2, Day 3, Day 4...)
CREATE TABLE IF NOT EXISTS public.course_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.member_courses(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number > 0),
  title TEXT NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_course_days_course_id ON public.course_days(course_id, day_number);

-- 2.7 Exercises inside Each Course Day (Uses Snapshots for Data Safety)
CREATE TABLE IF NOT EXISTS public.course_day_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id UUID NOT NULL REFERENCES public.course_days(id) ON DELETE CASCADE,
  section_id UUID REFERENCES public.muscle_sections(id) ON DELETE SET NULL,
  section_name_snapshot TEXT NOT NULL,
  exercise_id UUID REFERENCES public.exercises(id) ON DELETE SET NULL,
  exercise_name_snapshot TEXT NOT NULL,
  sets_reps TEXT NOT NULL DEFAULT '4 × 12',
  notes TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_course_day_exercises_day_id ON public.course_day_exercises(day_id, sort_order);

-- 2.8 Reusable Diet Templates
CREATE TABLE IF NOT EXISTS public.diet_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  notes TEXT DEFAULT '',
  meals JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.9 Member Assigned Diet Plan (Supports Full Template Clone or Custom Meals)
CREATE TABLE IF NOT EXISTS public.member_diets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'النظام الغذائي',
  notes TEXT DEFAULT '',
  meals JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.10 Reusable 3rd Custom Schedule Templates
CREATE TABLE IF NOT EXISTS public.custom_schedule_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tab_title TEXT NOT NULL DEFAULT 'جدول المكملات',
  notes TEXT DEFAULT '',
  sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.11 Member Assigned 3rd Custom Schedule (Editable Tab Title + Sections + Numbered Items)
CREATE TABLE IF NOT EXISTS public.member_custom_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tab_title TEXT NOT NULL DEFAULT 'جدول المكملات',
  notes TEXT DEFAULT '',
  sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

-- 3.1 Auto-update updated_at column
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_member_courses_updated_at ON public.member_courses;
CREATE TRIGGER trg_member_courses_updated_at BEFORE UPDATE ON public.member_courses
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_member_diets_updated_at ON public.member_diets;
CREATE TRIGGER trg_member_diets_updated_at BEFORE UPDATE ON public.member_diets
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_member_custom_schedules_updated_at ON public.member_custom_schedules;
CREATE TRIGGER trg_member_custom_schedules_updated_at BEFORE UPDATE ON public.member_custom_schedules
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_diet_templates_updated_at ON public.diet_templates;
CREATE TRIGGER trg_diet_templates_updated_at BEFORE UPDATE ON public.diet_templates
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_custom_templates_updated_at ON public.custom_schedule_templates;
CREATE TRIGGER trg_custom_templates_updated_at BEFORE UPDATE ON public.custom_schedule_templates
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_app_settings_updated_at ON public.app_settings;
CREATE TRIGGER trg_app_settings_updated_at BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3.2 SECURITY DEFINER Helpers (Prevent RLS Recursion)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_user()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND (status = 'approved' OR role = 'admin')
  );
$$;

-- 3.3 Auto-Create Profile on First Google OAuth Sign-In
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
    'member',
    'pending'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3.4 Anti-Privilege-Escalation Guard (Members cannot modify role, status, member_code, completed_cycles)
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role / SQL editor / admins full control
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  -- Silently preserve protected fields for regular members
  NEW.role := OLD.role;
  NEW.status := OLD.status;
  NEW.member_code := OLD.member_code;
  NEW.email := OLD.email;
  NEW.completed_cycles := OLD.completed_cycles;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_sensitive_columns();

-- ============================================================================
-- 4. ATOMIC WORKOUT CYCLE RPC FUNCTIONS
-- ============================================================================

-- 4.1 Complete a Workout Day & Auto-Reset Cycle When All Days Are Finished
CREATE OR REPLACE FUNCTION public.complete_workout_day(p_day_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course_id UUID;
  v_member_id UUID;
  v_total_days INTEGER;
  v_done_days INTEGER;
  v_cycle_reset BOOLEAN := false;
  v_new_cycles INTEGER := 0;
BEGIN
  -- Verify ownership & approval
  SELECT cd.course_id, mc.member_id
  INTO v_course_id, v_member_id
  FROM public.course_days cd
  JOIN public.member_courses mc ON mc.id = cd.course_id
  WHERE cd.id = p_day_id;

  IF v_member_id IS NULL THEN
    RAISE EXCEPTION 'Workout day not found';
  END IF;

  IF v_member_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Account pending approval';
  END IF;

  -- Mark target day completed
  UPDATE public.course_days
  SET is_completed = true, completed_at = now()
  WHERE id = p_day_id;

  -- Check if entire cycle is now complete
  SELECT COUNT(*), COUNT(*) FILTER (WHERE is_completed = true)
  INTO v_total_days, v_done_days
  FROM public.course_days
  WHERE course_id = v_course_id;

  IF v_total_days > 0 AND v_done_days >= v_total_days THEN
    v_cycle_reset := true;

    UPDATE public.course_days
    SET is_completed = false, completed_at = NULL
    WHERE course_id = v_course_id;

    UPDATE public.profiles
    SET completed_cycles = completed_cycles + 1
    WHERE id = v_member_id
    RETURNING completed_cycles INTO v_new_cycles;
  ELSE
    SELECT completed_cycles INTO v_new_cycles
    FROM public.profiles
    WHERE id = v_member_id;
  END IF;

  RETURN jsonb_build_object(
    'day_id', p_day_id,
    'is_completed', NOT v_cycle_reset,
    'cycle_reset', v_cycle_reset,
    'completed_cycles', v_new_cycles
  );
END;
$$;

-- 4.2 Undo a Completed Day (Before Cycle Finishes)
CREATE OR REPLACE FUNCTION public.toggle_workout_day_undo(p_day_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member_id UUID;
BEGIN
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

-- 4.3 Manual Cycle Reset
CREATE OR REPLACE FUNCTION public.reset_my_workout_cycle()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course_id UUID;
BEGIN
  IF NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT id INTO v_course_id
  FROM public.member_courses
  WHERE member_id = auth.uid();

  IF v_course_id IS NOT NULL THEN
    UPDATE public.course_days
    SET is_completed = false, completed_at = NULL
    WHERE course_id = v_course_id;
  END IF;

  RETURN true;
END;
$$;

-- ============================================================================
-- 5. ZERO-TRUST ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.muscle_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_day_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_diets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_schedule_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_custom_schedules ENABLE ROW LEVEL SECURITY;

-- app_settings: Approved users can read; Admins manage
CREATE POLICY "settings_read_approved" ON public.app_settings
  FOR SELECT USING (public.is_approved_user());
CREATE POLICY "settings_admin_all" ON public.app_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- profiles: Users read/update own profile; Admins full access
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- muscle_sections & exercises: Admin full access (approved members can read if needed)
CREATE POLICY "sections_admin_all" ON public.muscle_sections
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "sections_read_approved" ON public.muscle_sections
  FOR SELECT USING (public.is_approved_user());

CREATE POLICY "exercises_admin_all" ON public.exercises
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "exercises_read_approved" ON public.exercises
  FOR SELECT USING (public.is_approved_user());

-- member_courses: Approved member reads own; Admin manages all
CREATE POLICY "courses_select_own" ON public.member_courses
  FOR SELECT USING (member_id = auth.uid() AND public.is_approved_user());
CREATE POLICY "courses_admin_all" ON public.member_courses
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- course_days: Approved member reads own; Admin manages all (mutations by member happen via secure RPC)
CREATE POLICY "course_days_select_own" ON public.course_days
  FOR SELECT USING (
    public.is_approved_user() AND EXISTS (
      SELECT 1 FROM public.member_courses mc
      WHERE mc.id = course_days.course_id AND mc.member_id = auth.uid()
    )
  );
CREATE POLICY "course_days_admin_all" ON public.course_days
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- course_day_exercises: Approved member reads own; Admin manages all
CREATE POLICY "course_day_exercises_select_own" ON public.course_day_exercises
  FOR SELECT USING (
    public.is_approved_user() AND EXISTS (
      SELECT 1 FROM public.course_days cd
      JOIN public.member_courses mc ON mc.id = cd.course_id
      WHERE cd.id = course_day_exercises.day_id AND mc.member_id = auth.uid()
    )
  );
CREATE POLICY "course_day_exercises_admin_all" ON public.course_day_exercises
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- diet_templates: Admin only
CREATE POLICY "diet_templates_admin_all" ON public.diet_templates
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- member_diets: Approved member reads own; Admin manages all
CREATE POLICY "member_diets_select_own" ON public.member_diets
  FOR SELECT USING (member_id = auth.uid() AND public.is_approved_user());
CREATE POLICY "member_diets_admin_all" ON public.member_diets
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- custom_schedule_templates: Admin only
CREATE POLICY "custom_templates_admin_all" ON public.custom_schedule_templates
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- member_custom_schedules: Approved member reads own active schedule; Admin manages all
CREATE POLICY "member_custom_select_own" ON public.member_custom_schedules
  FOR SELECT USING (member_id = auth.uid() AND public.is_approved_user());
CREATE POLICY "member_custom_admin_all" ON public.member_custom_schedules
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- 6. INITIAL SEED DATA (DEFAULT ARABIC MUSCLE SECTIONS FOR FAST START)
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
