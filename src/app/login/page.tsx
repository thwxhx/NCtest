'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/ThemeProvider';
import { Button } from '@/components/ui/Primitives';

export default function LoginPage() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setError('An unexpected error occurred.');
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
            Sign in to your academic workspace
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              College Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="b26co152@mace.ac.in"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
            />
          </div>

          {error && (
            <p className="text-xs text-brand-danger bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="text-xs text-brand-muted text-center mt-5">
          New to NotCooked?{' '}
          <Link href="/signup" className="text-brand-accent font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
