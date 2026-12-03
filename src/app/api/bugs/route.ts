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
      .select('id, full_name, email')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
    }

    const formData = await request.formData();
    const title = String(formData.get('title') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const file = formData.get('attachment') as File | null;

    if (!title || !description) {
      return NextResponse.json(
        { error: 'Bug title and description are required.' },
        { status: 400 }
      );
    }

    let attachmentPath: string | null = null;
    if (file && file.size > 0) {
      const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json(
          { error: 'Only PNG, JPEG, or WebP screenshots are allowed.' },
          { status: 400 }
        );
      }
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Screenshot must be 5 MB or smaller.' },
          { status: 400 }
        );
      }

      const ext = file.name.split('.').pop() || 'png';
      const path = `${user.id}/${Date.now()}.${ext}`;
      const arrayBuffer = await file.arrayBuffer();

      const { error: uploadErr } = await supabase.storage
        .from('bug-attachments')
        .upload(path, arrayBuffer, { contentType: file.type, upsert: false });

      if (uploadErr) {
        return NextResponse.json({ error: 'Attachment upload failed: ' + uploadErr.message }, { status: 400 });
      }
      attachmentPath = path;
    }

    const { data: report, error } = await supabase
      .from('bug_reports')
      .insert({
        student_id: user.id,
        title,
        description,
        attachment_path: attachmentPath,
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
          title: `Bug Report: ${title}`,
          message: `Submitted by ${profile.full_name} (${profile.email}).`,
          priority: 'Normal',
          notification_type: 'bug_report',
        }))
      );
    }

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error('POST /api/bugs error:', err);
    return NextResponse.json({ error: 'Failed to submit bug report.' }, { status: 500 });
  }
}
