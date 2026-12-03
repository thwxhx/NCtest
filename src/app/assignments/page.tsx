import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AssignmentsPageClient } from '@/components/student/AssignmentsPageClient';
import type { Assignment, AssignmentProgress, Subject } from '@/types/database';

export default async function AssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const profile = await requireProfile();
  const supabase = await createClient();
  const currentSem = profile.classes?.semester ?? 1;

  const [{ data: rawAssignments }, { data: progressRows }, { data: subjects }] =
    await Promise.all([
      profile.class_id
        ? supabase
            .from('assignments')
            .select('*, subjects(*), classes(*)')
            .eq('class_id', profile.class_id)
            .eq('semester', currentSem)
            .order('due_date', { ascending: true })
        : Promise.resolve({ data: [] }),
      supabase.from('assignment_progress').select('*').eq('student_id', profile.id),
      profile.class_id
        ? supabase
            .from('subjects')
            .select('*')
            .eq('class_id', profile.class_id)
            .eq('semester', currentSem)
            .order('subject_name')
        : Promise.resolve({ data: [] }),
    ]);

  const progMap = new Map<string, AssignmentProgress>();
  (progressRows as AssignmentProgress[] | null)?.forEach((p) =>
    progMap.set(p.assignment_id, p)
  );

  const assignments: Assignment[] = ((rawAssignments as Assignment[]) || []).map((a) => ({
    ...a,
    progress: progMap.get(a.id) || null,
  }));

  return (
    <AssignmentsPageClient
      profile={profile}
      initialAssignments={assignments}
      subjects={(subjects as Subject[]) || []}
      initialQuery={sp.q || ''}
    />
  );
}
