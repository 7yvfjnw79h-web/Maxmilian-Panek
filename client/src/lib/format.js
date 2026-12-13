import { differenceInMonths, differenceInYears, format, formatDistanceToNowStrict, isToday, isTomorrow, isYesterday, parseISO } from 'date-fns';

export const SPECIES = { dog: 'Dog', cat: 'Cat', other: 'Other' };

export const REMINDER_CATEGORIES = {
  vet: { label: 'Vet appointment', short: 'Vet', tone: 'sage' },
  vaccination: { label: 'Vaccination', short: 'Vaccine', tone: 'lav' },
  grooming: { label: 'Grooming', short: 'Grooming', tone: 'honey' },
  medication: { label: 'Medication', short: 'Medication', tone: 'clay' },
  feeding: { label: 'Feeding', short: 'Feeding', tone: 'sage' },
  general: { label: 'General care', short: 'Care', tone: 'neutral' },
};

export const DOC_CATEGORIES = {
  vaccination: 'Vaccination record',
  vet_invoice: 'Veterinary invoice',
  insurance: 'Insurance',
  adoption: 'Adoption',
  other: 'Other',
};

export const REPEAT = { none: 'Does not repeat', daily: 'Every day', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' };
export const NOTIFY = { none: 'No notification', in_app: 'In-app notification', email: 'Email (1 hour before)' };

const d = (v) => (typeof v === 'string' ? parseISO(v) : v);

export function petAge(birthDate, approximate) {
  if (!birthDate) return null;
  const b = d(birthDate);
  const years = differenceInYears(new Date(), b);
  const months = differenceInMonths(new Date(), b) % 12;
  let s;
  if (years === 0) s = months <= 1 ? (months === 1 ? '1 month' : 'Under a month') : `${months} months`;
  else s = years === 1 ? '1 year' : `${years} years`;
  if (years > 0 && years < 3 && months > 0) s += ` ${months} mo`;
  return (approximate ? '~' : '') + s;
}

export function dayLabel(v) {
  const x = d(v);
  if (isToday(x)) return 'Today';
  if (isTomorrow(x)) return 'Tomorrow';
  if (isYesterday(x)) return 'Yesterday';
  return format(x, 'EEE, d MMM');
}

export const timeLabel = (v) => format(d(v), 'HH:mm');
export const dateLong = (v) => format(d(v), 'd MMMM yyyy');
export const dateShort = (v) => format(d(v), 'd MMM yyyy');
export const relative = (v) => formatDistanceToNowStrict(d(v), { addSuffix: true });

export function reminderStatus(r) {
  if (r.completed) return { label: 'Done', tone: 'sage' };
  const t = d(r.scheduledAt);
  if (t < new Date()) return { label: 'Overdue', tone: 'clay' };
  if (t - Date.now() < 86400_000) return { label: 'Due soon', tone: 'honey' };
  return { label: 'Scheduled', tone: 'neutral' };
}

export function fileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Good evening';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export const money = (cents, currency = 'eur') => new Intl.NumberFormat('en-IE', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);

// <input type="datetime-local"> helpers (local time)
export const toLocalInput = (iso) => (iso ? format(d(iso), "yyyy-MM-dd'T'HH:mm") : '');
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
