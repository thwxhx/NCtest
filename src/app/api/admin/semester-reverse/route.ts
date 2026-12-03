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

    const { promotion_id } = (await request.json()) as { promotion_id: string };
    if (!promotion_id) {
      return NextResponse.json({ error: 'Promotion ID is required.' }, { status: 400 });
    }

    const { data, error } = await supabase.rpc('reverse_semester_promotion', {
      p_promotion_id: promotion_id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, result: data });
  } catch (err) {
    console.error('POST /api/admin/semester-reverse error:', err);
    return NextResponse.json({ error: 'Failed to reverse promotion.' }, { status: 500 });
  }
}
