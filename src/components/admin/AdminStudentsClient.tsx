'use client';

import React, { useMemo, useState } from 'react';
import { Search, Shield, Trash2, UserCog } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, ConfirmDialog, Modal } from '@/components/ui/Primitives';
import type { AccountStatus, ClassRecord, Profile, UserRole } from '@/types/database';

interface AdminStudentsClientProps {
  profile: Profile;
  classes: ClassRecord[];
  initialStudents: Profile[];
}

export function AdminStudentsClient({
  profile,
  classes,
  initialStudents,
}: AdminStudentsClientProps) {
  const [students, setStudents] = useState<Profile[]>(initialStudents);
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || 'all');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');

  // Edit modal
  const [activeStudent, setActiveStudent] = useState<Profile | null>(null);
  const [editName, setEditName] = useState('');
  const [editRoll, setEditRoll] = useState('');
  const [editClassId, setEditClassId] = useState('');
  const [editStatus, setEditStatus] = useState<AccountStatus>('active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);

  const openModal = (s: Profile) => {
    setActiveStudent(s);
    setEditName(s.full_name);
    setEditRoll(s.roll_number);
    setEditClassId(s.class_id || '');
    setEditStatus(s.account_status);
    setError(null);
  };

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (selectedClassId !== 'all' && s.class_id !== selectedClassId) return false;
      if (roleFilter !== 'all' && s.role !== roleFilter) return false;
      if (statusFilter !== 'all' && s.account_status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !s.full_name.toLowerCase().includes(q) &&
          !s.email.toLowerCase().includes(q) &&
          !s.roll_number.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [students, selectedClassId, roleFilter, statusFilter, search]);

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/students/${activeStudent.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: editName,
          roll_number: editRoll,
          class_id: editClassId || null,
          account_status: editStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Update failed.');
        return;
      }
      setStudents((prev) => prev.map((s) => (s.id === activeStudent.id ? data.student : s)));
      setActiveStudent(data.student);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCR = async (s: Profile) => {
    setSaving(true);
    setError(null);
    try {
      const nextRole = s.role === 'cr' ? 'student' : 'cr';
      const res = await fetch(`/api/admin/students/${s.id}/role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Role update failed.');
        return;
      }
      setStudents((prev) => prev.map((item) => (item.id === s.id ? data.student : item)));
      if (activeStudent?.id === s.id) setActiveStudent(data.student);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/students/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setStudents((prev) => prev.filter((s) => s.id !== deleteTarget.id));
        setDeleteTarget(null);
        setActiveStudent(null);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell profile={profile}>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-brand-text">
            Student Management (Class-Wise)
          </h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Select a class to manage students, grant/revoke CR access, or move students.
          </p>
        </div>

        {/* Class Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedClassId('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium ${
              selectedClassId === 'all'
                ? 'bg-brand-accent text-white'
                : 'bg-brand-sidebar text-brand-muted hover:text-brand-text'
            }`}
          >
            All Classes ({students.length})
          </button>
          {classes.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedClassId(c.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                selectedClassId === c.id
                  ? 'bg-brand-accent text-white'
                  : 'bg-brand-sidebar text-brand-muted hover:text-brand-text'
              }`}
            >
              {c.class_name} (Sem {c.semester})
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or roll number..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="px-3 py-2 text-xs rounded-lg bg-brand-input border border-brand-border text-brand-text"
          >
            <option value="all">All Roles</option>
            <option value="student">Student</option>
            <option value="cr">CR</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AccountStatus)}
            className="px-3 py-2 text-xs rounded-lg bg-brand-input border border-brand-border text-brand-text"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        {/* Students Table */}
        <div className="rounded-xl border border-brand-border bg-brand-surface overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-brand-border text-xs text-brand-muted bg-brand-sidebar/50">
                <th className="py-3 px-4 font-medium">Roll</th>
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Class</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-brand-muted text-sm">
                    No students match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-brand-sidebar/30">
                    <td className="py-3 px-4 font-mono text-xs">{s.roll_number}</td>
                    <td className="py-3 px-4 font-medium text-brand-text">{s.full_name}</td>
                    <td className="py-3 px-4 text-xs text-brand-muted">{s.email}</td>
                    <td className="py-3 px-4 text-xs">{s.classes?.class_name || '—'}</td>
                    <td className="py-3 px-4">
                      <Badge
                        tone={
                          s.role === 'admin' ? 'danger' : s.role === 'cr' ? 'accent' : 'neutral'
                        }
                      >
                        {s.role.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        tone={
                          s.account_status === 'active'
                            ? 'success'
                            : s.account_status === 'pending'
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {s.account_status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button size="sm" variant="secondary" onClick={() => openModal(s)}>
                        <UserCog className="w-3.5 h-3.5" /> Manage
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manage Student Modal */}
      <Modal
        open={Boolean(activeStudent)}
        onClose={() => setActiveStudent(null)}
        title={activeStudent ? `Manage ${activeStudent.full_name}` : 'Manage Student'}
      >
        {activeStudent && (
          <div className="space-y-5">
            <form onSubmit={handleSaveStudent} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-brand-text mb-1">
                    Roll Number
                  </label>
                  <input
                    type="text"
                    required
                    value={editRoll}
                    onChange={(e) => setEditRoll(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-brand-text mb-1">
                    Account Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as AccountStatus)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                  >
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">
                  Assigned Class
                </label>
                <select
                  value={editClassId}
                  onChange={(e) => setEditClassId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                >
                  <option value="">No class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.class_name} (Sem {c.semester})
                    </option>
                  ))}
                </select>
              </div>

              {error && <p className="text-xs text-brand-danger">{error}</p>}

              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Student Details'}
              </Button>
            </form>

            {activeStudent.role !== 'admin' && (
              <div className="pt-4 border-t border-brand-border flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant={activeStudent.role === 'cr' ? 'secondary' : 'primary'}
                  onClick={() => handleToggleCR(activeStudent)}
                  disabled={saving}
                >
                  <Shield className="w-4 h-4" />
                  {activeStudent.role === 'cr' ? 'Revoke CR Access' : 'Grant CR Access'}
                </Button>

                <Button
                  type="button"
                  variant="danger"
                  onClick={() => setDeleteTarget(activeStudent)}
                  disabled={saving}
                >
                  <Trash2 className="w-4 h-4" /> Delete Account
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Student Account?"
        message={`This will permanently delete ${deleteTarget?.full_name} (${deleteTarget?.email}) from authentication and remove their profile while preserving audit logs.`}
        confirmLabel="Yes, delete account"
        danger
        loading={saving}
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
