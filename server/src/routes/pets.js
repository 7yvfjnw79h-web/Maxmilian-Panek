import { Router } from 'express';
import { z } from 'zod';
import fs from 'node:fs';
import { one, many, query } from '../db/pool.js';
import { ah, parse, badRequest, notFound, paymentRequired } from '../lib/errors.js';
import { optText, reqText, optDate, uuid } from '../lib/validate.js';
import { requirePetRole, planOf, limits } from '../lib/access.js';
import { logActivity } from '../lib/activity.js';
import { uploadPhoto, saveFile, removeFile, absPath, PHOTO_TYPES, mimeFromPath } from '../lib/storage.js';

const r = Router();

const petFields = {
  name: reqText(60, 'Name'),
  species: z.enum(['dog', 'cat', 'other'], { message: 'Choose dog, cat or other' }),
  breed: optText(80),
  birthDate: optDate,
  birthDateApproximate: z.boolean().optional(),
  gender: z.enum(['male', 'female', 'unknown']).nullable().optional(),
  weightKg: z.preprocess((v) => (v === '' || v === undefined ? null : v === null ? null : Number(v)), z.number().positive('must be greater than 0').max(999).nullable().optional()),
  description: optText(2000),
  dietaryNotes: optText(2000),
  allergies: optText(1000),
  careInstructions: optText(4000),
  emergencyContactName: optText(100),
  emergencyContactPhone: optText(40),
  vetName: optText(100),
  vetClinic: optText(120),
  vetPhone: optText(40),
  vetAddress: optText(200),
};
const createSchema = z.object(petFields);
const updateSchema = z.object(petFields).partial();

const cols = {
  name: 'name', species: 'species', breed: 'breed', birthDate: 'birth_date', birthDateApproximate: 'birth_date_approximate',
  gender: 'gender', weightKg: 'weight_kg', description: 'description', dietaryNotes: 'dietary_notes', allergies: 'allergies',
  careInstructions: 'care_instructions', emergencyContactName: 'emergency_contact_name', emergencyContactPhone: 'emergency_contact_phone',
  vetName: 'vet_name', vetClinic: 'vet_clinic', vetPhone: 'vet_phone', vetAddress: 'vet_address',
};

export function serializePet(p) {
  return {
    id: p.id,
    ownerId: p.owner_id,
    ownerName: p.owner_name ?? undefined,
    role: p.role ?? 'owner',
    name: p.name,
    species: p.species,
    breed: p.breed,
    birthDate: p.birth_date,
    birthDateApproximate: p.birth_date_approximate,
    gender: p.gender,
    weightKg: p.weight_kg,
    description: p.description,
    dietaryNotes: p.dietary_notes,
    allergies: p.allergies,
    careInstructions: p.care_instructions,
    emergencyContactName: p.emergency_contact_name,
    emergencyContactPhone: p.emergency_contact_phone,
    vetName: p.vet_name,
    vetClinic: p.vet_clinic,
    vetPhone: p.vet_phone,
    vetAddress: p.vet_address,
    photoUrl: p.photo_path ? `/api/pets/${p.id}/photo?v=${new Date(p.updated_at).getTime()}` : null,
    nextReminder: p.next_reminder_at ? { title: p.next_reminder_title, scheduledAt: p.next_reminder_at } : null,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

const PET_SELECT = `
  select p.*, x.role, u.name as owner_name, nr.title as next_reminder_title, nr.scheduled_at as next_reminder_at
    from (
      select id as pet_id, 'owner'::text as role from pets where owner_id = $1
      union all
      select pet_id, permission from shared_access where user_id = $1
    ) x
    join pets p on p.id = x.pet_id
    join users u on u.id = p.owner_id
    left join lateral (
      select title, scheduled_at from reminders r
       where r.pet_id = p.id and r.completed = false and r.scheduled_at >= now() - interval '1 day'
       order by scheduled_at limit 1
    ) nr on true`;

export async function listPetsFor(userId) {
  return (await many(`${PET_SELECT} order by (x.role = 'owner') desc, p.created_at`, [userId])).map(serializePet);
}

r.get('/', ah(async (req, res) => {
  res.json({ pets: await listPetsFor(req.user.id) });
}));

r.post('/', ah(async (req, res) => {
  const body = parse(createSchema, req.body);
  if ((await planOf(req.user.id)) === 'free') {
    const { count } = await one('select count(*)::int as count from pets where owner_id = $1', [req.user.id]);
    if (count >= limits.freePets) throw paymentRequired('The Free plan includes one pet. Upgrade to PetPocket Plus to add more.');
  }
  const keys = Object.keys(body).filter((k) => body[k] !== undefined);
  const pet = await one(
    `insert into pets (owner_id, ${keys.map((k) => cols[k]).join(', ')}) values ($1, ${keys.map((_, i) => `$${i + 2}`).join(', ')}) returning *`,
    [req.user.id, ...keys.map((k) => body[k])]
  );
  await logActivity(null, { userId: req.user.id, ownerId: req.user.id, petId: pet.id, type: 'pet_added', description: `Added ${pet.name} to PetPocket` });
  res.status(201).json({ pet: serializePet(pet) });
}));

r.get('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const p = await one(`${PET_SELECT} where p.id = $2`, [req.user.id, id]);
  if (!p) throw notFound('Pet not found.');
  res.json({ pet: serializePet(p) });
}));

