import nodemailer from 'nodemailer';
import { config } from '../config.js';

let transport = null;
if (config.smtp) {
  transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
}

// When no SMTP server is configured, mail goes to an in-memory dev outbox
// (visible at /dev/outbox in development) instead of being sent.
const outbox = [];
export const mailMode = () => (transport ? 'smtp' : 'dev-outbox');
export const getOutbox = () => outbox;

export async function sendMail({ to, subject, text }) {
  if (transport) {
    try {
      await transport.sendMail({ from: config.smtp.from, to, subject, text });
    } catch (e) {
      console.error('[mail] send failed:', e.message);
    }
    return;
  }
  outbox.unshift({ to, subject, text, at: new Date().toISOString() });
  outbox.length = Math.min(outbox.length, 50);
  if (!config.isTest) console.log(`[mail:dev-outbox] to=${to} subject="${subject}"`);
}
