import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: assignmentId } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let force = false;
    try {
      const body = await request.json();
      force = Boolean(body?.force);
    } catch {
      force = false;
    }

    const { data, error } = await supabase.rpc('toggle_assignment_completion', {
      p_assignment_id: assignmentId,
      p_force: force,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error('toggle assignment error:', err);
    return NextResponse.json({ error: 'Failed to update assignment status.' }, { status: 500 });
  }
}
