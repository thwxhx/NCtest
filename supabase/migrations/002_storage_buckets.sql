-- ============================================================================
-- NotCooked — Supabase Storage Buckets & Policies
-- Run this after 001_schema_and_rls.sql
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('bug-attachments', 'bug-attachments', false, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('cr-avatars', 'cr-avatars', true, 2097152, ARRAY['image/png']),
  ('meme-images', 'meme-images', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO NOTHING;

-- Bug Attachments: Private! Only reporting student (folder = user_id) and Admin can read
CREATE POLICY "bug_attachments_upload_own"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'bug-attachments'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "bug_attachments_read_own_or_admin"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'bug-attachments'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- CR Avatars: Only Admin can upload/update/delete; authenticated users can view
CREATE POLICY "cr_avatars_read_all"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'cr-avatars');

CREATE POLICY "cr_avatars_admin_write"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'cr-avatars' AND public.is_admin())
  WITH CHECK (bucket_id = 'cr-avatars' AND public.is_admin());

-- Meme Images: Only Admin can upload/update/delete; authenticated users can view
CREATE POLICY "meme_images_read_all"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'meme-images');

CREATE POLICY "meme_images_admin_write"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'meme-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'meme-images' AND public.is_admin());
