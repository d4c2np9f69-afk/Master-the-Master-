#!/usr/bin/env node
// PRINTER INK + STATION EXTRAS (2026-12-22) — loads the REAL app against fixtures and reads the screen.
// Hidden when HA has nothing; never an old number as live; last season's freeze is not this season's.
// Usage: node scripts/house-extras-test.js [folder for screenshots]
const path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
const SHOTS = process.argv[2];
const E = (id, state) => ({ entity_id: id, state, attributes: {}, last_changed: '2026-12-22T12:00:00Z', last_updated: '2026-12-22T12:00:00Z' });
const ents = (bk, co, baro, fz) => [E('sensor.hp_officejet_4650_series_black_ink', bk), E('sensor.hp_officejet_4650_series_tri_color_ink', co),
  E('sensor.my_weather_station_barometer_change_3h', baro), E('input_datetime.weather_first_freeze', fz)];
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };

async function run(browser, states, shot) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: shot ? { width: 390, height: 844 } : { width: 1536, height: 864 } });
  await ctx.route('**/api/**', (rt) => {
    const u = new URL(rt.request().url());
    const body = u.pathname === '/api/ha' ? ((u.searchParams.get('path') || '') === '/api/states' ? states : []) : {};
    return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await serveFromDisk(ctx, REPO);
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await watchLoads(pg, errs);
  await pg.clock.setFixedTime(new Date('2026-12-22T18:00:00-06:00'));
  await pg.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); });
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof loadHouseExtras === 'function');
  await pg.evaluate(() => { if (typeof haStatesInvalidate === 'function') haStatesInvalidate(); loadHouseExtras(); });
  await pg.waitForTimeout(1200);
  const r = await pg.evaluate(() => {
    const on = (id) => document.getElementById(id).style.display !== 'none', t = (id) => document.getElementById(id).textContent, c = (id) => document.getElementById(id).className;
    return { ink: on('inkCard'), bk: t('inkBlack'), bkC: c('inkBlack'), co: t('inkColor'), coC: c('inkColor'), baroOn: on('stBaroRow'), baro: t('stBaro3h'), fzOn: on('stFreezeRow'), fz: t('stFirstFreeze'),
      boot: /loadHouseExtras\(\)/.test(String(window.beehiveOnline || '')) };
  });
  if (shot && SHOTS) {
    for (const theme of ['light', '']) {
      await pg.evaluate((k) => { document.documentElement.className = k; }, theme);
      await pg.locator('#inkCard').screenshot({ path: path.join(SHOTS, 'ink-' + (theme || 'dark') + '.png') });
    }
    await pg.evaluate(() => { document.querySelectorAll('.hcc-section').forEach((s) => s.classList.toggle('active', s.id === 'section-weather')); });
    await pg.locator('.card:has(#stBaroRow)').screenshot({ path: path.join(SHOTS, 'station.png') });
  }
  await ctx.close();
  return { r, errs };
}
(async () => {
  const browser = await chromium.launch();
  let x = await run(browser, ents('70', '30', '-0.03', '2026-11-08'), true);
  must('normal: ink card shows 70% / 30%, both ok', x.r.ink && x.r.bk === '70%' && x.r.co === '30%' && /s-ok/.test(x.r.bkC) && /s-ok/.test(x.r.coC), x.r);
  must('normal: barometer row reads Falling (−0.03 inHg)', x.r.baroOn && x.r.baro === 'Falling (−0.03 inHg)', x.r);
  must('normal: first freeze Nov 8, 2026', x.r.fzOn && /Nov 8, 2026/.test(x.r.fz), x.r);
  must('loads once at boot with the other cards', x.r.boot, x.r);
  must('no page errors', !x.errs.length, x.errs);
  x = await run(browser, ents('20', '5', '0.01', '2025-11-20'));
  must('low: 20% warns, 5% is bad, both say low', /low/.test(x.r.bk) && /s-warn/.test(x.r.bkC) && /low/.test(x.r.co) && /s-bad/.test(x.r.coC), x.r);
  must('flat barometer reads Steady', /^Steady/.test(x.r.baro), x.r);
  must('last season\'s freeze is hidden', !x.r.fzOn, x.r);
  x = await run(browser, ents('unavailable', '30', 'unknown', 'unknown'));
  must('one cartridge silent: No data, never a number', x.r.ink && x.r.bk === 'No data' && x.r.co === '30%', x.r);
  must('barometer unknown: row hidden', !x.r.baroOn && !x.r.fzOn, x.r);
  x = await run(browser, ents('unavailable', 'unavailable', '-0.12', '2026-11-08'));
  must('printer offline: card hidden', !x.r.ink, x.r);
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
