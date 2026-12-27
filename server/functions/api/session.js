import { GOOGLE_PROJECT, bearer, cors, makeSession, say, scramble } from './_lib.js';
export const onRequestOptions = ({ request }) => new Response(null, { status: 204, headers: cors(request) });
export async function onRequestPost({ request, env }) {
  const t = bearer(request); if (!t) return say(request, 401, { err: 'auth' });
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'access_token=' + encodeURIComponent(t) }).catch(() => null);
  if (!r || r.status >= 500) return say(request, 502, { err: 'busy' });
  const i = r.ok ? await r.json().catch(() => null) : null;
  // a permission given to another app is worth nothing here
  if (!i || ![i.aud, i.azp].every((x) => String(x || '').startsWith(GOOGLE_PROJECT)) || !(+i.exp * 1000 > Date.now())) return say(request, 401, { err: 'auth' });
  // which Drive it belongs to: the token can only see Nightstand's own hidden folder, and is forgotten after this
  const w = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)', { headers: { authorization: 'Bearer ' + t } }).catch(() => null);
  if (!w || w.status >= 500 || w.status === 429) return say(request, 502, { err: 'busy' });
  const who = w.ok ? (await w.json().catch(() => null))?.user?.permissionId : ''; if (!who) return say(request, 401, { err: 'auth' });
  return say(request, 200, { s: await makeSession(env.SESSION_SECRET, await scramble(env.SESSION_SECRET, String(who))) });
}
