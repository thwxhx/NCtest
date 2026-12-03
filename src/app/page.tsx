import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { StudentDashboardClient } from '@/components/student/StudentDashboardClient';
import type {
  Assignment,
  AssignmentProgress,
  MemeConfig,
  NotificationItem,
  PlatformSettings,
} from '@/types/database';

export default async function HomePage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const currentSemester = profile.classes?.semester ?? 1;

  const [{ data: rawAssignments }, { data: progressRows }, { data: notifs }, { data: settings }, { data: memes }] =
    await Promise.all([
      profile.class_id
        ? supabase
            .from('assignments')
            .select('*, subjects(*), classes(*)')
            .eq('class_id', profile.class_id)
            .eq('semester', currentSemester)
            .order('due_date', { ascending: true })
        : Promise.resolve({ data: [] }),
      supabase.from('assignment_progress').select('*').eq('student_id', profile.id),
      supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(6),
      supabase.from('platform_settings').select('*').eq('id', 1).single(),
      supabase.from('meme_configs').select('*').order('sort_order', { ascending: true }),
    ]);

  const progressMap = new Map<string, AssignmentProgress>();
  (progressRows as AssignmentProgress[] | null)?.forEach((p) =>
    progressMap.set(p.assignment_id, p)
  );

  const assignments: Assignment[] = ((rawAssignments as Assignment[]) || []).map((a) => ({
    ...a,
    progress: progressMap.get(a.id) || null,
  }));

  return (
    <StudentDashboardClient
      profile={profile}
      initialAssignments={assignments}
      initialNotifications={(notifs as NotificationItem[]) || []}
      settings={(settings as PlatformSettings) || null}
      memeConfigs={(memes as MemeConfig[]) || []}
    />
  );
}
