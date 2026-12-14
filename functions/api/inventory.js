// /api/inventory — the house inventory + supplies list (OPEN_ITEMS #357, Jeff 2026-12-14).
//
// Jeff: "all of this stuff needs to be on Loewenhome.com so that they can be accessed everywhere".
// One KV document holds every item. Homebox on the Acer is LAN-only, so its data is imported here
// once and Homebox stays as the backup.
//
// FAMILY ONLY, READS INCLUDED. This repo and this site are public, and the list says what is in the
// house and what it is worth. Every call needs the family ctrl_token (minted by /api/auth at login,
// see auth.js #184) or the maintenance token `mower_ctrl_token`.
//   GET   header  X-HCC-Ctrl: <ctrl_token>                 -> { ok, items:[...], updated }
//   POST  { ctrl_token, action, ... }
//     set     { item:{ id?, name, room?, spot?, qty?, min?, max?, unit?, cat?, value?, store? } }  upsert
//     qty     { id, delta } | { id, qty }                    change the count (never below 0)
//     archive { id, archived:true|false }                   hide / unhide. Nothing is ever deleted.
//     import  { items:[...] }                                merge by `hb` (Homebox id): new ones are
//             added; existing ones get name/room/spot/value refreshed. qty/min/max set in this app
//             are NEVER overwritten by an import - this app is the master copy now.
//
// LOW = min is set and qty <= min. That is what colours a room on the map and what "To order" lists.

const KEY = 'inv_v1';
const MAX_ITEMS = 5000;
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
  if (!raw) return { v: 1, updated: null, items: {} };
  try { const d = JSON.parse(raw); if (d && typeof d.items === 'object') return d; } catch (_) {}
  // A document that will not parse is never overwritten - that would wipe the inventory.
  throw new Error('inventory document unreadable');
}

const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
function num(v, lo, hi) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n * 100) / 100 : undefined;
}

// Returns the cleaned fields, or a string describing what is wrong.
function clean(src, partial) {
  const out = {};
  if (!partial || 'name' in src) { out.name = str(src.name, 120); if (!out.name) return 'name is required'; }
  for (const [k, n] of [['room', 40], ['spot', 120], ['unit', 20], ['cat', 40], ['store', 60], ['hb', 64], ['note', 300]]) {
    if (k in src) out[k] = str(src[k], n);
  }
  for (const [k, lo, hi] of [['qty', 0, 1e6], ['min', 0, 1e6], ['max', 0, 1e6], ['value', 0, 1e8]]) {
    if (k in src) { const v = num(src[k], lo, hi); if (v === undefined) return `${k} must be a number from ${lo} to ${hi}`; out[k] = v; }
  }
  return out;
}

const newId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const list = (d) => Object.values(d.items);

export async function onRequestGet({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: 'storage not bound' }, 500);
  if (!(await authorised(kv, request.headers.get('X-HCC-Ctrl')))) return json({ error: 'family login required' }, 401);
  try { const d = await load(kv); return json({ ok: true, updated: d.updated, items: list(d) }); }
  catch (e) { return json({ error: e.message }, 500); }
}

export async function onRequestPost({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: 'storage not bound' }, 500);
  let body; try { body = await request.json(); } catch (_) { return json({ error: 'bad json' }, 400); }
  if (!(await authorised(kv, body && body.ctrl_token))) return json({ error: 'family login required' }, 401);

  let d; try { d = await load(kv); } catch (e) { return json({ error: e.message }, 500); }
  const now = new Date().toISOString();
  const a = body.action;
  let touched = null;

  if (a === 'set') {
    const src = body.item || {};
    const cur = src.id && d.items[src.id];
    const c = clean(src, !!cur);
    if (typeof c === 'string') return json({ error: c }, 400);
    if (!cur && list(d).length >= MAX_ITEMS) return json({ error: 'inventory full' }, 400);
    const id = cur ? cur.id : newId();
    d.items[id] = Object.assign(cur || { id, qty: 0, min: null, max: null, archived: false, created: now }, c, { updated: now });
    touched = d.items[id];
  } else if (a === 'qty') {
    const it = d.items[body.id];
    if (!it) return json({ error: 'no such item' }, 404);
    let q;
    if ('qty' in body) q = num(body.qty, 0, 1e6);
    else { const dl = num(body.delta, -1e6, 1e6); q = dl === undefined || dl === null ? undefined : Math.max(0, (it.qty || 0) + dl); }
    if (q === undefined || q === null) return json({ error: 'qty or delta must be a number' }, 400);
    it.qty = Math.round(q * 100) / 100; it.updated = now; touched = it;
  } else if (a === 'archive') {
    const it = d.items[body.id];
    if (!it) return json({ error: 'no such item' }, 404);
    it.archived = body.archived !== false; it.updated = now; touched = it;
  } else if (a === 'import') {
    if (!Array.isArray(body.items)) return json({ error: 'items[] required' }, 400);
    const byHb = {}; list(d).forEach((it) => { if (it.hb) byHb[it.hb] = it; });
    let added = 0, refreshed = 0;
    for (const src of body.items) {
      const c = clean(src || {}, false);
      if (typeof c === 'string' || !c.hb) continue;
      const cur = byHb[c.hb];
      if (cur) {
        for (const k of ['name', 'room', 'spot', 'value', 'cat', 'unit']) if (k in c) cur[k] = c[k];
        cur.updated = now; refreshed++;
      } else {
        if (list(d).length >= MAX_ITEMS) break;
        const id = newId();
        d.items[id] = Object.assign({ id, qty: 0, min: null, max: null, archived: false, created: now }, c, { updated: now });
        byHb[c.hb] = d.items[id]; added++;
      }
    }
    d.updated = now; await kv.put(KEY, JSON.stringify(d));
    return json({ ok: true, added, refreshed, total: list(d).length });
  } else {
    return json({ error: 'unknown action' }, 400);
  }

  d.updated = now;
  await kv.put(KEY, JSON.stringify(d));
  return json({ ok: true, item: touched, updated: now });
}

export async function onRequestOptions() {
  return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-HCC-Ctrl' } });
}
