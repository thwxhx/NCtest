import React from 'react';
import Link from 'next/link';

export default function PendingApprovalPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-sidebar/60 px-4">
      <div className="max-w-md w-full rounded-2xl bg-brand-surface border border-brand-border p-8 text-center space-y-4">
        <img src="/logo-light.png" alt="NotCooked" className="h-12 mx-auto object-contain" />
        <h1 className="text-lg font-semibold text-brand-text">Account Pending Approval</h1>
        <p className="text-sm text-brand-muted leading-relaxed">
          Your college email has been verified. An administrator needs to approve your
          registration before you can access your class dashboard.
        </p>
        <Link
          href="/login"
          className="inline-block text-sm font-medium text-brand-accent hover:underline"
        >
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
