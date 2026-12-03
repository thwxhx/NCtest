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
      .select('id, full_name, email, class_id')
      .eq('id', user.id)
      .single();

    if (!profile || !profile.class_id) {
      return NextResponse.json({ error: 'Current class not found.' }, { status: 400 });
    }

    const body = await request.json();
    const { requested_class_id, reason } = body as {
      requested_class_id: string;
      reason?: string;
    };

    if (!requested_class_id || requested_class_id === profile.class_id) {
      return NextResponse.json(
        { error: 'Please select a different class to transfer to.' },
        { status: 400 }
      );
    }

    // Prevent duplicate pending requests
    const { data: existingPending } = await supabase
      .from('class_change_requests')
      .select('id')
      .eq('student_id', user.id)
      .eq('status', 'pending')
      .maybeSingle();

    if (existingPending) {
      return NextResponse.json(
        { error: 'You already have a pending class change request.' },
        { status: 409 }
      );
    }

    const { data: created, error } = await supabase
      .from('class_change_requests')
      .insert({
        student_id: user.id,
        current_class_id: profile.class_id,
        requested_class_id,
        reason: reason?.trim() || null,
        status: 'pending',
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Notify admins
    const admin = createAdminClient();
    const { data: admins } = await admin
      .from('profiles')
      .select('id')
      .eq('role', 'admin')
      .eq('account_status', 'active');

    if (admins && admins.length > 0) {
      await admin.from('notifications').insert(
        admins.map((a) => ({
          recipient_id: a.id,
          sender_id: user.id,
          title: 'New Class Change Request',
          message: `${profile.full_name} (${profile.email}) requested a class change.`,
          priority: 'Important',
          notification_type: 'class_change_request',
        }))
      );
    }

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    console.error('POST /api/class-change-requests error:', err);
    return NextResponse.json({ error: 'Failed to submit request.' }, { status: 500 });
  }
}
