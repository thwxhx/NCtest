import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Primitives';
import type { Assignment } from '@/types/database';

export default async function AdminAssignmentsPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const { data } = await supabase
    .from('assignments')
    .select('*, subjects(*), classes(*)')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <AppShell profile={profile}>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">All Assignments (System-Wide)</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Oversight of all assignments created by Class Representatives across classes.
          </p>
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {((data as Assignment[]) || []).length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">No assignments yet.</p>
          ) : (
            ((data as Assignment[]) || []).map((a) => (
              <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-brand-text">{a.title}</p>
                  <p className="text-xs text-brand-muted mt-0.5">
                    {a.classes?.class_name} · Sem {a.semester} ·{' '}
                    {a.subjects?.subject_name || 'General'} · Due{' '}
                    {new Date(a.due_date).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={a.target_type === 'selected_students' ? 'warning' : 'accent'}>
                    {a.target_type === 'selected_students' ? 'Targeted' : 'Entire Class'}
                  </Badge>
                  <Badge tone="neutral">{a.priority}</Badge>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
