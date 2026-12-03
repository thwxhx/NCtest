'use client';

import React, { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, ConfirmDialog } from '@/components/ui/Primitives';
import { AssignmentDetailModal } from '@/components/shared/AssignmentDetailModal';
import { ASSIGNMENT_CATEGORIES } from '@/lib/constants';
import type { Assignment, Profile, Subject } from '@/types/database';

interface AssignmentsPageClientProps {
  profile: Profile;
  initialAssignments: Assignment[];
  subjects: Subject[];
  initialQuery?: string;
}

export function AssignmentsPageClient({
  profile,
  initialAssignments,
  subjects,
  initialQuery = '',
}: AssignmentsPageClientProps) {
  const [assignments, setAssignments] = useState<Assignment[]>(initialAssignments);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'overdue'>('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [deadlineFilter, setDeadlineFilter] = useState<'all' | 'today' | 'week'>('all');
  const [search, setSearch] = useState(initialQuery);
  const [selected, setSelected] = useState<Assignment | null>(null);
  const [undoTarget, setUndoTarget] = useState<Assignment | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleToggle = async (assignment: Assignment, force = false) => {
    setTogglingId(assignment.id);
    try {
      const res = await fetch(`/api/assignments/${assignment.id}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
      });
      const data = await res.json();
      if (!res.ok) return;
      if (data.requires_confirmation) {
        setUndoTarget(assignment);
        return;
      }
      setUndoTarget(null);
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === assignment.id
            ? {
                ...a,
                progress: {
                  id: a.progress?.id || 'temp',
                  assignment_id: a.id,
                  student_id: profile.id,
                  status: data.status,
                  completed_at: data.completed_at,
                  updated_at: new Date().toISOString(),
                },
              }
            : a
        )
      );
    } finally {
      setTogglingId(null);
    }
  };

  const now = Date.now();

  const filtered = useMemo(() => {
    return assignments.filter((a) => {
      const isDone = a.progress?.status === 'completed';
      const dueMs = new Date(a.due_date).getTime();
      const isOverdue = !isDone && dueMs < now;

      if (statusFilter === 'pending' && isDone) return false;
      if (statusFilter === 'completed' && !isDone) return false;
      if (statusFilter === 'overdue' && !isOverdue) return false;

      if (subjectFilter !== 'all' && a.subject_id !== subjectFilter) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;

      if (deadlineFilter === 'today') {
        const d = new Date(a.due_date);
        const t = new Date();
        if (d.toDateString() !== t.toDateString()) return false;
      } else if (deadlineFilter === 'week') {
        if (dueMs < now || dueMs - now > 7 * 24 * 3600 * 1000) return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !a.title.toLowerCase().includes(q) &&
          !(a.subjects?.subject_name || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [assignments, statusFilter, subjectFilter, categoryFilter, deadlineFilter, search, now]);

  return (
    <AppShell profile={profile} searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Assignments & Tasks</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            {profile.classes?.class_name} · Semester {profile.classes?.semester}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'pending', 'completed', 'overdue'] as const).map((s) => (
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

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-brand-input border border-brand-border text-brand-text"
          >
            <option value="all">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.subject_name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-brand-input border border-brand-border text-brand-text"
          >
            <option value="all">All Categories</option>
            {ASSIGNMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={deadlineFilter}
            onChange={(e) => setDeadlineFilter(e.target.value as 'all' | 'today' | 'week')}
            className="px-3 py-1.5 text-xs rounded-lg bg-brand-input border border-brand-border text-brand-text"
          >
            <option value="all">Any Deadline</option>
            <option value="today">Due Today</option>
            <option value="week">Due Within 7 Days</option>
          </select>
        </div>

        {/* Table / List */}
        <div className="rounded-xl border border-brand-border bg-brand-surface overflow-hidden">
          {filtered.length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">
              No assignments found matching your filters.
            </p>
          ) : (
            <div className="divide-y divide-brand-border">
              {filtered.map((a) => {
                const isDone = a.progress?.status === 'completed';
                const isOverdue = !isDone && new Date(a.due_date).getTime() < now;
                return (
                  <div
                    key={a.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-brand-sidebar/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={togglingId === a.id}
                        onClick={() => handleToggle(a)}
                        className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                          isDone
                            ? 'bg-brand-accent border-brand-accent text-white'
                            : 'border-brand-border hover:border-brand-accent bg-brand-input'
                        }`}
                      >
                        {isDone && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelected(a)}
                        className="text-left min-w-0"
                      >
                        <p
                          className={`text-sm font-medium truncate ${
                            isDone ? 'line-through text-brand-muted' : 'text-brand-text'
                          }`}
                        >
                          {a.title}
                        </p>
                        <p className="text-xs text-brand-muted truncate">
                          {a.subjects?.subject_name || 'General'} · {a.category} · Due{' '}
                          {new Date(a.due_date).toLocaleString()}
                        </p>
                      </button>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge tone={isDone ? 'success' : isOverdue ? 'danger' : 'accent'}>
                        {isDone ? 'Completed' : isOverdue ? 'Overdue' : 'Pending'}
                      </Badge>
                      <Badge
                        tone={
                          a.priority === 'Urgent'
                            ? 'danger'
                            : a.priority === 'Important'
                            ? 'warning'
                            : 'neutral'
                        }
                        className="hidden sm:inline-flex"
                      >
                        {a.priority}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <AssignmentDetailModal
        assignment={selected}
        onClose={() => setSelected(null)}
        onToggleComplete={(a) => handleToggle(a)}
        toggling={togglingId === selected?.id}
      />

      <ConfirmDialog
        open={Boolean(undoTarget)}
        title="Mark assignment as incomplete?"
        message="Are you sure you want to mark this assignment as incomplete? Your completion status will be changed."
        confirmLabel="Yes, mark as incomplete"
        cancelLabel="Cancel"
        danger
        loading={togglingId === undoTarget?.id}
        onConfirm={() => undoTarget && handleToggle(undoTarget, true)}
        onCancel={() => setUndoTarget(null)}
      />
    </AppShell>
  );
}
