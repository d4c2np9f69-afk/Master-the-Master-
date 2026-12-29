#!/usr/bin/env node
/* moon-sun-test.js: the moon and the sun of the 3D house against figures from OUTSIDE. Until 28 Dec 2026 the lit share of the moon was
   up to ten points wrong, and our own live check said "same": it used the same mean-month formula as the page. So nothing here is worked
   out: every figure was read from the US Naval Observatory (aa.usno.navy.mil/api/rstt/oneday, universal time) for two public places,
   0,0 and 40 N 90 W, never the house's. Usage: node scripts/moon-sun-test.js [--root <worktree>] */
const fs = require('fs'), path = require('path'), at = process.argv.indexOf('--root'), REPO = at > 0 ? process.argv[at + 1] : path.join(__dirname, '..');
const src = fs.readFileSync(path.join(REPO, 'docs/house-plan/plan-3d.js'), 'utf8'), cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found in plan-3d.js: ' + a); return src.slice(i, j); };
let now = 0, place = [0, 0], fails = 0; const must = (n, ok, got) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); };
const code = (src.indexOf('  function age(d, l, M)') > 0 ? cut('  function age(d, l, M)', '  function moon()') : '') + cut('  function moon()', '  // The light of the moon') + cut('  function sunAt(', '  function paintSky()');
const { moon, sunAt } = new Function('st', 'nowMs', code + '\nreturn { moon, sunAt };')(() => ({ attributes: { latitude: place[0], longitude: place[1] } }), () => now);
const deg = (r) => r * 180 / Math.PI, T = (d, h) => Date.parse(d + 'T' + h + ':00Z'), sun = (d, h) => { const s = sunAt(T(d, h), { latitude: place[0], longitude: place[1] }); return [s.elevation, (s.azimuth % 360 + 360) % 360]; };

// date, lit share at 12:00, W waxing or N waning, sunrise and sunset, moonrise and moonset ('' when there is none that day), all at 0,0
const SKY = [
  ['2026-01-05', 94, 'N', '06:02', '18:09', '20:24', '07:56'], ['2026-02-11', 32, 'N', '06:11', '18:18', '01:00', '13:25'], ['2026-03-08', 76, 'N', '06:07', '18:14', '22:04', '09:39'],
  ['2026-04-20', 13, 'W', '05:56', '18:02', '08:38', '21:09'], ['2026-05-26', 79, 'W', '05:53', '18:01', '14:25', '02:03'], ['2026-06-14', 1, 'N', '05:57', '18:04', '05:01', '17:33'],
  ['2026-07-24', 78, 'W', '06:03', '18:10', '14:05', '01:40'], ['2026-08-31', 88, 'N', '05:57', '18:04', '20:41', '08:16'], ['2026-09-19', 56, 'W', '05:51', '17:57', '12:23', ''],
  ['2026-10-07', 11, 'N', '05:45', '17:51', '03:06', '15:29'], ['2026-11-28', 79, 'N', '05:44', '17:52', '22:07', '09:36'], ['2026-12-28', 74, 'N', '05:58', '18:05', '22:30', '10:05'],
  ['2027-01-12', 18, 'W', '06:05', '18:12', '09:23', '21:42'], ['2027-03-16', 59, 'W', '06:05', '18:12', '12:56', '00:24'],
];
for (const [d, lit, way, up, down, mUp, mDown] of SKY) {
  place = [0, 0]; now = T(d, '12:00'); const m = moon(), l = (1 - Math.cos(m.age * 2 * Math.PI)) * 50;
  must(d + ': the moon is ' + lit + '% lit, ' + (way === 'W' ? 'growing' : 'shrinking'), Math.abs(l - lit) <= 2 && (m.age < .5) === (way === 'W'), [Math.round(l), m.age]);
  // At its rise and its set the middle of the sun stands .83 degrees under the horizon; a minute is a quarter of a degree.
  const a = sun(d, up), b = sun(d, down); must(d + ': the sun rises ' + up + ' in the east and sets ' + down + ' in the west', Math.abs(a[0] + .83) < .5 && Math.abs(b[0] + .83) < .5 && Math.abs(a[1] - 90) < 25 && Math.abs(b[1] - 270) < 25, [a, b]);
  const el = [mUp, mDown].filter(Boolean).map((h) => { now = T(d, h); const q = moon(); return [deg(q.el), (deg(q.az) % 360 + 360) % 360]; }); must(d + ': the moon is at the horizon when it rises and sets', el.every((q) => Math.abs(q[0]) < 3.5) && Math.abs(el[0][1] - 90) < 32, el);
}
// The same at 40 N 90 W: day, sunrise, highest, sunset, moonrise.
for (const [d, up, top, down, mUp] of [['2026-06-14', '10:31', '18:00', '01:30', '09:31'], ['2026-12-28', '13:21', '18:02', '22:42', '03:21'], ['2026-03-08', '12:22', '18:11', '', '04:43']]) {
  place = [40, -90]; const a = sun(d, up), n = sun(d, top), b = down && sun(d, down); now = T(d, mUp); const m = moon();
  must(d + ' at 40 N: sunrise, noon in the south, sunset, moonrise', Math.abs(a[0] + .83) < .5 && Math.abs(n[1] - 180) < 1 && (!b || (Math.abs(b[0] + .83) < .5 && b[1] > 200)) && Math.abs(deg(m.el)) < 3.5, [a, n, b, deg(m.el)]);
}
console.log(fails ? fails + ' FAILED' : 'ALL GOOD'); process.exit(fails ? 1 : 0);
