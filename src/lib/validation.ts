import { DEFAULT_ADMISSION_PATTERN, DEFAULT_ALLOWED_EMAIL_DOMAIN } from './constants';

export interface EmailValidationResult {
  valid: boolean;
  normalizedEmail: string;
  error?: string;
}

export function validateCollegeEmail(
  rawEmail: string,
  allowedDomain = DEFAULT_ALLOWED_EMAIL_DOMAIN,
  admissionPattern = DEFAULT_ADMISSION_PATTERN
): EmailValidationResult {
  const email = rawEmail.trim().toLowerCase();

  if (!email) {
    return { valid: false, normalizedEmail: '', error: 'College email is required.' };
  }

  // Basic RFC-like format check
  const parts = email.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, normalizedEmail: email, error: 'Please enter a valid email address.' };
  }

  const [localPart, domain] = parts;
  const cleanDomain = allowedDomain.trim().toLowerCase().replace(/^@/, '');

  if (domain !== cleanDomain) {
    return {
      valid: false,
      normalizedEmail: email,
      error: `Only official @${cleanDomain} college email addresses are allowed.`,
    };
  }

  try {
    const regex = new RegExp(admissionPattern, 'i');
    if (!regex.test(localPart)) {
      return {
        valid: false,
        normalizedEmail: email,
        error: `Admission number format before @${cleanDomain} is invalid (e.g. b26co152@${cleanDomain}).`,
      };
    }
  } catch {
    // Fallback if custom regex is malformed
    if (!/^[a-z0-9._-]{3,30}$/i.test(localPart)) {
      return {
        valid: false,
        normalizedEmail: email,
        error: 'Invalid college email format.',
      };
    }
  }

  return { valid: true, normalizedEmail: email };
}

export function validateRollNumber(raw: string): { valid: boolean; value: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, value: '', error: 'Roll number is required.' };
  }
  if (!/^[1-9][0-9]{0,2}$/.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'Roll number must be a positive number (e.g. 1 to 999).',
    };
  }
  return { valid: true, value: trimmed };
}

/**
 * Validates that a URL is a safe Google Drive / Docs link (prevents XSS/javascript: injection).
 */
export function validateGoogleDriveUrl(rawUrl: string): { valid: boolean; url: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, url: '', error: 'Google Drive link is required.' };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, url: trimmed, error: 'Link must use https://' };
    }
    const allowedHosts = [
      'drive.google.com',
      'docs.google.com',
      'sheets.google.com',
      'slides.google.com',
    ];
    if (!allowedHosts.includes(parsed.hostname.toLowerCase())) {
      return {
        valid: false,
        url: trimmed,
        error: 'Only official Google Drive or Google Docs URLs are allowed.',
      };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, url: trimmed, error: 'Please enter a valid URL.' };
  }
}

export function validateOptionalHttpUrl(rawUrl?: string | null): { valid: boolean; url: string | null; error?: string } {
  if (!rawUrl || !rawUrl.trim()) {
    return { valid: true, url: null };
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, url: null, error: 'URL must start with https:// or http://' };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, url: null, error: 'Invalid attachment or reference URL.' };
  }
}

/**
 * Extracts numeric portion of a roll number for range matching (e.g., "24" -> 24, "DS024" -> 24).
 */
export function extractRollNumeric(rollNumber: string): number | null {
  const match = rollNumber.match(/(\d+)$/);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  return Number.isNaN(num) ? null : num;
}

export interface RollRange {
  from: number;
  to: number;
}

export function resolveRollRangesToStudentIds(
  students: Array<{ id: string; roll_number: string }>,
  ranges: RollRange[],
  individualIds: string[]
): string[] {
  const selected = new Set<string>(individualIds);

  for (const range of ranges) {
    if (range.from > range.to) continue;
    for (const s of students) {
      const num = extractRollNumeric(s.roll_number);
      if (num !== null && num >= range.from && num <= range.to) {
        selected.add(s.id);
      }
    }
  }

  return Array.from(selected);
}
