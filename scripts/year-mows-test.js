#!/usr/bin/env node
// year-mows-test.js - the mowing row of "The year at 301": the days nobody counted are not zero mows. (2026-12-26)
// The page's own functions with a made-up mower log (all dates are examples).
//   node scripts/year-mows-test.js [folder holding another index.html]
'use strict';
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const code = readPage(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), ['var YEAR']);
let fails = 0; const ok = (n, got, want) => { const good = JSON.stringify(got) === JSON.stringify(want); if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got))); };
const run = (date, h) => ({ date: date + 'T17:00:00Z', hours_mow: h });
process.exitCode = 1;
(async () => {
  const load = async (reply, typed) => {
    const { w, els } = openPage(code, { clock: '2031-08-13T17:00:00Z' }), asked = [];   // a Wednesday
    w.RESTORATION = [{ date: '2031-04-08', title: 'Mow #1' }, { date: '2031-04-09', title: 'Oil' }]; w.S.log = typed || []; w.ctrlHeaders = () => ({});
    w.haStatsFetch = () => Promise.resolve({ ok: true, json: async () => ({ statistics: [] }) }); w.fetch = (u, o) => { asked.push(u + ' ' + ((o || {}).method || 'GET')); return reply ? Promise.resolve({ ok: true, json: async () => reply }) : Promise.reject(new Error('down')); };
    await w.yearLoad(); const m = w.YEAR.rows.find((r) => r.k === 'mow'); return { w, y: w.YEAR.d.mow, say: (i) => w.yearSay(m, w.YEAR.d.mow, i), html: els['yr-mow'].innerHTML, asked };
  };
  // the first run is a try-out in the garage: it starts the record and is no mow
  const log = { source: 'heartbeat', lastSync: '2031-08-13T16:55:00Z', history: [run('2031-06-04', .05), run('2031-06-10', 1), run('2031-06-24', 1), run('2031-07-22', 1.2)] };
  let r = await load(log);
  ok('all mows, and from which day they were counted', r.say(null), ['4 mows', 'Counted by the mower box since Jun 4', '1 of them written down by hand while it did not count']);
  ok('it only reads', r.asked, ['/api/hours GET']);
  const wk = (d) => Math.floor((r.w.yearDay(d) - r.w.yearFirst(r.w.yearDay('2031-08-13'))) / 7);
  ok('a week with a mow', r.say(wk('2031-06-24')), ['1 mow', 'the whole week']); ok('a counted week without one is a zero', r.say(wk('2031-07-01')), ['0 mows', 'the whole week']);
  ok('a week before the box is not a zero', r.say(wk('2031-05-13')), ['—', 'Nobody counted']); ok('one written down there says so', r.say(wk('2031-04-08')), ['1 mow', 'written down by hand']);
  ok('the week the box began', r.say(wk('2031-06-04')), ['0 mows', 'counted on 4 of 7 days']); ok('the same number as the mower page', r.w.totalMowCount(), 4);
  ok('what nobody counted is hatched', (r.html.match(/yrHatch/g) || []).length, 2);
  r = await load(log, [{ type: 'mow', date: '2031-06-10' }]); ok('typed in and counted by the box is one mow', r.say(null)[0], '4 mows');
  r = await load({ ...log, lastSync: '2031-07-31T12:00:00Z' }); ok('a box that went quiet: up to its last report', r.say(null)[1], 'Counted by the mower box Jun 4 to Jul 31'); ok('and nothing is claimed after it', r.say(52), ['—', 'Nobody counted']);
  r = await load(null); ok('no answer is not "no mows"', r.say(null), ['—', 'Could not be read just now']);
  r = await load({ source: 'stub', history: [], lastSync: null }); ok('nor is the empty answer of a server without its store', r.say(null)[1], 'Could not be read just now');
  console.log(fails ? 'year-mows-test: ' + fails + ' FAILED' : 'year-mows-test: all passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('  FAIL  ' + (e && e.stack)); process.exit(1); });
