'use client';

import React, { useState } from 'react';
import { Bug, ExternalLink, MessageCircle, ArrowLeftRight, Sun, Moon, Monitor } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Modal } from '@/components/ui/Primitives';
import { useTheme } from '@/components/ThemeProvider';
import { DEFAULT_ADMIN_INSTAGRAM_URL } from '@/lib/constants';
import type { BugReport, ClassChangeRequest, ClassRecord, Profile } from '@/types/database';

interface ProfilePageClientProps {
  initialProfile: Profile;
  classes: ClassRecord[];
  initialRequests: ClassChangeRequest[];
  initialBugs: BugReport[];
  instagramUrl: string;
}

export function ProfilePageClient({
  initialProfile,
  classes,
  initialRequests,
  initialBugs,
  instagramUrl,
}: ProfilePageClientProps) {
  const { theme, setTheme } = useTheme();
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [fullName, setFullName] = useState(initialProfile.full_name);
  const [rollNumber, setRollNumber] = useState(initialProfile.roll_number);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Class change requests
  const [requests, setRequests] = useState<ClassChangeRequest[]>(initialRequests);
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [requestedClassId, setRequestedClassId] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [submittingChange, setSubmittingChange] = useState(false);
  const [changeError, setChangeError] = useState<string | null>(null);

  // Bug reports
  const [bugs, setBugs] = useState<BugReport[]>(initialBugs);
  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [bugTitle, setBugTitle] = useState('');
  const [bugDesc, setBugDesc] = useState('');
  const [bugFile, setBugFile] = useState<File | null>(null);
  const [submittingBug, setSubmittingBug] = useState(false);
  const [bugMsg, setBugMsg] = useState<string | null>(null);

  const hasPendingRequest = requests.some((r) => r.status === 'pending');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, roll_number: rollNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({ type: 'err', text: data.error || 'Update failed.' });
        return;
      }
      setProfile(data.profile);
      setProfileMsg({ type: 'ok', text: 'Profile updated successfully.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitClassChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingChange(true);
    setChangeError(null);
    try {
      const res = await fetch('/api/class-change-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requested_class_id: requestedClassId,
          reason: changeReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChangeError(data.error || 'Could not submit request.');
        return;
      }
      const targetCls = classes.find((c) => c.id === requestedClassId) || null;
      setRequests((prev) => [
        { ...data.request, requested_class: targetCls, current_class: profile.classes },
        ...prev,
      ]);
      setChangeModalOpen(false);
      setChangeReason('');
    } finally {
      setSubmittingChange(false);
    }
  };

  const handleCancelRequest = async (id: string) => {
    const res = await fetch(`/api/class-change-requests/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel' }),
    });
    if (res.ok) {
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'cancelled' } : r)));
    }
  };

  const handleSubmitBug = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingBug(true);
    setBugMsg(null);
    try {
      const fd = new FormData();
      fd.append('title', bugTitle);
      fd.append('description', bugDesc);
      if (bugFile) fd.append('attachment', bugFile);

      const res = await fetch('/api/bugs', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setBugMsg(data.error || 'Failed to submit bug report.');
        return;
      }
      setBugs((prev) => [data.report, ...prev]);
      setBugModalOpen(false);
      setBugTitle('');
      setBugDesc('');
      setBugFile(null);
    } finally {
      setSubmittingBug(false);
    }
  };

  const contactHref = instagramUrl || DEFAULT_ADMIN_INSTAGRAM_URL;

  return (
    <AppShell profile={profile}>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Profile, Settings & Help</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Manage your personal details, theme, class change requests, and support.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Personal Info */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-brand-text">Personal Information</h2>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Roll Number</label>
              <input
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-muted mb-1">
                College Email (read-only)
              </label>
              <input
                type="text"
                disabled
                value={profile.email}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-sidebar border border-brand-border text-brand-muted"
              />
            </div>
            {profileMsg && (
              <p
                className={`text-xs ${
                  profileMsg.type === 'ok' ? 'text-brand-success' : 'text-brand-danger'
                }`}
              >
                {profileMsg.text}
              </p>
            )}
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </Button>
          </form>

          {/* Class & Theme & Help */}
          <div className="space-y-5">
            <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
              <h2 className="text-sm font-semibold text-brand-text">Class & Semester</h2>
              <p className="text-sm text-brand-text font-medium">
                {profile.classes
                  ? `${profile.classes.class_name} · Semester ${profile.classes.semester} (${profile.classes.department})`
                  : 'Not assigned to a class'}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={hasPendingRequest}
                onClick={() => {
                  const other = classes.find((c) => c.id !== profile.class_id);
                  if (other) setRequestedClassId(other.id);
                  setChangeModalOpen(true);
                }}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                {hasPendingRequest ? 'Class Change Pending' : 'Request Class Change'}
              </Button>
            </div>

            <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
              <h2 className="text-sm font-semibold text-brand-text">Appearance</h2>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'light', label: 'Light', icon: Sun },
                    { id: 'dark', label: 'Dark', icon: Moon },
                    { id: 'system', label: 'System', icon: Monitor },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTheme(item.id)}
                      className={`flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-medium ${
                        theme === item.id
                          ? 'bg-brand-nav-active border-brand-accent text-brand-accent'
                          : 'bg-brand-input border-brand-border text-brand-muted'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
              <h2 className="text-sm font-semibold text-brand-text">Help & Support</h2>
              <div className="flex flex-wrap gap-2.5">
                <a
                  href={contactHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-brand-border bg-brand-sidebar text-xs font-medium text-brand-text hover:border-brand-accent"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-brand-accent" />
                  Contact Admin (Instagram)
                  <ExternalLink className="w-3 h-3 text-brand-muted" />
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setBugModalOpen(true)}
                >
                  <Bug className="w-3.5 h-3.5 text-brand-danger" />
                  Report a Bug
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Class Change Request History */}
        {requests.length > 0 && (
          <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold text-brand-text">Your Class Change Requests</h2>
            <div className="divide-y divide-brand-border">
              {requests.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-brand-text">
                      {r.current_class?.class_name || 'Current'} →{' '}
                      {r.requested_class?.class_name || 'Requested'}
                    </p>
                    {r.reason && <p className="text-xs text-brand-muted">{r.reason}</p>}
                    {r.admin_response && (
                      <p className="text-xs text-brand-accent mt-0.5">Admin: {r.admin_response}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={
                        r.status === 'approved'
                          ? 'success'
                          : r.status === 'rejected'
                          ? 'danger'
                          : r.status === 'pending'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {r.status}
                    </Badge>
                    {r.status === 'pending' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleCancelRequest(r.id)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Submitted Bug Reports */}
        {bugs.length > 0 && (
          <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold text-brand-text">Your Submitted Bug Reports</h2>
            <div className="divide-y divide-brand-border">
              {bugs.map((b) => (
                <div key={b.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-brand-text">{b.title}</p>
                    <p className="text-xs text-brand-muted mt-0.5">{b.description}</p>
                    {b.admin_note && (
                      <p className="text-xs text-brand-accent mt-1">Admin note: {b.admin_note}</p>
                    )}
                  </div>
                  <Badge
                    tone={
                      b.status === 'resolved'
                        ? 'success'
                        : b.status === 'rejected'
                        ? 'danger'
                        : b.status === 'reviewing'
                        ? 'warning'
                        : 'neutral'
                    }
                  >
                    {b.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Request Class Change Modal */}
      <Modal
        open={changeModalOpen}
        onClose={() => setChangeModalOpen(false)}
        title="Request Class Change"
      >
        <form onSubmit={handleSubmitClassChange} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Select Correct Class
            </label>
            <select
              required
              value={requestedClassId}
              onChange={(e) => setRequestedClassId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            >
              {classes
                .filter((c) => c.id !== profile.class_id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.class_name} (Sem {c.semester})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Reason (optional)
            </label>
            <textarea
              rows={3}
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              placeholder="Selected wrong class during registration..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          {changeError && <p className="text-xs text-brand-danger">{changeError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setChangeModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submittingChange}>
              {submittingChange ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Report a Bug Modal */}
      <Modal open={bugModalOpen} onClose={() => setBugModalOpen(false)} title="Report a Bug">
        <form onSubmit={handleSubmitBug} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Bug Title</label>
            <input
              type="text"
              required
              value={bugTitle}
              onChange={(e) => setBugTitle(e.target.value)}
              placeholder="Short summary of the issue"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Detailed Description
            </label>
            <textarea
              rows={4}
              required
              value={bugDesc}
              onChange={(e) => setBugDesc(e.target.value)}
              placeholder="Steps to reproduce or what happened..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Optional Screenshot (PNG/JPG/WebP, max 5MB)
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setBugFile(e.target.files?.[0] || null)}
              className="text-xs text-brand-muted"
            />
          </div>
          {bugMsg && <p className="text-xs text-brand-danger">{bugMsg}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setBugModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submittingBug}>
              {submittingBug ? 'Submitting...' : 'Submit Bug Report'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
