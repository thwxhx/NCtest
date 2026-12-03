import React from 'react';
import { ExternalLink, History as HistoryIcon } from 'lucide-react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Primitives';
import type { Assignment, AssignmentProgress, ClassNote } from '@/types/database';

export default async function AcademicHistoryPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const currentSem = profile.classes?.semester ?? 1;

  const [{ data: allAssignments }, { data: progressRows }, { data: allNotes }] =
    await Promise.all([
      supabase
        .from('assignments')
        .select('*, subjects(*), classes(*)')
        .order('due_date', { ascending: false }),
      supabase.from('assignment_progress').select('*').eq('student_id', profile.id),
      supabase.from('class_notes').select('*, subjects(*)').order('created_at', { ascending: false }),
    ]);

  const progMap = new Map<string, AssignmentProgress>();
  (progressRows as AssignmentProgress[] | null)?.forEach((p) =>
    progMap.set(p.assignment_id, p)
  );

  // Filter to previous semesters (or different historical classes)
  const pastAssignments = ((allAssignments as Assignment[]) || []).filter(
    (a) => a.semester < currentSem || (profile.class_id && a.class_id !== profile.class_id)
  );
  const pastNotes = ((allNotes as ClassNote[]) || []).filter(
    (n) => n.semester < currentSem || (profile.class_id && n.class_id !== profile.class_id)
  );

  return (
    <AppShell profile={profile}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-brand-text flex items-center gap-2">
            <HistoryIcon className="w-5 h-5 text-brand-accent" />
            Academic History & Previous Semesters
          </h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Preserved assignments, completion records, and study notes from your previous semesters.
          </p>
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold text-brand-text">Previous Semester Assignments</h2>
          {pastAssignments.length === 0 ? (
            <p className="text-xs text-brand-muted py-4">
              No previous semester assignments recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-brand-border">
              {pastAssignments.map((a) => {
                const isDone = progMap.get(a.id)?.status === 'completed';
                return (
                  <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-brand-text">{a.title}</p>
                      <p className="text-xs text-brand-muted">
                        {a.classes?.class_name} · Sem {a.semester} ·{' '}
                        {a.subjects?.subject_name || 'General'}
                      </p>
                    </div>
                    <Badge tone={isDone ? 'success' : 'neutral'}>
                      {isDone ? 'Completed' : 'Pending'}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold text-brand-text">Previous Semester Notes</h2>
          {pastNotes.length === 0 ? (
            <p className="text-xs text-brand-muted py-4">
              No previous semester notes recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-brand-border">
              {pastNotes.map((n) => (
                <a
                  key={n.id}
                  href={n.drive_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 flex items-center justify-between gap-3 hover:bg-brand-sidebar/40 px-2 rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-brand-text">{n.title}</p>
                    <p className="text-xs text-brand-muted">
                      Sem {n.semester} · {n.subjects?.subject_name || 'Extra Notes'} · {n.module_name}
                    </p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-brand-accent shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
