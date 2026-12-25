#!/usr/bin/env node
// THE SAME FACT READS THE SAME EVERYWHERE, AND "NOT ASKED" IS NOT "NOTHING THERE" (2026-12-25). Found by using the site as a
// family member and as a guest: a two-day-old fuel level called "now" in its pop-up, "in 7 days" above "8 days", a record lower
// than the highest bar, last night's peak hour beside TODAY, green mowing weather at 25 degrees, and a house called offline
// by a device that had only never logged in.
//   node scripts/pages-agree-test.js [folder holding another index.html]
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..');
const NOW = '2026-12-25T12:50:00Z', DAY = 86400000;   // 6:50 AM at the house
let fails = 0; const ok = (n, got, want) => { const good = want instanceof RegExp ? want.test(got) : got === want; if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got))); };
const code = readPage(DIR, ['var FS_W', 'var FS_R', 'var fpDrawn', 'var CAR_FRESH_MS']);
const wait = () => new Promise((r) => setTimeout(r, 30));
function open(more) { const o = openPage(code, { clock: NOW }); Object.assign(o.w, { stormKept: () => [], ALERTS_OK: true, getHaToken: () => 'x', getCtrlToken: () => '', grdShow: (t, h) => { o.shown = h; } }, more); return o; }

// a pop-up: rows = what the statistics call would hold (Home Assistant also gives the day or hour the start falls in); the page asks for as many hours as it likes
async function story(key, range, rows, state, answer) {
  const o = open({ _grdReadAt: Date.parse(NOW), _grdStates: state ? [state] : [] });
  o.w.haStatsFetch = async (id, from) => answer || { ok: true, json: async () => ({ statistics: rows.filter((r, i, all) => r.start + (all[1] ? all[1].start - all[0].start : 0) > Date.parse(from)) }) };
  o.w.fpStory(key, range); await wait(); return { t: o.els.fsT.textContent, f: o.els.fsF.innerHTML, r: o.els.fsR.innerHTML.replace(/<[^>]+>/g, '') };
}
(async () => {
  const old = { entity_id: 'sensor.gle_350_fuel_level', state: '50', attributes: { timestamp: '2026-12-23T12:00:00', retrievalstatus: 'VALID' } };
  const hours = Array.from({ length: 168 }, (_, i) => ({ start: Date.parse(NOW) - (168 - i) * 3600000, mean: 50, min: 50, max: 50 }));
  let r = await story('fuel', 'week', hours, old);
  ok('a fuel level from two days ago says so', r.t, 'as of Dec 23 (2 days ago)');
  r = await story('temp', 'day', hours, { entity_id: 'sensor.my_weather_station_temperature', state: '50', attributes: {} });
  ok('our own station is still "now"', r.t, /^now, 6:50/);

  // a meter, one row a day at midnight, the highest day the very first one the season asks for
  const mid = Date.parse('2026-12-25T06:00:00Z'); let sum = 0;
  const days = Array.from({ length: 110 }, (_, i) => { const ago = 109 - i; sum += ago === 100 ? 72 : 40; return { start: mid - ago * DAY, sum }; });
  r = await story('electric', 'all', days);
  ok('the record is never lower than the highest bar', (/Most<b>([\d.]+)/.exec(r.f) || [])[1] + ' / ' + (/: ([\d.]+) kWh/.exec(r.r) || [])[1], '72.0 / 72.0');
  r = await story('electric', 'week', days);
  ok('a week of bars names its first day, not a number the box beside it disputes', r.t, 'since Dec 18');
  r = await story('electric', 'week', days, null, { ok: false, status: 502, json: async () => ({}) });
  ok('no answer is not "no history"', r.t, 'The house did not answer. Try again in a minute.');
  r = await story('electric', 'week', []);
  ok('really nothing stored still says that', r.t, 'No history stored for this yet.');

  // the electric card: its own code, run on two days of hours with the highest one last night
  const src = require('fs').readFileSync(path.join(DIR, 'index.html'), 'utf8').replace(/\r/g, ''), a = src.indexOf('        var todaySum = 0, peakVal'), b = src.indexOf('        // LATEST HOUR', a);
  const card = (iso) => { const { w, els } = open(), k = w.localDay; new Function('localDay', 'houseParts', 'hourDay', 'document', 'put', 'hourly', 'Date', 'var todayKey = localDay(), dayKeyOf = localDay; ' + src.slice(a, b))(k, w.houseParts, w.hourDay, w.document, () => {}, [{ start: iso, kwh: .9 }, { start: '2026-12-25T09:00:00Z', kwh: .6 }], w.Date); return els['util-elec-peak'].innerHTML.replace(/<[^>]+>/g, ' '); };
  ok('the peak hour of last night says yesterday', card('2026-12-25T03:00:00Z'), '9-10 PM 0.9 kWh yesterday '); ok('the peak hour of this morning does not', card('2026-12-25T10:00:00Z'), '4-5 AM 0.9 kWh ');

  // freezing
  const mow = (temp) => { const { w } = open(); Object.assign(w, { WX: { forecast: true, risk: 0 }, STATION: { temp, precipTotal: 0 }, renderReadiness() {}, renderWaterNeed() {}, statusColor: () => '' }); w.applyMowVerdict(); return w.WX.status + ' ' + (w.WX.why || ''); };
  ok('25 degrees is not mowing weather', mow(25), /^CAUTION Freezing \(25/); ok('60 degrees is', mow(60), 'YES ');

  // System Details names what the tile counts
  let o = open({ _grdStates: [{ entity_id: 'vacuum.robo', state: 'unavailable', attributes: { friendly_name: 'Robo' } }, { entity_id: 'sensor.hall_light_level', state: 'unknown', attributes: { friendly_name: 'Hall light level' } }, { entity_id: 'sensor.hall_temp', state: '60', attributes: {} }],
    hccNormallyUnknown: () => false, INV_SERVER: '', MOWER_OUT_OF_SERVICE: '' });
  o.w.guardianDetails();
  ok('System Details names the thing that does not answer', o.shown, /Robo<\/span><span[^>]*>Not answering/); ok('and the blank reading', o.shown, /Hall light level<\/span><span[^>]*>Blank reading/);

  // a device that never logged in
  o = open({ getHaToken: () => '', HA_NABU: '', AbortSignal: { timeout: () => null }, haFetch: async () => ({ ok: false, status: 401 }) });
  o.w.checkBeehive(false); await wait();
  ok('no login is not "offline"', o.els.beehiveTitle.textContent, 'Not logged in');
  ok('and its dot is not red', o.els.beehiveDot.style.background, 'var(--muted)');
  // the login line is a button inside the banner: here a new element is only its words
  const line = (w) => { w.famLine = (el, words) => { el.textContent = words; }; };
  o = open({ getHaToken: () => '' }); line(o.w); o.w.document.getElementById('acBanner'); o.w.loadAcRelay();
  ok('nor does the thermostat load for ever', o.w.document.getElementById('tsBanner').textContent, 'Log in to see the thermostat');
  const bits = { '#tab-car-status .wx-banner': { textContent: 'Loading' }, '#tab-car-status .wx-note': { textContent: '' } };
  o = open({ getHaToken: () => '', carPaintVin() {} }); line(o.w); o.w.document.querySelector = (q) => bits[q] || null; o.w.loadCar();
  ok('the car does not load for ever', bits['#tab-car-status .wx-banner'].textContent, /^Log in/);
  o = open({ INV_SERVER: '', scrollTo() {}, invWhere: () => Promise.resolve({ home: false, down: true, known: true }), invRender() {}, invLogin() {} }); o.w.invOpen(); await wait();
  ok('a guest is not told where the computer is', o.els.invWhere.textContent, 'The list of what is in the house.');

  console.log(fails ? 'pages-agree-test: ' + fails + ' FAILED' : 'pages-agree-test: all passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('  FAIL  ' + (e && e.stack)); process.exit(1); });
