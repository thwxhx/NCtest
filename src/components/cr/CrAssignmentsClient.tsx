'use client';

import React, { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, ConfirmDialog, Modal } from '@/components/ui/Primitives';
import { RecipientSelector } from '@/components/shared/RecipientSelector';
import { ASSIGNMENT_CATEGORIES, PRIORITY_LEVELS } from '@/lib/constants';
import type { Assignment, Profile, Subject } from '@/types/database';

interface CrAssignmentsClientProps {
  profile: Profile;
  initialAssignments: Assignment[];
  subjects: Subject[];
  classStudents: Pick<Profile, 'id' | 'full_name' | 'roll_number' | 'email'>[];
}

export function CrAssignmentsClient({
  profile,
  initialAssignments,
  subjects,
  classStudents,
}: CrAssignmentsClientProps) {
  const [assignments, setAssignments] = useState<Assignment[]>(initialAssignments);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [category, setCategory] = useState<string>('Assignment');
  const [priority, setPriority] = useState<string>('Normal');
  const [dueDate, setDueDate] = useState('');
  const [facultyName, setFacultyName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [targetType, setTargetType] = useState<'entire_class' | 'selected_students'>('entire_class');
  const [recipientIds, setRecipientIds] = useState<string[]>([]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setSubjectId(subjects[0]?.id || '');
    setCategory('Assignment');
    setPriority('Normal');
    setDueDate('');
    setFacultyName('');
    setAttachmentUrl('');
    setTargetType('entire_class');
    setRecipientIds([]);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (a: Assignment) => {
    setEditing(a);
    setTitle(a.title);
    setDescription(a.description || '');
    setSubjectId(a.subject_id || '');
    setCategory(a.category);
    setPriority(a.priority);
    setDueDate(a.due_date.slice(0, 16));
    setFacultyName(a.faculty_name || '');
    setAttachmentUrl(a.attachment_url || '');
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        const res = await fetch(`/api/assignments/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            description,
            subject_id: subjectId || null,
            category,
            priority,
            due_date: new Date(dueDate).toISOString(),
            faculty_name: facultyName,
            attachment_url: attachmentUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Update failed.');
          return;
        }
        const subj = subjects.find((s) => s.id === subjectId) || null;
        setAssignments((prev) =>
          prev.map((a) => (a.id === editing.id ? { ...data.assignment, subjects: subj } : a))
        );
        setModalOpen(false);
      } else {
        const res = await fetch('/api/assignments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            description,
            subject_id: subjectId || null,
            category,
            priority,
            due_date: new Date(dueDate).toISOString(),
            faculty_name: facultyName,
            attachment_url: attachmentUrl,
            target_type: targetType,
            recipient_ids: recipientIds,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Creation failed.');
          return;
        }
        const subj = subjects.find((s) => s.id === subjectId) || null;
        setAssignments((prev) => [{ ...data.assignment, subjects: subj }, ...prev]);
        setModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/assignments/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setAssignments((prev) => prev.filter((a) => a.id !== deleteTarget.id));
        setDeleteTarget(null);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell profile={profile}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-brand-text">Manage Assignments</h1>
            <p className="text-xs text-brand-muted mt-0.5">
              {profile.classes?.class_name} · Semester {profile.classes?.semester}
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> Create Assignment
          </Button>
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {assignments.length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">
              No assignments created for this semester yet.
            </p>
          ) : (
            assignments.map((a) => (
              <div key={a.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-brand-text">{a.title}</p>
                    <Badge tone={a.target_type === 'selected_students' ? 'warning' : 'accent'}>
                      {a.target_type === 'selected_students' ? 'Targeted' : 'Entire Class'}
                    </Badge>
                    <Badge tone="neutral">{a.category}</Badge>
                  </div>
                  <p className="text-xs text-brand-muted mt-1">
                    {a.subjects?.subject_name || 'General'} · Due{' '}
                    {new Date(a.due_date).toLocaleString()} · {a.priority}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(a)}
                    className="p-2 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-sidebar"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(a)}
                    className="p-2 rounded-lg text-brand-muted hover:text-brand-danger hover:bg-red-500/10"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Assignment' : 'Create New Assignment'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Engineering Mathematics Tutorial 3"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.subject_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              >
                {ASSIGNMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Submission Deadline
              </label>
              <input
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Faculty Name (optional)
              </label>
              <input
                type="text"
                value={facultyName}
                onChange={(e) => setFacultyName(e.target.value)}
                placeholder="Prof. ..."
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Description / Instructions
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Reference / Attachment URL (optional)
            </label>
            <input
              type="url"
              value={attachmentUrl}
              onChange={(e) => setAttachmentUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>

          {!editing && (
            <RecipientSelector
              students={classStudents}
              targetType={targetType}
              onTargetTypeChange={setTargetType}
              selectedIds={recipientIds}
              onSelectedIdsChange={setRecipientIds}
            />
          )}

          {error && <p className="text-xs text-brand-danger">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Publish Assignment'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Assignment?"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This will remove it for all students.`}
        confirmLabel="Delete"
        danger
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
