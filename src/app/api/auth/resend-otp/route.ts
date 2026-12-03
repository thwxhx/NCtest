import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { validateCollegeEmail } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email } = body as { email: string };

    const emailCheck = validateCollegeEmail(email || '');
    if (!emailCheck.valid) {
      return NextResponse.json({ error: emailCheck.error }, { status: 400 });
    }

    const supabase = await createClient();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: emailCheck.normalizedEmail,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 429 });
    }

    return NextResponse.json({
      success: true,
      message: 'A new 6-digit OTP has been sent to your email.',
    });
  } catch (err) {
    console.error('resend-otp error:', err);
    return NextResponse.json({ error: 'Failed to resend OTP.' }, { status: 500 });
  }
}
