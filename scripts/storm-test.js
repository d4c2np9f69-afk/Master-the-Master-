#!/usr/bin/env node
// STORM MODE AND THE STORM REPORT (2026-12-23). The page's own functions in plain node, no browser: which warning opens
// the storm panel, what it says when the Weather Service stops answering, and what the report makes of our station.
// Every storm in here is made up. None of these dates happened.
//   node scripts/storm-test.js
const path = require('path');
const { readPage, openPage } = require('./lib/page-functions');
const code = readPage(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), ['var FS_W', 'var FS_R', 'var FS_CELLS', 'var STORM ', 'var STORM_CALL', 'var WIND_AIR', 'var fpDrawn']);
let fails = 0;
const is = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want))); if (!ok) fails++; };
const NOW = '2026-04-10T23:00:00Z';                                                        // 6:00 PM Central, made up
const t = (m) => new Date(Date.parse(NOW) + m * 60000).toISOString();
function page(alerts, ok, clock) {
  const p = openPage(code, { clock: clock || NOW }), w = p.w, moves = [];
  const lines = { insertAdjacentElement: (where) => moves.push(where) };
  Object.assign(w, { ALERTS: alerts, ALERTS_OK: ok === undefined ? true : ok, setInterval: () => 7, clearInterval() {}, stormFacts() {}, _grdStates: [] });
  w.document.querySelector = (q) => (q === '#hero-guardian .sec-hero-guardian' ? lines : null);
  p.els.storm = { id: 'storm', hidden: true, innerHTML: '', className: '', compareDocumentPosition: () => 4 };
  return Object.assign(p, { moves });
}
// The panel's own numbers. rows = [how many minutes ago the hour began, its average]
async function baro(rows, clock) {
  const p = openPage(code, { clock: clock || NOW }), w = p.w, now = Date.parse(clock || NOW);
  Object.assign(w, { WIND_STUCK: null, WIND_AIR: null, _grdReadAt: now, _grdStates: [{ entity_id: w.FS_W + 'relative_pressure', state: '29.50', attributes: {}, last_updated: new Date(now).toISOString(), last_changed: new Date(now).toISOString() }],
    haStatsFetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ statistics: rows.map((r) => ({ start: new Date(now - r[0] * 60000).toISOString(), mean: r[1] })) }) }) });
  p.els.stBaro = { id: 'stBaro', textContent: 'barometer' };
  w.stormFacts(); await new Promise((r) => setTimeout(r, 20)); return p.els.stBaro.textContent;
}
const W = (event, ends = 30, onset = -5, more) => Object.assign({ event, onset: t(onset), ends: t(ends), sent: t(onset), instruction: 'TAKE COVER NOW! Move to a basement or an\ninterior room.', severity: 'Extreme' }, more);
const pick = (...l) => { const a = page(l).w.stormPick(l); return a && a.event; };

console.log('--- which warning opens it ---');
is('a wind advisory stays one line', pick(W('Wind Advisory')), null);
is('so do freeze, heat, red flag and wind chill', pick(W('Freeze Warning'), W('Heat Advisory'), W('Red Flag Warning'), W('Wind Chill Warning'), W('Flood Warning')), null);
is('a tornado watch opens it', pick(W('Tornado Watch', 300), W('Wind Advisory')), 'Tornado Watch');
is('a warning goes before the watch', pick(W('Tornado Watch', 300), W('Severe Thunderstorm Warning')), 'Severe Thunderstorm Warning');
is('a tornado goes before everything', pick(W('Severe Thunderstorm Warning'), W('Flash Flood Warning'), W('Tornado Warning', 10)), 'Tornado Warning');
is('one that is over does not', pick(W('Tornado Warning', -1)), null);
is('one for tonight stays a line until an hour before', [pick(W('Winter Storm Warning', 900, 300)), pick(W('Winter Storm Warning', 900, 50))], [null, 'Winter Storm Warning']);

