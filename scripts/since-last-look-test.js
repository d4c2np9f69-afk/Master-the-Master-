#!/usr/bin/env node
// SINCE YOU LAST LOOKED (2026-12-25) - docs/house-plan/plan-out.js
// The house opens after a while: it flies to what really changed, from the records and nothing else.
//   Shown: a door that opened (and how often), the heat with its true length, rain in the gauge, a device that stopped.
//   Never shown: on a first visit, after a short break, when nothing changed, with reduced motion, without a login, and
//   nothing is made up from a sensor that was only gone. One tap ends it, nothing is ever sent, the last visit stays here.
// The house stands in the middle of the ocean. Usage: node scripts/since-last-look-test.js [--root <worktree>] [--shots <dir>]
const fs = require('fs'), path = require('path');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const HERE = path.join(__dirname, '..'), REPO = path.resolve(arg('--root') || HERE), SHOTS = arg('--shots');
const { chromium } = require(path.join(HERE, 'node_modules', 'playwright'));
const H = 36e5, now = Date.now(), iso = (ms) => new Date(ms).toISOString();
const DOOR = 'binary_sensor.front_door_contact', DECK = 'binary_sensor.back_deck_door_contact', AIR = 'climate.hcc_thermostat', RAIN = 'sensor.my_weather_station_precipitation_intensity', OUT = 'sensor.my_weather_station_temperature', LEAK = 'binary_sensor.kitchen_sink_leak_water_leak';
const row = (id, state, at, attrs) => ({ entity_id: id, state, attributes: attrs || {}, last_changed: iso(at), last_updated: iso(at), last_reported: iso(at) });
const heat = (act) => ({ hvac_action: act, temperature: 68, current_temperature: 68 });
const clock = (t) => new Date(t).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
function fromDisk(p) { p = decodeURIComponent(p); if (p.endsWith('/')) p += 'index.html'; const f = path.join(REPO, p); return !f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory() ? { status: 404, body: '' } : { status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) }; }
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), sent = [], errs = [], asked = [];
  let past = [], BAD = [];
  const live = () => [row('zone.home', '0', now, { latitude: 0, longitude: -30 }), row('sun.sun', 'above_horizon', now, { elevation: 30, azimuth: 180 }), row(DOOR, 'off', now), row(DECK, 'off', now), row('binary_sensor.garage_man_door_contact', 'off', now), row('binary_sensor.garage_door_down_contact', 'off', now), row('cover.garage_door', 'closed', now), row(LEAK, 'off', now), row(AIR, 'heat', now, heat('idle')), row(OUT, '33', now), row('sensor.my_weather_station_inside_temperature', '70', now), row(RAIN, '0', now)];
  // seen: hours since the last visit (null: never here). o.guest: no login. o.still: reduced motion.
  async function open(seen, o) {
    o = o || {}; asked.length = 0; const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 720 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: o.still ? 'reduce' : 'no-preference' });
    await ctx.route('**/*', (rt) => { const rq = rt.request(), u = new URL(rq.url()), q = u.searchParams.get('path') || ''; if (rq.method() !== 'GET') { sent.push(rq.method() + ' ' + u.pathname); return rt.abort(); } if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname === '/api/ha' && /^\/api\/history/.test(q)) { asked.push(q); return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(past) }); }
      if (u.pathname === '/api/ha') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(live()) });
      if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); return rt.fulfill(fromDisk(u.pathname)); });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (/house model|last looked/.test(m.text())) errs.push(m.text()); });
    await pg.addInitScript(([tok, t, bad]) => { if (tok) localStorage.setItem('ha_token', 'test-token'); if (t && !sessionStorage.once) { sessionStorage.once = 1; localStorage.setItem('hccHouseSeen', JSON.stringify({ t, bad })); } }, [!o.guest, seen == null ? 0 : Date.now() - seen * H, o.bad || BAD]);
    await pg.goto('http://127.0.0.1:8799/docs/house-plan/?embed=1', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => window.hccPlan && (window.hccHouse || document.readyState === 'complete'), null, { timeout: 20000 });
    return pg;
  }
  const st = (pg) => pg.evaluate(() => Object.assign(window.hccOut.state(), { head: [...document.querySelectorAll('.h3-head p')].map((p) => p.textContent), swing: window.hccHouse.state().swing, bar: (document.querySelector('.h3-past') || {}).innerText, barOn: !document.querySelector('.h3-past').hidden }));
  const began = (pg, ms) => pg.waitForFunction(() => window.hccOut.state().on, null, { timeout: ms || 9000 }).then(() => true, () => false);
  const shot = async (pg, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); } };

  try {
    let pg = await open(null);
    if (!(await pg.evaluate(() => !!window.hccOut))) { must('the page knows what changed since the last visit', false, 'no hccOut'); throw new Error('nothing more to test'); }
    past = [[row(DOOR, 'off', now - 30 * H), row(DOOR, 'on', now - 3 * H), row(DOOR, 'off', now - 3 * H + 6e4)]];
    must('a first visit: nothing is shown', !(await began(pg, 5000)) && !asked.length, asked);
    const kept = await pg.evaluate(() => JSON.parse(localStorage.getItem('hccHouseSeen'))); BAD = kept.bad;
    must('the visit is remembered on the device: a time and device numbers, nothing else', Math.abs(kept.t - Date.now()) < 60000 && Object.keys(kept).join() === 't,bad' && kept.bad.every((n) => typeof n === 'number'), kept); await pg.context().close();

    pg = await open(.3); must('back after 18 minutes: nothing is shown and nothing is asked', !(await began(pg, 5000)) && !asked.length, asked); await pg.context().close();
    past = [[row(DOOR, 'off', now - 5 * H)], [row(AIR, 'heat', now - 5 * H, heat('idle'))], [row(OUT, '41', now - 5 * H), row(OUT, '33', now - H)]];
    pg = await open(5); must('nothing changed but the temperature: nothing is shown', !(await began(pg, 5000)) && asked.length === 1, asked); await pg.context().close();
    past = [[row(DOOR, 'off', now - 5 * H), row(DOOR, 'unavailable', now - 4 * H), row(DOOR, 'off', now - 3 * H)], [row(DECK, 'on', now - 5 * H), row(DECK, 'unavailable', now - 4 * H), row(DECK, 'on', now - 3 * H)]];
    pg = await open(5); must('a sensor that was only gone, or a door that stood open all along, is not a door that opened', !(await began(pg, 5000)), await st(pg)); await pg.context().close();

    past = [[row(DOOR, 'off', now - 5 * H), row(DOOR, 'on', now - 3 * H), row(DOOR, 'off', now - 3 * H + 6e4), row(DOOR, 'on', now - 2 * H), row(DOOR, 'off', now - 2 * H + 6e4)],
      [row(AIR, 'heat', now - 5 * H, heat('idle')), row(AIR, 'heat', now - 4 * H, heat('heating')), row(AIR, 'heat', now - 3.5 * H, heat('idle')), row(AIR, 'heat', now - 1 * H, heat('heating')), row(AIR, 'heat', now - .75 * H, heat('idle'))],
      [row(DECK, 'off', now - 5 * H), row(DECK, 'on', now - 2.1 * H), row(DECK, 'off', now - 2.1 * H + 1e4)],
      [row(RAIN, '0', now - 5 * H), row(RAIN, '.2', now - 1.5 * H), row(RAIN, '0', now - 1.4 * H)], [row(OUT, '41', now - 5 * H), row(OUT, '33', now - H)]];
    pg = await open(5); must('back after five hours: it starts by itself', await began(pg), await st(pg)); let a = await st(pg);
    must('it tells four things: both doors, the heat, the rain', a.stops.length === 4 && /^Deck door opened, /.test(a.stops[1]) && /^Front door opened, twice, last /.test(a.stops[0]) && /^The heat ran, 45 min in all, twice, last at /.test(a.stops[2]) && /^It rained, by our own gauge/.test(a.stops[3]), a.stops);
    must('with the true time, not a made-up one', a.stops[0].includes(clock(now - 2 * H)) && a.stops[2].includes(clock(now - H)), a.stops);
    must('it says since when, and the temperature then and now', /^Since you last looked, /.test(a.since) && a.since.includes('outside 41° then, 33° now'), a.since);
    must('the door is shut before it opens', a.swing.front < .1, a.swing);
    await pg.waitForFunction(() => window.hccHouse.state().swing.front > .95, null, { timeout: 5000 }).catch(() => 0); a = await st(pg); await shot(pg, 'since-door');
    must('and then it opens, while the words name it', a.swing.front > .95 && a.head[0] === 'Front door opened', a);
    must('close to a door the words stand on a dark backing', await pg.evaluate(() => { const h = document.querySelector('.h3-head'); return h.classList.contains('over') && getComputedStyle(h).color === 'rgb(242, 246, 251)' && [...h.children].every((e) => e.offsetHeight > 0); }), 'plain');
    const open2 = await pg.evaluate(() => [...document.querySelectorAll('.h3-chip')].filter((c) => /door open/.test(c.getAttribute('aria-label'))).map((c) => c.dataset.room)); must('only the door that was open at that moment is called open (the deck door was shut six minutes before)', open2.join() === 'foyer' && a.swing.deck < .02, [open2, a.swing]);
    await pg.waitForFunction(() => window.hccOut.state().at === 2, null, { timeout: 9000 }).catch(() => 0); await pg.waitForTimeout(700); a = await st(pg); const air = await pg.evaluate(() => window.hccHouse.state().air); await shot(pg, 'since-heat'); must('the heat blows in the model while it is told, and the door is shut again', air === 'heat' && a.head[0] === 'The heat ran' && a.swing.front < .5, [air, a]);
    await pg.waitForFunction(() => window.hccOut.state().at === 3, null, { timeout: 6000 }).catch(() => 0); await pg.waitForTimeout(700); must('it rains in the model while the rain is told', (await pg.evaluate(() => window.hccHouse.state().weather.rain)) > 0, 'no rain'); const sky = await pg.evaluate(() => document.body.innerText); must('a rain of the past is not called rain of now', sky.includes(clock(now - 1.5 * H) + ': Rain, by our own gauge') && !/Raining now/.test(sky), sky.slice(0, 300)); await shot(pg, 'since-rain');
    await pg.waitForFunction(() => !window.hccOut.state().on, null, { timeout: 6000 }).catch(() => 0); await pg.waitForTimeout(1200); a = await st(pg);
    must('then the house of now is back, with its own readings', !a.on && !a.barOn && a.head[0] === '70° inside, 33° outside' && a.swing.front < .02 && !(await pg.evaluate(() => window.hccHouse.replay())), a);
    must('it is told once: the next round of readings starts nothing', !(await pg.evaluate(async () => { await window.hccLive.again(); await new Promise((r) => setTimeout(r, 3500)); return window.hccOut.state().on; })), 'again'); await pg.context().close();

    pg = await open(5); await began(pg); const b = await pg.evaluate(() => { const x = document.querySelector('.h3-past button'), r = x.getBoundingClientRect(); return { t: x.textContent, h: r.height, w: r.width, small: [...document.querySelectorAll('.h3-past *,.h3-head *')].some((e) => parseFloat(getComputedStyle(e).fontSize) < 11), wide: document.documentElement.scrollWidth }; });
    must('Skip is big enough to hit, no small words, nothing sticks out', b.t === 'Skip' && b.h >= 44 && b.w >= 44 && !b.small && b.wide <= 390, b);
    await pg.click('.h3-past button'); await pg.waitForTimeout(900); a = await st(pg); must('Skip ends it at once', !a.on && !a.barOn && /inside/.test(a.head[0]), a); await pg.context().close();
    pg = await open(5); await began(pg); await pg.touchscreen.tap(195, 400); await pg.waitForTimeout(900); must('a tap on the model ends it too', !(await st(pg)).on, 'still on'); await pg.context().close();

    pg = await open(5, { still: true }); must('reduced motion: it never starts', !(await began(pg, 5000)), 'started'); await pg.context().close();
    pg = await open(5, { guest: true }); must('without a login: nothing is shown, asked or remembered as a visit', !(await began(pg, 4000)) && !asked.length, asked); await pg.context().close();

    past = []; pg = await open(5, { bad: [] }); const got = await began(pg); a = await st(pg); must('a device that stopped since then is named, with the reading of now', BAD.length > 0 && got && a.stops.length >= 1 && a.stops.length <= 4, [BAD.length, a.stops]); await pg.context().close();
    pg = await open(24 * 20); await pg.waitForTimeout(3500); const from = Date.parse(((asked[0] || '').match(/period\/([^?]+)/) || [])[1]); must('after three weeks it asks for seven days, no more', Math.abs(Date.now() - from - 7 * 24 * H) < 60000, asked); await pg.context().close();
    must('nothing was ever sent', !sent.length, sent); must('no error on the page', !errs.length, errs);
  } catch (e) { fails++; console.log('FAIL ' + e.message); }
  await browser.close(); console.log(pass + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
