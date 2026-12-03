import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { class_id } = body as { class_id: string };

    if (!class_id) {
      return NextResponse.json({ error: 'Class ID is required.' }, { status: 400 });
    }

    const { data, error } = await supabase.rpc('promote_class_semester', {
      p_class_id: class_id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    return NextResponse.json({ success: true, result: data });
  } catch (err) {
    console.error('POST /api/cr/semester-promote error:', err);
    return NextResponse.json({ error: 'Semester promotion failed.' }, { status: 500 });
  }
}
