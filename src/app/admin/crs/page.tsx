import React from 'react';
import Link from 'next/link';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Primitives';
import type { Profile } from '@/types/database';

export default async function AdminCrsPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const { data: crs } = await supabase
    .from('profiles')
    .select('*, classes(*)')
    .eq('role', 'cr')
    .order('created_at', { ascending: false });

  return (
    <AppShell profile={profile}>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-brand-text">Class Representatives</h1>
            <p className="text-xs text-brand-muted mt-0.5">
              All currently appointed CRs. Manage permissions from Student Management.
            </p>
          </div>
          <Link
            href="/admin/students"
            className="text-xs font-medium text-brand-accent hover:underline"
          >
            Manage in Students →
          </Link>
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {((crs as Profile[]) || []).length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">
              No Class Representatives appointed yet.
            </p>
          ) : (
            ((crs as Profile[]) || []).map((cr) => (
              <div key={cr.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-brand-text">
                    {cr.full_name} <span className="text-xs text-brand-muted">({cr.roll_number})</span>
                  </p>
                  <p className="text-xs text-brand-muted">{cr.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="accent">
                    {cr.classes ? `${cr.classes.class_name} · Sem ${cr.classes.semester}` : 'No Class'}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
