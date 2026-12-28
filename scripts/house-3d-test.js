#!/usr/bin/env node
// THE HOUSE AS A MODEL (2026-12-23) - docs/house-plan/plan-3d.js
// The model must never show something the house did not say. So this walks the plan room by room (is every device in
// the room where it hangs?), then changes one reading at a time and looks at what the model does with it:
//   a lamp lights its own room and the light stops at the wall; a door with a sensor opens and shuts; a wet sensor
//   turns its room blue; a device that is down is named in the headline and in its room; a door that does not answer
//   is never called closed; when the house does not answer at all, nothing is left standing as if it were live.
// Also: the blueprint is one tap away and comes back complete, nothing is drawn when nothing changed (the wall
// screens are slow machines), nothing is ever sent to the house, and text and buttons are big enough.
// Fails on the page before the model (no hccHouse). Usage: node scripts/house-3d-test.js [--root <worktree>] [--shots <dir>]
const fs = require('fs'), path = require('path');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const HERE = path.join(__dirname, '..'), REPO = path.resolve(arg('--root') || HERE), SHOTS = arg('--shots');
const { chromium } = require(path.join(HERE, 'node_modules', 'playwright'));
const now = Date.now(), iso = (ms) => new Date(ms).toISOString();
const E = (id, state, attrs, age) => ({ entity_id: id, state, attributes: attrs || {}, last_changed: iso(now - (age || 0)), last_updated: iso(now), last_reported: iso(now) });

// Where each device hangs, walked room by room on 2026-12-23. When a device is moved on the plan, move it here too.
const ROOMS = {
  master: [1, 2, 3, 4, 5, 6, 8, 16, 21, 22, 51, 52, 55, 56, 94],
  garage: [7, 9, 15, 20, 23, 24, 27, 28, 34, 41, 53, 63, 73, 74, 80, 81, 82, 87, 88, 89, 90, 91, 92, 97],
  porch: [10], kitchen: [17, 32, 33, 59, 60, 61, 62, 83], living: [18, 26, 49, 50, 54, 79, 96], mbath: [19], foyer: [25],
  guest: [30, 70], gbath: [31], office: [35, 69, 71, 84, 85, 95], hall: [36, 38, 39, 86, 93, 98], laundry: [57, 58],
  out: [11, 12, 13, 14, 29, 37, 42, 43, 44, 45, 46, 47, 48, 64, 65, 66, 67, 68, 72, 75, 76, 77, 78],
};

// A quiet, healthy house: everything the plan judges, answering, with nothing on.
function quiet() {
  const L = [], off = (id) => L.push(E(id, 'off')), on = (id) => L.push(E(id, 'on'));
  ['remote_ui', 'hcc_machines_beast_online', 'zigbee2mqtt_bridge_connection_state', 'hcc_machines_garage_laptop_online', 'hcc_machines_kitchenpc_online', 'hcc_machines_acer_laptop_online', 'hcc_studio_bench_lit_for_camera'].forEach((x) => on('binary_sensor.' + x));
  ['301_front_doorbell', '301_driveway', 'front_right', 'back_left', '301_backyard', 'garage'].forEach((x) => off('binary_sensor.' + x + '_motion'));
  ['front_door', 'back_deck_door', 'garage_man_door', 'garage_door_down', 'spare_contact_1'].forEach((x) => { off('binary_sensor.' + x + '_contact'); off('binary_sensor.' + x + '_battery_low'); L.push(E('sensor.' + x + '_battery', '90')); });
  ['guest_bath_leak', 'kitchen_sink_leak', 'kitchen_refrigerator_leak'].forEach((x) => { off('binary_sensor.' + x + '_water_leak'); off('binary_sensor.' + x + '_battery_low'); L.push(E('sensor.' + x + '_battery', '90')); });
  ['light.bedroom_cans', 'light.kitchen_dining_room_cans', 'light.livingroom_cans', 'switch.masterbath_cans', 'switch.bed_lamp_socket_1', 'switch.smart_socket_2_socket_1', 'switch.mini_smart_socket11_2_socket_1', 'switch.hot_water_heater_socket_1', 'light.garage_repeater', 'light.floating_repeater', 'siren.301_alarm', 'climate.hcc_thermostat', 'switch.garage_garage_door_opener',
    'switch.z1_front_right', 'switch.z2_front_left', 'switch.z3_back_left', 'switch.z4_back_right', 'switch.z5_right_side_drive', 'switch.garden', 'media_player.jeffrey_s_fire_tv', 'media_player.fire_tv_viewing_room', 'media_player.bedroom_apple_tv', 'media_player.living_room_echo_dot', 'media_player.garagepc', 'input_boolean.grandfather_clock'].forEach(off);
  L.push(E('binary_sensor.garage_door_down_contact', 'off'), E('cover.garage_door', 'closed'), E('vacuum.sharky', 'docked'), E('sensor.hp_officejet_4650_series', 'idle'), E('sensor.water_flow', '0.0', { unit_of_measurement: 'gal/min' }),
    E('sensor.water_meter_last_seen', iso(now - 6e5)), E('sensor.gas_meter_last_seen', iso(now - 6e5)), E('sensor.hcc_studio_studio_driver_heartbeat', iso(now - 6e4)), E('sensor.hcc_studio_bench_meter_status', 'ok'), E('sensor.hcc_studio_bench_light_level', '50'), E('sensor.hcc_studio_lab_ready', '9/9', { fail: 0, wait: 0, checked: iso(now - 6e4) }),
    E('sensor.my_weather_station_inside_temperature', '70.4', { unit_of_measurement: '°F' }), E('sensor.my_weather_station_temperature', '41.2', { unit_of_measurement: '°F' }), E('sun.sun', 'below_horizon', { elevation: -40, azimuth: 300 }),
    E('binary_sensor.smoke_and_co2_smoke_alarm', 'off', { device_class: 'smoke' }), E('binary_sensor.smoke_and_co2_co_alarm', 'off', { device_class: 'carbon_monoxide' }), E('binary_sensor.smoke_and_co2_online', 'on'), E('sensor.smoke_and_co2_last_seen', iso(now - 36e5)));
  const S = {}; L.forEach((e) => { S[e.entity_id] = e; }); return S;
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
function fromDisk(pathname) {
  let p = decodeURIComponent(pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(REPO, p); if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return { status: 404, body: '' };
  return { status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) };
}
let pass = 0, fails = 0;
const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };

