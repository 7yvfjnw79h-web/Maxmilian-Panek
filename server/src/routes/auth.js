import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { one, many, query, tx } from '../db/pool.js';
import { ah, parse, badRequest, conflict, unauthorized } from '../lib/errors.js';
import { email, password, timezone } from '../lib/validate.js';
import { createSession, destroySession, requireAuth, publicUser } from '../lib/auth.js';
import { randomToken, sha256 } from '../lib/crypto.js';
import { sendMail } from '../lib/mailer.js';
import { config } from '../config.js';
import { removeFile } from '../lib/storage.js';
import { cancelProviderSubscription } from './billing.js';

const r = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isTest ? 1000 : 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

// Browser-detected time zone; an unknown value is ignored rather than failing sign-in.
const detectedTz = z.string().optional().transform((v) => (v && timezone.safeParse(v).success ? v : null));

const nameField = z.preprocess((v) => (typeof v === 'string' ? v.trim() : v), z.string().min(1, 'Name is required').max(80));

r.post('/signup', authLimiter, ah(async (req, res) => {
  const body = parse(z.object({ name: nameField, email, password, timezone: detectedTz }), req.body);
  const exists = await one('select 1 from users where lower(email) = $1', [body.email]);
  if (exists) throw conflict('An account with this email already exists. Try logging in instead.');
  const hash = await bcrypt.hash(body.password, 12);
  const user = await tx(async (db) => {
    const { rows: [u] } = await db.query('insert into users (name, email, password_hash, timezone) values ($1,$2,$3,$4) returning *', [body.name, body.email, hash, body.timezone]);
    await db.query('insert into subscriptions (user_id) values ($1)', [u.id]);
    return u;
  });
  await createSession(res, user.id, req.get('user-agent'));
  res.status(201).json({ user: publicUser(user) });
}));

r.post('/login', authLimiter, ah(async (req, res) => {
  const body = parse(z.object({ email, password: z.string().min(1, 'Password is required'), timezone: detectedTz }), req.body);
  let user = await one('select * from users where lower(email) = $1', [body.email]);
  // Same error for unknown email and wrong password.
  const ok = user ? await bcrypt.compare(body.password, user.password_hash) : await bcrypt.compare(body.password, '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali');
  if (!user || !ok) throw unauthorized('Incorrect email or password.');
  // Fill in the time zone for accounts that don't have one yet (never overrides a choice made in Settings).
  if (!user.timezone && body.timezone) user = await one('update users set timezone = $1 where id = $2 returning *', [body.timezone, user.id]);
  await createSession(res, user.id, req.get('user-agent'));
  res.json({ user: publicUser(user) });
}));

r.post('/logout', ah(async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
}));

r.get('/me', (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null });
});

r.post('/forgot-password', authLimiter, ah(async (req, res) => {
  const body = parse(z.object({ email }), req.body);
  const user = await one('select id, name, email from users where lower(email) = $1', [body.email]);
  if (user) {
    const token = randomToken(32);
    await query('insert into password_resets (user_id, token_hash, expires_at) values ($1,$2, now() + interval \'1 hour\')', [user.id, sha256(token)]);
    await sendMail({
      to: user.email,
      subject: 'Reset your PetPocket password',
      text: `Hi ${user.name.split(' ')[0]},\n\nUse this link to choose a new password. It expires in 1 hour.\n\n${config.appUrl}/reset-password?token=${token}\n\nIf you didn't ask for this, you can ignore this email.\n\n— PetPocket`,
    });
  }
  // Always the same answer, so the endpoint can't be used to discover accounts.
  res.json({ ok: true });
}));

r.post('/reset-password', authLimiter, ah(async (req, res) => {
  const body = parse(z.object({ token: z.string().min(10), password }), req.body);
  const reset = await one('select * from password_resets where token_hash = $1 and used_at is null and expires_at > now()', [sha256(body.token)]);
  if (!reset) throw badRequest('This reset link is invalid or has expired. Please request a new one.');
  const hash = await bcrypt.hash(body.password, 12);
  await tx(async (db) => {
    await db.query('update users set password_hash = $1, updated_at = now() where id = $2', [hash, reset.user_id]);
    await db.query('update password_resets set used_at = now() where user_id = $1 and used_at is null', [reset.user_id]);
    await db.query('delete from sessions where user_id = $1', [reset.user_id]);
  });
  res.json({ ok: true });
}));

// ---------- Account (authenticated) ----------

r.patch('/me', requireAuth, ah(async (req, res) => {
  const body = parse(z.object({ name: nameField.optional(), email: email.optional(), currentPassword: z.string().optional() }), req.body);
  if (body.email && body.email !== req.user.email.toLowerCase()) {
    const u = await one('select password_hash from users where id = $1', [req.user.id]);
    if (!body.currentPassword || !(await bcrypt.compare(body.currentPassword, u.password_hash))) throw badRequest('Enter your current password to change your email.');
    if (await one('select 1 from users where lower(email) = $1 and id <> $2', [body.email, req.user.id])) throw conflict('That email is already used by another account.');
  }
  const user = await one(
    `update users set name = coalesce($1, name), email = coalesce($2, email), updated_at = now() where id = $3 returning *`,
    [body.name ?? null, body.email ?? null, req.user.id]
  );
  res.json({ user: publicUser(user) });
}));

