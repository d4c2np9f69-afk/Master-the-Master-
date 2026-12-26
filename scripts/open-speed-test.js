#!/usr/bin/env node
// open-speed-test.js - what makes the app open fast on a slow phone (2026-12-25). Counts requests, order and work, never
// milliseconds, so a busy computer cannot change the result.
//
// Asked at once     the question to the house leaves with the first piece of the page. It used to wait for all of it, 1.2 MB.
// Asked once        the loaders take that answer. It is not used for another login, nor when it is older than 20 seconds.
// One at a time     the cards that wait for the same answer draw one after another, with room for the screen in between.
// No detours        naming what is silent reads each entity a few times, not once for every other one.
//
// The page comes from disk in two pieces. The house is made up, and nothing reaches the live site.
// Usage: node scripts/open-speed-test.js [--root <dir>]     (v199 must FAIL)
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const { fromDisk } = require('./lib/disk-origin');
const i = process.argv.indexOf('--root'), ROOT = path.resolve(i > 0 ? process.argv[i + 1] : path.join(__dirname, '..'));
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '  -> ' + JSON.stringify(got).slice(0, 300)); } };
const T = (entity_id, state, attributes) => ({ entity_id, state, attributes: attributes || {}, last_changed: new Date(Date.now() - 60000).toISOString(), last_updated: new Date(Date.now() - 60000).toISOString() });
const HOUSE = [T('climate.hcc_thermostat', 'heat', { friendly_name: 'Thermostat', current_temperature: 66, hvac_action: 'idle' }),
  T('cover.test_garage_door', 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }), T('binary_sensor.test_front_door', 'off', { device_class: 'door', friendly_name: 'Front Door' })];
const FIRST = 64 * 1024;

(async () => {
  let asked = [], rest = null, sent = false;
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), json = (b, s = 200) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(b)); };
    if (u.pathname === '/api/ha' && u.searchParams.get('path') === '/api/states') { asked.push({ whole: sent, key: q.headers.authorization }); if (rest) rest(); return json(HOUSE); }
    if (u.pathname.startsWith('/api/')) return json({}, q.method === 'GET' ? 200 : 403);
    if (u.pathname === '/service-worker.js') { r.writeHead(404); return r.end(); }
    const f = fromDisk(ROOT, u.pathname); r.writeHead(f.status, { 'Content-Type': f.contentType || 'text/plain' });
    if (u.pathname !== '/') return r.end(f.body);
    // the rest of the page follows when the house has been asked, or after 4 seconds
    r.write(f.body.subarray(0, FIRST)); let gone = false;
    rest = () => { if (!gone) { gone = true; rest = null; sent = true; r.end(f.body.subarray(FIRST)); } };
    setTimeout(() => rest && rest(), 4000);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/', browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const open = async (login) => {
    asked = []; sent = false; const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Chicago' }), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); if (login) await ctx.addInitScript(() => localStorage.setItem('ha_token', 'test'));
    await pg.goto(base, { waitUntil: 'load' }); return { ctx, pg, errs };
  };
  try {
    {
      const { ctx, pg, errs } = await open(true);
      await pg.waitForFunction(() => document.getElementById('grd-hvac').textContent.trim() === 'Idle', null, { timeout: 15000 }).catch(() => {});
      check('the house is asked when only the first 64 KB of the page are here', asked.length > 0 && !asked[0].whole, asked);
      check('with the login of this device', !!asked[0] && asked[0].key === 'Bearer test', asked[0]);
      check('the nine cells are filled from that answer, and the house was asked once', asked.length === 1 && await pg.evaluate(() => document.getElementById('grd-hvac').textContent.trim() + (document.getElementById('grd-hvac').getAttribute('data-last') || '')) === 'Idle', asked);
      const old = await pg.evaluate(() => { if (typeof haEarly !== 'function') return 'no haEarly'; const ask = Promise.resolve(new Response('[]')), at = Date.now(), t = (o) => { window.hccEarly = Object.assign({ at, key: 'test', ask }, o); return !!haEarly(); };
        const r = [t({}), t({ at: at - 21000 }), t({ at: at + 60000 }), t({ key: 'another' })]; r.push(!!haEarly()); return r; });
      check('it is used when fresh; not when 21 s old, from the future, for another login, or a second time', JSON.stringify(old) === '[true,false,false,false,false]', old);
      const line = await pg.evaluate(async () => {
        const log = []; haStatesInvalidate();
        await Promise.all([0, 1, 2, 3, 4, 5].map((n) => haFetch('/api/states').then((r) => { log.push(n); const c = new MessageChannel(); c.port1.onmessage = () => log.push('free'); c.port2.postMessage(0); return r.json(); })));
        await new Promise((r) => setTimeout(r, 50)); return log;
      });
      const at = (n) => line.indexOf(n), gaps = [0, 1, 2, 3].filter((n) => line.slice(at(n), at(n + 2)).includes('free')).length;
      check('six cards that wait for one answer get it in their order, never all in one stretch', gaps === 4 && line.filter((x) => x !== 'free').join('') === '012345', line);
      const w = await pg.evaluate(() => {
        let reads = 0; const mk = (id, state) => { const o = { state, attributes: {} }; Object.defineProperty(o, 'entity_id', { enumerable: true, get() { reads++; return id; } }); return o; };
        const S = []; for (let f = 0; f < 60; f++) for (let k = 0; k < 10; k++) S.push(mk('sensor.box' + f + '_part_' + k, f < 12 || (f < 20 && k === 3) ? 'unavailable' : '1'));
        const q = hccQuietThings(S), n = reads; return { each: n / S.length, things: q.things.length, first: q.things[0], blank: q.blank.length, ids: q.list[0].ids.length };
      });
      check('of 600 readings, 128 silent: each is read fewer than 30 times', w.each < 30, w);
      check('and the names come out right: 12 silent things of ten readings, 8 blank readings', w.things === 12 && w.first === 'Box0' && w.ids === 10 && w.blank === 8, w);
      check('no page errors', errs.length === 0, errs);
      await ctx.close();
    }
    {
      const { ctx, pg, errs } = await open(false); await pg.waitForTimeout(1200);
      check('not logged in: the house is not asked at all', asked.length === 0 && errs.length === 0, [asked, errs]);
      await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
