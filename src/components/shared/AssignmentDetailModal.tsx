'use client';

import React from 'react';
import { Calendar, ExternalLink, User, BookOpen, CheckCircle2, Circle } from 'lucide-react';
import type { Assignment } from '@/types/database';
import { Modal, Badge, Button } from '@/components/ui/Primitives';

interface AssignmentDetailModalProps {
  assignment: Assignment | null;
  onClose: () => void;
  onToggleComplete: (assignment: Assignment) => void;
  toggling?: boolean;
}

export function AssignmentDetailModal({
  assignment,
  onClose,
  onToggleComplete,
  toggling = false,
}: AssignmentDetailModalProps) {
  if (!assignment) return null;

  const isCompleted = assignment.progress?.status === 'completed';
  const isOverdue = !isCompleted && new Date(assignment.due_date).getTime() < Date.now();

  return (
    <Modal open={Boolean(assignment)} onClose={onClose} title={assignment.title}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={isCompleted ? 'success' : isOverdue ? 'danger' : 'accent'}>
            {isCompleted ? 'Completed' : isOverdue ? 'Overdue' : 'Pending'}
          </Badge>
          <Badge
            tone={
              assignment.priority === 'Urgent'
                ? 'danger'
                : assignment.priority === 'Important'
                ? 'warning'
                : 'neutral'
            }
          >
            {assignment.priority}
          </Badge>
          <Badge tone="neutral">{assignment.category}</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-brand-muted bg-brand-sidebar/60 p-3.5 rounded-lg border border-brand-border">
          <div className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-brand-accent" />
            <span>
              Subject:{' '}
              <strong className="text-brand-text">
                {assignment.subjects?.subject_name || 'General'}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-brand-accent" />
            <span>
              Due:{' '}
              <strong className="text-brand-text">
                {new Date(assignment.due_date).toLocaleString()}
              </strong>
            </span>
          </div>
          {assignment.faculty_name && (
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-brand-accent" />
              <span>
                Faculty: <strong className="text-brand-text">{assignment.faculty_name}</strong>
              </span>
            </div>
          )}
        </div>

        {assignment.description && (
          <div>
            <h4 className="text-xs font-semibold text-brand-text mb-1">Instructions</h4>
            <p className="text-sm text-brand-muted whitespace-pre-wrap leading-relaxed">
              {assignment.description}
            </p>
          </div>
        )}

        {assignment.attachment_url && (
          <div>
            <a
              href={assignment.attachment_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-accent hover:underline"
            >
              <ExternalLink className="w-4 h-4" />
              Open Reference / Attachment
            </a>
          </div>
        )}

        <div className="pt-3 border-t border-brand-border flex items-center justify-between">
          <Button
            type="button"
            variant={isCompleted ? 'secondary' : 'primary'}
            onClick={() => onToggleComplete(assignment)}
            disabled={toggling}
          >
            {isCompleted ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-brand-success" />
                Mark as Incomplete
              </>
            ) : (
              <>
                <Circle className="w-4 h-4" />
                Mark as Completed
              </>
            )}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
