// Creates a clearly labelled demo account with sample data.
// Refuses to run unless DEMO_MODE=true, so it can't pollute a real database by accident.
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { migrate } from '../src/db/migrate.js';
import { pool, one, query } from '../src/db/pool.js';

if (!config.demoMode) {
  console.error('Refusing to seed: set DEMO_MODE=true (demo environments only).');
  process.exit(1);
}
await migrate();
const PASSWORD = 'petpocket-demo';
const day = (d, h = 9, m = 0) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, m, 0, 0); return x; };

async function user(name, email, plan) {
  await query('delete from users where lower(email) = $1', [email]);
  const u = await one('insert into users (name, email, password_hash, onboarded) values ($1,$2,$3,true) returning id', [name, email, await bcrypt.hash(PASSWORD, 10)]);
  await query(`insert into subscriptions (user_id, plan, status, provider, current_period_end) values ($1,$2,'active',$3, now() + interval '1 month')`, [u.id, plan, plan === 'plus' ? 'demo' : 'none']);
  return u.id;
}

const emma = await user('Emma Demo', 'demo@petpocket.app', 'plus');
const tom = await user('Tom Demo', 'family@petpocket.app', 'free');

const pet = (p) => one(
  `insert into pets (owner_id, name, species, breed, birth_date, gender, weight_kg, description, dietary_notes, allergies, care_instructions, emergency_contact_name, emergency_contact_phone, vet_name, vet_clinic, vet_phone, vet_address)
   values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'Tom Demo','+353 87 000 0000','Dr. Aoife Byrne','Riverside Vets','+353 1 000 0000','12 River Rd, Dublin') returning id`,
  [emma, ...p]);
const biscuit = (await pet(['Biscuit', 'dog', 'Golden Retriever', '2021-04-10', 'male', 31.5, 'Gentle, loves swimming and tennis balls.', '2 cups of kibble at 7:30 and 18:00.', 'None known', 'Two walks a day. Keep away from chocolate and grapes.'])).id;
const luna = (await pet(['Luna', 'cat', 'British Shorthair', '2023-02-01', 'female', 4.2, 'Indoor cat, shy with strangers.', '40g wet food at 8:00 and 18:00. Fresh water daily.', 'Chicken', 'Flea tablet monthly. Hides under the bed when anxious — leave her be.'])).id;

const rem = (petId, title, category, at, repeat = 'none', completed = false) => query(
  `insert into reminders (pet_id, owner_id, created_by, title, category, scheduled_at, repeat_frequency, completed, completed_at) values ($1,$2,$2,$3,$4,$5,$6,$7, case when $7 then now() end)`,
  [petId, emma, title, category, at, repeat, completed]);
await rem(biscuit, 'Annual vaccinations', 'vaccination', day(1, 10, 30), 'yearly');
await rem(luna, 'Flea & tick tablet', 'medication', day(3, 8), 'monthly');
await rem(biscuit, 'Grooming at Fur & Co.', 'grooming', day(5, 14));
await rem(biscuit, 'Dental check-up', 'vet', day(12, 9, 15));
await rem(luna, 'Weigh-in', 'general', day(-4, 18), 'none', true);
await query(`insert into shared_access (user_id, pet_id, permission, granted_by) values ($1,$2,'editor',$3)`, [tom, biscuit, emma]);
await query(`insert into activity (user_id, owner_id, pet_id, activity_type, description) values ($1,$1,$2,'pet_added','Added Biscuit to PetPocket'),($1,$1,$3,'pet_added','Added Luna to PetPocket'),($4,$1,$2,'sharing_accepted','Tom Demo joined Biscuit''s care team as editor')`, [emma, biscuit, luna, tom]);

console.log(`Demo data ready. Log in as demo@petpocket.app or family@petpocket.app with password "${PASSWORD}".`);
await pool.end();
