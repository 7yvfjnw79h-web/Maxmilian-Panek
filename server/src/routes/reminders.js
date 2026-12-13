import { Router } from 'express';
import { z } from 'zod';
import { one, many, tx } from '../db/pool.js';
import { ah, parse, badRequest, notFound, paymentRequired } from '../lib/errors.js';
import { optText, reqText, uuid } from '../lib/validate.js';
import { requirePetRole, planOf, limits } from '../lib/access.js';
import { logActivity } from '../lib/activity.js';
import { nextOccurrence } from '../lib/repeat.js';

const r = Router();

export const CATEGORIES = ['vet', 'vaccination', 'grooming', 'medication', 'feeding', 'general'];
const CATEGORY_LABEL = { vet: 'vet appointment', vaccination: 'vaccination', grooming: 'grooming', medication: 'medication', feeding: 'feeding', general: 'care' };

const fields = {
  petId: uuid,
  title: reqText(120, 'Title'),
  description: optText(2000),
  category: z.enum(CATEGORIES, { message: 'Choose a category' }),
  scheduledAt: z.string().datetime({ offset: true, message: 'Choose a valid date and time' }),
  repeatFrequency: z.enum(['none', 'daily', 'weekly', 'monthly', 'yearly']),
  notification: z.enum(['none', 'in_app', 'email']),
};
// Defaults apply on create only; a partial update must never reset omitted fields.
const createSchema = z.object({
  ...fields,
  repeatFrequency: fields.repeatFrequency.default('none'),
  notification: fields.notification.default('in_app'),
});
const updateSchema = z.object(fields).partial();

export function serializeReminder(x) {
  return {
    id: x.id,
    petId: x.pet_id,
    petName: x.pet_name,
    petSpecies: x.pet_species,
    ownerId: x.owner_id,
    role: x.role,
    title: x.title,
    description: x.description,
    category: x.category,
    scheduledAt: x.scheduled_at,
    repeatFrequency: x.repeat_frequency,
    notification: x.notification,
    completed: x.completed,
    completedAt: x.completed_at,
    createdAt: x.created_at,
  };
}

// Only reminders of pets the user owns or has shared access to.
const BASE = `
  select r.*, p.name as pet_name, p.species as pet_species, x.role
    from reminders r
    join pets p on p.id = r.pet_id
    join (
      select id as pet_id, 'owner'::text as role from pets where owner_id = $1
      union all
      select pet_id, permission from shared_access where user_id = $1
    ) x on x.pet_id = r.pet_id`;

async function activeCount(ownerId) {
  return (await one('select count(*)::int as c from reminders where owner_id = $1 and completed = false', [ownerId])).c;
}

async function enforceReminderLimit(ownerId, isOwner) {
  if ((await planOf(ownerId)) === 'free' && (await activeCount(ownerId)) >= limits.freeActiveReminders) {
    throw paymentRequired(
      isOwner
        ? `The Free plan includes up to ${limits.freeActiveReminders} active reminders. Complete one or upgrade to Plus for unlimited reminders.`
        : `This pet's owner has reached their reminder limit on the Free plan.`
    );
  }
}

r.get('/', ah(async (req, res) => {
  const q = parse(z.object({
    pet: uuid.optional(),
    category: z.enum(CATEGORIES).optional(),
    status: z.enum(['upcoming', 'past', 'completed', 'all']).default('all'),
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
    q: z.string().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(500).default(300),
  }), req.query);
  const where = [];
  const params = [req.user.id];
  const add = (sql, v) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)); };
  if (q.pet) add('r.pet_id = ?', q.pet);
  if (q.category) add('r.category = ?', q.category);
  if (q.from) add('r.scheduled_at >= ?', q.from);
  if (q.to) add('r.scheduled_at < ?', q.to);
  if (q.q) add("(r.title ilike '%' || ? || '%')", q.q.replace(/[%_\\]/g, '\\$&'));
  if (q.status === 'upcoming') where.push('r.completed = false and r.scheduled_at >= date_trunc(\'day\', now())');
  if (q.status === 'past') where.push('(r.completed = true or r.scheduled_at < date_trunc(\'day\', now()))');
  if (q.status === 'completed') where.push('r.completed = true');
  const order = q.status === 'past' || q.status === 'completed' ? 'r.scheduled_at desc' : 'r.scheduled_at asc';
  params.push(q.limit);
  const rows = await many(`${BASE} ${where.length ? 'where ' + where.join(' and ') : ''} order by ${order} limit $${params.length}`, params);
  res.json({ reminders: rows.map(serializeReminder) });
}));

