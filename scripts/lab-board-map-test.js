#!/usr/bin/env node
// LAB GO-LIVE BOARD ON THE HOUSE MAP (#300, 2026-12-10) - loads the real plan page in Chromium,
// answers /api/ha from a fixture, and reads what device 87's status light says.
//   PASS board (0 FAIL, fresh)        -> green, shows the count
//   a FAIL on the board               -> red, names the failing row
//   board not checked for 2 h         -> amber (a frozen PASS count must not read as live)
//   board unavailable                 -> amber, "no reading"
//   Acer off                          -> black (off), never red
// Usage: node scripts/lab-board-map-test.js
const fs = require('fs'), path = require('path'), http = require('http');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const now = Date.now(), iso = (ms) => new Date(ms).toISOString();
const E = (id, state, attrs) => ({ entity_id: id, state, attributes: attrs || {}, last_changed: iso(now), last_updated: iso(now) });
function states(o) {
  return [
    E('binary_sensor.hcc_machines_acer_laptop_online', o.acerOff ? 'off' : 'on'),
    E('sensor.hcc_studio_studio_driver_heartbeat', iso(now - 2 * 60000)),
    E('sensor.hcc_studio_bench_meter_status', 'ok'),
    E('binary_sensor.hcc_studio_obs_control_channel', 'on'),
    o.boardDead ? E('sensor.hcc_studio_lab_ready', 'unavailable') :
      E('sensor.hcc_studio_lab_ready', o.fail ? '10 of 15' : '11 of 15', {
        pass: o.fail ? 10 : 11, fail: o.fail ? 1 : 0, wait: 4,
        failing: o.fail ? ['12 OBS websocket: no answer on 4455'] : [],
        checked: iso(now - (o.stale ? 120 : 5) * 60000) }),
  ];
}
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(REPO, p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };
async function judge87(browser, port, st) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.route('**/api/**', (rt) => {
    const u = new URL(rt.request().url());
    if (u.pathname === '/api/ha') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(st) });
    return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); });
  await pg.goto(`http://127.0.0.1:${port}/docs/house-plan/`, { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.hccLive && window.hccLive.level(87), null, { timeout: 15000 });
  const out = await pg.evaluate(() => ({ lvl: window.hccLive.level(87), text: window.hccLive.detail(87).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }));
  await ctx.close(); out.errs = errs; return out;
}
(async () => {
  await new Promise((res) => srv.listen(0, '127.0.0.1', res));
  const port = srv.address().port, browser = await chromium.launch();
  try {
    const ok = await judge87(browser, port, states({}));
    must('board 11/15, 0 FAIL, fresh -> green with the count', ok.lvl === 'ok' && /Go-live board: 11 of 15 pass, 0 FAIL, 4 waiting/.test(ok.text), ok);
    const f = await judge87(browser, port, states({ fail: true }));
    must('a FAIL on the board -> red, names the row', f.lvl === 'down' && /FAIL: 12 OBS websocket/.test(f.text), f);
    const s = await judge87(browser, port, states({ stale: true }));
    must('board 2 h old -> amber, says when', s.lvl === 'warn' && /Board last checked 2\.0 h ago/.test(s.text), s);
    const d = await judge87(browser, port, states({ boardDead: true }));
    must('board unavailable -> amber, "no reading"', d.lvl === 'warn' && /Go-live board: no reading/.test(d.text), d);
    const a = await judge87(browser, port, states({ acerOff: true, fail: true }));
    must('Acer off -> black (off), never red', a.lvl === 'off', a);
    must('no page errors', [ok, f, s, d, a].every((x) => x.errs.length === 0), [ok, f, s, d, a].map((x) => x.errs));
  } finally { await browser.close(); srv.close(); }
  console.log(fails ? `\n${fails} LAB BOARD MAP CHECK(S) FAILED` : '\nALL LAB BOARD MAP CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
