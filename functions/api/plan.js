// /api/plan — house-map edits, saved on loewenhome.com (OPEN_ITEMS #357, Jeff 2026-12-14).
//
// The map's base data is docs/house-plan/plan-data.js; this store holds the edits on top of it.
// Same shape the map already saved to the claude.ai artifact database (plan-app.js:
// devices/<n>, registers/<id>, meta/log), so the page swaps storage without changing its model.
//
// FAMILY ONLY, READS INCLUDED. The map shows every device, address and room of the house, and this
// repo and site are public. Same auth as /api/inventory: the family ctrl_token (minted by /api/auth
// at login) or the maintenance token.
//   GET   header  X-HCC-Ctrl: <ctrl_token>   -> { ok, updated, devices:{<n>:{...}}, registers:{<id>:{...}}, log:[{t,msg}] }
//   POST  { ctrl_token, action, ..., msg? }    msg (optional) is appended to the edit log
//     device    { device:{ n, name?, cat?, x?, y?, note?, ip?, removed? } }   merge by device number;
//               a drag sends only x/y and keeps everything else. removed:true HIDES - nothing is deleted.
//     register  { register:{ id, x, y } }       a duct register position
//     log       { msg }                         a log line on its own
// The log keeps the last 60 entries (the artifact version kept 60 too).

const KEY = 'plan_v1';
const MAX_DEVICES = 2000;
const MAX_REGISTERS = 200;
const LOG_KEEP = 60;
const POS = 1000;   // plan coordinates are feet on a ~60 x 40 ft house; anything past +/-1000 is junk
const cors = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: cors });

function getKV(env) { return env.HCC_KV || env.MOWER_KV || null; }

async function authorised(kv, tok) {
  if (typeof tok !== 'string' || tok.length < 16) return false;
  for (const k of ['ctrl_token', 'mower_ctrl_token']) {
    const want = await kv.get(k);
    if (want && want.length >= 16 && tok === want) return true;
  }
  return false;
}

async function load(kv) {
  const raw = await kv.get(KEY);
  if (!raw) return { v: 1, updated: null, devices: {}, registers: {}, log: [] };
  try {
    const d = JSON.parse(raw);
    if (d && typeof d.devices === 'object' && typeof d.registers === 'object' && Array.isArray(d.log)) return d;
  } catch (_) {}
  // A document that will not parse is never overwritten - that would wipe every map edit.
  throw new Error('plan document unreadable');
}

const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : undefined);
function pos(v) {
  const n = typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && Math.abs(n) <= POS ? Math.round(n * 1000) / 1000 : undefined;
}

// Returns the cleaned fields, or a string describing what is wrong.
function cleanDevice(src) {
  if (!src || typeof src !== 'object') return 'device{} required';
  const n = src.n;
  if (!Number.isInteger(n) || n < 1 || n > 99999) return 'device.n must be a whole number from 1';
  const out = { n };
  for (const [k, max] of [['name', 120], ['cat', 12], ['note', 1200], ['ip', 160]]) {
    if (k in src) { const s = str(src[k], max); if (s === undefined) return `${k} must be text`; out[k] = s; }
  }
  for (const k of ['x', 'y']) {
    if (k in src) { const p = pos(src[k]); if (p === undefined) return `${k} must be a number within ${POS}`; out[k] = p; }
  }
  if ('removed' in src) { if (typeof src.removed !== 'boolean') return 'removed must be true or false'; out.removed = src.removed; }
  return out;
}

function cleanRegister(src) {
  if (!src || typeof src !== 'object') return 'register{} required';
  if (typeof src.id !== 'string' || !/^[a-z0-9_-]{1,32}$/i.test(src.id)) return 'register.id must be letters, digits, - or _';
  const x = pos(src.x), y = pos(src.y);
  if (x === undefined || y === undefined) return `register needs x and y within ${POS}`;
  return { id: src.id, x, y };
}

export async function onRequestGet({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: 'storage not bound' }, 500);
  if (!(await authorised(kv, request.headers.get('X-HCC-Ctrl')))) return json({ error: 'family login required' }, 401);
  try { const d = await load(kv); return json({ ok: true, updated: d.updated, devices: d.devices, registers: d.registers, log: d.log }); }
  catch (e) { return json({ error: e.message }, 500); }
}

export async function onRequestPost({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: 'storage not bound' }, 500);
  let body; try { body = await request.json(); } catch (_) { return json({ error: 'bad json' }, 400); }
  if (!(await authorised(kv, body && body.ctrl_token))) return json({ error: 'family login required' }, 401);

  let d; try { d = await load(kv); } catch (e) { return json({ error: e.message }, 500); }
  const now = new Date().toISOString();
  const msg = str(body.msg, 300);
  const out = { ok: true, updated: now };

  if (body.action === 'device') {
    const c = cleanDevice(body.device);
    if (typeof c === 'string') return json({ error: c }, 400);
    const cur = d.devices[c.n];
    if (!cur && Object.keys(d.devices).length >= MAX_DEVICES) return json({ error: 'too many devices' }, 400);
    d.devices[c.n] = Object.assign(cur || {}, c, { updatedAt: now });
    out.device = d.devices[c.n];
  } else if (body.action === 'register') {
    const c = cleanRegister(body.register);
    if (typeof c === 'string') return json({ error: c }, 400);
    if (!d.registers[c.id] && Object.keys(d.registers).length >= MAX_REGISTERS) return json({ error: 'too many registers' }, 400);
    d.registers[c.id] = Object.assign(c, { updatedAt: now });
    out.register = d.registers[c.id];
  } else if (body.action === 'log') {
    if (!msg) return json({ error: 'msg required' }, 400);
  } else {
    return json({ error: 'unknown action' }, 400);
  }

  if (msg) d.log = d.log.concat({ t: now, msg }).slice(-LOG_KEEP);
  d.updated = now;
  await kv.put(KEY, JSON.stringify(d));
  return json(out);
}

export async function onRequestOptions() {
  return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-HCC-Ctrl' } });
}
