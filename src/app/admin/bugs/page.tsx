import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AdminBugsClient } from '@/components/admin/AdminBugsClient';
import type { BugReport } from '@/types/database';

export default async function AdminBugsPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const { data } = await supabase
    .from('bug_reports')
    .select('*, student:profiles!bug_reports_student_id_fkey(*)')
    .order('created_at', { ascending: false });

  return <AdminBugsClient profile={profile} initialBugs={(data as BugReport[]) || []} />;
}
