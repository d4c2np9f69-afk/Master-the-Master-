#!/usr/bin/env node
// every-word-contrast-test.js - every word on every tab stands out from what is behind it (2026-12-23).
//
// contrast-check.js only opens YARD and forgives a list of old faults, so WEATHER had light blue on pale blue and
// the CAR and UPGRADES pages their own cases, and nothing said so. This opens every tab and every pop-up, in light
// and in dark, on a day when all is well, on a day when nothing is, and signed out with nothing answering, and holds every word to 4.5:1 (3:1 for big
// type). There is no list of exceptions: a new color that is too pale fails here.
//
// Left out on purpose: words on a photo (lib/contrast.js cannot see what the photo looks like under them; the photo
// tests hold those) and the camera part (its layout is frozen).
//
// The page comes from disk and the house is made up; nothing reaches the live site.
// Usage: node scripts/every-word-contrast-test.js [--root <dir>] [--only weather]
const path = require('path');
const { chromium } = require('playwright');
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
const { audit } = require('./lib/contrast');
const TABS = require('./lib/all-tabs');

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const ROOT = path.resolve(arg('--root') || path.join(__dirname, '..')), ONLY = arg('--only');
const SKIP = '#blinkCamerasGrid,[class*="cam-"],[id*="cam-"],[id^="cam"],[class*="ai-label"],[class*="ai-time"]';
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (got ? '  -> ' + got : '')); } };

// ---- a made-up house, on a good day and on a bad one
const now = new Date().toISOString(), old = new Date(Date.now() - 3 * 864e5).toISOString();
const house = (bad) => {
  const thing = (entity_id, state, attributes) => ({ entity_id, state, attributes: attributes || {}, last_changed: bad ? old : now, last_updated: bad ? old : now, last_reported: bad ? old : now });
  return [
    ...['Hall', 'Kitchen', 'Bedroom'].map((r, i) => thing(`binary_sensor.test_${r}_smoke_alarm`.toLowerCase(), bad ? ['on', 'unavailable', 'unknown'][i] : 'off', { device_class: 'smoke', friendly_name: r + ' Smoke' })),
    ...['Front', 'Back', 'Side'].map((r, i) => thing(`binary_sensor.test_${r}_door`.toLowerCase(), bad ? ['on', 'unavailable', 'off'][i] : 'off', { device_class: 'door', friendly_name: r + ' Door' })),
    ...['Sink', 'Bath'].map((r, i) => thing(`binary_sensor.test_${r}_leak`.toLowerCase(), bad ? ['on', 'unavailable'][i] : 'off', { device_class: 'moisture', friendly_name: r + ' Leak' })),
    ...['Lamp', 'Desk', 'Porch'].map((r, i) => thing(`light.test_${r}`.toLowerCase(), ['on', 'off', bad ? 'unavailable' : 'on'][i], { friendly_name: r, brightness: 128 })),
    thing('switch.test_plug', bad ? 'unavailable' : 'on', { friendly_name: 'Plug', device_class: 'outlet' }),
    thing('sensor.test_sink_battery', bad ? '4' : '96', { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'Sink Battery' }),
    thing('person.test_one', bad ? 'not_home' : 'home', { friendly_name: 'One' }), thing('person.test_two', bad ? 'unknown' : 'home', { friendly_name: 'Two' }),
    thing('cover.test_garage_door', bad ? 'open' : 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }),
    thing('climate.hcc_thermostat', bad ? 'unavailable' : 'heat', { friendly_name: 'Thermostat', current_temperature: 68, temperature: 67, hvac_action: 'heating', fan_mode: 'auto', hvac_modes: ['off', 'heat', 'cool'] }),
    thing('vacuum.test_robot', bad ? 'error' : 'docked', { friendly_name: 'Robot', battery_level: bad ? 4 : 100 }),
    thing('input_boolean.grandfather_clock', bad ? 'off' : 'on'), thing('input_boolean.grandfather_clock_quarter_chimes', bad ? 'off' : 'on'),
    thing('automation.hcc_grandfather_clock', bad ? 'off' : 'on', { last_triggered: now }),
  ];
};
const alert = (event, severity) => ({ event, severity, urgency: 'Expected', certainty: 'Likely', headline: event + ' issued for a test', description: 'WHAT. A test.', instruction: 'Do nothing, this is a test.', area: 'Robertson; Sumner', onset: now, expires: new Date(Date.now() + 36e5).toISOString(), senderName: 'NWS Test' });
const ALERTS = [alert('Tornado Warning', 'Extreme'), alert('Severe Thunderstorm Watch', 'Severe'), alert('Wind Advisory', 'Moderate'), alert('Special Weather Statement', 'Minor')];
const answers = (bad) => ({
  '/api/alerts': { ok: true, alerts: bad ? ALERTS : [] },
  '/api/lightning': bad ? { ok: true, hail: true, count: 12, nearest: 3.1 } : { ok: true, hail: false, count: 0 },
  '/api/drought': { ok: true, category: bad ? 'D2' : 'None', label: bad ? 'D2 Severe' : 'None', advice: 'A test.', percent: 100 },
  '/api/airquality': { ok: true, aqi: bad ? 171 : 21, label: 'TEST', level: bad ? 'bad' : 'ok', measured: true },
  '/api/weather': { observations: [{ stationID: 'TEST', obsTimeLocal: now.slice(0, 19).replace('T', ' '), epoch: Math.floor(Date.now() / 1000), humidity: bad ? 12 : 52, winddir: 200, uv: bad ? 11 : 1, solarRadiation: 500,
    imperial: { temp: bad ? 104 : 72, heatIndex: bad ? 118 : 72, windChill: 72, dewpt: 50, windSpeed: bad ? 31 : 2, windGust: bad ? 48 : 3, pressure: 29.9, precipRate: 0, precipTotal: bad ? 0 : 0.2 } }] },
  '/api/hours': { source: 'heartbeat', engine_running: false, hours: 7.7, hours_seconds: 27930, battery: bad ? 6.1 : 13.1, fw: '1.5.0', lastSync: bad ? old : now, history: [], track: [], meter_hours: bad ? 60 : 15.6, meter_cal: { meter: bad ? 60 : 15.6, box: 7.7, at: now, by: 'test' } },
});

