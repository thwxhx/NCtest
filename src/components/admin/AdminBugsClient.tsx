'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Modal } from '@/components/ui/Primitives';
import type { BugReport, BugStatus, Profile } from '@/types/database';

export function AdminBugsClient({
  profile,
  initialBugs,
}: {
  profile: Profile;
  initialBugs: BugReport[];
}) {
  const [bugs, setBugs] = useState<BugReport[]>(initialBugs);
  const [statusFilter, setStatusFilter] = useState<'all' | BugStatus>('all');
  const [selected, setSelected] = useState<BugReport | null>(null);
  const [note, setNote] = useState('');
  const [nextStatus, setNextStatus] = useState<BugStatus>('pending');
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openBug = async (b: BugReport) => {
    setSelected(b);
    setNote(b.admin_note || '');
    setNextStatus(b.status);
    setSignedUrl(null);
    if (b.attachment_path) {
      const res = await fetch(`/api/bugs/${b.id}/attachment`);
      if (res.ok) {
        const data = await res.json();
        setSignedUrl(data.url);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/bugs/${selected.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, admin_note: note }),
      });
      const data = await res.json();
      if (res.ok) {
        setBugs((prev) =>
          prev.map((b) =>
            b.id === selected.id
              ? { ...b, status: data.report.status, admin_note: data.report.admin_note }
              : b
          )
        );
        setSelected(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(
    () =>
      statusFilter === 'all' ? bugs : bugs.filter((b) => b.status === statusFilter),
    [bugs, statusFilter]
  );

  return (
    <AppShell profile={profile}>
      <div className="space-y-5 max-w-4xl">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Bug Reports</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Review student-submitted bug reports, attachments, and resolutions.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'pending', 'reviewing', 'resolved', 'rejected'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize ${
                statusFilter === s
                  ? 'bg-brand-accent text-white'
                  : 'bg-brand-sidebar text-brand-muted hover:text-brand-text'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {filtered.length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">No bug reports.</p>
          ) : (
            filtered.map((b) => (
              <div key={b.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-brand-text">{b.title}</p>
                  <p className="text-xs text-brand-muted mt-0.5 truncate">
                    {b.student?.full_name} ({b.student?.email}) ·{' '}
                    {new Date(b.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    tone={
                      b.status === 'resolved'
                        ? 'success'
                        : b.status === 'rejected'
                        ? 'danger'
                        : b.status === 'reviewing'
                        ? 'warning'
                        : 'neutral'
                    }
                  >
                    {b.status}
                  </Badge>
                  <Button size="sm" variant="secondary" onClick={() => openBug(b)}>
                    Inspect
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Bug Report'}
      >
        {selected && (
          <form onSubmit={handleSave} className="space-y-4">
            <p className="text-xs text-brand-muted">
              Reported by {selected.student?.full_name} ({selected.student?.email})
            </p>
            <p className="text-sm text-brand-text whitespace-pre-wrap bg-brand-sidebar/60 p-3 rounded-lg border border-brand-border">
              {selected.description}
            </p>

            {signedUrl && (
              <div>
                <p className="text-xs font-medium text-brand-text mb-1">Attachment</p>
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-brand-accent hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Screenshot (Signed URL)
                </a>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Status</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as BugStatus)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              >
                <option value="pending">Pending</option>
                <option value="reviewing">Reviewing</option>
                <option value="resolved">Resolved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Admin Note / Response
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setSelected(null)}>
                Close
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Update Report'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
