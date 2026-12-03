-- ============================================================================
-- NotCooked — Optional Starter Seed (Classes & Subjects)
-- Customize class names and subjects for your college before running.
-- ============================================================================

INSERT INTO public.classes (class_name, department, semester, academic_year, next_class_name)
VALUES
  ('S1DSB', 'Computer Science & Data Science', 1, '2026-27', 'S2DSB'),
  ('S2DSB', 'Computer Science & Data Science', 2, '2026-27', 'S3DSB'),
  ('S1CSA', 'Computer Science & Engineering', 1, '2026-27', 'S2CSA')
ON CONFLICT (class_name) DO NOTHING;

INSERT INTO public.subjects (subject_name, subject_code, class_id, semester)
SELECT 'Engineering Mathematics', 'MAT101', id, 1 FROM public.classes WHERE class_name = 'S1DSB'
ON CONFLICT DO NOTHING;

INSERT INTO public.subjects (subject_name, subject_code, class_id, semester)
SELECT 'Data Structures & Algorithms', 'CSD102', id, 1 FROM public.classes WHERE class_name = 'S1DSB'
ON CONFLICT DO NOTHING;

INSERT INTO public.subjects (subject_name, subject_code, class_id, semester)
SELECT 'Engineering Physics', 'PHY103', id, 1 FROM public.classes WHERE class_name = 'S1DSB'
ON CONFLICT DO NOTHING;
