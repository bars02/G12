-- ============================================================================
-- G12 GYM PWA — V4 UPGRADE: STARRED (VIP) MEMBERS WITH ZERO-TRUST PROTECTION
-- Safe & Idempotent: Run once in Supabase SQL Editor AFTER upgrade_v3.
-- Does NOT modify or delete any existing member data.
-- ============================================================================

-- 1. Add is_starred flag to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_starred BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_profiles_is_starred
  ON public.profiles(is_starred)
  WHERE is_starred = true;

-- 2. Harden protect_profile_sensitive_columns() so members can NEVER star themselves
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
  NEW.is_starred := OLD.is_starred;
  RETURN NEW;
END;
$$;

-- 3. Verification output
SELECT 'profiles_is_starred_ready' AS check_item, EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_starred'
) AS ok;
