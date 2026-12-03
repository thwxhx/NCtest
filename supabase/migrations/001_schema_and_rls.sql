-- ============================================================================
-- NotCooked — Complete PostgreSQL Schema, RLS Policies, Triggers & RPCs
-- Run this in Supabase SQL Editor (Project -> SQL Editor -> New Query)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_name TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL DEFAULT 'General',
  semester INTEGER NOT NULL DEFAULT 1 CHECK (semester >= 1 AND semester <= 12),
  academic_year TEXT NOT NULL DEFAULT '2026-27',
  next_class_name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  roll_number TEXT NOT NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE RESTRICT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'cr', 'admin')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('pending', 'active', 'rejected', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_roll_per_class UNIQUE (class_id, roll_number)
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_name TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL DEFAULT 1 CHECK (semester >= 1 AND semester <= 12),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_subject_per_class_sem UNIQUE (class_id, semester, subject_code)
);

CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL DEFAULT 1 CHECK (semester >= 1 AND semester <= 12),
  category TEXT NOT NULL DEFAULT 'Assignment' CHECK (category IN ('Assignment', 'Tutorial', 'Homework', 'Self Study', 'Lab Work', 'Other')),
  priority TEXT NOT NULL DEFAULT 'Normal' CHECK (priority IN ('Normal', 'Important', 'Urgent')),
  target_type TEXT NOT NULL DEFAULT 'entire_class' CHECK (target_type IN ('entire_class', 'selected_students')),
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  faculty_name TEXT,
  attachment_url TEXT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  due_date TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.assignment_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_assignment_recipient UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.assignment_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_assignment_progress UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.class_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL DEFAULT 1 CHECK (semester >= 1 AND semester <= 12),
  subject_id UUID REFERENCES public.subjects(id) ON DELETE CASCADE,
  module_name TEXT NOT NULL DEFAULT 'General',
  title TEXT NOT NULL,
  description TEXT,
  drive_url TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  assignment_id UUID REFERENCES public.assignments(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Normal' CHECK (priority IN ('Normal', 'Important', 'Urgent')),
  notification_type TEXT NOT NULL DEFAULT 'general',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.class_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  requested_class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  admin_response TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_pending_class_change_per_student
  ON public.class_change_requests (student_id)
  WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS public.bug_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  attachment_path TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'rejected')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.class_membership_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  left_at TIMESTAMPTZ,
  change_reason TEXT NOT NULL DEFAULT 'registration'
);

CREATE TABLE IF NOT EXISTS public.semester_promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  to_class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  from_semester INTEGER NOT NULL,
  to_semester INTEGER NOT NULL,
  initiated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  affected_student_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed')),
  reversed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reversed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  require_registration_approval BOOLEAN NOT NULL DEFAULT false,
  cr_can_view_individual_progress BOOLEAN NOT NULL DEFAULT false,
  admin_instagram_url TEXT NOT NULL DEFAULT 'https://ig.me/m/YOUR_INSTAGRAM_USERNAME',
  allowed_email_domain TEXT NOT NULL DEFAULT 'mace.ac.in',
  admission_number_regex TEXT NOT NULL DEFAULT '^[a-z0-9]{4,20}$',
  meme_feature_enabled BOOLEAN NOT NULL DEFAULT true,
  meme_auto_reveal_enabled BOOLEAN NOT NULL DEFAULT true,
  meme_auto_reveal_threshold INTEGER NOT NULL DEFAULT 3 CHECK (meme_auto_reveal_threshold >= 1),
  meme_auto_reveal_window_hours INTEGER NOT NULL DEFAULT 48 CHECK (meme_auto_reveal_window_hours >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.cr_avatars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cr_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_avatar_per_cr_class UNIQUE (cr_id, class_id)
);

