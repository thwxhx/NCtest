'use client';

import React, { useState } from 'react';
import { Plus, BookPlus, GraduationCap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Modal } from '@/components/ui/Primitives';
import type { ClassRecord, Profile, SemesterPromotion, Subject } from '@/types/database';

interface AdminClassesClientProps {
  profile: Profile;
  initialClasses: ClassRecord[];
  initialSubjects: Subject[];
  initialPromotions: SemesterPromotion[];
}

export function AdminClassesClient({
  profile,
  initialClasses,
  initialSubjects,
  initialPromotions,
}: AdminClassesClientProps) {
  const [classes, setClasses] = useState<ClassRecord[]>(initialClasses);
  const [subjects, setSubjects] = useState<Subject[]>(initialSubjects);
  const [promotions, setPromotions] = useState<SemesterPromotion[]>(initialPromotions);

  // Create class modal
  const [classModal, setClassModal] = useState(false);
  const [className, setClassName] = useState('');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState(1);
  const [academicYear, setAcademicYear] = useState('2026-27');
  const [nextClassName, setNextClassName] = useState('');

  // Create subject modal
  const [subjectModal, setSubjectModal] = useState(false);
  const [subClassId, setSubClassId] = useState(initialClasses[0]?.id || '');
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('classes')
        .insert({
          class_name: className.trim().toUpperCase(),
          department: department.trim() || 'General',
          semester,
          academic_year: academicYear.trim(),
          next_class_name: nextClassName.trim().toUpperCase() || null,
        })
        .select('*')
        .single();
      if (!error && data) {
        setClasses((prev) => [...prev, data as ClassRecord]);
        setClassModal(false);
        setClassName('');
        setDepartment('');
        setNextClassName('');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cls = classes.find((c) => c.id === subClassId);
      const supabase = createClient();
      const { data, error } = await supabase
        .from('subjects')
        .insert({
          class_id: subClassId,
          semester: cls?.semester ?? 1,
          subject_name: subName.trim(),
          subject_code: subCode.trim().toUpperCase(),
        })
        .select('*')
        .single();
      if (!error && data) {
        setSubjects((prev) => [...prev, data as Subject]);
        setSubjectModal(false);
        setSubName('');
        setSubCode('');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDirectPromote = async (cls: ClassRecord) => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/cr/semester-promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_id: cls.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || 'Promotion failed.');
        return;
      }
      setMsg(
        `Promoted ${data.result.from_class} → ${data.result.to_class} (${data.result.affected_students} students moved).`
      );
      const supabase = createClient();
      const [{ data: clsRows }, { data: promRows }] = await Promise.all([
        supabase.from('classes').select('*').order('class_name'),
        supabase
          .from('semester_promotions')
          .select(
            '*, from_class:classes!semester_promotions_from_class_id_fkey(*), to_class:classes!semester_promotions_to_class_id_fkey(*), initiator:profiles!semester_promotions_initiated_by_fkey(*)'
          )
          .order('created_at', { ascending: false }),
      ]);
      if (clsRows) setClasses(clsRows as ClassRecord[]);
      if (promRows) setPromotions(promRows as SemesterPromotion[]);
    } finally {
      setSaving(false);
    }
  };


  const handleReversePromotion = async (promotionId: string) => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/semester-reverse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promotion_id: promotionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || 'Could not reverse promotion.');
        return;
      }
      setMsg(`Promotion reversed (${data.result.moved_back} students restored).`);
      setPromotions((prev) =>
        prev.map((p) => (p.id === promotionId ? { ...p, status: 'reversed' } : p))
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell profile={profile}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-brand-text">
              Classes, Subjects & Semester Progression
            </h1>
            <p className="text-xs text-brand-muted mt-0.5">
              Create classes, configure subjects, and audit semester promotions.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setSubjectModal(true)}>
              <BookPlus className="w-4 h-4" /> Add Subject
            </Button>
            <Button onClick={() => setClassModal(true)}>
              <Plus className="w-4 h-4" /> Create Class
            </Button>
          </div>
        </div>

        {msg && (
          <p className="text-xs text-brand-accent bg-brand-sidebar border border-brand-border rounded-lg px-3 py-2">
            {msg}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {classes.map((c) => {
            const clsSubjects = subjects.filter((s) => s.class_id === c.id);
            return (
              <div
                key={c.id}
                className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-brand-text">{c.class_name}</h2>
                    <p className="text-xs text-brand-muted">
                      {c.department} · Semester {c.semester} · {c.academic_year}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleDirectPromote(c)}
                    disabled={saving}
                  >
                    <GraduationCap className="w-3.5 h-3.5" /> Promote
                  </Button>
                </div>

                <div>
                  <p className="text-xs font-medium text-brand-muted mb-1.5">
                    Subjects ({clsSubjects.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {clsSubjects.map((s) => (
                      <Badge key={s.id} tone="neutral">
                        {s.subject_code}: {s.subject_name}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Promotion History */}
        <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold text-brand-text">Semester Promotion History</h2>
          {promotions.length === 0 ? (
            <p className="text-xs text-brand-muted">No semester promotions recorded yet.</p>
          ) : (
            <div className="divide-y divide-brand-border">
              {promotions.map((p) => (
                <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-brand-text">
                      {p.from_class?.class_name} (Sem {p.from_semester}) → {p.to_class?.class_name}{' '}
                      (Sem {p.to_semester})
                    </span>
                    <p className="text-brand-muted mt-0.5">
                      Initiated by {p.initiator?.full_name || 'System'} · {p.affected_student_count}{' '}
                      students · {new Date(p.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={p.status === 'completed' ? 'success' : 'warning'}>{p.status}</Badge>
                    {p.status === 'completed' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={saving}
                        onClick={() => handleReversePromotion(p.id)}
                      >
                        Reverse
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={classModal} onClose={() => setClassModal(false)} title="Create Class">
        <form onSubmit={handleCreateClass} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Class Name</label>
            <input
              type="text"
              required
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="e.g. S1DSB"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Department</label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Computer Science & Data Science"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">Semester</label>
              <input
                type="number"
                min={1}
                max={12}
                required
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Academic Year
              </label>
              <input
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">
              Next Semester Class Name (optional override)
            </label>
            <input
              type="text"
              value={nextClassName}
              onChange={(e) => setNextClassName(e.target.value)}
              placeholder="e.g. S2DSB"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setClassModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Create Class
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={subjectModal} onClose={() => setSubjectModal(false)} title="Add Subject">
        <form onSubmit={handleCreateSubject} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Class</label>
            <select
              required
              value={subClassId}
              onChange={(e) => setSubClassId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name} (Sem {c.semester})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Subject Name</label>
            <input
              type="text"
              required
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Engineering Mathematics"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-brand-text mb-1">Subject Code</label>
            <input
              type="text"
              required
              value={subCode}
              onChange={(e) => setSubCode(e.target.value)}
              placeholder="MAT101"
              className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSubjectModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Add Subject
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
