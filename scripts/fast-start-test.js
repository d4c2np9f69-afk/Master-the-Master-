#!/usr/bin/env node
// fast-start-test.js - the app opens at once, also when others are slow (2026-12-23).
//
// The first picture   does not wait for any other company's server. Until 12-23 the page stayed blank until Google had
//                     answered for two typefaces; they come from this site now.
// Pictures            a device that is logged in does not fetch the title picture it never sees, nor the hidden home photo.
//                     Those further down the page wait until the house has answered, or somebody scrolls.
// The nine cells      are filled from the first answer of the house, not after a second question; one request for all.
// Last readings       until then, gray and with their time. Never smoke & CO, water, gas or who is home; gone with the login.
// The copy saved on the device has its own test: sw-weak-signal-test.js.
//
// The page comes from disk. The house is made up, every answer is written here, and nothing reaches the live site.
// Usage: node scripts/fast-start-test.js [--root <dir>] [--shots <dir>]
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const ROOT = path.resolve(arg('--root') || path.join(__dirname, '..')), SHOTS = arg('--shots');

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (got === undefined ? '' : '  -> ' + JSON.stringify(got).slice(0, 400))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const NOW = '2026-06-10T17:00:00Z', at = new Date(new Date(NOW) - 60000).toISOString();
const T = (entity_id, state, attributes) => ({ entity_id, state, attributes: attributes || {}, last_changed: at, last_updated: at, last_reported: at });
const HOUSE = [
  T('binary_sensor.test_hall_smoke_alarm', 'off', { device_class: 'smoke', friendly_name: 'Hall Smoke' }),
  T('binary_sensor.test_sink_leak', 'off', { device_class: 'moisture', friendly_name: 'Test Sink Leak' }),
  T('binary_sensor.front_door_contact', 'off', { device_class: 'door', friendly_name: 'Front Door' }), T('binary_sensor.back_deck_door_contact', 'off', { device_class: 'door', friendly_name: 'Back Deck Door' }), T('binary_sensor.garage_man_door_contact', 'off', { device_class: 'door', friendly_name: 'Garage Man Door' }),
  T('cover.test_garage_door', 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }), T('binary_sensor.garage_door_down_contact', 'off', { device_class: 'garage_door', friendly_name: 'Garage Door Down' }),   // the contact carries the state of the cover; without it the app says "not answering" (since v207)
  T('climate.hcc_thermostat', 'heat', { friendly_name: 'Thermostat', current_temperature: 66, hvac_action: 'idle' }),
  T('person.test', 'home', { friendly_name: 'Test' }),
];
const LAST = { at: new Date('2026-06-10T03:32:00Z').getTime(), c: { electric: 'NORMAL', hvac: 'Cooling normally', garage: 'OPEN', doors: '1 OPEN', devices: '9 / 9 ONLINE' } };   // 10:32 PM the evening before

async function open(browser, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', timezoneId: o.tz || 'America/Chicago' });
  const asked = [], errs = [], started = Date.now(); let free; const held = new Promise((r) => { free = r; });
  await ctx.route('**/*', async (rt) => {
    const u = rt.request().url(); if (u.startsWith(ORIGIN)) return rt.fallback();
    asked.push(u); await sleep(3000); return rt.abort().catch(() => {});   // everybody else is slow, and then does not answer
  });
  await ctx.route('**/api/**', async (rt) => {
    const u = new URL(rt.request().url()), json = (body, status = 200) => rt.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }).catch(() => {});
    if (rt.request().method() !== 'GET') return rt.abort();
    if (u.pathname !== '/api/ha') return json({});
    const p = u.searchParams.get('path') || ''; asked.push(p);
    if (p === '/api/') { await sleep(o.ping || 0); return json({ message: 'API running.' }); }
    if (p === '/api/states') { if (o.hold) await held; return o.down ? json({}, 502) : json(HOUSE); }
    return json([], 404);
  });
  await serveFromDisk(ctx, ROOT);
  await ctx.addInitScript(([login, last]) => { if (window !== window.top) return; if (sessionStorage.getItem('_set')) return; sessionStorage.setItem('_set', '1');
    if (login) localStorage.setItem('ha_token', 'test'); if (last) localStorage.setItem('hcc_last', JSON.stringify(last)); }, [o.login !== false, o.last || null]);
  const pg = await ctx.newPage(), pics = [];
  pg.on('request', (r) => { const m = /\/images\/([\w-]+\.\w+)/.exec(r.url()); if (m) pics.push(m[1]); });
  pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await watchLoads(pg, errs);
  await pg.clock.setFixedTime(new Date(NOW));
  await pg.goto(ORIGIN + '/', { waitUntil: 'commit' });
  return { ctx, pg, errs, asked, pics, free, started };
}
const cells = (pg) => pg.evaluate(() => Object.fromEntries(['people', 'water', 'electric', 'gas', 'hvac', 'garage', 'doors', 'devices', 'smoke'].map((k) => { const e = document.getElementById('grd-' + k); return [k, [e.textContent.trim(), /hs-dim/.test(e.className) ? 'gray' : 'color', e.getAttribute('data-last') || '']]; })));
const none = (c, ks) => ks.every((k) => c[k][0] === '\u2014' && !c[k][2]);

