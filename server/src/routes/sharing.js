import { Router } from 'express';
import { z } from 'zod';
import { one, many, tx } from '../db/pool.js';
import { ah, parse, badRequest, notFound, forbidden } from '../lib/errors.js';
import { email, uuid } from '../lib/validate.js';
import { requirePetRole, requirePlus } from '../lib/access.js';
import { logActivity } from '../lib/activity.js';
import { sendMail } from '../lib/mailer.js';
import { config } from '../config.js';

const r = Router();

r.get('/', ah(async (req, res) => {
  const me = req.user;
  const [sent, incoming, grantedByMe, sharedWithMe] = await Promise.all([
    many(`select i.id, i.recipient_email, i.permission, i.status, i.created_at, p.id as pet_id, p.name as pet_name
            from invitations i join pets p on p.id = i.pet_id where i.sender_id = $1 and i.status = 'pending' order by i.created_at desc`, [me.id]),
    many(`select i.id, i.permission, i.created_at, p.id as pet_id, p.name as pet_name, p.species, u.name as sender_name, u.email as sender_email
            from invitations i join pets p on p.id = i.pet_id join users u on u.id = i.sender_id
           where lower(i.recipient_email) = lower($1) and i.status = 'pending' order by i.created_at desc`, [me.email]),
    many(`select sa.id, sa.permission, sa.created_at, p.id as pet_id, p.name as pet_name, u.name as user_name, u.email as user_email
            from shared_access sa join pets p on p.id = sa.pet_id join users u on u.id = sa.user_id
           where p.owner_id = $1 order by u.email, p.name`, [me.id]),
    many(`select sa.id, sa.permission, sa.created_at, p.id as pet_id, p.name as pet_name, p.species, u.name as owner_name
            from shared_access sa join pets p on p.id = sa.pet_id join users u on u.id = p.owner_id
           where sa.user_id = $1 order by p.name`, [me.id]),
  ]);
  const c = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace(/_([a-z])/g, (_, x) => x.toUpperCase()), v]));
  res.json({ sent: sent.map(c), incoming: incoming.map(c), grantedByMe: grantedByMe.map(c), sharedWithMe: sharedWithMe.map(c) });
}));

r.post('/invitations', ah(async (req, res) => {
  const body = parse(z.object({
    email,
    petIds: z.array(uuid).min(1, 'Choose at least one pet').max(50),
    permission: z.enum(['viewer', 'editor']),
  }), req.body);
  await requirePlus(req.user.id, 'Family sharing');
  if (body.email === req.user.email.toLowerCase()) throw badRequest("You can't invite yourself.");
  for (const petId of body.petIds) await requirePetRole(req.user.id, petId, 'owner');

  const created = await tx(async (db) => {
    const out = [];
    for (const petId of body.petIds) {
      // Skip pets this person can already access.
      const { rows: has } = await db.query('select 1 from shared_access sa join users u on u.id = sa.user_id where sa.pet_id = $1 and lower(u.email) = $2', [petId, body.email]);
      if (has.length) continue;
      const { rows } = await db.query(
        `insert into invitations (sender_id, recipient_email, pet_id, permission) values ($1,$2,$3,$4)
         on conflict (pet_id, lower(recipient_email)) where status = 'pending' do update set permission = excluded.permission
         returning id, pet_id`,
        [req.user.id, body.email, petId, body.permission]
      );
      out.push(rows[0]);
    }
    return out;
  });
  if (!created.length) throw badRequest('This person already has access to the selected pets.');
  const pets = await many('select name from pets where id = any($1)', [created.map((c) => c.pet_id)]);
  const names = pets.map((p) => p.name).join(', ');
  await logActivity(null, { userId: req.user.id, ownerId: req.user.id, type: 'sharing_invited', description: `Invited ${body.email} as ${body.permission} for ${names}` });
  await sendMail({
    to: body.email,
    subject: `${req.user.name} shared pet care info with you on PetPocket`,
    text: `Hi,\n\n${req.user.name} invited you to help care for ${names} on PetPocket (${body.permission === 'editor' ? 'can view and edit' : 'view only'}).\n\nSign in or create a free account with this email address to accept:\n${config.appUrl}/app/sharing\n\n— PetPocket`,
  });
  res.status(201).json({ invited: created.length });
}));

