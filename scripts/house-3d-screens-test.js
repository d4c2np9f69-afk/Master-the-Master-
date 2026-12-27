#!/usr/bin/env node
/* house-3d-screens-test.js: the screens and the robot vacuum of the 3D house show only what a reading says.
   1. A television or computer glows only while its reading says it is on or answering; off, standby, silent, unknown or no reading: dark.
      A television that says "paused" glows for one hour after it was paused, then it is dark; also when nobody knows since when.
   2. The vacuum rides only while it reports cleaning, clear of every wall; docked it sits at its dock with its light; when it does not
      answer it stands at the dock without a light.
   3. Neither keeps a resting page drawing; only a film that plays flickers, as before; with reduced motion nothing rides.
   4. A replayed day shows the replayed moment (an old pause too), and dark where nothing was recorded.
   All values here are made up. Usage: node scripts/house-3d-screens-test.js [--root <worktree>] */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'); const at = process.argv.indexOf('--root'), REPO = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const NOON = Date.UTC(2031, 6, 15, 18, 0, 10), CLIMATE = 'climate.hcc_thermostat';   // 1:00 PM Central, a made-up day
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
(async () => {
  const browser = await chromium.launch(), eye = await browser.newPage(), errs = [], sent = []; let S, at0, start, past = [];
  const now = () => start + Date.now() - at0, row = (id, state, attributes, t) => { t = new Date(t).toISOString(); return { entity_id: id, state, attributes: attributes || {}, last_changed: t, last_updated: t, last_reported: t }; };
  const set = (id, state, attributes, min) => { if (state === null) delete S[id]; else S[id] = row(id, state, attributes, now() - (min || 180) * 6e4); };   // three hours old: a fresh one sends a pulse to its hub, which draws pictures of its own
  // The recorder: each thing was off five days ago and has been what it is now since its own time (12-27: the length of a pause comes from there).
  const told = (p) => (/filter_entity_id=([^&]+)/.exec(p) || ['', ''])[1].split(',').filter((id) => S[id]).map((id) => [Object.assign(row(id, 'off', {}, now() - 5 * 864e5)), S[id]]);
  async function open(clock, o) {
    start = clock; at0 = Date.now(); S = {}; set('sun.sun', 'above_horizon', { elevation: 35, azimuth: 200 }); set('zone.home', 'zoning', { latitude: 40, longitude: -90 }); set(CLIMATE, 'heat', { temperature: 60, hvac_action: 'idle' });
    const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, timezoneId: 'Asia/Tokyo' }, o || {}));
    await ctx.route('**/*', (rt) => {
      const rq = rt.request(), u = new URL(rq.url()), json = (v) => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) }); if (rq.method() !== 'GET') { sent.push(u.pathname); return rt.abort(); } if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname === '/api/ha') return json(/^\/api\/history/.test(u.searchParams.get('path') || '') ? (past.length ? past : told(u.searchParams.get('path'))) : Object.values(S)); if (u.pathname === '/api/hours') return json({ source: 'box', lastSync: new Date(now()).toISOString(), battery: 12, hours: 1 }); if (u.pathname.startsWith('/api/')) return json({});
      let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(REPO, p); return fs.existsSync(f) && fs.statSync(f).isFile() ? rt.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : rt.fulfill({ status: 404, body: '' });
    });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (/house model|life layer/.test(m.text())) errs.push(m.text()); });
    await pg.addInitScript((sh) => { localStorage.setItem('ha_token', 'test-token'); window.ahead = 0; const n = Date.now.bind(Date), R = Date; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(n() + sh + window.ahead); } static now() { return n() + sh + window.ahead; } }; }, start - at0);
    await pg.goto('http://127.0.0.1:8799/docs/house-plan/?embed=1', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => window.hccHouse && window.hccLive && window.hccLive.states() && window.hccHouse.frames > 0, null, { timeout: 20000 }); await settle(pg); return pg;
  }
  const settle = (pg) => pg.evaluate(async () => { let n = -1; for (let i = 0; i < 60 && (n !== window.hccHouse.frames || window.hccHouse.state().moving); i++) { n = window.hccHouse.frames; await new Promise((r) => setTimeout(r, 250)); } });
  const get = (pg) => pg.evaluate(() => { const s = window.hccHouse.state(), v = s.sharky || {}; return { on: (s.screens || []).filter((x) => x !== false).map(String).join(), sharky: s.sharky ? v.mode : 'none', x: v.x, z: v.z, light: v.light, drawn: window.hccHouse.frames + s.beats, beats: s.beats, crawl: s.crawl }; });
  const say = async (pg, ch) => { Object.keys(ch).forEach((id) => (Array.isArray(ch[id]) ? set(id, ...ch[id]) : set(id, ch[id]))); const got = pg.waitForResponse((r) => r.url().includes('/api/hours')); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await got; await pg.waitForTimeout(900); await pg.waitForFunction((l) => l.every((i) => window.hccLive.since(i) !== null), ['media_player.fire_tv_viewing_room', 'media_player.jeffrey_s_fire_tv'], { timeout: 9000 }).catch(() => 0); await pg.waitForTimeout(400); return get(pg); };
  // A busy PC makes the house draw now and then only (2026-12-25), so every check says which of the two it looks at.
  const slowly = (pg, v) => pg.evaluate((x) => window.hccHouse.slowly(x), v);
  const rest = (pg) => pg.evaluate(() => document.body.classList.add('still'));
  // The model's picture without the names on it, and how many of its points differ from another one.
  const shot = async (pg, clip) => { await pg.addStyleTag({ content: '.h3-head,.h3-beat,.h3-tags,.h3-tag{visibility:hidden!important}' }); await pg.waitForTimeout(500); return (await pg.screenshot(clip ? { clip } : {})).toString('base64'); };
  const apart = (a, b) => eye.evaluate(async (q) => { const px = []; for (const s of q) { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); px.push(g.getImageData(0, 0, c.width, c.height).data); } let n = 0; for (let i = 0; i < px[0].length; i += 4) if (Math.abs(px[0][i] - px[1][i]) + Math.abs(px[0][i + 1] - px[1][i + 1]) + Math.abs(px[0][i + 2] - px[1][i + 2]) > 45) n++; return n; }, [a, b]);
  try {
    let woken = 0; const wake = async (pg) => { await pg.mouse.move(5, 300 + (woken++ % 2)); await pg.waitForTimeout(700); }, quiet = async (pg) => { await slowly(pg, false); await wake(pg); const a = await get(pg); await pg.waitForTimeout(1200); const b = await get(pg); return { ok: a.beats === b.beats, a, b }; };
    const M = 'binary_sensor.hcc_machines_', PC = { 2: M + 'beast_online', 81: M + 'acer_laptop_online', 82: M + 'garage_laptop_online', 83: M + 'kitchenpc_online', 7: 'media_player.garagepc' }, BED = 'media_player.bedroom_apple_tv', LIV = 'media_player.fire_tv_viewing_room', VAC = 'vacuum.sharky';
    let pg = await open(NOON, { reducedMotion: 'reduce' }), q = await get(pg); must('no reading at all: every screen dark, the vacuum stands without a light', q.on === '' && q.sharky === '' && q.light === false, q);
    let dark;
    for (const v of ['off', 'standby', 'unavailable', 'unknown']) { q = await say(pg, { [BED]: v, [LIV]: v, [PC[7]]: v, [PC[2]]: v, [PC[81]]: v, [PC[82]]: v, [PC[83]]: v }); must(v + ': every screen dark', q.on === '' && q.drawn > 0 && 'light' in q, q); if (v === 'off') dark = await shot(pg); }
    { const z = await shot(pg); const n = await apart(dark, z); must('and silent screens are gray in the picture, not the dark of screens switched off', n > 250, n); }
    // Asked and no answer is not "off" (12-27): lamps, the pump, the fan, screens and computers without an answer are drawn gray, like a silent door.
    { const G = ['switch.bed_lamp_socket_1', 'switch.smart_socket_2_socket_1', 'switch.hot_water_heater_socket_1', 'switch.mini_smart_socket11_2_socket_1', BED, LIV, ...Object.values(PC)], gray = () => pg.evaluate(() => window.hccHouse.state().gray || []), all = (v) => say(pg, Object.fromEntries(G.map((id) => [id, v])));
      for (const v of ['unavailable', 'unknown', null]) { await all(v); const g = await gray(); must((v || 'no record') + ': all eleven gray', G.every((id) => g.includes(id)), g); } const z = await shot(pg);
      await all('off'); const g = await gray(); must('all off: none of them gray', !G.some((id) => g.includes(id)), g); dark = await shot(pg); const n = await apart(z, dark); must('and that can be seen in the picture', n > 400, n);
      for (const v of ['off', 'unavailable']) { await say(pg, { 'light.kitchen_dining_room_cans': v }); await pg.evaluate(() => window.hccHouse.look('lamps')); await settle(pg); const l = await gray(); must('ceiling lights ' + v + ': gray only when silent', l.includes('light.kitchen_dining_room_cans') === (v !== 'off'), l); await pg.evaluate(() => window.hccHouse.look('')); await settle(pg); } }
    for (const v of ['playing', 'paused', 'idle', 'on']) { q = await say(pg, { [BED]: 'off', [LIV]: [v, {}, v === 'paused' ? 40 : 180] }); must('living room television ' + v + ': only that one glows', q.on === 'true', q); }
    { const n = await apart(dark, await shot(pg)); must('and it can be seen in the picture', n > 250, n); } await say(pg, { [LIV]: 'off' });
    // Paused: one hour, by the time the pause began and not by the last report; without a time to go by, dark.
    for (const [n, min, on] of [['55 minutes ago', 55, 'true'], ['65 minutes ago', 65, ''], ['three days ago', 4320, '']]) { await say(pg, { [LIV]: 'off' }); q = await say(pg, { [LIV]: ['paused', {}, min] }); must('paused ' + n + ': ' + (on ? 'it glows' : 'dark'), q.on === on, q); }
    { const n = await apart(dark, await shot(pg)); must('and the picture is that of a television switched off', n < 400, n); }
    for (const v of ['playing', 'idle', 'on']) { q = await say(pg, { [LIV]: [v, {}, 4320] }); must(v + ' for three days: it still glows', q.on === 'true', q); }
    for (const [n, t] of [['no time', undefined], ['an empty time', ''], ['words for a time', 'a while ago'], ['a time still to come', new Date(NOON + 864e5).toISOString()]]) { await say(pg, { [LIV]: 'off' }); set(LIV, 'paused', {}, 30); S[LIV].last_changed = S[LIV].last_updated = t; q = await say(pg, {}); must('paused, with ' + n + ': dark', q.on === '', q); }
    await say(pg, { [LIV]: 'off' }); set(LIV, 'paused', {}, 4320); S[LIV].last_updated = S[LIV].last_reported = new Date(now() - 18e5).toISOString(); q = await say(pg, {}); must('paused for days, but it reported half an hour ago: dark', q.on === '', q);
    { await say(pg, { [LIV]: 'off' }); set(LIV, 'paused', {}, 58); q = await say(pg, {}); const f = q.drawn; start += 3 * 6e4; await pg.evaluate(() => { window.ahead += 3 * 6e4; }); const b = await say(pg, {}); must('the hour ends while the page is open: it goes dark, and that is drawn', q.on === 'true' && b.on === '' && b.drawn > f, [q, b]); }
    await say(pg, { [LIV]: 'off' });
    for (const n of ['2', '81', '82', '83', '7']) { q = await say(pg, { [PC[n]]: n === '7' ? 'idle' : 'on' }); must('computer ' + n + ' answers: only that one glows', q.on === n, q); q = await say(pg, { [PC[n]]: n === '7' ? 'off' : 'unavailable' }); must('computer ' + n + ' falls silent: dark again', q.on === '' && q.light === false, q); }
    q = await say(pg, { [VAC]: 'cleaning' }); await pg.waitForTimeout(700); { const b = await get(pg); must('reduced motion, cleaning: shown away from its dock, but nothing moves', q.sharky === 'ride' && b.x === q.x && b.beats === q.beats, [q, b]); }
    await pg.context().close();
    pg = await open(NOON); q = await say(pg, { [VAC]: 'docked' }); must('docked: at the dock with its light', q.sharky === 'dock' && q.light === true, q); const home = q; await settle(pg);
    // Inside, where no weather runs: the only place where a picture stands still by itself, so anything that asks for pictures shows.
    await pg.evaluate(() => window.hccHouse.walk.start()); await pg.waitForTimeout(700); await settle(pg); { const r = await quiet(pg); must('inside, docked, all dark: the picture stands', r.ok, r); }
    q = await say(pg, { [LIV]: ['paused', {}, 30], [PC[2]]: 'on', [PC[83]]: 'on' }); await settle(pg); { const r = await quiet(pg); must('lit screens (a paused television, two computers) ask for no pictures', q.on === 'true,2,83' && r.ok, [q, r]); }
    q = await say(pg, { [VAC]: 'cleaning' }); await slowly(pg, false); await wake(pg); { const a = await get(pg); await pg.waitForTimeout(2500); const b = await get(pg), d = Math.hypot(b.x - a.x, b.z - a.z); must('cleaning: it rides', a.sharky === 'ride' && d > .5 && b.beats > a.beats, [a, b]); }
    await rest(pg); await pg.waitForTimeout(400); { const a = await get(pg); await pg.waitForTimeout(1200); const b = await get(pg), r = { ok: a.beats === b.beats, a, b }; must('the page rests: the ride asks for no more pictures', r.ok && r.a.sharky === 'ride' && r.a.x === r.b.x, r); } await wake(pg);
    for (const v of ['returning', 'paused', 'idle', 'error']) { q = await say(pg, { [VAC]: v }); await pg.waitForTimeout(500); const b = await get(pg); must(v + ': it stands still by its dock', q.sharky === 'wait' && b.x === q.x && b.z === q.z && Math.hypot(b.x - home.x, b.z - home.z) < 2, [q, b]); }
    for (const v of ['unavailable', 'unknown', null]) { q = await say(pg, { [VAC]: v }); await settle(pg); const r = await quiet(pg); must((v || 'no reading') + ': at the dock, no light, no pictures', q.sharky === '' && q.light === false && q.x === home.x && q.z === home.z && r.ok, [q, r]); }
    // the same on a slow machine: inside nothing moves by itself, so it draws nothing, also after its 12 seconds between two pictures
    await slowly(pg, true); await wake(pg); await pg.waitForTimeout(12500); { await wake(pg); const a = await get(pg); await pg.waitForTimeout(1500); const b = await get(pg); must('a slow machine, inside: no pictures either', a.crawl && b.crawl && a.beats === b.beats, [a, b]); } await slowly(pg, false);
    { const bad = await pg.evaluate(() => { const h = window.hccHouse; if (!h.rideAt) return 'no ride'; const L = h.walk.solid(), out = []; for (let s = 0; s < 130; s += .2) { const p = h.rideAt(s); L.forEach((w) => { const u = w.v ? p.z : p.x, c = w.v ? p.x : p.z, d = Math.hypot(Math.max(w.a - u, 0, u - w.b), c - w.c); if (d < .6) out.push([p.x.toFixed(1), p.z.toFixed(1)]); }); } return out.slice(0, 6); }); must('its whole round keeps clear of the walls', Array.isArray(bad) && !bad.length, bad); }
    await pg.context().close();
    // A past day plays: midnight to midnight, made-up rows. The computers and the vacuum of today must not show in it.
    { const d = Date.UTC(2031, 6, 15, 5), h = 36e5; past = [[row(VAC, 'docked', {}, d), row(VAC, 'cleaning', {}, d + 6 * h), row(VAC, 'docked', {}, d + 7 * h), row(VAC, 'unavailable', {}, d + 10 * h)], [row(PC[2], 'off', {}, d), row(PC[2], 'on', {}, d + 6 * h), row(PC[2], 'off', {}, d + 9 * h)], [row(LIV, 'off', {}, d), row(LIV, 'playing', {}, d + 9 * h), row(LIV, 'off', {}, d + 10 * h), row(LIV, 'paused', {}, d + 11.5 * h)], [row(BED, 'paused', {}, d)], Array.from({ length: 30 }, (_, i) => row('sensor.my_weather_station_temperature', String(50 + i % 2), {}, d + i * 18e5))]; }
    pg = await open(NOON); await say(pg, { [PC[83]]: 'on', [VAC]: 'docked' }); await pg.evaluate(() => document.querySelector('.h3-play:not(.h3-in2)').click()); await pg.waitForSelector('.h3-past input'); await pg.waitForTimeout(1500);
    const to = async (min) => { await pg.evaluate((v) => { const s = document.querySelector('.h3-past input'); s.value = v; s.oninput(); }, min); await pg.waitForTimeout(500); return get(pg); };
    q = await to(390); must('6:30 of that day: the one recorded computer glows and the vacuum rides', q.on === '2' && q.sharky === 'ride', q);
    q = await to(570); must('9:30: the television glows, the computer is dark, the vacuum is docked', q.on === 'true' && q.sharky === 'dock', q);
    q = await to(660); must('11:00: all dark, the vacuum did not answer', q.on === '' && q.sharky === '' && q.light === false, q);
    // Paused at 11:30 of that day; the page is opened at 1 PM, so by the time of now the pause is too old. The other one was paused when the day began.
    q = await to(720); must('12:00: paused half an hour before the moment shown: it glows', q.on === 'true', q);
    q = await to(765); must('12:45: more than an hour by the moment shown: dark', q.on === '', q);
    q = await to(20); must('0:20: paused since before the day began, nobody knows how long: dark', q.on === '', q);
    await pg.evaluate(() => [...document.querySelectorAll('.h3-past button')].find((b) => b.textContent === 'Close').click()); await pg.waitForTimeout(1000); q = await get(pg); must('closed: the readings of now again', q.on === '83' && q.sharky === 'dock', q); await pg.context().close();
    must('nothing was sent', !sent.length, sent); must('no error on the page', !errs.length, errs);
  } finally { await browser.close(); }
  console.log(`\n${pass} pass, ${fails} fail`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
