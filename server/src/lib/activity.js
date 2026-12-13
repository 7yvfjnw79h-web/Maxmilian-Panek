import { query } from '../db/pool.js';

export async function logActivity(db, { userId, ownerId, petId = null, type, description }) {
  await (db || { query }).query(
    'insert into activity (user_id, owner_id, pet_id, activity_type, description) values ($1,$2,$3,$4,$5)',
    [userId, ownerId, petId, type, description]
  );
}
