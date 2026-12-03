import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { NotesPageClient } from '@/components/student/NotesPageClient';
import type { ClassNote, Subject } from '@/types/database';

export default async function NotesPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const currentSem = profile.classes?.semester ?? 1;

  const [{ data: subjects }, { data: notes }] = await Promise.all([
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
          .from('class_notes')
          .select('*')
          .eq('class_id', profile.class_id)
          .eq('semester', currentSem)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <NotesPageClient
      profile={profile}
      subjects={(subjects as Subject[]) || []}
      notes={(notes as ClassNote[]) || []}
    />
  );
}
