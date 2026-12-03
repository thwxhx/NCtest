import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Primitives';
import type { Assignment, AssignmentProgress, Profile } from '@/types/database';

export default async function CrProgressPage() {
  const profile = await requireProfile(['cr', 'admin']);
  const supabase = await createClient();
  const currentSem = profile.classes?.semester ?? 1;

  const [{ data: settings }, { data: assignments }, { data: students }] = await Promise.all([
    supabase.from('platform_settings').select('cr_can_view_individual_progress').eq('id', 1).single(),
    profile.class_id
      ? supabase
          .from('assignments')
          .select('*, subjects(*)')
          .eq('class_id', profile.class_id)
          .eq('semester', currentSem)
          .order('due_date', { ascending: true })
      : Promise.resolve({ data: [] }),
    profile.class_id
      ? supabase
          .from('profiles')
          .select('id, full_name, roll_number')
          .eq('class_id', profile.class_id)
          .eq('account_status', 'active')
      : Promise.resolve({ data: [] }),
  ]);

  const assignmentIds = ((assignments as Assignment[]) || []).map((a) => a.id);
  const { data: progressRows } =
    assignmentIds.length > 0
      ? await supabase
          .from('assignment_progress')
          .select('*')
          .in('assignment_id', assignmentIds)
      : { data: [] };

  const totalStudents = (students || []).length;
  const canViewIndividual =
    profile.role === 'admin' || Boolean(settings?.cr_can_view_individual_progress);

  return (
    <AppShell profile={profile}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Class Completion Progress</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            {profile.classes?.class_name} · Semester {currentSem} · {totalStudents} active students
          </p>
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {(assignments as Assignment[] | null)?.length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">
              No assignments published this semester.
            </p>
          ) : (
            ((assignments as Assignment[]) || []).map((a) => {
              const rows = ((progressRows as AssignmentProgress[]) || []).filter(
                (p) => p.assignment_id === a.id && p.status === 'completed'
              );
              const completedCount = rows.length;
              const pendingCount = Math.max(0, totalStudents - completedCount);
              const isPastDue = new Date(a.due_date).getTime() < Date.now();
              const pct = totalStudents > 0 ? Math.round((completedCount / totalStudents) * 100) : 0;

              return (
                <div key={a.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-brand-text">{a.title}</p>
                      <p className="text-xs text-brand-muted">
                        {a.subjects?.subject_name || 'General'} · Due{' '}
                        {new Date(a.due_date).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone="success">{completedCount} completed</Badge>
                      <Badge tone={isPastDue && pendingCount > 0 ? 'danger' : 'warning'}>
                        {pendingCount} {isPastDue ? 'missed' : 'pending'}
                      </Badge>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-brand-sidebar overflow-hidden">
                    <div
                      className="h-full bg-brand-accent rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {canViewIndividual && (students as Pick<Profile, 'id' | 'full_name' | 'roll_number'>[] | null) && (
          <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold text-brand-text">Individual Student Progress</h2>
            <div className="divide-y divide-brand-border">
              {((students as Pick<Profile, 'id' | 'full_name' | 'roll_number'>[]) || []).map((s) => {
                const doneCount = ((progressRows as AssignmentProgress[]) || []).filter(
                  (p) => p.student_id === s.id && p.status === 'completed'
                ).length;
                return (
                  <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                    <span>
                      <span className="font-mono text-xs text-brand-muted mr-2">
                        {s.roll_number}
                      </span>
                      {s.full_name}
                    </span>
                    <span className="text-xs font-medium text-brand-accent">
                      {doneCount} / {assignmentIds.length} completed
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
