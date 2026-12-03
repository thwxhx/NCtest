import type { AssignmentCategory, PriorityLevel } from '@/types/database';

export const ASSIGNMENT_CATEGORIES: AssignmentCategory[] = [
  'Assignment',
  'Tutorial',
  'Homework',
  'Self Study',
  'Lab Work',
  'Other',
];

export const PRIORITY_LEVELS: PriorityLevel[] = ['Normal', 'Important', 'Urgent'];

export const DEFAULT_ALLOWED_EMAIL_DOMAIN =
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN || 'mace.ac.in';

export const DEFAULT_ADMISSION_PATTERN =
  process.env.NEXT_PUBLIC_ADMISSION_PATTERN || '^[a-z0-9]{4,20}$';

export const DEFAULT_ADMIN_INSTAGRAM_URL =
  process.env.NEXT_PUBLIC_ADMIN_INSTAGRAM_URL || 'https://ig.me/m/YOUR_INSTAGRAM_USERNAME';