async function incomingInvite(user, id) {
  const inv = await one(`select * from invitations where id = $1 and status = 'pending' and lower(recipient_email) = lower($2)`, [id, user.email]);
  if (!inv) throw notFound('Invitation not found or no longer available.');
  return inv;
}

r.post('/invitations/:id/accept', ah(async (req, res) => {
  const inv = await incomingInvite(req.user, parse(uuid, req.params.id));
  const pet = await one('select owner_id, name from pets where id = $1', [inv.pet_id]);
  if (pet.owner_id === req.user.id) throw badRequest('You already own this pet.');
  await tx(async (db) => {
    await db.query(`update invitations set status = 'accepted', responded_at = now() where id = $1`, [inv.id]);
    await db.query(
      `insert into shared_access (user_id, pet_id, permission, granted_by) values ($1,$2,$3,$4)
       on conflict (user_id, pet_id) do update set permission = excluded.permission`,
      [req.user.id, inv.pet_id, inv.permission, inv.sender_id]
    );
    await logActivity(db, { userId: req.user.id, ownerId: pet.owner_id, petId: inv.pet_id, type: 'sharing_accepted', description: `${req.user.name} joined ${pet.name}'s care team as ${inv.permission}` });
  });
  res.json({ ok: true });
}));

r.post('/invitations/:id/decline', ah(async (req, res) => {
  const inv = await incomingInvite(req.user, parse(uuid, req.params.id));
  await one(`update invitations set status = 'declined', responded_at = now() where id = $1 returning id`, [inv.id]);
  res.json({ ok: true });
}));

// Sender cancels a pending invitation.
r.delete('/invitations/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const row = await one(`update invitations set status = 'canceled', responded_at = now() where id = $1 and sender_id = $2 and status = 'pending' returning id`, [id, req.user.id]);
  if (!row) throw notFound('Invitation not found.');
  res.json({ ok: true });
}));

async function accessRow(id) {
  const row = await one('select sa.*, p.owner_id, p.name as pet_name, u.email as user_email from shared_access sa join pets p on p.id = sa.pet_id join users u on u.id = sa.user_id where sa.id = $1', [id]);
  if (!row) throw notFound('Access not found.');
  return row;
}

// Owner changes permission level.
r.patch('/access/:id', ah(async (req, res) => {
  const row = await accessRow(parse(uuid, req.params.id));
  if (row.owner_id !== req.user.id) throw notFound('Access not found.');
  const { permission } = parse(z.object({ permission: z.enum(['viewer', 'editor']) }), req.body);
  await one('update shared_access set permission = $2 where id = $1 returning id', [row.id, permission]);
  await logActivity(null, { userId: req.user.id, ownerId: req.user.id, petId: row.pet_id, type: 'sharing_changed', description: `${row.user_email} is now ${permission} for ${row.pet_name}` });
  res.json({ ok: true });
}));

// Owner revokes access, or the shared user leaves.
r.delete('/access/:id', ah(async (req, res) => {
  const row = await accessRow(parse(uuid, req.params.id));
  if (row.owner_id !== req.user.id && row.user_id !== req.user.id) throw notFound('Access not found.');
  await one('delete from shared_access where id = $1 returning id', [row.id]);
  const self = row.user_id === req.user.id;
  await logActivity(null, {
    userId: req.user.id, ownerId: row.owner_id, petId: row.pet_id, type: 'sharing_revoked',
    description: self ? `${req.user.name} left ${row.pet_name}'s care team` : `Removed ${row.user_email}'s access to ${row.pet_name}`,
  });
  res.json({ ok: true });
}));

export default r;
