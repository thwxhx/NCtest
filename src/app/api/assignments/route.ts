import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateOptionalHttpUrl } from '@/lib/validation';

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

    if (!profile || profile.account_status !== 'active') {
      return NextResponse.json({ error: 'Account is not active.' }, { status: 403 });
    }

    if (profile.role !== 'cr' && profile.role !== 'admin') {
      return NextResponse.json({ error: 'Only CRs or Admins can create assignments.' }, { status: 403 });
    }

    const body = await request.json();
    const {
      title,
      description,
      subject_id,
      class_id: requestedClassId,
      category,
      priority,
      target_type,
      recipient_ids,
      assigned_at,
      due_date,
      faculty_name,
      attachment_url,
    } = body as {
      title: string;
      description?: string;
      subject_id?: string | null;
      class_id?: string;
      category: string;
      priority: string;
      target_type: 'entire_class' | 'selected_students';
      recipient_ids?: string[];
      assigned_at?: string;
      due_date: string;
      faculty_name?: string;
      attachment_url?: string;
    };

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Assignment title is required.' }, { status: 400 });
    }
    if (!due_date) {
      return NextResponse.json({ error: 'Submission deadline is required.' }, { status: 400 });
    }

    const urlCheck = validateOptionalHttpUrl(attachment_url);
    if (!urlCheck.valid) {
      return NextResponse.json({ error: urlCheck.error }, { status: 400 });
    }

    // CR can ONLY create assignments for their own authorized class
    const targetClassId =
      profile.role === 'admin' && requestedClassId ? requestedClassId : profile.class_id;

    if (!targetClassId) {
      return NextResponse.json({ error: 'Target class is required.' }, { status: 400 });
    }

    if (profile.role === 'cr' && targetClassId !== profile.class_id) {
      return NextResponse.json(
        { error: 'CRs can only create assignments for their own class.' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();

    // Fetch current semester of target class
    const { data: cls } = await admin
      .from('classes')
      .select('id, semester')
      .eq('id', targetClassId)
      .single();

    if (!cls) {
      return NextResponse.json({ error: 'Class not found.' }, { status: 404 });
    }

    // Validate selected students belong to targetClassId
    let uniqueRecipients: string[] = [];
    if (target_type === 'selected_students') {
      const rawIds = Array.isArray(recipient_ids) ? recipient_ids : [];
      if (rawIds.length === 0) {
        return NextResponse.json(
          { error: 'Please select at least one student for a targeted assignment.' },
          { status: 400 }
        );
      }

      const { data: validStudents } = await admin
        .from('profiles')
        .select('id')
        .eq('class_id', targetClassId)
        .eq('account_status', 'active')
        .in('id', rawIds);

      uniqueRecipients = Array.from(new Set((validStudents || []).map((s) => s.id)));
      if (uniqueRecipients.length === 0) {
        return NextResponse.json(
          { error: 'No valid students found in this class for the selected recipients.' },
          { status: 400 }
        );
      }
    }

    const { data: assignment, error: insertError } = await admin
      .from('assignments')
      .insert({
        title: title.trim(),
        description: description?.trim() || null,
        subject_id: subject_id || null,
        class_id: targetClassId,
        semester: cls.semester,
        category: category || 'Assignment',
        priority: priority || 'Normal',
        target_type: target_type || 'entire_class',
        assigned_by: user.id,
        faculty_name: faculty_name?.trim() || null,
        attachment_url: urlCheck.url,
        assigned_at: assigned_at || new Date().toISOString(),
        due_date,
      })
      .select('*')
      .single();

    if (insertError || !assignment) {
      return NextResponse.json(
        { error: insertError?.message || 'Failed to create assignment.' },
        { status: 400 }
      );
    }

    // Determine recipients for assignment_recipients & notifications
    let notifyIds: string[] = [];
    if (assignment.target_type === 'selected_students') {
      await admin.from('assignment_recipients').insert(
        uniqueRecipients.map((sid) => ({
          assignment_id: assignment.id,
          student_id: sid,
        }))
      );
      notifyIds = uniqueRecipients;
    } else {
      const { data: classStudents } = await admin
        .from('profiles')
        .select('id')
        .eq('class_id', targetClassId)
        .eq('account_status', 'active');
      notifyIds = (classStudents || []).map((s) => s.id);
    }

    if (notifyIds.length > 0) {
      await admin.from('notifications').insert(
        notifyIds.map((rid) => ({
          recipient_id: rid,
          sender_id: user.id,
          class_id: targetClassId,
          assignment_id: assignment.id,
          title: `New ${assignment.category}: ${assignment.title}`,
          message: `Due ${new Date(assignment.due_date).toLocaleDateString()}.`,
          priority: assignment.priority,
          notification_type: 'assignment_created',
        }))
      );
    }

    await admin.from('activity_logs').insert({
      actor_id: user.id,
      actor_email: profile.email,
      action: 'CREATE_ASSIGNMENT',
      target_type: 'assignment',
      target_id: assignment.id,
      metadata: {
        title: assignment.title,
        target_type: assignment.target_type,
        recipient_count: notifyIds.length,
      },
    });

    return NextResponse.json({ assignment }, { status: 201 });
  } catch (err) {
    console.error('POST /api/assignments error:', err);
    return NextResponse.json({ error: 'Failed to create assignment.' }, { status: 500 });
  }
}
