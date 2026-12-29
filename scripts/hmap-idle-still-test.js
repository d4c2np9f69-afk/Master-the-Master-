#!/usr/bin/env node
// HOUSE MAP - HOLD STILL WHEN NOBODY IS TOUCHING IT (2026-12-18)
// Jeff 7:3x AM: the Acer "is so slow ... the mouse is dragging and barely works on the screen I'm casting
// to". He suspected Homebox. Measured instead: Edge's own Browser Task Manager on the Acer (12-18 7:42)
// = tab "Home Command Center" (loewenhome.com HMAP) 111 % CPU, Kroger 4.5 %, Walmart 2.0 %, Homebox not
// listed (homebox.exe + its door process ~30 MB, ~0 % CPU). The map ran ~70 endless animations - every
// lamp's BLURRED halo breathing, fans, TV flicker, pools - on a 2-core i3 under the dash brightness filter.
// Fix: 60 s after the last touch / move / wheel / key, decorative motion pauses; alert motion
// (amber/red/alarm lamps, the down ring, amber/red status chips, an open door) keeps running.
// 12-18 8:5x: the SVG <animateMotion> mesh packets are paused too (svg.pauseAnimations) - CSS cannot.
// Fails on the pre-fix page (decoration never stops) and on a fix that also froze the alerts.
// Usage: node scripts/hmap-idle-still-test.js
const fs = require('fs'), path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const now = Date.now(), iso = (ms) => new Date(ms).toISOString();
const E = (id, state, attrs) => ({ entity_id: id, state, attributes: attrs || {}, last_changed: iso(now), last_updated: iso(now), last_reported: iso(now) });
const STATES = [
  E('binary_sensor.hcc_machines_beast_online', 'unavailable'),          // a DOWN lamp: must keep blinking
  E('binary_sensor.hcc_machines_kitchenpc_online', 'on'),               // ok lamps: decoration
  E('binary_sensor.hcc_machines_acer_laptop_online', 'on'),
  E('binary_sensor.remote_ui', 'on'),
  E('light.livingroom_cans', 'on', { brightness: 200 }),
  E('climate.hcc_thermostat', 'heat', { hvac_action: 'heating', current_temperature: 66, temperature: 68 }),   // the air in the ducts is the only SVG motion left: no packets run along the network lines since v208, no reading says they do
  E('sensor.my_weather_station_inside_temperature', '70', { unit_of_measurement: '°F' }),
  E('sensor.my_weather_station_temperature', '48', { unit_of_measurement: '°F' }),
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
function fromDisk(pathname) {   // served from disk through the route - no socket (see map-live-test.js 12-12)
  let p = decodeURIComponent(pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(REPO, p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return { status: 404, body: '' };
  return { status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) };
}
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };
const COUNT = () => {
  const ALERT = '.down-ring,.cl-s.warn,.cl-s.bad,.door-open,.live.bad .led,.live.alarm .led,.live.warn .led';
  const svg = document.getElementById('plan');
  const r = { smil: svg.querySelectorAll('animate,animateMotion,animateTransform').length, smilPaused: svg.animationsPaused(), decoRun: 0, decoAll: 0, alertRun: 0, alertAll: 0, still: document.body.classList.contains('still') };
  document.getAnimations().forEach((a) => {
    const t = a.effect && a.effect.target; if (!t || !t.closest) return;
    const alert = !!t.closest('.lamp.lv-warn,.lamp.lv-down,.lamp.lv-alarm') || t.matches(ALERT);
    const run = a.playState === 'running';
    if (alert) { r.alertAll++; if (run) r.alertRun++; } else { r.decoAll++; if (run) r.decoRun++; }
  });
  return r;
};
(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1536, height: 864 } });
    await ctx.route('**/*', (rt) => {
      const rq = rt.request(), u = new URL(rq.url());
      if (u.hostname !== '127.0.0.1') return rt.abort();             // nothing leaves this machine
      if (rq.method() !== 'GET') return rt.abort();                   // nothing is ever commanded
      if (u.pathname === '/api/ha') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(STATES) });
      if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return rt.fulfill(fromDisk(u.pathname));
    });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
    await pg.clock.install();
    await pg.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); localStorage.setItem('hccPlanView', 'blueprint'); });   // this test is about the blueprint; the model has house-3d-test.js
    await pg.goto('http://127.0.0.1:8799/docs/house-plan/?embed=1', { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => document.querySelector('#L-lamps .lamp.lv-down') && document.querySelector('#L-lamps .lamp.lv-ok'), null, { timeout: 15000 });
    const a = await pg.evaluate(COUNT);
    must('fresh page: decoration is moving (ok lamps breathe)', a.decoRun > 0 && !a.still, a);
    must('fresh page: the DOWN lamp blinks', a.alertRun > 0, a);
    await pg.clock.runFor(61000);
    const b = await pg.evaluate(COUNT);
    must('61 s untouched: page is marked still', b.still, b);
    must('61 s untouched: NO decorative animation is running (this is the CPU fix)', b.decoAll > 0 && b.decoRun === 0, b);
    must('61 s untouched: the DOWN lamp still blinks (alerts never freeze)', b.alertRun > 0 && b.alertRun === b.alertAll, b);
    must('fresh page: the SVG motion is running (air in the ducts, SMIL <animateMotion>)', a.smil > 0 && !a.smilPaused, a);
    const svgT = () => pg.evaluate(() => document.getElementById('plan').getCurrentTime());
    const t1 = await svgT(); await pg.waitForTimeout(400); const t2 = await svgT();
    must('61 s untouched: the SVG clock is STOPPED - CSS cannot pause SMIL; with it running the Acer tab sat at 59 % (12-18 8:5x)', b.smilPaused && t2 === t1, { smilPaused: b.smilPaused, t1, t2 });
    await pg.mouse.move(700, 450); await pg.mouse.move(720, 470);
    const c = await pg.evaluate(COUNT);
    must('a mouse move wakes it: decoration AND the SVG packets moving again', !c.still && c.decoRun > 0 && !c.smilPaused, c);
    await pg.clock.runFor(59000);
    const d = await pg.evaluate(COUNT);
    must('59 s after the move: still moving (timer restarts on each touch)', !d.still && d.decoRun > 0, d);
    must('no page errors', errs.length === 0, errs);
    await ctx.close();
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();
