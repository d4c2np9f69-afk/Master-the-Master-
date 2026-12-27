#!/usr/bin/env node
// WHEN HOME ASSISTANT STOPS ANSWERING, NOTHING ON THE SCREEN MAY STILL SAY "LIVE" (2026-12-23). The smoke and door
// cards went on saying "● LIVE, All clear, siren armed", the garage kept a green CLOSED, the electric tile kept LIVE,
// the weather station's cells froze under LIVE, and the clock card vanished as if there were no clock.
// Loads the real page with a healthy made-up house, then takes the house away.
//   node scripts/failed-read-test.js [folder holding another index.html]
const path = require('path');
const REPO = path.join(__dirname, '..'), DIR = process.argv[2] ? path.resolve(process.argv[2]) : REPO;
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
let fails = 0;
const must = (name, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };
const now = new Date().toISOString();
const E = (id, state, attributes) => ({ entity_id: id, state, attributes: attributes || {}, last_changed: now, last_updated: now, last_reported: now });
const HOUSE = [
  E('person.a', 'home'), E('binary_sensor.hall_smoke_alarm', 'off', { device_class: 'smoke', friendly_name: 'Hall Smoke Alarm' }),
  E('binary_sensor.back_deck_door_contact', 'off', { device_class: 'door', friendly_name: 'Back Deck Door Contact' }), E('binary_sensor.garage_man_door_contact', 'off', { device_class: 'door', friendly_name: 'Garage Man Door' }),
  E('binary_sensor.front_door_contact', 'off', { device_class: 'door', friendly_name: 'Front Door Contact' }),
  E('binary_sensor.garage_door_down_contact', 'off'), E('cover.garage_door', 'closed', { friendly_name: 'Garage Door' }),
  E('sensor.water_gallons', '1200'), E('sensor.gas_ccf', '300'), E('sensor.electric_now', '1.2'),
  E('input_boolean.grandfather_clock', 'on'), E('input_boolean.grandfather_clock_quarter_chimes', 'on'),
];
const STATION = { indoor: '68', indoor_hum: '40', out_temp: '50', out_hum: '60', dew: '37', feels: '50', wind: '3', gust: '5', pressure: '30.1', indoor_reported: now, out_reported: now };
const RELAY = { temp: 51, dewpt: 38, humidity: 61, windSpeed: 4, windGust: 6, precipTotal: 0, precipRate: 0, station: 'TEST', obsTimeLocal: now };

