import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, signup, PNG, PDF } from './helpers.js';
import { getOutbox } from '../src/lib/mailer.js';
import { runReminderEmails } from '../src/lib/scheduler.js';

let srv, base, alice, bob, carol;
const future = (days = 3) => new Date(Date.now() + days * 86400_000).toISOString();
const upload = (file, name, type, fields) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields || {})) fd.append(k, v);
  fd.append(Object.keys(fields || {}).length ? 'file' : 'photo', new Blob([file], { type }), name);
  return fd;
};

before(async () => {
  srv = await startServer();
  base = srv.base;
  alice = await signup(base, 'Alice Owner', 'alice@example.com');
  bob = await signup(base, 'Bob Stranger', 'bob@example.com');
  carol = await signup(base, 'Carol Family', 'carol@example.com');
});
after(async () => srv.close());

test('auth: me, duplicate signup, wrong password, logout', async () => {
  assert.equal((await alice.get('/api/auth/me')).body.user.email, 'alice@example.com');
  const dup = await client(base).post('/api/auth/signup', { name: 'X', email: 'ALICE@example.com', password: 'whatever123' });
  assert.equal(dup.status, 409);
  const bad = await client(base).post('/api/auth/login', { email: 'alice@example.com', password: 'nope-nope' });
  assert.equal(bad.status, 401);
  const weak = await client(base).post('/api/auth/signup', { name: 'X', email: 'x@example.com', password: 'short' });
  assert.equal(weak.status, 400);
  const tmp = await signup(base, 'Temp', 'temp@example.com');
  await tmp.post('/api/auth/logout');
  assert.equal((await tmp.get('/api/pets')).status, 401);
});

test('protected routes require a session', async () => {
  const anon = client(base);
  for (const p of ['/api/pets', '/api/reminders', '/api/documents', '/api/sharing', '/api/billing', '/api/dashboard', '/api/sitter-shares']) {
    assert.equal((await anon.get(p)).status, 401, p);
  }
});

test('password reset flow', async () => {
  const c = await signup(base, 'Reset Me', 'reset@example.com', 'old-password-1');
  await client(base).post('/api/auth/forgot-password', { email: 'reset@example.com' });
  const mail = getOutbox().find((m) => m.to === 'reset@example.com');
  const token = mail.text.match(/token=([\w-]+)/)[1];
  assert.equal((await client(base).post('/api/auth/reset-password', { token, password: 'new-password-1' })).status, 200);
  assert.equal((await client(base).post('/api/auth/reset-password', { token, password: 'again-password-1' })).status, 400, 'token single use');
  assert.equal((await c.get('/api/pets')).status, 401, 'old sessions revoked');
  assert.equal((await client(base).post('/api/auth/login', { email: 'reset@example.com', password: 'new-password-1' })).status, 200);
  // Unknown emails get the same answer.
  assert.equal((await client(base).post('/api/auth/forgot-password', { email: 'nobody@example.com' })).status, 200);
});

let rex, mia;
test('pets: free plan allows one pet; plus allows more', async () => {
  const r1 = await alice.post('/api/pets', { name: 'Rex', species: 'dog', breed: 'Beagle', birthDate: '2020-05-01', weightKg: '12.5' });
  assert.equal(r1.status, 201);
  rex = r1.body.pet;
  assert.equal(rex.weightKg, 12.5);
  const r2 = await alice.post('/api/pets', { name: 'Mia', species: 'cat' });
  assert.equal(r2.status, 402);
  assert.equal((await alice.post('/api/pets', { name: '', species: 'dog' })).status, 400);
  assert.equal((await alice.post('/api/pets', { name: 'X', species: 'dragon' })).status, 400);
  assert.equal((await alice.post('/api/billing/checkout')).body.mode, 'demo');
  const b = await alice.get('/api/billing');
  assert.equal(b.body.plan, 'plus');
  assert.equal(b.body.history[0].amountCents, 0);
  const r3 = await alice.post('/api/pets', { name: 'Mia', species: 'cat' });
  assert.equal(r3.status, 201);
  mia = r3.body.pet;
});

