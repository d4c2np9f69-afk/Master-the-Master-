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
  const garage = (iso) => { const { w, els } = openPage(code, { clock: NOW }); Object.assign(w, { getHaToken: () => 'x', gfanDraw() {} }); const cover = { entity_id: 'cover.garage_door', state: 'closed', last_changed: iso, attributes: { friendly_name: 'Garage Door' } };
    try { w.loadGarage([cover]); } catch (e) { console.log(e.message); } const e = Object.keys(els).map((k) => els[k]).find((x) => /^Since /.test(x.textContent)); return e ? e.textContent.replace(/\u202f/g, ' ') : 'nothing shown'; };
  ok('a door shut long ago names the date', garage('2026-12-06T19:20:00Z'), 'Since Dec 6, 1:20 PM');
  ok('a door shut yesterday names the day', garage('2026-12-24T19:20:00Z'), 'Since Thu 1:20 PM');
  ok('a door shut today is only the time', garage('2026-12-25T12:04:00Z'), 'Since 6:04 AM');
  console.log(fails ? '\nFAIL ' + fails : '\nPASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
