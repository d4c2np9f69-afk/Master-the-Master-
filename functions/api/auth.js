// /api/auth - the family login. How it works, and why, is at the top of _login.js.
//   POST { action, key, ... } with action: here | ask | pin | set_pin | leave | family | let_in | refuse | remove
// There is no password any more. A page from before that still sends one is told that sign-ins are paused.
import { getKV, ask, parkOldPassword } from './_login.js';

const json = (o, status = 200, more) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...more } });

export async function onRequestPost({ request, env }) {
  // Another website can make a visitor's browser send a form here, but not JSON.
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json({ error: 'json only' }, 415);
  let body; try { body = (await request.json()) || {}; } catch (_) { return json({ error: 'invalid_json' }, 400); }
  const kv = getKV(env);
  if (!kv) return json({ error: 'kv_unavailable' }, 500);
  try {
    if (typeof body.action !== 'string' || typeof body.key !== 'string') { await parkOldPassword(kv); return json({ error: 'sign_ins_paused' }, 503); }
    const { status, ...r } = await ask(kv, body.action, body);
    return r.error ? json(r, status, r.wait ? { 'Retry-After': String(r.wait) } : {}) : json({ ok: true, ...r });
  } catch (_) { return json({ error: 'kv_failed' }, 503); }
}
