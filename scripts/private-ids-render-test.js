#!/usr/bin/env node
// private-ids-render-test.js - what a stranger sees, what the family sees (2026-12-23).
//
// The VINs, the weather station's ID, name and coordinates, and the mower's positions are not in
// the page: they arrive after the family login. This test opens
// the real page in a real browser four ways and reads the screen:
//   signed out               every private row says so, the map says so, FLASH cannot be pressed
//   signed in                every row is filled, the map draws, FLASH sends the car's own VIN
//   signed in, no function   the page works, the rows say why they are empty
//   signing in               the same open page fills itself, with no reload
//
// /api/hours and /api/private are answered by the REAL handlers in functions/api over a pretend
// store. Every identifier here is made up; nothing reaches the live site, Home Assistant or a car.
//
// Usage: node scripts/private-ids-render-test.js [--shots <dir>]
const fs = require('fs');
const pretend = require('./pretend-store.js');
const path = require('path');
const { pathToFileURL } = require('url');
const { ORIGIN, fromDisk, watchLoads } = require('./lib/disk-origin');

const SANDBOX_PW = '/opt/node22/lib/node_modules/playwright';
const SANDBOX_CHROME = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
let chromium, sandbox = false;
try { ({ chromium } = require(SANDBOX_PW)); sandbox = fs.existsSync(SANDBOX_CHROME); } catch (e) { ({ chromium } = require('playwright')); }

const REPO = path.join(__dirname, '..');
const TILE = fs.readFileSync(path.join(REPO, 'images/zones/zone-1.jpg'));
const at = process.argv.indexOf('--shots'), SHOTS = at > 0 ? process.argv[at + 1] : '';

const FAMILY = 'test-family-token-0123456789';
const CAR = 'TESTCAR00M0000001', TRUCK = 'TESTTRKG010000002';   // 17 characters, check digits deliberately wrong
const STATION = { id: 'KTESTSTATION9', name: 'Test Hill', lat: 10.12345, lon: -20.54321 };
const OUT = 'Log in to see it';

let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? '  -> ' + detail : '')); } };

const walk = (n) => Array.from({ length: n }, (_, i) => [+(10 + i * 3 / 111320).toFixed(6), 20.5]);
const cells = {}; for (let i = 0; i < 40; i++) cells[`${1000000 + i},${2050000 + (i % 7)}`] = (i % 3) + 1;
const store = () => {
  const m = {
    ctrl_token: FAMILY,
    hours_data: JSON.stringify({ hours: 8, battery: 12.9, fw: '1.5.1', has_fix: true, lat: 10, lon: 20.5, track: [], lastSync: new Date().toISOString(), source: 'heartbeat', engine_running: false }),
    hours_history: JSON.stringify([{ date: '2026-11-04T20:48:30.000Z', hours_end: 8, hours_mow: 0.5, mow_ids: [5], track_pts: 60, track: walk(20) }]),
    yard_coverage: JSON.stringify(cells),
    'mow_trk:5': JSON.stringify({ pts: walk(60) }),
    sensor_log: JSON.stringify([{ date: '2026-11-04T20:48:30.000Z', hours: 8, battery: 12.9, lat: 10, lon: 20.5 }]),
  };
  return { m: { set: (k, v) => { m[k] = v; } }, get: async (k) => (k in m ? m[k] : null), put: async () => { throw new Error('a page read must not write'); } };
};
const STATES = [
  { entity_id: 'sensor.other_brand_range', state: '5', attributes: { vin: 'NOTTHISCAR0000000' } },
  { entity_id: 'sensor.gle_350_odometer', state: '30000', attributes: { friendly_name: 'GLE 350 Odometer', vin: CAR }, last_changed: '2026-12-01T00:00:00Z', last_updated: '2026-12-01T00:00:00Z' },
];

