#!/usr/bin/env node
/* house-3d-now-test.js: "What is on now" in the 3D house is a short round past what is really going on this minute.
   1. A stop for everything that reports itself, needs first, the clock last, at most six, one sentence each; then the whole house.
   2. Silent, unknown or off: not in it. A thing that stops while the round is on is passed over. A quiet house says so.
   3. Never the cams, the yard watering, or words about people. Nothing is sent.
   4. A touch, the button, Escape or opening a room ends it at once. Not offered in a replay, a room or inside. Buttons fit the screen.
   5. With reduced motion it cuts. Afterwards a resting page draws nothing.
   All values here are made up. Usage: node scripts/house-3d-now-test.js [--root <worktree>] */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'); const at = process.argv.indexOf('--root'), REPO = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const NOON = Date.UTC(2031, 6, 15, 18, 0, 10), CLIMATE = 'climate.hcc_thermostat', LEAK = 'binary_sensor.kitchen_sink_leak_water_leak';   // 1:00 PM Central, a made-up day
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
(async () => {
  const browser = await chromium.launch(), errs = [], sent = []; let S, at0, start, past = [];
  const now = () => start + Date.now() - at0, row = (id, state, attributes, t) => { t = new Date(t).toISOString(); return { entity_id: id, state, attributes: attributes || {}, last_changed: t, last_updated: t, last_reported: t }; };
  const set = (id, state, attributes) => { if (state === null) delete S[id]; else S[id] = row(id, state, attributes, now() - 3 * 36e5); };   // three hours old: a fresh one sends a pulse to its hub, which draws pictures of its own
  async function open(clock, o) {
    start = clock; at0 = Date.now(); S = {}; set('sun.sun', 'above_horizon', { elevation: 35, azimuth: 200 }); set('zone.home', 'zoning', { latitude: 40, longitude: -90 }); set(CLIMATE, 'heat', { temperature: 60, hvac_action: 'idle' }); set('binary_sensor.smoke_and_co2_smoke_alarm', 'off', { device_class: 'smoke' }); set('binary_sensor.smoke_and_co2_co_alarm', 'off', { device_class: 'carbon_monoxide' }); set('binary_sensor.smoke_and_co2_online', 'on'); set('sensor.smoke_and_co2_last_seen', new Date(start - 36e5).toISOString());
    const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, timezoneId: 'Asia/Tokyo' }, o || {}));
    await ctx.route('**/*', (rt) => {
      const rq = rt.request(), u = new URL(rq.url()), json = (v) => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) }); if (rq.method() !== 'GET') { sent.push(u.pathname); return rt.abort(); } if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname === '/api/ha') return json(/^\/api\/history/.test(u.searchParams.get('path') || '') ? past : Object.values(S)); if (u.pathname === '/api/hours') return json({ source: 'box', lastSync: new Date(now()).toISOString(), battery: 12, hours: 1 }); if (u.pathname.startsWith('/api/')) return json({});
      let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(REPO, p); return fs.existsSync(f) && fs.statSync(f).isFile() ? rt.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : rt.fulfill({ status: 404, body: '' });
    });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (/house model|life layer/.test(m.text())) errs.push(m.text()); });
    await pg.addInitScript((sh) => { localStorage.setItem('ha_token', 'test-token'); window.ahead = 0; const n = Date.now.bind(Date), R = Date; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(n() + sh + window.ahead); } static now() { return n() + sh + window.ahead; } }; }, start - at0);
    await pg.goto('http://127.0.0.1:8799/docs/house-plan/?embed=1', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => window.hccHouse && window.hccLive && window.hccLive.states() && window.hccHouse.frames > 0, null, { timeout: 20000 }); await settle(pg); return pg;
  }
  const settle = (pg) => pg.evaluate(async () => { let n = -1; for (let i = 0; i < 60 && (n !== window.hccHouse.frames || window.hccHouse.state().moving); i++) { n = window.hccHouse.frames; await new Promise((r) => setTimeout(r, 250)); } });
  const FRESH = (id, state, attributes) => { S[id] = row(id, state, attributes, now() - 3 * 36e5); S[id].last_reported = S[id].last_updated = new Date(now() - 6e4).toISOString(); };
  const send = async (pg) => { const got = pg.waitForResponse((r) => r.url().includes('/api/hours')); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await got; await pg.waitForTimeout(900); };
  const get = (pg) => pg.evaluate(() => { const h = window.hccHouse, b = document.querySelector('.h3-nw'), s = h.state(); return { on: h.now ? h.now() || null : 'none', say: (document.querySelector('.h3-say') || {}).textContent || '', head: document.querySelector('.h3-head').textContent, btn: b && b.getClientRects().length ? b.textContent : '', pick: s.pick || null, moving: s.moving, drawn: h.frames + s.beats }; });
  const until = (pg, fn, arg, ms) => pg.waitForFunction(fn, arg, { timeout: ms || 9000, polling: 40 }).then(() => true, () => false);
  const tap = (pg) => pg.evaluate(() => { const b = document.querySelector('.h3-nw'); if (!b || !b.getClientRects().length) throw new Error('this page has no button for what is on now'); b.click(); });
  // The whole round: every stop with its sentence, read when it comes up.
  const round = async (pg) => { const out = []; let n = -1; await tap(pg); while (out.length < 12) { if (!await until(pg, (m) => { const r = window.hccHouse.now(); return !r || r.at > m; }, n)) break; const q = await get(pg); if (!q.on) break; n = q.on.at; out.push({ k: q.on.k, aim: q.on.aim, say: q.say, btn: q.btn, moving: q.moving }); } return out; };
  const PEOPLE = /\b(at home|away|nobody|someone|anyone|asleep|empty|cam(era)?s?|sprinkler|irrigation)\b/i, HEATS = { temperature: 60, hvac_action: 'heating' }, ST = 'sensor.my_weather_station_', FAN = 'switch.mini_smart_socket11_2_socket_1', PUMP = 'switch.hot_water_heater_socket_1', LIV = 'media_player.fire_tv_viewing_room';
  const wind = (v) => { FRESH(ST + 'wind_speed', String(v), { unit_of_measurement: 'mph' }); FRESH(ST + 'wind_direction', '90'); FRESH(ST + 'wind_gust', String(v + 4)); };
  const names = (r) => r.map((x) => x.k.split(' ')[0].replace(/\d/, '')).join(), tell = (r) => console.log('     ' + r.map((x) => x.say).join(' | '));
  try {
    // 1. A busy house.
    let pg = await open(NOON), r, q;
    set(CLIMATE, 'heat', HEATS); set('light.livingroom_cans', 'on', { brightness: 255 }); set('switch.bed_lamp_socket_1', 'on'); set(LIV, 'playing'); set('vacuum.sharky', 'cleaning'); wind(12); set(FAN, 'on'); await send(pg); q = await get(pg);
    must('the button is there', q.btn === 'Now', q); if (!q.btn) throw new Error('this page has no button for what is on now');
    r = await round(pg); q = await get(pg); tell(r); const last = r[r.length - 1] || { say: '' };
    must('a busy house: five things that go on, then the clock', names(r) === 'air,lamps,tv,vac,wind,clock', names(r)); must('each has one plain sentence', r.length > 3 && r.every((x) => x.say.length > 10 && x.say.length < 80), r);
    must('the furnace with where the warm air goes, the lit rooms, the clock with the time', r.length > 3 && /^The furnace is running\. Warm air comes out of \d+ vents\.$/.test(r[0].say) && /living room/.test(r[1].say) && /bedroom/.test(r[1].say) && /^It is 1:0\d PM\.$/.test(last.say), r);
    must('the picture goes to the spot', r.some((x) => x.k === 'vac' && x.aim === 'kitchen') && r.some((x) => x.k === 'wind' && x.aim === 'out') && last.aim === 'living', r);
    must('while it runs the button says Stop', r.length && r.every((x) => x.btn === 'Stop'), r); must('then the whole house again, no room open', !q.on && !q.pick && q.btn === 'Now' && !/On now/.test(q.head), q); must('no word about people, cams or the yard', r.every((x) => !PEOPLE.test(x.say)), r);
    // 4. What ends it.
    for (const [n, f] of [['the button', () => tap(pg)], ['Escape', () => pg.keyboard.press('Escape')], ['a touch', () => pg.touchscreen.tap(195, 420)], ['opening a room', () => pg.evaluate(() => window.hccHouse.open('kitchen'))]]) { await tap(pg); const ran = await until(pg, () => window.hccHouse.now().at === 0); await f(); q = await get(pg); must(n + ' ends it at once', ran && !q.on && !q.say && q.pick === (n === 'opening a room' ? 'kitchen' : null), q); }
    must('a room is open: not offered', q.btn === '', q); await pg.evaluate(() => window.hccHouse.open(null));
    await pg.evaluate(() => window.hccHouse.walk.start()); await until(pg, () => document.body.classList.contains('h3-walking')); q = await get(pg); must('inside: not offered', q.btn === '', q); await pg.evaluate(() => window.hccHouse.walk.leave()); await until(pg, () => document.querySelector('.h3-nw').getClientRects().length > 0);
    // 2. A thing that stops, while it is shown and before it comes up.
    await tap(pg); await until(pg, () => window.hccHouse.now().k === 'air'); set(CLIMATE, 'heat', { temperature: 60, hvac_action: 'idle' }); set('light.livingroom_cans', 'off'); set('switch.bed_lamp_socket_1', 'unavailable'); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    must('the furnace and the lamps stop: the round goes on to the television', await until(pg, () => { const x = window.hccHouse.now(); return !x || /^(lamps|tv)/.test(x.k); }) && /^tv/.test(((await get(pg)).on || {}).k), await get(pg)); await pg.keyboard.press('Escape');
    { const d = Date.UTC(2031, 6, 15, 5); past = [Array.from({ length: 30 }, (_, i) => row(ST + 'temperature', String(50 + i % 2), {}, d + i * 18e5))]; await pg.evaluate(() => { const b = [...document.querySelectorAll('.h3-play')].find((x) => x.textContent === 'Play the day'); document.querySelector('.h3-nw').click(); b.click(); }); await pg.waitForSelector('.h3-past input'); q = await get(pg); must('a replay ends it and does not offer it', !q.on && q.btn === '', q); }
    await pg.context().close();
    // A quiet house, reduced motion.
    past = []; pg = await open(NOON, { reducedMotion: 'reduce' }); for (const id of [LIV, 'vacuum.sharky', FAN, PUMP, 'light.livingroom_cans', ST + 'precipitation_intensity', ST + 'wind_speed']) set(id, /cans/.test(id) ? 'unknown' : 'unavailable'); S[ST + 'inside_temperature'] = row(ST + 'inside_temperature', '58', {}, now() - 30 * 6e4); FRESH(ST + 'temperature', '40'); await send(pg);
    r = await round(pg); tell(r); r = r.filter((x) => !/^need/.test(x.k)); must('a quiet house: it says so, then the sky and the clock; silent things are not in it', names(r) === 'calm,sky,clock' && r[0].say === 'The heat is resting. 58° inside.' && r[1].say === 'The sun is up. 40° outside.', r);
    must('reduced motion: cuts, no glide', r.length > 2 && r.every((x) => !x.moving), r); await settle(pg); { const a = await get(pg); await pg.waitForTimeout(1500); const b = await get(pg); must('and afterwards nothing is drawn', !b.on && a.drawn === b.drawn, [a, b]); }
    set(CLIMATE, 'unavailable'); set(ST + 'inside_temperature', 'unknown'); set('sun.sun', 'unavailable'); await send(pg); r = (await round(pg)).filter((x) => !/^need/.test(x.k)); must('nothing answers: apart from what the app calls a trouble only the clock, no made-up word', names(r) === 'clock', r);
    // Something needs attention; rain by the gauge; the pump.
    set(LEAK, 'on'); FRESH(ST + 'wind_speed', '0', { unit_of_measurement: 'mph' }); FRESH(ST + 'precipitation_intensity', '0.2'); set(PUMP, 'on'); await send(pg);
    { const want = await pg.evaluate(() => { const A = window.hccLive.needs(); return A.red.concat(A.needs).map((x) => x.text); }); r = await round(pg); tell(r); const k = r.filter((x) => /^need/.test(x.k)).length; must('what needs you comes first, in the words of the app', k > 0 && k <= 2 && r.slice(0, k).every((x) => want.some((w) => x.say.startsWith(w.replace(/[.\s]*$/, '')))) && /leak|water/i.test(r[0].say), [want, r]); must('then the rain, the pump, the clock', names(r.slice(k)) === 'rain,pump,clock', r); }
    await pg.context().close();
    // The buttons on small and large screens.
    for (const w of [320, 360, 390, 768, 1280]) { pg = await open(NOON, { viewport: { width: w, height: 800 } }); const L = await pg.evaluate(() => [...document.querySelectorAll('.h3-play,.h3-deco,.h3-beat.on')].filter((x) => x.getClientRects().length).map((x) => { const q = x.getBoundingClientRect(); return [x.textContent, Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }));
      must(w + ' wide: the button is 44 px or more, on the screen, and on nothing else', L.some((x) => /now$/i.test(x[0])) && L.every((x, i) => x[1] >= 0 && x[3] <= w && L.every((y, j) => i === j || x[3] <= y[1] || y[3] <= x[1] || x[4] <= y[2] || y[4] <= x[2])) && L.filter((x) => /now$/i.test(x[0])).every((x) => x[3] - x[1] >= 44 && x[4] - x[2] >= 44), L); await pg.context().close(); }
    must('nothing was sent', !sent.length, sent); must('no error on the page', !errs.length, errs);
  } catch (e) { must('the test ran to its end', false, String(e).slice(0, 300)); } finally { await browser.close(); }
  console.log(`\n${pass} pass, ${fails} fail`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
