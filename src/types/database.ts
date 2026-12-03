export type UserRole = 'student' | 'cr' | 'admin';
export type AccountStatus = 'pending' | 'active' | 'rejected' | 'suspended';
export type AssignmentCategory =
  | 'Assignment'
  | 'Tutorial'
  | 'Homework'
  | 'Self Study'
  | 'Lab Work'
  | 'Other';
export type PriorityLevel = 'Normal' | 'Important' | 'Urgent';
export type TargetType = 'entire_class' | 'selected_students';
export type ProgressStatus = 'pending' | 'completed';
export type ClassChangeStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type BugStatus = 'pending' | 'reviewing' | 'resolved' | 'rejected';

export interface ClassRecord {
  id: string;
  class_name: string;
  department: string;
  semester: number;
  academic_year: string;
  next_class_name: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  roll_number: string;
  class_id: string | null;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
  classes?: ClassRecord | null;
}

export interface Subject {
  id: string;
  subject_name: string;
  subject_code: string;
  class_id: string;
  semester: number;
  created_at: string;
}

export interface Assignment {
  id: string;
  title: string;
  description: string | null;
  subject_id: string | null;
  class_id: string;
  semester: number;
  category: AssignmentCategory;
  priority: PriorityLevel;
  target_type: TargetType;
  assigned_by: string | null;
  faculty_name: string | null;
  attachment_url: string | null;
  assigned_at: string;
  due_date: string;
  created_at: string;
  updated_at: string;
  subjects?: Subject | null;
  classes?: ClassRecord | null;
  progress?: AssignmentProgress | null;
}

export interface AssignmentProgress {
  id: string;
  assignment_id: string;
  student_id: string;
  status: ProgressStatus;
  completed_at: string | null;
  updated_at: string;
}

export interface ClassNote {
  id: string;
  class_id: string;
  semester: number;
  subject_id: string | null;
  module_name: string;
  title: string;
  description: string | null;
  drive_url: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  subjects?: Subject | null;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  sender_id: string | null;
  class_id: string | null;
  assignment_id: string | null;
  title: string;
  message: string;
  priority: PriorityLevel;
  notification_type: string;
  is_read: boolean;
  created_at: string;
  sender_avatar_url?: string | null;
}

export interface ClassChangeRequest {
  id: string;
  student_id: string;
  current_class_id: string;
  requested_class_id: string;
  reason: string | null;
  status: ClassChangeStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_response: string | null;
  created_at: string;
  student?: Profile | null;
  current_class?: ClassRecord | null;
  requested_class?: ClassRecord | null;
}

export interface BugReport {
  id: string;
  student_id: string;
  title: string;
  description: string;
  attachment_path: string | null;
  status: BugStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  student?: Profile | null;
}

export interface PlatformSettings {
  id: number;
  require_registration_approval: boolean;
  cr_can_view_individual_progress: boolean;
  admin_instagram_url: string;
  allowed_email_domain: string;
  admission_number_regex: string;
  meme_feature_enabled: boolean;
  meme_auto_reveal_enabled: boolean;
  meme_auto_reveal_threshold: number;
  meme_auto_reveal_window_hours: number;
  updated_at: string;
}

export interface CrAvatar {
  id: string;
  cr_id: string;
  class_id: string;
  storage_path: string;
  public_url: string;
  uploaded_by: string | null;
  updated_at: string;
  cr?: Profile | null;
  classes?: ClassRecord | null;
}

export interface MemeConfig {
  id: string;
  label: string;
  min_pending: number;
  max_pending: number | null;
  is_default: boolean;
  storage_path: string;
  image_url: string;
  sort_order: number;
  created_at: string;
}

export interface SemesterPromotion {
  id: string;
  from_class_id: string;
  to_class_id: string;
  from_semester: number;
  to_semester: number;
  initiated_by: string | null;
  affected_student_count: number;
  status: 'completed' | 'reversed';
  reversed_by: string | null;
  reversed_at: string | null;
  created_at: string;
  from_class?: ClassRecord | null;
  to_class?: ClassRecord | null;
  initiator?: Profile | null;
}

export interface ActivityLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
