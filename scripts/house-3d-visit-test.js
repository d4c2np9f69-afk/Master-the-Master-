#!/usr/bin/env node
/* house-3d-visit-test.js: the 3D house shows by itself what is going on, and only that.
   1. Untouched, the view goes close to one thing after the other that "What is on now" knows of, says it in one sentence, and comes back;
      three at most. A thing that stops is left. A finger holds the view, a tapped room opens. Never with reduced motion or on a slow machine.
   2. The sun falls in through the windows it stands before, only while our own station measures real sunshine: not at night, not under
      cloud, not on an old or missing reading, not from the other side of the house.
   3. The edge of the umbrella on the deck flutters with the wind our own station measures, and hangs still without it.
   All values here are made up. Usage: node scripts/house-3d-visit-test.js [--root <worktree>] */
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
    await pg.addInitScript((sh) => { localStorage.setItem('ha_token', 'test-token'); const n = Date.now.bind(Date), R = Date; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(n() + sh); } static now() { return n() + sh; } }; }, start - at0);
    await pg.goto('http://127.0.0.1:8799/docs/house-plan/?embed=1', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => window.hccHouse && window.hccLive && window.hccLive.states(), null, { timeout: 20000 }); return pg;
  }
  // After a change the page needs a moment to draw it, on a busy computer some seconds. So `expect` asks again until the drawn state is the one expected, for 20 s at most: a page that ignores a reading still fails.
  const say = async (pg, ch) => { Object.keys(ch).forEach((id) => (Array.isArray(ch[id]) ? set(id, ...ch[id]) : set(id, ch[id]))); const got = pg.waitForResponse((r) => r.url().includes('/api/hours')); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await got; await pg.waitForTimeout(900); return get(pg); };
  const expect = async (pg, ch, name, ok) => { let q = await say(pg, ch); for (const t = Date.now(); !ok(q) && Date.now() - t < 20000;) { await pg.waitForTimeout(200); q = await get(pg); } must(name, ok(q), q); return q; };
  const get = (pg) => pg.evaluate(() => { const s = window.hccHouse.state(); return { peek: s.peek, visits: s.visits, sunIn: s.sunIn, pick: s.pick, moving: s.moving, beats: s.beats, flutter: s.life && s.life.flutter, said: document.querySelector('.h3-beat').textContent }; });
  const until = async (pg, name, ok, ms) => { let q = await get(pg); for (const t = Date.now(); !ok(q) && Date.now() - t < ms;) { await pg.waitForTimeout(150); q = await get(pg); } if (name) must(name, ok(q), q); return q; };
  const pace = (pg, slow) => setInterval(() => pg.evaluate((v) => window.hccHouse.slowly(v), slow).catch(() => 0), 200);   // this computer counts as a quick one, or as a slow one, whatever it is
  const SUN = (v, age) => ({ 'sensor.my_weather_station_irradiance': [String(v), { unit_of_measurement: 'W/m²' }, age] }), at2 = (el, az) => ['above_horizon', { elevation: el, azimuth: az }], none = (q) => !!q.sunIn && !q.sunIn.length, some = (q) => !!q.sunIn && q.sunIn.length > 0;
  try {
    // 1. The visits.
    let pg = await open(NEW), t = pace(pg, false), q = await say(pg, { 'light.livingroom_cans': ['on', { brightness: 200 }], 'media_player.bedroom_apple_tv': 'playing' }); const seen = [];
    for (const t0 = Date.now(); Date.now() - t0 < 75000 && seen.length < 3;) { q = await get(pg); if (q.peek && !seen.some((x) => x.k === q.peek.k)) seen.push(Object.assign({ said: q.said }, q.peek)); await pg.waitForTimeout(150); }
    const ks = seen.map((x) => x.k); must('untouched: it goes to see the lamps and the television, the clock last', ks.slice(0, 2).sort().join() === 'lamps,tv0' && ks[2] === 'clock', ks); must('and says each in one sentence', seen.length === 3 && seen.every((x) => x.said === x.say && /\.$/.test(x.say)), seen);
    await until(pg, 'then it is back at the whole house', (q) => q.peek === null && !q.moving && q.visits === 3, 15000); await pg.waitForTimeout(9000); q = await get(pg); must('and there it stays: three visits at most', q.visits === 3 && !q.peek, q); clearInterval(t); await pg.context().close();
    pg = await open(NEW); t = pace(pg, false); await say(pg, { 'media_player.bedroom_apple_tv': 'playing' }); await until(pg, 'it visits a television that plays', (q) => q.peek && q.peek.k === 'tv0', 40000);
    await expect(pg, { 'media_player.bedroom_apple_tv': 'idle' }, 'the television stops: the view leaves it and does not say it plays', (q) => q.peek === null && !/playing/.test(q.said));
    await until(pg, 'then only the clock is left to see', (q) => q.peek && q.peek.k === 'clock', 40000); await until(pg, '', (q) => !q.moving, 5000);
    await pg.evaluate(() => { const c = document.querySelector('.h3-cv'), r = c.getBoundingClientRect(), o = (n, x) => c.dispatchEvent(new PointerEvent(n, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: r.left + x, clientY: r.top + r.height * .45 })); o('pointerdown', 150); o('pointermove', 180); o('pointermove', 200); o('pointerup', 200); });
    q = await get(pg); must('a finger that turns it keeps it close and opens nothing', !!q.peek && q.peek.k === 'clock' && q.pick === null, q); await pg.evaluate(() => window.hccHouse.open('kitchen')); await pg.waitForTimeout(900); q = await get(pg); must('a room that is opened ends the visit', q.pick === 'kitchen' && q.peek === null, q);
    await pg.waitForTimeout(17000); q = await get(pg); must('with a room open it visits nothing', q.pick === 'kitchen' && q.peek === null, q); clearInterval(t); await pg.context().close();
    pg = await open(NEW); t = pace(pg, true); await say(pg, { 'media_player.bedroom_apple_tv': 'playing' }); await pg.waitForTimeout(13000); q = await get(pg); clearInterval(t); must('a slow machine stays with the whole house', q.visits === 0 && q.peek === null, q);
    // 2. The sun through the windows. 35 degrees high, a clear sky gives about 570.
    q = await get(pg); must('no word from the station: no sunbeams', none(q), q);
    q = await expect(pg, Object.assign(SUN(500), { 'sun.sun': at2(35, 180) }), 'bright sun in the south: it falls in', some);
    await expect(pg, { 'sun.sun': at2(35, 275) }, 'sun in the west, where the house has no window: none', none); await expect(pg, { 'sun.sun': at2(35, 90) }, 'in the east: it falls in', some);
    await expect(pg, SUN(90), 'the same sun behind clouds: none', none); await expect(pg, SUN(500), 'it comes out again', some);
    await expect(pg, SUN(500, 45), 'a reading 45 minutes old: none', none); await expect(pg, SUN(500), 'a new one: again', some); await expect(pg, { 'sensor.my_weather_station_irradiance': 'unavailable' }, 'the station does not answer: none', none);
    await expect(pg, SUN(500), 'it answers: again', some); await expect(pg, { 'sun.sun': NIGHT }, 'at night none, whatever the sensor says', none); await expect(pg, { 'sun.sun': ['above_horizon', { elevation: 35 }] }, 'not known where the sun stands: none', none); await pg.context().close();
    // 3. The edge of the umbrella on the deck.
    const WIND = (v, age) => ({ 'sensor.my_weather_station_wind_speed': [String(v), { unit_of_measurement: 'mph' }, age], 'sensor.my_weather_station_wind_direction': ['250', {}, age] }), cloth = (ok) => (q) => typeof q.flutter === 'number' && ok(q.flutter); let soft = 0;
    pg = await open(NEW); q = await get(pg); must('no wind measured: the cloth of the umbrella hangs still', q.flutter === 0, q); q = await expect(pg, WIND(6), 'some wind by our own station: it moves', cloth((f) => f > 0)); soft = q.flutter;
    await expect(pg, WIND(14), 'more wind: it moves more', cloth((f) => f > soft)); await expect(pg, WIND(1), 'next to no wind: still', cloth((f) => f === 0)); await expect(pg, WIND(14), 'wind again: it moves', cloth((f) => f > 0)); await expect(pg, WIND(14, 45), 'the station silent for 45 minutes: still', cloth((f) => f === 0)); await pg.context().close();
    // Reduced motion: the sun may lie on the floor, but nothing moves and nothing is visited.
    pg = await open(NEW, { reducedMotion: 'reduce' }); await say(pg, Object.assign(SUN(500), WIND(14), { 'sun.sun': at2(35, 180), 'media_player.bedroom_apple_tv': 'playing' })); await pg.waitForTimeout(12000); { const a = await get(pg); await pg.waitForTimeout(900); const b = await get(pg); must('reduced motion: the sun is there, no visit, no pictures run', some(b) && b.visits === 0 && b.peek === null && b.flutter === 0 && a.beats === b.beats, [a, b]); } await pg.context().close();
    must('nothing was sent', !sent.length, sent); must('no error on the page', !errs.length, errs);
  } finally { await browser.close(); }
  console.log(`\n${pass} pass, ${fails} fail`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