test('isolation: other users cannot read or change pets', async () => {
  assert.equal((await bob.get(`/api/pets/${rex.id}`)).status, 404);
  assert.equal((await bob.patch(`/api/pets/${rex.id}`, { name: 'Hacked' })).status, 404);
  assert.equal((await bob.del(`/api/pets/${rex.id}`)).status, 404);
  assert.equal((await bob.get('/api/pets')).body.pets.length, 0);
  assert.equal((await bob.get(`/api/pets/${rex.id}/photo`)).status, 404);
  assert.equal((await bob.get('/api/pets/not-a-uuid')).status, 400);
});

test('photos: upload, type sniffing, private serving', async () => {
  const ok = await alice.post(`/api/pets/${rex.id}/photo`, upload(PNG, 'rex.png', 'image/png'));
  assert.equal(ok.status, 200);
  const fake = await alice.post(`/api/pets/${rex.id}/photo`, upload(Buffer.from('<script>alert(1)</script>'), 'x.png', 'image/png'));
  assert.equal(fake.status, 400);
  const img = await alice.get(`/api/pets/${rex.id}/photo`, { raw: true });
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.equal((await client(base).get(`/api/pets/${rex.id}/photo`)).status, 401);
});

let rem;
test('reminders: CRUD, filters, completion with repeat, isolation', async () => {
  const c = await alice.post('/api/reminders', { petId: rex.id, title: 'Rabies booster', category: 'vaccination', scheduledAt: future(5), repeatFrequency: 'yearly', notification: 'in_app' });
  assert.equal(c.status, 201);
  rem = c.body.reminder;
  await alice.post('/api/reminders', { petId: mia.id, title: 'Nail trim', category: 'grooming', scheduledAt: future(2) });
  assert.equal((await alice.post('/api/reminders', { petId: rex.id, title: 'x', category: 'nope', scheduledAt: future() })).status, 400);
  assert.equal((await alice.get(`/api/reminders?pet=${rex.id}`)).body.reminders.length, 1);
  assert.equal((await alice.get('/api/reminders?category=grooming')).body.reminders.length, 1);
  assert.equal((await alice.get('/api/reminders?status=upcoming')).body.reminders.length, 2);
  const e = await alice.patch(`/api/reminders/${rem.id}`, { title: 'Rabies vaccine' });
  assert.equal(e.body.reminder.title, 'Rabies vaccine');
  assert.equal(e.body.reminder.repeatFrequency, 'yearly', 'partial update keeps other fields');
  const done = await alice.post(`/api/reminders/${rem.id}/complete`, { completed: true });
  assert.equal(done.body.reminder.completed, true);
  assert.ok(done.body.next, 'yearly repeat creates next occurrence');
  assert.equal(new Date(done.body.next.scheduledAt).getUTCFullYear(), new Date(rem.scheduledAt).getUTCFullYear() + 1);
  // Bob sees none of it and can't touch it.
  assert.equal((await bob.get('/api/reminders')).body.reminders.length, 0);
  assert.equal((await bob.get(`/api/reminders/${rem.id}`)).status, 404);
  assert.equal((await bob.patch(`/api/reminders/${rem.id}`, { title: 'x' })).status, 404);
  assert.equal((await bob.del(`/api/reminders/${rem.id}`)).status, 404);
  assert.equal((await bob.post('/api/reminders', { petId: rex.id, title: 'x', category: 'general', scheduledAt: future() })).status, 404);
});

test('reminders: free plan limit on active reminders', async () => {
  const dave = await signup(base, 'Dave', 'dave@example.com');
  const pet = (await dave.post('/api/pets', { name: 'Solo', species: 'other' })).body.pet;
  for (let i = 0; i < 5; i++) assert.equal((await dave.post('/api/reminders', { petId: pet.id, title: `R${i}`, category: 'feeding', scheduledAt: future(i + 1) })).status, 201);
  assert.equal((await dave.post('/api/reminders', { petId: pet.id, title: 'R6', category: 'feeding', scheduledAt: future(9) })).status, 402);
});

