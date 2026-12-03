'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GraduationCap, ArrowRight } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button, ConfirmDialog } from '@/components/ui/Primitives';
import type { Profile } from '@/types/database';

interface CrSemesterClientProps {
  profile: Profile;
  studentCount: number;
}

export function CrSemesterClient({ profile, studentCount }: CrSemesterClientProps) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const cls = profile.classes;
  const currentSem = cls?.semester ?? 1;
  const nextSem = currentSem + 1;
  const nextClassName = cls
    ? cls.next_class_name ||
      (cls.class_name.includes(String(currentSem))
        ? cls.class_name.replace(String(currentSem), String(nextSem))
        : `${cls.class_name}-S${nextSem}`)
    : 'Next Semester';

  const handlePromote = async () => {
    if (!cls) return;
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/cr/semester-promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_id: cls.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'err', text: data.error || 'Promotion failed.' });
        setConfirmOpen(false);
        return;
      }
      setConfirmOpen(false);
      setMessage({
        type: 'ok',
        text: `Promoted ${data.result.from_class} to ${data.result.to_class} (${data.result.affected_students} students updated).`,
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell profile={profile}>
      <div className="space-y-5 max-w-2xl">
        <div>
          <h1 className="text-xl font-semibold text-brand-text flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-brand-accent" />
            Semester Management
          </h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Promote your class to the next semester while preserving all previous-semester records.
          </p>
        </div>

        {!cls ? (
          <div className="rounded-xl border border-brand-border bg-brand-surface p-6 text-sm text-brand-muted">
            You are not assigned to a class.
          </div>
        ) : (
          <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-brand-muted">Current Class</p>
                <p className="font-semibold text-brand-text mt-0.5">{cls.class_name}</p>
              </div>
              <div>
                <p className="text-xs text-brand-muted">Current Semester</p>
                <p className="font-semibold text-brand-text mt-0.5">Semester {currentSem}</p>
              </div>
              <div>
                <p className="text-xs text-brand-muted">Next Semester Class</p>
                <p className="font-semibold text-brand-accent mt-0.5">
                  {nextClassName} (Semester {nextSem})
                </p>
              </div>
              <div>
                <p className="text-xs text-brand-muted">Students Affected</p>
                <p className="font-semibold text-brand-text mt-0.5">{studentCount}</p>
              </div>
            </div>

            {message && (
              <p
                className={`text-xs px-3 py-2 rounded-lg border ${
                  message.type === 'ok'
                    ? 'text-brand-success bg-emerald-500/10 border-emerald-500/20'
                    : 'text-brand-danger bg-red-500/10 border-red-500/20'
                }`}
              >
                {message.text}
              </p>
            )}

            <Button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={studentCount === 0 || currentSem >= 12}
            >
              Promote Class to Next Semester
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Semester Promotion"
        message={`You're about to promote ${cls?.class_name} (Semester ${currentSem}) to ${nextClassName} (Semester ${nextSem}). This will update the semester and class association for all ${studentCount} students currently belonging to ${cls?.class_name}. Previous semester assignments and notes will remain preserved in Academic History.`}
        confirmLabel="Confirm Promotion"
        cancelLabel="Cancel"
        loading={loading}
        onConfirm={handlePromote}
        onCancel={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}
