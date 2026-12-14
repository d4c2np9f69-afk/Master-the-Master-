#!/usr/bin/env node
/* inventory-api-test.js — functions/api/inventory.js through a mock KV (OPEN_ITEMS #357, 2026-12-14).
 *
 * What it guards, each one a way the inventory could hurt Jeff:
 *   - the list says what is in the house and what it is worth, on a PUBLIC site: no read or write
 *     without the family ctrl_token, and a short / empty stored token never matches
 *   - a Homebox re-import must NEVER overwrite a count or a minimum set in the app
 *   - a count never goes below 0; junk numbers are refused, not stored
 *   - an unreadable stored document is never overwritten (that would wipe the inventory)
 *   - nothing is deleted: archive only hides
 * No network. Exit 1 on any failure.
 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');

const TOK = 'family-ctrl-token-0123456789abcdef';
function mockKV(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { _m: m, async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, String(v)); } };
}
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; } else { fail++; console.log('FAIL ' + msg); } };

(async () => {
  const api = await import(pathToFileURL(path.join(__dirname, '..', 'functions', 'api', 'inventory.js')).href);
  const get = (kv, tok) => api.onRequestGet({ request: new Request('https://x/api/inventory', { headers: tok ? { 'X-HCC-Ctrl': tok } : {} }), env: { MOWER_KV: kv } });
  const post = (kv, body) => api.onRequestPost({ request: new Request('https://x/api/inventory', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), env: { MOWER_KV: kv } });
  const J = async (r) => ({ s: r.status, b: await r.json() });

  // --- auth ---
  const kv = mockKV({ ctrl_token: TOK });
  ok((await get(kv)).status === 401, 'GET with no token must be 401');
  ok((await get(kv, 'wrong-token-wrong-token')).status === 401, 'GET with a wrong token must be 401');
  ok((await post(kv, { action: 'set', item: { name: 'x' } })).status === 401, 'POST with no token must be 401');
  ok(!kv._m.has('inv_v1'), 'a refused POST must not write anything');
  ok((await get(mockKV({ ctrl_token: 'short' }), 'short')).status === 401, 'a stored token under 16 chars must never match');
  ok((await get(mockKV({}), '')).status === 401, 'empty token vs no stored token must be 401');
  ok((await J(await get(kv, TOK))).b.items.length === 0, 'GET with the family token returns an empty list on a fresh KV');

  // --- set / qty ---
  let r = await J(await post(kv, { ctrl_token: TOK, action: 'set', item: { name: 'Toilet paper', room: 'laundry', qty: 12, min: 6, unit: 'rolls' } }));
  ok(r.s === 200 && r.b.item && r.b.item.id, 'set creates an item');
  const tp = r.b.item.id;
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'set', item: { name: '' } }))).s === 400, 'an item with no name is refused');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'set', item: { name: 'x', qty: 'lots' } }))).s === 400, 'a non-number qty is refused');
  r = await J(await post(kv, { ctrl_token: TOK, action: 'qty', id: tp, delta: -20 }));
  ok(r.b.item.qty === 0, 'qty never goes below 0 (got ' + (r.b.item && r.b.item.qty) + ')');
  r = await J(await post(kv, { ctrl_token: TOK, action: 'qty', id: tp, qty: 4 }));
  ok(r.b.item.qty === 4, 'qty can be set outright');
  r = await J(await post(kv, { ctrl_token: TOK, action: 'set', item: { id: tp, min: 8 } }));
  ok(r.b.item.name === 'Toilet paper' && r.b.item.qty === 4 && r.b.item.min === 8, 'a partial set keeps the other fields');
  ok((await J(await post(kv, { ctrl_token: TOK, action: 'qty', id: 'nope', delta: 1 }))).s === 404, 'qty on a missing id is 404');

  // --- import never overwrites app counts ---
  r = await J(await post(kv, { ctrl_token: TOK, action: 'import', items: [{ hb: 'hb-1', name: 'Drill', room: 'garage', qty: 1, value: 99 }, { name: 'no hb id' }] }));
  ok(r.b.added === 1, 'import adds items that carry a Homebox id, skips ones that do not (added=' + r.b.added + ')');
  let all = (await J(await get(kv, TOK))).b.items; const drill = all.find((i) => i.hb === 'hb-1');
  await post(kv, { ctrl_token: TOK, action: 'set', item: { id: drill.id, qty: 3, min: 2 } });
  r = await J(await post(kv, { ctrl_token: TOK, action: 'import', items: [{ hb: 'hb-1', name: 'Drill, cordless', qty: 1, min: 0 }] }));
  all = (await J(await get(kv, TOK))).b.items; const d2 = all.find((i) => i.hb === 'hb-1');
  ok(r.b.refreshed === 1 && d2.name === 'Drill, cordless', 're-import refreshes the name');
  ok(d2.qty === 3 && d2.min === 2, 're-import must NOT overwrite qty/min set in the app (qty=' + d2.qty + ' min=' + d2.min + ')');
  ok(all.length === 2, 're-import does not duplicate (' + all.length + ' items)');

  // --- archive hides, never deletes ---
  await post(kv, { ctrl_token: TOK, action: 'archive', id: tp });
  all = (await J(await get(kv, TOK))).b.items;
  ok(all.length === 2 && all.find((i) => i.id === tp).archived === true, 'archive keeps the item, flagged archived');

  // --- unreadable document is never overwritten ---
  const kvBad = mockKV({ ctrl_token: TOK, inv_v1: '{not json' });
  r = await J(await post(kvBad, { ctrl_token: TOK, action: 'set', item: { name: 'x' } }));
  ok(r.s === 500 && kvBad._m.get('inv_v1') === '{not json', 'an unreadable stored document is left untouched');

  // --- the maintenance token also works (imports run from the Acer) ---
  ok((await get(mockKV({ mower_ctrl_token: 'maint-token-0123456789' }), 'maint-token-0123456789')).status === 200, 'the maintenance token can read');

  console.log(`inventory-api-test: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.stack); process.exit(1); });
