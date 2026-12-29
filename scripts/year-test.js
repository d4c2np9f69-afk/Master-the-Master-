#!/usr/bin/env node
// year-test.js - "The year at 301": what was not recorded is shown as not recorded, never as zero and never guessed. (2026-12-24)
// The page's own functions, run in plain node with made-up readings (June 2026 is an example date, not a claim).
// Usage: node scripts/year-test.js [--root <dir>]
'use strict';
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const i = process.argv.indexOf('--root'), ROOT = path.resolve(i > 0 ? process.argv[i + 1] : path.join(__dirname, '..'));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + '  -> ' + JSON.stringify(got).slice(0, 300)); } };
const { w } = openPage(readPage(ROOT, ['var YEAR']), { clock: '2026-06-10T17:00:00Z' });
const row = (k) => w.YEAR.rows.find((m) => m.k === k), today = w.yearDay('2026-06-10');   // a Wednesday
const at = (n) => new Date((today + n) * 86400000 + 5 * 3600000).toISOString();           // midnight at the house, summer time
const count = (from, to, per, skip) => { const l = []; let s = 1000; for (let n = from; n <= to; n++) { s += per; if (!(skip || []).includes(n)) l.push({ start: at(n), sum: s }); } return l; };
const near = (a, b) => Math.abs(a - b) < 1e-6;

let y = w.yearWeeks(row('power'), count(-31, 0, 30), today);
check('the last week is this week, four days in', y.w[52].n === 4 && near(y.w[52].v, 120), y.w[52]);
check('a whole week adds up to seven days', y.w[51].n === 7 && near(y.w[51].v, 210), y.w[51]);
check('a week before the record has no days, so it is hatched, not zero', y.w[40].n === 0 && y.w.slice(0, 47).every((k) => !k.n), y.w[40]);
let t = w.yearSay(row('power'), y, null);
check('the total counts the recorded days only and says since when', t[0] === '930 kWh' && /^Since May 11/.test(t[1]), t);
check('a week nobody recorded says so', w.yearSay(row('power'), y, 3)[1] === 'Not recorded', w.yearSay(row('power'), y, 3));
check('part of a week says how many days', w.yearSay(row('power'), y, 52)[1] === '4 of 7 days', w.yearSay(row('power'), y, 52));

y = w.yearWeeks(row('rain'), count(-31, 0, 0.1, [-12, -11]), today);
t = w.yearSay(row('rain'), y, null);
check('the total says how many days it is without', t[1] === 'Since May 11, without 3 days', t);
t = w.yearSay(row('gas'), w.yearWeeks(row('gas'), count(-60, -20, 1), today), null);
check('a record that stopped is not "since", as if up to now', t[1] === 'Apr 12 to May 21', t);
check('days that are missing are not lumped into the next one', y.days.length === 28 && y.days.every((d) => near(d.v, 0.1)), y.days.length);
y = w.yearWeeks(row('power'), count(-31, 0, 0), today);
check('a recorded zero is a zero, not a gap', y.w[51].n === 7 && y.w[51].v === 0, y.w[51]);
y = w.yearWeeks(row('water'), [{ start: at(-3), sum: 500 }, { start: at(-2), sum: 540 }, { start: at(-1), sum: 10 }, { start: at(0), sum: 99999 }], today);
check('a meter that jumps back or runs away is not counted', y.days.length === 1 && y.days[0].v === 40, y.days);

const T = [-3, -2, -1, 0].map((n) => ({ start: at(n), min: 50 + n, max: 80 + n })); T[1].max = 140; T[2].min = -40;
y = w.yearWeeks(row('out'), T, today); t = w.yearSay(row('out'), y, null);
check('a day with a broken temperature is left out', y.days.length === 2 && t[0] === '47° to 80°', t);
check('could not be read is not the same as not recorded', w.yearSay(row('gas'), w.yearWeeks(row('gas'), null, today), null)[1] === 'Could not be read just now' && w.yearSay(row('gas'), w.yearWeeks(row('gas'), [], today), null)[1] === 'Nothing recorded', 0);

// Winter time: the house's midnight is an hour later, and the days still line up one after the other.
const jan = w.yearDay('2026-11-05'), W = []; for (let n = -10; n <= 0; n++) W.push({ start: new Date((jan + n) * 86400000 + (jan + n > w.yearDay('2026-11-01') ? 6 : 5) * 3600000).toISOString(), sum: n * 10 });
check('the change to winter time loses no day', w.yearWeeks(row('water'), W, jan).days.length === 10, w.yearWeeks(row('water'), W, jan).days.length);

// The page is opened again hours later, and the house does not answer for one of the rows.
process.exitCode = 1;   // until the last line is reached
(async () => {
  const p = openPage(readPage(ROOT, ['var YEAR']), { clock: '2026-06-10T17:00:00Z' }), q = p.w; let deaf = null, asked = [];
  q.haStatsFetch = (id) => { asked.push(id); return Promise.resolve(id === deaf ? { ok: false, status: 502 } : { ok: true, json: () => Promise.resolve({ statistics: [{ start: at(-2), sum: 10, min: 50, max: 70 }, { start: at(-1), sum: 20, min: 50, max: 70 }] }) }); };
  const gas = q.YEAR.rows.find((m) => m.k === 'gas'), sub = () => p.els.yrSub.textContent, num = () => p.els['yn-gas'].innerHTML;
  await q.yearLoad(); const good = num();
  check('a year that was read says nothing about it', !/again/.test(sub()) && /<strong>/.test(good), sub());
  q.YEAR.at = 0; deaf = gas.id; await q.yearLoad();
  check('a refresh that failed says so, with the hour of the numbers that stay', sub().endsWith(' to today. Could not be read again just now: ' + gas.n + ' as of 12 PM.') && num() === good, [sub(), num()]);
  asked = []; deaf = null; await q.yearLoad();
  check('that row alone is asked again at the next opening, and then the note is gone', JSON.stringify(asked) === JSON.stringify([gas.id]) && !/again/.test(sub()), [asked, sub()]);
  console.log(`\nyear-test: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
