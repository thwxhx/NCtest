import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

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

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: actor } = await supabase
      .from('profiles')
      .select('id, email, role')
      .eq('id', user.id)
      .single();

    if (!actor) {
      return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
    }

    const body = await request.json();
    const { action, admin_response } = body as {
      action: 'cancel' | 'approve' | 'reject';
      admin_response?: string;
    };

    const admin = createAdminClient();
    const { data: reqRecord } = await admin
      .from('class_change_requests')
      .select('*')
      .eq('id', id)
      .single();

    if (!reqRecord) {
      return NextResponse.json({ error: 'Request not found.' }, { status: 404 });
    }

    if (reqRecord.status !== 'pending') {
      return NextResponse.json({ error: 'Only pending requests can be modified.' }, { status: 400 });
    }

    if (action === 'cancel') {
      if (reqRecord.student_id !== user.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const { data: updated, error } = await admin
        .from('class_change_requests')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ request: updated });
    }

    if (actor.role !== 'admin') {
      return NextResponse.json({ error: 'Only admins can approve or reject requests.' }, { status: 403 });
    }

    if (action === 'approve') {
      const { data: targetClass } = await admin
        .from('classes')
        .select('id, class_name, semester')
        .eq('id', reqRecord.requested_class_id)
        .single();

      if (!targetClass) {
        return NextResponse.json({ error: 'Requested class not found.' }, { status: 404 });
      }

      // Close previous membership history
      await admin
        .from('class_membership_history')
        .update({ left_at: new Date().toISOString() })
        .eq('student_id', reqRecord.student_id)
        .is('left_at', null);

      // Update student class_id
      const { error: profErr } = await admin
        .from('profiles')
        .update({ class_id: reqRecord.requested_class_id })
        .eq('id', reqRecord.student_id);

      if (profErr) {
        return NextResponse.json(
          { error: 'Roll number conflict or update failure in target class: ' + profErr.message },
          { status: 409 }
        );
      }

      await admin.from('class_membership_history').insert({
        student_id: reqRecord.student_id,
        class_id: reqRecord.requested_class_id,
        semester: targetClass.semester,
        change_reason: 'class_change_approved',
      });

      const { data: updated } = await admin
        .from('class_change_requests')
        .update({
          status: 'approved',
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          admin_response: admin_response?.trim() || null,
        })
        .eq('id', id)
        .select('*')
        .single();

      await admin.from('notifications').insert({
        recipient_id: reqRecord.student_id,
        sender_id: user.id,
        class_id: reqRecord.requested_class_id,
        title: 'Class Change Approved',
        message: `Your class has been updated to ${targetClass.class_name}.${admin_response ? ` Note: ${admin_response}` : ''}`,
        priority: 'Important',
        notification_type: 'class_change_approved',
      });

      await admin.from('activity_logs').insert({
        actor_id: user.id,
        actor_email: actor.email,
        action: 'APPROVE_CLASS_CHANGE',
        target_type: 'profile',
        target_id: reqRecord.student_id,
        metadata: {
          old_class_id: reqRecord.current_class_id,
          new_class_id: reqRecord.requested_class_id,
        },
      });

      return NextResponse.json({ request: updated });
    }

    if (action === 'reject') {
      const { data: updated } = await admin
        .from('class_change_requests')
        .update({
          status: 'rejected',
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          admin_response: admin_response?.trim() || null,
        })
        .eq('id', id)
        .select('*')
        .single();

      await admin.from('notifications').insert({
        recipient_id: reqRecord.student_id,
        sender_id: user.id,
        title: 'Class Change Request Rejected',
        message: admin_response?.trim()
          ? `Your class change request was rejected: ${admin_response.trim()}`
          : 'Your class change request was rejected by the administrator.',
        priority: 'Normal',
        notification_type: 'class_change_rejected',
      });

      return NextResponse.json({ request: updated });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (err) {
    console.error('PATCH /api/class-change-requests/[id] error:', err);
    return NextResponse.json({ error: 'Failed to process request.' }, { status: 500 });
  }
}
