import { Router } from 'express';
import { many, one } from '../db/pool.js';
import { ah } from '../lib/errors.js';
import { listPetsFor } from './pets.js';
import { planOf } from '../lib/access.js';

const r = Router();

// Activity a user may see: their own actions, everything on pets they own,
// and — if the owner allows it — activity on pets shared with them.
const ACTIVITY_SQL = `
  select a.id, a.activity_type, a.description, a.created_at, a.pet_id, p.name as pet_name, u.name as actor_name, a.user_id
    from activity a
    left join pets p on p.id = a.pet_id
    left join users u on u.id = a.user_id
   where a.owner_id = $1
      or a.user_id = $1
      or (a.pet_id in (select pet_id from shared_access where user_id = $1)
          and exists (select 1 from users o where o.id = a.owner_id and o.privacy_activity_visible_to_shared))
   order by a.created_at desc
   limit $2`;

export const serializeActivity = (me) => (a) => ({
  id: a.id, type: a.activity_type, description: a.description, createdAt: a.created_at,
  petId: a.pet_id, petName: a.pet_name, actorName: a.user_id === me ? 'You' : a.actor_name,
});

r.get('/', ah(async (req, res) => {
  const me = req.user.id;
  const [pets, upcoming, overdue, activity, plan, pending] = await Promise.all([
    listPetsFor(me),
    many(`select r.id, r.title, r.category, r.scheduled_at, r.pet_id, p.name as pet_name, r.repeat_frequency
             from reminders r join pets p on p.id = r.pet_id
            where r.completed = false and r.scheduled_at >= now()
              and r.pet_id in (select id from pets where owner_id = $1 union select pet_id from shared_access where user_id = $1)
            order by r.scheduled_at limit 6`, [me]),
    many(`select r.id, r.title, r.category, r.scheduled_at, r.pet_id, p.name as pet_name, r.repeat_frequency
             from reminders r join pets p on p.id = r.pet_id
            where r.completed = false and r.scheduled_at < now()
              and r.pet_id in (select id from pets where owner_id = $1 union select pet_id from shared_access where user_id = $1)
            order by r.scheduled_at desc limit 5`, [me]),
    many(ACTIVITY_SQL, [me, 8]),
    planOf(me),
    one(`select count(*)::int as c from invitations where lower(recipient_email) = lower($1) and status = 'pending'`, [req.user.email]),
  ]);
  const rem = (x) => ({ id: x.id, title: x.title, category: x.category, scheduledAt: x.scheduled_at, petId: x.pet_id, petName: x.pet_name, repeatFrequency: x.repeat_frequency });
  res.json({
    plan,
    pets,
    upcoming: upcoming.map(rem),
    overdue: overdue.map(rem),
    activity: activity.map(serializeActivity(me)),
    pendingInvitations: pending.c,
  });
}));

export const activityRouter = Router();
activityRouter.get('/', ah(async (req, res) => {
  const rows = await many(ACTIVITY_SQL, [req.user.id, 100]);
  res.json({ activity: rows.map(serializeActivity(req.user.id)) });
}));

// In-app notifications: incomplete reminders due within 24h or overdue (last 7 days).
export const notificationsRouter = Router();
notificationsRouter.get('/', ah(async (req, res) => {
  if (!req.user.notify_in_app) return res.json({ notifications: [], enabled: false });
  const rows = await many(
    `select r.id, r.title, r.category, r.scheduled_at, p.name as pet_name, r.pet_id
       from reminders r join pets p on p.id = r.pet_id
      where r.completed = false and r.notification <> 'none'
        and r.scheduled_at between now() - interval '7 days' and now() + interval '24 hours'
        and r.pet_id in (select id from pets where owner_id = $1 union select pet_id from shared_access where user_id = $1)
      order by r.scheduled_at limit 20`,
    [req.user.id]
  );
  res.json({
    enabled: true,
    notifications: rows.map((x) => ({ id: x.id, title: x.title, category: x.category, scheduledAt: x.scheduled_at, petName: x.pet_name, petId: x.pet_id, overdue: new Date(x.scheduled_at) < new Date() })),
  });
}));

export default r;
