/* house-hidden-test.js: the house map stays in the page behind another tab of the app. There it must draw nothing and build nothing, and it must come back
   whole. (26 Dec 2026: the lot coming in queued 55 pictures behind another tab, and a screen without a graphics chip was then busy for half a minute.)
   All values here are made up. Usage: node scripts/house-hidden-test.js [--root <worktree>] */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'); const at = process.argv.indexOf('--root'), REPO = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
(async () => {
  const browser = await chromium.launch(), errs = [], sent = [], t = new Date().toISOString(), E = (id, state, attributes) => ({ entity_id: id, state, attributes: attributes || {}, last_changed: t, last_updated: t, last_reported: t });
  const S = [E('sun.sun', 'above_horizon', { elevation: 40, azimuth: 180 }), E('climate.hcc_thermostat', 'heat', { temperature: 70, current_temperature: 68, hvac_action: 'heating' }), E('switch.mini_smart_socket11_2_socket_1', 'on')];
  const APP = '<!doctype html><body style="margin:0"><div id="tab"><iframe id="f" src="/docs/house-plan/?embed=1" style="border:0;width:100%;height:520px;display:block"></iframe></div>';
  async function open() {
    const c = await browser.newContext({ viewport: { width: 800, height: 540 }, serviceWorkers: 'block' }); c.setDefaultTimeout(60000);
    await c.route('**/*', (rt) => { const r = rt.request(), u = new URL(r.url()); if (r.method() !== 'GET') { sent.push(r.url()); return rt.abort(); } if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname === '/app') return rt.fulfill({ contentType: 'text/html', body: APP });
      if (u.pathname.startsWith('/api/')) return rt.fulfill({ contentType: 'application/json', body: JSON.stringify(u.pathname === '/api/ha' ? (/history/.test(u.search) ? [] : S) : {}) });
      let f = path.join(REPO, decodeURIComponent(u.pathname)); if (u.pathname.endsWith('/')) f = path.join(f, 'index.html'); return fs.existsSync(f) ? rt.fulfill({ contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : rt.fulfill({ status: 404, body: '' }); });
    await c.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); window.__clears = 0; const g = WebGLRenderingContext.prototype, o = g.clear; g.clear = function () { window.__clears++; return o.apply(this, arguments); }; });
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(String(e))); await pg.goto('http://127.0.0.1:8799/app', { waitUntil: 'domcontentloaded' }); return pg;
  }
  const house = (pg) => pg.evaluate(() => { const w = document.getElementById('f').contentWindow, s = w.hccHouse && w.hccHouse.state(), r = w.hccHouse && w.hccHouse.replay(); return { drawn: w.__clears, lot: s && s.lot, play: r && r.on, wait: w.document.body.classList.contains('h3-wait') }; });
  const show = (pg, on) => pg.evaluate((v) => { document.getElementById('tab').style.display = v ? '' : 'none'; }, on), until = (pg, f, ms) => pg.waitForFunction(f, null, { timeout: ms || 40000 }).then(() => true, () => false);
  const first = (pg) => until(pg, () => { const w = document.getElementById('f').contentWindow; return !!(w.hccHouse && w.hccHouse.frames > 0); }), whole = (pg) => until(pg, () => { const h = document.getElementById('f').contentWindow.hccHouse; return !!h && h.state().lot === 1; });
  const quiet = async (pg, n) => { await pg.waitForTimeout(250); const a = await house(pg); await pg.waitForTimeout(3000); const b = await house(pg); must(n + ': nothing is drawn behind another tab', b.drawn === a.drawn, { before: a, after: b }); return b; };
  try {
    let pg = await open(); must('the first picture comes', await first(pg)); await show(pg, false); const a = await quiet(pg, 'left right after the first picture'); must('nothing is built there either', a.lot === 0, a);
    await show(pg, true); must('back again: the lot comes in', await whole(pg), await house(pg)); await pg.waitForTimeout(400); const b = await house(pg); must('and the house is drawn', b.drawn > a.drawn && !b.wait, { a, b });
    await show(pg, false); const c = await quiet(pg, 'left with the fan running'); await show(pg, true); await pg.waitForTimeout(1500); const d = await house(pg); must('back again: it moves on', d.drawn > c.drawn + 2, { c, d });
    await pg.context().close();
    const p2 = await open(); await show(p2, false); await p2.waitForTimeout(2500); const e = await house(p2); must('left before the first picture: none is drawn', e.drawn === 0, e); await show(p2, true); must('back again: it comes', await first(p2) && await whole(p2), await house(p2)); await p2.waitForTimeout(400); must('and the line about building is gone', !(await house(p2)).wait);
    await p2.context().close(); must('nothing was sent', !sent.length, sent); must('no error on the page', !errs.length, errs);
  } finally { await browser.close(); }
  console.log(`\n${pass} pass, ${fails} fail`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
