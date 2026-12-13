import { Router } from 'express';
import { z } from 'zod';
import { one, many } from '../db/pool.js';
import { ah, parse, badRequest, notFound } from '../lib/errors.js';
import { reqText, optDate, uuid } from '../lib/validate.js';
import { requirePetRole, requirePlus } from '../lib/access.js';
import { logActivity } from '../lib/activity.js';
import { uploadDocument, saveFile, removeFile, DOC_TYPES } from '../lib/storage.js';
import { sendPrivateFile } from './pets.js';

// Documents are private to the pet's owner. They are never shown to
// family members or on pet-sitter pages.
const r = Router();

export const DOC_CATEGORIES = ['vaccination', 'vet_invoice', 'insurance', 'adoption', 'other'];

const serialize = (d) => ({
  id: d.id,
  petId: d.pet_id,
  petName: d.pet_name,
  title: d.title,
  category: d.category,
  originalName: d.original_name,
  mimeType: d.mime_type,
  sizeBytes: d.size_bytes,
  expirationDate: d.expiration_date,
  createdAt: d.created_at,
  fileUrl: `/api/documents/${d.id}/file`,
});

const SELECT = 'select d.*, p.name as pet_name from documents d join pets p on p.id = d.pet_id';

r.get('/', ah(async (req, res) => {
  const q = parse(z.object({ pet: uuid.optional(), category: z.enum(DOC_CATEGORIES).optional(), q: z.string().max(100).optional() }), req.query);
  const params = [req.user.id];
  const where = ['d.owner_id = $1'];
  if (q.pet) { params.push(q.pet); where.push(`d.pet_id = $${params.length}`); }
  if (q.category) { params.push(q.category); where.push(`d.category = $${params.length}`); }
  if (q.q) { params.push(q.q.replace(/[%_\\]/g, '\\$&')); where.push(`(d.title ilike '%' || $${params.length} || '%' or d.original_name ilike '%' || $${params.length} || '%')`); }
  const rows = await many(`${SELECT} where ${where.join(' and ')} order by d.created_at desc`, params);
  res.json({ documents: rows.map(serialize) });
}));

const meta = z.object({
  petId: uuid,
  title: reqText(120, 'Title'),
  category: z.enum(DOC_CATEGORIES, { message: 'Choose a category' }),
  expirationDate: optDate,
});

r.post('/', ah(async (req, res, next) => {
  await requirePlus(req.user.id, 'Document organization');
  uploadDocument(req, res, async (err) => {
    try {
      if (err) throw badRequest(err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 10 MB).' : 'Upload failed.');
      if (!req.file) throw badRequest('Choose a file to upload.');
      const body = parse(meta, req.body);
      await requirePetRole(req.user.id, body.petId, 'owner');
      const { rel, mime } = await saveFile(req.user.id, req.file.buffer, DOC_TYPES);
      const doc = await one(
        `insert into documents (pet_id, owner_id, title, category, file_path, original_name, mime_type, size_bytes, expiration_date)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
        [body.petId, req.user.id, body.title, body.category, rel, req.file.originalname.slice(0, 200), mime, req.file.size, body.expirationDate ?? null]
      );
      const full = await one(`${SELECT} where d.id = $1`, [doc.id]);
      await logActivity(null, { userId: req.user.id, ownerId: req.user.id, petId: body.petId, type: 'document_added', description: `Uploaded "${body.title}" for ${full.pet_name}` });
      res.status(201).json({ document: serialize(full) });
    } catch (e) { next(e); }
  });
}));

async function ownDoc(userId, id) {
  const d = await one(`${SELECT} where d.id = $1 and d.owner_id = $2`, [id, userId]);
  if (!d) throw notFound('Document not found.');
  return d;
}

r.patch('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  await ownDoc(req.user.id, id);
  const body = parse(meta.partial(), req.body);
  if (body.petId) await requirePetRole(req.user.id, body.petId, 'owner');
  await one(
    `update documents set pet_id = coalesce($2, pet_id), title = coalesce($3, title), category = coalesce($4, category),
       expiration_date = case when $5::boolean then $6::date else expiration_date end where id = $1 returning id`,
    [id, body.petId ?? null, body.title ?? null, body.category ?? null, body.expirationDate !== undefined, body.expirationDate ?? null]
  );
  res.json({ document: serialize(await ownDoc(req.user.id, id)) });
}));

r.get('/:id/file', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const d = await ownDoc(req.user.id, id);
  sendPrivateFile(res, d.file_path, { download: req.query.download === '1', filename: d.original_name });
}));

r.delete('/:id', ah(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const d = await ownDoc(req.user.id, id);
  await one('delete from documents where id = $1 returning id', [id]);
  await removeFile(d.file_path).catch(() => {});
  await logActivity(null, { userId: req.user.id, ownerId: req.user.id, petId: d.pet_id, type: 'document_deleted', description: `Deleted document "${d.title}"` });
  res.json({ ok: true });
}));

export default r;
