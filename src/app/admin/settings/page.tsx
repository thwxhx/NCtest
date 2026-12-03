import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AdminSettingsClient } from '@/components/admin/AdminSettingsClient';
import type {
  ClassRecord,
  CrAvatar,
  MemeConfig,
  PlatformSettings,
  Profile,
} from '@/types/database';

export default async function AdminSettingsPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const [{ data: settings }, { data: classes }, { data: crs }, { data: avatars }, { data: memes }] =
    await Promise.all([
      supabase.from('platform_settings').select('*').eq('id', 1).single(),
      supabase.from('classes').select('*').order('class_name'),
      supabase.from('profiles').select('*').eq('role', 'cr').order('full_name'),
      supabase
        .from('cr_avatars')
        .select('*, cr:profiles!cr_avatars_cr_id_fkey(*), classes(*)')
        .order('updated_at', { ascending: false }),
      supabase.from('meme_configs').select('*').order('sort_order', { ascending: true }),
    ]);

  return (
    <AdminSettingsClient
      profile={profile}
      initialSettings={settings as PlatformSettings}
      classes={(classes as ClassRecord[]) || []}
      crs={(crs as Profile[]) || []}
      initialAvatars={(avatars as CrAvatar[]) || []}
      initialMemes={(memes as MemeConfig[]) || []}
    />
  );
}
