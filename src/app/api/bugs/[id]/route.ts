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

    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: actor } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!actor || actor.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { status, admin_note } = body as { status?: string; admin_note?: string };

    const admin = createAdminClient();
    const { data: updated, error } = await admin
      .from('bug_reports')
      .update({
        ...(status ? { status } : {}),
        ...(admin_note !== undefined ? { admin_note: admin_note.trim() || null } : {}),
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json({ report: updated });
  } catch (err) {
    console.error('PATCH /api/bugs/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update bug report.' }, { status: 500 });
  }
}
