#!/usr/bin/env node
/* house-3d-life-test.js: what moves and shines around the 3D house does so only because a reading says so.
   1. The weather station on its mast turns with its own wind, and the veils of wind follow it; silent, calm or stuck: it stands still and
      no wind is drawn, whatever the forecast says. The veils cannot be taken for rain: they lie on the lawn and never stand steep on the
      screen, from no side. That is measured on the very triangles the page hands to the graphics chip.
   2. After dark a lit room or a playing television shines out of its windows; off, not answering or by day: nothing.
   3. The shade of the clouds drifts only with a known cover, a wind and a light in the sky; the moon lights the yard only while it is
      up, full enough and not hidden.
   With reduced motion nothing of this moves. All values here are made up. Usage: node scripts/house-3d-life-test.js [--root <worktree>] */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'); const at = process.argv.indexOf('--root'), REPO = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
// The page's clock stands at a full moon by the model's own rule, and the made-up place has its midnight then: the moon is high.
const FULL = (5.26 + 29.530588861 * 330.5 + 10957.5) * 864e5, NEW = FULL + 29.530588861 / 2 * 864e5, lonAt = (ms) => { const h = (ms % 864e5) / 36e5; return h > 12 ? (24 - h) * 15 : -h * 15; };
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
(async () => {
  const browser = await chromium.launch(), errs = [], sent = []; let S, at0, start;
  const now = () => start + Date.now() - at0, set = (id, state, attributes, ageMin) => { if (state === null) { delete S[id]; return; } const t = new Date(now() - (ageMin || 0) * 6e4).toISOString(); S[id] = { entity_id: id, state, attributes: attributes || {}, last_changed: t, last_updated: t, last_reported: t }; };
  const NIGHT = ['below_horizon', { elevation: -40, azimuth: 300 }], DAY = ['above_horizon', { elevation: 35, azimuth: 180 }], sky = (c, v) => ['cloudy', Object.assign({ cloud_coverage: c, wind_speed_unit: 'mph' }, v == null ? {} : { wind_speed: v, wind_bearing: 270 })];
  async function open(clock, o) {
    start = clock; at0 = Date.now(); S = {}; set('sun.sun', ...NIGHT); set('zone.home', 'zoning', { latitude: 40, longitude: lonAt(clock) });
    const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true }, o || {}));
    await ctx.route('**/*', (rt) => {
      const rq = rt.request(), u = new URL(rq.url()), json = (v) => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) }); if (rq.method() !== 'GET') { sent.push(u.pathname); return rt.abort(); } if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname === '/api/ha') return json(/^\/api\/history/.test(u.searchParams.get('path') || '') ? [] : Object.values(S)); if (u.pathname === '/api/hours') return json({ source: 'box', lastSync: new Date(now()).toISOString(), battery: 12, hours: 1 }); if (u.pathname.startsWith('/api/')) return json({});
      let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(REPO, p); return fs.existsSync(f) && fs.statSync(f).isFile() ? rt.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : rt.fulfill({ status: 404, body: '' });
    });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (/house model|life layer/.test(m.text())) errs.push(m.text()); });
    await pg.addInitScript(() => { const P = window.WebGLRenderingContext.prototype, was = P.bufferData; P.bufferData = function (t, d, u) { if (d instanceof Float32Array && d.length % 10 === 0) for (let i = 9; i < d.length; i += 60) if (d[i] === 18) { window.__soft = d; break; } return was.call(this, t, d, u); }; });
    await pg.addInitScript((sh) => { localStorage.setItem('ha_token', 'test-token'); const n = Date.now.bind(Date), R = Date; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(n() + sh); } static now() { return n() + sh; } }; }, start - at0);
    await pg.goto('http://127.0.0.1:8799/docs/house-plan/?embed=1', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => window.hccHouse && window.hccLive && window.hccLive.states(), null, { timeout: 20000 }); return pg;
  }
  // After a change the page needs a moment to draw it, on a busy computer some seconds. So `expect` asks again until the drawn state is the one expected, for 20 s at most: a page that ignores a reading still fails.
  const say = async (pg, ch) => { Object.keys(ch).forEach((id) => (Array.isArray(ch[id]) ? set(id, ...ch[id]) : set(id, ch[id]))); const got = pg.waitForResponse((r) => r.url().includes('/api/hours')); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await got; await pg.waitForTimeout(900); return get(pg); };
  const expect = async (pg, ch, name, ok) => { let q = await say(pg, ch); for (const t = Date.now(); !ok(q) && Date.now() - t < 20000;) { await pg.waitForTimeout(200); q = await get(pg); } must(name, ok(q), q); return q; };
  const get = (pg) => pg.evaluate(() => { const s = window.hccHouse.state(); return Object.assign({ gusts: s.gusts, wind: s.weather.wind, said: s.weather.said, shadow: s.shade.now, beats: s.beats }, s.life || { old: true }); });
  const W = (v, dir, age) => ({ 'sensor.my_weather_station_wind_speed': [String(v), { unit_of_measurement: 'mph' }, age], 'sensor.my_weather_station_wind_gust': [String(v), { unit_of_measurement: 'mph' }, age], 'sensor.my_weather_station_wind_direction': [String(dir), {}, age] });
  try {
    let pg = await open(NEW), q = await get(pg);
    must('no reading at all: the station stands still and is not called alive, no gusts, no shade, no moonlight, no lit window', q.turns === 0 && q.station === false && q.gusts === 0 && q.shade === 0 && q.moon === 0 && q.windows === 0, q);
    // 1. The station and the wind.
    q = await expect(pg, W(10, 200), '10 mph at our own station: its cups turn and gusts run', (q) => q.turns > 5 && q.station && q.wind === 10 && q.gusts > 0); const quick = q.turns;
    // Every veil that was drawn: how high it lies and how steep it stands on the screen, from all sides and for all winds.
    const veils = () => pg.evaluate(() => { const d = window.__soft, col = [0xea, 0xf4, 0xff].map((v) => Math.pow(v / 255, 2.2)), out = { n: 0, steep: 0, high: -9 }; for (let i = 0; i + 59 < d.length; i += 60) { if (d[i + 9] !== 18 || [0, 1, 2].some((k) => Math.abs(d[i + 6 + k] - col[k]) > .02)) continue; const p = (n) => [d[i + n * 10], d[i + n * 10 + 1], d[i + n * 10 + 2]], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), a = p(0), b = p(1), c = p(2), l = far(a, b) > far(b, c) ? [a, b] : [b, c], s = l.map((q) => window.hccHouse.at(q[0], q[1], q[2])); out.n++; out.high = Math.max(out.high, a[1], b[1], c[1]); out.steep = Math.max(out.steep, Math.atan2(Math.abs(s[0][1] - s[1][1]), Math.abs(s[0][0] - s[1][0])) * 57.3); } return out; });
    { const seen = [], turn = (x) => pg.evaluate((x) => { const c = document.querySelector('.h3-cv'), r = c.getBoundingClientRect(), o = (n, x) => c.dispatchEvent(new PointerEvent(n, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: r.left + x, clientY: r.top + r.height * .45 })); o('pointerdown', 60); o('pointermove', 60 + x / 2); o('pointermove', 60 + x); o('pointerup', 60 + x); }, x);
      for (const x of [0, 130, 130]) { if (x) await turn(x); for (const dir of [0, 60, 120, 180, 240, 300]) { await say(pg, W(14, dir)); /* a gust comes and goes: looked at for up to two seconds, not at one moment that may lie between two gusts */ const v = await veils(); for (let i = 0; i < 8; i++) { if (v.n && i > 2) break; await pg.waitForTimeout(250); const o = await veils(); v.n = Math.max(v.n, o.n); v.steep = Math.max(v.steep, o.steep); v.high = Math.max(v.high, o.high); } seen.push(Object.assign({ x, dir }, v)); } }
      must('the wind is to be seen for most winds and views', seen.filter((v) => v.n).length >= 9, seen); must('from no side and for no wind does a veil stand steep like rain: under 45 degrees on the screen', seen.every((v) => v.steep < 45), seen); must('and they lie on the lawn, not in the air', seen.every((v) => v.high < 1), seen); }
    q = await expect(pg, W(5, 200), '5 mph: slower, and still to be seen', (q) => q.turns > 0 && q.turns < quick && q.gusts > 0);
    q = await expect(pg, Object.assign(W(5, 200), { 'weather.forecast_home': sky(0, 20) }), 'our own station speaks before the forecast', (q) => q.wind === 5);
    { const w = await pg.evaluate(() => document.querySelector('.h3-beat').textContent + '|' + window.hccHouse.state().weather.own); must('and the model knows whose wind it is', /true$/.test(w), w); }
    q = await expect(pg, W(0, 200), 'calm, or cups that may be stuck: they stand still, the forecast is told and not drawn', (q) => q.turns === 0 && q.station && q.wind === null && q.said === 20 && q.gusts === 0);
    q = await expect(pg, W(10, 200, 45), 'nothing heard for 45 minutes: the station stands still and is shown as silent, no wind is drawn', (q) => q.turns === 0 && !q.station && q.wind === null && q.gusts === 0);
    q = await expect(pg, { 'sensor.my_weather_station_wind_speed': 'unavailable' }, 'the station does not answer: the same', (q) => q.turns === 0 && !q.station && q.gusts === 0);
    q = await expect(pg, Object.assign(W(10, 200), { 'weather.forecast_home': null }), 'it reports again: it turns again', (q) => q.turns > 5 && q.station);
    q = await expect(pg, { 'sensor.my_weather_station_wind_speed': ['16.1', { unit_of_measurement: 'km/h' }] }, 'a reading in km/h is not taken for miles', (q) => Math.abs(q.wind - 10) < .1);
    await say(pg, { 'sensor.my_weather_station_wind_speed': null, 'sensor.my_weather_station_wind_direction': null });
    // 2. Light out of the windows, seen in the picture itself: a spot on the deck outside the bay window.
    const deck = async () => { const box = await pg.locator('.h3-cv').boundingBox(), p = await pg.evaluate(() => { const d = window.PLAN.bigDoors.find((x) => x.id === 'bay').seg; return window.hccHouse.at(Math.max(d[0], d[2]) === Math.min(d[0], d[2]) ? d[0] + 2.5 : (d[0] + d[2]) / 2, .1, d[1] === d[3] ? d[1] + 4.2 : (d[1] + d[3]) / 2); });
      const b64 = (await pg.screenshot({ clip: { x: box.x + p[0] - 4, y: box.y + p[1] - 4, width: 8, height: 8 } })).toString('base64'); return pg.evaluate(async (u) => { const i = new Image(); i.src = 'data:image/png;base64,' + u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, 8, 8).data.reduce((s, v, n) => (n % 4 === 0 ? s + v : s), 0) / 64; }, b64); };
    await pg.evaluate(() => { const s = document.createElement('style'); s.textContent = '.h3-tags,.h3-head,.h3-beat{visibility:hidden!important}'; document.head.appendChild(s); });
    q = await expect(pg, { 'light.kitchen_dining_room_cans': 'off' }, 'lamp off at night: no window shines', (q) => q.windows === 0); const off = await deck();
    q = await expect(pg, { 'light.kitchen_dining_room_cans': ['on', { brightness: 255 }] }, 'kitchen lamp on at night: its windows shine', (q) => q.windows > 0); const lit = await deck(); must('and the deck outside is brighter in the picture', lit > off + 25, [off, lit]);
    q = await expect(pg, { 'sun.sun': DAY }, 'by day no window shines', (q) => q.windows === 0);
    q = await expect(pg, { 'sun.sun': NIGHT, 'light.kitchen_dining_room_cans': 'unavailable' }, 'a lamp that does not answer shines nowhere', (q) => q.windows === 0);
    q = await expect(pg, { 'media_player.bedroom_apple_tv': 'playing' }, 'a television plays: its room shines out', (q) => q.windows > 0); q = await expect(pg, { 'media_player.bedroom_apple_tv': 'paused' }, 'paused: no more', (q) => q.windows === 0);
    // 3. Clouds and moon.
    q = await expect(pg, { 'sun.sun': DAY, 'weather.forecast_home': sky(50, 8) }, 'half covered by day, the wind only in the forecast: no shade is sent anywhere', (q) => q.shade === 0);
    q = await expect(pg, W(8, 270), 'our station measures the wind: the shade of clouds drifts with it', (q) => q.shade > .5);
    q = await expect(pg, { 'weather.forecast_home': sky(0, 8) }, 'a clear sky: no shade', (q) => q.shade === 0); q = await expect(pg, { 'weather.forecast_home': sky(100, 8) }, 'a closed sky: no moving shade', (q) => q.shade === 0);
    q = await expect(pg, Object.assign(W(8, 270, 45), { 'weather.forecast_home': sky(50) }), 'no wind known: nothing drifts', (q) => q.shade === 0); q = await expect(pg, Object.assign(W(8, 270), { 'weather.forecast_home': sky(50, 8), 'sun.sun': NIGHT }), 'a night with a new moon: no light, so no shade and no shadow', (q) => q.shade === 0 && q.moon === 0 && q.shadow === 0); await pg.context().close();
    pg = await open(FULL); q = await expect(pg, { 'weather.forecast_home': sky(0, 3) }, 'full moon high in a clear night: it lights the yard and the house throws a shadow', (q) => q.moon > .8 && q.shadow > .8);
    q = await expect(pg, { 'weather.forecast_home': sky(100, 3) }, 'behind closed clouds hardly any', (q) => q.moon < .2); q = await expect(pg, { 'weather.forecast_home': sky(0, 3), 'sun.sun': DAY }, 'by day the sun, not the moon', (q) => q.moon === 0 && q.shadow > .5);
    q = await expect(pg, { 'sun.sun': NIGHT, 'zone.home': ['zoning', {}] }, 'place not known: no moonlight', (q) => q.moon === 0 && q.shadow === 0);
    // The page at rest: all of it stands still.
    await say(pg, Object.assign(W(10, 200), { 'weather.forecast_home': sky(50, 8), 'sun.sun': DAY })); await pg.evaluate(() => document.body.classList.add('still')); await pg.waitForTimeout(400); { const a = (await get(pg)).beats; await pg.waitForTimeout(900); const b = (await get(pg)).beats; must('the page rests: no more pictures', a === b, [a, b]); } await pg.context().close();
    // Reduced motion.
    pg = await open(FULL, { reducedMotion: 'reduce' }); q = await say(pg, Object.assign(W(10, 200), { 'weather.forecast_home': sky(50, 8), 'sun.sun': DAY })); await pg.waitForTimeout(500); { const a = await get(pg); await pg.waitForTimeout(900); const b = await get(pg); must('reduced motion: the cups do not turn, no shade drifts, no pictures run', a.turns === 0 && a.shade === 0 && a.beats === b.beats, [a, b]); }
    must('nothing was sent', !sent.length, sent); must('no error on the page', !errs.length, errs);
  } finally { await browser.close(); }
  console.log(`\n${pass} pass, ${fails} fail`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