console.log('--- what it says ---');
let p = page([W('Tornado Warning', 25)]); p.w.stormShow(false);
is('its name, what to do word for word, the minutes left', [/<b>Tornado Warning<\/b>/.test(p.els.storm.innerHTML), /TAKE COVER NOW! Move to a basement or an interior room\./.test(p.els.storm.innerHTML), p.els.stLeft.textContent, p.els.storm.hidden, p.els.storm.className], [true, true, '25 min left', false, 'storm']);
is('911 first, and nobody dialed by itself', /^<a href="tel:911" class="sos">/.test(p.els.storm.innerHTML.split('class="st-c">')[1]), true);
is('a watch is amber, with the time it ends', (() => { const q = page([W('Tornado Watch', 240)]); q.w.stormShow(false); return [q.els.storm.className, q.els.stLeft.textContent]; })(), ['storm warn', 'Until 10 PM']);
is('an alarm in the house stays above it', (() => { const q = page([W('Tornado Warning')]); q.w.stormShow(true); return q.moves; })(), ['afterend']);
is('no warning: nothing there', (() => { const q = page([]); return [q.w.stormShow(false), q.els.storm.hidden]; })(), [null, true]);
is('a name from outside cannot write into the page', (() => { const q = page([W('Tornado Warning <img src=x>', 25)]); q.w.stormShow(false); return /<img src=x>/.test(q.els.storm.innerHTML); })(), false);

console.log('--- the Weather Service stops answering in the middle of it ---');
p = page([W('Tornado Warning', 25)]); p.w.stormShow(false); p.w.ALERTS = []; p.w.ALERTS_OK = false;
is('its last warning stays up and the page says how old it is', [(p.w.stormShow(false) || {}).event, p.els.stNote.textContent], ['Tornado Warning', 'The Weather Service has not answered since 6:00 PM. This is its last word, not an all-clear.']);
p.w.ALERTS_OK = true;
is('it answers again and says it is over: gone', [p.w.stormShow(false), p.els.storm.hidden], [null, true]);

