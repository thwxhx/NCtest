import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: actor } = await supabase
      .from('profiles')
      .select('email, role')
      .eq('id', user.id)
      .single();

    if (!actor || actor.role !== 'admin') {
      return NextResponse.json({ error: 'Only admins can grant or revoke CR access.' }, { status: 403 });
    }

    const body = await request.json();
    const { role } = body as { role: 'student' | 'cr' };

    if (role !== 'student' && role !== 'cr') {
      return NextResponse.json({ error: 'Role must be student or cr.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: updated, error } = await admin
      .from('profiles')
      .update({ role })
      .eq('id', id)
      .neq('role', 'admin')
      .select('*, classes(*)')
      .single();

    if (error || !updated) {
      return NextResponse.json({ error: error?.message || 'Update failed.' }, { status: 400 });
    }

    await admin.from('notifications').insert({
      recipient_id: id,
      sender_id: user.id,
      class_id: updated.class_id,
      title: role === 'cr' ? 'CR Permissions Granted' : 'CR Permissions Revoked',
      message:
        role === 'cr'
          ? 'You have been appointed as a Class Representative (CR) for your class.'
          : 'Your Class Representative (CR) permissions have been revoked.',
      priority: 'Important',
      notification_type: 'role_change',
    });

    await admin.from('activity_logs').insert({
      actor_id: user.id,
      actor_email: actor.email,
      action: role === 'cr' ? 'GRANT_CR_ACCESS' : 'REVOKE_CR_ACCESS',
      target_type: 'profile',
      target_id: id,
      metadata: { target_email: updated.email, new_role: role },
    });

    return NextResponse.json({ student: updated });
  } catch (err) {
    console.error('POST /api/admin/students/[id]/role error:', err);
    return NextResponse.json({ error: 'Failed to update role.' }, { status: 500 });
  }
}
