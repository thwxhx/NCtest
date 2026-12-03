'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  CalendarDays,
  Check,
  ArrowRight,
  Zap,
  Bell,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, ConfirmDialog } from '@/components/ui/Primitives';
import { CookedMemeWidget } from '@/components/shared/CookedMemeWidget';
import { AssignmentDetailModal } from '@/components/shared/AssignmentDetailModal';
import type {
  Assignment,
  AssignmentProgress,
  MemeConfig,
  NotificationItem,
  PlatformSettings,
  Profile,
} from '@/types/database';

interface StudentDashboardClientProps {
  profile: Profile;
  initialAssignments: Assignment[];
  initialNotifications: NotificationItem[];
  settings: PlatformSettings | null;
  memeConfigs: MemeConfig[];
}

export function StudentDashboardClient({
  profile,
  initialAssignments,
  initialNotifications,
  settings,
  memeConfigs,
}: StudentDashboardClientProps) {
  const [assignments, setAssignments] = useState<Assignment[]>(initialAssignments);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [tab, setTab] = useState<'all' | 'pending' | 'completed' | 'overdue' | 'important'>('all');
  const [search, setSearch] = useState('');
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [undoTarget, setUndoTarget] = useState<Assignment | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const refreshAssignments = useCallback(async () => {
    const supabase = createClient();
    const currentSem = profile.classes?.semester ?? 1;

    const [{ data: rawAssigns }, { data: progRows }] = await Promise.all([
      supabase
        .from('assignments')
        .select('*, subjects(*), classes(*)')
        .eq('class_id', profile.class_id)
        .eq('semester', currentSem)
        .order('due_date', { ascending: true }),
      supabase.from('assignment_progress').select('*').eq('student_id', profile.id),
    ]);

    if (rawAssigns) {
      const progMap = new Map<string, AssignmentProgress>();
      (progRows as AssignmentProgress[] | null)?.forEach((p) =>
        progMap.set(p.assignment_id, p)
      );
      setAssignments(
        (rawAssigns as Assignment[]).map((a) => ({
          ...a,
          progress: progMap.get(a.id) || null,
        }))
      );
    }
  }, [profile.class_id, profile.classes?.semester, profile.id]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`student-dash-${profile.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'assignments' },
        () => refreshAssignments()
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${profile.id}`,
        },
        (payload) => {
          setNotifications((prev) => [payload.new as NotificationItem, ...prev].slice(0, 6));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile.id, refreshAssignments]);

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
      if (selectedAssignment?.id === assignment.id) {
        setSelectedAssignment((prev) =>
          prev
            ? {
                ...prev,
                progress: {
                  id: prev.progress?.id || 'temp',
                  assignment_id: prev.id,
                  student_id: profile.id,
                  status: data.status,
                  completed_at: data.completed_at,
                  updated_at: new Date().toISOString(),
                },
              }
            : null
        );
      }
    } finally {
      setTogglingId(null);
    }
  };

  const now = Date.now();
  const windowHours = settings?.meme_auto_reveal_window_hours ?? 48;
  const windowMs = windowHours * 3600 * 1000;
  const weekMs = 7 * 24 * 3600 * 1000;

  const stats = useMemo(() => {
    let completed = 0;
    let pending = 0;
    let overdue = 0;
    let thisWeek = 0;
    let upcomingWindow = 0;

    for (const a of assignments) {
      const isDone = a.progress?.status === 'completed';
      const dueMs = new Date(a.due_date).getTime();
      if (isDone) {
        completed++;
      } else {
        pending++;
        if (dueMs < now) {
          overdue++;
        } else {
          if (dueMs - now <= weekMs) thisWeek++;
          if (dueMs - now <= windowMs) upcomingWindow++;
        }
      }
    }
    const total = assignments.length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 100;
    return { completed, pending, overdue, thisWeek, upcomingWindow, pct };
  }, [assignments, now, weekMs, windowMs]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      const isDone = a.progress?.status === 'completed';
      const isOverdue = !isDone && new Date(a.due_date).getTime() < now;
      if (tab === 'pending' && isDone) return false;
      if (tab === 'completed' && !isDone) return false;
      if (tab === 'overdue' && !isOverdue) return false;
      if (tab === 'important' && a.priority === 'Normal') return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchTitle = a.title.toLowerCase().includes(q);
        const matchSubj = a.subjects?.subject_name.toLowerCase().includes(q);
        if (!matchTitle && !matchSubj) return false;
      }
      return true;
    });
  }, [assignments, tab, search, now]);

  // Mini Calendar current month calculations
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const dayStatusMap = useMemo(() => {
    const map = new Map<string, { total: number; pending: number }>();
    for (const a of assignments) {
      const d = new Date(a.due_date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const key = String(d.getDate());
        const cur = map.get(key) || { total: 0, pending: 0 };
        cur.total += 1;
        if (a.progress?.status !== 'completed') cur.pending += 1;
        map.set(key, cur);
      }
    }
    return map;
  }, [assignments, year, month]);

  const upcomingList = useMemo(() => {
    return assignments
      .filter((a) => a.progress?.status !== 'completed')
      .slice(0, 4);
  }, [assignments]);

  const firstName = profile.full_name.split(' ')[0];

  const formatDueLabel = (iso: string) => {
    const d = new Date(iso);
    const diffDays = Math.ceil((d.getTime() - now) / (24 * 3600 * 1000));
    if (d.getTime() < now) return 'Overdue';
    if (diffDays <= 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    return d.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
  };

  return (
    <AppShell profile={profile} searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-brand-text">
              Welcome back, {firstName}!
            </h1>
            <p className="text-sm text-brand-muted mt-0.5">
              {profile.classes
                ? `${profile.classes.class_name} · Semester ${profile.classes.semester} · ${stats.pct}% completed`
                : 'Stay consistent with your academic tasks.'}
            </p>
          </div>
          <Link
            href="/assignments"
            className="text-xs font-medium text-brand-accent hover:underline inline-flex items-center gap-1"
          >
            All Assignments <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* 4 Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-xl border border-brand-border bg-brand-sidebar/70 p-4 flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-full bg-brand-success/15 text-brand-success flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xl font-semibold text-brand-text leading-none">{stats.completed}</p>
              <p className="text-xs text-brand-muted mt-1">Completed</p>
            </div>
          </div>

          <div className="rounded-xl border border-brand-border bg-brand-surface p-4 flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xl font-semibold text-brand-text leading-none">{stats.pending}</p>
              <p className="text-xs text-brand-muted mt-1">Pending</p>
            </div>
          </div>

          <div className="rounded-xl border border-brand-border bg-red-500/5 p-4 flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-full bg-brand-danger/15 text-brand-danger flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xl font-semibold text-brand-text leading-none">{stats.overdue}</p>
              <p className="text-xs text-brand-muted mt-1">Overdue</p>
            </div>
          </div>

          <div className="rounded-xl border border-brand-border bg-brand-sidebar/70 p-4 flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-full bg-brand-accent/15 text-brand-accent flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xl font-semibold text-brand-text leading-none">{stats.thisWeek}</p>
              <p className="text-xs text-brand-muted mt-1">This Week</p>
            </div>
          </div>
        </div>

        {/* Main 12-Col Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 8 Columns */}
          <div className="lg:col-span-8 space-y-5">
            {/* Your Assignments */}
            <div className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-sm font-semibold text-brand-text">Your Assignments</h2>
                <Link
                  href="/assignments"
                  className="text-xs font-medium text-brand-accent hover:underline inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-4">
                {(['all', 'pending', 'completed', 'overdue', 'important'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors ${
                      tab === t
                        ? 'bg-brand-accent text-white'
                        : 'bg-brand-sidebar text-brand-muted hover:text-brand-text'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {filteredAssignments.length === 0 ? (
                <p className="text-sm text-brand-muted py-8 text-center">
                  No assignments match this filter.
                </p>
              ) : (
                <div className="divide-y divide-brand-border">
                  {filteredAssignments.slice(0, 6).map((a) => {
                    const isDone = a.progress?.status === 'completed';
                    const isOverdue = !isDone && new Date(a.due_date).getTime() < now;
                    return (
                      <div
                        key={a.id}
                        className="py-3 flex items-center justify-between gap-3 hover:bg-brand-sidebar/40 px-2 rounded-lg transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            disabled={togglingId === a.id}
                            onClick={() => handleToggle(a)}
                            className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              isDone
                                ? 'bg-brand-accent border-brand-accent text-white'
                                : 'border-brand-border hover:border-brand-accent bg-brand-input'
                            }`}
                            aria-label={isDone ? 'Mark as pending' : 'Mark as completed'}
                          >
                            {isDone && <Check className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedAssignment(a)}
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
                              {a.subjects?.subject_name || 'General'} · {a.category}
                            </p>
                          </button>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="hidden sm:inline text-xs text-brand-muted">
                            {formatDueLabel(a.due_date)}
                          </span>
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
                            className="hidden md:inline-flex"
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

            {/* Bottom Row: Academic Calendar + Recent Activity */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Mini Academic Calendar */}
              <div className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-brand-text">Academic Calendar</h2>
                  <Link
                    href="/calendar"
                    className="text-xs font-medium text-brand-accent hover:underline inline-flex items-center gap-1"
                  >
                    View all <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                <p className="text-xs font-medium text-brand-muted mb-2.5 text-center">
                  {today.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                </p>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-brand-muted mb-1">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                    <span key={idx}>{d}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {Array.from({ length: firstDayOffset }).map((_, i) => (
                    <span key={`empty-${i}`} />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const dayNum = i + 1;
                    const status = dayStatusMap.get(String(dayNum));
                    const isToday = dayNum === today.getDate();
                    let cls = 'text-brand-text hover:bg-brand-sidebar';
                    if (status) {
                      cls =
                        status.pending > 0
                          ? 'bg-brand-danger text-white font-semibold'
                          : 'bg-brand-success text-white font-semibold';
                    } else if (isToday) {
                      cls = 'ring-1 ring-brand-accent text-brand-accent font-semibold';
                    }
                    return (
                      <Link
                        key={dayNum}
                        href="/calendar"
                        className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center ${cls}`}
                      >
                        {dayNum}
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-brand-text flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-brand-accent" />
                    Recent Activity
                  </h2>
                  <Link
                    href="/notifications"
                    className="text-xs font-medium text-brand-accent hover:underline inline-flex items-center gap-1"
                  >
                    View all <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-brand-muted py-6 text-center">
                    No recent notifications.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {notifications.slice(0, 4).map((n) => (
                      <div key={n.id} className="flex items-start gap-2.5">
                        <div className="w-6 h-6 rounded-full bg-brand-sidebar flex items-center justify-center shrink-0 mt-0.5">
                          <Bell className="w-3.5 h-3.5 text-brand-accent" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-brand-text truncate">{n.title}</p>
                          <p className="text-[11px] text-brand-muted truncate">{n.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right 4 Columns */}
          <div className="lg:col-span-4 space-y-5">
            {/* Top-Right Square Poster / Meme Status */}
            <CookedMemeWidget
              totalPendingCount={stats.pending}
              upcomingWindowCount={stats.upcomingWindow}
              settings={settings}
              memeConfigs={memeConfigs}
            />

            {/* Upcoming Deadlines */}
            <div className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-brand-text">Upcoming Deadlines</h2>
                <Link
                  href="/assignments"
                  className="text-xs font-medium text-brand-accent hover:underline inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              {upcomingList.length === 0 ? (
                <p className="text-xs text-brand-muted py-4 text-center">
                  All caught up! No pending deadlines.
                </p>
              ) : (
                <div className="space-y-3">
                  {upcomingList.map((a) => {
                    const isOverdue = new Date(a.due_date).getTime() < now;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setSelectedAssignment(a)}
                        className="w-full flex items-center justify-between gap-2 text-left hover:bg-brand-sidebar/50 p-1.5 rounded-lg transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isOverdue
                                ? 'bg-brand-danger'
                                : a.priority === 'Important' || a.priority === 'Urgent'
                                ? 'bg-brand-warning'
                                : 'bg-brand-accent'
                            }`}
                          />
                          <span className="text-xs font-medium text-brand-text truncate">
                            {a.title}
                          </span>
                        </div>
                        <span
                          className={`text-xs shrink-0 ${
                            isOverdue ? 'text-brand-danger font-medium' : 'text-brand-muted'
                          }`}
                        >
                          {formatDueLabel(a.due_date)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom-Right Tagline Card */}
            <div className="rounded-xl border border-brand-border bg-brand-sidebar/60 p-5 text-center">
              <p className="text-base font-semibold text-brand-text">
                Not<span className="text-brand-accent">Cooked</span>
              </p>
              <p className="text-xs text-brand-muted mt-1">
                Because you&apos;re definitely not cooking assignments.
              </p>
            </div>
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
