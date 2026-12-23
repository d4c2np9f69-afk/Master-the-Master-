#!/usr/bin/env node
// IRRIGATION STATE GATE - what the WATERING page says when the timer cannot water anything.
//
// 2026-12-22. Jeff winterized and unplugged the B-Hyve on 12-09. Two weeks later the live page still said
// PUT DOWN 1.06", mode AUTO, a green "All zones idle", Run buttons on all six zones, "Last watered Tue Dec 22"
// (that was a Home Assistant restart) and "Z1 Z1 Front right". Every source gate was green.
// This loads the REAL page in Chromium, feeds it that house, and reads the screen. Dates are set inside the
// page, so the gate gives the same answer in July.
// Usage: node scripts/irrigation-state-render-test.js [index.html folder]   (folder: test another copy)
const path = require('path');
const REPO = path.join(__dirname, '..');
const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : REPO;
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

const RESTART = '2026-12-22T11:59:40Z', LASTRUN = '2026-12-09T22:10:46.000Z';
const NAMES = ['Z2 Front Left', 'Z3 Back Left', 'Garden', 'Z1 Front right'], ST = [2, 3, 6, 1];
const zones = (o) => NAMES.map((n, i) => ({
  entity_id: 'switch.' + n.toLowerCase().replace(/ /g, '_'), state: o.on === ST[i] ? 'on' : 'off', last_changed: RESTART, last_updated: RESTART,
  attributes: { station: ST[i], zone_name: n, friendly_name: n, run_mode: 'auto', rain_delay: o.delay == null ? 0 : o.delay, connected: o.connected,
    connection_raw: { last_connected_at: '2026-12-09T22:30:46.097Z' }, is_watering: false },
}));
const orbit = (o) => ({ ok: true, device: { name: 'Water Hog', connected: o.connected, last_connected: '2026-12-09T22:30:46.097Z', run_mode: 'auto', rain_delay: null,
  active_station: null, watering_queue: [], last_watered: LASTRUN, next_start_time: o.next || '2106-02-07T00:28:15-06:00' },
  zones: NAMES.map((n, i) => ({ station: ST[i], name: n, smart: false })), history: [] });
const plan = { ok: true, verdict: 'PUT DOWN 1.06"', level: 'bad', detail: 'Put down 1.06 in over the coming week.', targetIn: 1, rainIn: 0.22, deficitIn: 0.78, putDownIn: 1.06,
  targetBand: { minIn: 1, maxIn: 1.5 }, behind: { rainIn: 0.22, rainRawIn: 0.22, rainLostIn: 0 }, ahead: { targetIn: 1, forecastRainIn: 0.72, putDownIn: 1.06 },
  et: { et0In: 0.49, demandIn: 0.39, says: 'mild week' }, daysPerWeek: 3, rainSource: 'your station', catchCupHint: 'x',
  assumptions: { rootZoneCapIn: 0.5, targetSource: 'x', cropCoefficient: 0.8, turfType: 'fescue', rootZoneCapSource: 'x', distributionUniformity: 0.7, daysPerWeekNote: 'x', precipRateSource: 'x' },
  zones: [{ id: 1, name: 'Z1 Front right', calibrated: true, gpm: 8.78, inPerHr: 0.461, minutesPerDay: 61, gallonsWeek: 1616 }, { id: 6, name: 'Garden', calibrated: false, reason: 'drip' }] };

let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };

