import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Primitives';
import type { ActivityLog } from '@/types/database';

export default async function AdminLogsPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const { data } = await supabase
    .from('activity_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <AppShell profile={profile}>
      <div className="space-y-5 max-w-4xl">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">System Activity Logs</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Audit trail of administrative actions, role changes, and semester promotions.
          </p>
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {((data as ActivityLog[]) || []).length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">No activity logs yet.</p>
          ) : (
            ((data as ActivityLog[]) || []).map((log) => (
              <div key={log.id} className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="accent">{log.action}</Badge>
                    <span className="font-medium text-brand-text">
                      {log.actor_email || 'System'}
                    </span>
                  </div>
                  <p className="text-brand-muted mt-1 font-mono">
                    {log.target_type} · {JSON.stringify(log.metadata)}
                  </p>
                </div>
                <span className="text-brand-muted">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
