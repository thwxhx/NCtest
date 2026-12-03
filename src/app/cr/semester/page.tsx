import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { CrSemesterClient } from '@/components/cr/CrSemesterClient';

export default async function CrSemesterPage() {
  const profile = await requireProfile(['cr', 'admin']);
  const supabase = await createClient();

  const { count } = profile.class_id
    ? await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('class_id', profile.class_id)
    : { count: 0 };

  return <CrSemesterClient profile={profile} studentCount={count ?? 0} />;
}
