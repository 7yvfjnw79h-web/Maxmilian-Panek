import { z } from 'zod';

// Shared field helpers: trims strings and turns '' into null for optional fields.
export const optText = (max = 2000) =>
  z.preprocess((v) => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v), z.string().max(max, `must be at most ${max} characters`).nullable().optional());

export const reqText = (max = 120, label = 'This field') =>
  z.preprocess((v) => (typeof v === 'string' ? v.trim() : v), z.string({ required_error: `${label} is required` }).min(1, `${label} is required`).max(max, `must be at most ${max} characters`));

export const optDate = z.preprocess(
  (v) => (v === '' ? null : v),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date (YYYY-MM-DD)').nullable().optional()
);

export const email = z.preprocess((v) => (typeof v === 'string' ? v.trim().toLowerCase() : v), z.string().email('Enter a valid email address').max(254));
export const password = z.string().min(8, 'Password must be at least 8 characters').max(200);
export const uuid = z.string().uuid('Invalid id');

// IANA time zone name, checked against the runtime's time zone database.
export const isValidTimeZone = (tz) => {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
};
export const timezone = z.string().max(64).refine(isValidTimeZone, 'Unknown time zone');