r.post('/', ah(async (req, res) => {
  const body = parse(createSchema, req.body);
  const role = await requirePetRole(req.user.id, body.petId, 'editor');
  const pet = await one('select owner_id, name from pets where id = $1', [body.petId]);
  await enforceReminderLimit(pet.owner_id, role === 'owner');
  const row = await one(
    `insert into reminders (pet_id, owner_id, created_by, title, description, category, scheduled_at, repeat_frequency, notification)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [body.petId, pet.owner_id, req.user.id, body.title, body.description ?? null, body.category, body.scheduledAt, body.repeatFrequency, body.notification]
  );
  await logActivity(null, { userId: req.user.id, ownerId: pet.owner_id, petId: body.petId, type: 'reminder_added', description: `New ${CATEGORY_LABEL[body.category]} reminder for ${pet.name}: ${body.title}` });
  const full = await one(`${BASE} where r.id = $2`, [req.user.id, row.id]);
  res.status(201).json({ reminder: serializeReminder(full) });
}));

async function loadForEdit(userId, id) {
  const rem = await one(`${BASE} where r.id = $2`, [userId, id]);
  if (!rem) throw notFound('Reminder not found.');
  await requirePetRole(userId, rem.pet_id, 'editor');
  return rem;
}

r.get('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const rem = await one(`${BASE} where r.id = $2`, [req.user.id, id]);
  if (!rem) throw notFound('Reminder not found.');
  res.json({ reminder: serializeReminder(rem) });
}));

r.patch('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const rem = await loadForEdit(req.user.id, id);
  const body = parse(updateSchema, req.body);
  if (body.petId && body.petId !== rem.pet_id) {
    // Moving a reminder: must be able to edit the target pet, and it must belong to the same owner.
    await requirePetRole(req.user.id, body.petId, 'editor');
    const target = await one('select owner_id from pets where id = $1', [body.petId]);
    if (target.owner_id !== rem.owner_id) throw badRequest('Reminders can only be moved between pets with the same owner.');
  }
  const map = { petId: 'pet_id', title: 'title', description: 'description', category: 'category', scheduledAt: 'scheduled_at', repeatFrequency: 'repeat_frequency', notification: 'notification' };
  const keys = Object.keys(body).filter((k) => body[k] !== undefined);
  if (!keys.length) throw badRequest('Nothing to update.');
  const resetNotify = body.scheduledAt && new Date(body.scheduledAt).getTime() !== new Date(rem.scheduled_at).getTime();
  await one(
    `update reminders set ${keys.map((k, i) => `${map[k]} = $${i + 2}`).join(', ')}${resetNotify ? ', notified_at = null' : ''}, updated_at = now() where id = $1 returning id`,
    [id, ...keys.map((k) => body[k])]
  );
  await logActivity(null, { userId: req.user.id, ownerId: rem.owner_id, petId: body.petId || rem.pet_id, type: 'reminder_updated', description: `Updated reminder: ${body.title || rem.title}` });
  res.json({ reminder: serializeReminder(await one(`${BASE} where r.id = $2`, [req.user.id, id])) });
}));

r.post('/:id/complete', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const rem = await loadForEdit(req.user.id, id);
  const { completed } = parse(z.object({ completed: z.boolean().default(true) }), req.body || {});
  let next = null;
  await tx(async (db) => {
    await db.query('update reminders set completed = $2, completed_at = case when $2 then now() else null end, updated_at = now() where id = $1', [id, completed]);
    // Completing a repeating reminder schedules the next occurrence (once).
    if (completed && !rem.completed && rem.repeat_frequency !== 'none') {
      const at = nextOccurrence(rem.scheduled_at, rem.repeat_frequency);
      const { rows } = await db.query(
        `insert into reminders (pet_id, owner_id, created_by, title, description, category, scheduled_at, repeat_frequency, notification)
         select pet_id, owner_id, $2, title, description, category, $3, repeat_frequency, notification from reminders where id = $1
         and not exists (select 1 from reminders r2 where r2.pet_id = reminders.pet_id and r2.title = reminders.title and r2.scheduled_at = $3)
         returning id`,
        [id, req.user.id, at]
      );
      next = rows[0]?.id ?? null;
    }
    if (completed && !rem.completed) {
      await logActivity(db, { userId: req.user.id, ownerId: rem.owner_id, petId: rem.pet_id, type: 'reminder_completed', description: `Completed: ${rem.title} (${rem.pet_name})` });
    }
  });
  res.json({
    reminder: serializeReminder(await one(`${BASE} where r.id = $2`, [req.user.id, id])),
    next: next ? serializeReminder(await one(`${BASE} where r.id = $2`, [req.user.id, next])) : null,
  });
}));

r.delete('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const rem = await loadForEdit(req.user.id, id);
  await one('delete from reminders where id = $1 returning id', [id]);
  await logActivity(null, { userId: req.user.id, ownerId: rem.owner_id, petId: rem.pet_id, type: 'reminder_deleted', description: `Deleted reminder: ${rem.title}` });
  res.json({ ok: true });
}));

export default r;
