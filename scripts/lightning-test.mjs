// Test /api/lightning against known-tricky METAR strings and against a feed that gives nothing.
// Run: node scripts/lightning-test.mjs          (in the gate run; asks nobody outside)
//      node scripts/lightning-test.mjs --live   (also reads the real NOAA feed, right now)
import { onRequestGet } from '../functions/api/lightning.js';

let fails = 0;
function check(name, got, want) {
  const ok = got === want;
  if (!ok) fails++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  got=${got} want=${want}`}`);
}

// ---- 1. parser edge cases, using the same regexes via a live-shaped fetch stub ----
const CASES = [
  // [label, rawOb, expect status contains]
  ['TS overhead (KBNA, the real one from this morning)',
   'METAR KBNA 201053Z 23005KT 6SM -TSRA BR BKN090CB OVC110 22/21 A3006 RMK AO2 TSB45 SLP174 OCNL LTGICCCCG OHD TS OHD MOV E P0012 T02170206 $',
   'OVERHEAD'],
  ['heavy TS, distant lightning (KMQY, real)',
   'METAR KMQY 201056Z AUTO 00000KT 4SM +TSRA BR FEW025 SCT037 OVC090 22/22 A3008 RMK AO2 LTG DSNT ALQDS TSB12E27B33 SLP188 P0008',
   'OVERHEAD'],
  ['TSNO must NOT count as a thunderstorm',
   'METAR K1M5 201035Z AUTO 00000KT 10SM CLR 21/20 A3007 RMK AO2 TSNO',
   'NONE'],
  ['LTGNO must NOT count as lightning',
   'METAR KXNX 201035Z AUTO 00000KT 7SM BR CLR 21/21 A3007 RMK AO2 LTGNO',
   'NONE'],
  ['plain mist is quiet',
   'METAR KXNX 201035Z AUTO 00000KT 7SM BR CLR 21/21 A3007 RMK AO2',
   'NONE'],
];

const HOME = { lat: 36.47, lon: -86.65 };   // the town; the exact position never goes in a test

async function runWith(raws, { ageMin = 0, down = false, event = '' } = {}) {
  const orig = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('aviationweather')) {
      if (down) return { ok: false, status: 503 };
      return {
        ok: true,
        json: async () =>
          raws.map((r, i) => ({
            icaoId: r.slice(6, 10),
            name: 'Test Field, TN, US',
            lat: HOME.lat + (i + 1) * 0.05,
            lon: HOME.lon,
            reportTime: new Date(Date.now() - ageMin * 60000).toISOString(),
            rawOb: r,
            wxString: '',
          })),
      };
    }
    return { ok: true, json: async () => ({ features: event ? [{ properties: { event } }] : [] }) };
  };
  try {
    const res = await onRequestGet();
    return await res.json();
  } finally {
    globalThis.fetch = orig;
  }
}

console.log('\nPARSER CASES (alerts stubbed empty so the observation is what is tested)\n');
for (const [label, raw, want] of CASES) {
  const out = await runWith([raw]);
  check(label, out.status, want);
}

// ---- hail and storms in one group (FMH-1, 12.6.8.c) ----
console.log('\nCOMBINED GROUPS\n');
const say = (wx) => `METAR KBNA 201053Z 23005KT 6SM ${wx} BKN090CB 22/21 A3006 RMK AO2`;
for (const [wx, hail, status] of [
  ['+TSRAGR', true, 'OVERHEAD'], ['TSGRRA', true, 'OVERHEAD'], ['TSRASNGS', true, 'OVERHEAD'], ['TSGR', true, 'OVERHEAD'],
  ['TS', false, 'OVERHEAD'], ['TSRA', false, 'OVERHEAD'], ['-TSRAPL BR', false, 'OVERHEAD'],
  ['SHRAGR', true, 'NONE'], ['GR', true, 'NONE'], ['-RASN', false, 'NONE'], ['+SHRA', false, 'NONE'], ['VCSH', false, 'NONE'], ['TSNO -RA', false, 'NONE'],
]) {
  const out = await runWith([say(wx)]);
  check(wx + ': hail', out.hail, hail);
  check(wx + ': storm', out.status, status);
}
{
  const far = await runWith([say('VCTS')]);
  check('VCTS: in the vicinity, not overhead', far.status, 'NEARBY');
  check('VCTS and +TSRAGR together: overhead', (await runWith([say('VCTS +TSRAGR')])).status, 'OVERHEAD');
}

// ---- 2. nobody could look (2026-12-23) ----
// hail started as false, so with no observations the app's HAIL tile said NONE in green, and a storm warning in
// force was dropped because the status was already NO DATA.
console.log('\nNO OBSERVATIONS\n');
const QUIET = CASES[4][1], HAIL = 'METAR KBNA 201053Z 23005KT 6SM +TSRAGR BKN090CB 22/21 A3006 RMK AO2';
check('a quiet station answers: hail is false', (await runWith([QUIET])).hail, false);
check('a station reports hail: true', (await runWith([QUIET, HAIL, QUIET])).hail, true);
for (const [label, raws, how] of [['the feed is down', [], { down: true }], ['no station in the reply', [], {}], ['every report is 3 hours old', [HAIL], { ageMin: 180 }]]) {
  const out = await runWith(raws, how);
  check(label + ': hail is unknown, not NONE', out.hail, null);
  check(label + ': status', out.status, 'NO DATA');
  check(label + ': no "Infinity" in the words', /Infinity|NaN/.test(out.detail), false);
  check(label + ', a storm warning in force: shown', (await runWith(raws, { ...how, event: 'Severe Thunderstorm Warning' })).status, 'WARNING');
  check(label + ', a storm watch in force: shown', (await runWith(raws, { ...how, event: 'Tornado Watch' })).status, 'WATCH');
}
check('a watch does not hide a storm that is seen', (await runWith([CASES[0][1]], { event: 'Tornado Watch' })).status, 'OVERHEAD');

