#!/usr/bin/env node
/* flat-map-truth-test.js: the flat drawing and the numbers over it show only what is known (27 Dec 2026).
   Before: packets ran between the computers though only "online" is known, the car stood in the drive with a word hours old, air blew
   from a second-hand sensor, a lamp that does not answer counted as off, and the clock tile was hours wrong on a phone in another zone.
   All readings here are made up; no device exists; reading only.   node scripts/flat-map-truth-test.js [--root=<copy of the site>] */
const path = require('path'), { chromium } = require('playwright'), { ORIGIN, serveFromDisk } = require('./lib/disk-origin');
const arg = (n) => (process.argv.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1], ROOT = path.resolve(arg('root') || path.join(__dirname, '..'));
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
const NOW = Date.now(), M = 6e4, iso = (min) => new Date(NOW - min * M).toISOString(), house = (min) => new Date(NOW - min * M).toLocaleString('sv-SE', { timeZone: 'America/Chicago' });
const CAR = 'device_tracker.gle_350_device_tracker', AIR = 'climate.hcc_thermostat', IN = 'sensor.my_weather_station_inside_temperature', OUT = 'sensor.my_weather_station_temperature', LIV = 'light.livingroom_cans', KIT = 'light.kitchen_dining_room_cans', ARM = 'alarm_control_panel.blink_loewen301', PC = ['beast', 'acer_laptop', 'garage_laptop', 'kitchenpc'].map((n) => 'binary_sensor.hcc_machines_' + n + '_online');
function base() {
  const S = {}, put = (id, state, a, min) => { S[id] = { entity_id: id, state, attributes: Object.assign({ friendly_name: id.split('.')[1] }, a), last_changed: iso(1), last_updated: iso(min || 1), last_reported: iso(min || 1) }; };
  PC.forEach((id) => put(id, 'on')); put('binary_sensor.remote_ui', 'on'); put(ARM, 'disarmed'); put('cover.garage_door', 'closed'); put('binary_sensor.garage_door_down_contact', 'off');
  put(LIV, 'on', { brightness: 200 }); put(KIT, 'off'); put(IN, '70'); put(OUT, '50'); put(AIR, 'heat', { hvac_action: 'heating', temperature: 65 }); put('sensor.hcc_thermostat_heating', '1'); put('sensor.hcc_thermostat_cooling', '0');
  put('input_datetime.grandfather_clock_heartbeat', house(1), { timestamp: Math.round((NOW - M) / 1000) }); put('zone.home', '0', { latitude: 40, longitude: -90 }); put(CAR, 'home', { latitude: 40, longitude: -90, timestamp: iso(10), retrievalstatus: 'VALID' });
  return { S, put };
}
(async () => {
  const browser = await chromium.launch(), errs = [];
  async function see(change, zone) {
    const h = base(); change(h.put); const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', timezoneId: zone || 'America/Chicago' });
    await ctx.route('**/*', (rt) => { const u = new URL(rt.request().url()), json = (v) => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) }); if (u.hostname !== '127.0.0.1' || rt.request().method() !== 'GET') return rt.abort(); if (u.pathname === '/api/ha') return json(u.searchParams.get('path') === '/api/states' ? Object.values(h.S) : []); if (u.pathname.startsWith('/api/')) return json({}); return rt.fallback(); });
    await serveFromDisk(ctx, ROOT); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); await pg.addInitScript(() => localStorage.setItem('ha_token', 'test-token'));
    await pg.goto(ORIGIN + '/docs/house-plan/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => window.hccLive && window.hccLive.states() && document.querySelector('#cluster .cl'), null, { timeout: 20000 });
    const r = await pg.evaluate(() => {
      document.body.classList.remove('house3d'); window.hccLive.life(); const L = document.getElementById('L-life'), q = (s) => L.querySelectorAll(s).length, words = [...L.querySelectorAll('text')].map((e) => e.textContent), t = {};
      ['Inside', 'Outside', 'Alarm', 'Garage', 'Lights on', 'Internet', 'Clock'].forEach((k) => { const c = [...document.querySelectorAll('#cluster .cl')].find((x) => (x.querySelector('.cl-k') || {}).textContent === k); t[k] = c ? { v: c.querySelector('.cl-v').textContent.replace(/\u202f/g, ' '), lamp: ((c.querySelector('.cl-s') || {}).className || '').replace('cl-s ', ''), cls: c.className } : {}; });
      return { runs: [...L.querySelectorAll('animateMotion')].filter((e) => !/\u{1F4A8}/u.test(e.parentNode.textContent)).length, mesh: q('line[stroke="#23a55a"]'), meshMoves: q('line[stroke="#23a55a"].air'), words, car: words.some((x) => /GLE/.test(x)), air: window.hccLive.air(), t }; });
    await ctx.close(); return r;
  }
  try {
    let r = await see(() => {});
    must('four computers online: three still lines, nothing runs along them', r.mesh === 3 && r.runs === 0 && r.meshMoves === 0, r); must('and the words say online, not linked', r.words.includes('4 online') && !r.words.some((x) => /linked/.test(x)), r.words);
    must('the car said so ten minutes ago: it stands there', r.car, r.words); must('the thermostat says heating: warm air', r.air === 'heat', r.air);
    must('all known: the tiles as always', r.t['Lights on'].v === '1' && r.t.Inside.v === '70°F' && r.t.Alarm.v === 'OFF' && r.t.Internet.v === 'UP' && r.t.Clock.v === 'LIVE', r.t);
    r = await see((put) => put(PC[0], 'off')); must('the computer in the middle is off: no line that says it is reached', r.mesh === 0 && !r.words.some((x) => /online|linked/.test(x)), [r.mesh, r.words]);
    r = await see((put) => put(CAR, 'home', { latitude: 40, longitude: -90, timestamp: iso(180), retrievalstatus: 'VALID' })); must('its last word is three hours old, the record is new after a restart: no car', !r.car, r.words);
    r = await see((put) => put(CAR, 'home', { latitude: 40, longitude: -90 })); must('no time of its own: no car', !r.car, r.words);
    r = await see((put) => put(CAR, 'home', { latitude: 40, longitude: -90, timestamp: house(10) }), 'Asia/Tokyo'); must('a time without a zone is house time, wherever the phone is', r.car, r.words); must('and the clock tile too: alive, not hours late', r.t.Clock.v === 'LIVE' && !/stale/.test(r.t.Clock.cls), r.t.Clock);
    r = await see((put) => put(AIR, 'heat', { temperature: 65 })); must('the thermostat does not say what it does: no air moves', r.air === '', r.air);
    r = await see((put) => put(AIR, 'heat', { hvac_action: 'idle', temperature: 65 })); must('it says idle: no air moves', r.air === '', r.air);
    r = await see((put) => { put(KIT, 'unavailable'); put('light.bedroom_cans', 'unknown'); }); must('one lamp on, two that do not answer: 1, and 2 not known', r.t['Lights on'].v === '12 not known', r.t['Lights on']);
    r = await see((put) => { put(LIV, 'unavailable'); put(KIT, 'unavailable'); }); must('no lamp answers: not 0', r.t['Lights on'].v === '--2 not known', r.t['Lights on']);
    r = await see((put) => { put(ARM, 'unavailable'); put('binary_sensor.remote_ui', 'unavailable'); }); must('alarm and internet do not answer: no state, and not DOWN', r.t.Alarm.v === '--' && r.t.Internet.v === '--' && r.t.Alarm.lamp === 'idle' && r.t.Internet.lamp === 'idle', [r.t.Alarm, r.t.Internet]);
    r = await see((put) => { put(IN, '70', {}, 180); put(OUT, '50', {}, 180); }); must('the station silent for three hours: its numbers carry their hour', /^70°F at .*\d:\d\d [AP]M$/.test(r.t.Inside.v) && /^50°F at /.test(r.t.Outside.v), [r.t.Inside, r.t.Outside]); must('and the drawing says neither as now', !r.words.some((x) => /inside|outside/.test(x)), r.words);
    must('no page errors', !errs.length, errs);
  } finally { await browser.close(); }
  console.log(pass + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
