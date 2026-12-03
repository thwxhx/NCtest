import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { CrRemindersClient } from '@/components/cr/CrRemindersClient';
import type { Assignment, Profile } from '@/types/database';

export default async function CrRemindersPage() {
  const profile = await requireProfile(['cr', 'admin']);
  const supabase = await createClient();
  const currentSem = profile.classes?.semester ?? 1;

  const [{ data: students }, { data: assignments }] = await Promise.all([
    profile.class_id
      ? supabase
          .from('profiles')
          .select('id, full_name, roll_number, email')
          .eq('class_id', profile.class_id)
          .eq('account_status', 'active')
          .order('roll_number')
      : Promise.resolve({ data: [] }),
    profile.class_id
      ? supabase
          .from('assignments')
          .select('id, title')
          .eq('class_id', profile.class_id)
          .eq('semester', currentSem)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <CrRemindersClient
      profile={profile}
      classStudents={(students as Pick<Profile, 'id' | 'full_name' | 'roll_number' | 'email'>[]) || []}
      assignments={(assignments as Pick<Assignment, 'id' | 'title'>[]) || []}
    />
  );
}
