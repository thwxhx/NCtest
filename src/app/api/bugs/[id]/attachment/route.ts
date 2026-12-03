import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(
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

    const { data: actor } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const admin = createAdminClient();
    const { data: report } = await admin
      .from('bug_reports')
      .select('student_id, attachment_path')
      .eq('id', id)
      .single();

    if (!report || !report.attachment_path) {
      return NextResponse.json({ error: 'Attachment not found.' }, { status: 404 });
    }

    if (actor?.role !== 'admin' && report.student_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { data: signed, error } = await admin.storage
      .from('bug-attachments')
      .createSignedUrl(report.attachment_path, 120);

    if (error || !signed) {
      return NextResponse.json({ error: 'Could not generate signed URL.' }, { status: 500 });
    }

    return NextResponse.json({ url: signed.signedUrl });
  } catch (err) {
    console.error('GET /api/bugs/[id]/attachment error:', err);
    return NextResponse.json({ error: 'Failed to load attachment.' }, { status: 500 });
  }
}
