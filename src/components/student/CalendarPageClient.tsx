'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, ConfirmDialog } from '@/components/ui/Primitives';
import { AssignmentDetailModal } from '@/components/shared/AssignmentDetailModal';
import type { Assignment, Profile } from '@/types/database';

interface CalendarPageClientProps {
  profile: Profile;
  initialAssignments: Assignment[];
}

export function CalendarPageClient({
  profile,
  initialAssignments,
}: CalendarPageClientProps) {
  const [assignments, setAssignments] = useState<Assignment[]>(initialAssignments);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDate());
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [undoTarget, setUndoTarget] = useState<Assignment | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const assignmentsByDay = useMemo(() => {
    const map = new Map<number, Assignment[]>();
    for (const a of assignments) {
      const d = new Date(a.due_date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        const list = map.get(day) || [];
        list.push(a);
        map.set(day, list);
      }
    }
    return map;
  }, [assignments, year, month]);

  const selectedDayAssignments = assignmentsByDay.get(selectedDay) || [];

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

  return (
    <AppShell profile={profile}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-brand-text">Academic Calendar</h1>
            <p className="text-xs text-brand-muted mt-0.5">
              Red: pending deadlines · Green: all deadlines completed
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCurrentDate(new Date(year, month - 1, 1));
                setSelectedDay(1);
              }}
              className="p-2 rounded-lg border border-brand-border bg-brand-surface hover:bg-brand-sidebar"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold min-w-[140px] text-center">
              {currentDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() => {
                setCurrentDate(new Date(year, month + 1, 1));
                setSelectedDay(1);
              }}
              className="p-2 rounded-lg border border-brand-border bg-brand-surface hover:bg-brand-sidebar"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Monthly Grid */}
          <div className="lg:col-span-7 rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5">
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-brand-muted mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <div key={`empty-${i}`} className="h-12" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dayAssigns = assignmentsByDay.get(day) || [];
                const hasAny = dayAssigns.length > 0;
                const hasPending = dayAssigns.some((a) => a.progress?.status !== 'completed');
                const isToday =
                  day === today.getDate() &&
                  month === today.getMonth() &&
                  year === today.getFullYear();
                const isSelected = day === selectedDay;

                let stateClass =
                  'bg-brand-surface border-brand-border text-brand-text hover:bg-brand-sidebar';
                if (hasAny) {
                  stateClass = hasPending
                    ? 'bg-red-500/15 border-brand-danger/40 text-brand-danger font-semibold'
                    : 'bg-emerald-500/15 border-brand-success/40 text-brand-success font-semibold';
                }

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`h-12 rounded-lg border flex flex-col items-center justify-center text-sm transition-all ${stateClass} ${
                      isSelected ? 'ring-2 ring-brand-accent' : ''
                    } ${isToday && !hasAny ? 'border-brand-accent text-brand-accent font-semibold' : ''}`}
                  >
                    <span>{day}</span>
                    {hasAny && (
                      <span className="text-[10px] leading-none mt-0.5">
                        {dayAssigns.length} {dayAssigns.length === 1 ? 'task' : 'tasks'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Assignments */}
          <div className="lg:col-span-5 rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-brand-text mb-3">
              Deadlines on{' '}
              {new Date(year, month, selectedDay).toLocaleDateString('en-GB', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </h2>

            {selectedDayAssignments.length === 0 ? (
              <p className="text-sm text-brand-muted py-10 text-center">
                No assignments due on this date.
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedDayAssignments.map((a) => {
                  const isDone = a.progress?.status === 'completed';
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelectedAssignment(a)}
                      className="w-full text-left p-3 rounded-lg border border-brand-border hover:bg-brand-sidebar/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-brand-text">{a.title}</p>
                        <Badge tone={isDone ? 'success' : 'danger'}>
                          {isDone ? 'Completed' : 'Pending'}
                        </Badge>
                      </div>
                      <p className="text-xs text-brand-muted mt-1">
                        {a.subjects?.subject_name || 'General'} · Priority: {a.priority}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <AssignmentDetailModal
        assignment={selectedAssignment}
        onClose={() => setSelectedAssignment(null)}
        onToggleComplete={(a) => handleToggle(a)}
        toggling={togglingId === selectedAssignment?.id}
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
