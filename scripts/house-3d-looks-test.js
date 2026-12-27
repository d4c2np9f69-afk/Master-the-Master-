#!/usr/bin/env node
/* house-3d-looks-test.js: faults once seen in pictures of the 3D house must not come back.
   1. Inside, the shade that furniture throws on the floor is not painted on the ceiling above it as well.
   2. No dark line where the living room floor meets the hall.
   3. Inside, the head of a window is painted wood, not a line of brick.
   All values here are made up. Usage: node scripts/house-3d-looks-test.js [--root <worktree>] */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'); const at = process.argv.indexOf('--root'), REPO = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const NOON = Date.UTC(2031, 6, 15, 18, 0, 10), CLIMATE = 'climate.hcc_thermostat';   // 1:00 PM Central, a made-up day
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
(async () => {
  const browser = await chromium.launch(), eye = await browser.newPage(), errs = [], sent = []; let S, at0, start, past = [];
  const now = () => start + Date.now() - at0, row = (id, state, attributes, t) => { t = new Date(t).toISOString(); return { entity_id: id, state, attributes: attributes || {}, last_changed: t, last_updated: t, last_reported: t }; };
  const set = (id, state, attributes) => { if (state === null) delete S[id]; else S[id] = row(id, state, attributes, now()); };
  async function open(clock, o) {
    start = clock; at0 = Date.now(); S = {}; set('sun.sun', 'above_horizon', { elevation: 35, azimuth: 200 }); set('zone.home', 'zoning', { latitude: 40, longitude: -90 }); set(CLIMATE, 'heat', { temperature: 60, hvac_action: 'idle' });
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
  // Stand at one place inside, look at another, and read the middle of the picture: brightness by row and by point, and how red.
  const at3 = async (pg, from, to, f, clip) => { await pg.evaluate((q) => { const h = window.hccHouse, w = h.walk; if (!w.v0) { w.v0 = w.view; } w.view = () => Object.assign(w.v0(), { eye: q.from, x: q.from[0], z: q.from[2], yaw: Math.atan2(q.from[0] - q.to[0], q.from[2] - q.to[2]), pitch: Math.atan2(q.from[1] - q.to[1], Math.hypot(q.from[0] - q.to[0], q.from[2] - q.to[2])), f: q.f }); }, { from, to, f }); await pg.mouse.move(200, 400); await pg.mouse.down(); await pg.mouse.move(260, 400, { steps: 6 }); await pg.mouse.up(); await pg.waitForTimeout(700);
    const png = (await pg.screenshot({ clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } })).toString('base64');
    return eye.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, all = [], rows = []; let red = 0;
      for (let y = 0; y < c.height; y++) { let sum = 0; for (let x = 0; x < c.width; x++) { const k = (y * c.width + x) * 4, l = (d[k] + d[k + 1] + d[k + 2]) / 3; all.push(l); sum += l; if (d[k] - d[k + 2] > 60 && d[k] - d[k + 1] > 45) red++; } rows.push(sum / c.width); }
      let dip = 0; for (let y = 5; y < rows.length - 5; y++) dip = Math.max(dip, Math.min(rows[y - 5], rows[y + 5]) - rows[y]); all.sort((a, b) => a - b); return { dark: Math.round(all[Math.floor(all.length * .03)]), mid: Math.round(all[all.length >> 1]), dip: +dip.toFixed(1), red: red / all.length }; }, png); };
  try {
    const pg = await open(NOON, { reducedMotion: 'reduce' }); await pg.addStyleTag({ content: '.h3-head,.h3-beat,.h3-tags,.h3-tag{visibility:hidden!important}' });
    await pg.evaluate(() => window.hccHouse.walk.start()); await pg.waitForTimeout(700); let q;
    q = await at3(pg, [30, 5.3, 9], [20, 7.5, 3], .6, [8, 310, 55, 85]); process.env.V && console.log(q); must('the bedroom ceiling is clean', q.mid > 120 && q.mid - q.dark < 5, q);
    q = await at3(pg, [36, 4, 16.5], [36, 0, 15], .6, [60, 300, 270, 300]); must('no dark line in the living room floor', q.mid > 150 && q.dip < 3, q);
    // Left of this the bay's own bricks stand outside the window, where they belong.
    q = await at3(pg, [21.5, 5.3, 32], [22.6, 6.8, 32.05], .6, [180, 300, 150, 300]); must('no brick at the head of the kitchen window', q.red < .02, q);
    must('nothing was sent', !sent.length, sent); must('no error on the page', !errs.length, errs);
  } finally { await browser.close(); }
  console.log(`\n${pass} pass, ${fails} fail`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