(async () => {
  const browser = await chromium.launch();
  let S = quiet(), answers = true, past = () => []; const asked = []; const sent = [], errs = [];
  async function open(w, h, o) {
    const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1, hasTouch: w < 1100 }, (o && o.ctx) || {}));
    await ctx.route('**/*', (rt) => {
      const rq = rt.request(), u = new URL(rq.url()); if (rq.method() !== 'GET') { sent.push(rq.method() + ' ' + u.pathname); return rt.abort(); }
      if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname === '/api/ha' && /^\/api\/history/.test(u.searchParams.get('path') || '')) { asked.push(u.searchParams.get('path')); const b = past(u.searchParams.get('path')); return b ? rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) }) : rt.fulfill({ status: 502, body: '' }); }
      if (u.pathname === '/api/ha') return answers ? rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.values(S)) }) : rt.fulfill({ status: 503, body: '' });
      if (u.pathname === '/api/hours') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ source: 'box', lastSync: iso(Date.now() - 6e4), battery: 12.6, hours: 1 }) });
      if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return rt.fulfill(fromDisk(u.pathname));
    });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (/house model|life layer/.test(m.text())) errs.push(m.text()); });
    await pg.addInitScript((tok) => { if (tok) localStorage.setItem('ha_token', 'test-token'); }, !(o && o.guest));
    await pg.goto('http://127.0.0.1:8799/docs/house-plan/' + (o && o.plain ? '' : '?embed=1'), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.hccPlan && (window.hccHouse || document.readyState === 'complete'), null, { timeout: 20000 });
    return pg;
  }
  const settle = (pg) => pg.evaluate(async () => { let n = -1; for (let i = 0; i < 120 && (n !== window.hccHouse.frames || window.hccHouse.state().moving); i++) { n = window.hccHouse.frames; await new Promise((r) => setTimeout(r, 250)); } });
  // Change readings, let the page ask again, wait until the model stands still.
  async function say(pg, change) {
    Object.keys(change || {}).forEach((id) => { if (change[id] === null) delete S[id]; else S[id] = Array.isArray(change[id]) ? E(id, change[id][0], change[id][1], change[id][2]) : Object.assign({}, S[id] || E(id, ''), { entity_id: id, state: change[id] }); });
    const got = pg.waitForResponse((r) => r.url().includes('/api/hours')); await pg.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await got; await pg.waitForTimeout(150); await settle(pg);
  }
  const look = (pg) => pg.evaluate(() => { const t = (q) => [...document.querySelectorAll(q)], h = window.hccHouse, s = h.state();
    return { house: document.body.classList.contains('house3d'), now: (document.querySelector('.h3-now') || {}).textContent, need: (document.querySelector('.h3-need') || {}).textContent, lines: t('.h3-go').map((b) => b.textContent),
      chips: Object.fromEntries(t('.h3-chip').map((c) => [c.dataset.room, c.getAttribute('aria-label')])), swing: s.swing, wet: s.wet, day: s.day, pick: s.pick, frames: h.frames, list: t('.h3-list').some((l) => !l.hidden) ? document.querySelector('.h3-list').innerText : '' }; });
  const lightAt = (pg, x, z) => pg.evaluate((p) => window.hccHouse.light(p[0], p[1]), [x, z]);
  const shot = async (pg, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
  try {
    const pg = await open(390, 720);
    if (!(await pg.evaluate(() => !!window.hccHouse))) { must('the page has the model', false, 'no hccHouse'); throw new Error('nothing more to test'); }
    await pg.waitForFunction(() => /inside/.test((document.querySelector('.h3-now') || {}).textContent || ''), null, { timeout: 15000 }); await settle(pg);

    // 1. Room by room.
    const plan = await pg.evaluate(() => { const out = {}; window.hccHouse.rooms().forEach((r) => { out[r] = window.hccHouse.inPlace(r); }); const d = window.hccPlan.devices; return { out, all: Object.keys(d).filter((n) => !d[n].removed && d[n].x != null).map(Number) }; });
    const where = {}; Object.keys(plan.out).forEach((r) => plan.out[r].forEach((n) => { (where[n] = where[n] || []).push(r); }));
    Object.keys(ROOMS).forEach((r) => { const wrong = ROOMS[r].filter((n) => plan.all.includes(n) && String(where[n]) !== r).map((n) => n + ' is in ' + where[n]); must(r + ': its ' + ROOMS[r].length + ' devices are there', !wrong.length, wrong); });
    must('every device on the plan is in exactly one room', plan.all.every((n) => where[n] && where[n].length === 1), plan.all.filter((n) => !where[n] || where[n].length !== 1));

    // 2. A quiet house.
    let a = await look(pg); await shot(pg, 'phone-night-quiet');
    must('in the app the model comes first', a.house, a);
    must('the headline gives both temperatures, in whole degrees', a.now === '70° inside, 41° outside', a.now);
    must('a healthy house says so', a.need === 'All is well.' && !a.lines.length, a);
    must('every door stands shut', Object.values(a.swing).every((v) => v === 0), a.swing);
    must('no lamp on: no light on any floor', (await pg.evaluate(() => { for (let x = 1; x < 55; x += 2) for (let z = 1; z < 34; z += 2) if (window.hccHouse.light(x, z).some((v) => v > 0)) return [x, z]; return null; })) === null, 'light somewhere');
    must('it is night outside', a.day === 0, a.day);

    // 3. Nothing changed: nothing is drawn.
    const drawn = () => pg.evaluate(() => window.hccHouse.frames + window.hccHouse.state().beats);
    const crawled = await pg.evaluate(() => { document.body.classList.add('still'); const c = window.hccHouse.state().crawl; window.hccHouse.slowly(false, true); return c; }); /* not a strong PC: that one stays awake for nine minutes by design, and since the house opens faster (28 Dec) this one is sometimes taken for strong. A slow PC goes round once in 12 seconds to show who checked in: that is a picture of its own, not one of these */ await pg.waitForTimeout(1500); await settle(pg); for (let i = 0, was = -1, same = 0; i < 40 && same < 4; i++) { const n = await drawn(); same = n === was ? same + 1 : 0; was = n; await pg.waitForTimeout(500); } /* a loaded PC needs longer to come to rest; what counts is that the same readings draw nothing */ await pg.evaluate(() => window.hccHouse.slowly(false, true)); /* once more: building the yard begins the count anew */ await settle(pg); const f0 = await drawn(); await say(pg, {}); await say(pg, { 'sensor.water_flow': '0.0' }); const f9 = await drawn();
    must('the page rests, two more rounds with the same readings: not one new picture', f9 === f0, { before: f0, after: f9 }); await pg.evaluate((c) => { window.hccHouse.slowly(c); document.body.classList.remove('still'); }, crawled); a = await look(pg);
    await pg.mouse.move(200, 300); await pg.mouse.move(210, 320); const run = await pg.evaluate(() => ({ css: document.getAnimations().filter((x) => x.playState === 'running' && !(x instanceof CSSTransition)).map((x) => x.effect.target.getAttribute('class')), svg: document.getElementById('plan').animationsPaused() }));
    must('nothing moves by itself, not even the hidden blueprint', !run.css.length && run.svg, run);

    // 4. Lamps.
    const CANS = [['light.kitchen_dining_room_cans', 17, 'kitchen'], ['light.livingroom_cans', 18, 'living'], ['light.bedroom_cans', 16, 'master'], ['switch.masterbath_cans', 19, 'mbath']];
    for (const [id, n, room] of CANS) {
      await say(pg, { [id]: ['on', id.startsWith('light') ? { brightness: 255 } : {}] }); a = await look(pg);
      const spots = await pg.evaluate((k) => window.PLAN.cans[k].map((p) => window.hccHouse.light(p[0], p[1])), n);
      must(room + ': lamp on, light under every one of its ' + spots.length + ' cans', spots.length > 0 && spots.every((c) => c[0] > 60 && c[0] > c[2]), spots);
      must(room + ': its button says the lamp is on, no other room does', /lamp on/.test(a.chips[room]) && Object.keys(a.chips).filter((r) => /lamp on/.test(a.chips[r])).length === 1, a.chips);
      must(room + ': no light in the garage or the guest bath', (await lightAt(pg, 7, 25))[0] === 0 && (await lightAt(pg, 52, 14))[0] === 0, 'light leaks');
      if (id.startsWith('light')) { const full = (await pg.evaluate((k) => window.hccHouse.light(window.PLAN.cans[k][0][0], window.PLAN.cans[k][0][1])[0], n)); await say(pg, { [id]: ['on', { brightness: 40 }] }); const dim = await pg.evaluate((k) => window.hccHouse.light(window.PLAN.cans[k][0][0], window.PLAN.cans[k][0][1])[0], n); must(room + ': dimmed lamp, less light', dim > 0 && dim < full, { full, dim }); }
      if (room === 'living') await shot(pg, 'phone-night-lamp');
      await say(pg, { [id]: ['off', {}] });
    }
    a = await look(pg); must('all lamps off again: no room says "lamp on"', !Object.values(a.chips).some((c) => /lamp on/.test(c)), a.chips);
    await say(pg, { 'light.kitchen_dining_room_cans': ['unavailable', {}, 3 * 36e5] }); a = await look(pg);
    must('a lamp that does not answer gives no light and is named', (await pg.evaluate(() => window.hccHouse.light(window.PLAN.cans[17][0][0], window.PLAN.cans[17][0][1])[0])) === 0 && a.lines.some((l) => /cans.*not answering(?! for)/i.test(l)), a.lines);
    await say(pg, { 'light.kitchen_dining_room_cans': ['off', {}] });

    // 5. Doors.
    for (const [id, key, room] of [['binary_sensor.front_door_contact', 'front', 'foyer'], ['binary_sensor.back_deck_door_contact', 'deck', 'living'], ['binary_sensor.garage_man_door_contact', 'man', 'garage']]) {
      await say(pg, { [id]: 'on' }); a = await look(pg);
      must(key + ' door open: it stands open, alone', a.swing[key] === 1 && Object.keys(a.swing).every((k) => k === key || a.swing[k] === 0), a.swing);
      must(key + ' door open: ' + room + ' says so', /door open/.test(a.chips[room]), a.chips[room]);
      if (key === 'front') await shot(pg, 'phone-night-front-open');
      await say(pg, { [id]: 'unavailable' }); a = await look(pg);
      must(key + ' door not answering: not drawn open, named, never called closed', a.swing[key] === 0 && a.lines.some((l) => /not answering/.test(l)) && /needs you/.test(a.chips[room]) && !/closed/i.test(a.lines.join()), a);
      await say(pg, { [id]: 'off' });
    }
    await say(pg, { 'cover.garage_door': 'open' }); a = await look(pg); must('garage door open: it is up, and the garage says so', a.swing.garage === 1 && /door open/.test(a.chips.garage), a); await shot(pg, 'phone-night-garage-open');
    await say(pg, { 'cover.garage_door': 'closing' }); a = await look(pg); must('garage door closing: half way, "door moving"', a.swing.garage === .5 && /door moving/.test(a.chips.garage), a);
    await say(pg, { 'cover.garage_door': 'unavailable' }); a = await look(pg); must('garage door not answering: named, the garage needs you', a.lines.some((l) => /garage door.*not answering/i.test(l)) && /needs you/.test(a.chips.garage), a);
    await pg.evaluate(() => window.hccHouse.open('garage')); await settle(pg); a = await look(pg); must('garage door not answering: the list of the garage does not say closed for the opener', /Garage opener\s*\n?\s*not answering/i.test(a.list), a.list.slice(0, 300)); await pg.evaluate(() => window.hccHouse.open(null));
    await say(pg, { 'cover.garage_door': 'closed' }); a = await look(pg); must('garage door closed again', a.swing.garage === 0 && !a.lines.length, a);

    // 6. Water, smoke, batteries.
    await say(pg, { 'binary_sensor.kitchen_sink_leak_water_leak': 'on' }); a = await look(pg); await shot(pg, 'phone-night-leak');
    must('water under the sink: the kitchen turns blue and says water', String(a.wet) === '32' && /water/.test(a.chips.kitchen), a);
    must('water is the first line of the headline', /^water leak: kitchen sink/i.test(a.lines[0] || ''), a.lines);
    await say(pg, { 'binary_sensor.kitchen_sink_leak_water_leak': 'off', 'binary_sensor.guest_bath_leak_battery_low': 'on' }); a = await look(pg);
    must('low battery in the guest bath: named, "change it", room needs you', a.lines.some((l) => /guest bath leak sensor.*battery low, change it/i.test(l)) && /needs you/.test(a.chips.gbath) && !a.wet.length, a);
    await say(pg, { 'binary_sensor.guest_bath_leak_battery_low': 'off', 'binary_sensor.kitchen_sink_leak_battery_really_low': 'on' }); a = await look(pg);
    must('a battery low for seven days is named too, although the sensor itself says it is fine', a.lines.some((l) => /kitchen sink leak sensor.*battery low, change it/i.test(l)) && /needs you/.test(a.chips.kitchen), a);
    { const w = await pg.evaluate(() => { window.hccHouse.open('garage'); return [...document.querySelectorAll('.h3-go')].filter((e) => e.getClientRects().length).length; }); must('a room open on the phone: the yellow lines give way to the house', w === 0, w); await pg.evaluate(() => window.hccHouse.open(null)); await settle(pg); }
    await say(pg, { 'binary_sensor.kitchen_sink_leak_battery_really_low': 'off', 'binary_sensor.guest_bath_leak_water_leak': 'unavailable' }); a = await look(pg);
    must('a leak sensor that does not answer never reads "dry"', !/dry/.test(a.chips.gbath) && a.lines.some((l) => /guest bath.*not answering/i.test(l)), a);
    await say(pg, { 'binary_sensor.guest_bath_leak_water_leak': 'off', 'binary_sensor.smoke_and_co2_smoke_alarm': 'on' }); a = await look(pg);
    must('smoke: first line, hallway says alarm', /^smoke alarm/i.test(a.lines[0] || '') && /alarm/.test(a.chips.hall), a);
    await say(pg, { 'binary_sensor.smoke_and_co2_smoke_alarm': 'off' });
    await say(pg, { 'binary_sensor.front_door_battery_low': 'on', 'binary_sensor.spare_contact_1_battery_low': 'on', 'siren.301_alarm': 'unavailable', 'vacuum.sharky': 'unavailable', 'light.garage_repeater': 'unavailable', 'media_player.living_room_echo_dot': 'unavailable' }); a = await look(pg);
    must('six things wrong: counted in words, four named, two more', a.need === '3 things need you.' && a.lines.length === 4 && (await pg.evaluate(() => (document.querySelector('.h3-more') || {}).textContent)) === '2 more', { need: a.need, lines: a.lines });
    await shot(pg, 'phone-night-six');
    const at = a.lines.findIndex((l) => /front door/i.test(l)); const fold = await pg.evaluate(() => { const see = () => [...document.querySelectorAll('.h3-go:not(.lv-alarm)')].filter((e) => e.getClientRects().length).length, f = document.querySelector('.h3-fold'), n = see(), w = f.textContent; const l = f.getAttribute('aria-label'); f.click(); return [n, w, see(), l]; }); must('a phone: one line until it is touched, then every name', fold[0] === 0 && fold[1] === '3 things need you.' && fold[3] === '3 things need you. 3 things worth a look.' && fold[2] > 1, fold); if (at >= 0) await pg.locator('.h3-go').nth(at).click(); await settle(pg); const b = await look(pg);
    must('tapping a line opens its room', at < 0 || b.pick === 'foyer', { at, pick: b.pick }); await pg.evaluate(() => window.hccHouse.open(null));
    S = quiet(); await say(pg, {});

    // 6b. What the house is doing right now, in one line.
    const run1 = () => pg.evaluate(() => (document.querySelector('.h3-run') || {}).textContent || '');
    must('all off: it says so', (await run1()) === 'Heating and cooling off', await run1());
    await say(pg, { 'climate.hcc_thermostat': ['heat', { temperature: 58, hvac_action: 'idle' }] }); must('heat on, furnace resting', (await run1()) === 'Heat set to 58°', await run1());
    await say(pg, { 'climate.hcc_thermostat': ['heat', { temperature: 58, hvac_action: 'heating' }], 'sensor.water_flow': '1.3', 'switch.hot_water_heater_socket_1': 'on' }); must('furnace, water and pump running', (await run1()) === 'Heat set to 58°, running now · Hot water pump on', await run1());
    // 6c. The air in the ducts: it moves only while the furnace or the A/C really runs, and rests with the page.
    const puffs = async (ms) => { const n = () => pg.evaluate(() => window.hccHouse.state().puffs), a0 = await n(); await pg.waitForTimeout(ms); return (await n()) - a0; }, airNow = () => pg.evaluate(() => window.hccHouse.state().air);
    await pg.evaluate(() => document.body.classList.remove('still')); must('furnace running: warm air moves in the ducts', (await airNow()) === 'heat' && (await puffs(1500)) >= 4, [await airNow(), await puffs(500)]);
    await pg.evaluate(() => document.body.classList.add('still')); await pg.waitForTimeout(200); must('the page rests: the air stands still', (await puffs(700)) === 0, 'still moving');
    await pg.evaluate(() => document.body.classList.remove('still')); must('the page wakes: the air moves again', (await puffs(1200)) >= 3, 'did not start again');
    await say(pg, { 'climate.hcc_thermostat': ['cool', { temperature: 70, hvac_action: 'cooling' }] }); must('A/C running: cool air', (await airNow()) === 'cool', await airNow());
    await say(pg, { 'climate.hcc_thermostat': ['heat', { temperature: 58, hvac_action: 'idle' }] }); must('only set to heat, nothing running: no air at all', (await airNow()) === '' && (await puffs(700)) === 0, await airNow());
    { const q = await open(700, 700, { ctx: { deviceScaleFactor: 2 } });
      // A canvas that gets a new size is empty at once: it has to be drawn again before the browser shows it (the end of this same task).
      const early = await q.evaluate(() => window.hccHouse.state().sharp === 1);   // a busy computer: it had fewer dots before we began to look
      await q.evaluate(() => { const c = document.querySelector('.h3-cv'), g = c.getContext('webgl'), w = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width'), d = g.drawArrays; window.SIZE = { n: 0, empty: 0 }; let full = true; g.drawArrays = function () { full = true; return d.apply(g, arguments); };
        Object.defineProperty(c, 'width', { configurable: true, get() { return w.get.call(c); }, set(v) { w.set.call(c, v); full = false; Promise.resolve().then(() => { window.SIZE.n++; if (!full) window.SIZE.empty++; }); } }); });
      await say(q, { 'climate.hcc_thermostat': ['heat', { temperature: 58, hvac_action: 'heating' }] }); const wide = () => q.evaluate(() => { const c = document.querySelector('.h3-cv'); return c.width / c.getBoundingClientRect().width; }); await q.waitForFunction(() => window.hccHouse.state().sharp === 1, null, { timeout: 90000 }).catch(() => 0); must('a slow machine draws fewer dots, and never fewer than one to a point', Math.abs((await wide()) - 1) < .02, await wide()); const size = await q.evaluate(() => window.SIZE); must('and the house never goes away while it changes to fewer dots', (size.n > 0 || early) && !size.empty, [size, early]); await q.context().close(); }
    await say(pg, { 'climate.hcc_thermostat': ['heat', { temperature: 58, hvac_action: 'idle' }] });   // the slow machine above shares these readings
    const onPlan = () => pg.evaluate(() => { window.hccHouse.view('blueprint'); return document.querySelectorAll('svg .air[stroke="#ffb070"]').length; }), idle = await onPlan();
    await say(pg, { 'climate.hcc_thermostat': ['heat', { temperature: 58, hvac_action: 'heating' }] }); const warm = await onPlan(); must('the blueprint shows the warm air too, and none at rest', idle === 0 && warm > 0, { idle, warm });
    await say(pg, { 'climate.hcc_thermostat': ['heat', { temperature: 58, hvac_action: 'idle' }] }); await pg.evaluate(() => window.hccHouse.view('house')); await settle(pg);
    // 6d. The sky and the check-ins: only what is really known, and at rest with the page.
    const st3 = () => pg.evaluate(() => { const h = window.hccHouse.state(), c = document.querySelector('.h3-clouds'); return { w: h.weather, op: +c.style.opacity, go: c.classList.contains('go'), pulses: h.pulses, words: document.querySelector('.h3-beat').textContent }; });
    let sk = await st3(); must('no forecast known: no clouds, no rain, no wind', !sk.w.known && !sk.w.rain && !sk.w.snow && sk.w.wind === null && sk.op === 0 && !sk.go, sk);
    await say(pg, { 'weather.forecast_home': ['rainy', { cloud_coverage: 90, wind_speed: 13, wind_speed_unit: 'mph' }], 'sensor.my_weather_station_precipitation_intensity': '0' }); sk = await st3(); must('the forecast says rain, our gauge says none: clouds, but no rain falls', sk.w.cloud > .8 && sk.w.rain === 0 && sk.op > .5, sk);
    await say(pg, { 'sensor.my_weather_station_precipitation_intensity': '0.2' }); sk = await st3(); must('our own gauge counts rain: rain falls', sk.w.rain > .3, sk);
    { const T = 'sensor.my_weather_station_temperature', old = iso(now - 3 * 36e5); await say(pg, { [T]: '45' }); S[T] = Object.assign({}, S[T], { last_updated: old, last_reported: old }); await say(pg, {}); sk = await st3(); const q = await look(pg); must('the weather station silent for three hours: its last rain does not go on falling, its last temperature is not said as now', sk.w.rain === 0 && !/outside/.test(q.now), [sk, q.now]); S[T] = E(T, '45'); await say(pg, {}); sk = await st3(); must('the station talks again: rain again', sk.w.rain > .3, sk); }
    await say(pg, { 'weather.forecast_home': ['snowy', { cloud_coverage: 90, wind_speed: 13, wind_speed_unit: 'mph' }], 'sensor.my_weather_station_precipitation_intensity': '0', 'sensor.my_weather_station_temperature': '45' }); sk = await st3(); must('snow in the forecast, 45 degrees at the station: no snow drawn', sk.w.snow === 0, sk);
    await say(pg, { 'sensor.my_weather_station_temperature': '30' }); sk = await st3(); must('snow in the forecast and freezing here: snow', sk.w.snow > 0, sk);
    await pg.evaluate(() => document.body.classList.add('still')); await pg.waitForTimeout(400); { const b0 = await pg.evaluate(() => window.hccHouse.state().beats); await pg.waitForTimeout(900); const b1 = await pg.evaluate(() => window.hccHouse.state().beats); sk = await st3(); must('the page rests: clouds, snow and pictures stand still', b0 === b1 && !sk.go, [b0, b1, sk.go]); } await pg.evaluate(() => document.body.classList.remove('still'));
    // Wind to be seen only when our own station measures some, never from the forecast; the shadow of the house only with a sun, weaker under cloud, and drawn anew only when the sun has moved.
    { const st4 = () => pg.evaluate(() => { const h = window.hccHouse.state(); return { n: h.gusts, s: h.shade.now, d: h.shade.drawn, day: h.day }; }), wx = (o) => say(pg, Object.assign({ 'sensor.my_weather_station_precipitation_intensity': '0' }, o)), W = (v, c) => ['cloudy', { cloud_coverage: c, wind_speed: v, wind_speed_unit: 'mph', wind_bearing: 270 }];
      await wx({ 'weather.forecast_home': W(3, 0) }); let q = await st4(); must('night and nearly no wind: no shadow, no streaks', q.s === 0 && q.n === 0, q); await wx({ 'weather.forecast_home': W(18, 0) }); await pg.waitForTimeout(2500); q = await st4(); must('18 mph in the forecast, nothing measured here: no wind is drawn', q.n === 0, q);
      const sun = (el, az) => ({ 'sun.sun': ['above_horizon', { elevation: el, azimuth: az }] }); await wx(sun(35, 180)); q = await st4(); must('a clear noon: the house throws a shadow', q.s > .9, q); const d0 = q.d; await say(pg, sun(35.05, 180.05)); await pg.waitForTimeout(500); q = await st4(); must('the sun has hardly moved: the shadow is not drawn again', q.d === d0, [d0, q.d]);
      await say(pg, sun(30, 200)); q = await st4(); must('the sun has moved: the shadow moves too', q.d > d0, [d0, q.d]); await wx({ 'weather.forecast_home': W(3, 100) }); q = await st4(); must('under full cloud there is hardly a shadow', q.s < .2, q); must('the picture still draws without an error', (await pg.evaluate(() => document.querySelector('.h3-cv').getContext('webgl').getError())) === 0, 'webgl error');
      const dusk = async (el, c, ok) => { await say(pg, { 'weather.forecast_home': W(3, c), 'sun.sun': [el > 0 ? 'above_horizon' : 'below_horizon', { elevation: el, azimuth: 240 }] }); await pg.waitForFunction((k) => { const v = +document.querySelector('.h3-sky').style.getPropertyValue('--glow'); return k === 'none' ? v === 0 : k === 'full' ? v > .9 : v > 0 && v < .6; }, ok, { timeout: 15000 }).catch(() => 0); return pg.evaluate(() => +document.querySelector('.h3-sky').style.getPropertyValue('--glow')); }, g = [await dusk(35, 0, 'none'), await dusk(-1, 0, 'full'), await dusk(-1, 100, 'less'), await dusk(-40, 0, 'none')];
      // Only the clouds change while the picture rests (a slow computer, or nobody touched it for a while): the sky must follow all the same. It once kept the old one.
      await dusk(-1, 0, 'full'); await pg.evaluate(() => document.body.classList.add('still')); await pg.waitForTimeout(600); { const r = await dusk(-1, 100, 'less'); must('the picture rests and clouds come: the sky shows them', r > 0 && r < .6, r); } await pg.evaluate(() => document.body.classList.remove('still'));
      must('the sky glows just after sunset, less behind clouds, and not at noon or at night', g[0] === 0 && g[1] > .9 && g[2] < .6 && g[3] === 0, g);
      await say(pg, { 'sun.sun': ['below_horizon', { elevation: -40, azimuth: 300 }] }); }
    await say(pg, { 'weather.forecast_home': null, 'sensor.my_weather_station_precipitation_intensity': null, 'sensor.my_weather_station_temperature': '41.2' });
    // The sky is behind the house, and what a tag has to say is there at once, not after a fade.
    { const z = await pg.evaluate(() => [getComputedStyle(document.querySelector('.h3-sky')).zIndex, getComputedStyle(document.querySelector('.stage')).isolation]); must('clouds, sun and moon are behind the house', z[0] === '-1' && z[1] === 'isolate', z);
      await pg.evaluate(() => document.querySelector('.h3-tags').classList.add('quiet')); await pg.waitForTimeout(700); await say(pg, { 'cover.garage_door': 'open' }); const g = await pg.evaluate(() => { document.querySelector('.h3-tags').classList.add('quiet'); const e = document.querySelector('.h3-tag.open'); return e && [+getComputedStyle(e.querySelector('b')).opacity, +getComputedStyle(e, '::after').opacity]; }); must('a door opens while the names are faded: its name is there at once, without the dot', !!g && g[0] === 1 && g[1] === 0, g); await say(pg, { 'cover.garage_door': 'closed' }); }
    // Decoration: off until somebody turns it on, called "for show", kept on this device, and gone from a past day.
    { const sh = () => pg.evaluate(() => window.hccHouse.state().show), b = (n) => pg.evaluate((n) => { const e = n < 0 ? document.querySelector('.h3-deco') : document.querySelectorAll('.h3-dbox button')[n]; e.click(); return document.querySelector('.h3-deco').textContent; }, n), was = await sh(); must('no decoration unless somebody asks for it', !was.tree && !was.fire, was);
      await pg.evaluate(() => { [...document.querySelectorAll('.h3-row1 button')].filter((x) => x.textContent === 'More' && x.getClientRects().length && document.querySelector('.h3-sheet').hidden).forEach((x) => x.click()); }); await b(-1); const box = await pg.evaluate(() => { const e = document.querySelector('.h3-dbox'), r = [...e.querySelectorAll('button')].map((x) => x.getBoundingClientRect().height); return [e.textContent, Math.min(...r), e.getBoundingClientRect().left]; }); must('the box says it is for show and no reading', /For show only\. These are not readings/.test(box[0]) && box[1] >= 44 && box[2] >= 0, box);
      await b(0); const w = await b(1); await settle(pg); const on = await sh(); must('tree, lights and fire are on, and the button says for show', on.tree && on.fire && w === 'Decoration on, for show', [on, w]); await pg.evaluate(() => window.hccHouse.look('lamps')); const l = await sh(); must('looking at the lamps: no decoration among them', !l.tree && !l.fire, l); await pg.evaluate(() => window.hccHouse.look(''));
      const kept = await pg.evaluate(() => localStorage.getItem('hcc_house_decor')); await b(0); await b(1); await b(-1); const off = await sh(); must('kept on this device, and off again', /"tree":true/.test(kept) && !off.tree && !off.fire, [kept, off]); await settle(pg); }
    await pg.mouse.move(190, 290); await pg.mouse.move(195, 300);   // the page rests by itself after a minute without a touch
    { const at = Object.assign({}, S['sensor.smoke_and_co2_last_seen']); S['sensor.smoke_and_co2_last_seen'] = Object.assign({}, at, { state: iso(Date.now()) }); const got = pg.waitForResponse((r) => r.url().includes('/api/hours')); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await got; const seen = await pg.waitForFunction(() => /just checked in/.test(document.querySelector('.h3-beat').textContent), null, { timeout: 30000 }).then(() => true, () => false); must('a detector that just sent its own time sends its light', seen, await st3()); }
    { const seen = await pg.waitForFunction(() => /checked in .*ago/.test(document.querySelector('.h3-beat').textContent), null, { timeout: 40000 }).then(() => true, () => false); must('between fresh ones, the last check-ins again, with how long ago', seen, await st3()); }
    { await pg.mouse.move(200, 300); const now = () => pg.evaluate(() => window.hccHouse.state().dots); await pg.mouse.move(230, 320); const a0 = await now(); await pg.waitForTimeout(8500); const a1 = await now(); await pg.mouse.move(260, 340); const a2 = await now(); must('names fade to dots, and a touch brings them back', !a0 && a1 && !a2, [a0, a1, a2]); }
    // 6e. Play the day: what Home Assistant stored for a past day, and nothing else.
    { S['zone.home'] = { entity_id: 'zone.home', state: '0', attributes: { latitude: 36, longitude: -86.8 }, last_changed: iso(Date.now()), last_updated: iso(Date.now()) }; await say(pg, {});
      const live0 = await pg.evaluate(() => document.querySelector('.h3-now').textContent), btn = await pg.evaluate(() => { [...document.querySelectorAll('.h3-row1 button')].filter((x) => x.textContent === 'More' && x.getClientRects().length && document.querySelector('.h3-sheet').hidden).forEach((x) => x.click()); const r = document.querySelector('.h3-play').getBoundingClientRect(); return { w: r.width, h: r.height, right: r.right, W: innerWidth }; }); must('live readings: "Play the day" is offered, 44 px or more, inside the screen', btn.h >= 44 && btn.w >= 44 && btn.right <= btn.W, btn);
      past = (q) => { const a = Date.parse(q.match(/period\/([^?]+)/)[1]), at = (h) => new Date(a + h * 36e5).toISOString(), row = (id, h, s, at2) => ({ entity_id: id, state: s, attributes: at2 || {}, last_changed: at(h), last_updated: at(h) });
        const T = 'sensor.my_weather_station_inside_temperature', t = []; for (let h = 0; h < 24; h += .5) if (h < 13 || h > 16) t.push(row(T, h, String(60 + Math.floor(h)), { unit_of_measurement: '°F' }));
        return [t, [row('light.kitchen_dining_room_cans', 0, 'off'), row('light.kitchen_dining_room_cans', 7, 'on', { brightness: 255 }), row('light.kitchen_dining_room_cans', 9, 'off')], [row('binary_sensor.back_deck_door_contact', 0, 'off'), row('binary_sensor.back_deck_door_contact', 10, 'on'), row('binary_sensor.back_deck_door_contact', 10.01, 'off')], [row('climate.hcc_thermostat', 0, 'heat', { hvac_action: 'idle' }), row('climate.hcc_thermostat', 5, 'heat', { hvac_action: 'heating' }), row('climate.hcc_thermostat', 6, 'heat', { hvac_action: 'idle' }), row('climate.hcc_thermostat', 8.1, 'heat', { hvac_action: 'heating' }), row('climate.hcc_thermostat', 8.2, 'heat', { hvac_action: 'fan' }), row('climate.hcc_thermostat', 8.21, 'heat', { hvac_action: 'idle' }), row('climate.hcc_thermostat', 20, 'heat', { hvac_action: 'idle' })], [row('switch.masterbath_cans', 0, 'off'), row('switch.masterbath_cans', 11, 'on'), row('switch.masterbath_cans', 11.05, 'off')]]; };
      await pg.evaluate(() => window.hccHouse.day(2)); await pg.waitForFunction(() => window.hccHouse.replay().on, null, { timeout: 15000 }); const t0 = await pg.evaluate(() => window.hccHouse.replay().t); await pg.waitForTimeout(1500); const r1 = await pg.evaluate(() => window.hccHouse.replay()); must('the day plays: the clock runs by itself', r1.t > t0 && r1.gaps === 1 && r1.ev === 3, r1);
      const q = asked[asked.length - 1]; must('only house things are asked for: no camera, nobody\'s whereabouts', /light\.kitchen/.test(q) && !/camera|person\.|device_tracker|motion|occupancy|_home_|alarm_control/i.test(q), q);
      const at = async (h) => { await pg.evaluate((m) => window.hccHouse.dayAt(m), h * 60); await settle(pg); return pg.evaluate(() => { const s = window.hccHouse.state(), t = (c) => (document.querySelector(c) || {}).textContent || ''; return { now: t('.h3-now'), run: t('.h3-run'), words: t('.h3-need'), air: t('.h3-air'), blows: s.air, tall: document.querySelector('.h3-head').offsetHeight, lit: String(s.lit), deck: s.swing.deck, day: document.body.classList.contains('h3-day'), on: window.hccHouse.replay().on }; }); };
      let d = await at(3); must('3 AM of that day: dark, lamps off, its own temperature', /^3:00.AM$/.test(d.now) && !d.lit && !d.day && /63° inside/.test(d.run) && !d.on, d);
      const tall = d.tall; d = await at(5.5); must('5:30 AM: the furnace runs, the air blows', /^Heat running since 5:00.AM$/.test(d.air) && d.blows === 'heat' && d.tall === tall, d);
      d = await at(8.5); must('a 6 minute furnace run that ended fan, then idle: the air is held long enough to see, with its true times', d.blows === 'heat' && /^Heat ran 8:06.AM to 8:12.AM$/.test(d.air) && !!d.lit, d); d = await at(8.8); must('and then it is over', !d.blows && !/Heat/.test(d.air), d);
      d = await at(8); must('8 AM: the kitchen lights are lit, as they were', !!d.lit && d.day, d); d = await at(9.6); must('after 9 AM: they are out again', !d.lit, d);
      d = await at(10.2); must('10 AM: the deck door stands open and the words give the true time', d.deck === 1 && /10:00.AM, deck door opened/.test(d.words), d); d = await at(11.3); must('the bath light came on: said', /11:00.AM, master bath lights on/.test(d.words) && !!d.lit, d); d = await at(11.75); must('the bath light is out: the line is gone too', !d.lit && !/bath/.test(d.words), d); d = await at(12); must('noon: it is shut, and the sun is up', d.deck === 0 && d.day, d);
      d = await at(14.5); must('a stretch without records says so and shows no temperature', /^Nothing was recorded from 12:30.PM to 4:30.PM\.$/.test(d.words) && !/inside/.test(d.run), d);
      { const f0 = await pg.evaluate(() => window.hccHouse.frames); await pg.evaluate(() => document.body.classList.add('still')); await pg.evaluate(() => window.hccHouse.dayAt(1439)); await pg.evaluate(() => { const b = document.querySelector('.h3-past button.go'); b.click(); }); await pg.waitForTimeout(1000); must('Play again at the end starts from midnight, also when the page was at rest', (await pg.evaluate(() => window.hccHouse.replay().t - window.hccHouse.replay().on)) > 0 && (await pg.evaluate(() => window.hccHouse.frames)) > f0, f0); await pg.evaluate(() => document.body.classList.remove('still')); }
      past = () => []; await pg.evaluate(() => window.hccHouse.day(3)); await pg.waitForFunction(() => window.hccHouse.replay().none, null, { timeout: 15000 }); d = await at(12); must('a day without records: said, nothing lit, nothing made up', /kept nothing for this day/.test(d.words) && !d.lit && !/inside/.test(d.run) && !d.on, d);
      past = () => null; await pg.evaluate(() => window.hccHouse.day(4)); await pg.waitForFunction(() => window.hccHouse.replay().none, null, { timeout: 15000 }); d = await at(12); must('the house does not answer: said', /did not answer/.test(d.words), d);
      const big = await pg.evaluate(() => [...document.querySelectorAll('.h3-past button')].map((b) => { const r = b.getBoundingClientRect(); return [b.textContent, r.width, r.height, r.left, r.right]; })); must('every button of the bar can be hit with a thumb', big.length === 5 && big.every((b) => b[1] >= 44 && b[2] >= 44 && b[3] >= 0 && b[4] <= 390), big);
      await pg.evaluate(() => [...document.querySelectorAll('.h3-past button')].find((b) => b.textContent === 'Close').click()); await settle(pg); const aft = await pg.evaluate(() => ({ now: document.querySelector('.h3-now').textContent, r: window.hccHouse.replay(), cls: document.body.classList.contains('h3-replay'), bar: document.querySelector('.h3-past').hidden })); must('Close: back to the readings of now', aft.now === live0 && !aft.r && !aft.cls && aft.bar, [live0, aft]); delete S['zone.home']; await say(pg, {}); }
    // The two bedside lamps: light beside the bed only while the plug is on.
    for (const [n, id] of [[21, 'switch.bed_lamp_socket_1'], [22, 'switch.smart_socket_2_socket_1']]) {
      const by = () => pg.evaluate((k) => String(window.hccHouse.state().lit).includes(k + '@'), n), was = await by(); await say(pg, { [id]: 'on' }); const lit = await by(); await say(pg, { [id]: 'off' }); must('bedside lamp ' + n + ': lit only while its plug is on', !was && lit && !(await by()), [was, lit]); }
    // The pantry doors have no sensor: they open only to look in, and the list says so.
    await pg.evaluate(() => window.hccHouse.open('laundry')); await settle(pg); await pg.waitForTimeout(300); a = await look(pg); must('pantry picked: its doors open, no other door, and the list says they have no sensor', a.swing.pantry === 1 && Object.keys(a.swing).every((q) => q === 'pantry' || a.swing[q] === 0) && /no sensor/.test(a.list), [a.swing, a.list]);
    await pg.evaluate(() => window.hccHouse.open(null)); await settle(pg); await pg.waitForTimeout(300); a = await look(pg); must('back to the whole house: they are shut again', a.swing.pantry === 0, a.swing);
    await say(pg, { 'climate.hcc_thermostat': 'unavailable', 'sensor.water_flow': 'unavailable', 'switch.hot_water_heater_socket_1': 'unavailable' }); must('none of them answers: nothing is claimed', (await run1()) === '', await run1());
    S = quiet(); await say(pg, {});

    // 6c. One thing at a time. Every room gives the answer of its own devices, and a room without one gives none.
    const only = async (l) => { await pg.evaluate((k) => window.hccHouse.look(k), l); await settle(pg); };
    const chip = async (r) => ((await look(pg)).chips[r] || '');
    await say(pg, { 'light.livingroom_cans': ['on', { brightness: 128 }], 'light.bedroom_cans': 'unavailable', 'binary_sensor.front_door_contact': 'on', 'binary_sensor.back_deck_door_contact': 'unavailable', 'binary_sensor.guest_bath_leak_water_leak': 'unavailable', 'sensor.water_flow': '1.3', 'switch.hot_water_heater_socket_1': 'on',
      'climate.hcc_thermostat': ['heat', { temperature: 58, hvac_action: 'heating' }], 'sensor.kitchen_sink_leak_battery': '40', 'binary_sensor.kitchen_sink_leak_battery_really_low': 'on', 'sensor.front_door_battery': 'unavailable' });
    const VIEW = {
      lamps: [[['living', /on 50%/], ['kitchen', /off/], ['master', /not answering/]], /^Lamps on: living room\. No answer from: master bedroom\.$/i, ['garage', 'laundry']],
      doors: [[['foyer', /open/], ['living', /not answering/], ['garage', /closed/]], /^Open: foyer\. No answer from: living room\.$/i, ['kitchen', 'master']],
      water: [[['kitchen', /dry/], ['gbath', /not answering/], ['garage', /hot water pump on/]], /The water meter last reported at [\d:]+ [AP]M\. No answer from: guest bath\.$/i, ['living', 'foyer']],
      heat: [[['master', /70°/], ['hall', /set to 58°/], ['out', /41°/]], /^Heat set to 58°, running now\.$/, ['garage']],
      batteries: [[['kitchen', /change one, 40%/], ['foyer', /not answering/], ['living', /90%/]], /^Lowest battery: .*sink.*, 40%\. Change one in: kitchen/i, ['hall', 'office']],
    };
    for (const v of Object.keys(VIEW)) { await only(v); a = await look(pg); const line = await run1(), [rooms, re, none] = VIEW[v];
      rooms.forEach(([r, q]) => must(v + ': ' + r + ' says ' + q.source, q.test(a.chips[r]), a.chips[r]));
      must(v + ': the same in one sentence', re.test(line), line); must(v + ': a room without one claims nothing', none.every((r) => !/, /.test(a.chips[r] || "")), none.map((r) => a.chips[r]));
      must(v + ': its button is the pressed one', (await pg.evaluate(() => [...document.querySelectorAll('.h3-look [aria-pressed="true"]')].map((b) => b.dataset.look).join())) === v); await shot(pg, 'phone-look-' + v);
      const over = await pg.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), k = r('.h3-look'), s = r('.h3-strip'); return { gap: s.top - k.bottom, small: [...document.querySelectorAll('.h3-look button')].filter((b) => b.offsetHeight < 44 || b.offsetWidth < 44).length, wide: document.documentElement.scrollWidth - innerWidth }; }); must(v + ': the buttons do not lie on the rooms, and are big enough', over.gap >= 0 && !over.small && over.wide <= 0, over); }
    { const HUB = 'binary_sensor.zigbee2mqtt_bridge_connection_state'; await only('water'); await say(pg, { [HUB]: 'off' }); a = await look(pg); must('the Zigbee hub does not answer: no room is called dry', !Object.values(a.chips).some((c) => /, dry/.test(c)) && /not answering/.test(a.chips.kitchen), a.chips); await say(pg, { [HUB]: 'on' }); await only('batteries'); }
    { const w = await pg.evaluate(() => ({ chip: document.querySelector('.h3-chip[data-room="kitchen"]').innerText.replace(/\s+/g, ' '), pills: document.querySelectorAll('.h3-go').length, need: document.querySelector('.h3-need').innerText })); must('in a view the room buttons carry the answer, and the house is not covered', /change one, 40%/.test(w.chip) && w.pills === 0 && /needs? you\.\s*Show/.test(w.need), w);
      await pg.locator('.h3-back').click(); await settle(pg); const u = await pg.evaluate(() => [window.hccHouse.state().look, document.querySelectorAll('.h3-go').length]); must('Show brings them back', u[0] === '' && u[1] > 0, u); }
    // The sensor reads 75% now but fell to 30% within the week: both numbers, or it looks like a mistake.
    await say(pg, { 'sensor.kitchen_sink_leak_battery': '75', 'binary_sensor.kitchen_sink_leak_battery_really_low': ['on', { lowest_7d: 30, now: 75 }] }); await only('batteries'); a = await look(pg);
    must('batteries: 75% now and 30% this week are both said', /^Lowest battery: kitchen sink leak sensor, 75% now, but it fell to 30% this week\. Change one in: kitchen/i.test(await run1()) && /change one, fell to 30%/.test(a.chips.kitchen), [await run1(), a.chips.kitchen]);
    await only(''); a = await look(pg); must('and in the line on top', a.lines.some((l) => /sink.*battery low, change it, fell to 30% this week/i.test(l)), a.lines);
    await only('doors'); await say(pg, { 'binary_sensor.front_door_contact': 'off', 'binary_sensor.back_deck_door_contact': 'off' }); for (let i = 0; i < 20 && (await run1()) !== 'Every door is closed.'; i++) await pg.waitForTimeout(250); { const w = await run1(); must('every door shut: it says so', w === 'Every door is closed.', w); }
    await only('lamps'); await say(pg, { 'light.livingroom_cans': 'off', 'light.bedroom_cans': 'off' }); must('no lamp on: it says so', (await run1()) === 'No lamp is on.', await run1());
    await only('water'); await say(pg, { 'binary_sensor.kitchen_sink_leak_water_leak': 'on', 'sensor.water_flow': 'unavailable' }); must('water on the floor keeps its line in every view', (await look(pg)).lines.length === 1 && /sink/i.test((await look(pg)).lines[0]), (await look(pg)).lines); must('water: the wet room is named, a silent meter is not zero', /^Water on the floor: kitchen/i.test(await run1()) && /meter does not answer/.test(await run1()), await run1());
    await only('heat'); await say(pg, { 'climate.hcc_thermostat': 'unavailable', 'sensor.my_weather_station_inside_temperature': 'unavailable' }); must('heat: a silent thermostat is said, not guessed', (await run1()) === 'The thermostat is not answering.' && /not answering/.test(await chip('hall')) && /not answering/.test(await chip('master')), [await run1(), await chip('hall'), await chip('master')]);
    { await only('batteries'); const f = (await look(pg)).frames; await say(pg, {}); must('one view, same readings: not one new picture', (await look(pg)).frames === f); }
    await only(''); S = quiet(); await say(pg, {});

    // 7. Tap a room.
    await say(pg, { 'light.livingroom_cans': ['on', { brightness: 128 }] });
    const box = await pg.locator('.h3-cv').boundingBox(), p = await pg.evaluate(() => window.hccHouse.at(36, 0, 22)); await pg.touchscreen.tap(box.x + p[0], box.y + p[1]); await settle(pg); a = await look(pg); await shot(pg, 'phone-night-room');
    // The model must stay on the screen beside the list (12-24: a rectangle of it went blank). Count the colours of what is really shown.
    const gap = await pg.evaluate(() => { const l = document.querySelector('.h3-list').getBoundingClientRect(), h = document.querySelector('.h3-head').getBoundingClientRect(); return { x: 0, y: Math.ceil(h.bottom), width: innerWidth, height: Math.floor(l.top - h.bottom) }; }), png = (await pg.screenshot({ clip: gap })).toString('base64');
    const colours = await pg.evaluate(async (b) => { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const rows = [.2, .4, .6, .8].map((f) => { const d = x.getImageData(0, Math.floor(c.height * f), c.width, 1).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] >> 2 << 12 | d[i + 1] >> 2 << 6 | d[i + 2] >> 2); return s.size; }); return rows; }, png);
    must('a room open: the model still shows from top to bottom', colours.every((n) => n > 12), colours);
    must('a tap on the living room floor opens the living room', a.pick === 'living', a.pick);
    must('its list has the lamp with its level, the door and the clock', /on, 50%/.test(a.list) && /Back deck door/.test(a.list) && /Grandfather clock/.test(a.list), a.list);
    must('what cannot report is said to be so', /not reporting to the house: .*Living room TV/.test(a.list), a.list.slice(-300));
    await pg.locator('.h3-row summary').first().click(); await say(pg, { 'sensor.water_flow': '1.3' }); must('an opened row stays open when new readings come', await pg.evaluate(() => !!document.querySelector('.h3-row[open]')), 'closed');
    await pg.locator('.h3-x').click(); await settle(pg); a = await look(pg); must('"Whole house" goes back', a.pick === null && !a.list, a.pick);
    await pg.locator('.h3-chip[data-room="kitchen"]').click(); await settle(pg); a = await look(pg); must('the kitchen list has both leak sensors and the water meter, without a flow it cannot know', /Kitchen sink/.test(a.list) && /Kitchen refrigerator/.test(a.list) && /meter last reported at/.test(a.list) && !/gallons a minute/.test(a.list), a.list);

    // 7b. A lamp switched in its room: the app's real sender in a pretend app, a pretend house that does or does not obey.
    must('without the app around it there is no switch', !(await pg.locator('.h3-flip').count()), 'switch');
    { const real = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').match(/function haSend\([\s\S]*?\n\}/)[0], ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true }), calls = []; let obey = true, status = 200;
      await ctx.route('**/*', async (rt) => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort();
        if (rq.method() === 'POST' && u.pathname === '/pretend') { const q = JSON.parse(rq.postData()); calls.push(q.path + ' ' + q.body.entity_id); if (obey && status === 200) S[q.body.entity_id] = E(q.body.entity_id, /turn_on/.test(q.path) ? 'on' : 'off'); return rt.fulfill({ status, contentType: 'application/json', body: '[]' }); }
        if (rq.method() !== 'GET') { sent.push(rq.method() + ' ' + u.pathname); return rt.abort(); }
        if (u.pathname === '/app') return rt.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><body style="margin:0"><iframe src="/docs/house-plan/?embed=1" style="border:0;width:390px;height:780px"></iframe><script>var said=[];function toast(t){said.push(t)}function homeJump(){}function hccSection(){}function haFetch(p,o){return fetch("/pretend",{method:o.method,body:JSON.stringify({path:p,body:JSON.parse(o.body)})})}' + real + '</script>' });
        if (u.pathname === '/api/ha') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.values(S)) });
        return u.pathname.startsWith('/api/') ? rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' }) : rt.fulfill(fromDisk(u.pathname)); });
      const top = await ctx.newPage(); top.on('pageerror', (e) => errs.push(String(e))); await top.addInitScript(() => localStorage.setItem('ha_token', 'test-token')); S = quiet(); S['switch.masterbath_cans'] = E('switch.masterbath_cans', 'unavailable'); await top.goto('http://127.0.0.1:8799/app');
      await top.waitForFunction(() => { const w = frames[0]; return w && w.hccHouse && /inside/.test((w.document.querySelector('.h3-now') || {}).textContent || ''); }, null, { timeout: 20000 }); const f = top.frames()[1], text = () => f.evaluate(() => { const b = document.querySelector('.h3-flip'); return b && [b.textContent, b.disabled, document.querySelector('.h3-list').innerText]; });
      const until = (t) => f.waitForFunction((x) => { const b = document.querySelector('.h3-flip'); return b && b.textContent === x && !b.disabled; }, t, { timeout: 15000 }).then(() => true, () => false);
      await f.evaluate(() => window.hccHouse.open('kitchen')); await settle(f); must('opening a room switches nothing, its lamp offers "Turn on"', (await text())[0] === 'Turn on' && !calls.length, [await text(), calls]);
      const size = await f.evaluate(() => { const r = document.querySelector('.h3-flip').getBoundingClientRect(); return [r.height, r.right, document.querySelectorAll('.h3-flip').length, document.documentElement.scrollWidth - innerWidth]; }); must('one switch, big enough for a thumb, inside the screen', size[0] >= 44 && size[1] <= 390 && size[2] === 1 && size[3] <= 0, size);
      await f.locator('.h3-flip').focus(); await top.keyboard.press('Enter'); must('one press: on, once, this lamp only', (await until('Turn off')) && calls.join() === '/api/services/homeassistant/turn_on light.kitchen_dining_room_cans', calls);
      must('the room itself says the lamp is on, and the button gets the focus back', /lamp on/.test(await f.evaluate(() => [...document.querySelectorAll('.h3-chip[data-room="kitchen"],.h3-tag')].map((x) => (x.getAttribute('aria-label') || '') + ' ' + x.innerText).join(' '))) && await f.evaluate(() => (document.activeElement || {}).className === 'h3-flip'), await f.evaluate(() => [document.querySelector('.h3-chip[data-room="kitchen"]').innerText, document.activeElement.className])); await settle(f); await top.screenshot({ path: '../contest/H3L-lamp-on.png' });
      await f.locator('.h3-flip').tap(); must('tap: off', (await until('Turn on')) && calls.length === 2 && /turn_off light\.kitchen/.test(calls[1]), calls);
      obey = false; await f.locator('.h3-flip').tap(); await f.waitForTimeout(300); let t = await text(); must('while it waits it says so and takes no second tap', t[0] === 'Switching…' && t[1] === true, t);
      must('the house takes the order but the lamp stays off: it never says on', await until('Turn on') && /did not confirm it/.test((await text())[2]) && calls.length === 3, [await text(), calls]);
      status = 503; await f.locator('.h3-flip').tap(); await f.waitForTimeout(700); t = await text(); must('refused: said in the room and by the app, still off', t[0] === 'Turn on' && /did not confirm it/.test(t[2]) && (await top.evaluate(() => said.length)) === 1, t);
      await f.evaluate(() => window.hccHouse.open('mbath')); await settle(f); must('a lamp that does not answer has no switch', !(await f.locator('.h3-flip').count()), 'switch');
      await f.evaluate(() => window.hccHouse.open('garage')); await settle(f); must('no switch on garage doors, pump or siren', !(await f.locator('.h3-flip').count()), 'switch'); await ctx.close(); S = quiet(); await say(pg, {}); }

    // 8. The blueprint is one tap away.
    await pg.locator('.h3-row summary').first().click(); await pg.locator('.h3-show').first().click(); await pg.waitForTimeout(600);
    let c = await pg.evaluate(() => ({ house: document.body.classList.contains('house3d'), lamps: document.querySelectorAll('#L-lamps .lamp').length, plan: document.getElementById('plan').getBoundingClientRect().width, cv: getComputedStyle(document.querySelector('.h3-cv')).display, sel: !!document.querySelector('.ins-name') })); await shot(pg, 'phone-blueprint');
    must('"Show it on the blueprint": the blueprint with its lamps, the model gone, the device picked', !c.house && c.lamps > 20 && c.plan > 200 && c.cv === 'none' && c.sel, c);
    const f1 = (await look(pg)).frames; await say(pg, { 'light.bedroom_cans': ['on', { brightness: 200 }] }); must('while the blueprint shows, the model does not draw', (await look(pg)).frames === f1, f1);
    await pg.locator('.h3-switch button', { hasText: 'House' }).click(); await settle(pg); a = await look(pg);
    must('back to the model: it caught up (bedroom lamp on)', a.house && /lamp on/.test(a.chips.master), a.chips.master);
    await pg.locator('.h3-switch button', { hasText: 'Blueprint' }).click(); await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction(() => !!window.hccHouse); must('the choice is remembered', !(await pg.evaluate(() => document.body.classList.contains('house3d'))), 'model');
    await pg.locator('.h3-switch button', { hasText: 'House' }).click(); await pg.waitForFunction(() => /inside/.test(document.querySelector('.h3-now').textContent)); await settle(pg);

    // 9. The house stops answering.
    await say(pg, { 'binary_sensor.front_door_contact': 'on' }); answers = false; await say(pg, {}); await pg.waitForFunction(() => /not answering/.test(document.querySelector('.h3-now').textContent), null, { timeout: 15000 }).catch(() => 0); await settle(pg); a = await look(pg); await shot(pg, 'phone-not-answering');
    must('no answer: it says so, and that nothing on the drawing is live', a.now === 'The house is not answering.' && /nothing on it is live/.test(a.need), a);
    must('no answer: no lamp, no open door and no "dry" left standing', (await lightAt(pg, 36, 22))[0] === 0 && Object.values(a.swing).every((v) => v === 0) && !Object.values(a.chips).some((x) => /, (dry|lamp on|door|water)/.test(x)), a);
    answers = true; await say(pg, {}); a = await look(pg); must('it answers again: the open front door is back', a.swing.front === 1 && /inside/.test(a.now), a);

    // 10. Day.
    S = quiet(); await say(pg, { 'sun.sun': ['above_horizon', { elevation: 35, azimuth: 180 }] }); a = await look(pg); must('the sun is up: day', a.day === 1, a.day); await shot(pg, 'phone-day');
    // 11b. What Jeff's photos show (27 Dec 2026). Nothing stands in a doorway or on the way the walk takes; the old couch, put back, is found. The washer and dryer stand right behind the pantry doors, as in the house: there only the kitchen side counts.
    const ways = await pg.evaluate(() => {
      const H = window.hccHouse, P = window.PLAN, B = P.H, w = H.walk, feet = H.feet(), gaps = P.doors.map((d) => [d.id, d.gap]).concat(P.shutDoors.map((d) => [d.id, d.seg]), P.halfWalls.map((h) => ['the open end of the half wall', [h.seg[2], h.seg[3], h.seg[2], P.ED]]));
      const lines = []; w.TOUR.forEach((a, i) => { if (i) lines.push([w.TOUR[i - 1] + ' to ' + a, w.line(w.route(w.TOUR[i - 1], a)).p]); });
      const check = (F) => { const bad = new Set(); F.forEach((q) => { const l = Math.hypot(q[2] - q[0], q[3] - q[1]), n = Math.ceil(l / .1) || 1; for (let i = 0; i <= n; i++) { const x = q[0] + (q[2] - q[0]) * i / n, z = q[1] + (q[3] - q[1]) * i / n;
        gaps.forEach(([id, g]) => { const L = Math.hypot(g[2] - g[0], g[3] - g[1]), u = [(g[2] - g[0]) / L, (g[3] - g[1]) / L], a = (x - g[0]) * u[0] + (z - g[1]) * u[1], d = Math.abs((x - g[0]) * u[1] - (z - g[1]) * u[0]); if (a > .2 && a < L - .2 && d < 1 && !(/^laundry/.test(id) && z < g[1])) bad.add('door ' + id + ' at ' + x.toFixed(1) + ',' + z.toFixed(1)); });
        lines.forEach(([id, p]) => { for (let k = 0; k < p.length; k++) if (Math.hypot(p[k][0] - x, p[k][1] - z) < .5) { bad.add('way ' + id + ' at ' + x.toFixed(0) + ',' + z.toFixed(0)); break; } }); } }); return [...bad]; };
      const c = [B(17.9), 23.4], h = [1.55, 3.2], old = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]].map((q) => [c[0] + q[0] * h[0], c[1] + q[1] * h[1], c[0] + q[2] * h[0], c[1] + q[3] * h[1]]);
      return { n: feet.length, now: check(feet), old: check(feet.concat(old)).length - check(feet).length };
    });
    must('no furniture in a doorway or on the way through the house', ways.n > 100 && !ways.now.length, ways.now.slice(0, 40)); must('the couch where it stood before 27 Dec would be found', ways.old > 0, ways.old);
    const drawnNow = () => pg.evaluate(() => { const s = window.hccHouse.state(), at = (n) => { const d = window.hccPlan.devices[n]; return [d.x, d.y]; }, words = [...document.querySelectorAll('.h3-head,.h3-tags,.h3-strip,.h3-list,.h3-beat')].map((e) => e.innerText + ' ' + [...e.querySelectorAll('[aria-label]')].map((q) => q.getAttribute('aria-label')).join(' ')).join(' '); return { notes: s.notes, gray: s.gray, cage: window.hccHouse.cage(), bay: window.PLAN.bigDoors.find((d) => d.kind === 'bay').seg, words: (words.match(/\b(birds?|cage|notes?|singing|hutch|bunny|bunnies|heating pad)\b/gi) || []).join(), said: window.PLAN.devices.filter((d) => /hutch|bunny|heating pad|cage/i.test(d.name + ' ' + (d.note || ''))).length, fan: at(23), pc: at(83), heater: window.PLAN.fixtures.find((f) => f.kind === 'wh').at, u: [window.PLAN.H(9.6), window.PLAN.H(12.1)] }; });
    let ph = await drawnNow(); must('the birdcage stands in the bay window', ph.cage && ph.cage[0] > ph.bay[0] && ph.cage[0] < ph.bay[2] && ph.cage[1] > ph.bay[1], ph);
    must('by day three notes rise from it, and no word anywhere calls that a reading', ph.notes === 3 && !ph.words, ph); must('the hutch has no reading and no name that reports one', ph.said === 0 && !ph.words, ph);
    must('plug 23 hangs beside the water heater', Math.hypot(ph.fan[0] - ph.heater[0], ph.fan[1] - ph.heater[1]) < 3.6, ph.fan); must('the kitchen computer hangs on the wall beside the pantry doors, not on the counter', ph.pc[0] > ph.u[0] && ph.pc[0] < ph.u[1] && ph.pc[1] >= 22 && ph.pc[1] < 22.8, ph.pc);
    await say(pg, { 'sun.sun': ['below_horizon', { elevation: -30, azimuth: 300 }] }); ph = await drawnNow(); must('at night no notes', ph.notes === 0, ph.notes); await say(pg, { 'sun.sun': ['above_horizon', { elevation: 35, azimuth: 180 }] });

    { const q = await pg.evaluate(() => { const f = (k) => window.PLAN.fixtures.filter((x) => x.kind === k), h = f('hearth'), t = f('tv').find((x) => x.over), wall = window.PLAN.rooms.find((r) => r.id === 'fp').rect[0]; return { n: h.length, off: Math.abs(h[0].rect[1] + h[0].rect[3] / 2 - t.rect[1] - t.rect[3] / 2), gap: Math.abs(h[0].rect[0] + h[0].rect[2] - wall) }; }); must('the fireplace stands on its wall, right under the living room TV', q.n === 1 && q.off < .1 && q.gap < .1, q); }
    // 11. Sizes, on a phone, on the old iPad and on the big screen. Every size: words big enough, buttons big enough, nothing cut off.
    const sizes = async (q, name) => {
      for (const open of [null, 'garage']) {
        await q.evaluate((r) => window.hccHouse.open(r), open); await settle(q); if (open) await shot(q, name + '-garage');
        const r = await q.evaluate(() => { const out = { small: [], tight: [], cut: [], wide: document.documentElement.scrollWidth - innerWidth }, seen = (e) => { const b = e.getBoundingClientRect(); return b.width && b.height && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); };
          document.querySelectorAll('.h3-head *,.h3-tags *,.h3-strip *,.h3-list *,.h3-switch *').forEach((e) => { if (seen(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11) out.small.push(e.className + ' ' + e.textContent.slice(0, 20)); });
          document.querySelectorAll('.h3-go,.h3-chip,.h3-x,.h3-list summary,.h3-switch button').forEach((e) => { if (!seen(e)) return; const b = e.getBoundingClientRect(); if (b.height < 43.5 || b.width < 43.5) out.tight.push(e.className + ' ' + e.textContent.slice(0, 20) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); });
          document.querySelectorAll('.h3-tag:not([hidden])').forEach((e) => { const b = e.getBoundingClientRect(); if (b.left < 0 || b.right > innerWidth) out.cut.push(e.textContent); }); return out; });
        const nm = name + (open ? ', a room open' : ''); must(nm + ': no text under 11 px', !r.small.length, r.small.slice(0, 5)); must(nm + ': every button at least 44 px', !r.tight.length, r.tight.slice(0, 5)); must(nm + ': nothing cut off or scrolling sideways', !r.cut.length && r.wide <= 0, r);
      }
      await q.evaluate(() => window.hccHouse.open(null));
    };
    await sizes(pg, 'phone'); await pg.context().close();
    for (const [name, w, h] of [['ipad', 768, 950], ['tv', 1536, 730]]) {
      S = quiet(); Object.assign(S, { 'light.livingroom_cans': E('light.livingroom_cans', 'on', { brightness: 180 }), 'switch.bed_lamp_socket_1': E('switch.bed_lamp_socket_1', 'on'), 'binary_sensor.back_deck_door_contact': E('binary_sensor.back_deck_door_contact', 'on'), 'media_player.bedroom_apple_tv': E('media_player.bedroom_apple_tv', 'playing') });
      const q = await open(w, h); await q.waitForFunction(() => /inside/.test(document.querySelector('.h3-now').textContent)); await settle(q); await shot(q, name + '-night');
      await sizes(q, name); await say(q, { 'sun.sun': ['above_horizon', { elevation: 35, azimuth: 180 }] }); await shot(q, name + '-day'); await q.context().close();
    }

    // 12. The page on its own is for editing and printing: that stays the blueprint. Without a sign-in it says "example".
    S = quiet(); const own = await open(1536, 864, { plain: true }); must('opened on its own: the blueprint, with the switch', await own.evaluate(() => !document.body.classList.contains('house3d') && document.querySelectorAll('.h3-switch button').length === 2), 'model'); await own.context().close();
    const guest = await open(1536, 864, { guest: true }); await settle(guest); a = await look(guest); await shot(guest, 'tv-example'); must('no sign-in: it says these are not live readings', a.need === 'An example, not live readings. Log in to see your house.', a); await guest.context().close();
    // 13. No WebGL: one plain line that says so, and the blueprint one tap away; no error.
    const bare = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 768, height: 950 } }); const n0 = errs.length;
    await bare.route('**/*', (rt) => { const u = new URL(rt.request().url()); if (u.hostname !== '127.0.0.1' || rt.request().method() !== 'GET') return rt.abort(); if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: u.pathname === '/api/ha' ? JSON.stringify(Object.values(S)) : '{}' }); return rt.fulfill(fromDisk(u.pathname)); });
    const bp = await bare.newPage(); bp.on('pageerror', (e) => errs.push(String(e))); await bp.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/.test(t) ? null : g.apply(this, arguments); }; });
    await bp.goto('http://127.0.0.1:8799/docs/house-plan/?embed=1', { waitUntil: 'load' }); await bp.waitForSelector('#L-lamps .lamp', { state: 'attached' }); must('no WebGL: it says so, and the blueprint is one tap away, no error', await bp.evaluate(() => { const c = document.querySelector('.h3-sorry'), said = c && /cannot draw the house/.test(c.innerText); if (c) [...c.querySelectorAll('button')].pop().click(); return said && !document.querySelector('.h3-sorry') && !document.body.classList.contains('house3d') && document.querySelector('#plan').getClientRects().length > 0; }) && errs.length === n0, errs.slice(n0)); await bare.close();

    must('nothing was ever sent to the house', !sent.length, sent);
    must('no page errors', !errs.length, errs.slice(0, 5));
  } catch (e) { must('the test ran to its end', false, String(e && e.message || e).slice(0, 400)); } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
