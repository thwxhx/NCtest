'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Users, UserCheck, X } from 'lucide-react';
import type { Profile } from '@/types/database';
import {
  extractRollNumeric,
  resolveRollRangesToStudentIds,
  type RollRange,
} from '@/lib/validation';
import { Button, Badge } from '@/components/ui/Primitives';

interface RecipientSelectorProps {
  students: Pick<Profile, 'id' | 'full_name' | 'roll_number' | 'email'>[];
  targetType: 'entire_class' | 'selected_students';
  onTargetTypeChange: (type: 'entire_class' | 'selected_students') => void;
  selectedIds: string[];
  onSelectedIdsChange: (ids: string[]) => void;
}

export function RecipientSelector({
  students,
  targetType,
  onTargetTypeChange,
  selectedIds,
  onSelectedIdsChange,
}: RecipientSelectorProps) {
  const [search, setSearch] = useState('');
  const [fromRoll, setFromRoll] = useState('');
  const [toRoll, setToRoll] = useState('');
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [ranges, setRanges] = useState<RollRange[]>([]);
  const [manualIds, setManualIds] = useState<string[]>([]);

  const syncSelection = (nextRanges: RollRange[], nextManual: string[]) => {
    const resolved = resolveRollRangesToStudentIds(students, nextRanges, nextManual);
    onSelectedIdsChange(resolved);
  };

  const handleAddRange = () => {
    setRangeError(null);
    const from = parseInt(fromRoll.trim(), 10);
    const to = parseInt(toRoll.trim(), 10);
    if (Number.isNaN(from) || Number.isNaN(to)) {
      setRangeError('Enter valid numeric roll numbers for From and To.');
      return;
    }
    if (from > to) {
      setRangeError('Starting roll number cannot be greater than ending roll number.');
      return;
    }
    const nextRanges = [...ranges, { from, to }];
    setRanges(nextRanges);
    setFromRoll('');
    setToRoll('');
    syncSelection(nextRanges, manualIds);
  };

  const handleRemoveRange = (idx: number) => {
    const nextRanges = ranges.filter((_, i) => i !== idx);
    setRanges(nextRanges);
    syncSelection(nextRanges, manualIds);
  };

  const toggleStudent = (id: string) => {
    const isCurrentlySelected = selectedIds.includes(id);
    if (isCurrentlySelected) {
      // Remove from manual and direct selectedIds
      const nextManual = manualIds.filter((m) => m !== id);
      setManualIds(nextManual);
      onSelectedIdsChange(selectedIds.filter((s) => s !== id));
    } else {
      const nextManual = [...manualIds, id];
      setManualIds(nextManual);
      onSelectedIdsChange(Array.from(new Set([...selectedIds, id])));
    }
  };

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? students
      : students.filter(
          (s) =>
            s.full_name.toLowerCase().includes(q) ||
            s.roll_number.toLowerCase().includes(q) ||
            s.email.toLowerCase().includes(q)
        );
    return [...list].sort((a, b) => {
      const na = extractRollNumeric(a.roll_number) ?? 999999;
      const nb = extractRollNumeric(b.roll_number) ?? 999999;
      return na - nb || a.roll_number.localeCompare(b.roll_number);
    });
  }, [students, search]);

  const selectedStudents = useMemo(
    () => students.filter((s) => selectedIds.includes(s.id)),
    [students, selectedIds]
  );

  return (
    <div className="space-y-3">
      <label className="block text-xs font-medium text-brand-text">Assign To</label>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onTargetTypeChange('entire_class')}
          className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
            targetType === 'entire_class'
              ? 'bg-brand-nav-active border-brand-accent text-brand-accent'
              : 'bg-brand-surface border-brand-border text-brand-muted hover:text-brand-text'
          }`}
        >
          <Users className="w-4 h-4" />
          Entire Class ({students.length})
        </button>
        <button
          type="button"
          onClick={() => onTargetTypeChange('selected_students')}
          className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
            targetType === 'selected_students'
              ? 'bg-brand-nav-active border-brand-accent text-brand-accent'
              : 'bg-brand-surface border-brand-border text-brand-muted hover:text-brand-text'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Selected Students ({selectedIds.length})
        </button>
      </div>

      {targetType === 'selected_students' && (
        <div className="rounded-xl border border-brand-border bg-brand-sidebar/40 p-4 space-y-4">
          {/* Roll Number Range Builder */}
          <div>
            <p className="text-xs font-medium text-brand-text mb-2">
              Add by Roll Number Range (supports multiple ranges)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                placeholder="From (e.g. 20)"
                value={fromRoll}
                onChange={(e) => setFromRoll(e.target.value)}
                className="w-32 px-3 py-1.5 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
              />
              <span className="text-xs text-brand-muted">to</span>
              <input
                type="number"
                placeholder="To (e.g. 30)"
                value={toRoll}
                onChange={(e) => setToRoll(e.target.value)}
                className="w-32 px-3 py-1.5 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
              />
              <Button type="button" size="sm" variant="secondary" onClick={handleAddRange}>
                <Plus className="w-3.5 h-3.5" /> Add Range
              </Button>
            </div>
            {rangeError && <p className="text-xs text-brand-danger mt-1.5">{rangeError}</p>}

            {ranges.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {ranges.map((r, i) => (
                  <Badge key={`${r.from}-${r.to}-${i}`} tone="accent">
                    Roll {r.from}–{r.to}
                    <button
                      type="button"
                      onClick={() => handleRemoveRange(i)}
                      className="ml-1 hover:text-brand-danger"
                      aria-label="Remove range"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Individual Search & Selection */}
          <div>
            <p className="text-xs font-medium text-brand-text mb-2">
              Individual Student Selection
            </p>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or roll number..."
                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
              />
            </div>

            <div className="max-h-44 overflow-y-auto rounded-lg border border-brand-border bg-brand-surface divide-y divide-brand-border">
              {filteredStudents.length === 0 ? (
                <p className="text-xs text-brand-muted p-3 text-center">No matching students.</p>
              ) : (
                filteredStudents.map((s) => {
                  const checked = selectedIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className="flex items-center justify-between px-3 py-2 text-sm cursor-pointer hover:bg-brand-sidebar/60"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStudent(s.id)}
                          className="rounded border-brand-border text-brand-accent focus:ring-brand-accent"
                        />
                        <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-brand-sidebar text-brand-muted">
                          {s.roll_number}
                        </span>
                        <span className="truncate text-brand-text">{s.full_name}</span>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Review Selected Recipients */}
          <div className="pt-2 border-t border-brand-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-brand-text">
                Selected Recipients: <strong className="text-brand-accent">{selectedStudents.length}</strong>
              </span>
              {selectedStudents.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRanges([]);
                    setManualIds([]);
                    onSelectedIdsChange([]);
                  }}
                  className="text-xs text-brand-danger hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear all
                </button>
              )}
            </div>
            {selectedStudents.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {selectedStudents.map((s) => (
                  <Badge key={s.id} tone="neutral">
                    {s.roll_number} · {s.full_name}
                    <button
                      type="button"
                      onClick={() => toggleStudent(s.id)}
                      className="ml-1 hover:text-brand-danger"
                      aria-label={`Remove ${s.full_name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
