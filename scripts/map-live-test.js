#!/usr/bin/env node
// HOUSE MAP - NO FAKE OR STALE READINGS (2026-12-11, Jeff: "I want no fake readings !!! Show the real data !!!")
// Loads the real plan page in Chromium, answers /api/ha from a fixture, and reads what the map PAINTS.
// Every case below was a live defect on 12-11 (BGW320 census + HA /api/states):
//   - the Beast, the Lenovo and KitchenPC had a live Machine Health entity but no status light
//   - the Kidde smoke/CO detector (hallway, 192.168.1.134) was not on the map at all
//   - "Lights on" counted the two Zigbee repeaters' indicator LEDs, light groups and the hot-water pump plug as lights
//   - the Inside / Outside tiles stayed green on a frozen weather station
//   - Echo ring 55 was driven by the all-devices Alexa GROUP, not a speaker in that room
//   - the Mercedes was drawn "away" when its tracker was unavailable (lapsed paid service since 10-17;
//     no data is not "away")
// Usage: node scripts/map-live-test.js
const fs = require('fs'), path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const now = Date.now(), iso = (ms) => new Date(ms).toISOString();
const E = (id, state, attrs, agoMin) => ({ entity_id: id, state, attributes: attrs || {},
  last_changed: iso(now - (agoMin || 0) * 60000), last_updated: iso(now - (agoMin || 0) * 60000), last_reported: iso(now - (agoMin || 0) * 60000) });
