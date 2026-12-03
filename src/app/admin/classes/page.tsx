import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AdminClassesClient } from '@/components/admin/AdminClassesClient';
import type { ClassRecord, SemesterPromotion, Subject } from '@/types/database';

export default async function AdminClassesPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const [{ data: classes }, { data: subjects }, { data: promotions }] = await Promise.all([
    supabase.from('classes').select('*').order('class_name'),
    supabase.from('subjects').select('*').order('subject_name'),
    supabase
      .from('semester_promotions')
      .select(
        '*, from_class:classes!semester_promotions_from_class_id_fkey(*), to_class:classes!semester_promotions_to_class_id_fkey(*), initiator:profiles!semester_promotions_initiated_by_fkey(*)'
      )
      .order('created_at', { ascending: false }),
  ]);

  return (
    <AdminClassesClient
      profile={profile}
      initialClasses={(classes as ClassRecord[]) || []}
      initialSubjects={(subjects as Subject[]) || []}
      initialPromotions={(promotions as SemesterPromotion[]) || []}
    />
  );
}
