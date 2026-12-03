'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/ThemeProvider';
import { validateCollegeEmail, validateRollNumber } from '@/lib/validation';
import { Button } from '@/components/ui/Primitives';
import type { ClassRecord } from '@/types/database';

export default function SignupPage() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();

  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [allowedDomain, setAllowedDomain] = useState('mace.ac.in');
  const [admissionRegex, setAdmissionRegex] = useState('^[a-z0-9]{4,20}$');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [classId, setClassId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const loadMeta = async () => {
      const supabase = createClient();
      const [{ data: cls }, { data: settings }] = await Promise.all([
        supabase.from('classes').select('*').eq('is_active', true).order('class_name'),
        supabase
          .from('platform_settings')
          .select('allowed_email_domain, admission_number_regex')
          .eq('id', 1)
          .single(),
      ]);
      if (cls) {
        setClasses(cls as ClassRecord[]);
        if (cls.length > 0) setClassId(cls[0].id);
      }
      if (settings) {
        setAllowedDomain(settings.allowed_email_domain);
        setAdmissionRegex(settings.admission_number_regex);
      }
    };
    loadMeta();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const emailCheck = validateCollegeEmail(email, allowedDomain, admissionRegex);
    if (!emailCheck.valid) {
      setError(emailCheck.error || 'Invalid college email.');
      return;
    }

    const rollCheck = validateRollNumber(rollNumber);
    if (!rollCheck.valid) {
      setError(rollCheck.error || 'Invalid roll number.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email: emailCheck.normalizedEmail,
          password,
          classId,
          rollNumber: rollCheck.value,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to send OTP.');
        return;
      }
      setOtpSent(true);
      setCooldown(60);
      setInfo(data.message || 'Enter the 6-digit code sent to your college email.');
    } catch {
      setError('Network error while sending OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), token: otp.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'OTP verification failed.');
        return;
      }
      if (data.session) {
        router.push('/');
      } else {
        router.push('/login');
      }
      router.refresh();
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not resend OTP.');
        return;
      }
      setCooldown(60);
      setInfo('A new 6-digit verification code has been sent.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-sidebar/60 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-brand-surface border border-brand-border p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col items-center mb-6">
          <img
            src={resolvedTheme === 'dark' ? '/logo-dark.png' : '/logo-light.png'}
            alt="NotCooked"
            className="h-14 w-auto object-contain mb-2"
          />
          <p className="text-sm text-brand-muted">
            Create your student account (@{allowedDomain})
          </p>
        </div>

        <form onSubmit={handleSendOtp} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Full Name</label>
            <input
              type="text"
              required
              disabled={otpSent}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aryan Sharma"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">College Email</label>
            <input
              type="email"
              required
              disabled={otpSent}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={`b26co152@${allowedDomain}`}
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Class</label>
              <select
                required
                disabled={otpSent}
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.class_name} (Sem {c.semester})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Roll Number</label>
              <input
                type="text"
                required
                disabled={otpSent}
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 24"
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Password</label>
              <input
                type="password"
                required
                disabled={otpSent}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 chars"
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Confirm Password
              </label>
              <input
                type="password"
                required
                disabled={otpSent}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat"
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
              />
            </div>
          </div>

          {!otpSent && (
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </Button>
          )}
        </form>

        {otpSent && (
          <form
            onSubmit={handleVerifyOtp}
            className="mt-5 pt-5 border-t border-brand-border space-y-3"
          >
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Enter 6-Digit Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full px-3 py-2 text-center tracking-[0.35em] font-mono text-base rounded-lg bg-brand-input border border-brand-border text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading || otp.length !== 6}>
              {loading ? 'Verifying...' : 'Verify & Create Account'}
            </Button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={handleResend}
                disabled={cooldown > 0 || loading}
                className="text-brand-accent hover:underline disabled:text-brand-muted disabled:no-underline"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtp('');
                }}
                className="text-brand-muted hover:text-brand-text"
              >
                Edit details
              </button>
            </div>
          </form>
        )}

        {info && (
          <p className="mt-3 text-xs text-brand-success bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
            {info}
          </p>
        )}
        {error && (
          <p className="mt-3 text-xs text-brand-danger bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <p className="text-xs text-brand-muted text-center mt-5">
          Already have an account?{' '}
          <Link href="/login" className="text-brand-accent font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
