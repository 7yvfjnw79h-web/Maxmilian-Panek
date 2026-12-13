import { one, many } from '../db/pool.js';
import { notFound, forbidden, paymentRequired } from './errors.js';
import { config } from '../config.js';

// Returns 'owner' | 'editor' | 'viewer' | null for a user and pet.
export async function petRole(userId, petId) {
  const row = await one(
    `select p.owner_id, sa.permission
       from pets p
       left join shared_access sa on sa.pet_id = p.id and sa.user_id = $1
      where p.id = $2`,
    [userId, petId]
  );
  if (!row) return null;
  if (row.owner_id === userId) return 'owner';
  return row.permission ?? null;
}

const rank = { viewer: 1, editor: 2, owner: 3 };

// Throws 404 when the user cannot see the pet at all (never leak existence),
// 403 when they can see it but lack the required level.
export async function requirePetRole(userId, petId, min = 'viewer') {
  const role = await petRole(userId, petId);
  if (!role) throw notFound('Pet not found.');
  if (rank[role] < rank[min]) throw forbidden(min === 'owner' ? 'Only the owner can do that.' : 'You have view-only access to this pet.');
  return role;
}

// All pet ids a user can see, with role.
export async function accessiblePets(userId) {
  return many(
    `select id, owner_id, 'owner' as role from pets where owner_id = $1
     union all
     select p.id, p.owner_id, sa.permission as role from shared_access sa join pets p on p.id = sa.pet_id where sa.user_id = $1`,
    [userId]
  );
}

export async function planOf(userId) {
  const s = await one('select plan, status, current_period_end from subscriptions where user_id = $1', [userId]);
  if (!s || s.plan !== 'plus') return 'free';
  if (s.status === 'active') return 'plus';
  // Canceled subscriptions keep Plus until the end of the paid period.
  if (s.status === 'canceled' && s.current_period_end && new Date(s.current_period_end) > new Date()) return 'plus';
  return 'free';
}

export async function requirePlus(ownerId, feature, { isOwner = true } = {}) {
  if ((await planOf(ownerId)) !== 'plus') {
    throw paymentRequired(
      isOwner ? `${feature} is part of PetPocket Plus. Upgrade to unlock it.` : `${feature} needs the pet owner to have PetPocket Plus.`
    );
  }
}

export const limits = config.limits;
