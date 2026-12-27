#!/usr/bin/env node
// A CLOCK TIME FROM ANOTHER DAY SAYS ITS DAY (2026-12-25). On Christmas morning the front page said "Barometer 30.10, rising
// since 5 AM" and the chart began at "5 AM": both meant yesterday. The garage card said "Since 1:20 PM" of a door that had been
// shut since long before. And "rising" was said of a barometer that was already coming down, while WEATHER said "Falling".
//   node scripts/time-says-day-test.js [folder holding another index.html]
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..');
let fails = 0; const ok = (n, got, want) => { const good = want instanceof RegExp ? want.test(got) : got === want; if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got) + ', want ' + want)); };
const code = readPage(DIR, ['var fpDrawn', 'var CLOCK_IDS']), NOW = '2026-12-25T12:30:00Z';   // 6:30 AM at the house
// 24 hourly means, the oldest 5 AM yesterday
async function front(vals, ch3) {
  const { w, els } = openPage(code, { clock: NOW }), t0 = +new Date('2026-12-24T11:00:00Z');
  Object.assign(w, { haStatsFetch: async (id) => ({ ok: true, json: async () => ({ statistics: /pressure|temperature/.test(id) ? vals.map((v, i) => ({ start: t0 + i * 3600000, mean: v })) : [] }) }), _fpBar: vals[vals.length - 1], _fpBar3: ch3 });
  w.fpCharts(); await new Promise((r) => setTimeout(r, 20)); return { say: els.fpWxS.textContent, chart: els.fpWxC.innerHTML, clim: els.fpCliC.innerHTML };
}
const ramp = (f) => Array.from({ length: 24 }, (_, i) => f(i));
(async () => {
  let r = await front(ramp((i) => 29.5 + i * .02), .06);
  ok('rising since yesterday says yesterday', r.say, 'Barometer 29.96, rising since 5 AM yesterday (low 29.50)');
  ok('the chart begins yesterday', r.chart, />5 AM yesterday</); ok('so does the temperature chart', r.clim, />5 AM yesterday</);
  r = await front(ramp((i) => i < 20 ? 29.9 - i * .01 : 29.7 + (i - 19) * .05), .12);
  ok('a low from this morning is only an hour', r.say, /^Barometer 29.90, rising since 12 AM \(/);
  r = await front(ramp((i) => i < 16 ? 29.4 + i * .04 : 30 - (i - 15) * .05), -.15);
  ok('up on the day but coming down now is falling', r.say, 'Barometer 29.60, falling');
  r = await front(ramp((i) => i < 12 ? 29.4 + i * .04 : 29.84), 0);
  ok('up on the day but level now is steady', r.say, 'Barometer 29.84, steady');
  // The house restarted at 6:15 AM: from then on everything there says that it "changed" at 6:15 (27 Dec 2026). The recorder knows better.
  const BOOT = '2026-12-25T12:15:00Z', row = (state, last_changed) => ({ state, last_changed }), shut = (iso) => [row('open', '2026-12-15T12:30:00Z'), row('closed', iso), row('unavailable', '2026-12-25T12:14:00Z'), row('closed', BOOT)];
  const garage = async (past) => { const { w, els } = openPage(code, { clock: NOW }), asked = []; w.document.getElementById('garageChanged').getClientRects = () => [1]; Object.assign(w, { getHaToken: () => 'x', gfanDraw() {}, AbortSignal: { timeout() {} }, haFetch: async (p) => { asked.push(p); if (!past) throw new Error('no answer'); return { ok: true, json: async () => [past] }; } }); const cover = { entity_id: 'cover.garage_door', state: 'closed', last_changed: BOOT, attributes: { friendly_name: 'Garage Door' } };
    const all = [cover, { entity_id: 'binary_sensor.garage_door_down_contact', state: 'off', last_changed: BOOT, attributes: { device_class: 'garage_door' } }];
    try { w.loadGarage(all); await new Promise((r) => setTimeout(r, 10)); w.loadGarage(all); if (asked.length > 1) return 'asked ' + asked.length + ' times'; } catch (e) { console.log(e.message); } const e = Object.keys(els).map((k) => els[k]).find((x) => /^Since /.test(x.textContent)); return e ? e.textContent.replace(/\u202f/g, ' ') : 'nothing shown'; };
  ok('a door shut long ago names the date', await garage(shut('2026-12-18T19:20:00Z')), 'Since Dec 18, 1:20 PM');
  ok('a door shut yesterday names the day', await garage(shut('2026-12-24T19:20:00Z')), 'Since Thu 1:20 PM');
  ok('a door shut today is only the time', await garage(shut('2026-12-25T12:04:00Z')), 'Since 6:04 AM');
  ok('no change in the ten days: no time', await garage([row('closed', '2026-12-15T12:30:00Z'), row('unavailable', '2026-12-25T12:14:00Z'), row('closed', BOOT)]), 'nothing shown');
  ok('it closed while nobody heard it: no time', await garage([row('open', '2026-12-15T12:30:00Z'), row('unavailable', '2026-12-25T12:14:00Z'), row('closed', BOOT)]), 'nothing shown');
  ok('the recorder does not answer: no time', await garage(null), 'nothing shown');
  console.log(fails ? '\nFAIL ' + fails : '\nPASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