(async () => {
  const browser = await chromium.launch();
  const POPUPS = ['mow', 'hours', 'svc', 'purchase', 'cart'];
  for (const day of ['a good day', 'a bad day', 'signed out']) {
    const bad = day === 'a bad day', out = day === 'signed out', HOUSE = house(bad), API = answers(bad), errs = [], total = {};
    const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, serviceWorkers: 'block', timezoneId: 'America/Chicago' });
    await ctx.route('**/*', (rt) => (rt.request().url().startsWith(ORIGIN) ? rt.fallback() : rt.abort()));
    await ctx.route('**/api/**', (rt) => {
      const u = new URL(rt.request().url()), json = (body, status = 200) => rt.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (rt.request().method() !== 'GET') return rt.abort();
      if (out) return json({ error: 'a test' }, 502);   // signed out, and nothing answers: the "could not reach" words
      if (u.pathname !== '/api/ha') return json(API[u.pathname] || {});
      const p = decodeURIComponent(u.searchParams.get('path') || '');
      if (p === '/api/') return json({ message: 'API running.' });
      if (p === '/api/states') return json(HOUSE);
      const one = HOUSE.find((s) => p === '/api/states/' + s.entity_id);
      return one ? json(one) : json([], p.startsWith('/api/states/') ? 404 : 200);
    });
    await serveFromDisk(ctx, ROOT);
    if (!out) await ctx.addInitScript(() => { if (window !== window.top) return; localStorage.setItem('ha_token', 'test'); localStorage.setItem('ctrl_token', 'test'); });
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
    await watchLoads(pg, errs);
    await pg.goto(ORIGIN + '/', { waitUntil: 'load' });
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => { const c = document.createElement('style'); c.textContent = '*{transition:none!important;animation:none!important}'; document.head.append(c); });
    const look = async (name) => {
      for (const theme of ['light', 'dark']) {
        await pg.evaluate((t) => { document.documentElement.classList.toggle('light', t === 'light'); document.querySelectorAll('.hcc-section.active details').forEach((d) => { d.open = true; }); }, theme);
        const r = await pg.evaluate(audit, { skip: SKIP }), t = total[theme] = total[theme] || { words: 0, bad: {} };
        t.words += r.checked;
        for (const b of r.bad) { const k = b.split(' "')[0]; (t.bad[k] = t.bad[k] || []).push(`${name}: ${b}`); }
      }
    };
    if (out) { await look('sign-in screen'); await pg.evaluate(() => splashLogin()); await look('sign-in screen, nothing typed'); }
    await pg.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
    for (const [tab, js] of TABS) {
      if (ONLY && !tab.includes(ONLY)) continue;
      await pg.evaluate(js); await pg.waitForTimeout(400); await look(tab);
    }
    if (!ONLY) for (const p of POPUPS) { await pg.evaluate((p) => { S.cart = [{ name: 'Test filter', oem: '123', price: '$1' }]; showModal(p); }, p); await pg.waitForTimeout(150); await look('pop-up ' + p); await pg.evaluate(() => closeModal()); }
    console.log('\n' + day);
    for (const theme of ['light', 'dark']) {
      const faults = Object.values(total[theme].bad);
      check(`${theme}: ${total[theme].words} words measured, all readable`, total[theme].words > (ONLY ? 5 : 500) && !faults.length, `${faults.length} colors: \n         ` + faults.map((f) => f[0] + (f.length > 1 ? `  (${f.length} places)` : '')).join('\n         '));
    }
    check('no page errors', !errs.length, [...new Set(errs)].join(' | '));
    await ctx.close();
  }
  await browser.close();
  console.log(`\nevery-word-contrast: ${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.error('every-word-contrast-test crashed:', e); process.exit(1); });
