#!/usr/bin/env node
// fresh-eyes-test.js - small things a guest sees at once (2026-12-25). Each was on the page that day:
//   the photo's tiles grew when the numbers came in and slid up under your finger; the bills card stood alone against a picture, far
//   from the day, week and year; the same "as of" line under every tire; dates written 2026-01-15 and times with seconds; a long
//   private web address under "Beehive Online"; "Garage Door Down: CLOSED"; buttons of 27 to 39 px.
// The readings are invented (public repo). Nothing here reaches the house.
// Usage: node scripts/fresh-eyes-test.js [app folder]
const path = require('path');
const REPO = path.join(__dirname, '..'), ROOT = path.resolve(process.argv[2] || REPO);
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk } = require('./lib/disk-origin');
const now = Date.now(), ct = (h) => new Date(now - h * 3600000).toLocaleString('sv-SE', { timeZone: 'America/Chicago' });
const E = (id, state, a) => ({ entity_id: id, state: String(state), attributes: a || {}, last_changed: new Date(now).toISOString(), last_updated: new Date(now).toISOString() });
const M = (id, state, h) => E('sensor.gle_350_' + id, state, { timestamp: ct(h), retrievalstatus: 'VALID' });
const states = (oneTire) => [
  E('climate.hcc_thermostat', 'heat', { current_temperature: 70, temperature: 70, hvac_action: 'idle' }), E('sensor.my_weather_station_temperature', 50),
  M('odometer', 1000, 1), M('fuel_level', 50, 80), ...['front_left', 'front_right', 'rear_left'].map((k) => M('tire_pressure_' + k, 30, 80)), M('tire_pressure_rear_right', 30, oneTire),
  E('binary_sensor.garage_door_down_contact', 'off'), E('cover.garage_door', 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }),
  E('binary_sensor.garage_door_down', 'off', { device_class: 'door', friendly_name: 'Garage Door Down Door' })];