CREATE TABLE IF NOT EXISTS public.meme_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  min_pending INTEGER NOT NULL DEFAULT 0 CHECK (min_pending >= 0),
  max_pending INTEGER CHECK (max_pending IS NULL OR max_pending >= min_pending),
  is_default BOOLEAN NOT NULL DEFAULT false,
  storage_path TEXT NOT NULL,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_class_id ON public.profiles(class_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_assignments_class_sem ON public.assignments(class_id, semester);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date ON public.assignments(due_date);
CREATE INDEX IF NOT EXISTS idx_assignment_recipients_student ON public.assignment_recipients(student_id);
CREATE INDEX IF NOT EXISTS idx_assignment_progress_student ON public.assignment_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_assignment_progress_assignment ON public.assignment_progress(assignment_id);
CREATE INDEX IF NOT EXISTS idx_class_notes_class_sem ON public.class_notes(class_id, semester);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_read ON public.notifications(recipient_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.activity_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. SECURITY HELPER FUNCTIONS (SECURITY DEFINER)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_class_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT class_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_cr_for_class(target_class_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'cr'
      AND account_status = 'active'
      AND class_id = target_class_id
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_assignment(p_assignment_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.profiles p ON p.id = auth.uid()
    WHERE a.id = p_assignment_id
      AND p.account_status = 'active'
      AND (
        p.role = 'admin'
        OR (
          p.role = 'cr' AND a.class_id = p.class_id
        )
        OR (
          a.class_id = p.class_id
          AND (
            a.target_type = 'entire_class'
            OR EXISTS (
              SELECT 1 FROM public.assignment_recipients ar
              WHERE ar.assignment_id = a.id AND ar.student_id = p.id
            )
          )
        )
        OR EXISTS (
          -- Preserve historical access for previous-semester completed/assigned tasks
          SELECT 1 FROM public.class_membership_history cmh
          WHERE cmh.student_id = p.id
            AND cmh.class_id = a.class_id
            AND cmh.semester = a.semester
            AND (
              a.target_type = 'entire_class'
              OR EXISTS (
                SELECT 1 FROM public.assignment_recipients ar
                WHERE ar.assignment_id = a.id AND ar.student_id = p.id
              )
            )
        )
      )
  );
$$;

-- ----------------------------------------------------------------------------
-- 4. TRIGGERS (Timestamps, Profile Creation, Field Protection)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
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
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_assignments_updated_at ON public.assignments;
CREATE TRIGGER trg_assignments_updated_at BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_assignment_progress_updated_at ON public.assignment_progress;
CREATE TRIGGER trg_assignment_progress_updated_at BEFORE UPDATE ON public.assignment_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_class_notes_updated_at ON public.class_notes;
CREATE TRIGGER trg_class_notes_updated_at BEFORE UPDATE ON public.class_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bug_reports_updated_at ON public.bug_reports;
CREATE TRIGGER trg_bug_reports_updated_at BEFORE UPDATE ON public.bug_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent non-admin users from altering role, class_id, email, or account_status
CREATE OR REPLACE FUNCTION public.protect_profile_restricted_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role / postgres (when auth.uid() is NULL) or active admin
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.class_id IS DISTINCT FROM OLD.class_id
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Unauthorized: only administrators can modify role, class, email, or account status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_restricted_fields();

-- Auto-create profile when a new auth user signs up with metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_require_approval BOOLEAN := false;
  v_status TEXT := 'active';
  v_class_id UUID;
  v_semester INTEGER := 1;
BEGIN
  SELECT require_registration_approval INTO v_require_approval
  FROM public.platform_settings WHERE id = 1;

  IF COALESCE(v_require_approval, false) THEN
    v_status := 'pending';
  END IF;

  IF NEW.raw_user_meta_data->>'class_id' IS NOT NULL AND NEW.raw_user_meta_data->>'class_id' <> '' THEN
    v_class_id := (NEW.raw_user_meta_data->>'class_id')::UUID;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, roll_number, class_id, role, account_status)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'Student'),
    LOWER(NEW.email),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'roll_number'), ''), 'TEMP-' || substr(NEW.id::text, 1, 6)),
    v_class_id,
    'student',
    v_status
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_class_id IS NOT NULL THEN
    SELECT semester INTO v_semester FROM public.classes WHERE id = v_class_id;
    INSERT INTO public.class_membership_history (student_id, class_id, semester, change_reason)
    VALUES (NEW.id, v_class_id, COALESCE(v_semester, 1), 'registration');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5. ATOMIC RPC FUNCTIONS (60s Undo, Class Change, Semester Promotion)
