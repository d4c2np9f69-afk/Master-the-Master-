// /api/athome — "is this device on the home network?" (OPEN_ITEMS #357, Jeff 2026-12-16).
//
// Jeff 8:38 AM: "I want the inventory to be separate from the house map ... I want to be able to
// pull it up and be in the homebox app automatically". Homebox lives on the Acer (LAN only, plain
// http), so the INVENTORY tab opens it only when the device is at home, and shows the copy saved
// on loewenhome.com when it is not. An https page cannot probe an http LAN address (mixed content),
// so the answer comes from here: the caller's public IP compared with the house's.
//
// The house's IP is reported by the house itself: the Beast's task "HCC Home IP Beacon" POSTs every
// 10 minutes with the family login key, and this stores the address it arrived from.
//   GET                          -> { ok, home: true|false, known: true|false }
//                                   known=false: no beacon in the last 2 h, so home is unknowable
//                                   + homebox: true|false, ONLY to a device that is home: does Homebox answer
//   POST { ctrl_token, homebox } -> { ok, stored: true }    (family only)
// The IP itself is never returned: the repo and the site are public.

import { signedIn } from './_login.js';

const KEY = 'home_ip';
const FRESH_MS = 2 * 60 * 60 * 1000;
const hdr = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: hdr });

function getKV(env) { return env.HCC_KV || env.MOWER_KV || null; }
const callerIp = (request) => (request.headers.get('CF-Connecting-IP') || '').trim();

export async function onRequestGet({ request, env }) {
  const kv = getKV(env); if (!kv) return json({ ok: false, error: 'no_kv' }, 500);
  let rec = null; try { rec = JSON.parse((await kv.get(KEY)) || 'null'); } catch (_) {}
  const known = !!(rec && rec.ip && Date.now() - (rec.at || 0) < FRESH_MS);
  const ip = callerIp(request), home = known && !!ip && ip === rec.ip;
  return json(Object.assign({ ok: true, known, home }, home && typeof rec.homebox === 'boolean' ? { homebox: rec.homebox } : {}));
}

export async function onRequestPost({ request, env }) {
  const kv = getKV(env); if (!kv) return json({ ok: false, error: 'no_kv' }, 500);
  let body = {}; try { body = await request.json(); } catch (_) { return json({ ok: false, error: 'bad_json' }, 400); }
  if (!(await signedIn(kv, body && body.ctrl_token))) return json({ ok: false, error: 'unauthorised' }, 401);
  const ip = callerIp(request); if (!ip) return json({ ok: false, error: 'no_ip' }, 400);
  await kv.put(KEY, JSON.stringify({ ip, at: Date.now(), homebox: typeof body.homebox === 'boolean' ? body.homebox : undefined }));
  return json({ ok: true, stored: true });
}