async function open(browser, api, { signedIn = false, noFunction = false, haDown = false, noVin = false, width = 1024 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [], hits = [], sent = [];
  const kv = store(), env = { MOWER_KV: kv, PRIVATE_IDS: JSON.stringify({ ford_vin: TRUCK, station: STATION }) };
  const login = pretend.login(kv);
  page.on('pageerror', (e) => errors.push(e.message));
  if (signedIn) await page.addInitScript(([t]) => { if (window !== window.top) return; localStorage.setItem('ha_token', 'x'.repeat(40)); localStorage.setItem('ctrl_token', t); }, [FAMILY]);
  await page.route('**/*', async (rt) => {
    const q = rt.request(), u = new URL(q.url());
    if (u.origin !== ORIGIN) {
      if (/arcgis|nationalmap|usgs/i.test(u.host)) return rt.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: TILE });
      return rt.abort();
    }
    if (!u.pathname.startsWith('/api/')) return rt.fulfill(fromDisk(REPO, u.pathname));
    hits.push(q.method() + ' ' + u.pathname + u.search);
    const J = (o, status = 200) => rt.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    const real = async (fn) => {
      const r = await fn({ env, request: new Request(q.url(), { headers: q.headers() }) });
      return rt.fulfill({ status: r.status, contentType: r.headers.get('content-type') || 'application/json', body: await r.text() });
    };
    if (u.pathname === '/api/hours' && q.method() === 'GET') return real(api.hours);
    // Cloudflare answers a path with no function with the page itself and status 200.
    if (u.pathname === '/api/private') return noFunction ? rt.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!DOCTYPE html><title>app</title>' }) : real(api.priv);
    if (u.pathname === '/api/auth') return rt.fulfill(login(q.postData()));
    if (u.pathname === '/api/ha') {
      if (haDown) return J({ error: 'down' }, 502);
      const p = u.searchParams.get('path') || '';
      if (q.method() !== 'GET' && /mbapi2020/.test(p)) { sent.push({ p, body: q.postData() }); return J([]); }
      if (q.method() === 'GET' && p === '/api/states') return J(noVin ? STATES.map((s) => ({ ...s, attributes: { friendly_name: s.attributes.friendly_name } })) : STATES);
    }
    return rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await watchLoads(page, errors);
  await page.goto(ORIGIN + '/');
  await page.waitForTimeout(500);
  const hideSplash = () => page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
  const tab = async (id) => { await page.evaluate((i) => hccSection(i, null), id); await page.waitForTimeout(900); };
  const read = () => page.evaluate(() => {
    const t = (e) => (e ? e.textContent.trim() : null), b = document.getElementById('carFlashBtn');
    return { priv: Object.fromEntries([...document.querySelectorAll('[data-priv]')].map((e, i) => [e.getAttribute('data-priv') + '#' + i, t(e)])),
      links: [...document.querySelectorAll('[data-priv-link]')].map((a) => ({ shown: getComputedStyle(a).display !== 'none', href: a.getAttribute('href') })),
      carVin: t(document.getElementById('carVIN')), carYear: t(document.getElementById('carYear')), flashOff: b ? b.disabled : null, why: t(document.getElementById('carFlashWhy')),
      whyShown: getComputedStyle(document.getElementById('carFlashWhy')).display !== 'none',
      map: t(document.getElementById('yardMapMsg')), loc: t(document.getElementById('sensorLoc')), batt: t(document.getElementById('sensorBatt')), pts: (window._lastTrack || []).length };
  });
  const shot = async (name, sel) => { if (!SHOTS) return; const e = await page.$(sel); if (e) { await e.scrollIntoViewIfNeeded(); await page.waitForTimeout(150); await e.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
  const visit = async () => { await tab('weather'); await tab('car'); await tab('yard'); await page.waitForTimeout(600); return read(); };
  return { ctx, page, errors, hits, sent, tab, read, shot, visit, hideSplash };
}
const all = (o, v) => Object.values(o).every((x) => x === v);
const n = (a, s) => a.hits.filter((h) => h === s).length;

(async () => {
  const load = (f) => import(pathToFileURL(path.join(REPO, 'functions/api', f)).href);
  const api = { hours: (await load('hours.js')).onRequestGet, priv: (await load('private.js')).onRequestGet };
  const browser = await chromium.launch(Object.assign({ args: ['--no-sandbox'] }, sandbox ? { executablePath: SANDBOX_CHROME } : {}));
  try {
    for (const width of [1024, 390]) {
      console.log(`\n-- signed out, ${width} px --`);
      const a = await open(browser, api, { width }); await a.hideSplash();
      const s = await a.visit();
      check('every private row says "Log in to see it"', Object.keys(s.priv).length >= 7 && all(s.priv, OUT), JSON.stringify(s.priv));
      check('the car\'s VIN and model year say it too', s.carVin === OUT && s.carYear === OUT, s.carVin + ' / ' + s.carYear);
      check('the station links are not offered', s.links.length === 2 && s.links.every((l) => !l.shown && !l.href), JSON.stringify(s.links));
      check('FLASH is off and says why', s.flashOff === true && s.whyShown && s.why === 'Log in to flash the lights', JSON.stringify([s.flashOff, s.why]));
      check('the map says "Log in to see the map"', s.map === 'Log in to see the map' && s.pts === 0, s.map);
      const lit = await a.page.evaluate(() => { const c = document.getElementById('yardMap'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240) k++; return k; });
      check('and the words are on the map itself, not an empty box', lit > 150, lit + ' white pixels');
      check('Last Location says it too, and the battery still reads', s.loc === OUT && /12\.90 V/.test(s.batt), s.loc + ' / ' + s.batt);
      check('no private call, no map or path download without a login', !a.hits.some((h) => /private|coverage|track/.test(h)), a.hits.filter((h) => /private|hours/.test(h)).join(' '));
      await a.page.evaluate(() => { carFlashLights(); return carMbSvc('sigpos_start').catch(() => {}); });
      check('nothing is ever sent to the car', a.sent.length === 0, JSON.stringify(a.sent));
      check('no page errors', a.errors.length === 0, a.errors.join(' | '));
      await a.shot(`out-map-${width}`, '#yardMap'); await a.tab('car'); await a.shot(`out-car-${width}`, '#section-car .sec-hero-car, .sec-hero-car'); await a.tab('weather'); await a.shot(`out-station-${width}`, '#wxStationCard');
      await a.ctx.close();
    }
    {
      console.log('\n-- signed in --');
      const a = await open(browser, api, { signedIn: true });
      const s = await a.visit(), v = Object.values(s.priv);
      check('the truck\'s VIN is shown', v.includes(TRUCK), JSON.stringify(s.priv));
      check('the station\'s ID, name and coordinates are shown', v.includes(STATION.id) && v.includes(STATION.name) && v.some((x) => /10\.12345°N, 20\.54321°W/.test(x)), JSON.stringify(s.priv));
      check('no row is left waiting', !v.some((x) => /Log in|Loading|Not |Could/.test(x)), JSON.stringify(v));
      check('the station links open that station', s.links.every((l) => l.shown && l.href.endsWith('/' + STATION.id)), JSON.stringify(s.links));
      check('the car\'s VIN comes from its own entities, with the year', s.carVin === CAR && s.carYear === '2021 (from VIN)', s.carVin + ' / ' + s.carYear);
      check('FLASH is on, with no note under it', s.flashOff === false && !s.whyShown, JSON.stringify([s.flashOff, s.why]));
      check('the whole mow is on the map', s.pts === 60 && /60 GPS points/.test(s.map), s.pts + ' ' + s.map);
      check('Last Location is a position', s.loc === '10.0000, 20.5000', s.loc);
      await a.page.evaluate(() => carFlashLights()); await a.page.waitForTimeout(300);
      check('FLASH sends the VIN the car itself gave', a.sent.length === 1 && JSON.parse(a.sent[0].body).vin === CAR && /sigpos_start$/.test(a.sent[0].p), JSON.stringify(a.sent));
      check('the private values are asked for once, not per tab', n(a, 'GET /api/private') === 1, n(a, 'GET /api/private'));
      const saved = await a.page.evaluate(() => JSON.stringify(localStorage));
      check('and never saved on the device', ![CAR, TRUCK, STATION.id, STATION.name].some((x) => saved.includes(x)));
      check('no page errors', a.errors.length === 0, a.errors.join(' | '));
      await a.shot('in-map', '#yardMap'); await a.tab('car'); await a.shot('in-car', '.sec-hero-car'); await a.tab('weather'); await a.shot('in-station', '#wxStationCard');
      await a.ctx.close();
    }
    {
      console.log('\n-- signed in, but the function is missing --');
      const a = await open(browser, api, { signedIn: true, noFunction: true }), s = await a.visit();
      check('the rows say so, and do not ask for a login that would not help', all(s.priv, 'Not on this server yet'), JSON.stringify(s.priv));
      check('the station links are not offered', s.links.every((l) => !l.shown), JSON.stringify(s.links));
      check('the car and the map do not depend on it', s.carVin === CAR && s.flashOff === false && s.pts === 60, JSON.stringify([s.carVin, s.pts]));
      check('no page errors', a.errors.length === 0, a.errors.join(' | '));
      await a.ctx.close();
    }
    for (const [what, opt, why] of [['Home Assistant cannot be reached', { haDown: true }, 'Could not reach Beehive'], ['the car has sent no VIN', { noVin: true }, 'The car has not sent it']]) {
      console.log(`\n-- signed in, ${what} --`);
      const a = await open(browser, api, Object.assign({ signedIn: true }, opt)); await a.tab('car'); if (opt.haDown) await a.page.waitForTimeout(6000);   // a failed first question is asked once more after 4 seconds; until then the page is still reading
      const s = await a.read();
      check(`the rows say "${why}"`, s.carVin === why && s.carYear === why, s.carVin + ' / ' + s.carYear);
      check('FLASH is off and says why', s.flashOff === true && s.whyShown && s.why.toLowerCase().includes(why.toLowerCase()), s.why);
      await a.page.evaluate(() => carFlashLights()); await a.page.waitForTimeout(300);
      check('a call that gets past the button still sends nothing', a.sent.length === 0, JSON.stringify(a.sent));
      await a.ctx.close();
    }
    {
      console.log('\n-- signing in on the open page --');
      const a = await open(browser, api);
      await a.page.evaluate(() => { ['weather', 'yard'].forEach((i) => hccSection(i, null)); }); await a.page.waitForTimeout(900);
      const before = await a.read();
      await a.page.evaluate(() => { splashLogin(); }); await pretend.type(a.page, '4071');
      await a.page.waitForFunction(() => (window._lastTrack || []).length === 60, { timeout: 10000 }).catch(() => {});
      await a.page.waitForTimeout(600);
      const s = await a.read();
      check('it started signed out', before.map === 'Log in to see the map' && all(before.priv, OUT), before.map);
      check('the map draws without a reload', s.pts === 60 && /GPS points/.test(s.map), s.map);
      check('the private rows fill without a reload', Object.values(s.priv).includes(TRUCK) && s.carVin === CAR && s.flashOff === false, JSON.stringify([s.priv, s.carVin]));
      check('no page errors', a.errors.length === 0, a.errors.join(' | '));
      await a.ctx.close();
    }
  } finally { await browser.close(); }
  console.log(`\nprivate-ids-render-test: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('  FAIL  harness error:', e.stack); process.exit(1); });
