#!/usr/bin/env node
// The mower's hours as the APP shows them, in a real browser, against a fake /api/hours.
//
// Jeff, 2026-11-05: "The hours say 14.5 instead of 15.5" and "Make sure the app all matches
// the box that is the whole damn point". Each device used to work its hours out from a
// baseline in its own localStorage, so devices disagreed and none knew his last reading.
// The server now sends meter_hours (functions/api/hours.js); this checks the app shows it,
// lets it go DOWN to the meter, saves a typed reading back to the server, and does not
// overwrite a reading the server has not taken yet. Also the Mows on Record count.
// (scripts/mower-hours-test.mjs covers the server side; this is the app side, which had no test.)
//
// Usage: node scripts/mower-meter-app-test.js     (needs Playwright, like smoke-test.js)

const path = require('path');
// 2026-12-12: no local http server. The app is served from disk and /api/hours is answered by a
// route (same responses as the old server); every local load that fails is named.
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

let chromium;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (e) { ({ chromium } = require('playwright')); }

const ROOT = path.join(__dirname, '..');
const CAL_AT = '2026-11-05T20:49:22.000Z';
// The real record after the 11-05 repair, GPS points removed (this repo is public).
const HISTORY = [
  { date: '2026-08-12T00:35:27.411Z', hours_end: 5.575, hours_mow: 0.05 },
  { date: '2026-09-24T20:53:41.813Z', hours_end: 6.65, hours_mow: 1.075 },
  { date: '2026-10-23T21:58:25.482Z', hours_end: 7.0833, hours_mow: 0.4333 },
  { date: '2026-11-03T19:55:21.535Z', hours_end: 7.1583, hours_mow: 0.075 },
  { date: '2026-11-03T21:17:07.143Z', hours_end: 7.7583, hours_mow: 0.6, segments: 2, dist_total_m: 9541 },
];

const state = { meter: 15.5, calAt: CAL_AT, posts: [], failPosts: 0 };
const hoursBody = () => JSON.stringify({
  source: 'heartbeat', engine_running: false, hours: 7.7583, dist_total_m: 9541, battery: 13.4,
  lastSync: new Date().toISOString(), history: HISTORY, coverage_n: 0, tracking_paused: false,
  meter_hours: state.meter, meter_cal: { meter: state.meter, box: 7.7583, at: state.calAt, by: 'test' },
});

