const enc = new TextEncoder();
const ORIGINS = ['https://appassets.androidplatform.net'];
export const SESSION_DAYS = 180, GOOGLE_PROJECT = '490795298677-'; // only sign-ins made for Nightstand
export const cors = (req) => { const o = req.headers.get('origin') || ''; return { 'access-control-allow-origin': ORIGINS.includes(o) ? o : ORIGINS[0], vary: 'Origin', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-max-age': '86400', 'cache-control': 'no-store' }; };
export const say = (req, status, o) => new Response(JSON.stringify(o), { status, headers: { ...cors(req), 'content-type': 'application/json' } });
export const bearer = (req) => (req.headers.get('authorization') || '').match(/^Bearer (\S{10,4096})$/)?.[1] || '';
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const key = (secret) => { if (!secret || secret.length < 32) throw new Error('no session secret'); return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); };
export const scramble = async (secret, text) => b64(await crypto.subtle.sign('HMAC', await key(secret), enc.encode('who:' + text))).slice(0, 24);
export async function makeSession(secret, who, now = Date.now()) { const p = `${who}.${Math.floor(now / 1000) + SESSION_DAYS * 86400}`; return p + '.' + b64(await crypto.subtle.sign('HMAC', await key(secret), enc.encode('session:' + p))); }
export async function readSession(secret, s, now = Date.now()) {
  const m = String(s).match(/^([\w-]{24})\.(\d{10})\.([\w-]{43})$/); if (!m || +m[2] * 1000 < now) return '';
  try { return await crypto.subtle.verify('HMAC', await key(secret), bytes(m[3]), enc.encode(`session:${m[1]}.${m[2]}`)) ? m[1] : ''; } catch { return ''; }
}
export const add = async (db, who, slot, by = 1) => (await db.prepare('INSERT INTO uses (who, slot, n) VALUES (?1, ?2, ?3) ON CONFLICT (who, slot) DO UPDATE SET n = n + ?3 RETURNING n').bind(who, slot, by).first()).n;
export const addAll = async (db, rows) => { const q = db.prepare('INSERT INTO uses (who, slot, n) VALUES (?1, ?2, 1) ON CONFLICT (who, slot) DO UPDATE SET n = n + 1 RETURNING n'); return (await db.batch(rows.map(([who, slot]) => q.bind(who, slot)))).map((r) => r.results[0].n); };
