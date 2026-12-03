'use client';

import React, { useState } from 'react';
import { Plus, Trash2, ExternalLink } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Modal } from '@/components/ui/Primitives';
import { validateGoogleDriveUrl } from '@/lib/validation';
import type { ClassNote, Profile, Subject } from '@/types/database';

interface CrNotesClientProps {
  profile: Profile;
  subjects: Subject[];
  initialNotes: ClassNote[];
}

export function CrNotesClient({ profile, subjects, initialNotes }: CrNotesClientProps) {
  const [notes, setNotes] = useState<ClassNote[]>(initialNotes);
  const [modalOpen, setModalOpen] = useState(false);
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id || '');
  const [moduleName, setModuleName] = useState('Module 1');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const urlCheck = validateGoogleDriveUrl(driveUrl);
    if (!urlCheck.valid) {
      setError(urlCheck.error || 'Invalid Google Drive URL.');
      return;
    }

    if (!profile.class_id) {
      setError('No class assigned.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error: insertErr } = await supabase
        .from('class_notes')
        .insert({
          class_id: profile.class_id,
          semester: profile.classes?.semester ?? 1,
          subject_id: subjectId || null,
          module_name: subjectId ? moduleName.trim() || 'General' : 'Extra Notes',
          title: title.trim(),
          description: description.trim() || null,
          drive_url: urlCheck.url,
          created_by: profile.id,
        })
        .select('*, subjects(*)')
        .single();

      if (insertErr || !data) {
        setError(insertErr?.message || 'Could not add note.');
        return;
      }

      setNotes((prev) => [data as ClassNote, ...prev]);
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setDriveUrl('');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const supabase = createClient();
    const { error: delErr } = await supabase.from('class_notes').delete().eq('id', id);
    if (!delErr) {
      setNotes((prev) => prev.filter((n) => n.id !== id));
    }
  };

  return (
    <AppShell profile={profile}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-brand-text">Manage Subject & Extra Notes</h1>
            <p className="text-xs text-brand-muted mt-0.5">
              Organize dynamic modules with Google Drive links for {profile.classes?.class_name}
            </p>
          </div>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> Add Note
          </Button>
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {notes.length === 0 ? (
            <p className="text-sm text-brand-muted py-10 text-center">
              No notes uploaded yet.
            </p>
          ) : (
            notes.map((n) => (
              <div key={n.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-brand-text">{n.title}</p>
                    <Badge tone={n.subject_id ? 'accent' : 'warning'}>
                      {n.subjects?.subject_name || 'Extra Notes'}
                    </Badge>
                    <Badge tone="neutral">{n.module_name}</Badge>
                  </div>
                  {n.description && (
                    <p className="text-xs text-brand-muted mt-1 truncate">{n.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={n.drive_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg text-brand-accent hover:bg-brand-sidebar"
                    title="Open Google Drive link"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    className="p-2 rounded-lg text-brand-muted hover:text-brand-danger hover:bg-red-500/10"
                    title="Delete note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Study Note">
        <form onSubmit={handleAddNote} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Subject (leave as Extra Notes for general materials)
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            >
              <option value="">Extra Notes (Subject-independent)</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subject_name} ({s.subject_code})
                </option>
              ))}
            </select>
          </div>

          {subjectId && (
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Module Name (e.g. Module 1, Module 2, Additional Resources)
              </label>
              <input
                type="text"
                required
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Module 1 Lecture Slides"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Description (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Google Drive Link
            </label>
            <input
              type="url"
              required
              value={driveUrl}
              onChange={(e) => setDriveUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>

          {error && <p className="text-xs text-brand-danger">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Note'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
