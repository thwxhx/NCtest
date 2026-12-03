import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { validateCollegeEmail } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, token } = body as { email: string; token: string };

    const emailCheck = validateCollegeEmail(email || '');
    if (!emailCheck.valid) {
      return NextResponse.json({ error: emailCheck.error }, { status: 400 });
    }

    const cleanToken = (token || '').trim();
    if (!/^\d{6}$/.test(cleanToken)) {
      return NextResponse.json(
        { error: 'Please enter the 6-digit numeric OTP sent to your email.' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email: emailCheck.normalizedEmail,
      token: cleanToken,
      type: 'signup',
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('expired')) {
        return NextResponse.json(
          { error: 'This OTP has expired. Please request a new code.' },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: 'Invalid verification code. Please check and try again.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      session: Boolean(data.session),
      message: 'Account verified successfully.',
    });
  } catch (err) {
    console.error('verify-otp error:', err);
    return NextResponse.json({ error: 'Verification failed.' }, { status: 500 });
  }
}