(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    let mode = 'up'; const asked = [];
    await ctx.route('**/api/**', (rt) => {
      const u = new URL(rt.request().url()), hp = u.searchParams.get('path') || '';
      asked.push(u.pathname);
      const json = (b, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (u.pathname === '/api/weather') return json(RELAY);
      if (u.pathname !== '/api/ha') return json({});
      if (mode !== 'up') return json({ message: mode }, mode === 'refused' ? 401 : 502);
      if (hp === '/api/states') return json(HOUSE);
      if (hp === '/api/template') return json(STATION);
      const one = HOUSE.find((s) => hp === '/api/states/' + s.entity_id);
      return /^\/api\/states\//.test(hp) ? json(one || { message: 'Entity not found.' }, one ? 200 : 404) : json([]);
    });
    await serveFromDisk(ctx, DIR);
    const pg = await ctx.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(String(e))); if (DIR === REPO) await watchLoads(pg, errs);
    await pg.addInitScript(() => localStorage.setItem('ha_token', 'test-token'));
    await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
    const read = async () => {
      await pg.evaluate(() => { haStatesInvalidate(); loadGuardian(); loadGarage(); loadClock(); loadUtilities(); loadAcRelay(); });
      await pg.waitForTimeout(2500);
      return pg.evaluate(() => {
        const t = (i) => { const e = document.getElementById(i); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
        const o = { shown: document.getElementById('clockCard').style.display !== 'none', stale: [...document.querySelectorAll('.card.is-stale')].map((e) => e.id), hero: [...document.querySelectorAll('.grd-hero-readout .hs-val')].map((e) => e.className) };
        ['guardianBanner', 'guardianConn', 'smokeConn', 'smokeNote', 'doorsConn', 'doorsNote', 'garageConn', 'garageNote', 'garageState', 'clockBanner', 'clockConn', 'wxStationNote', 'wxTemp',
          'util-water-chip', 'util-gas-chip', 'util-elec-chip', 'util-water-foot', 'util-elec-foot'].forEach((i) => { o[i] = t(i); });
        return o;
      });
    };
    let r = await read();
    must('the house answers: smoke, doors, garage and station say live', ['smokeConn', 'doorsConn', 'garageConn'].every((k) => /LIVE/.test(r[k])) && /live from the console/.test(r.wxStationNote), r);
    must('and nothing is greyed out', r.stale.length === 0, r.stale);
    must('the clock card is there', r.shown && /Chiming|Quiet until/.test(r.clockBanner), r.clockBanner);
    must('the station\'s own reading is on the weather page', /^50/.test(r.wxTemp), r.wxTemp);

    mode = 'down'; r = await read();
    for (const k of ['guardianConn', 'smokeConn', 'doorsConn', 'garageConn', 'clockConn']) must('no answer: ' + k + ' says OFFLINE', /OFFLINE/.test(r[k]) && !/LIVE/.test(r[k]), r[k]);
    for (const k of ['smokeNote', 'doorsNote', 'garageNote']) must('no answer: ' + k + ' says it is old, and from when', /not answering.*last read \d{1,2}:\d\d/.test(r[k]) && !/live|clear|armed/i.test(r[k]), r[k]);
    must('no answer: those three cards are greyed out', ['smokeCard', 'doorsCard', 'garageCard'].every((c) => r.stale.includes(c)), r.stale);
    must('no answer: nothing green in the Guardian summary', r.hero.length === 9 && r.hero.every((c) => /hs-dim/.test(c)), r.hero);
    must('no answer: the banner says so, and does not send anyone after a key', /not answering/.test(r.guardianBanner) && !/key|token/i.test(r.guardianBanner), r.guardianBanner);
    must('no answer: the clock card stays and says it does not know', r.shown && /not answering/.test(r.clockBanner), r.clockBanner);
    for (const k of ['water', 'gas', 'elec']) must('no answer: the ' + k + ' tile is not LIVE', r['util-' + k + '-chip'] === 'NOT LIVE', r['util-' + k + '-chip']);
    must('no answer: the weather page moves on to the station\'s other feed', /^51/.test(r.wxTemp) && !/live from the console/.test(r.wxStationNote), [r.wxTemp, r.wxStationNote]);

    must('no answer: no caption that nothing updates says Live', await pg.evaluate(() => [...document.querySelectorAll('.wx-note:not([id])')].every((e) => !/live from beehive/i.test(e.textContent))), 'a fixed caption says Live from Beehive');
    mode = 'refused'; r = await read();
    must('a refused key is called that', /refused the saved key/.test(r.guardianBanner), r.guardianBanner);

    mode = 'up'; r = await read();
    must('the house is back: LIVE again, nothing greyed, notes back to normal', r.stale.length === 0 && ['smokeConn', 'doorsConn', 'garageConn'].every((k) => /LIVE/.test(r[k])) && /live from the console/.test(r.wxStationNote) && !/not answering/.test(r.smokeNote + r.doorsNote + r.garageNote + r.guardianBanner + r['util-water-foot']), r);

    // The house answers, the garage door does not: until 2026-12-23 that was a green CLOSED (the test was "not open").
    const cell = (i) => pg.evaluate((id) => { const e = document.getElementById(id); return e.textContent.trim() + ' ' + e.className; }, i), door = HOUSE.find((s) => s.entity_id === 'cover.garage_door'), smoke = HOUSE.find((s) => /smoke_alarm$/.test(s.entity_id));
    for (const st of ['unavailable', 'unknown']) { door.state = st; r = await read(); const c = await cell('grd-garage');
      must('garage door ' + st + ': not CLOSED, not green, and the banner says so', /NOT REPORTING.*hs-warn/.test(c) && /Garage door: not answering/.test(r.guardianBanner) && !/^closed$/i.test(r.garageState), [c, r.guardianBanner, r.garageState]); }
    door.state = 'open'; r = await read(); must('garage door open: OPEN in amber', /^OPEN .*hs-warn/.test(await cell('grd-garage')) && /Garage open/.test(r.guardianBanner), [await cell('grd-garage'), r.guardianBanner]);
    door.state = 'closed'; smoke.state = 'unavailable'; r = await read();
    must('a smoke alarm nobody hears from: the banner is not PROTECTED', /Smoke alarm not reporting/.test(r.guardianBanner) && /hs-warn/.test(await cell('grd-smoke')), [r.guardianBanner, await cell('grd-smoke')]);
    smoke.state = 'off'; r = await read(); must('both back: closed, clear, protected', /^CLOSED .*hs-ok/.test(await cell('grd-garage')) && /PROTECTED/.test(r.guardianBanner), [await cell('grd-garage'), r.guardianBanner]);

    // The checks above call the cards themselves. In the app the minute tick does, and until 2026-12-23 it asked "is the
    // house there?" first and left the banner, smoke, doors and meters alone when the answer was no: PROTECTED, for good.
    const look = () => pg.evaluate(() => ['guardianBanner', 'smokeConn', 'doorsConn', 'util-water-chip'].map((i) => document.getElementById(i).textContent.replace(/\s+/g, ' ').trim()));
    const tick = async () => { await pg.evaluate(() => { haStatesInvalidate(); hccTick(); }); await pg.waitForTimeout(2500); return look(); };
    mode = 'down'; let l = await tick(); must('the app\'s own minute tick notices that the house is gone', /not answering/.test(l[0]) && /OFFLINE/.test(l[1]) && /OFFLINE/.test(l[2]) && l[3] === 'NOT LIVE', l);
    mode = 'up'; l = await tick(); must('and that it is back', /PROTECTED/.test(l[0]) && /LIVE/.test(l[1]) && /LIVE/.test(l[2]), l);
    asked.length = 0; await pg.evaluate(() => { _hccLastTick = 0; document.dispatchEvent(new Event('visibilitychange')); }); await pg.waitForTimeout(1500);
    must('the app comes back to the front: the warnings, the weather and the strikes are read again at once', ['/api/alerts', '/api/weather', '/api/lightning'].every((x) => asked.includes(x)), asked);

    // Home Assistant goes on serving the last numbers from a sensor whose radio died.
    const old = new Date(Date.now() - 3 * 3600000).toISOString();
    STATION.out_reported = old; r = await read(); must('outdoor sensors silent for 3 hours: the note says so', /OUTDOOR ARRAY last heard 3 h/.test(r.wxStationNote) && !/live from the console/.test(r.wxStationNote), r.wxStationNote);
    STATION.indoor_reported = old; r = await read(); must('the whole console silent for 3 hours: NOT LIVE', /NOT LIVE: console last heard 3 h/.test(r.wxStationNote), r.wxStationNote);
    must('no page errors', errs.length === 0, errs);
    if (!await pg.evaluate(() => typeof houseParts === 'function')) throw new Error('this page has no house clock, so the alert checks cannot run');

    // ── A weather alert that could not be shown must not count as told ──────
    const tell = (o) => pg.evaluate(async (x) => {
      const shown = []; localStorage.removeItem('wx_notified'); Object.keys(localStorage).filter((k) => /notif/i.test(k)).forEach((k) => localStorage.removeItem(k));
      window.Notification = function (t, n) { if (x.block) throw new TypeError('Illegal constructor'); shown.push(n.body); }; window.Notification.permission = 'granted';
      const real = houseParts; houseParts = function (t) { return Object.assign(real(t), { h: x.hour }); };
      const a = [{ id: 'a1', event: x.event, severity: x.sev || 'Moderate', headline: 'h' }];
      checkAndNotify(a); await new Promise((r) => setTimeout(r, 50)); checkAndNotify(a); await new Promise((r) => setTimeout(r, 50));
      houseParts = real; return { shown: shown.length, kept: Object.keys(_notifiedMap()), btn: document.getElementById('wxNotifBtn').textContent };
    }, o);
    r = await tell({ event: 'Wind Advisory Warning', hour: 14 }); must('daytime: told once, not twice', r.shown === 1 && r.kept.length === 1, r);
    r = await tell({ event: 'Wind Advisory Warning', hour: 14, block: true }); must('a browser that blocks it: not counted as told, and the button says so', r.kept.length === 0 && /blocked/i.test(r.btn), r);
    r = await tell({ event: 'Freeze Warning', hour: 23 }); must('11 PM: a freeze warning waits for the morning', r.shown === 0 && r.kept.length === 0, r);
    r = await tell({ event: 'Tornado Warning', hour: 3 }); must('3 AM: a tornado warning does not', r.shown === 1, r);
  } finally { await browser.close(); }
  console.log(fails ? '\nfailed-read-test: ' + fails + ' FAILED' : '\nfailed-read-test: all pass'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('failed-read-test crashed:', e); process.exit(1); });
