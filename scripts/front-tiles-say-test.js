#!/usr/bin/env node
/* Two tiles of the front page say what is not known (27 Dec 2026). A phone that does not report was counted as "not home", and the
   barometer gave the average of a past hour as the reading now. Made-up people and numbers.   node scripts/front-tiles-say-test.js [--root=<copy of the site>] */
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const root = (process.argv.find((a) => a.startsWith('--root=')) || '').split('=')[1], DIR = path.resolve(root || path.join(__dirname, '..'));
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) pass++; else fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); };
const code = readPage(DIR, ['var fpDrawn', 'var CLOCK_IDS']), NOW = '2026-03-10T15:30:00Z';   // 10:30 AM at the house
(async () => {
  const baro = async (now) => { const { w, els } = openPage(code, { clock: NOW }), t0 = +new Date('2026-03-09T14:00:00Z'); Object.assign(w, { haStatsFetch: async (id) => ({ ok: true, json: async () => ({ statistics: /pressure|temperature/.test(id) ? Array.from({ length: 24 }, (_, i) => ({ start: t0 + i * 36e5, mean: 30 - i * .02 })) : [] }) }), _fpBar: now, _fpBar3: -.05 }); w.fpCharts(); await new Promise((r) => setTimeout(r, 20)); return els.fpWxS.textContent.replace(/\u202f/g, ' '); };
  let s = await baro(29.7); must('the barometer reads now: its reading', s === 'Barometer 29.70, falling', s);
  s = await baro(null); must('no reading now: the average of the last full hour, and which hour', s === 'Barometer 29.54 on average from 8 AM to 9 AM, falling', s);
  const { w } = openPage(code, { clock: NOW }), P = (...l) => l.map((state, i) => ({ entity_id: 'person.p' + i, state })), say = (l) => { try { return [].concat(w.peopleSay(l)); } catch (e) { return [String(e.message)]; } };
  must('one at home, one phone that does not report', say(P('home', 'unknown')).join('|') === '1 HOME|hs-ok|1 not known', say(P('home', 'unknown')));
  must('no phone reports: not "0 home"', say(P('unavailable', 'unknown'))[0] === 'NOT KNOWN', say(P('unavailable', 'unknown')));
  must('all report: as always', say(P('home', 'not_home')).join('|') === '1 HOME|hs-ok|', say(P('home', 'not_home'))); must('nobody set up: a dash', say([])[0] === '\u2014', say([]));
  console.log(pass + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
