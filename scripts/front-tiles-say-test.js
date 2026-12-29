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
  // The station unplugged, quiet, gone and back: hours without a reading are a hole in the line, never drawn as if they had been read.
  const line = async (hours, now, ch3) => { const { w, els } = openPage(code, { clock: NOW }), end = +new Date('2026-03-10T14:00:00Z'); Object.assign(w, { _fpBar: now, _fpBar3: ch3, haStatsFetch: async (id) => ({ ok: true, json: async () => ({ statistics: /pressure/.test(id) ? hours.map((h) => ({ start: end - h * 36e5, mean: 30 - (23 - h) * .02 })) : [] }) }) });
    w.document.getElementById('fpWxS'); w.fpCharts(); await new Promise((r) => setTimeout(r, 20)); const svg = (els.fpWxC || {}).innerHTML || '';
    return { say: els.fpWxS.textContent.replace(/\u202f/g, ' '), runs: (svg.match(/<path[^>]*fill="none"/g) || []).length, dot: +(/<circle cx="([\d.]+)"/.exec(svg) || [])[1], now: +(/<text x="([\d.]+)"[^>]*>now</.exec(svg) || [])[1] }; };
  const all = Array.from({ length: 24 }, (_, i) => 23 - i); let l = await line(all, 29.5, -.05); must('all answered: one line, and it ends at now', l.runs === 1 && l.now > 0 && Math.abs(l.dot - l.now) < 1, l);
  l = await line(all.filter((h) => h > 7), null, null); must('the station stopped eight hours ago: the line ends well before now', l.dot > 0 && l.dot < l.now * .75 && l.dot > l.now * .5, l);
  must('and the words name the hour that was read', /^Barometer \d+\.\d\d on average from 1 AM to 2 AM, falling$/.test(l.say), l.say);
  l = await line(all.filter((h) => h < 2 || h > 10), 29.5, null); must('back after a night without it: two pieces, no line drawn across the night', l.runs === 2, l); must('and no word on which way it goes, three hours ago is not known', l.say === 'Barometer 29.50', l.say);
  l = await line([], null, null); must('the station is gone: no reading, and no line', l.say === 'Barometer: no reading' && !l.runs, l);
  // Inside and outside share one chart: the one that has no readings never takes the other away, and an old line does not stay (also not when the tile changes its size).
  const clim = async (...turns) => { const { w, els } = openPage(code, { clock: NOW }), end = +new Date('2026-03-10T14:00:00Z'); w.document.getElementById('fpCliC'); let have; w.haStatsFetch = async (id) => ({ ok: true, json: async () => ({ statistics: (/inside_temperature/.test(id) ? have[0] : /station_temperature/.test(id) && have[1]) ? all.map((h) => ({ start: end - h * 36e5, mean: 60 + h % 5 })) : [] }) });
    for (have of turns) { w.fpCharts(); await new Promise((r) => setTimeout(r, 20)); } w.fpDrawn.fpCliC && w.fpDrawn.fpCliC(); return (((els.fpCliC || {}).innerHTML || '').match(/>(in|out)<\/text>/g) || []).join(' ').replace(/[<>]|\/text/g, ''); };
  let c = await clim([1, 1]); must('inside and outside read: two lines', c === 'in out', c); c = await clim([1, 0]); must('nothing from outside: the line for inside is drawn', c === 'in', c); c = await clim([0, 1]); must('nothing from inside: the line for outside is drawn', c === 'out', c);
  c = await clim([1, 1], [0, 1]); must('inside falls silent: its old line goes', c === 'out', c); c = await clim([1, 1], [0, 0]); must('both silent: no old line stays', c === '', c);
  const { w } = openPage(code, { clock: NOW }), P = (...l) => l.map((state, i) => ({ entity_id: 'person.p' + i, state })), say = (l) => { try { return [].concat(w.peopleSay(l)); } catch (e) { return [String(e.message)]; } };
  must('one at home, one phone that does not report', say(P('home', 'unknown')).join('|') === '1 HOME|hs-ok|1 not known', say(P('home', 'unknown')));
  must('no phone reports: not "0 home"', say(P('unavailable', 'unknown'))[0] === 'NOT KNOWN', say(P('unavailable', 'unknown')));
  must('all report: as always', say(P('home', 'not_home')).join('|') === '1 HOME|hs-ok|', say(P('home', 'not_home'))); must('nobody set up: a dash', say([])[0] === '\u2014', say([]));
  console.log(pass + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
