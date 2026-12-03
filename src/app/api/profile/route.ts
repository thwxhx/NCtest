import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateRollNumber } from '@/lib/validation';

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    // Reject any attempt to modify restricted fields
    if ('role' in body || 'class_id' in body || 'email' in body || 'account_status' in body) {
      return NextResponse.json(
        { error: 'Only administrators can modify class, email, role, or account status.' },
        { status: 403 }
      );
    }

    const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
    if (fullName.length < 2 || fullName.length > 100) {
      return NextResponse.json(
        { error: 'Full name must be between 2 and 100 characters.' },
        { status: 400 }
      );
    }

    const rollCheck = validateRollNumber(typeof body.roll_number === 'string' ? body.roll_number : '');
    if (!rollCheck.valid) {
      return NextResponse.json({ error: rollCheck.error }, { status: 400 });
    }

    const { data: currentProfile } = await supabase
      .from('profiles')
      .select('id, class_id')
      .eq('id', user.id)
      .single();

    if (!currentProfile) {
      return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
    }

    // Check uniqueness of roll_number within the student's class
    if (currentProfile.class_id) {
      const admin = createAdminClient();
      const { data: duplicate } = await admin
        .from('profiles')
        .select('id')
        .eq('class_id', currentProfile.class_id)
        .eq('roll_number', rollCheck.value)
        .neq('id', user.id)
        .maybeSingle();

      if (duplicate) {
        return NextResponse.json(
          { error: `Roll number ${rollCheck.value} is already taken in your class.` },
          { status: 409 }
        );
      }
    }

    const { data: updated, error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName,
        roll_number: rollCheck.value,
      })
      .eq('id', user.id)
      .select('*, classes(*)')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ profile: updated });
  } catch (err) {
    console.error('PATCH /api/profile error:', err);
    return NextResponse.json({ error: 'Failed to update profile.' }, { status: 500 });
  }
}
