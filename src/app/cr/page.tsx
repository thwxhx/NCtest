import React from 'react';
import Link from 'next/link';
import { PlusCircle, BarChart3, Send, BookOpen, GraduationCap } from 'lucide-react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/AppShell';

export default async function CrOverviewPage() {
  const profile = await requireProfile(['cr', 'admin']);
  const supabase = await createClient();
  const currentSem = profile.classes?.semester ?? 1;

  const [{ count: studentCount }, { count: assignmentCount }, { count: noteCount }] =
    await Promise.all([
      profile.class_id
        ? supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .eq('class_id', profile.class_id)
            .eq('account_status', 'active')
        : Promise.resolve({ count: 0 }),
      profile.class_id
        ? supabase
            .from('assignments')
            .select('*', { count: 'exact', head: true })
            .eq('class_id', profile.class_id)
            .eq('semester', currentSem)
        : Promise.resolve({ count: 0 }),
      profile.class_id
        ? supabase
            .from('class_notes')
            .select('*', { count: 'exact', head: true })
            .eq('class_id', profile.class_id)
            .eq('semester', currentSem)
        : Promise.resolve({ count: 0 }),
    ]);

  const actions = [
    {
      href: '/cr/assignments',
      title: 'Manage & Create Assignments',
      desc: 'Publish to entire class or selected roll ranges',
      icon: PlusCircle,
    },
    {
      href: '/cr/progress',
      title: 'Class Progress',
      desc: 'Track completed, pending, and overdue counts',
      icon: BarChart3,
    },
    {
      href: '/cr/reminders',
      title: 'Send Reminders',
      desc: 'Notify entire class or specific students',
      icon: Send,
    },
    {
      href: '/cr/notes',
      title: 'Manage Subject Notes',
      desc: 'Organize modules and Google Drive links',
      icon: BookOpen,
    },
    {
      href: '/cr/semester',
      title: 'Semester Management',
      desc: 'Promote class to next semester',
      icon: GraduationCap,
    },
  ];

  return (
    <AppShell profile={profile}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Class Representative Overview</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            {profile.classes
              ? `${profile.classes.class_name} · Semester ${profile.classes.semester}`
              : 'Manage your class academic activities'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-brand-border bg-brand-surface p-4">
            <p className="text-2xl font-semibold text-brand-text">{studentCount ?? 0}</p>
            <p className="text-xs text-brand-muted mt-1">Active Students</p>
          </div>
          <div className="rounded-xl border border-brand-border bg-brand-surface p-4">
            <p className="text-2xl font-semibold text-brand-text">{assignmentCount ?? 0}</p>
            <p className="text-xs text-brand-muted mt-1">Semester Assignments</p>
          </div>
          <div className="rounded-xl border border-brand-border bg-brand-surface p-4">
            <p className="text-2xl font-semibold text-brand-text">{noteCount ?? 0}</p>
            <p className="text-xs text-brand-muted mt-1">Uploaded Notes</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {actions.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.href}
                href={act.href}
                className="rounded-xl border border-brand-border bg-brand-surface p-5 hover:border-brand-accent hover:bg-brand-sidebar/50 transition-colors"
              >
                <Icon className="w-5 h-5 text-brand-accent mb-3" />
                <h2 className="text-sm font-semibold text-brand-text">{act.title}</h2>
                <p className="text-xs text-brand-muted mt-1">{act.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
