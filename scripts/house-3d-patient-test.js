#!/usr/bin/env node
/* house-3d-patient-test.js: a computer that draws without a graphics chip (the kitchen PC, 12-27) can use the 3D house too.
   There one picture took 8 to 20 seconds and a finger was never followed. Now: small quick pictures while something moves, one fine
   picture in strips when it rests, and nothing at all is drawn while nothing changes.
   1. Such a computer is recognized; any other one keeps the usual way.
   2. The fine picture comes, is the same house as the usual picture, and then the page rests.
   3. A drag is followed, then a fine picture of the new view comes. A room, a walk inside, a past day and a lost picture work.
   4. New readings show: a lamp that goes on is in the fine picture.
   All values here are made up. Usage: node scripts/house-3d-patient-test.js [--root <worktree>] */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'); const at = process.argv.indexOf('--root'), REPO = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
(async () => {
  const browser = await chromium.launch(), eye = await browser.newPage(), errs = [], sent = [], S = {}; let past = [];
  const set = (id, state, attributes) => { const t = new Date(Date.now() - 108e5).toISOString(); S[id] = { entity_id: id, state, attributes: attributes || {}, last_changed: t, last_updated: t, last_reported: t }; };
  set('sun.sun', 'above_horizon', { elevation: 35, azimuth: 200 }); set('zone.home', 'zoning', { latitude: 40, longitude: -90 }); set('climate.hcc_thermostat', 'heat', { temperature: 60, hvac_action: 'idle' }); set('light.kitchen_dining_room_cans', 'off'); set('switch.bed_lamp_socket_1', 'off');
  async function open(cores, w, h) {
    const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w || 1000, height: h || 700 }, deviceScaleFactor: 1 });
    await c.route('**/*', (rt) => { const q = rt.request(), u = new URL(q.url()), json = (v) => rt.fulfill({ contentType: 'application/json', body: JSON.stringify(v) }); if (q.method() !== 'GET') { sent.push(u.pathname); return rt.abort(); } if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname === '/api/ha') return json(/^\/api\/history/.test(u.searchParams.get('path') || '') ? past : Object.values(S)); if (u.pathname.startsWith('/api/')) return json({});
      let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(REPO, p); return fs.existsSync(f) && fs.statSync(f).isFile() ? rt.fulfill({ contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : rt.fulfill({ status: 404, body: '' }); });
    await c.addInitScript((n) => { localStorage.setItem('ha_token', 'test-token'); Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => n }); }, cores);
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (/house model|life layer|GL_|WebGL: INVALID/.test(m.text()) && !/GPU stall/.test(m.text())) errs.push(m.text().slice(0, 200)); });
    await pg.goto('http://127.0.0.1:8799/docs/house-plan/?embed=1', { waitUntil: 'domcontentloaded' }); await until(pg, () => window.hccHouse && window.hccLive && window.hccLive.states() && window.hccHouse.frames > 0, 40000); return pg;
  }
  const until = (pg, f, ms, a) => pg.waitForFunction(f, a, { timeout: ms || 20000 }).then(() => true, () => false), st = (pg) => pg.evaluate(() => { const s = window.hccHouse.state(); return { soft: s.soft, fines: s.fines, coarse: s.quicks, frames: window.hccHouse.frames }; });
  const fineAfter = async (pg, n) => { const ok = await until(pg, (k) => window.hccHouse.state().fines > k, 60000, n); await pg.waitForTimeout(1600); return ok; };
  const shot = async (pg) => { await pg.addStyleTag({ content: '.h3-head,.h3-beat,.h3-tags,.h3-tag{visibility:hidden!important}' }); await pg.waitForTimeout(300); return (await pg.screenshot({ clip: { x: 150, y: 90, width: 700, height: 420 } })).toString('base64'); };
  // How far two pictures are apart: the mean step of a color (0 to 255), after making both ten times smaller, so edges do not count.
  const apart = (a, b) => eye.evaluate(async (q) => { const px = []; for (const s of q) { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width / 10; c.height = i.height / 10; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); px.push(g.getImageData(0, 0, c.width, c.height).data); } let n = 0, k = 0, most = 0; for (let i = 0; i < px[0].length; i++) if (i % 4 < 3) { const d = Math.abs(px[0][i] - px[1][i]); n += d; k++; most = Math.max(most, d); } return { mean: +(n / k).toFixed(2), most }; }, [a, b]);
  try {
    let pg = await open(12); let q = await st(pg); must('a computer with many cores keeps the usual way', !q.soft && !q.fines, q);
    await pg.evaluate(() => document.body.classList.add('still')); await until(pg, () => !window.hccHouse.state().moving, 9000); await pg.waitForTimeout(1500); const usual = await shot(pg); await pg.context().close();
    pg = await open(2); q = await st(pg); must('two cores and no graphics chip: recognized', q.soft === true, q); must('and the fine picture comes', await fineAfter(pg, 0), await st(pg));
    let z = await shot(pg), d = await apart(usual, z); must('it is the same house', d.mean < 6 && d.most < 90, d);
    { let a = await st(pg); for (let i = 0; i < 6; i++) { await pg.waitForTimeout(3500); const n = await st(pg), same = n.frames === a.frames && n.fines === a.fines && n.coarse === a.coarse; a = n; if (same) break; }   // the last change of the opening is owed a fine picture of its own; pictures without end still fail here
      await pg.waitForTimeout(5000); const b = await st(pg); must('then nothing is drawn while nothing changes', a.frames === b.frames && a.coarse === b.coarse && a.fines === b.fines, [a, b]); }
    q = await st(pg); await pg.mouse.move(500, 300); await pg.mouse.down(); for (let i = 1; i <= 12; i++) { await pg.mouse.move(500 + i * 14, 300 + i * 2); await pg.waitForTimeout(90); } let r = await st(pg); await pg.mouse.up(); must('a drag is followed while the finger is down', r.coarse - q.coarse >= 3 && r.fines === q.fines, [q, r]); must('and gets its fine picture', await fineAfter(pg, r.fines), await st(pg));
    d = await apart(z, await shot(pg)); must('of the turned house', d.mean > 3, d);
    q = await st(pg); await pg.evaluate(() => window.hccHouse.open('kitchen')); must('a room: fine picture', await fineAfter(pg, q.fines), await st(pg)); z = await shot(pg);
    q = await st(pg); set('light.kitchen_dining_room_cans', 'on', { brightness: 255 }); await pg.evaluate(() => window.hccLive.again()); must('a lamp goes on: a new fine picture', await fineAfter(pg, q.fines), await st(pg)); d = await apart(z, await shot(pg)); must('and it is brighter there', d.mean > 1, d);
    q = await st(pg); await pg.evaluate(() => document.querySelector('.h3-cv').getContext('webgl').getExtension('WEBGL_lose_context').loseContext()); await pg.waitForTimeout(400); const back = await until(pg, (n) => window.hccHouse.state().fines > n, 60000, q.fines); must('a lost picture comes back', back, await st(pg)); await pg.waitForTimeout(1500); d = await apart(z, await shot(pg)); must('and it is the house again', d.mean < 25, d);
    await pg.evaluate(() => window.hccHouse.open(null)); await pg.waitForTimeout(500); q = await st(pg); await pg.evaluate(() => [...document.querySelectorAll('.stage button')].find((b) => b.innerText.trim() === 'Walk inside').click()); must('walk inside: fine picture', await fineAfter(pg, q.fines), await st(pg)); z = await shot(pg); d = await apart(usual, z); must('from the inside', d.mean > 8, d);
    q = await st(pg); await pg.keyboard.press('ArrowUp'); await pg.waitForTimeout(700); must('a step inside: fine picture', await fineAfter(pg, q.fines), await st(pg)); await pg.context().close();
    { const t0 = Date.now() - 30 * 36e5, row = (id, s, k) => ({ entity_id: id, state: s, attributes: {}, last_changed: new Date(t0 + k * 36e5).toISOString(), last_updated: new Date(t0 + k * 36e5).toISOString() }); past = [[row('light.kitchen_dining_room_cans', 'off', 0), row('light.kitchen_dining_room_cans', 'on', 20)]]; }
    pg = await open(2); await fineAfter(pg, 0); q = await st(pg); await pg.evaluate(() => [...document.querySelectorAll('.h3-play')].find((b) => /Play the day/.test(b.innerText)).click()); await pg.waitForSelector('.h3-past input'); await pg.waitForTimeout(6000); r = await st(pg); must('Play the day: pictures follow', r.frames + r.coarse > q.frames + q.coarse, [q, r]);
    await pg.evaluate(() => [...document.querySelectorAll('.h3-past button')].find((b) => b.textContent === 'Close').click()); must('closed: the fine picture of now', await fineAfter(pg, (await st(pg)).fines), await st(pg));
    must('no error', !errs.length, errs.slice(0, 5)); must('nothing was sent', !sent.length, sent);
  } catch (e) { must('the test ran to its end', false, String(e).slice(0, 400)); }
  await browser.close(); console.log((fails ? 'FAILED ' : 'PASSED ') + pass + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