r.patch('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  await requirePetRole(req.user.id, id, 'editor');
  const body = parse(updateSchema, req.body);
  const keys = Object.keys(body).filter((k) => body[k] !== undefined);
  if (!keys.length) throw badRequest('Nothing to update.');
  const pet = await one(
    `update pets set ${keys.map((k, i) => `${cols[k]} = $${i + 2}`).join(', ')}, updated_at = now() where id = $1 returning *`,
    [id, ...keys.map((k) => body[k])]
  );
  await logActivity(null, { userId: req.user.id, ownerId: pet.owner_id, petId: id, type: 'pet_updated', description: `Updated ${pet.name}'s profile` });
  const full = await one(`${PET_SELECT} where p.id = $2`, [req.user.id, id]);
  res.json({ pet: serializePet(full) });
}));

r.delete('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  await requirePetRole(req.user.id, id, 'owner');
  const files = await many('select file_path as p from documents where pet_id = $1 union all select photo_path from pets where id = $1 and photo_path is not null', [id]);
  const pet = await one('delete from pets where id = $1 returning name', [id]);
  await Promise.all(files.map((f) => removeFile(f.p).catch(() => {})));
  await logActivity(null, { userId: req.user.id, ownerId: req.user.id, type: 'pet_deleted', description: `Removed ${pet.name}'s profile` });
  res.json({ ok: true });
}));

// ---------- Photo ----------

r.post('/:id/photo', ah(async (req, res, next) => {
  const id = parse(uuid, req.params.id);
  await requirePetRole(req.user.id, id, 'editor');
  uploadPhoto(req, res, async (err) => {
    try {
      if (err) throw badRequest(err.code === 'LIMIT_FILE_SIZE' ? 'Photo is too large (max 5 MB).' : 'Upload failed.');
      if (!req.file) throw badRequest('Choose a photo to upload.');
      const pet = await one('select owner_id, photo_path, name from pets where id = $1', [id]);
      const { rel } = await saveFile(pet.owner_id, req.file.buffer, PHOTO_TYPES);
      const updated = await one('update pets set photo_path = $1, updated_at = now() where id = $2 returning *', [rel, id]);
      await removeFile(pet.photo_path).catch(() => {});
      await logActivity(null, { userId: req.user.id, ownerId: pet.owner_id, petId: id, type: 'pet_updated', description: `New photo for ${pet.name}` });
      res.json({ pet: serializePet(updated) });
    } catch (e) { next(e); }
  });
}));

r.delete('/:id/photo', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  await requirePetRole(req.user.id, id, 'editor');
  const pet = await one('select photo_path from pets where id = $1', [id]);
  await query('update pets set photo_path = null, updated_at = now() where id = $1', [id]);
  await removeFile(pet.photo_path).catch(() => {});
  res.json({ ok: true });
}));

r.get('/:id/photo', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  await requirePetRole(req.user.id, id, 'viewer');
  const pet = await one('select photo_path from pets where id = $1', [id]);
  if (!pet?.photo_path) throw notFound('No photo.');
  sendPrivateFile(res, pet.photo_path);
}));

export function sendPrivateFile(res, rel, { download = false, filename } = {}) {
  const abs = absPath(rel);
  if (!fs.existsSync(abs)) throw notFound('File not found.');
  res.setHeader('Content-Type', mimeFromPath(rel));
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Images get a locked-down CSP. PDFs are left to the browser's built-in viewer,
  // which a sandbox CSP would disable.
  if (!rel.endsWith('.pdf')) res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
  const safe = (filename || 'file').replace(/[^\w.\- ]+/g, '_');
  res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${safe}"`);
  fs.createReadStream(abs).pipe(res);
}

export default r;
