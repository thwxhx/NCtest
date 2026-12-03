import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { CrNotesClient } from '@/components/cr/CrNotesClient';
import type { ClassNote, Subject } from '@/types/database';

export default async function CrNotesPage() {
  const profile = await requireProfile(['cr', 'admin']);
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
          .select('*, subjects(*)')
          .eq('class_id', profile.class_id)
          .eq('semester', currentSem)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <CrNotesClient
      profile={profile}
      subjects={(subjects as Subject[]) || []}
      initialNotes={(notes as ClassNote[]) || []}
    />
  );
}
