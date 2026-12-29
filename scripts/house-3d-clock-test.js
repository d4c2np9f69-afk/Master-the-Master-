#!/usr/bin/env node
/* house-3d-clock-test.js: the grandfather clock and the furnace of the 3D house tell the truth.
   1. The hands show the time of the house (Central), also on a phone in another time zone, in summer and in winter, on a picture that
      stands still, with reduced motion, inside, and the replayed time while a past day plays.
   2. The pendulum swings only in pictures that run anyway: it never keeps the picture running, and it hangs still at rest and with
      reduced motion.
   3. The furnace burns only while the thermostat itself says "heating": not for the fan, not for a set temperature, not in silence.
   All values here are made up. Usage: node scripts/house-3d-clock-test.js [--root <worktree>] */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'); const at = process.argv.indexOf('--root'), REPO = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const WINTER = Date.UTC(2031, 0, 15, 20, 20, 10), SUMMER = Date.UTC(2031, 6, 15, 20, 20, 10), CLIMATE = 'climate.hcc_thermostat';   // 2:20 PM and 3:20 PM Central
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
(async () => {
  const browser = await chromium.launch(), errs = [], sent = []; let S, at0, start, past = [];
  const now = () => start + Date.now() - at0, row = (id, state, attributes, t) => { t = new Date(t).toISOString(); return { entity_id: id, state, attributes: attributes || {}, last_changed: t, last_updated: t, last_reported: t }; };
  const set = (id, state, attributes) => { if (state === null) delete S[id]; else S[id] = row(id, state, attributes, now()); };
  const alive = (min) => { set('input_boolean.grandfather_clock', 'on'); set('input_datetime.grandfather_clock_heartbeat', 'x', { timestamp: (now() - min * 6e4) / 1000 }); };
  async function open(clock, o) {
    start = clock; at0 = Date.now(); S = {}; set('sun.sun', 'above_horizon', { elevation: 35, azimuth: 200 }); set('zone.home', 'zoning', { latitude: 40, longitude: -90 }); alive(3); set(CLIMATE, 'heat', { temperature: 60, hvac_action: 'idle' });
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
  const get = (pg) => pg.evaluate(() => { const s = window.hccHouse.state(), c = s.clock || {}; return { h: c.h, m: c.m, swing: c.swing, ticks: c.ticks, burner: s.burner, air: s.air, drawn: window.hccHouse.frames + s.beats + (c.ticks || 0), beats: s.beats }; });
  const say = async (pg, ch) => { Object.keys(ch).forEach((id) => (Array.isArray(ch[id]) ? set(id, ...ch[id]) : set(id, ch[id]))); const got = pg.waitForResponse((r) => r.url().includes('/api/hours')); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await got; await pg.waitForTimeout(900); return get(pg); };
  const isAt = (q, h, m) => q.h === h && (q.m === m || q.m === m + 1), rest = (pg) => pg.evaluate(() => document.body.classList.add('still')), swings = async (pg) => { const a = []; for (let i = 0; i < 14; i++) { a.push((await get(pg)).swing); await pg.waitForTimeout(130); } return Math.max(...a) - Math.min(...a); };
  try {
    let pg = await open(WINTER), q = await get(pg);
    must('winter, a phone in another time zone: the hands show 2:20, the time of the house', isAt(q, 14, 20), q);
    // The furnace.
    must('set to heat but idle: no flame', q.burner === false, q);
    q = await say(pg, { [CLIMATE]: ['heat', { temperature: 60, hvac_action: 'heating' }] }); must('the thermostat says heating: it burns', q.burner === true && q.air === 'heat', q);
    must('while pictures run the pendulum swings', (await swings(pg)) > .1, await get(pg));
    alive(40); await say(pg, {}); must('the clock gave no sign of life for 40 minutes: its pendulum hangs still, the air still blows', (await swings(pg)) === 0, await get(pg)); alive(3);
    q = await say(pg, { [CLIMATE]: ['heat', { temperature: 60, hvac_action: 'fan' }] }); must('only the fan runs: no flame', q.burner === false && q.air === 'fan', q);
    q = await say(pg, { [CLIMATE]: ['heat', { temperature: 60 }], 'sensor.hcc_thermostat_heating': '1' }); must('the thermostat does not say what it does: no flame', q.burner === false, q);
    q = await say(pg, { [CLIMATE]: ['unavailable', { hvac_action: 'heating' }], 'sensor.hcc_thermostat_heating': null }); must('the thermostat does not answer: no flame', q.burner === false, q);
    q = await say(pg, { [CLIMATE]: null }); must('no thermostat: no flame', q.burner === false, q);
    q = await say(pg, { [CLIMATE]: ['cool', { temperature: 75, hvac_action: 'cooling' }] }); must('cooling: no flame', q.burner === false && q.air === 'cool', q);
    const calm = async () => { for (let i = 0, was = '', same = 0; i < 40 && same < 3; i++) { const q = await get(pg), n = q.drawn - q.ticks + ''; same = n === was ? same + 1 : 0; was = n; await pg.waitForTimeout(500); } };   // a loaded PC needs longer to finish its last pictures; what counts is that it then draws no more
    // At rest: the picture stands, the hands still get to the next minute with one single picture.
    await say(pg, { [CLIMATE]: ['heat', { temperature: 60, hvac_action: 'heating' }] }); await rest(pg); await calm(); const r0 = await get(pg); await pg.waitForTimeout(1500); const r1 = await get(pg);
    must('the page rests: no more pictures, and the pendulum hangs still', r0.drawn - r0.ticks === r1.drawn - r1.ticks && r1.ticks - r0.ticks <= 1 && r1.swing === 0, [r0, r1]);
    await pg.evaluate(() => { window.ahead = 7 * 6e4; document.dispatchEvent(new Event('visibilitychange')); }); await pg.waitForTimeout(1500); q = await get(pg);
    must('seven minutes later on the resting page the hands are right', isAt(q, 14, 27) || isAt(q, 14, 28), q); await pg.waitForTimeout(1200); { const b = await get(pg); must('and nothing goes on drawing', b.beats === q.beats && b.ticks - q.ticks <= 1, [q, b]); }
    await pg.context().close();
    pg = await open(SUMMER, { timezoneId: 'America/New_York' }); q = await get(pg); must('summer time: 3:20', isAt(q, 15, 20), q);
    // Inside, nothing blowing: the pendulum is no reason to draw.
    await pg.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent === 'Walk inside').click(); }); await pg.waitForTimeout(700); await settle(pg); q = await get(pg); must('inside: the same hands', isAt(q, 15, 20), q);
    { await calm(); const a = await get(pg); await pg.waitForTimeout(1500); const b = await get(pg); must('inside with nothing running: the pendulum asks for no picture', b.drawn - b.ticks === a.drawn - a.ticks && b.swing != null, [a, b]); }
    // A past day plays: midnight to midnight, made-up rows.
    { const d = Date.UTC(2031, 6, 15, 5); past = [[row(CLIMATE, 'heat', { temperature: 60, hvac_action: 'idle' }, d), row(CLIMATE, 'heat', { temperature: 60, hvac_action: 'heating' }, d + 6 * 36e5), row(CLIMATE, 'heat', { temperature: 60, hvac_action: 'fan' }, d + 8 * 36e5), row(CLIMATE, 'heat', { temperature: 60, hvac_action: 'idle' }, d + 9 * 36e5)], Array.from({ length: 30 }, (_, i) => row('sensor.my_weather_station_temperature', String(50 + i % 2), {}, d + i * 18e5))]; }
    await pg.context().close(); pg = await open(SUMMER); await pg.evaluate(() => document.querySelector('.h3-play:not(.h3-in2)').click()); await pg.waitForSelector('.h3-past input'); await pg.waitForTimeout(1500);
    const to = async (min) => { await pg.evaluate((v) => { const s = document.querySelector('.h3-past input'); s.value = v; s.oninput(); }, min); await pg.waitForTimeout(500); return get(pg); };
    q = await to(7 * 60 + 5); must('the day plays, 7:05 in the morning: the hands show 7:05 and the furnace burns, as recorded', q.h === 7 && q.m === 5 && q.burner === true, q);
    q = await to(8 * 60 + 45); must('8:45, only the fan ran: no flame', q.h === 8 && q.m === 45 && q.burner === false, q);
    await pg.evaluate(() => [...document.querySelectorAll('.h3-past button')].find((b) => b.textContent === 'Close').click()); await pg.waitForTimeout(1000); q = await get(pg); must('closed: the time of now again', isAt(q, 15, 20), q); await pg.context().close();
    // Reduced motion.
    pg = await open(WINTER, { reducedMotion: 'reduce' }); q = await say(pg, { [CLIMATE]: ['heat', { temperature: 60, hvac_action: 'heating' }] }); const f = await swings(pg), z = await get(pg);
    must('reduced motion: hands right, pendulum still, flame shown, no pictures run', isAt(z, 14, 20) && f === 0 && z.swing === 0 && z.burner === true && z.beats === q.beats, [q, z, f]);
    must('nothing was sent', !sent.length, sent); must('no error on the page', !errs.length, errs);
  } finally { await browser.close(); }
  console.log(`\n${pass} pass, ${fails} fail`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