r.post('/me/password', requireAuth, ah(async (req, res) => {
  const body = parse(z.object({ currentPassword: z.string().min(1, 'Current password is required'), newPassword: password }), req.body);
  const u = await one('select password_hash from users where id = $1', [req.user.id]);
  if (!(await bcrypt.compare(body.currentPassword, u.password_hash))) throw badRequest('Your current password is incorrect.');
  await query('update users set password_hash = $1, updated_at = now() where id = $2', [await bcrypt.hash(body.newPassword, 12), req.user.id]);
  // Sign out every other device.
  await query('delete from sessions where user_id = $1 and id <> $2', [req.user.id, req.user.session_id]);
  res.json({ ok: true });
}));

r.patch('/me/preferences', requireAuth, ah(async (req, res) => {
  const b = parse(z.object({
    notifyEmail: z.boolean().optional(),
    notifyInApp: z.boolean().optional(),
    notifyDigest: z.boolean().optional(),
    activityVisibleToShared: z.boolean().optional(),
    timezone: timezone.optional(),
  }), req.body);
  const user = await one(
    `update users set notify_email = coalesce($1, notify_email), notify_in_app = coalesce($2, notify_in_app),
       notify_digest = coalesce($3, notify_digest), privacy_activity_visible_to_shared = coalesce($4, privacy_activity_visible_to_shared),
       timezone = coalesce($6, timezone), updated_at = now() where id = $5 returning *`,
    [b.notifyEmail ?? null, b.notifyInApp ?? null, b.notifyDigest ?? null, b.activityVisibleToShared ?? null, req.user.id, b.timezone ?? null]
  );
  res.json({ user: publicUser(user) });
}));

r.post('/me/onboarded', requireAuth, ah(async (req, res) => {
  const user = await one('update users set onboarded = true where id = $1 returning *', [req.user.id]);
  res.json({ user: publicUser(user) });
}));

r.get('/me/export', requireAuth, ah(async (req, res) => {
  const id = req.user.id;
  const data = {
    exportedAt: new Date().toISOString(),
    account: publicUser(req.user),
    subscription: await one('select plan, status, provider, current_period_end, cancel_at_period_end, created_at from subscriptions where user_id = $1', [id]),
    billingHistory: await many('select description, amount_cents, currency, status, provider, created_at from billing_events where user_id = $1 order by created_at', [id]),
    pets: await many('select id, name, species, breed, birth_date, birth_date_approximate, gender, weight_kg, description, dietary_notes, allergies, care_instructions, emergency_contact_name, emergency_contact_phone, vet_name, vet_clinic, vet_phone, vet_address, created_at, updated_at from pets where owner_id = $1 order by created_at', [id]),
    reminders: await many('select id, pet_id, title, category, description, scheduled_at, repeat_frequency, notification, completed, completed_at, created_at from reminders where owner_id = $1 order by scheduled_at', [id]),
    documents: await many('select id, pet_id, title, category, original_name, mime_type, size_bytes, expiration_date, created_at from documents where owner_id = $1 order by created_at', [id]),
    sharedWithOthers: await many('select sa.pet_id, u.email, sa.permission, sa.created_at from shared_access sa join pets p on p.id = sa.pet_id join users u on u.id = sa.user_id where p.owner_id = $1', [id]),
    sharedWithMe: await many('select sa.pet_id, p.name as pet_name, sa.permission, sa.created_at from shared_access sa join pets p on p.id = sa.pet_id where sa.user_id = $1', [id]),
    invitationsSent: await many('select recipient_email, pet_id, permission, status, created_at from invitations where sender_id = $1', [id]),
    sitterLinks: await many('select label, pet_ids, expires_at, revoked_at, view_count, created_at from sitter_shares where owner_id = $1', [id]),
    activity: await many('select activity_type, description, pet_id, created_at from activity where owner_id = $1 or user_id = $1 order by created_at', [id]),
    note: 'Uploaded files and photos are not included in this file. Download documents individually from the Documents page.',
  };
  res.setHeader('Content-Disposition', `attachment; filename="petpocket-export-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(data);
}));

r.delete('/me', requireAuth, ah(async (req, res) => {
  const body = parse(z.object({ password: z.string().min(1, 'Enter your password to confirm') }), req.body);
  const u = await one('select password_hash from users where id = $1', [req.user.id]);
  if (!(await bcrypt.compare(body.password, u.password_hash))) throw badRequest('Your password is incorrect.');
  await cancelProviderSubscription(req.user.id).catch((e) => console.error('[billing] cancel on delete failed', e.message));
  const files = await many(
    `select file_path as p from documents where owner_id = $1 union all select photo_path from pets where owner_id = $1 and photo_path is not null`,
    [req.user.id]
  );
  await query('delete from users where id = $1', [req.user.id]); // cascades to all owned data
  await Promise.all(files.map((f) => removeFile(f.p).catch(() => {})));
  res.clearCookie('pp_session', { path: '/' });
  res.json({ ok: true });
}));

export default r;
