import React from 'react';
import { requireProfile } from '@/lib/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { AdminClassRequestsClient } from '@/components/admin/AdminClassRequestsClient';
import type { ClassChangeRequest } from '@/types/database';

export default async function AdminClassRequestsPage() {
  const profile = await requireProfile(['admin']);
  const supabase = await createClient();

  const { data } = await supabase
    .from('class_change_requests')
    .select(
      '*, student:profiles!class_change_requests_student_id_fkey(*), current_class:classes!class_change_requests_current_class_id_fkey(*), requested_class:classes!class_change_requests_requested_class_id_fkey(*)'
    )
    .order('created_at', { ascending: false });

  return (
    <AdminClassRequestsClient
      profile={profile}
      initialRequests={(data as ClassChangeRequest[]) || []}
    />
  );
}
