'use client';

import React, { useMemo, useState } from 'react';
import { BookOpen, ExternalLink, FolderOpen, FileText } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import type { ClassNote, Profile, Subject } from '@/types/database';

interface NotesPageClientProps {
  profile: Profile;
  subjects: Subject[];
  notes: ClassNote[];
}

export function NotesPageClient({ profile, subjects, notes }: NotesPageClientProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || '');

  const subjectNotes = useMemo(
    () => notes.filter((n) => n.subject_id === selectedSubjectId),
    [notes, selectedSubjectId]
  );

  const modulesMap = useMemo(() => {
    const map = new Map<string, ClassNote[]>();
    for (const n of subjectNotes) {
      const list = map.get(n.module_name) || [];
      list.push(n);
      map.set(n.module_name, list);
    }
    return map;
  }, [subjectNotes]);

  const extraNotes = useMemo(() => notes.filter((n) => n.subject_id === null), [notes]);

  return (
    <AppShell profile={profile}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">Subject-Wise Notes</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            {profile.classes?.class_name} · Semester {profile.classes?.semester}
          </p>
        </div>

        {/* Subject Selector */}
        {subjects.length === 0 ? (
          <div className="rounded-xl border border-brand-border bg-brand-surface p-6 text-center text-sm text-brand-muted">
            No subjects configured for your class yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 space-y-2">
              {subjects.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSubjectId(sub.id)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center gap-3 ${
                    selectedSubjectId === sub.id
                      ? 'bg-brand-nav-active border-brand-accent text-brand-accent'
                      : 'bg-brand-surface border-brand-border text-brand-text hover:bg-brand-sidebar'
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{sub.subject_name}</p>
                    <p className="text-xs opacity-75">{sub.subject_code}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-8 space-y-4">
              {modulesMap.size === 0 ? (
                <div className="rounded-xl border border-brand-border bg-brand-surface p-8 text-center text-sm text-brand-muted">
                  No notes uploaded for this subject yet.
                </div>
              ) : (
                Array.from(modulesMap.entries()).map(([moduleName, items]) => (
                  <div
                    key={moduleName}
                    className="rounded-xl border border-brand-border bg-brand-surface p-4 space-y-3"
                  >
                    <h2 className="text-sm font-semibold text-brand-text flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-brand-accent" />
                      {moduleName}
                    </h2>
                    <div className="divide-y divide-brand-border">
                      {items.map((note) => (
                        <a
                          key={note.id}
                          href={note.drive_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-2.5 flex items-center justify-between gap-3 hover:bg-brand-sidebar/40 px-2 rounded-lg transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-brand-text truncate">
                              {note.title}
                            </p>
                            {note.description && (
                              <p className="text-xs text-brand-muted truncate">
                                {note.description}
                              </p>
                            )}
                          </div>
                          <ExternalLink className="w-4 h-4 text-brand-accent shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Extra Notes Section */}
        <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
          <h2 className="text-base font-semibold text-brand-text flex items-center gap-2">
            <FileText className="w-4 h-4 text-brand-accent" />
            Extra Notes & General Resources
          </h2>
          {extraNotes.length === 0 ? (
            <p className="text-xs text-brand-muted">No extra notes added yet.</p>
          ) : (
            <div className="divide-y divide-brand-border">
              {extraNotes.map((note) => (
                <a
                  key={note.id}
                  href={note.drive_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-brand-sidebar/40 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-brand-text truncate">{note.title}</p>
                    {note.description && (
                      <p className="text-xs text-brand-muted truncate">{note.description}</p>
                    )}
                  </div>
                  <ExternalLink className="w-4 h-4 text-brand-accent shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
