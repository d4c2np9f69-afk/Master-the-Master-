#!/usr/bin/env node
// WALK THROUGH THE HOUSE (2026-12-25) - docs/house-plan/plan-walk.js
// You stand in a room at eye height and walk from room to room. This walks every way there is and looks for:
//   a wall or a cupboard walked through; a room you cannot get to or cannot leave; a word the house did not say;
//   anything sent to the house by looking, walking, or touching a dot (only its own switch may do that);
//   movement when the person asked for none; drawing that goes on after everything stands still.
// The page before the walk has no hccHouse.walk and fails. Usage: node scripts/walk-inside-test.js [--root <worktree>]
const fs = require('fs'), path = require('path');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const HERE = path.join(__dirname, '..'), REPO = path.resolve(arg('--root') || HERE);
const { chromium } = require(path.join(HERE, 'node_modules', 'playwright'));
const now = Date.now(), iso = (ms) => new Date(ms).toISOString();
const E = (id, state, attrs, age) => ({ entity_id: id, state, attributes: attrs || {}, last_changed: iso(now - (age || 0)), last_updated: iso(now), last_reported: iso(now) });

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
    E('binary_sensor.smoke_and_co2_smoke_alarm', 'off'), E('binary_sensor.smoke_and_co2_co_alarm', 'off'), E('binary_sensor.smoke_and_co2_online', 'on'), E('sensor.smoke_and_co2_last_seen', iso(now - 36e5)));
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
    const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 1100 }, (o && o.ctx) || {}));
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
    await pg.addInitScript(() => { window.__gl = { createBuffer: 0, createTexture: 0, createFramebuffer: 0 }; Object.keys(window.__gl).forEach((k) => { [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach((C) => { if (!C) return; const o = C.prototype[k], d = k.replace('create', 'delete'), x = C.prototype[d]; C.prototype[k] = function () { window.__gl[k]++; return o.apply(this, arguments); }; C.prototype[d] = function (v) { if (v) window.__gl[k]--; return x.apply(this, arguments); }; }); }); });
    await pg.goto('http://127.0.0.1:8798/docs/house-plan/' + (o && o.plain ? '' : '?embed=1'), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.hccPlan && (window.hccHouse || document.readyState === 'complete'), null, { timeout: 20000 });
    return pg;
  }
  const settle = (pg) => pg.evaluate(async () => { let n = -1, q = 0; for (let i = 0; i < 120 && q < 4; i++) { q = n === window.hccHouse.frames && !window.hccHouse.state().moving ? q + 1 : 0; n = window.hccHouse.frames; await new Promise((r) => setTimeout(r, 250)); }   /* a full second of quiet: on a busy computer one picture can take longer than a quarter of one */  });
  // Change readings, let the page ask again, wait until the model stands still.
  async function say(pg, change) {
    Object.keys(change || {}).forEach((id) => { if (change[id] === null) delete S[id]; else S[id] = Array.isArray(change[id]) ? E(id, change[id][0], change[id][1], change[id][2]) : Object.assign({}, S[id] || E(id, ''), { entity_id: id, state: change[id] }); });
    const got = pg.waitForResponse((r) => r.url().includes('/api/hours')); await pg.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await got; await pg.waitForTimeout(150); await settle(pg);
  }
  const W = (pg, f, a) => pg.evaluate(f, a), stand = (pg) => pg.waitForFunction(() => !window.hccHouse.walk.state().moving, null, { timeout: 60000 });
  const words = (pg) => W(pg, () => document.querySelector('.h3-head').innerText.replace(/\s+/g, ' '));
  try {
    const pg = await open(390, 785);
    must('the button to walk in is there', await pg.locator('button', { hasText: 'Walk inside' }).count() === 1, await W(pg, () => typeof window.hccHouse.walk));
    if (!(await W(pg, () => !!window.hccHouse.walk))) throw new Error('no walk on this page');

    // Every way between every two rooms, on paper: no wall, nothing that stands on the floor.
    const through = await W(pg, () => {
      const w = window.hccHouse.walk, bad = [], solid = w.solid(), low = PLAN.halfWalls.map((h) => ({ v: true, c: h.seg[0], a: h.seg[1], b: h.seg[3] })), things = PLAN.fixtures.filter((f) => f.rect && !/rug|mat|tv|clock/.test(f.kind));
      const hit = (p, q, s) => { const a = s.v ? p[0] : p[1], b = s.v ? q[0] : q[1], u = s.v ? p[1] : p[0], v = s.v ? q[1] : q[0]; if ((a - s.c) * (b - s.c) > 0 || a === b) return false; const m = u + (v - u) * (s.c - a) / (b - a); return m > s.a - .15 && m < s.b + .15; };
      w.TOUR.forEach((a) => w.TOUR.forEach((b) => { if (a === b) return; const l = w.line(w.route(a, b)).p; for (let i = 1; i < l.length; i++) { if (solid.concat(low).some((s) => hit(l[i - 1], l[i], s))) bad.push(a + '>' + b + ' wall at ' + l[i].map((n) => n.toFixed(1)));
        things.forEach((f) => { const r = f.rect; if (l[i][0] > r[0] && l[i][0] < r[0] + r[2] && l[i][1] > r[1] && l[i][1] < r[1] + r[3]) bad.push(a + '>' + b + ' ' + f.kind + ' at ' + l[i].map((n) => n.toFixed(1))); }); } }));
      return [...new Set(bad)].slice(0, 8); });
    must('no way leads through a wall or through what stands in the room', !through.length, through);

    await pg.locator('button', { hasText: 'Walk inside' }).click(); await stand(pg);
    must('you start in the foyer and it says so', /Foyer/.test(await words(pg)) && /Front door closed/.test(await words(pg)), await words(pg));
    const seen = {}, stuck = []; for (const id of await W(pg, () => window.hccHouse.walk.TOUR)) { await W(pg, (r) => window.hccHouse.walk.go(r), id); await stand(pg); const s = await W(pg, () => window.hccHouse.walk.state()); seen[id] = s.room; if (!s.doors.length) stuck.push(id); }
    must('every room can be walked to', Object.keys(seen).length === 11 && Object.keys(seen).every((k) => seen[k] === k), seen);
    must('every room shows a way out', !stuck.length, stuck);
    await settle(pg); const n0 = await W(pg, () => window.hccHouse.frames); await pg.waitForTimeout(3000); const n1 = await W(pg, () => window.hccHouse.frames);
    must('nothing is drawn while nothing moves', n1 - n0 <= 2, n1 - n0);

    // Only what the house said.
    await W(pg, () => window.hccHouse.walk.go('master')); await stand(pg);
    await say(pg, { 'light.bedroom_cans': ['on', { brightness: 230 }] }); must('a lamp that goes on is said', /1 of 3 lights on/.test(await words(pg)), await words(pg));
    await say(pg, { 'light.bedroom_cans': 'unavailable', 'switch.bed_lamp_socket_1': 'unavailable', 'switch.smart_socket_2_socket_1': 'unavailable' }); must('lamps that do not answer are not called off', !/lights off|lights on/i.test(await words(pg)), await words(pg));
    await W(pg, () => window.hccHouse.walk.go('foyer')); await stand(pg);
    await say(pg, { 'binary_sensor.front_door_contact': 'on' }); must('an open door is said', /Front door open/.test(await words(pg)), await words(pg));
    await say(pg, { 'binary_sensor.front_door_contact': 'unavailable' }); must('a door that does not answer is never called closed', !/Front door (closed|open)\b/.test(await words(pg)), await words(pg));

    // Touching.
    await say(pg, { 'light.bedroom_cans': ['on', { brightness: 230 }], 'binary_sensor.front_door_contact': 'off' }); await W(pg, () => window.hccHouse.walk.go('master')); await stand(pg);
    const dot = pg.locator('.h3-dot:visible').first(); const has = await dot.count(); if (has) await dot.click(); await pg.waitForTimeout(400);
    must('a dot opens its card', has && await W(pg, () => window.hccHouse.walk.state().card != null), has);
    must('looking, walking and touching send nothing to the house', !sent.length, sent);
    const small = await W(pg, () => [...document.querySelectorAll('.h3-door,.h3-dot')].filter((b) => b.offsetParent && b.getBoundingClientRect().width).map((b) => { const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'), g = a.content !== 'none' ? Math.max(0, -parseFloat(a.top) || 0) : 0; return [b.getAttribute('aria-label') || b.textContent, Math.round(r.height + 2 * g)]; }).filter((q) => q[1] < 40));
    must('doors and dots are big enough to touch', !small.length, small);

    // The tour walks by itself, a touch stops it, and the house is as it was afterwards.
    await pg.locator('button', { hasText: 'Show me around' }).click(); await pg.waitForFunction(() => window.hccHouse.walk.state().tour >= 1, null, { timeout: 60000 }).catch(() => 0); const t1 = await W(pg, () => window.hccHouse.walk.state()); must('the tour walks by itself', t1.tour >= 1, t1);
    await pg.locator('button', { hasText: 'Stop' }).click(); await stand(pg); must('Stop stops it', (await W(pg, () => window.hccHouse.walk.state().tour)) === -1, 0);
    await pg.locator('button', { hasText: 'Whole house' }).click(); await settle(pg); must('the whole house comes back', await W(pg, () => !window.hccHouse.walk.on() && !document.querySelector('.h3-door:not([hidden])')?.offsetParent && [...document.querySelectorAll('.h3-chip')].some((c) => c.offsetParent)), 0);

    // A name never lies under a button, and the garage keeps its name (12-25: "Garage" was half under "Walk inside" on the phone). The swipe starts on empty ground: on a name it does not turn the house.
    { const was = S; S = Object.assign({}, S); ['binary_sensor.garage_man_door_contact', 'binary_sensor.kitchen_sink_leak_battery_really_low'].forEach((id) => { S[id] = E(id, 'on'); });
      const np = await open(390, 560); await settle(np); const bx = await np.locator('.h3-cv').boundingBox(), y = bx.y + bx.height * .5, bad = []; let seen = 0;
      for (let n = 0; n < 18; n++) {
        const r = await W(np, () => { const q = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => ({ t: e.textContent, r: e.getBoundingClientRect() })), tags = q('.h3-tag'), on = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; return { n: q('.h3-play, .h3-deco').length, garage: tags.some((x) => /garage/i.test(x.t)), hit: tags.flatMap((x, i) => q('.h3-play, .h3-deco').concat(tags.slice(i + 1)).filter((o) => on(x.r, o.r)).map((o) => x.t + ' under ' + o.t)) }; });
        if (r.garage) seen++; if (r.n < 3) bad.push('only ' + r.n + ' buttons'); bad.push(...r.hit);
        await np.mouse.move(bx.x + 8, y); await np.mouse.down(); await np.mouse.move(bx.x + 48, y, { steps: 3 }); await np.mouse.up(); await settle(np);
      }
      must('no name lies under a button or another name, and the garage keeps its name, all the way round', !bad.length && seen === 18, [bad.slice(0, 4), seen]); await np.close(); S = was; }

    // No movement wanted: you are there at once and nothing glides.
    const cp = await open(820, 1180, { ctx: { reducedMotion: 'reduce' } }); await cp.locator('button', { hasText: 'Walk inside' }).click(); await cp.waitForTimeout(300);
    const quietGo = await W(cp, () => { window.hccHouse.walk.go('office'); const s = window.hccHouse.walk.state(); return [s.room, s.moving]; }); must('without movement you are in the next room at once', quietGo[0] === 'office' && !quietGo[1], quietGo);
    // The clock of the walk is the clock on the wall: what a picture costs to draw must not slow the walk down.
    const sp = await open(320, 480); await W(sp, () => window.hccHouse.walk.start()); await stand(sp);
    const clock = (what) => W(sp, (what) => {   // on a clock of its own, so a busy computer cannot change the answer: a picture every 33 ms, 20 of them spent on drawing
      const w = window.hccHouse.walk, l = w.line(w.route('foyer', 'office')).len, G = WebGLRenderingContext.prototype, d = G.bufferData, now = performance.now, raf = window.requestAnimationFrame; let T = now.call(performance), q = [], k = 0; const t0 = T;
      performance.now = () => T; window.requestAnimationFrame = (f) => { q.push(f); return 1; }; let first = true; G.bufferData = function () { if (first) T += 20; first = false; return d.apply(this, arguments); };
      if (what === 'tour') w.around(); else w.go(what); while (w.state().moving && k++ < 4000) { const run = q, ms = T; q = []; first = true; run.forEach((f) => f(ms)); T = ms + (what === 'tour' ? 200 : 33); }
      performance.now = now; window.requestAnimationFrame = raf; G.bufferData = d; return [Math.round(T - t0), Math.round((l / 7 + 2.6) * 1000), w.state().room, w.on()]; }, what), time = await clock('office');
    must('a slow picture does not slow the walk', time[2] === 'office' && time[0] < time[1] * 1.6, time);
    const all = await clock('tour'); must('the tour takes about a minute and ends above the whole house', all[0] > 35e3 && all[0] < 95e3 && !all[3], all); await settle(sp);
    must('after the tour the house stands still and Walk inside is there again', await W(sp, () => !window.hccHouse.state().moving && !!document.querySelector('.h3-in2').offsetParent), 0); await sp.close();

    // A long visit: six times in, through every room and out again. What is kept on the graphics card and on the page does not grow.
    const kept = () => W(cp, () => { const o = Object.assign({}, window.__gl); o.nodes = document.querySelectorAll('*').length; return o; });
    const rounds = (n) => W(cp, async (k) => { const w = window.hccHouse.walk; for (let i = 0; i < k; i++) { w.start(); for (const id of w.TOUR) { w.go(id); await new Promise((r) => requestAnimationFrame(r)); } w.leave(); await new Promise((r) => requestAnimationFrame(r)); } }, n);
    await cp.setViewportSize({ width: 320, height: 480 }); await rounds(1); const k1 = await kept(); await rounds(5); const k2 = await kept();
    must('five rounds later nothing has piled up', k1.createBuffer > 0 && k2.createBuffer === k1.createBuffer && k2.createTexture === k1.createTexture && k2.createFramebuffer === k1.createFramebuffer && Math.abs(k2.nodes - k1.nodes) < 25, [k1, k2]);
    must('no error on any page', !errs.length, errs); must('still nothing sent to the house', !sent.length, sent);
    if (process.env.TIME) console.log('seconds', process.uptime());
  } catch (e) { must('the walk ran to the end', false, String(e).slice(0, 300)); }
  await browser.close(); console.log(`\n${pass} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
})();