let fails = 0; const must = (n, ok, got) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); };
(async () => {
  const b = await chromium.launch();
  try {
    for (const [w, h] of [[390, 844], [1024, 768], [1536, 864]]) {
      let hold = true, tire = 80; const wait = [], errs = [];
      const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, timezoneId: 'America/Chicago' });
      await c.route('**/api/**', async (rt) => {
        const u = new URL(rt.request().url()), hp = u.searchParams.get('path') || '', send = (x) => rt.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
        if (hold) await new Promise((r) => wait.push(r));
        if (u.pathname === '/api/hours') return send({ lastSync: '2026-01-15T18:30:45Z', source: 'heartbeat', engine_running: false, hours: 10, hours_seconds: 36000, battery: 12, history: [{ date: '2026-01-15T18:30:45Z', hours_mow: 0.5, hours_end: 10 }] });
        return send(u.pathname === '/api/ha' ? (hp === '/api/states' ? states(tire) : hp === '/api/' ? { message: 'API running.' } : []) : {});
      });
      await serveFromDisk(c, ROOT); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
      await p.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); });
      await p.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200);
      const at = () => p.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; const g = document.getElementById('grdHeroReadout').getBoundingClientRect(); return [Math.round(g.top), Math.round(g.height)]; });
      const a = await at(); hold = false; wait.forEach((r) => r()); await p.waitForTimeout(3500);
      await p.evaluate(() => { document.querySelectorAll('#grdHeroReadout .fd-num').forEach((e, i) => { if (i % 2) e.textContent = '1 unit'; }); });
      const z = await at(); if (w > 767) must(w + ': the tiles stay where they are when the numbers come in', Math.abs(a[0] - z[0]) <= 1 && Math.abs(a[1] - z[1]) <= 1, [a, z]);

      const four = await p.evaluate(() => ['dayStory(0)', 'weekGo', 'yearOpen()', 'billsGo()'].map((k) => [...document.querySelectorAll('.fp-day')].find((x) => x.getAttribute('onclick').indexOf(k) >= 0)).filter(Boolean).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.bottom)]; }));
      const near = four.length >= 3 && Math.max(...four.map((r) => r[2])) - Math.min(...four.map((r) => r[1])) < (w < 768 ? 460 : w < 1200 ? 220 : 110);
      must(w + ': day, week, year and bills are one block', near, four);

      const car = async () => p.evaluate(async () => { haStatesInvalidate(); hccSection('car', document.getElementById('snav-car')); loadCar(); await new Promise((r) => setTimeout(r, 900));
        const see = (e) => e && e.getClientRects().length > 0; return { each: [...document.querySelectorAll('.car-tire .car-age')].filter(see).length, all: [...document.querySelectorAll('.car-tire-grid + .car-age-all')].filter(see).map((e) => e.textContent) }; });
      let r = await car(); must(w + ': four tires with one date say it once', r.each === 0 && r.all.length === 1 && /^All as of \w+ \d+ \(\d days ago\)$/.test(r.all[0]), r);
      tire = 200; r = await car(); must(w + ': four tires with different dates each keep their own', r.each === 4 && !r.all.length, r); tire = 80;

      r = await p.evaluate(async () => {
        const wait = (n) => new Promise((x) => setTimeout(x, n)); hccSection('yard', document.getElementById('snav-yard')); mowerSync(); await wait(900);
        S.log = [{ id: 'm', type: 'mow', date: '2026-01-15', hrs: 1, title: 'Test mow' }]; renderAll(); renderLog('ALL');
        const t = [...document.querySelectorAll('#section-yard, .content[id^="tab-"]')].map((e) => e.textContent).join(' '), iso = t.match(/\b20\d\d-\d\d-\d\d\b[^"]{0,20}/g) || [], sec = t.match(/\d{1,2}:\d\d:\d\d ?[AP]M/g) || [];
        return { iso: iso.slice(0, 4), sec: sec.slice(0, 4), log: document.querySelector('#logEntries .log-date').textContent, odd: typeof dayWords === 'undefined' ? [] : [dayWords('later'), dayWords(null), dayWords('2026-01-05'), stampWords('nonsense')] };
      }).catch((e) => ({ e: e.message.slice(0, 80) }));
      must(w + ': the mower pages write dates in words, without seconds', r.iso && !r.iso.length && !r.sec.length && /^Jan 15, 2026/.test(r.log), r);
      must(w + ': a date nobody can read is left as it was written', r.odd && r.odd.join('|') === 'later||Jan 5, 2026|\u2014', r.odd);

      r = await p.evaluate(() => { const v = document.getElementById('beehiveVersion'), out = [];
        beehiveOnline('https://example.invalid', { version: '1.0' }); out.push(v.textContent); beehiveOnline('http://192.0.2.1:8123', {}); out.push(v.textContent); beehiveOnline('https://example.invalid', {}); return out; });
      must(w + ': Beehive says how it is reached, never the address', /over the internet$/.test(r[0]) && /on the house network$/.test(r[1]) && !/https?:|invalid|192/.test(r.join(' ')), r);

      r = await p.evaluate(async () => { haStatesInvalidate(); hccSection('studio', document.getElementById('snav-studio')); loadStudio(); await new Promise((x) => setTimeout(x, 900)); return [...document.querySelectorAll('#studioDoorRows span')].map((e) => e.textContent); });
      must(w + ': the garage door and its sensor can be told apart', r.join('|') === 'Garage Door|Garage Door, its own sensor', r);

      r = []; for (const s of ['home', 'weather', 'yard', 'studio']) r.push(...await p.evaluate(async (s) => { hccSection(s, document.getElementById('snav-' + s)); await new Promise((x) => setTimeout(x, 400));
        return [...document.querySelectorAll('.sec-jump-btn,.hdr-btn,.mapadj-btn,.wx-layer,.wx-notif-btn,.btn-beehive,.icon-btn,.grd-light-toggle,.lux-refresh-btn,.lux-fan-btn,.lux-mode-btn,.lux-adj-btn,.util-banner-call')]
          .map((e) => [e, e.getBoundingClientRect()]).filter((x) => x[1].width && (x[1].height < 43.5 || x[1].width < 43.5)).map((x) => s + ' ' + x[0].className + ' ' + Math.round(x[1].width) + 'x' + Math.round(x[1].height)); }, s));
      must(w + ': the small buttons are 44 px', !r.length, r.slice(0, 6));
      must(w + ': nothing pushes the page sideways, no page errors', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1) && !errs.length, errs);
      await c.close();
    }
  } finally { await b.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