const K = 'smoke_and_co2';
function states(o) {
  o = o || {};
  const kid = (o.kiddeDead ? [
    E('binary_sensor.' + K + '_smoke_alarm', 'unavailable'), E('binary_sensor.' + K + '_co_alarm', 'unavailable'),
    E('binary_sensor.' + K + '_online', 'unavailable'), E('sensor.' + K + '_last_seen', 'unavailable')] : [
    E('binary_sensor.' + K + '_smoke_alarm', o.smoke ? 'on' : 'off'),
    E('binary_sensor.' + K + '_co_alarm', 'off'),
    E('binary_sensor.' + K + '_online', o.kiddeOffline ? 'off' : 'on'),
    E('binary_sensor.' + K + '_lost', 'off'),
    E('binary_sensor.' + K + '_end_of_life_fault', 'off'),
    E('sensor.' + K + '_last_seen', iso(now - (o.seenH || 3) * 3600000)),
    E('sensor.' + K + '_co_ppm', '0'), E('sensor.' + K + '_smoke_level', '0'),
    E('sensor.' + K + '_signal_strength', '-48', { unit_of_measurement: 'dBm' })]);
  return kid.concat([
    E('binary_sensor.hcc_machines_beast_online', o.beastDead ? 'unavailable' : 'on'),
    E('binary_sensor.hcc_machines_acer_laptop_online', 'on'),
    E('binary_sensor.hcc_machines_garage_laptop_online', 'off'),
    E('binary_sensor.hcc_machines_kitchenpc_online', 'on'),
    E('binary_sensor.remote_ui', 'on'),
    E('light.livingroom_cans', 'on', { brightness: 200 }),
    E('switch.hot_water_heater_socket_1', 'on', { friendly_name: 'Hot Water Circulation Pump Socket' }),
    E('switch.bed_lamp_socket_1', 'on', { friendly_name: 'Jeff’s Bed lamp Socket' }),
    E('light.garage_repeater', 'on'), E('light.floating_repeater', 'on'),
    E('light.house_group', 'on', { entity_id: ['light.livingroom_cans', 'light.bedroom_cans'] }),
    E('sensor.my_weather_station_inside_temperature', '70', { unit_of_measurement: '°F' }, o.wxStaleMin || 2),
    E('sensor.my_weather_station_temperature', '48', { unit_of_measurement: '°F' }, o.wxStaleMin || 2),
    E('media_player.living_room_echo_dot', 'idle'),
    E('media_player.all_devices_echo_dot', 'playing'),
    E('device_tracker.gle_350_device_tracker', o.carHome ? 'home' : 'unavailable', o.carHome ? { latitude: 36.5, longitude: -86.6, timestamp: iso(now - 600000) } : {}),
    E('zone.home', '0', { latitude: 36.5, longitude: -86.6 }),
    E('media_player.garagepc', o.gpcOn ? 'idle' : 'unavailable', { friendly_name: 'GaragePC' }, 600),
    E('sensor.hp_officejet_4650_series', o.printer || 'idle', { friendly_name: 'HP OfficeJet 4650 series' }),
    E('sensor.hp_officejet_4650_series_black_ink', '70', { friendly_name: 'black ink', unit_of_measurement: '%' }),
    E('sensor.hp_officejet_4650_series_tri_color_ink', '30', { friendly_name: 'tri-color ink', unit_of_measurement: '%' }),
    E('sensor.electric_smarthub_energy_monthly_usage_4501007001_electric_smarthub_energy_monthly_usage_4501007001', '341.0', { friendly_name: 'Electric SmartHub Energy Monthly Usage', unit_of_measurement: 'kWh' }),
  ]);
}
// 2026-12-12: files are served FROM DISK through the route below - no local HTTP server, no socket.
// Before, a real server on 127.0.0.1 served them, and under load (gates running in two sessions at once,
// 831 sockets in TIME_WAIT) a script request failed with net::ERR_NO_BUFFER_SPACE. plan-data.js then never
// ran, and the test reported 'reading duct' / 'reading cats' + 3 map checks - a test-harness failure that
// looked like an app race. Reproduced 1 in 24 with 8 runs in parallel. No socket = nothing to exhaust.
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
function fromDisk(pathname) {
  let p = decodeURIComponent(pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(REPO, p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return { status: 404, body: '' };
  return { status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) };
}
const ORIGIN = 'http://127.0.0.1:8799';   // never listened on: every request is answered by the route
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };
async function load(browser, st) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.route('**/*', (rt) => {
    const rq = rt.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1') return rt.abort();              // nothing leaves this machine
    if (rq.method() !== 'GET') return rt.abort();                    // nothing is ever commanded
    if (u.pathname === '/api/ha') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(st) });
    if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return rt.fulfill(fromDisk(u.pathname));
  });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  // A local file that fails to load must be NAMED, not surface later as an undefined-property error.
  pg.on('requestfailed', (q) => { if (new URL(q.url()).hostname === '127.0.0.1') errs.push('LOAD FAILED ' + q.url() + ' ' + ((q.failure() || {}).errorText || '')); });
  pg.on('response', (r) => { if (new URL(r.url()).hostname === '127.0.0.1' && r.status() !== 200) errs.push('HTTP ' + r.status() + ' ' + r.url()); });
  await pg.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); });
  await pg.goto(ORIGIN + '/docs/house-plan/', { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.hccLive && window.hccLive.level(1) && document.querySelector('#cluster .cl'), null, { timeout: 15000 });
  const out = await pg.evaluate(() => {
    const L = (n) => ({ lvl: window.hccLive.level(n), text: (window.hccLive.detail(n) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') });
    const tile = (k) => { const t = [...document.querySelectorAll('#cluster .cl')].find((c) => c.querySelector('.cl-k') && c.querySelector('.cl-k').textContent === k);
      return t ? { v: t.querySelector('.cl-v').textContent, lamp: t.querySelector('.cl-s') ? t.querySelector('.cl-s').className : '' } : null; };
    const life = document.getElementById('L-life'), pools = document.getElementById('L-pools');
    return { d7: L(7), d95: L(95), d66: L(66), d2: L(2), d82: L(82), d83: L(83), d93: L(93), has93: !!(window.hccPlan && window.hccPlan.devices && window.hccPlan.devices[93]),
      lights: tile('Lights on'), inside: tile('Inside'), outside: tile('Outside'),
      cyan: pools ? pools.querySelectorAll('[fill="url(#pool-cyan)"]').length : -1,
      car: life ? /GLE 350/.test(life.textContent) : null };
  });
  await ctx.close(); out.errs = errs; return out;
}
(async () => {
  const browser = await chromium.launch();
  try {
    const a = await load(browser, states({}));
    must('Beast (2) has a live lamp: online -> green', a.d2.lvl === 'ok', a.d2);
    must('Lenovo (82) off -> black, never red', a.d82.lvl === 'off', a.d82);
    must('KitchenPC (83) online -> green', a.d83.lvl === 'ok', a.d83);
    must('Kidde smoke/CO (93) is on the map', a.has93, a.has93);
    must('Kidde (93) healthy -> green, shows CO ppm', a.d93.lvl === 'ok' && /CO 0 ppm/.test(a.d93.text), a.d93);
    must('Lights on counts real lights only (cans + bed lamp; no repeater LEDs, no groups, no pump) = 2', a.lights && a.lights.v === '2', a.lights);
    must('Inside tile fresh -> green lamp', a.inside && /\bok\b/.test(a.inside.lamp), a.inside);
    must('Echo GROUP playing does not light a room ring', a.cyan === 0, a.cyan);
    must('car tracker unavailable -> no car drawn (no fake "away")', a.car === false, a.car);
    // 12-12 live walk: these said "Not connected to Home Assistant" while HA held live data.
    must('Printer (95) idle -> green, shows ink', a.d95.lvl === 'ok' && /70 %/.test(a.d95.text), a.d95);
    must('Garage PC (7) unavailable = switched off -> black, never red', a.d7.lvl === 'off' && /not a fault/.test(a.d7.text), a.d7);
    must('Electric meter (66) shows the real SmartHub kWh, no lamp, says it is not a heartbeat', !a.d66.lvl && /341\.0 kWh/.test(a.d66.text) && /not a live heartbeat/.test(a.d66.text), a.d66);
    const b = await load(browser, states({ smoke: true }));
    must('Kidde smoke alarm -> ALARM', b.d93.lvl === 'alarm' && /SMOKE/.test(b.d93.text), b.d93);
    const c = await load(browser, states({ kiddeOffline: true }));
    must('Kidde says offline -> red', c.d93.lvl === 'down' && /offline/i.test(c.d93.text), c.d93);
    const d = await load(browser, states({ kiddeDead: true, beastDead: true }));
    must('Kidde entities all unavailable -> red', d.d93.lvl === 'down', d.d93);
    must('Beast machine-health unavailable -> red', d.d2.lvl === 'down', d.d2);
    const e = await load(browser, states({ seenH: 30 }));
    must('Kidde not seen 30 h (past the 26 h backstop) -> amber', e.d93.lvl === 'warn' && /30 h/.test(e.d93.text), e.d93);
    const f = await load(browser, states({ wxStaleMin: 180 }));
    must('weather station frozen 3 h -> Inside/Outside tiles amber', f.inside && /\bwarn\b/.test(f.inside.lamp) && f.outside && /\bwarn\b/.test(f.outside.lamp), [f.inside, f.outside]);
    const g = await load(browser, states({ carHome: true }));
    must('car tracker home -> car drawn', g.car === true, g.car);
    const h = await load(browser, states({ printer: 'unavailable', gpcOn: true }));
    must('Printer unavailable = off/asleep -> black', h.d95.lvl === 'off', h.d95);
    must('Garage PC on -> green', h.d7.lvl === 'ok', h.d7);
    const i = await load(browser, states({ printer: 'stopped' }));
    must('Printer stopped (jam/error) -> amber', i.d95.lvl === 'warn', i.d95);
    must('no page errors', [a, b, c, d, e, f, g, h, i].every((x) => x.errs.length === 0), [a, b, c, d, e, f, g, h, i].map((x) => x.errs));
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} MAP LIVE CHECK(S) FAILED` : '\nALL MAP LIVE CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
