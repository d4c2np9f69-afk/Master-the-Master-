#!/usr/bin/env node
// Hours or days without a reading, and a house that does not answer: never the use of one hour, never "nothing happened".
// The page's own functions in plain node. Every number and date is made up.
//   node scripts/missing-hours-test.js [folder of another index.html]
'use strict';
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const code = readPage(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), ['var FS_W', 'var FS_R', 'var FS_CELLS', 'var fpDrawn', 'var WIND_AIR']);
let bad = 0; const is = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want))); };
const NOW = '2026-06-17T23:00:00Z', H = 3600000, D = 24 * H, plain = (s) => String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), wait = () => new Promise((r) => setTimeout(r, 20));
// a counter that adds per(i) in step i; skip(i) = nothing stored then
const count = (from, step, n, per, skip) => { let s = 500; const l = []; for (let i = 0; i < n; i++) { s += per(i); if (!(skip && skip(i))) l.push({ start: new Date(Date.parse(from) + i * step).toISOString(), sum: s }); } return l; };
function page(over) {
  const p = openPage(code, { clock: NOW }), w = p.w;
  w.AbortSignal = { timeout: () => null }; w.document.getElementById('grdModal').classList.contains = () => false; w.grdShow = () => {}; w.fpWatch = () => {}; w.fpLines = () => {}; w.getHaToken = () => 'made-up'; w.WIND_STUCK = null;
  w.bars = {}; w.fpBars = (id, d) => { w.bars[id] = d.map((x) => x.v); }; w.fpNew = (id, v) => { w.document.getElementById(id).innerHTML = v; };
  return Object.assign(p, { w: Object.assign(w, over) });
}
const none = () => Object.assign([], { bad: true });

(async () => {
  let { w, els } = page({}), d = w.fpDiff(count('2026-06-16T05:00:00Z', H, 10, () => 2, (i) => i >= 4 && i < 7));
  is('three hours missing: their use is not one hour of 8', d.map((x) => x.v), [2, 2, 2, 2, 2]);
  is('the jump is kept apart, with its four hours', (d.gaps || []).map((g) => [g.v, g.n]), [[8, 4]]);
  is('a counter that starts again is not an hour of nothing', (() => { const l = count('2026-06-16T05:00:00Z', H, 6, () => 2); l.slice(3).forEach((r) => { r.sum -= 400; }); return w.fpDiff(l).map((x) => x.v); })(), [2, 2, 2, 2]);
  is('day by day, over the change of the clocks', w.fpDiff([['2026-10-31T05:00:00Z', 1], ['2026-11-01T05:00:00Z', 3], ['2026-11-02T06:00:00Z', 6], ['2026-11-03T06:00:00Z', 10]].map(([start, sum]) => ({ start, sum })), 'day').map((x) => x.v), [2, 3, 4]);

  const days = (skip) => count('2026-06-09T05:00:00Z', D, 9, () => 40, skip);                 // June 9 to today, the 17th
  const tile = async (skip) => { const p = page({ fpStats: (id) => Promise.resolve(id === 'sensor.water_gallons' ? days(skip) : []) }); p.w.fpCharts(); await wait(); return [plain(p.els.fpWatV.innerHTML), p.w.bars.fpWatC]; };
  is('the water tile, every day read', await tile(), ['40 gal today', [40, 40, 40, 40, 40, 40, 40, 40]]);
  is('two days missing: no day of 120', await tile((i) => i === 5 || i === 6), ['40 gal today', [40, 40, 40, 40, 40]]);
  const power = async (skip) => { const p = page({ fpStats: (id) => Promise.resolve(/^smarthub/.test(id) ? count('2026-06-16T05:00:00Z', H, 40, () => 1, skip) : []) }); p.w.fpCharts(); await wait(); return [plain(p.els.fpEleV.innerHTML), p.els.fpEleS.textContent]; };
  is('the electric tile says how many hours it is without', [await power(), await power((i) => i === 30 || i === 31)], [['16.0 kWh today', 'Read through 4 PM'], ['13.0 kWh today', 'Read through 4 PM, without 3 hours']]);

  const story = async (skip) => { const p = page({ fpStats: () => Promise.resolve(days(skip)) }); p.w.fpStory('water', 'week'); await wait(); return [plain(p.els.fsV.innerHTML), p.els.fsT.textContent, plain(p.els.fsF.innerHTML)]; };
  is('the story of the water, every day read', await story(), ['320 gal', 'since Jun 10', 'Most 40 Jun 10 Average 40 a day Total 320 8 days']);
  is('two days missing: the most is a real day, and the total says it', await story((i) => i === 5 || i === 6), ['320 gal', 'since Jun 10, 3 days not read one by one', 'Most 40 Jun 10 Average 40 a day Total 320 8 days']);

  // the day at 301
  const doors = [{ entity_id: 'binary_sensor.front_door', state: 'off', attributes: { friendly_name: 'Front Door' }, last_changed: '2026-06-17T05:00:00Z' }];
  const day = async (hist, stats) => { const p = page({ garagePick: () => null, hccDoorSensors: (l) => l, fpStats: stats || (() => Promise.resolve([])), haFetch: (u) => (hist === 0 && /history/.test(u) ? Promise.resolve({ ok: false, status: 502 }) : Promise.resolve({ ok: true, json: () => Promise.resolve(/history/.test(u) ? hist : doors) })) }); p.w.dayStory(0); await wait(); return plain(p.els.dsNow.innerHTML); };
  is('the house did not answer: not "kept nothing"', await day(0), 'The house did not answer. Close this and try again.');
  is('nothing kept for the day is still said so', await day([]), 'Home Assistant kept nothing for this day.');
  is('the meters did not answer: the day says which', await day([doors], () => Promise.resolve(none())), 'A quiet day Slide across the day to rewind it. No answer just now for water, rain, the temperature.');
  is('all answered: nothing extra', await day([doors]), 'A quiet day Slide across the day to rewind it.');
  is('hours without a reading are said', await day([doors], (id) => Promise.resolve(/water/.test(id) ? count('2026-06-17T04:00:00Z', H, 18, () => 3, (i) => i === 6) : [])), 'A quiet day Slide across the day to rewind it. Water without 2 hours.');

  // what the storm did
  const storm = (r) => { const p = page({ dsPaint() {} }); p.w.stormDraw({ from: new Date('2026-06-17T12:00:00Z'), to: new Date('2026-06-17T14:00:00Z'), events: [] }, new Date('2026-06-17T10:00:00Z'), new Date('2026-06-17T16:00:00Z'), r); return plain(p.els.srF.innerHTML); };
  is('the storm report: no answer is not "no reading"', storm([none(), none(), none(), none()]), 'Strongest gust Not known the house did not answer Rain Not known the house did not answer Lowest barometer Not known the house did not answer Fastest drop Not known the house did not answer');
  is('the storm report: rain says the hours it is without', /Rain 0\.30 in and 3 hours not read/.test(storm([[], count('2026-06-17T09:00:00Z', H, 7, () => .1, (i) => i === 3 || i === 4), [], []])), true);
  console.log(bad ? '\nmissing-hours-test: ' + bad + ' FAILED' : '\nmissing-hours-test: all pass'); process.exitCode = bad ? 1 : 0;
})();
