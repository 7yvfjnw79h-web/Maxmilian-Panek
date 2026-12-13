import { many, query } from '../db/pool.js';
import { sendMail } from './mailer.js';
import { config } from '../config.js';

// Sends email reminders about one hour before they are due, once per reminder.
// Each reminder is claimed atomically (notified_at) so multiple server
// instances never send duplicates.
export async function runReminderEmails() {
  const due = await many(
    `update reminders r set notified_at = now()
       from pets p, users u
      where p.id = r.pet_id and u.id = r.owner_id
        and r.completed = false and r.notified_at is null and r.notification = 'email'
        and r.scheduled_at <= now() + interval '1 hour' and r.scheduled_at > now() - interval '1 day'
        and u.notify_email = true
      returning r.title, r.scheduled_at, p.name as pet_name, u.email, u.name`
  );
  for (const d of due) {
    await sendMail({
      to: d.email,
      subject: `Reminder: ${d.title} (${d.pet_name})`,
      text: `Hi ${d.name.split(' ')[0]},\n\nThis is your reminder for ${d.pet_name}: ${d.title}\nWhen: ${new Date(d.scheduled_at).toUTCString()}\n\nView it in PetPocket: ${config.appUrl}/app/reminders\n\nYou can change notification settings at any time in Settings.\n— PetPocket`,
    });
  }
  return due.length;
}

export async function cleanup() {
  await query('delete from sessions where expires_at < now()');
  await query("delete from password_resets where expires_at < now() - interval '1 day'");
}

export function startScheduler() {
  const tick = () => runReminderEmails().catch((e) => console.error('[scheduler]', e.message));
  tick();
  setInterval(tick, 60_000).unref();
  setInterval(() => cleanup().catch(() => {}), 3600_000).unref();
}