// The fake /api: exactly what the old local server answered, now as a route.
async function fakeApi(ctx) {
  await ctx.route('**/api/**', (rt) => {
    const req = rt.request(); const u = new URL(req.url());
    const json = (status, body) => rt.fulfill({ status, contentType: 'application/json', body });
    if (u.pathname === '/api/hours' && req.method() === 'GET' && ![...u.searchParams.keys()].length) return json(200, hoursBody());
    if (u.pathname === '/api/hours' && req.method() === 'POST') {
      let j = {}; try { j = JSON.parse(req.postData() || ''); } catch (_) {}
      state.posts.push(j);
      if (j.__cmd === 'set_hours' && state.failPosts > 0) {
        state.failPosts--; return json(503, JSON.stringify({ ok: false, error: 'kv_down' }));
      }
      if (j.__cmd === 'set_hours') {
        state.meter = j.meter; state.calAt = new Date().toISOString();
        return json(200, JSON.stringify({ ok: true, meter_hours: j.meter, meter_cal: { meter: j.meter, box: 7.7583, at: state.calAt } }));
      }
      return json(200, '{"ok":true}');
    }
    return json(404, '{}');
  });
  await serveFromDisk(ctx, ROOT);
}

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  FAIL ${name}${detail ? '  -> ' + detail : ''}`); }
}

(async () => {
  const base = ORIGIN + '/';
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await fakeApi(ctx);
  // This device had drifted ABOVE the meter, the case "only ever move forward" could not fix.
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('toro21200_core', JSON.stringify({ hours: 16.4, hoursBaseline: 8.64, lastSensorHours: 7.7583 }));
    localStorage.setItem('ctrl_token', 'family-ctrl-token-abcdef0123456789');
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const loads = [];
  await watchLoads(page, loads);
  page.on('dialog', (d) => d.accept());
  await page.goto(base);
  await page.waitForTimeout(800);
  await page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });

  const sync = async () => { await page.evaluate(() => window.mowerSync(true)); await page.waitForTimeout(600); };
  const shown = () => page.evaluate(() => ({
    main: document.getElementById('mainHours').textContent, hdr: document.getElementById('hdrHours').textContent,
    mows: document.getElementById('totalMows').textContent, S: S.hours, pending: S.meterPending || null,
  }));

  console.log('\n-- the app shows the server\'s meter hours --');
  await sync();
  let v = await shown();
  check('a device that had drifted to 16.4 shows the meter: 15.5', v.main === '15.5' && v.hdr === '15.5' && v.S === 15.5, JSON.stringify(v));
  // A fresh device: the 2 pre-app mows + the built-in Mow #3 (05-31) + the box's 09-24, 10-23, 11-03.
  // 08-12 (3 min, garage calibration) and 11-03 1:55 PM (4.5 min start) are not mows. The old page said 3.
  check('Mows on Record counts the box\'s mows on a device that never typed one (2 + 1 + 3)', v.mows === '6', `shows ${v.mows}`);

  console.log('\n-- Mowing Season, one row a year --');
  const season = await page.evaluate(() => ({ on: document.getElementById('mowSeasonCard').style.display !== 'none', rows: [...document.querySelectorAll('#mowSeasonBody tr')].map((r) => [...r.cells].map((c) => c.textContent)) }));
  // The same 6 as the dashboard (12-22: this row said 3 while the dashboard said 6).
  check('2026: 6 mows, 7.8 hrs, 5.9 mi, May 14 to Nov 3, longest 1.1 hrs', season.on && season.rows.length === 1 && season.rows[0].join('|') === '2026|6|7.8|5.9|May 14Nov 3|1.1 hrs', JSON.stringify(season));
  const two = await page.evaluate((h) => [
    mowSeasons(h.concat([{ date: '2027-04-10T18:00:00Z', hours_end: 8.7583, hours_mow: 1, dist_total_m: 11150 }])),   // same box: only the difference
    mowSeasons(h.concat([{ date: '2027-04-10T18:00:00Z', hours_end: 0.9, hours_mow: 0.9, dist_total_m: 1200, dist_mow_m: 1200 }])),   // new box starts at 0
    mowSeasons([]), mowSeasons(null)], HISTORY);
  check('next year shows only its own hours and distance', two[0].length === 2 && two[0][1].mows === 1 && Math.abs(two[0][1].hours - 1) < 1e-6 && two[0][1].distM === 1609, JSON.stringify(two[0]));
  check('a new or reset box is never a negative season', Math.abs(two[1][1].hours - 0.9) < 1e-6 && two[1][1].distM === 1200, JSON.stringify(two[1]));
  check('no history gives no rows', two[2].length === 0 && two[3].length === 0);
  if (process.argv[2]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { document.querySelectorAll('.hcc-section').forEach((s) => s.classList.toggle('active', !!s.querySelector('#mowSeasonCard'))); const p = document.getElementById('mowSeasonCard').parentElement; p.classList.add('active'); p.style.display = 'block'; });
    await page.locator('#mowSeasonCard').screenshot({ path: path.join(process.argv[2], 'season.png') });
  }

  console.log('\n-- a reading typed in goes to the server --');
  await page.evaluate(() => { showModal('hours'); document.getElementById('mi-newhrs').value = '15.7'; saveHours(); });
  await page.waitForTimeout(600);
  const sent = state.posts.filter((p) => p.__cmd === 'set_hours');
  check('Set Hours posts set_hours with the reading and the family login', sent.length === 1 && sent[0].meter === 15.7 && sent[0].ctrl_token === 'family-ctrl-token-abcdef0123456789',
    JSON.stringify(sent));
  v = await shown();
  check('  and nothing is left pending', v.pending === null && v.main === '15.7', JSON.stringify(v));
  await sync();
  v = await shown();
  check('  the next sync agrees', v.main === '15.7', JSON.stringify(v));

  console.log('\n-- a reading the server has not taken is not overwritten --');
  state.failPosts = 1;
  await page.evaluate(() => { showModal('hours'); document.getElementById('mi-newhrs').value = '15.9'; saveHours(); });
  await page.waitForTimeout(600);
  v = await shown();
  check('a failed save is held as pending', v.pending && v.pending.meter === 15.9, JSON.stringify(v));
  const before = state.posts.length;
  await sync();
  v = await shown();
  check('  the sync does not drag it back to the server\'s older 15.7', v.main === '15.9', JSON.stringify(v));
  check('  it retries the save', state.posts.length > before && state.posts[state.posts.length - 1].meter === 15.9);
  await sync();
  v = await shown();
  check('  and once the server has it, pending clears and all agree', v.pending === null && v.main === '15.9' && state.meter === 15.9, JSON.stringify({ v, server: state.meter }));

  console.log('\n-- Log Mow saves its meter reading too --');
  await page.evaluate(() => { showModal('mow'); document.getElementById('mi-hrs').value = '16.6'; saveMow(); });
  await page.waitForTimeout(600);
  check('Log Mow posts the reading', state.meter === 16.6, `server ${state.meter}`);
  v = await shown();
  check('  a typed mow today adds one: 7', v.mows === '7', `shows ${v.mows}`);

  // ---- THE CASE #269 NAMED AND NOBODY TESTED ---------------------------------------------
  // #269, verbatim: "hoursBaseline is per-device localStorage, so two devices disagree and a
  // CLEARED BROWSER SILENTLY REVERTS TO THE 5.9 FACTORY DEFAULT". The drifted-device check above
  // starts from a seeded 16.4, so it could never catch that - a wiped browser has no
  // toro21200_core at all and inits hoursBaseline to 5.9, which with the box's 7.7583 would
  // render 13.7. The server's meter_hours has to win on the first sync instead.
  // This is the test that fails if anyone ever makes the local baseline authoritative again.
  console.log('\n-- a browser with NOTHING in localStorage still shows the meter --');
  const fresh = await browser.newContext({ serviceWorkers: 'block' });
  await fakeApi(fresh);
  const fp = await fresh.newPage();
  const ferrs = [];
  fp.on('pageerror', (e) => ferrs.push(e.message));
  const floads = [];
  await watchLoads(fp, floads);
  fp.on('dialog', (d) => d.accept());
  // 2026-12-10: record the FIRST core write. Reading localStorage 800 ms later raced the app's own
  // first sync, which (correctly) overwrites it with the server meter - a 1-in-3 false FAIL under load.
  await fp.addInitScript(() => {
    const o = Storage.prototype.setItem; window.__firstCore = null;
    Storage.prototype.setItem = function (k, v) { if (k === 'toro21200_core' && window.__firstCore === null) window.__firstCore = v; return o.apply(this, arguments); };
  });
  await fp.goto(base);
  await fp.waitForTimeout(800);
  await fp.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
  const seeded = await fp.evaluate(() => ({
    core: window.__firstCore, main: localStorage.getItem('toro21200'),
  }));
  // The page writes its own core mirror ON LOAD (index.html ~4866) before this can read it, so
  // a fresh device legitimately already holds the 5.9 factory default here. That IS the
  // precondition: this device has no real reading of its own, only the default #269 feared.
  check('  the device has no reading of its own - just the 5.9 factory default',
    !!seeded.core && JSON.parse(seeded.core).hours <= 5.9, JSON.stringify(seeded.core));
  await fp.evaluate(() => window.mowerSync(true));
  await fp.waitForTimeout(600);
  const fv = await fp.evaluate(() => ({
    main: document.getElementById('mainHours').textContent,
    hdr: document.getElementById('hdrHours').textContent, S: S.hours, base: S.hoursBaseline,
  }));
  check('  it shows the server meter, NOT 5.9 + box = 13.7', fv.main === '16.6' || fv.main === '15.5',
    JSON.stringify(fv));
  check('  and the header agrees with the main number', fv.main === fv.hdr, JSON.stringify(fv));
  check('  the stale 5.9 factory default is nowhere on screen',
    fv.main !== '5.9' && fv.main !== '13.7' && fv.main !== '13.66', JSON.stringify(fv));
  const fours = ferrs.filter((m) => /mowerSync|pushMeterReading|totalMowCount|meter/i.test(m)).concat(floads);
  check('  no page errors on a fresh device', fours.length === 0, fours.join(' | '));
  await fresh.close();

  const ours = errs.filter((m) => /mowerSync|pushMeterReading|totalMowCount|meter/i.test(m)).concat(loads);
  check('no page errors from this code', ours.length === 0, ours.join(' | '));

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed\n`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
