import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateCollegeEmail, validateRollNumber } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fullName, email, password, classId, rollNumber } = body as {
      fullName: string;
      email: string;
      password: string;
      classId: string;
      rollNumber: string;
    };

    if (!fullName || fullName.trim().length < 2) {
      return NextResponse.json({ error: 'Full name is required.' }, { status: 400 });
    }
    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }
    if (!classId) {
      return NextResponse.json({ error: 'Please select your class.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: settings } = await admin
      .from('platform_settings')
      .select('allowed_email_domain, admission_number_regex')
      .eq('id', 1)
      .single();

    const emailCheck = validateCollegeEmail(
      email || '',
      settings?.allowed_email_domain,
      settings?.admission_number_regex
    );
    if (!emailCheck.valid) {
      return NextResponse.json({ error: emailCheck.error }, { status: 400 });
    }

    const rollCheck = validateRollNumber(rollNumber || '');
    if (!rollCheck.valid) {
      return NextResponse.json({ error: rollCheck.error }, { status: 400 });
    }

    // Check duplicate email in profiles
    const { data: existingEmail } = await admin
      .from('profiles')
      .select('id')
      .eq('email', emailCheck.normalizedEmail)
      .maybeSingle();

    if (existingEmail) {
      return NextResponse.json(
        { error: 'An account with this college email already exists.' },
        { status: 409 }
      );
    }

    // Check duplicate roll number within the selected class
    const { data: existingRoll } = await admin
      .from('profiles')
      .select('id')
      .eq('class_id', classId)
      .eq('roll_number', rollCheck.value)
      .maybeSingle();

    if (existingRoll) {
      return NextResponse.json(
        { error: `Roll number ${rollCheck.value} is already registered in this class.` },
        { status: 409 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: emailCheck.normalizedEmail,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          class_id: classId,
          roll_number: rollCheck.value,
        },
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      email: emailCheck.normalizedEmail,
      userId: data.user?.id,
      message: 'A 6-digit verification code has been sent to your college email.',
    });
  } catch (err) {
    console.error('send-otp error:', err);
    return NextResponse.json({ error: 'Failed to send verification OTP.' }, { status: 500 });
  }
}
