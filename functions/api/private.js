// /api/private — the few identifiers the page may show the family but must not carry itself
// (2026-12-23). A VIN is enough to look a car up, and a weather
// station ID opens a page with an exact position.
//
// FAMILY ONLY. Same login check as /api/plan and /api/inventory: the ctrl_token minted by /api/auth.
//   GET  header  X-HCC-Ctrl: <ctrl_token>
//     -> { ok, ford_vin, station: { id, name, lat, lon } }   anything not saved comes back null
//     -> 401 for anyone else, whether or not something is saved
//
// Read only: there is no POST. The values are a secret setting of the site in Cloudflare, PRIVATE_IDS, kept the way
// WU_API_KEY is, not in the store and not in this repo:
//   {"ford_vin":"<VIN>","station":{"id":"<ID>","name":"<name>","lat":<lat>,"lon":<lon>}}
// Missing, or not readable as JSON: a clean answer with nothing in it, and the page says "Not saved yet".
// The Mercedes VIN is not here: Home Assistant already has it, and the page reads it from there.

const hdr = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: hdr });

function getKV(env) { return (env && (env.HCC_KV || env.MOWER_KV)) || null; }

async function authorised(kv, tok) {
  if (typeof tok !== 'string' || tok.length < 16) return false;
  for (const k of ['ctrl_token', 'mower_ctrl_token']) {
    const want = await kv.get(k);
    if (want && want.length >= 16 && tok === want) return true;
  }
  return false;
}

const text = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const num = (v, max) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max ? v : null);

export async function onRequestGet({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: 'storage not bound' }, 500);
  if (!(await authorised(kv, request.headers.get('X-HCC-Ctrl')))) return json({ error: 'family login required' }, 401);
  let d = {};
  try { d = JSON.parse(env.PRIVATE_IDS) || {}; } catch (_) { /* not set, or a typo in it */ }
  const vin = text(d.ford_vin, 17), st = d.station || {};
  // Only the fields named here ever leave, whatever else someone puts in the setting.
  return json({
    ok: true,
    ford_vin: vin && /^[A-HJ-NPR-Z0-9]{17}$/.test(vin) ? vin : null,
    station: { id: text(st.id, 20), name: text(st.name, 60), lat: num(st.lat, 90), lon: num(st.lon, 180) },
  });
}

export async function onRequestOptions() {
  return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-HCC-Ctrl' } });
}
