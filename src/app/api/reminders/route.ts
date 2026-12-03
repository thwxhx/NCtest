import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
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

    const body = await request.json();
    const { title, message, priority, target_type, recipient_ids, assignment_id, class_id } = body as {
      title: string;
      message: string;
      priority: 'Normal' | 'Important' | 'Urgent';
      target_type: 'entire_class' | 'selected_students';
      recipient_ids?: string[];
      assignment_id?: string | null;
      class_id?: string;
    };

    if (!title?.trim() || !message?.trim()) {
      return NextResponse.json({ error: 'Title and message are required.' }, { status: 400 });
    }

    const targetClassId = profile.role === 'admin' && class_id ? class_id : profile.class_id;
    if (!targetClassId) {
      return NextResponse.json({ error: 'Class is required.' }, { status: 400 });
    }

    if (profile.role === 'cr' && targetClassId !== profile.class_id) {
      return NextResponse.json({ error: 'CRs can only send reminders to their own class.' }, { status: 403 });
    }

    const admin = createAdminClient();
    let finalRecipientIds: string[] = [];

    if (target_type === 'selected_students') {
      const ids = Array.isArray(recipient_ids) ? recipient_ids : [];
      if (ids.length === 0) {
        return NextResponse.json({ error: 'Select at least one recipient.' }, { status: 400 });
      }
      const { data: students } = await admin
        .from('profiles')
        .select('id')
        .eq('class_id', targetClassId)
        .eq('account_status', 'active')
        .in('id', ids);
      finalRecipientIds = Array.from(new Set((students || []).map((s) => s.id)));
    } else {
      const { data: students } = await admin
        .from('profiles')
        .select('id')
        .eq('class_id', targetClassId)
        .eq('account_status', 'active');
      finalRecipientIds = (students || []).map((s) => s.id);
    }

    if (finalRecipientIds.length === 0) {
      return NextResponse.json({ error: 'No eligible recipients found.' }, { status: 400 });
    }

    const { error } = await admin.from('notifications').insert(
      finalRecipientIds.map((rid) => ({
        recipient_id: rid,
        sender_id: user.id,
        class_id: targetClassId,
        assignment_id: assignment_id || null,
        title: title.trim(),
        message: message.trim(),
        priority: priority || 'Normal',
        notification_type: 'cr_reminder',
      }))
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await admin.from('activity_logs').insert({
      actor_id: user.id,
      actor_email: profile.email,
      action: 'SEND_TARGETED_REMINDER',
      target_type: 'class',
      target_id: targetClassId,
      metadata: { title: title.trim(), recipient_count: finalRecipientIds.length },
    });

    return NextResponse.json({ success: true, recipient_count: finalRecipientIds.length });
  } catch (err) {
    console.error('POST /api/reminders error:', err);
    return NextResponse.json({ error: 'Failed to send reminders.' }, { status: 500 });
  }
}
