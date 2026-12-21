export const BOOTSTRAP_ADMIN_EMAIL = 'harshksltc1221@gmail.com';
export const AUTH_EMAIL_DOMAIN = 'rooppolymers.local';

export const TICKET_START_NUMBER = 30000;
export const TICKET_PREFIX = 'CL';

export function normalizeEmployeeId(employeeId: string): string {
  return employeeId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

export function isValidEmployeeIdFormat(employeeId: string): boolean {
  const trimmed = employeeId.trim();
  return /^[a-zA-Z0-9_-]{2,40}$/.test(trimmed);
}

export function employeeIdToAuthEmail(employeeId: string): string {
  const cleaned = normalizeEmployeeId(employeeId);
  return `${cleaned}@${AUTH_EMAIL_DOMAIN}`;
}

export const DEFAULT_DEPARTMENTS = [
  'New Product Development (NPD)',
  'Quality',
  'Quality Export',
  'P&A',
  'Dispatch',
  'Design and Tool Room',
  'RAC',
];

export const DEFAULT_LOCATIONS = [
  'Unit 3',
  'Corp',
];

export const DEFAULT_ISSUE_TYPES = [
  'Printer Not Work',
  'Internet',
  'Wifi Guest',
  'System Related',
  'Others',
];

export const DEFAULT_SUPPORT_SETTINGS = {
  companyName: 'Roop Polymers',
  supportName: 'IT Support Desk',
  supportPhone: '+91 98100 00000',
};

// Synchronized validation bounds matching firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  employeeIdMax: 40,
  nameMin: 2,
  nameMax: 100,
  phonePattern: /^[0-9+\-\s()]{6,24}$/,
  optionMax: 80,
  commentMax: 1000,
  resolutionNoteMax: 1000,
};

export function sanitizeId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || `item_${Date.now()}`;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatPhoneHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function formatDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
