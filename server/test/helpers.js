import { createApp } from '../src/app.js';
import { migrate } from '../src/db/migrate.js';
import { pool } from '../src/db/pool.js';

export async function startServer() {
  await pool.query('drop schema public cascade; create schema public;');
  await migrate({ log: false });
  const server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, close: async () => { server.close(); await pool.end(); } };
}

// Minimal cookie-keeping client.
export function client(base) {
  let cookie = '';
  async function req(method, path, body, { raw = false, headers = {} } = {}) {
    const h = { ...headers };
    if (cookie) h.cookie = cookie;
    let payload;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(base + path, { method, headers: h, body: payload, redirect: 'manual' });
    const set = res.headers.getSetCookie?.() || [];
    for (const c of set) {
      const [pair] = c.split(';');
      if (pair.startsWith('pp_session=')) cookie = pair.endsWith('=') ? '' : pair;
    }
    if (raw) return res;
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, body: json, text };
  }
  return {
    get: (p, o) => req('GET', p, undefined, o),
    post: (p, b, o) => req('POST', p, b ?? {}, o),
    patch: (p, b, o) => req('PATCH', p, b, o),
    del: (p, b, o) => req('DELETE', p, b, o),
    clearCookie: () => { cookie = ''; },
  };
}

export async function signup(base, name, email, password = 'correct-horse-1') {
  const c = client(base);
  const r = await c.post('/api/auth/signup', { name, email, password });
  if (r.status !== 201) throw new Error('signup failed ' + JSON.stringify(r.body));
  c.user = r.body.user;
  return c;
}

export const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');
export const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