async function run(browser, o) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'America/Chicago' });
  await ctx.route('**/api/**', (rt) => {
    const u = new URL(rt.request().url()); const j = (b) => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (rt.request().method() !== 'GET') return rt.abort();
    if (u.pathname === '/api/watering') return j(plan);
    if (u.pathname === '/api/irrigation') return j(orbit(o));
    if (u.pathname === '/api/ha') return j(u.searchParams.get('path') === '/api/states' ? zones(o) : []);
    return j({});
  });
  await serveFromDisk(ctx, ROOT);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await watchLoads(pg, errs);
  await pg.addInitScript((ha) => { if (ha) localStorage.setItem('ha_token', 'test-token'); }, !o.direct);
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(2000);
  await pg.evaluate((o) => {
    IRR_WINTERIZED = o.winter ? { from: '2000-12-09', until: '2999-04-01' } : { from: '2999-01-01', until: '2999-02-01' };
    if (typeof haStatesInvalidate === 'function') haStatesInvalidate();
    hccSection('irrigation', null); if (o.direct) loadIrrigationDirect(); else loadIrrigation(); loadWatering();
  }, o);
  await pg.waitForTimeout(2500);
  const out = await pg.evaluate(() => {
    const t = (i) => { const e = document.getElementById(i); return e ? e.innerText.replace(/\s+/g, ' ').trim() : '(missing)'; };
    const vis = (e) => !!e && e.getClientRects().length > 0;
    return { banner: t('irrBanner'), bannerCls: document.getElementById('irrBanner').className, pill: t('irrConn'), mode: t('irrMode'), delay: t('irrRainDelay'),
      last: t('irrIntelLast'), next: t('irrIntelNext'), runMode: t('irrIntelMode'), nextLine: t('irrNextRun'), card: t('irrSmartCard'), verdict: t('swVerdict'),
      zones: [...document.querySelectorAll('#irrZones .zone-name')].map((e) => e.textContent), badges: [...document.querySelectorAll('#irrZones .zone-badge')].map((e) => e.textContent),
      run: [...document.querySelectorAll('#irrZones .zone-run-btn')].filter(vis).length, hero: [...document.querySelectorAll('.irr-hero-btn')].map((b) => b.disabled) };
  });
  await ctx.close(); out.errs = errs; return out;
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const direct of [false, true]) {
      const P = direct ? 'B-HYVE PATH ' : 'BEEHIVE PATH ';
      const w = await run(browser, { connected: false, winter: true, direct });
      must(P + 'winter: banner says winterized, and is not the green one', /Winterized/.test(w.banner) && !/wx-go/.test(w.bannerCls) && !/idle/i.test(w.banner), [w.banner, w.bannerCls]);
      must(P + 'winter: hero mode is not AUTO, rain delay is not a healthy "None"', w.mode === 'WINTER' && !/None/.test(w.delay), [w.mode, w.delay]);
      must(P + 'winter: no Run or Stop button on any zone, hero buttons are off', w.run === 0 && w.hero.length === 4 && w.hero.every(Boolean), [w.run, w.hero]);
      must(P + 'winter: Smart Watering asks for nothing (no PUT DOWN, no run times)', /Off for the winter/i.test(w.verdict) && !/put down|min ×|behind/i.test(w.card), w.card);
      must(P + 'winter: Smart Watering still shows the rain that fell', /0\.22/.test(w.card), w.card);
      must(P + 'winter: Last Watered is the real Dec 9 run, never the HA restart', /Dec 9/.test(w.last) && !/Dec 22/.test(w.last), w.last);
      must(P + 'winter: Next Run is "None until spring", and 2106 is never printed', /None until spring/.test(w.next) && !/2106|Feb 7/.test(w.next + w.nextLine), [w.next, w.nextLine]);
      must(P + 'winter: no page errors', w.errs.length === 0, w.errs);

      const f = await run(browser, { connected: false, winter: false, direct });
      must(P + 'offline in season: red OFFLINE with the date, no Run buttons', /OFFLINE since Dec 9/.test(f.banner) && /wx-no/.test(f.bannerCls) && f.run === 0 && f.mode === 'OFFLINE', [f.banner, f.bannerCls, f.run, f.mode]);
      must(P + 'offline in season: the watering plan is still shown', /PUT DOWN 1\.06/.test(f.verdict) && /61 min/.test(f.card), f.card);

      const g = await run(browser, { connected: true, winter: true, direct, next: new Date(Date.now() + 864e5).toISOString() });
      must(P + 'timer plugged in early: page comes back by itself (AUTO, Run buttons, plan)', g.mode === 'AUTO' && g.run > 0 && !g.hero.some(Boolean) && /PUT DOWN/.test(g.verdict) && /wx-go/.test(g.bannerCls), g);
      must(P + 'connected: a real next run is shown', /\d+:\d\d/.test(g.next), g.next);
      must(P + 'zone names are printed once ("Z1 Front right", never "Z1 Z1")', /Z1 Front right/.test(g.card) && !/Z1 Z1/.test(g.card), g.card);
      if (!direct) {
        must(P + 'zones are in yard order', g.zones.join('|') === 'Z1 Front right|Z2 Front Left|Z3 Back Left|Garden', g.zones);
        const u = await run(browser, { connected: null, winter: false });
        must(P + 'no word from Orbit: never a green "All zones idle"', !/wx-go/.test(u.bannerCls) && /CHECK APP/.test(u.pill), [u.banner, u.bannerCls, u.pill]);
        const a = await run(browser, { connected: true, winter: false, on: 2, delay: 24 });
        must(P + 'a running zone still says WATERING, and the rain delay is the real one', /WATERING/.test(a.banner) && /24 h/.test(a.delay) && /Running now/.test(a.last), [a.banner, a.delay, a.last]);
      }
    }
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} IRRIGATION CHECK(S) FAILED` : '\nALL IRRIGATION STATE CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
