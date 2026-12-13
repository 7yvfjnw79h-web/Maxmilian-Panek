import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { config } from '../config.js';
import { randomToken } from './crypto.js';
import { badRequest } from './errors.js';

// Files live outside the web root and are only ever streamed by
// authenticated, permission-checked routes. Names are random.
const TYPES = {
  'application/pdf': { ext: 'pdf', test: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  'image/png': { ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/jpeg': { ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/webp': { ext: 'webp', test: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
};
export const DOC_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const uploadDocument = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.limits.maxUploadBytes, files: 1 } }).single('file');
export const uploadPhoto = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.limits.maxPhotoBytes, files: 1 } }).single('photo');

// Detect the real type from the file's bytes; the browser-declared type is not trusted.
export function sniff(buffer, allowed) {
  for (const mime of allowed) if (TYPES[mime].test(buffer)) return mime;
  return null;
}

export async function saveFile(ownerId, buffer, allowed) {
  const mime = sniff(buffer, allowed);
  if (!mime) {
    const names = allowed.map((m) => TYPES[m].ext.toUpperCase()).join(', ');
    throw badRequest(`Unsupported file type. Allowed: ${names}.`);
  }
  const rel = path.join(ownerId, `${randomToken(18)}.${TYPES[mime].ext}`);
  const abs = absPath(rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, buffer, { mode: 0o600 });
  return { rel, mime };
}

export function absPath(rel) {
  const abs = path.resolve(config.storageDir, rel);
  if (!abs.startsWith(config.storageDir + path.sep)) throw new Error('Invalid storage path');
  return abs;
}

export async function removeFile(rel) {
  if (!rel) return;
  await fs.rm(absPath(rel), { force: true });
}

export const mimeFromPath = (p) => ({ pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' })[p.split('.').pop()] || 'application/octet-stream';
