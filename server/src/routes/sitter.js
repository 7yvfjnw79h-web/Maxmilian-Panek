import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import { one, many, query } from '../db/pool.js';
import { ah, parse, badRequest, notFound } from '../lib/errors.js';
import { optText, reqText, uuid } from '../lib/validate.js';
import { requirePlus } from '../lib/access.js';
import { logActivity } from '../lib/activity.js';
import { randomToken, sha256 } from '../lib/crypto.js';
import { sendPrivateFile } from './pets.js';
import { config } from '../config.js';

// Owner-side management (authenticated).
export const sitterRouter = Router();

const serialize = (s, token) => ({
  id: s.id,
  label: s.label,
  petIds: s.pet_ids,
  notes: s.notes,
  appointmentsDays: s.appointments_days,
  expiresAt: s.expires_at,
  revokedAt: s.revoked_at,
  lastViewedAt: s.last_viewed_at,
  viewCount: s.view_count,
  createdAt: s.created_at,
  status: s.revoked_at ? 'revoked' : new Date(s.expires_at) <= new Date() ? 'expired' : 'active',
  ...(token ? { url: `${config.appUrl}/sitter/${token}` } : {}),
});

sitterRouter.get('/', ah(async (req, res) => {
  const rows = await many('select * from sitter_shares where owner_id = $1 order by created_at desc', [req.user.id]);
  res.json({ shares: rows.map((s) => serialize(s)) });
}));

sitterRouter.post('/', ah(async (req, res) => {
  await requirePlus(req.user.id, 'Pet-sitter sharing');
  const body = parse(z.object({
    label: reqText(80, 'Name'),
    petIds: z.array(uuid).min(1, 'Choose at least one pet').max(20),
    notes: optText(4000),
    appointmentsDays: z.coerce.number().int().min(0).max(90).default(14),
    expiresAt: z.string().datetime({ offset: true, message: 'Choose an expiry date' }),
  }), req.body);
  const exp = new Date(body.expiresAt);
  if (exp <= new Date()) throw badRequest('The expiry date must be in the future.');
  if (exp > new Date(Date.now() + 90 * 86400_000)) throw badRequest('Links can last at most 90 days.');
  const owned = await many('select id from pets where owner_id = $1 and id = any($2)', [req.user.id, body.petIds]);
  if (owned.length !== new Set(body.petIds).size) throw notFound('Pet not found.');
  const token = randomToken(32);
  const row = await one(
    `insert into sitter_shares (owner_id, token_hash, label, pet_ids, notes, appointments_days, expires_at) values ($1,$2,$3,$4,$5,$6,$7) returning *`,
    [req.user.id, sha256(token), body.label, [...new Set(body.petIds)], body.notes ?? null, body.appointmentsDays, exp]
  );
  await logActivity(null, { userId: req.user.id, ownerId: req.user.id, type: 'sitter_link_created', description: `Created pet-sitter link "${body.label}"` });
  // The token is only returned once; only its hash is stored.
  res.status(201).json({ share: serialize(row, token) });
}));

sitterRouter.post('/:id/revoke', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const row = await one('update sitter_shares set revoked_at = coalesce(revoked_at, now()) where id = $1 and owner_id = $2 returning *', [id, req.user.id]);
  if (!row) throw notFound('Link not found.');
  await logActivity(null, { userId: req.user.id, ownerId: req.user.id, type: 'sitter_link_revoked', description: `Revoked pet-sitter link "${row.label}"` });
  res.json({ share: serialize(row) });
}));

sitterRouter.delete('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const row = await one('delete from sitter_shares where id = $1 and owner_id = $2 returning id', [id, req.user.id]);
  if (!row) throw notFound('Link not found.');
  res.json({ ok: true });
}));

// ---------- Public, read-only page data ----------
export const publicSitterRouter = Router();
publicSitterRouter.use(rateLimit({ windowMs: 60_000, limit: config.isTest ? 1000 : 60, standardHeaders: 'draft-7', legacyHeaders: false }));

async function activeShare(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) throw notFound('This link is invalid or has expired.');
  const s = await one('select * from sitter_shares where token_hash = $1 and revoked_at is null and expires_at > now()', [sha256(token)]);
  if (!s) throw notFound('This link is invalid, expired or was revoked by the owner.');
  return s;
}

publicSitterRouter.get('/:token', ah(async (req, res) => {
  const s = await activeShare(req.params.token);
  await query('update sitter_shares set view_count = view_count + 1, last_viewed_at = now() where id = $1', [s.id]);
  const owner = await one('select name from users where id = $1', [s.owner_id]);
  // Pets must still belong to the owner (and exist).
  const pets = await many(
    `select id, name, species, breed, birth_date, photo_path, updated_at, dietary_notes, allergies, care_instructions,
            emergency_contact_name, emergency_contact_phone, vet_name, vet_clinic, vet_phone, vet_address
       from pets where owner_id = $1 and id = any($2) order by name`,
    [s.owner_id, s.pet_ids]
  );
  const appts = s.appointments_days > 0 ? await many(
    `select pet_id, title, category, scheduled_at, description from reminders
      where pet_id = any($1) and completed = false and scheduled_at >= now() - interval '12 hours'
        and scheduled_at < now() + ($2 || ' days')::interval
      order by scheduled_at limit 50`,
    [pets.map((p) => p.id), String(s.appointments_days)]
  ) : [];
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.json({
    label: s.label,
    ownerFirstName: owner.name.split(' ')[0],
    notes: s.notes,
    expiresAt: s.expires_at,
    pets: pets.map((p) => ({
      id: p.id, name: p.name, species: p.species, breed: p.breed, birthDate: p.birth_date,
      photoUrl: p.photo_path ? `/api/public/sitter/${req.params.token}/pets/${p.id}/photo?v=${new Date(p.updated_at).getTime()}` : null,
      dietaryNotes: p.dietary_notes, allergies: p.allergies, careInstructions: p.care_instructions,
      emergencyContactName: p.emergency_contact_name, emergencyContactPhone: p.emergency_contact_phone,
      vetName: p.vet_name, vetClinic: p.vet_clinic, vetPhone: p.vet_phone, vetAddress: p.vet_address,
    })),
    appointments: appts.map((a) => ({ petId: a.pet_id, title: a.title, category: a.category, scheduledAt: a.scheduled_at, description: a.description })),
  });
}));

publicSitterRouter.get('/:token/pets/:petId/photo', ah(async (req, res) => {
  const s = await activeShare(req.params.token);
  const petId = parse(uuid, req.params.petId);
  if (!s.pet_ids.includes(petId)) throw notFound();
  const p = await one('select photo_path from pets where id = $1 and owner_id = $2', [petId, s.owner_id]);
  if (!p?.photo_path) throw notFound();
  sendPrivateFile(res, p.photo_path);
}));