console.log('--- practice ---');
p = page([]); Object.assign(p.w, { hccSection() {}, hccScroll() {}, scrollTo() {}, fdDraw() { p.w.stormShow(false); } }); p.w.stormPractice();
is('it says PRACTICE and leaves the real list alone', [/<b>PRACTICE: Tornado Warning<\/b>/.test(p.els.storm.innerHTML), /No storm is out/.test(p.els.storm.innerHTML), p.w.ALERTS.length], [true, true, 0]);
is('in a practice no number dials', /href="tel:/.test(p.els.storm.innerHTML), false);
p.w.ALERTS = [W('Severe Thunderstorm Warning')]; p.w.stormShow(false);
is('a real warning ends the practice', [/<b>Severe Thunderstorm Warning<\/b>/.test(p.els.storm.innerHTML), /PRACTICE/.test(p.els.storm.innerHTML), p.w.STORM.test], [true, false, null]);

console.log('--- what the last storm did: which events belong together ---');
const M = (event, act, id, sent, onset, ends) => ({ event, sent: t(sent), onset: t(onset), ends: t(ends), vtec: '/O.' + act + '.KOHX.' + id + '.000000T0000Z-260411T0200Z/' });
const LIST = [M('Tornado Watch', 'NEW', 'TO.A.0742', -600, -600, -60), M('Tornado Watch', 'CON', 'TO.A.0742', -400, -400, -60), M('Tornado Watch', 'CAN', 'TO.A.0742', -300, -300, -60),
  M('Severe Thunderstorm Warning', 'NEW', 'SV.W.0100', -420, -420, -375), M('Wind Advisory', 'NEW', 'WI.Y.0004', -1200, -900, -120), M('Freeze Warning', 'NEW', 'FZ.W.0001', -3000, -2900, -2400), M('Tornado Watch', 'EXP', 'TO.A.0700', -5000, -5000, -4900)];
p = page([]); let s = p.w.stormLast(LIST);
is('one storm of three events, its freeze and the one of days ago left out', s.events.map((e) => e.event), ['Wind Advisory', 'Tornado Watch', 'Severe Thunderstorm Warning']);
is('a watch called off early ends when it was called off', [s.events[1].to.toISOString(), s.events[1].early, s.to.toISOString()], [t(-300), true, t(-120)]);
is('still going on: no report yet', p.w.stormLast([M('Tornado Watch', 'NEW', 'TO.A.0742', -60, -60, 60)]), null);
is('extended: it ends when the extension ends', p.w.stormLast([M('Flash Flood Warning', 'NEW', 'FF.W.0009', -300, -300, -200), M('Flash Flood Warning', 'EXT', 'FF.W.0009', -210, -210, -100)]).to.toISOString(), t(-100));
is('called off before it began: it never was', p.w.stormEvents([M('Winter Storm Warning', 'NEW', 'WS.W.0002', -300, 100, 500), M('Winter Storm Warning', 'CAN', 'WS.W.0002', -100, 100, 500)]), []);

console.log('--- what the last storm did: our own numbers ---');
const H = (f) => Array.from({ length: 24 }, (_, i) => Object.assign({ start: t(-1380 + i * 60) }, f(i)));
const facts = (rows, stuck) => { const q = page([]); let got; q.w.dsPaint = (o) => { got = o; }; q.w.WIND_STUCK = stuck || null; q.w.STORM.past = q.w.stormLast(LIST); const st = q.w.STORM.past;
  q.w.stormDraw(st, new Date(t(-1020)), new Date(t(0)), rows); return { text: q.els.srF.innerHTML.replace(/<\/div>/g, '; ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), lanes: got.lanes.map((l) => l.n), ev: q.els.dsEv.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }; };
const ROWS = [H((i) => ({ max: i === 15 ? 41.2 : 12 })), H((i) => ({ sum: i < 14 ? 0 : i < 18 ? (i - 13) * 0.2 : 0.8 })), H((i) => ({ mean: 29.6 - Math.abs(i - 16) * -0.02 })), H((i) => ({ mean: i < 16 ? 71 : 58 }))];
let r = facts(ROWS);
is('gust, rain, lowest barometer, fastest drop', r.text, 'Strongest gust 41 mph 10 AM, Fri, Apr 10; Rain 0.80 in from start to end; Lowest barometer 29.60 11 AM, Fri, Apr 10; Fastest drop 13° in 1 hour, by 11 AM, Fri, Apr 10;');
is('the events and the station share one line of time', r.lanes, ['Wind Advisory', 'Tornado Watch', 'Severe Thunderstorm Warning', 'Gusts', 'Rain', 'Barometer', 'Outside']);
is('the early end is said', /Tornado Watch until 1:00 PM, ended early by the Weather Service/.test(r.ev), true);
r = facts([[], [], [], []]);
is('the station was silent: nothing made up', [r.text, r.lanes.length], ['Strongest gust Not known no reading; Rain Not known no reading; Lowest barometer Not known no reading; Fastest drop Not known in temperature;', 3]);
r = facts([H(() => ({ max: 0 })), ROWS[1], ROWS[2], ROWS[3]], new Date(t(-1400)));
is('our wind sensor was stuck: its zeros are not "0 mph"', [/^Strongest gust Not known our wind sensor was stuck;/.test(r.text), r.lanes.includes('Gusts')], [true, false]);
r = facts([H((i) => ({ max: 900 })), H((i) => ({ sum: i < 5 ? 0 : 60 })), H(() => ({ mean: 2 })), H(() => ({ mean: 400 }))]);
is('impossible readings are thrown out', /900|60\.00|400/.test(r.text), false);

console.log('--- the barometer beside three hours ago ---');
process.exitCode = 1;   // until the last line is reached
(async () => {
  is('beside the hour whose middle is three hours ago', await baro([[320, 29.9], [260, 29.8], [200, 29.7], [140, 29.6], [80, 29.55]]), 'barometer, down 0.20 in 3 h');
  is('that hour is missing and only an older one is there: no comparison', await baro([[290, 29.9], [110, 29.6], [50, 29.55]]), 'barometer');
  is('an hour that lies too near is not three hours ago', await baro([[170, 29.9], [110, 29.6]]), 'barometer');
  is('the same number is steady, a higher one is up', [await baro([[210, 29.5]]), await baro([[210, 29.4]])], ['barometer, steady', 'barometer, up 0.10 in 3 h']);
  console.log(fails ? '\nstorm-test: ' + fails + ' FAILED' : '\nstorm-test: all pass'); process.exitCode = fails ? 1 : 0;
})();
