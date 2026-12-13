import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Minimal .env loader (no dependency). Real environment variables win.
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const env = process.env;
const isProd = env.NODE_ENV === 'production';

export const config = {
  isProd,
  isTest: env.NODE_ENV === 'test',
  port: Number(env.PORT || 4000),
  appUrl: (env.APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
  databaseUrl: env.DATABASE_URL || 'postgres://petpocket:petpocket@localhost:5432/petpocket',
  storageDir: path.resolve(root, env.STORAGE_DIR || 'storage'),
  sessionDays: Number(env.SESSION_DAYS || 30),
  demoMode: env.DEMO_MODE === 'true',
  // Free "demo" upgrades (no payment) are only allowed outside production,
  // unless explicitly enabled. In production without Stripe, upgrades are unavailable.
  allowDemoBilling: env.ALLOW_DEMO_BILLING !== undefined ? env.ALLOW_DEMO_BILLING === 'true' : !isProd,
  smtp: env.SMTP_HOST
    ? { host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), user: env.SMTP_USER, pass: env.SMTP_PASS, from: env.MAIL_FROM || 'PetPocket <no-reply@petpocket.app>' }
    : null,
  stripe: env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID && env.STRIPE_WEBHOOK_SECRET
    ? { secretKey: env.STRIPE_SECRET_KEY, priceId: env.STRIPE_PRICE_ID, webhookSecret: env.STRIPE_WEBHOOK_SECRET }
    : null,
  limits: {
    freePets: 1,
    freeActiveReminders: 5,
    maxUploadBytes: 10 * 1024 * 1024,
    maxPhotoBytes: 5 * 1024 * 1024,
  },
};

if (isProd && config.appUrl.startsWith('http://localhost')) {
  console.warn('[config] APP_URL is not set; links in emails will point to localhost.');
}