let doc;
test('documents: plus only, type/size limits, private access', async () => {
  assert.equal((await bob.post('/api/documents', upload(PDF, 'a.pdf', 'application/pdf', { petId: rex.id, title: 'x', category: 'other' }))).status, 402);
  const up = await alice.post('/api/documents', upload(PDF, 'vaccines.pdf', 'application/pdf', { petId: rex.id, title: 'Vaccination card', category: 'vaccination', expirationDate: '2027-06-01' }));
  assert.equal(up.status, 201);
  doc = up.body.document;
  const exe = await alice.post('/api/documents', upload(Buffer.from('MZ\x90\x00binary'), 'evil.pdf', 'application/pdf', { petId: rex.id, title: 'x', category: 'other' }));
  assert.equal(exe.status, 400);
  const big = await alice.post('/api/documents', upload(Buffer.concat([PDF, Buffer.alloc(11 * 1024 * 1024)]), 'big.pdf', 'application/pdf', { petId: rex.id, title: 'x', category: 'other' }));
  assert.equal(big.status, 400);
  const dl = await alice.get(`${doc.fileUrl}?download=1`, { raw: true });
  assert.equal(dl.status, 200);
  assert.match(dl.headers.get('content-disposition'), /attachment/);
  assert.equal((await bob.get(doc.fileUrl)).status, 404);
  assert.equal((await client(base).get(doc.fileUrl)).status, 401);
  assert.equal((await bob.del(`/api/documents/${doc.id}`)).status, 404);
  assert.equal((await alice.get('/api/documents?category=vaccination')).body.documents.length, 1);
  assert.equal((await alice.get('/api/documents?q=card')).body.documents.length, 1);
});

let carolAccessId;
test('sharing: invite, accept, viewer vs editor permissions, revoke', async () => {
  // Bob is free -> can't invite.
  const bobPet = (await bob.post('/api/pets', { name: 'Bobby', species: 'dog' })).body.pet;
  assert.equal((await bob.post('/api/sharing/invitations', { email: 'carol@example.com', petIds: [bobPet.id], permission: 'viewer' })).status, 402);
  // Alice can't share Bob's pet.
  assert.equal((await alice.post('/api/sharing/invitations', { email: 'carol@example.com', petIds: [bobPet.id], permission: 'viewer' })).status, 404);

  assert.equal((await alice.post('/api/sharing/invitations', { email: 'carol@example.com', petIds: [rex.id], permission: 'viewer' })).status, 201);
  // Bob can't accept an invite addressed to Carol.
  const inv = (await carol.get('/api/sharing')).body.incoming[0];
  assert.equal((await bob.post(`/api/sharing/invitations/${inv.id}/accept`)).status, 404);
  assert.equal((await carol.get(`/api/pets/${rex.id}`)).status, 404, 'no access before accept');
  assert.equal((await carol.post(`/api/sharing/invitations/${inv.id}/accept`)).status, 200);

  // Viewer: can read pet + reminders, cannot edit, cannot see documents or Mia.
  const p = await carol.get(`/api/pets/${rex.id}`);
  assert.equal(p.status, 200);
  assert.equal(p.body.pet.role, 'viewer');
  assert.equal((await carol.get(`/api/pets/${mia.id}`)).status, 404);
  assert.ok((await carol.get('/api/reminders')).body.reminders.every((r) => r.petId === rex.id));
  assert.equal((await carol.patch(`/api/pets/${rex.id}`, { name: 'Nope' })).status, 403);
  assert.equal((await carol.post('/api/reminders', { petId: rex.id, title: 'x', category: 'general', scheduledAt: future() })).status, 403);
  assert.equal((await carol.del(`/api/pets/${rex.id}`)).status, 403);
  assert.equal((await carol.get(doc.fileUrl)).status, 404);
  assert.equal((await carol.get('/api/documents')).body.documents.length, 0);
  assert.equal((await carol.get(`/api/pets/${rex.id}/photo`, { raw: true })).status, 200);

  // Upgrade to editor.
  const share = (await alice.get('/api/sharing')).body.grantedByMe[0];
  carolAccessId = share.id;
  assert.equal((await carol.patch(`/api/sharing/access/${share.id}`, { permission: 'editor' })).status, 404, 'recipient cannot self-promote');
  assert.equal((await alice.patch(`/api/sharing/access/${share.id}`, { permission: 'editor' })).status, 200);
  assert.equal((await carol.patch(`/api/pets/${rex.id}`, { careInstructions: 'Walk twice a day' })).status, 200);
  const cr = await carol.post('/api/reminders', { petId: rex.id, title: 'Vet check', category: 'vet', scheduledAt: future(4) });
  assert.equal(cr.status, 201);
  assert.equal((await carol.del(`/api/pets/${rex.id}`)).status, 403, 'editors cannot delete pets');
  assert.equal((await carol.post(`/api/pets/${rex.id}/photo`, upload(PNG, 'p.png', 'image/png'))).status, 200);

  // Revoke.
  assert.equal((await alice.del(`/api/sharing/access/${share.id}`)).status, 200);
  assert.equal((await carol.get(`/api/pets/${rex.id}`)).status, 404);
  assert.equal((await carol.get(`/api/reminders/${cr.body.reminder.id}`)).status, 404);
});

