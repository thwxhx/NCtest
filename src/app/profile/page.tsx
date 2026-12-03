import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { ProfilePageClient } from '@/components/student/ProfilePageClient';
import { DEFAULT_ADMIN_INSTAGRAM_URL } from '@/lib/constants';
import type { BugReport, ClassChangeRequest, ClassRecord } from '@/types/database';

export default async function ProfilePage() {
  const profile = await requireProfile();
  const supabase = await createClient();

  const [{ data: classes }, { data: requests }, { data: bugs }, { data: settings }] =
    await Promise.all([
      supabase.from('classes').select('*').eq('is_active', true).order('class_name'),
      supabase
        .from('class_change_requests')
        .select(
          '*, current_class:classes!class_change_requests_current_class_id_fkey(*), requested_class:classes!class_change_requests_requested_class_id_fkey(*)'
        )
        .eq('student_id', profile.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('bug_reports')
        .select('*')
        .eq('student_id', profile.id)
        .order('created_at', { ascending: false }),
      supabase.from('platform_settings').select('admin_instagram_url').eq('id', 1).single(),
    ]);

  return (
    <ProfilePageClient
      initialProfile={profile}
      classes={(classes as ClassRecord[]) || []}
      initialRequests={(requests as ClassChangeRequest[]) || []}
      initialBugs={(bugs as BugReport[]) || []}
      instagramUrl={settings?.admin_instagram_url || DEFAULT_ADMIN_INSTAGRAM_URL}
    />
  );
}
