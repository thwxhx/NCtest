import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateOptionalHttpUrl } from '@/lib/validation';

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

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, email, role, class_id, account_status')
      .eq('id', user.id)
      .single();

    if (!profile || profile.account_status !== 'active' || (profile.role !== 'cr' && profile.role !== 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from('assignments')
      .select('*')
      .eq('id', id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    if (profile.role === 'cr' && existing.class_id !== profile.class_id) {
      return NextResponse.json({ error: 'CRs can only edit assignments in their own class.' }, { status: 403 });
    }

    const body = await request.json();
    const urlCheck = validateOptionalHttpUrl(body.attachment_url);
    if (!urlCheck.valid) {
      return NextResponse.json({ error: urlCheck.error }, { status: 400 });
    }

    const deadlineChanged = body.due_date && new Date(body.due_date).getTime() !== new Date(existing.due_date).getTime();

    const { data: updated, error } = await admin
      .from('assignments')
      .update({
        title: body.title?.trim() || existing.title,
        description: body.description !== undefined ? body.description?.trim() || null : existing.description,
        subject_id: body.subject_id !== undefined ? body.subject_id || null : existing.subject_id,
        category: body.category || existing.category,
        priority: body.priority || existing.priority,
        faculty_name: body.faculty_name !== undefined ? body.faculty_name?.trim() || null : existing.faculty_name,
        attachment_url: body.attachment_url !== undefined ? urlCheck.url : existing.attachment_url,
        due_date: body.due_date || existing.due_date,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error || !updated) {
      return NextResponse.json({ error: error?.message || 'Update failed.' }, { status: 400 });
    }

    if (deadlineChanged) {
      let recipientIds: string[] = [];
      if (updated.target_type === 'selected_students') {
        const { data: recs } = await admin
          .from('assignment_recipients')
          .select('student_id')
          .eq('assignment_id', id);
        recipientIds = (recs || []).map((r) => r.student_id);
      } else {
        const { data: studs } = await admin
          .from('profiles')
          .select('id')
          .eq('class_id', updated.class_id)
          .eq('account_status', 'active');
        recipientIds = (studs || []).map((s) => s.id);
      }

      if (recipientIds.length > 0) {
        await admin.from('notifications').insert(
          recipientIds.map((rid) => ({
            recipient_id: rid,
            sender_id: user.id,
            class_id: updated.class_id,
            assignment_id: updated.id,
            title: `Deadline updated: ${updated.title}`,
            message: `New deadline: ${new Date(updated.due_date).toLocaleString()}.`,
            priority: updated.priority,
            notification_type: 'deadline_updated',
          }))
        );
      }
    }

    return NextResponse.json({ assignment: updated });
  } catch (err) {
    console.error('PATCH /api/assignments/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update assignment.' }, { status: 500 });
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

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, email, role, class_id, account_status')
      .eq('id', user.id)
      .single();

    if (!profile || profile.account_status !== 'active' || (profile.role !== 'cr' && profile.role !== 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from('assignments')
      .select('id, title, class_id')
      .eq('id', id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    if (profile.role === 'cr' && existing.class_id !== profile.class_id) {
      return NextResponse.json({ error: 'CRs can only delete assignments in their own class.' }, { status: 403 });
    }

    const { error } = await admin.from('assignments').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await admin.from('activity_logs').insert({
      actor_id: user.id,
      actor_email: profile.email,
      action: 'DELETE_ASSIGNMENT',
      target_type: 'assignment',
      target_id: id,
      metadata: { title: existing.title },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/assignments/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete assignment.' }, { status: 500 });
  }
}
