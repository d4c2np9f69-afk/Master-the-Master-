#!/usr/bin/env node
// THE HOUSE'S CLOCK, NOT THE PHONE'S (2026-12-23). On a phone set to another zone "electric today" counted from midnight
// Eastern, so from 11 PM to midnight at the house it had already started tomorrow; the peak hour, the gas cycle and
// every time on the screen were an hour off. Runs the page's OWN functions on phones set to three zones.
//   node scripts/house-time-test.js [folder holding another index.html]
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..');
const ZONES = ['America/Chicago', 'America/New_York', 'Asia/Tokyo'];
let fails = 0, ran = 0;
const ok = (name, got, want) => {
  const good = JSON.stringify(got) === JSON.stringify(want); ran++; if (!good) fails++;
  console.log((good ? '  PASS  ' : '  FAIL  ') + name + (good ? '' : '   got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)));
};
if (!process.env.HOUSE_PHONE) {
  let bad = 0;
  for (const z of ZONES) {
    const r = spawnSync(process.execPath, [__filename, DIR], { env: Object.assign({}, process.env, { TZ: z, HOUSE_PHONE: z }), encoding: 'utf8' });
    console.log('-- a phone in ' + z + '\n' + r.stdout + r.stderr); if (r.status !== 0) bad++;
  }
  // The pattern must not come back. These functions are the only ones left on the phone's clock, each for a reason.
  const KEEP = { houseTzNote: 'compares the two clocks', loadMail: 'a time with no zone, read and shown the same way',
    whudCycleKey: '#109, on hold', irrGalFromHistory: '#109, on hold', waterCycleFromHistory: '#109, on hold', irrWinterized: '#109, on hold',
    carWhen: 'its options name the zone' };
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').replace(/\r/g, '');
  let fn = ''; const clock = [], label = [];
  html.slice(html.lastIndexOf('\n<script>')).split('\n').forEach((l) => {
    fn = (/^\s*(?:async )?function (\w+)\(/.exec(l) || [0, fn])[1]; const code = l.replace(/\/\/.*$/, '');
    if (/\.(getHours|getDate|getDay|getMonth|getFullYear|getMinutes|toDateString)\(/.test(code) && !KEEP[fn]) clock.push(fn + ': ' + l.trim().slice(0, 90));
    for (const m of code.matchAll(/toLocale(Date|Time)String\(([^)]*)\)/g)) if (!/timeZone/.test(m[2]) && !KEEP[fn] && fn !== 'clipParseTime' && fn !== 'aiRelTime') label.push(fn + ': ' + m[0].slice(0, 90));
  });
  ok('nothing else reads the phone\'s clock for a house date', clock, []);
  ok('every other date or time on the screen names the house\'s zone', label, []);
  console.log(bad || fails ? '\nFAIL' : '\nPASS on all ' + ZONES.length + ' phones');
  process.exit(bad || fails ? 1 : 0);
}
if (Intl.DateTimeFormat().resolvedOptions().timeZone !== process.env.HOUSE_PHONE) { console.log('FAIL this machine did not take the zone'); process.exit(1); }
const { readPage, openPage } = require('./lib/page-functions');
const code = readPage(DIR, ['var CLOCK_IDS', 'var RESTORATION']);
const at = (utc, fields) => { const p = openPage(code, { clock: utc, fields }); Object.assign(p.w, { Intl, renderAll() {}, renderInvestment() {}, pushMeterReading() {}, pendingPhoto: null }); return p; };
const LATE = '2026-12-23T05:30:00Z';                       // 11:30 PM on 12-22 at the house, already the 23rd one zone east
let p = at(LATE);
ok('11:30 PM at the house is still 12-22', p.w.localDay(), '2026-12-22');
p = at(LATE, { 'mi-hrs': '11.2', 'mi-note': 'x' }); p.w.saveMow();
ok('a mow saved then is dated 12-22', p.w.S.log[0].date, '2026-12-22');
p = at(LATE);
if (p.w.houseParts) {
  const { houseParts, houseAt, houseTime } = p.w, iso = (d) => d.toISOString();
  ok('the clock reads 23:30', [houseParts().h, houseParts().min, houseParts().m], [23, 30, 11]);
  ok('midnight reads as hour 0, not 24', houseParts('2026-12-23T06:00:00Z').h, 0);
  ok('today began at midnight Central', iso(houseAt(2026, 11, 22)), '2026-12-22T06:00:00.000Z');
  ok('a month before January is last December', iso(houseAt(2027, -1, 5)), '2026-12-05T06:00:00.000Z');
  ok('the morning the clocks go forward', [iso(houseAt(2026, 2, 8)), iso(houseAt(2026, 2, 8, 12))], ['2026-03-08T06:00:00.000Z', '2026-03-08T17:00:00.000Z']);
  ok('the morning the clocks go back', [iso(houseAt(2026, 10, 1)), iso(houseAt(2026, 10, 1, 12))], ['2026-11-01T05:00:00.000Z', '2026-11-01T18:00:00.000Z']);
  ok('a forecast hour with no zone is house time', iso(houseTime('2026-12-23T02:00')), '2026-12-23T08:00:00.000Z');
  ok('a bare date is noon at the house', iso(houseTime('2026-12-23')), '2026-12-23T18:00:00.000Z');
  ok('a time that names its zone is left alone', iso(houseTime('2026-12-23T02:00:00Z')), '2026-12-23T02:00:00.000Z');
  ok('no date is no date', isNaN(houseTime(null)) && isNaN(houseTime('')) && isNaN(houseParts('nonsense').d), true);
} else ok('the page has a house clock', false, true);
ok('a mow on New Year\'s Day counts in the new year', at('2027-01-10T18:00:00Z').w.mowDay('2027-01-01').toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }), '2027-01-01');
(async () => {
  const { w, els } = at('2026-12-23T04:10:00Z');
  Object.assign(w, { getHaToken: () => 'x', clockRenderSwitches() {}, hccNoData: () => false, hccLiveBadge() {}, AbortSignal,
    haFetch: async (u) => ({ ok: true, status: 200, json: async () => ({ entity_id: u, state: 'on', attributes: { last_triggered: '2026-12-23T04:00:00.2Z' } }) }) });
  w.loadClock(); await new Promise((r) => setTimeout(r, 20));
  ok('the 10 PM chime says 10:00 PM', (/last chime ([\d:]+\s?[AP]M)/i.exec(els.clockBanner.innerHTML) || [])[1].replace(/\s/, ' '), '10:00 PM');
  console.log(fails ? 'FAIL ' + fails + ' of ' + ran : 'PASS all ' + ran); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
