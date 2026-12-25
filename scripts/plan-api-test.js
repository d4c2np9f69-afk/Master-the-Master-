#!/usr/bin/env node
/* plan-api-test.js — functions/api/plan.js through a mock KV (OPEN_ITEMS #357, 2026-12-14).
 *
 * /api/plan is where house-map edits save on loewenhome.com (they used to live in the claude.ai
 * artifact database). What it guards, each one a way the map could hurt Jeff:
 *   - the map shows every device, address and room of the house on a PUBLIC site: no read or write
 *     without the family ctrl_token, and a short / empty stored token never matches
 *   - a partial edit (a drag sends only x/y) must never blank the name, note or address
 *   - junk positions / ids are refused, not stored
 *   - an unreadable stored document is never overwritten (that would wipe every edit)
 *   - nothing is deleted: `removed` only hides a device; the log keeps the last 60 entries
 * No network. Exit 1 on any failure.
 *
 *   node scripts/plan-api-test.js [path-to-plan.js]     (the optional path is for proving it red)
 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');

const TOK = 'family-ctrl-token-0123456789abcdef';
const TARGET = path.resolve(process.argv[2] || path.join(__dirname, '..', 'functions', 'api', 'plan.js'));
function mockKV(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { _m: m, async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, String(v)); } };
}
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; } else { fail++; console.log('FAIL ' + msg); } };

(async () => {
  const api = await import(pathToFileURL(TARGET).href);
  const get = (kv, tok) => api.onRequestGet({ request: new Request('https://x/api/plan', { headers: tok ? { 'X-HCC-Ctrl': tok } : {} }), env: { MOWER_KV: kv } });
  const post = (kv, body) => api.onRequestPost({ request: new Request('https://x/api/plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), env: { MOWER_KV: kv } });
  const J = async (r) => ({ s: r.status, b: await r.json() });

  // --- auth: reads AND writes are family-only ---
  const kv = mockKV({ ctrl_token: TOK });
  ok((await get(kv)).status === 401, 'GET with no token must be 401');
  ok((await get(kv, 'wrong-token-wrong-token')).status === 401, 'GET with a wrong token must be 401');
  ok((await post(kv, { action: 'device', device: { n: 5, x: 1, y: 1 } })).status === 401, 'POST with no token must be 401');
  ok((await post(kv, { ctrl_token: 'wrong-token-wrong-token', action: 'device', device: { n: 5, x: 1, y: 1 } })).status === 401, 'POST with a wrong token must be 401');
  ok(!kv._m.has('plan_v1'), 'a refused POST must not write anything');
  ok((await get(mockKV({ ctrl_token: 'short' }), 'short')).status === 401, 'a stored token under 16 chars must never match');
  ok((await get(mockKV({}), '')).status === 401, 'empty token vs no stored token must be 401');
  let r = await J(await get(kv, TOK));
  ok(r.s === 200 && r.b.ok && Object.keys(r.b.devices).length === 0 && Object.keys(r.b.registers).length === 0 && r.b.log.length === 0,
    'GET with the family token returns an empty store on a fresh KV');

  // --- device edits, keyed by device number ---
  r = await J(await post(kv, { ctrl_token: TOK, action: 'device', device: { n: 93, name: 'Smoke + CO detector', cat: 'OTH', x: 41.5, y: 13.2, note: 'hallway', ip: '192.168.1.134' }, msg: 'Smoke detector placed' }));
  ok(r.s === 200 && r.b.device && r.b.device.n === 93 && r.b.device.x === 41.5, 'a device edit is stored under its number');
  r = await J(await post(kv, { ctrl_token: TOK, action: 'device', device: { n: 93, x: 40, y: 12 }, msg: 'Smoke detector moved' }));
  ok(r.b.device.name === 'Smoke + CO detector' && r.b.device.note === 'hallway' && r.b.device.ip === '192.168.1.134' && r.b.device.x === 40 && r.b.device.y === 12,
    'a drag (x/y only) keeps the name, note and address');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'device', device: { n: 'abc', x: 1, y: 1 } }))).s === 400, 'a non-numeric device number is refused');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'device', device: { n: 0, x: 1, y: 1 } }))).s === 400, 'device number 0 is refused');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'device', device: { n: 7, x: 'left', y: 1 } }))).s === 400, 'a non-number position is refused');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'device', device: { n: 7, x: 1e9, y: 1 } }))).s === 400, 'an absurd position is refused');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'device', device: { n: 7, removed: 'yes' } }))).s === 400, 'removed must be a real boolean');
  r = await J(await post(kv, { ctrl_token: TOK, action: 'device', device: { n: 93, removed: true } }));
  let all = (await J(await get(kv, TOK))).b;
  ok(all.devices['93'] && all.devices['93'].removed === true && all.devices['93'].name === 'Smoke + CO detector', 'removed hides a device but keeps its record');

  // --- duct registers ---
  r = await J(await post(kv, { ctrl_token: TOK, action: 'register', register: { id: 'living', x: 24.5, y: 28.3 } }));
  ok(r.s === 200 && r.b.register && r.b.register.id === 'living', 'a register move is stored under its id');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'register', register: { id: '../x', x: 1, y: 1 } }))).s === 400, 'a register id with odd characters is refused');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'register', register: { id: 'office' } }))).s === 400, 'a register needs both x and y');

  // --- the edit log: kept, capped at 60 ---
  all = (await J(await get(kv, TOK))).b;
  ok(all.log.length === 2 && all.log[1].msg === 'Smoke detector moved' && all.log[1].t, 'edits with a msg are logged, in order, with a time');
  for (let i = 0; i < 70; i++) await post(kv, { ctrl_token: TOK, action: 'log', msg: 'entry ' + i });
  all = (await J(await get(kv, TOK))).b;
  ok(all.log.length === 60 && all.log[59].msg === 'entry 69', 'the log keeps the last 60 entries (' + all.log.length + ')');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'log', msg: '' }))).s === 400, 'an empty log entry is refused');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'nuke' }))).s === 400, 'an unknown action is refused');

  // --- unreadable document is never overwritten ---
  const kvBad = mockKV({ ctrl_token: TOK, plan_v1: '{not json' });
  r = await J(await post(kvBad, { ctrl_token: TOK, action: 'device', device: { n: 5, x: 1, y: 1 } }));
  ok(r.s === 500 && kvBad._m.get('plan_v1') === '{not json', 'an unreadable stored document is left untouched');

  // --- the maintenance token also works ---
  ok((await get(mockKV({ mower_ctrl_token: 'maint-token-0123456789' }), 'maint-token-0123456789')).status === 200, 'the maintenance token can read');

  console.log(`plan-api-test: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.message); process.exit(1); });
