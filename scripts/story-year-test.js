#!/usr/bin/env node
// EVERY NUMBER HAS A MONTH AND A YEAR, AND THE RECORD IS THE RECORD (2026-12-26). The history stopped at a hundred days, and
// "Our record since" looked no further back either: with a higher day before that it named the wrong one.
// All numbers and dates below are made up.
//   node scripts/story-year-test.js [folder holding another index.html]
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..');
const code = readPage(DIR, ['var FS_W', 'var FS_R', 'var fpDrawn', 'var CAR_FRESH_MS']), DAY = 86400000;
let fails = 0; const ok = (n, got, want) => { const good = want instanceof RegExp ? want.test(got) : got === want; if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got))); };
const plain = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
async function story(key, range, rows, now, answer) {
  const o = openPage(code, { clock: now }), asked = []; Object.assign(o.w, { stormKept: () => [], ALERTS_OK: true, getHaToken: () => 'x', grdShow: (t, h) => { o.shown = h; } });
  o.w.haStatsFetch = async (id, from, to, per) => { asked.push(per); return answer || { ok: true, json: async () => ({ statistics: rows.filter((r) => r.start + DAY > Date.parse(from)) }) }; };
  o.w.fpStory(key, range); await new Promise((r) => setTimeout(r, 30));
  const svg = o.els.fsC, at = (i, n) => { svg.getBoundingClientRect = () => ({ left: 0, width: 340 }); svg.onpointerdown({ clientX: (i + .5) * 300 / n }); return o.els.fsT.textContent; };
  return { v: plain(o.els.fsV.innerHTML), t: o.els.fsT.textContent, f: plain(o.els.fsF.innerHTML), r: plain(o.els.fsR.innerHTML), svg: svg.innerHTML, bars: (svg.innerHTML.match(/z" fill=/g) || []).length, pale: (svg.innerHTML.match(/opacity="\.5"/g) || []).length, shown: o.shown || '', asked, at };
}
// a meter: one row a day at the house's midnight, `use(day)` used on that day
const meter = (from, to, use, skip) => { let sum = 0; const rows = []; for (let t = Date.parse(from + 'T06:00:00Z'); t <= Date.parse(to + 'T06:00:00Z'); t += DAY) { const d = new Date(t).toISOString().slice(0, 10); sum += use(d); if (!(skip || []).includes(d)) rows.push({ start: t, sum }); } return rows; };
(async () => {
  const NOW = '2030-06-15T18:00:00Z', use = (d) => (d === '2029-08-10' ? 90 : d.slice(0, 7) === '2030-01' ? 20 : 10);
  const rows = meter('2029-02-28', '2030-06-15', use);
  let r = await story('electric', 'day', rows, NOW);
  ok('five buttons: day, week, month, season, year', (r.shown.match(/data-r="\w+"[^>]*>[^<]+/g) || []).map((x) => x.replace(/.*>/, '')).join(), 'Day,Week,Month,Season,Year');
  r = await story('electric', 'all', rows, NOW);
  ok('the record looks at every stored day, and an old one says its year', r.r, 'Our record since March 1, 2029: 90.0 kWh on August 10, 2029.');
  r = await story('electric', 'month', rows, NOW);
  ok('a month is thirty days, one bar a day', r.bars >= 30 && r.bars <= 32, true); ok('and says what it adds up to', r.f, /Average 10\.0 a day Total 3[01]\d\.0 3[01] days/);
  ok('days are asked for once', r.asked.join(), 'day');
  r = await story('electric', 'year', rows, NOW);
  ok('a year of a meter is twelve bars, one a month', r.bars, 12);
  ok('the highest month by name', r.f, /^Most 620\.0 in January/); ok('from July of last year up to now', r.t, 'since Jul 1, 2029');
  ok('only the month that is not over is pale', r.pale, 1); ok('and it says so', r.at(11, 12), 'June so far'); ok('a whole month is just its name', r.at(6, 12), 'January');
  // a meter that began in the middle of a month, and days that were not read
  r = await story('water', 'year', meter('2030-02-09', '2030-06-15', () => 10, ['2030-04-10', '2030-04-11']), NOW);
  ok('the first month is not called whole', r.at(0, 5), 'February, 19 of 28 days'); ok('days read together stay in their month', r.at(2, 5), 'April'); ok('and in the total', r.f, /Total 1,?260 126 days$/); ok('it does not claim a year', r.t, 'since Feb 10, 3 days not read one by one');
  // this week against the last one: whole days, all of them read
  const two = (a, b) => (d) => (d === '2030-06-15' ? 500 : d >= '2030-06-08' ? b : a), week = async (u, skip) => (await story('water', 'week', meter('2030-05-01', '2030-06-15', u, skip), NOW)).r.replace(/ ?Our record.*/, '');
  ok('a week against the week before, without today', await week(two(10, 12)), 'The 7 whole days up to Jun 14: 20% more than the 7 before.'); ok('less', await week(two(10, 9)), /: 10% less than the 7 before\.$/);
  ok('the same', await week(two(10, 10)), /: the same as the 7 before\.$/); ok('three times as much', await week(two(10, 30)), /: 3\.0 times as much as the 7 before\.$/); ok('a day was not read: no comparison', await week(two(10, 12), ['2030-06-05']), '');
  ok('forty times next to nothing is not said', await week(two(10, 400)), '');
  // on the first day of a month it is still twelve
  r = await story('electric', 'year', meter('2028-11-01', '2030-01-01', () => 10), '2030-01-01T18:00:00Z'); ok('New Year: still twelve bars', r.bars, 12);
  // a temperature: a line with a band; its year is days
  const temp = Array.from({ length: 200 }, (_, i) => ({ start: Date.parse('2030-06-15T06:00:00Z') - (199 - i) * DAY, mean: 60, min: i === 5 ? 9 : 50, max: i === 9 ? 99 : 70 }));
  r = await story('temp', 'year', temp, NOW); ok('a temperature: the high, the low, and how many days it knows', r.f, /^High 99 .* Low 9 .* Average 60 200 days$/);
  r = await story('temp', 'month', temp.slice(0, 100), NOW); ok('nothing in the last thirty days is said in days', r.t, /^Nothing read in the last 30 days\. Last reading: /);
  r = await story('temp', 'year', [], NOW, { ok: false, status: 502 }); ok('no answer is not "no history"', r.t, 'The house did not answer. Try again in a minute.');
  console.log(fails ? 'story-year-test: ' + fails + ' FAILED' : 'story-year-test: all passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('  FAIL  ' + (e && e.stack)); process.exit(1); });
