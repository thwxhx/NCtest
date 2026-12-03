import React from 'react';
import Link from 'next/link';
import {
  Users,
  UserCheck,
  FolderKanban,
  ArrowLeftRight,
  Bug,
  Settings,
  Activity,
  CheckSquare,
} from 'lucide-react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/AppShell';

export default async function AdminOverviewPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const [
    { count: studentCount },
    { count: crCount },
    { count: classCount },
    { count: pendingRequests },
    { count: openBugs },
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'student'),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'cr'),
    supabase.from('classes').select('*', { count: 'exact', head: true }),
    supabase
      .from('class_change_requests')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('bug_reports')
      .select('*', { count: 'exact', head: true })
      .in('status', ['pending', 'reviewing']),
  ]);

  const cards = [
    { label: 'Students', value: studentCount ?? 0, href: '/admin/students', icon: Users },
    { label: 'Class Reps', value: crCount ?? 0, href: '/admin/crs', icon: UserCheck },
    { label: 'Classes', value: classCount ?? 0, href: '/admin/classes', icon: FolderKanban },
    {
      label: 'Pending Class Requests',
      value: pendingRequests ?? 0,
      href: '/admin/class-requests',
      icon: ArrowLeftRight,
    },
    { label: 'Open Bug Reports', value: openBugs ?? 0, href: '/admin/bugs', icon: Bug },
  ];

  const links = [
    { href: '/admin/students', title: 'Class-wise Student Management', icon: Users },
    { href: '/admin/crs', title: 'Class Representatives', icon: UserCheck },
    { href: '/admin/classes', title: 'Classes, Subjects & Semesters', icon: FolderKanban },
    { href: '/admin/class-requests', title: 'Class Change Requests', icon: ArrowLeftRight },
    { href: '/admin/assignments', title: 'All Assignments Oversight', icon: CheckSquare },
    { href: '/admin/bugs', title: 'Bug Reports', icon: Bug },
    { href: '/admin/logs', title: 'Activity Logs', icon: Activity },
    { href: '/admin/settings', title: 'Settings, CR Avatars & Memes', icon: Settings },
  ];

  return (
    <AppShell profile={profile}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Admin Overview</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Full platform control, CR permissions, class management, and audit logs.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.label}
                href={c.href}
                className="rounded-xl border border-brand-border bg-brand-surface p-4 hover:border-brand-accent transition-colors"
              >
                <Icon className="w-4 h-4 text-brand-accent mb-2" />
                <p className="text-xl font-semibold text-brand-text">{c.value}</p>
                <p className="text-xs text-brand-muted mt-0.5">{c.label}</p>
              </Link>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-xl border border-brand-border bg-brand-surface p-4 flex items-center gap-3 hover:border-brand-accent hover:bg-brand-sidebar/50 transition-colors"
              >
                <Icon className="w-4 h-4 text-brand-accent shrink-0" />
                <span className="text-sm font-medium text-brand-text">{l.title}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
