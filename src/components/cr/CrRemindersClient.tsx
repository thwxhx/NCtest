'use client';

import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Primitives';
import { RecipientSelector } from '@/components/shared/RecipientSelector';
import { PRIORITY_LEVELS } from '@/lib/constants';
import type { Assignment, Profile } from '@/types/database';

interface CrRemindersClientProps {
  profile: Profile;
  classStudents: Pick<Profile, 'id' | 'full_name' | 'roll_number' | 'email'>[];
  assignments: Pick<Assignment, 'id' | 'title'>[];
}

export function CrRemindersClient({
  profile,
  classStudents,
  assignments,
}: CrRemindersClientProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'Normal' | 'Important' | 'Urgent'>('Normal');
  const [assignmentId, setAssignmentId] = useState('');
  const [targetType, setTargetType] = useState<'entire_class' | 'selected_students'>('entire_class');
  const [recipientIds, setRecipientIds] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          message,
          priority,
          assignment_id: assignmentId || null,
          target_type: targetType,
          recipient_ids: recipientIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Failed to send reminder.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text: `Reminder sent to ${data.recipient_count} student${data.recipient_count === 1 ? '' : 's'}.`,
      });
      setTitle('');
      setMessage('');
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell profile={profile}>
      <div className="space-y-5 max-w-3xl">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Send Targeted Reminders</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Send in-app reminders to your entire class, specific students, or roll number ranges.
          </p>
        </div>

        <form
          onSubmit={handleSend}
          className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Notification Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Tutorial 2 Submission Reminder"
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Normal' | 'Important' | 'Urgent')}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              >
                {PRIORITY_LEVELS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Related Assignment (optional)
            </label>
            <select
              value={assignmentId}
              onChange={(e) => setAssignmentId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            >
              <option value="">None (general reminder)</option>
              {assignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Message</label>
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Your Engineering Mathematics Tutorial 2 is still pending. Please complete it before the deadline."
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>

          <RecipientSelector
            students={classStudents}
            targetType={targetType}
            onTargetTypeChange={setTargetType}
            selectedIds={recipientIds}
            onSelectedIdsChange={setRecipientIds}
          />

          {feedback && (
            <p
              className={`text-xs px-3 py-2 rounded-lg border ${
                feedback.type === 'ok'
                  ? 'text-brand-success bg-emerald-500/10 border-emerald-500/20'
                  : 'text-brand-danger bg-red-500/10 border-red-500/20'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={sending}>
              <Send className="w-4 h-4" />
              {sending ? 'Sending...' : 'Send Reminder'}
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
