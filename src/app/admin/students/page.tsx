import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AdminStudentsClient } from '@/components/admin/AdminStudentsClient';
import type { ClassRecord, Profile } from '@/types/database';

export default async function AdminStudentsPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const [{ data: classes }, { data: students }] = await Promise.all([
    supabase.from('classes').select('*').order('class_name'),
    supabase.from('profiles').select('*, classes(*)').order('roll_number'),
  ]);

  return (
    <AdminStudentsClient
      profile={profile}
      classes={(classes as ClassRecord[]) || []}
      initialStudents={(students as Profile[]) || []}
    />
  );
}
