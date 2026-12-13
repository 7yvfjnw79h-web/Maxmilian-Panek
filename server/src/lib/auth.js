import { one, query } from '../db/pool.js';
import { config } from '../config.js';
import { randomToken, sha256 } from './crypto.js';
import { unauthorized } from './errors.js';

export const COOKIE = 'pp_session';

export async function createSession(res, userId, userAgent) {
  const token = randomToken(32);
  const expires = new Date(Date.now() + config.sessionDays * 86400_000);
  await query('insert into sessions (user_id, token_hash, user_agent, expires_at) values ($1,$2,$3,$4)', [
    userId, sha256(token), (userAgent || '').slice(0, 200), expires,
  ]);
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    expires,
    path: '/',
  });
}

export async function destroySession(req, res) {
  const token = req.cookies?.[COOKIE];
  if (token) await query('delete from sessions where token_hash = $1', [sha256(token)]);
  res.clearCookie(COOKIE, { path: '/' });
}

// Loads req.user when a valid session cookie is present.
export async function loadUser(req, _res, next) {
  try {
    const token = req.cookies?.[COOKIE];
    if (token) {
      const user = await one(
        `select u.id, u.email, u.name, u.onboarded, u.notify_email, u.notify_in_app, u.notify_digest,
                u.privacy_activity_visible_to_shared, u.timezone, u.created_at, s.id as session_id
           from sessions s join users u on u.id = s.user_id
          where s.token_hash = $1 and s.expires_at > now()`,
        [sha256(token)]
      );
      if (user) req.user = user;
    }
    next();
  } catch (e) {
    next(e);
  }
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

export function publicUser(u) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    firstName: u.name.split(' ')[0],
    onboarded: u.onboarded,
    timezone: u.timezone,
    createdAt: u.created_at,
    preferences: {
      notifyEmail: u.notify_email,
      notifyInApp: u.notify_in_app,
      notifyDigest: u.notify_digest,
      activityVisibleToShared: u.privacy_activity_visible_to_shared,
    },
  };
}
