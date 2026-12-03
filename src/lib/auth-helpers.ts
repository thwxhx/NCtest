import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile, UserRole } from '@/types/database';

export async function getSessionProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*, classes(*)')
    .eq('id', user.id)
    .single();

  return (profile as Profile) || null;
}

export async function requireProfile(allowedRoles?: UserRole[]): Promise<Profile> {
  const profile = await getSessionProfile();

  if (!profile) {
    redirect('/login');
  }

  if (profile.account_status === 'pending') {
    redirect('/pending-approval');
  }

  if (profile.account_status === 'rejected' || profile.account_status === 'suspended') {
    redirect('/login?error=account_disabled');
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    redirect('/');
  }

  return profile;
}