test('sharing: decline and cancel', async () => {
  await alice.post('/api/sharing/invitations', { email: 'bob@example.com', petIds: [mia.id], permission: 'editor' });
  const inv = (await bob.get('/api/sharing')).body.incoming[0];
  assert.equal((await bob.post(`/api/sharing/invitations/${inv.id}/decline`)).status, 200);
  assert.equal((await bob.get(`/api/pets/${mia.id}`)).status, 404);
  await alice.post('/api/sharing/invitations', { email: 'bob@example.com', petIds: [mia.id], permission: 'viewer' });
  const sent = (await alice.get('/api/sharing')).body.sent[0];
  assert.equal((await bob.del(`/api/sharing/invitations/${sent.id}`)).status, 404);
  assert.equal((await alice.del(`/api/sharing/invitations/${sent.id}`)).status, 200);
  assert.equal((await bob.get('/api/sharing')).body.incoming.length, 0);
});

test('sitter links: token access, no private data, revoke and expiry', async () => {
  await alice.patch(`/api/pets/${rex.id}`, { dietaryNotes: '2 cups kibble', emergencyContactName: 'Sam', emergencyContactPhone: '+353 1 234' });
  assert.equal((await alice.post('/api/sitter-shares', { label: 'Weekend', petIds: [bob.user.id], expiresAt: future(2) })).status, 404);
  const c = await alice.post('/api/sitter-shares', { label: 'Weekend', petIds: [rex.id], expiresAt: future(2), notes: 'Keys under the mat' });
  assert.equal(c.status, 201);
  const token = c.body.share.url.split('/sitter/')[1];
  assert.ok(token.length >= 40);
  const anon = client(base);
  const page = await anon.get(`/api/public/sitter/${token}`);
  assert.equal(page.status, 200);
  assert.equal(page.body.pets[0].dietaryNotes, '2 cups kibble');
  const json = JSON.stringify(page.body);
  assert.ok(!json.includes('alice@example.com'), 'no owner email');
  assert.ok(!json.includes('Vaccination card'), 'no documents');
  assert.ok(!json.includes('Mia'), 'no other pets');
  assert.equal((await anon.get(`${page.body.pets[0].photoUrl}`, { raw: true })).status, 200);
  assert.equal((await anon.get(`/api/public/sitter/${token}/pets/${mia.id}/photo`)).status, 404);
  assert.equal((await anon.get(`/api/public/sitter/${token.slice(0, -2)}xx`)).status, 404);
  assert.equal((await bob.post(`/api/sitter-shares/${c.body.share.id}/revoke`)).status, 404);
  assert.equal((await alice.post(`/api/sitter-shares/${c.body.share.id}/revoke`)).status, 200);
  assert.equal((await anon.get(`/api/public/sitter/${token}`)).status, 404);
  assert.equal((await alice.post('/api/sitter-shares', { label: 'Old', petIds: [rex.id], expiresAt: new Date(Date.now() - 1000).toISOString() })).status, 400);
});

test('dashboard + notifications + activity are scoped', async () => {
  const d = await alice.get('/api/dashboard');
  assert.equal(d.status, 200);
  assert.equal(d.body.pets.length, 2);
  assert.ok(d.body.activity.length > 0);
  const bd = await bob.get('/api/dashboard');
  assert.ok(bd.body.pets.every((p) => p.name === 'Bobby'));
  assert.ok(!JSON.stringify(bd.body.activity).includes('Rex'));
  assert.equal((await alice.get('/api/notifications')).status, 200);
});

test('email reminders are sent once', async () => {
  await alice.post('/api/reminders', { petId: rex.id, title: 'Give pill', category: 'medication', scheduledAt: new Date(Date.now() + 30 * 60_000).toISOString(), notification: 'email' });
  assert.equal(await runReminderEmails(), 1);
  assert.equal(await runReminderEmails(), 0);
  assert.ok(getOutbox().some((m) => m.subject.includes('Give pill')));
});

