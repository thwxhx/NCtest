'use client';

import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button } from '@/components/ui/Primitives';
import type { ClassChangeRequest, Profile } from '@/types/database';

export function AdminClassRequestsClient({
  profile,
  initialRequests,
}: {
  profile: Profile;
  initialRequests: ClassChangeRequest[];
}) {
  const [requests, setRequests] = useState<ClassChangeRequest[]>(initialRequests);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/class-change-requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, admin_response: responses[id] || '' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Action failed.');
        return;
      }
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, status: data.request.status, admin_response: data.request.admin_response } : r
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell profile={profile}>
      <div className="space-y-5 max-w-4xl">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Class Change Requests</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Review and approve or reject student class transfer requests.
          </p>
        </div>

        {error && (
          <p className="text-xs text-brand-danger bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {requests.length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">
              No class change requests found.
            </p>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-brand-text">
                      {r.student?.full_name} ({r.student?.email})
                    </p>
                    <p className="text-xs text-brand-muted mt-0.5">
                      {r.current_class?.class_name} →{' '}
                      <strong className="text-brand-accent">{r.requested_class?.class_name}</strong>
                    </p>
                    {r.reason && (
                      <p className="text-xs text-brand-text mt-1.5 bg-brand-sidebar/60 px-2.5 py-1.5 rounded">
                        Reason: {r.reason}
                      </p>
                    )}
                  </div>
                  <Badge
                    tone={
                      r.status === 'approved'
                        ? 'success'
                        : r.status === 'rejected'
                        ? 'danger'
                        : r.status === 'pending'
                        ? 'warning'
                        : 'neutral'
                    }
                  >
                    {r.status}
                  </Badge>
                </div>

                {r.status === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={responses[r.id] || ''}
                      onChange={(e) =>
                        setResponses((prev) => ({ ...prev, [r.id]: e.target.value }))
                      }
                      placeholder="Optional admin response..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 text-xs rounded-lg bg-brand-input border border-brand-border text-brand-text"
                    />
                    <Button
                      size="sm"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, 'approve')}
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, 'reject')}
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