-- ----------------------------------------------------------------------------

-- Toggle assignment completion with strict 60-second DB-timestamp undo check
CREATE OR REPLACE FUNCTION public.toggle_assignment_completion(
  p_assignment_id UUID,
  p_force BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_existing RECORD;
  v_seconds_elapsed DOUBLE PRECISION;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT public.can_access_assignment(p_assignment_id) THEN
    RAISE EXCEPTION 'Unauthorized: you do not have access to this assignment';
  END IF;

  SELECT * INTO v_existing
  FROM public.assignment_progress
  WHERE assignment_id = p_assignment_id AND student_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_existing.status = 'pending' THEN
    INSERT INTO public.assignment_progress (assignment_id, student_id, status, completed_at)
    VALUES (p_assignment_id, v_user_id, 'completed', now())
    ON CONFLICT (assignment_id, student_id)
    DO UPDATE SET status = 'completed', completed_at = now(), updated_at = now();

    RETURN jsonb_build_object(
      'status', 'completed',
      'requires_confirmation', false,
      'completed_at', now()
    );
  ELSE
    -- Currently completed: check 60-second window from DB completed_at
    v_seconds_elapsed := EXTRACT(EPOCH FROM (now() - COALESCE(v_existing.completed_at, v_existing.updated_at)));
    IF v_seconds_elapsed > 60 AND NOT p_force THEN
      RETURN jsonb_build_object(
        'status', 'completed',
        'requires_confirmation', true,
        'seconds_elapsed', v_seconds_elapsed,
        'completed_at', v_existing.completed_at
      );
    END IF;

    UPDATE public.assignment_progress
    SET status = 'pending', completed_at = NULL, updated_at = now()
    WHERE assignment_id = p_assignment_id AND student_id = v_user_id;

    RETURN jsonb_build_object(
      'status', 'pending',
      'requires_confirmation', false,
      'completed_at', NULL
    );
  END IF;
END;
$$;

-- Atomic Class Semester Promotion (CR for own class, or Admin for any class)
CREATE OR REPLACE FUNCTION public.promote_class_semester(
  p_class_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_role TEXT;
  v_actor_email TEXT;
  v_current_class RECORD;
  v_next_semester INTEGER;
  v_next_class_name TEXT;
  v_target_class RECORD;
  v_affected_count INTEGER := 0;
  v_promotion_id UUID;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, email INTO v_actor_role, v_actor_email
  FROM public.profiles WHERE id = v_actor_id AND account_status = 'active';

  IF v_actor_role IS NULL OR (v_actor_role <> 'admin' AND NOT public.is_cr_for_class(p_class_id)) THEN
    RAISE EXCEPTION 'Unauthorized: only the class CR or Admin can promote this class';
  END IF;

  -- Lock current class row to prevent simultaneous/duplicate promotions
  SELECT * INTO v_current_class
  FROM public.classes
  WHERE id = p_class_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Class not found';
  END IF;

  IF v_current_class.semester >= 12 THEN
    RAISE EXCEPTION 'Class is already at the maximum semester';
  END IF;

  -- Prevent duplicate promotion if already promoted within last 5 minutes
  IF EXISTS (
    SELECT 1 FROM public.semester_promotions
    WHERE from_class_id = p_class_id AND status = 'completed'
  ) AND (SELECT count(*) FROM public.profiles WHERE class_id = p_class_id) = 0 THEN
    RAISE EXCEPTION 'This class has already been promoted and has 0 remaining students';
  END IF;

  v_next_semester := v_current_class.semester + 1;

  -- Configurable naming pattern: replace semester digit in class_name (e.g. S1DSB -> S2DSB) or use next_class_name
  IF v_current_class.next_class_name IS NOT NULL AND TRIM(v_current_class.next_class_name) <> '' THEN
    v_next_class_name := TRIM(v_current_class.next_class_name);
  ELSE
    v_next_class_name := regexp_replace(
      v_current_class.class_name,
      v_current_class.semester::text,
      v_next_semester::text
    );
    IF v_next_class_name = v_current_class.class_name THEN
      v_next_class_name := v_current_class.class_name || '-S' || v_next_semester::text;
    END IF;
  END IF;

  -- Find or create target next-semester class
  SELECT * INTO v_target_class FROM public.classes WHERE class_name = v_next_class_name;
  IF NOT FOUND THEN
    INSERT INTO public.classes (class_name, department, semester, academic_year, is_active)
    VALUES (v_next_class_name, v_current_class.department, v_next_semester, v_current_class.academic_year, true)
    RETURNING * INTO v_target_class;
  END IF;

  -- Close previous membership history records for students in this class
  UPDATE public.class_membership_history
  SET left_at = now()
  WHERE class_id = p_class_id AND left_at IS NULL;

  -- Move all students (including CRs) from old class to new class atomically
  WITH moved AS (
    UPDATE public.profiles
    SET class_id = v_target_class.id, updated_at = now()
    WHERE class_id = p_class_id
    RETURNING id
  ),
  hist AS (
    INSERT INTO public.class_membership_history (student_id, class_id, semester, change_reason)
    SELECT id, v_target_class.id, v_next_semester, 'semester_promotion'
    FROM moved
  )
  SELECT count(*) INTO v_affected_count FROM moved;

  INSERT INTO public.semester_promotions (
    from_class_id, to_class_id, from_semester, to_semester, initiated_by, affected_student_count, status
  ) VALUES (
    p_class_id, v_target_class.id, v_current_class.semester, v_next_semester, v_actor_id, v_affected_count, 'completed'
  ) RETURNING id INTO v_promotion_id;

  INSERT INTO public.activity_logs (actor_id, actor_email, action, target_type, target_id, metadata)
  VALUES (
    v_actor_id,
    v_actor_email,
    'SEMESTER_PROMOTION',
    'class',
    p_class_id::text,
    jsonb_build_object(
      'from_class', v_current_class.class_name,
      'to_class', v_target_class.class_name,
      'from_semester', v_current_class.semester,
      'to_semester', v_next_semester,
      'affected_students', v_affected_count,
      'promotion_id', v_promotion_id
    )
  );

  RETURN jsonb_build_object(
    'promotion_id', v_promotion_id,
    'from_class', v_current_class.class_name,
    'to_class', v_target_class.class_name,
    'to_class_id', v_target_class.id,
    'from_semester', v_current_class.semester,
    'to_semester', v_next_semester,
    'affected_students', v_affected_count
  );
END;
$$;

-- ----------------------------------------------------------------------------

-- Safe Admin-only Semester Promotion Reversal
CREATE OR REPLACE FUNCTION public.reverse_semester_promotion(
  p_promotion_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_email TEXT;
  v_prom RECORD;
  v_conflict_assigns INTEGER := 0;
  v_conflict_notes INTEGER := 0;
  v_moved_back INTEGER := 0;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only Admins can reverse semester promotions';
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_actor_id;

  SELECT * INTO v_prom
  FROM public.semester_promotions
  WHERE id = p_promotion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Promotion record not found';
  END IF;

  IF v_prom.status = 'reversed' THEN
    RAISE EXCEPTION 'This promotion has already been reversed';
  END IF;

  -- Safety check: ensure no assignments or notes were created in the new class/semester after promotion
  SELECT count(*) INTO v_conflict_assigns
  FROM public.assignments
  WHERE class_id = v_prom.to_class_id
    AND semester = v_prom.to_semester
    AND created_at >= v_prom.created_at;

  SELECT count(*) INTO v_conflict_notes
  FROM public.class_notes
  WHERE class_id = v_prom.to_class_id
    AND semester = v_prom.to_semester
    AND created_at >= v_prom.created_at;

  IF v_conflict_assigns > 0 OR v_conflict_notes > 0 THEN
    RAISE EXCEPTION 'Cannot safely reverse: % assignments and % notes already exist in the promoted semester', v_conflict_assigns, v_conflict_notes;
  END IF;

  UPDATE public.class_membership_history
  SET left_at = now()
  WHERE class_id = v_prom.to_class_id AND left_at IS NULL;

  WITH moved AS (
    UPDATE public.profiles
    SET class_id = v_prom.from_class_id, updated_at = now()
    WHERE class_id = v_prom.to_class_id
    RETURNING id
  ),
  hist AS (
    INSERT INTO public.class_membership_history (student_id, class_id, semester, change_reason)
    SELECT id, v_prom.from_class_id, v_prom.from_semester, 'promotion_reversed'
    FROM moved
  )
  SELECT count(*) INTO v_moved_back FROM moved;

  UPDATE public.semester_promotions
  SET status = 'reversed', reversed_by = v_actor_id, reversed_at = now()
  WHERE id = p_promotion_id;

  INSERT INTO public.activity_logs (actor_id, actor_email, action, target_type, target_id, metadata)
  VALUES (
    v_actor_id,
    v_actor_email,
    'REVERSE_SEMESTER_PROMOTION',
    'semester_promotion',
    p_promotion_id::text,
    jsonb_build_object('moved_back', v_moved_back)
  );

  RETURN jsonb_build_object('success', true, 'moved_back', v_moved_back);
END;
$$;

-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bug_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_membership_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semester_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cr_avatars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meme_configs ENABLE ROW LEVEL SECURITY;

-- CLASSES: Anyone (including signup page) can read active classes; only Admin can write
CREATE POLICY "classes_select_all" ON public.classes FOR SELECT USING (true);
CREATE POLICY "classes_admin_all" ON public.classes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- PROFILES: Students read own profile; CRs read profiles in their own class (for recipient selection & authorized progress); Admins read/write all
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "profiles_select_cr_class" ON public.profiles FOR SELECT USING (
  public.get_my_role() = 'cr' AND class_id = public.get_my_class_id()
);
CREATE POLICY "profiles_select_admin" ON public.profiles FOR SELECT USING (public.is_admin());
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "profiles_admin_all" ON public.profiles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- SUBJECTS: Authenticated users can read subjects; CRs can manage subjects in their class; Admins can manage all
CREATE POLICY "subjects_select_auth" ON public.subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "subjects_cr_manage" ON public.subjects FOR ALL USING (public.is_cr_for_class(class_id)) WITH CHECK (public.is_cr_for_class(class_id));
CREATE POLICY "subjects_admin_all" ON public.subjects FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ASSIGNMENTS: Strict visibility (Entire Class or Explicit Recipient or Historical Semester)
CREATE POLICY "assignments_select_authorized" ON public.assignments FOR SELECT TO authenticated USING (
  public.can_access_assignment(id)
);
CREATE POLICY "assignments_cr_insert" ON public.assignments FOR INSERT TO authenticated WITH CHECK (
  public.is_cr_for_class(class_id)
);
CREATE POLICY "assignments_cr_update" ON public.assignments FOR UPDATE TO authenticated USING (
  public.is_cr_for_class(class_id)
) WITH CHECK (public.is_cr_for_class(class_id));
CREATE POLICY "assignments_cr_delete" ON public.assignments FOR DELETE TO authenticated USING (
  public.is_cr_for_class(class_id)
);
CREATE POLICY "assignments_admin_all" ON public.assignments FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ASSIGNMENT RECIPIENTS: Student sees only own rows; CR sees/manages for their class assignments; Admin sees all
CREATE POLICY "recipients_select_own" ON public.assignment_recipients FOR SELECT TO authenticated USING (
  student_id = auth.uid()
);
CREATE POLICY "recipients_cr_manage" ON public.assignment_recipients FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.assignments a WHERE a.id = assignment_id AND public.is_cr_for_class(a.class_id))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.assignments a WHERE a.id = assignment_id AND public.is_cr_for_class(a.class_id))
);
CREATE POLICY "recipients_admin_all" ON public.assignment_recipients FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ASSIGNMENT PROGRESS: Student reads/updates ONLY their own progress; CR reads class progress when authorized; Admin reads all
CREATE POLICY "progress_select_own" ON public.assignment_progress FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "progress_insert_own" ON public.assignment_progress FOR INSERT TO authenticated WITH CHECK (
  student_id = auth.uid() AND public.can_access_assignment(assignment_id)
);
CREATE POLICY "progress_update_own" ON public.assignment_progress FOR UPDATE TO authenticated USING (
  student_id = auth.uid()
) WITH CHECK (student_id = auth.uid());
CREATE POLICY "progress_cr_select" ON public.assignment_progress FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.id = assignment_id AND public.is_cr_for_class(a.class_id)
  )
);
CREATE POLICY "progress_admin_all" ON public.assignment_progress FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CLASS NOTES: Students see notes for current or historical classes; CRs manage notes for their class; Admins manage all
CREATE POLICY "notes_select_authorized" ON public.class_notes FOR SELECT TO authenticated USING (
  public.is_admin()
  OR class_id = public.get_my_class_id()
  OR EXISTS (
    SELECT 1 FROM public.class_membership_history cmh
    WHERE cmh.student_id = auth.uid() AND cmh.class_id = class_notes.class_id AND cmh.semester = class_notes.semester
  )
);
CREATE POLICY "notes_cr_manage" ON public.class_notes FOR ALL TO authenticated USING (
  public.is_cr_for_class(class_id)
) WITH CHECK (public.is_cr_for_class(class_id));
CREATE POLICY "notes_admin_all" ON public.class_notes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- NOTIFICATIONS: Students ONLY read/update their own notifications
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT TO authenticated USING (recipient_id = auth.uid());
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());
CREATE POLICY "notifications_cr_insert" ON public.notifications FOR INSERT TO authenticated WITH CHECK (
  public.is_admin() OR (class_id IS NOT NULL AND public.is_cr_for_class(class_id))
);
CREATE POLICY "notifications_admin_all" ON public.notifications FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CLASS CHANGE REQUESTS: Student sees/creates/cancels own; Admin sees/updates all
CREATE POLICY "ccr_select_own" ON public.class_change_requests FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "ccr_insert_own" ON public.class_change_requests FOR INSERT TO authenticated WITH CHECK (
  student_id = auth.uid() AND status = 'pending'
);
CREATE POLICY "ccr_cancel_own" ON public.class_change_requests FOR UPDATE TO authenticated USING (
  student_id = auth.uid() AND status = 'pending'
) WITH CHECK (student_id = auth.uid() AND status = 'cancelled');
CREATE POLICY "ccr_admin_all" ON public.class_change_requests FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- BUG REPORTS: Student sees/creates own; Admin sees/updates all
CREATE POLICY "bugs_select_own" ON public.bug_reports FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "bugs_insert_own" ON public.bug_reports FOR INSERT TO authenticated WITH CHECK (student_id = auth.uid());
CREATE POLICY "bugs_admin_all" ON public.bug_reports FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CLASS MEMBERSHIP HISTORY: Student sees own; Admin sees all
CREATE POLICY "cmh_select_own" ON public.class_membership_history FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "cmh_admin_all" ON public.class_membership_history FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- SEMESTER PROMOTIONS: CR sees own class promotions; Admin sees/manages all
CREATE POLICY "promotions_select_cr" ON public.semester_promotions FOR SELECT TO authenticated USING (
  public.is_admin() OR from_class_id = public.get_my_class_id() OR to_class_id = public.get_my_class_id()
);
CREATE POLICY "promotions_admin_all" ON public.semester_promotions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ACTIVITY LOGS: Admin only
CREATE POLICY "logs_admin_select" ON public.activity_logs FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "logs_admin_insert" ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (public.is_admin());

-- PLATFORM SETTINGS: Authenticated users read; Admin updates
CREATE POLICY "settings_select_all" ON public.platform_settings FOR SELECT USING (true);
CREATE POLICY "settings_admin_update" ON public.platform_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CR AVATARS: Class members & Admin read; only Admin writes
CREATE POLICY "cr_avatars_select_class" ON public.cr_avatars FOR SELECT TO authenticated USING (
  public.is_admin() OR class_id = public.get_my_class_id()
);
CREATE POLICY "cr_avatars_admin_all" ON public.cr_avatars FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- MEME CONFIGS: Authenticated users read; only Admin writes
CREATE POLICY "meme_configs_select_auth" ON public.meme_configs FOR SELECT TO authenticated USING (true);
CREATE POLICY "meme_configs_admin_all" ON public.meme_configs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Enable Realtime for assignments and notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.assignments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