test('CSRF: cross-site origin rejected', async () => {
  const r = await alice.post('/api/pets', { name: 'X', species: 'dog' }, { headers: { origin: 'https://evil.example' } });
  assert.equal(r.status, 403);
});

test('settings: export, preferences, password change, account deletion', async () => {
  const ex = await alice.get('/api/auth/me/export');
  assert.equal(ex.status, 200);
  assert.equal(ex.body.pets.length, 2);
  assert.ok(!JSON.stringify(ex.body).includes('password'));
  assert.equal((await alice.patch('/api/auth/me/preferences', { notifyEmail: false })).body.user.preferences.notifyEmail, false);
  assert.equal((await alice.post('/api/auth/me/password', { currentPassword: 'wrong', newPassword: 'another-pass-1' })).status, 400);
  assert.equal((await alice.post('/api/auth/me/password', { currentPassword: 'correct-horse-1', newPassword: 'another-pass-1' })).status, 200);
  assert.equal((await alice.del('/api/auth/me', { password: 'wrong' })).status, 400);
  assert.equal((await alice.del('/api/auth/me', { password: 'another-pass-1' })).status, 200);
  assert.equal((await client(base).post('/api/auth/login', { email: 'alice@example.com', password: 'another-pass-1' })).status, 401);
  assert.equal((await carol.get(`/api/pets/${rex.id}`)).status, 404);
});

test('billing: production without Stripe refuses free upgrades', async () => {
  const { config } = await import('../src/config.js');
  const prev = config.allowDemoBilling;
  config.allowDemoBilling = false;
  try {
    const u = await signup(base, 'Prod User', 'prod@example.com');
    assert.equal((await u.get('/api/billing')).body.mode, 'unavailable');
    const r = await u.post('/api/billing/checkout');
    assert.equal(r.status, 503);
    assert.equal((await u.get('/api/billing')).body.plan, 'free');
    assert.equal((await u.post('/api/billing/demo/downgrade')).status, 400);
  } finally {
    config.allowDemoBilling = prev;
  }
});

test('time zones: detected at signup, editable, used in reminder emails', async () => {
  const c = client(base);
  const s = await c.post('/api/auth/signup', { name: 'Niamh', email: 'niamh@example.com', password: 'correct-horse-1', timezone: 'Europe/Dublin' });
  assert.equal(s.body.user.timezone, 'Europe/Dublin');
  // A bogus detected zone never blocks sign-up; it's just ignored.
  const bad = await client(base).post('/api/auth/signup', { name: 'X', email: 'tzbad@example.com', password: 'correct-horse-1', timezone: 'Mars/Olympus' });
  assert.equal(bad.status, 201);
  assert.equal(bad.body.user.timezone, null);
  // Login fills a missing zone but never overrides one the user chose.
  const l = await client(base).post('/api/auth/login', { email: 'tzbad@example.com', password: 'correct-horse-1', timezone: 'America/New_York' });
  assert.equal(l.body.user.timezone, 'America/New_York');
  const l2 = await client(base).post('/api/auth/login', { email: 'niamh@example.com', password: 'correct-horse-1', timezone: 'Asia/Tokyo' });
  assert.equal(l2.body.user.timezone, 'Europe/Dublin');
  // Settings: valid zones are saved, invalid ones rejected.
  assert.equal((await c.patch('/api/auth/me/preferences', { timezone: 'Nope/Nowhere' })).status, 400);
  assert.equal((await c.patch('/api/auth/me/preferences', { timezone: 'Europe/Berlin' })).body.user.timezone, 'Europe/Berlin');

  // The email shows the time in the user's zone.
  const pet = (await c.post('/api/pets', { name: 'Fido', species: 'dog' })).body.pet;
  const at = new Date(Date.now() + 20 * 60_000);
  await c.post('/api/reminders', { petId: pet.id, title: 'Berlin pill', category: 'medication', scheduledAt: at.toISOString(), notification: 'email' });
  await runReminderEmails();
  const mail = getOutbox().find((m) => m.subject.includes('Berlin pill'));
  const expected = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(at);
  assert.ok(mail.text.includes(expected), `expected local time ${expected} in: ${mail.text}`);
  assert.match(mail.text, /Central European/);
  assert.ok(!mail.text.includes('GMT'));
});
