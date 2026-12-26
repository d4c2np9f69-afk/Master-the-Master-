#!/usr/bin/env node
// still-page-test.js - the front page stands still while its answers come in (2026-12-25). Compares places and heights
// before, between and after the answers. No milliseconds, so a busy computer cannot change the result.
//
// The nine cells     on a phone a small number arrived under the word and pushed the word and the rows above it up.
// The charts         a tile grew when the line under its number came.
// The four stories   two of the buttons came with the first answer and moved the others.
// No empty hole      somebody who is not logged in gets no room kept for numbers that never come.
//
// The house is made up and its answer is held back until the first look is taken. Nothing reaches the live site.
// Usage: node scripts/still-page-test.js [--root <dir>]     (v200 must FAIL)
'use strict';
const path = require('path'), http = require('http');
const { chromium } = require('playwright');
const { fromDisk } = require('./lib/disk-origin');
const i = process.argv.indexOf('--root'), ROOT = path.resolve(i > 0 ? process.argv[i + 1] : path.join(__dirname, '..'));
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '  -> ' + JSON.stringify(got).slice(0, 600)); } };
const T = (entity_id, state, attributes) => ({ entity_id, state, attributes: attributes || {}, last_changed: new Date(Date.now() - 60000).toISOString(), last_updated: new Date(Date.now() - 60000).toISOString() });
const HOUSE = [T('climate.hcc_thermostat', 'heat', { friendly_name: 'Thermostat', current_temperature: 66, hvac_action: 'idle' }),
  T('cover.test_garage_door', 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }), ...[['front_door', 'Front Door'], ['back_deck_door', 'Back Deck Door'], ['garage_man_door', 'Garage Man Door']].map((d) => T('binary_sensor.' + d[0] + '_contact', 'off', { device_class: 'door', friendly_name: d[1] }))];   // all three doors: with fewer the house is still starting up, and the page says so in a line of its own
// Where everything stands: [top, height] of each cell, its word and its name, each tile and each of the four buttons (left edge too).
const look = () => {
  const out = {}, y = window.pageYOffset, put = (k, e, x) => { const r = e.getBoundingClientRect(); out[k] = [r.top + y, r.height].concat(x ? [r.left] : []).map((n) => Math.round(n * 2) / 2); };
  document.querySelectorAll('#grdHeroReadout .grd-hero-cell').forEach((c) => { const v = c.querySelector('.hs-val'), k = v.id.slice(4); put('cell ' + k, c); put('name ' + k, c.querySelector('.grd-hero-lbl')); put('word ' + k, v); });
  document.querySelectorAll('#fpGrid .fp-tile').forEach((t) => put('tile ' + t.querySelector('.fp-v').id, t, 1));
  document.querySelectorAll('.fp-days button').forEach((b) => put('button ' + b.querySelector('span').textContent, b, 1)); return out;
};
const moved = (a, b, kind) => [...new Set(Object.keys(a).concat(Object.keys(b)))].filter((k) => k.startsWith(kind) && JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => [k, a[k] || 'not there', b[k] || 'not there']);

(async () => {
  let held = [], hold = true;
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), json = (b, s = 200) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(b)); };
    if (u.pathname === '/api/ha' && u.searchParams.get('path') === '/api/states') { const go = () => json(HOUSE); return hold ? void held.push(go) : go(); }
    if (u.pathname.startsWith('/api/')) return json({}, q.method === 'GET' ? 200 : 403);
    if (u.pathname === '/service-worker.js') { r.writeHead(404); return r.end(); }
    const f = fromDisk(ROOT, u.pathname); r.writeHead(f.status, { 'Content-Type': f.contentType || 'text/plain' }); r.end(f.body);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/', browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const open = async (width, height, login) => {
    held = []; hold = true; const ctx = await browser.newContext({ viewport: { width, height }, timezoneId: 'America/Chicago', serviceWorkers: 'block' }), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); if (login) await ctx.addInitScript(() => localStorage.setItem('ha_token', 'test'));
    await pg.goto(base, { waitUntil: 'load' }); await pg.evaluate(() => document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 0)))); return { ctx, pg, errs };
  };
  try {
    for (const [name, width, height] of [['phone', 390, 844], ['kitchen iPad', 1024, 768], ['TV', 1536, 864]]) {
      const { ctx, pg, errs } = await open(width, height, true);
      const before = await pg.evaluate(look), waits = held.length > 0 && await pg.evaluate(() => document.getElementById('grd-hvac').textContent.trim() !== 'Idle');
      check(name + ': the first look is taken before the house has answered', waits, held.length);
      hold = false; held.forEach((go) => go()); held = [];
      const came = await pg.waitForFunction(() => document.getElementById('grd-hvac').textContent.trim() === 'Idle' && /66/.test(document.getElementById('fdn-hvac').textContent) && document.getElementById('fdn-doors').textContent, null, { timeout: 20000 }).then(() => true, () => false);
      check(name + ': the answer is on the page', came, 0); const house = await pg.evaluate(look);
      // The meters come later, from another answer: their cards are filled the way the page fills them, with made-up words of the usual length.
      const now = await pg.evaluate(async (fn) => {
        const word = (id, w) => { const e = document.getElementById(id); e.textContent = w; }; [['grd-electric', 'NORMAL'], ['grd-gas', 'NORMAL']].forEach((x) => grdSet(x[0], x[1], 'hs-ok')); await new Promise((r) => setTimeout(r, 0)); const mid = (0, eval)('(' + fn + ')')();
        word('util-elec-month', '100 kWh'); word('util-gas-month', '1.00 ccf'); word('fpCliS', 'Set to 66°, idle'); word('fpEleS', 'Read through 1 PM'); word('fpWatS', '10 gal yesterday'); word('fpGasS', '1.00 ccf yesterday'); word('fpWxS', 'Barometer 30.00, steady');
        await new Promise((r) => setTimeout(r, 0)); return { mid, end: (0, eval)('(' + fn + ')')(), nums: ['electric', 'gas', 'hvac', 'doors'].map((k) => document.getElementById('fdn-' + k).textContent) };
      }, look.toString());
      check(name + ': every small number is there at the end', now.nums.every(Boolean), now.nums);
      for (const [what, kind] of [['the nine cells', 'cell'], ['their names', 'name'], ['their words', 'word'], ['the tiles with charts', 'tile'], ['the four stories', 'button']]) {
        const m = [[before, house], [house, now.mid], [now.mid, now.end]].map((p) => moved(p[0], p[1], kind)); check(name + ': ' + what + ' stay where they are, and as high', Object.keys(now.end).some((k) => k.startsWith(kind)) && m.every((x) => !x.length), m);
      }
      check(name + ': no page errors', errs.length === 0, errs); await ctx.close();
    }
    {
      const { ctx, pg, errs } = await open(390, 844, false);
      const r = await pg.evaluate(() => ({ kept: [...document.querySelectorAll('#grdHeroReadout .fd-num')].filter((e) => !e.textContent && e.offsetHeight).map((e) => e.id), buttons: document.querySelectorAll('.fp-days button').length }));
      check('not logged in: no room kept for numbers that never come, and no button of a page that needs the login', !r.kept.length && r.buttons === 2 && !errs.length, [r, errs]); await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
