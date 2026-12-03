import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { CrAssignmentsClient } from '@/components/cr/CrAssignmentsClient';
import type { Assignment, Profile, Subject } from '@/types/database';

export default async function CrAssignmentsPage() {
  const profile = await requireProfile(['cr', 'admin']);
  const supabase = await createClient();
  const currentSem = profile.classes?.semester ?? 1;

  const [{ data: assignments }, { data: subjects }, { data: students }] = await Promise.all([
    profile.class_id
      ? supabase
          .from('assignments')
          .select('*, subjects(*)')
          .eq('class_id', profile.class_id)
          .eq('semester', currentSem)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    profile.class_id
      ? supabase
          .from('subjects')
          .select('*')
          .eq('class_id', profile.class_id)
          .eq('semester', currentSem)
          .order('subject_name')
      : Promise.resolve({ data: [] }),
    profile.class_id
      ? supabase
          .from('profiles')
          .select('id, full_name, roll_number, email')
          .eq('class_id', profile.class_id)
          .eq('account_status', 'active')
          .order('roll_number')
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <CrAssignmentsClient
      profile={profile}
      initialAssignments={(assignments as Assignment[]) || []}
      subjects={(subjects as Subject[]) || []}
      classStudents={(students as Pick<Profile, 'id' | 'full_name' | 'roll_number' | 'email'>[]) || []}
    />
  );
}
