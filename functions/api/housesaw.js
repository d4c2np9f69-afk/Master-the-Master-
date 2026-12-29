// /api/housesaw - what the house map did on a family device (2026-12-26): the 3D house, or why not.
// A real phone cannot be tried from the PC, so the page says it itself. One line per device that is let in: the kind of
// device, what came up, when. No name, no key, no reading.
//   POST header X-HCC-Ctrl (a device that is in)   body { saw, on }   -> kept, the last one only
//   GET  header X-HCC-Ctrl (Jeff's PC only)        -> { ok, seen: [ { on, saw, at } ] }
import { device, isPC, getKV } from './_login.js';

const LINE = 'housesaw:';
const SAW = ['house', 'blueprint', 'nogl', 'lost', 'error', 'login', 'pass', 'silent'], ON = ['iphone', 'iphone-icon', 'ipad', 'ipad-icon', 'android', 'computer'];
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const no = () => json({ error: 'family login required' }, 401);

export async function onRequestPost({ request, env }) {
  const kv = getKV(env); if (!kv) return json({ error: 'storage not bound' }, 503);
  try {
    const d = await device(kv, request.headers.get('X-HCC-Ctrl'));
    if (!d || !d.rec || !d.rec.in) return no();
    let b; try { b = JSON.parse((await request.text()).slice(0, 200)); } catch (_) { b = null; }
    if (!b || !SAW.includes(b.saw) || !ON.includes(b.on)) return json({ error: 'which?' }, 400);
    await kv.put(LINE + d.number, '', { expirationTtl: 90 * 86400, metadata: { on: b.on, saw: b.saw, at: Date.now() } });
    return json({ ok: true });
  } catch (_) { return json({ error: 'the store does not answer' }, 503); }
}

export async function onRequestGet({ request, env }) {
  const kv = getKV(env); if (!kv) return json({ error: 'storage not bound' }, 503);
  try {
    if (!(await isPC(kv, request.headers.get('X-HCC-Ctrl')))) return no();
    const l = await kv.list({ prefix: LINE });
    return json({ ok: true, seen: l.keys.map((k) => k.metadata).filter(Boolean).sort((a, b) => b.at - a.at) });
  } catch (_) { return json({ error: 'the store does not answer' }, 503); }
}