// ---- the wind at the airports, to catch a wind sensor of ours that stopped turning ----
console.log('\nWIND\n');
{
  const orig = globalThis.fetch, at = (id, dLat, wspd, wgst, age = 0) => ({ icaoId: id, lat: HOME.lat + dLat, lon: HOME.lon, wspd, wgst, reportTime: new Date(Date.now() - age * 60000).toISOString(), rawOb: QUIET });
  globalThis.fetch = async (url) => ({ ok: true, json: async () => String(url).includes('aviationweather')
    ? [at('FAR', 0.9, 30), at('B', 0.3, 10, 20), at('A', 0.1, 0), at('NONE', 0.05, null), at('OLD', 0.02, 40, 50, 200), at('C', 0.4, 13, null)] : { features: [] } });
  const w = (await (await onRequestGet()).json()).wind; globalThis.fetch = orig;
  check('nearest first, in mph, without the far one, the old one and the one that sends no wind', JSON.stringify(w.map((x) => [x.id, x.mph, x.gust])), '[["A",0,null],["B",12,23],["C",15,null]]');
}

// ---- 3. the feed that hangs (2026-12-23) ----
// The FAA's server took over 1 s on 6 of 14 calls, one of them over 20 s. The page stops waiting at 12 s and shows "--".
console.log('\nSLOW FEED\n');
async function slowFeed(hangs, event) {   // the first <hangs> calls never answer; the next one does, at once
  const orig = globalThis.fetch, asked = [];
  globalThis.fetch = (url, o) => {
    if (!String(url).includes('aviationweather')) return Promise.resolve({ ok: true, json: async () => ({ features: event ? [{ properties: { event } }] : [] }) });
    asked.push(url);
    if (asked.length <= hangs) return new Promise((_, no) => o?.signal?.addEventListener('abort', () => no(o.signal.reason)));
    return Promise.resolve({ ok: true, json: async () => [{ icaoId: 'KBNA', name: 'Test Field', lat: HOME.lat, lon: HOME.lon, reportTime: new Date().toISOString(), rawOb: QUIET }] });
  };
  const from = Date.now(), gaveUp = new Promise((go) => setTimeout(go, 12000, null));   // as the page does
  try { const res = await Promise.race([onRequestGet(), gaveUp]); return { out: res && await res.json(), sec: (Date.now() - from) / 1000, asked }; } finally { globalThis.fetch = orig; }
}
for (const [hangs, most] of [[0, 1], [1, 2.5], [2, 4]]) {
  const r = await slowFeed(hangs);
  check(`${hangs} calls hang: still an answer`, r.out && r.out.status + ' ' + r.out.hail, 'NONE false');
  check(`${hangs} calls hang: inside ${most} s`, r.sec < most, true);
  check(`${hangs} calls hang: asked ${hangs + 1} times, never the same address twice`, r.asked.length === hangs + 1 && new Set(r.asked).size === hangs + 1, true);
}
const dead = await slowFeed(99, 'Severe Thunderstorm Warning');
check('no call ever answers: the page hears so before it gives up', dead.out !== null && dead.sec < 10, true);
check('... hail is unknown', dead.out && dead.out.hail, null);
check('... and the storm warning is shown', dead.out && dead.out.status, 'WARNING');

if (!process.argv.includes('--live')) {
  console.log('\n' + (fails ? `${fails} FAILURE(S)` : 'all checks passed') + '\n');
  process.exit(fails ? 1 : 0);
}

// ---- 4. live fire against the real feed ----
console.log('\nLIVE — real NOAA feed, right now\n');
const live = await onRequestGet().then((r) => r.json());
console.log('  status   :', live.status, '(' + live.level + ')');
console.log('  detail   :', live.detail);
console.log('  nearest  :', live.nearestMi == null ? '—' : live.nearestMi + ' mi');
console.log('  hail     :', live.hail);
console.log('  alert    :', live.alert ? live.alert.event : 'none');
console.log('  stale    :', live.stale);
console.log('  observed :');
for (const h of live.observedBy) {
  console.log(
    `     ${String(h.mi).padStart(3)} mi  ${h.id}  ${h.name}  ts=${h.ts}${h.overhead ? ' OVERHEAD' : ''}${h.distant ? ' distant' : ''}  ${h.ageMin}min`
  );
}
if (!live.ok) fails++;
if (live.status === 'NONE' && live.observedBy.length) {
  console.log('  FAIL  reported NONE while stations were flagged');
  fails++;
}

console.log('\n' + (fails ? `${fails} FAILURE(S)` : 'all checks passed') + '\n');
process.exit(fails ? 1 : 0);
