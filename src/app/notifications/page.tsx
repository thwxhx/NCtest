import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { NotificationsPageClient } from '@/components/student/NotificationsPageClient';
import type { NotificationItem } from '@/types/database';

export default async function NotificationsPage() {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <NotificationsPageClient
      profile={profile}
      initialNotifications={(data as NotificationItem[]) || []}
    />
  );
}