(async () => {
  const browser = await chromium.launch();
  try {
    console.log('\nthe first picture');
    {
      const { ctx, pg, errs, asked, pics } = await open(browser, { ping: 3000 });
      await pg.waitForLoadState('domcontentloaded');
      const paint = await pg.evaluate(() => new Promise((done) => { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') done(Math.round(e.startTime)); })).observe({ type: 'paint', buffered: true }); setTimeout(() => done(99999), 9000); }));
      check('comes within a second while every other company takes 3 seconds', paint < 1000, paint);
      await pg.waitForTimeout(1200);
      const c = await cells(pg), n = asked.filter((p) => p === '/api/states').length;
      check('the cells hold real values before the check "is the house there" has come back', c.hvac[0] === 'Idle' && c.hvac[1] === 'color' && c.doors[1] === 'color' && c.water[1] === 'color', c);
      check('and the house was asked for its state once', n === 1, n);
      check('no typeface is asked from another company', !asked.some((u) => /fonts\.g/.test(u)), asked.filter((u) => /fonts/.test(u)));
      const ours = await pg.evaluate(async () => { const f = ['700 16px Archivo', '600 30px Cinzel']; await Promise.all(f.map((x) => document.fonts.load(x))); return [...document.fonts].filter((x) => x.status === 'loaded').map((x) => x.family.replace(/["']/g, '')).sort().join(); });
      check('both typefaces load from this site', ours === 'Archivo,Cinzel', ours);
      check('the photo of the house is fetched, and no other big one: not the wide one, not the hidden home photo', pics.includes('splash-portrait.webp') && !pics.some((p) => /splash-landscape|hero-guardian|hero-home/.test(p)), pics);
      check('no page errors', errs.length === 0, errs);
      await ctx.close();
    }
    for (const [name, how] of [['the house has answered', (o) => o.free()], ['somebody scrolls', (o) => o.pg.evaluate(() => scrollTo(0, 400))]]) {
      const o = await open(browser, { hold: true });
      await o.pg.waitForLoadState('domcontentloaded'); await o.pg.waitForTimeout(900);
      const early = o.pics.filter((p) => /util|lux|dispatch/.test(p)); await how(o); await o.pg.waitForTimeout(900);
      const s = await o.pg.evaluate(async () => { const i = [...document.querySelectorAll('#section-home img, #section-guardian img')].filter((x) => /util-|lux|dispatch/.test(x.src || x.dataset.src)); i.forEach((x) => { x.loading = 'eager'; }); await new Promise((r) => setTimeout(r, 700)); return [i.length, i.filter((x) => x.naturalWidth > 0).length]; });
      check(`the pictures further down wait until ${name}, then all of them come`, early.length === 0 && s[0] >= 5 && s[1] === s[0], [early, s]);
      await o.ctx.close();
    }
    {
      const { ctx, pg, pics } = await open(browser, { login: false, last: LAST });
      await pg.waitForLoadState('load'); await pg.waitForTimeout(500);
      const s = await pg.evaluate(() => { const i = document.querySelector('.splash-bg'); return { drawn: !!i && i.naturalWidth > 0 && i.getClientRects().length > 0, box: document.querySelector('#splashLoginBox button').getClientRects().length }; });
      check('not logged in: the title picture and the LOG IN button are there', s.drawn && s.box === 1 && pics.includes('splash-portrait.webp'), [s, pics]);
      const c = await cells(pg);
      check('not logged in: no last readings, and what was kept is gone', Object.values(c).every((x) => !x[2] && x[0] !== 'OPEN') && await pg.evaluate(() => localStorage.getItem('hcc_last')) === null, c);
      await ctx.close();
    }

    console.log('\nlast readings');
    for (const tz of ['America/Chicago', 'Asia/Tokyo']) {
      const { ctx, pg, errs, free } = await open(browser, { hold: true, last: LAST, tz });
      await pg.waitForLoadState('domcontentloaded'); await pg.waitForTimeout(400);
      const c = await cells(pg), when = 'at Tue 10:32 PM';
      check(`${tz}: what was read last, gray, with the time at the house`, ['electric', 'hvac', 'garage', 'doors', 'devices'].every((k) => c[k][0] === LAST.c[k] && c[k][1] === 'gray' && c[k][2] === when), c);
      check(`${tz}: never smoke & CO, water, gas or who is home`, none(c, ['smoke', 'water', 'gas', 'people']), c);
      if (SHOTS && tz === 'America/Chicago') await pg.screenshot({ path: path.join(SHOTS, 'fast-last.png') });
      const wide = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      free(); await pg.waitForTimeout(600); const d = await cells(pg);
      check(`${tz}: the real answer takes their place, without a time`, d.garage[0] === 'CLOSED' && d.doors[0] === 'ALL CLOSED' && Object.values(d).every((x) => !x[2]) && d.garage[1] === 'color', d);
      const kept = await pg.evaluate(() => JSON.parse(localStorage.getItem('hcc_last')));
      check(`${tz}: only those five are kept, with the time`, !!kept && kept.at === new Date(NOW).getTime() && Object.keys(kept.c).every((k) => k in LAST.c) && kept.c.garage === 'CLOSED', kept);
      check(`${tz}: nothing sideways, no page errors`, wide <= 0 && errs.length === 0, [wide, errs]);
      await ctx.close();
    }
    {
      const { ctx, pg } = await open(browser, { down: true, last: LAST });
      await pg.waitForLoadState('domcontentloaded'); await pg.waitForTimeout(1200); const c = await cells(pg);
      check('the house does not answer: they stay gray and keep their time', c.garage[0] === 'OPEN' && c.garage[1] === 'gray' && /10:32 PM/.test(c.garage[2]) && none(c, ['smoke', 'water', 'gas']), c);
      await ctx.close();
    }
    for (const [name, last] of [['older than a week', { ...LAST, at: new Date(NOW).getTime() - 8 * 86400000 }], ['from the future', { ...LAST, at: new Date(NOW).getTime() + 86400000 }], ['damaged', 'x']]) {
      const { ctx, pg, errs } = await open(browser, { hold: true, last });
      await pg.waitForLoadState('domcontentloaded'); await pg.waitForTimeout(400); const c = await cells(pg);
      check(`${name}: not shown`, none(c, ['garage', 'doors', 'hvac', 'smoke']) && errs.length === 0, [c, errs]); await ctx.close();
    }
    {
      const { ctx, pg } = await open(browser, {});
      await pg.waitForLoadState('domcontentloaded'); await pg.waitForTimeout(800);
      const before = await pg.evaluate(() => localStorage.getItem('hcc_last')); pg.on('dialog', (d) => d.accept());
      await pg.evaluate(() => acctClear('ha'));
      check('logging out removes them', !!before && await pg.evaluate(() => localStorage.getItem('hcc_last')) === null, before);
      check('an answer that comes in after logging out does not bring them back', await pg.evaluate(() => { grdLastKeep(); return localStorage.getItem('hcc_last'); }) === null, 'kept again');
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
