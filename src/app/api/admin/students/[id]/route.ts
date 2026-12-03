import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateRollNumber } from '@/lib/validation';

export async function PATCH(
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
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const admin = createAdminClient();

    const { data: existing } = await admin
      .from('profiles')
      .select('*')
      .eq('id', id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    if (typeof body.full_name === 'string' && body.full_name.trim()) {
      updates.full_name = body.full_name.trim();
    }
    if (typeof body.roll_number === 'string') {
      const rc = validateRollNumber(body.roll_number);
      if (!rc.valid) return NextResponse.json({ error: rc.error }, { status: 400 });
      updates.roll_number = rc.value;
    }
    if (body.account_status) {
      updates.account_status = body.account_status;
    }
    if (body.class_id && body.class_id !== existing.class_id) {
      updates.class_id = body.class_id;
      const { data: newCls } = await admin
        .from('classes')
        .select('semester')
        .eq('id', body.class_id)
        .single();

      await admin
        .from('class_membership_history')
        .update({ left_at: new Date().toISOString() })
        .eq('student_id', id)
        .is('left_at', null);

      await admin.from('class_membership_history').insert({
        student_id: id,
        class_id: body.class_id,
        semester: newCls?.semester || 1,
        change_reason: 'admin_move',
      });
    }

    const { data: updated, error } = await admin
      .from('profiles')
      .update(updates)
      .eq('id', id)
      .select('*, classes(*)')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin.from('activity_logs').insert({
      actor_id: user.id,
      actor_email: actor.email,
      action: 'ADMIN_UPDATE_STUDENT',
      target_type: 'profile',
      target_id: id,
      metadata: updates,
    });

    return NextResponse.json({ student: updated });
  } catch (err) {
    console.error('PATCH /api/admin/students/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update student.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (user.id === id) {
      return NextResponse.json({ error: 'Admins cannot delete their own account.' }, { status: 400 });
    }

    const { data: actor } = await supabase
      .from('profiles')
      .select('email, role')
      .eq('id', user.id)
      .single();

    if (!actor || actor.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();
    const { data: target } = await admin
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', id)
      .single();

    if (!target) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }
    if (target.role === 'admin') {
      return NextResponse.json({ error: 'Cannot delete another admin account.' }, { status: 403 });
    }

    // Record audit log BEFORE deleting auth user (preserves audit trail)
    await admin.from('activity_logs').insert({
      actor_id: user.id,
      actor_email: actor.email,
      action: 'DELETE_STUDENT_ACCOUNT',
      target_type: 'profile',
      target_id: id,
      metadata: { deleted_email: target.email, deleted_name: target.full_name },
    });

    // Securely delete user from Supabase Auth (cascades profile & dependent records)
    const { error: deleteErr } = await admin.auth.admin.deleteUser(id);
    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/admin/students/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete student account.' }, { status: 500 });
  }
}
