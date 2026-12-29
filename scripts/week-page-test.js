#!/usr/bin/env node
// week-page-test.js - "This week at 301" (js/week.js): right sums, what was not read is never shown as zero or as use,
// signed out it does not exist, and it fits every screen. All readings are made up (June 2026 is an example date).
// Usage: node scripts/week-page-test.js [--root <dir>] [--sums]      --sums = without the browser
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), crypto = require('crypto');
const { readPage, openPage } = require('./lib/page-functions');
const at = process.argv.indexOf('--root'), ROOT = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
let bad = 0, n = 0; const check = (name, ok, saw) => { n++; if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : '  -> ' + String(JSON.stringify(saw)).slice(0, 500))); };
const HOUR = 3600000, near = (a, b) => Math.abs(a - b) < 1e-6, SRC = fs.readFileSync(path.join(ROOT, 'js/week.js'), 'utf8').replace(/\r\n/g, '\n'), PAGE = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const { w } = openPage(readPage(ROOT, []), { clock: '2026-06-17T17:00:00Z' }); vm.runInContext(SRC.replace("'use strict';", ''), w);
const STAT = vm.runInContext('WEEK.STAT', w), b = w.weekDays(Date.parse('2026-06-17T17:00:00Z'));
// a counter: per(i) = what hour i of the two weeks used; skip(i) = no row for that hour
const count = (per, skip) => { const l = []; let s = 1000; for (let i = -1; i < 336; i++) { if (i >= 0) s += per(i); if (!(skip && skip(i))) l.push({ start: new Date(b[0] + i * HOUR).toISOString(), sum: s }); } return l; };
const read = (f, skip) => { const l = []; for (let i = 0; i < 336; i++) if (!(skip && skip(i))) l.push(Object.assign({ start: new Date(b[0] + i * HOUR).toISOString() }, f(i))); return l; };
const meter = (k, l, away) => w.weekMeter(l, b, STAT[k][1], STAT[k][2], away);

// ── the sums
check('fifteen midnights at the house, the last is this morning', b.length === 15 && b[14] === Date.parse('2026-06-17T05:00:00Z') && b[13] === Date.parse('2026-06-16T05:00:00Z'), b.map((t) => new Date(t).toISOString()));
check('the week is named by its first and last whole day', w.wkSpan(b, 1) === 'June 10 to 16' && w.wkSpan(b, 0) === 'June 3 to 9', [w.wkSpan(b, 1), w.wkSpan(b, 0)]);
const fall = w.weekDays(Date.parse('2026-11-05T18:00:00Z')); check('the change to winter time: still midnights, one week is an hour longer', fall.every((t) => w.houseParts(t).h === 0) && w.weekHours(fall, 1) === 169 && w.weekHours(fall, 0) === 168, [w.weekHours(fall, 0), w.weekHours(fall, 1)]);
let m = meter('power', count((i) => (i < 168 ? 1 : 1.5)));
check('electric: 168 hours of 1.5, beside 168 of 1', near(m.now.sum, 252) && near(m.was.sum, 168) && m.now.full && m.was.full && near(m.day[7].v, 36), m);
check('the comparison is said in words', w.wkBeside(m, ' kWh', 0) === '84 kWh more than the week before (168 kWh).', w.wkBeside(m, ' kWh', 0));
m = meter('water', count(() => 2, (i) => i >= 200 && i < 230));
check('an outage: its hours are missing, and the jump after it is not use', near(m.now.sum, (168 - 31) * 2) && m.now.hours === 137 && !m.now.full && near(m.day[8].v, 16), [m.now, m.day[8]]);
check('an outage is said, and the weeks are not compared', /^1\.3 of 7 days missing: the meter was not read then\.$/.test(w.wkRead(m.now, 'the meter')) && /^The week before, all seven days/.test(w.wkBeside(m, ' gallons', 0)), [w.wkRead(m.now, 'the meter'), w.wkBeside(m, ' gallons', 0)]);
let l = count(() => 2); l.forEach((r, i) => { if (i > 250) r.sum -= 1500; }); m = meter('water', l);
check('a counter that starts again takes nothing away and adds nothing', near(m.now.sum, 167 * 2) && m.now.hours === 167, m.now);
m = meter('water', count((i) => (i === 300 ? 5000 : 2))); check('more than a pipe can carry in one hour is not counted', near(m.now.sum, 167 * 2), m.now);
m = meter('water', count((i) => (i >= 170 && i < 200 ? 0 : 2))); check('water: hours with nothing used are a real zero', near(m.now.sum, 138 * 2) && m.now.full, m.now);
m = meter('water', count((i) => (i >= 170 && i < 200 ? 0 : i === 200 ? 90 : 2))); check('water: a day of nothing and then a big jump is a meter that was away', near(m.now.sum, 137 * 2) && m.now.hours === 137, m.now);
l = count((i) => (i > 300 ? 0 : 2)); check('water: not heard to this minute is not zero use', meter('water', l, true).now.hours === 133 && meter('water', l, false).now.hours === 168, meter('water', l, true).now);
m = meter('power', count((i) => (i > 320 ? 0 : 1))); check('electric: an hour the company has not sent is not a zero', m.now.hours === 153 && near(m.now.sum, 153), m.now);
m = meter('gas', count(() => .1, (i) => i < 168)); check('no week before: it says no record', w.wkBeside(m, ' ccf', 1) === 'The week before: no record.', w.wkBeside(m, ' ccf', 1));
m = meter('gas', count(() => .1, (i) => i < 100)); check('part of a week before is not compared', /^The week before has 4\.2 of 7 days missing/.test(w.wkBeside(m, ' ccf', 1)), w.wkBeside(m, ' ccf', 1));
check('no answer is not an empty record', w.weekMeter(null, b, 5) === null && w.weekMeter([], b, 5).now.hours === 0, 0);
const temp = (i) => ({ min: 50 + i % 24, max: 52 + i % 24, mean: 51 + i % 24 });
l = read(temp); l[180].max = 400; l[181].min = -70; m = w.weekRead(l, b, -20, 115); check('a temperature that cannot be is left out', m.now.min.lo === 50 && m.now.max.hi === 75 && m.now.hours === 166, [m.now.min, m.now.max, m.now.hours]);

const T = (s) => new Date(b[7] + s * 60000).toISOString(), heat = (t, act, state) => ({ last_updated: T(t), state: state || 'heat', attributes: { hvac_action: act } });
let h = w.weekHeatDay([heat(-20, 'heating'), heat(10, 'idle'), heat(60, 'heating'), heat(65, 'heating'), heat(80, 'fan'), heat(200, 'idle', 'unavailable'), heat(260, 'heating'), heat(270, 'idle')], b[7], b[8]);
check('furnace: 10 + 20 + 10 minutes, three times, and the outage is not known', near(h.heat, 40 * 60000) && h.runs.length === 3 && near(h.known, (200 + 10 + 180) * 60000), h);
h = w.weekHeat([null, null, null, null, null, null, null].concat([0, 1, 2, 3, 4, 5, 6].map((d) => { const r = []; for (let k = 0; k < 24; k++) r.push({ last_updated: new Date(b[7 + d] + k * HOUR).toISOString(), state: 'heat', attributes: { hvac_action: k < 2 ? 'heating' : 'idle' } }); return r; })), b);
check('furnace: two hours a day are 14 in the week, and no week before', near(h.now.sum, 14) && h.now.runs.length === 7 && h.now.full && w.wkBeside(h, ' hours', 1) === 'The week before: no record.', [h.now, w.wkBeside(h, ' hours', 1)]);
const heatDay = (d) => Array.from({ length: 24 }, (_, k) => heat(d * 1440 + k * 60, k < 2 ? 'heating' : 'idle')), week = (at, v) => Array.from({ length: 14 }, (_, i) => (i === at ? v : heatDay(i - 7)));
const heatCard = (x) => w.weekCards({ b, heat: x }).find((c) => c.id === 'heat'), late = w.weekHeat(week(9, false), b), kept = w.weekHeat(week(9, null), b);
check('furnace: a day the house did not answer for is not a thermostat that was not read', /^1 of 7 days missing: the house did not answer for one of them just now\.$/.test(heatCard(late).m) && /^1 of 7 days missing: the thermostat was not read then\.$/.test(heatCard(kept).m), [heatCard(late).m, heatCard(kept).m]);
check('furnace: nothing kept is not "did not answer"', heatCard(w.weekHeat(Array(14).fill(null), b)).s === 'Nothing was recorded this week.' && w.weekHeat(Array(14).fill(false), b) === null, 0);
{ const tap = w.wkTap; let say; w.wkTap = (v, n, at, f) => { say = f; }; heatCard(late).draw({ clientWidth: 800, clientHeight: 500, style: {}, innerHTML: '', setAttribute() {}, parentNode: { querySelector: () => null } }); w.wkTap = tap; check('furnace: a day that was not read does not say "0.0 hours of heat"', say(2) === 'Friday: not read' && say(3) === 'Saturday: 2.0 hours of heat', [say(2), say(3)]); }
const door = (...x) => x.map(([t, s]) => ({ last_changed: T(t), state: s }));
let d = w.weekDoor(door([-9, 'off'], [5, 'on'], [6, 'off'], [6.5, 'on'], [7, 'off'], [30, 'on'], [31, 'off']), b[7], b[14]); check('doors: opened again within a minute and a half is the same opening', d.n === 2 && d.dark === 0, d);
d = w.weekDoor(door([-9, 'on'], [4, 'off'], [9, 'unavailable'], [99, 'off'], [120, 'unavailable'], [130, 'on']), b[7], b[14]); check('doors: open since before, or back after an outage, is no opening', d.n === 0 && near(d.dark, 100 * 60000), d);

// ── the cards
const full = () => ({ b, out: w.weekRead(read(temp), b, -20, 115), ins: w.weekRead(read(() => ({ min: 68, max: 70, mean: 69 })), b, 30, 110), gust: w.weekRead(read((i) => ({ min: 0, max: i % 30, mean: 3 })), b, 0, 120),
  rain: meter('rain', count((i) => (i === 230 ? .6 : 0))), power: meter('power', count((i) => 1 + i % 24 / 10)), water: meter('water', count(() => 5)), gas: meter('gas', count(() => .1)), ltg: meter('ltg', count((i) => (i === 231 ? 6 : 0))), heat: h, doors: [{ name: 'Front Door', n: 9, dark: 0 }, { name: 'Garage door', n: 3, dark: 0 }] });
// a day read for only a few hours: Saturday the 13th (day 10) from midnight to 6 AM
{ const few = (i) => i >= 246 && i < 264, card = (k, l) => { const D = { b }; D[k] = l; return w.weekCards(D).find((c) => c.id === k); };
  const drawn = (c) => { const tap = w.wkTap, rd = { textContent: '' }; let say; w.wkTap = (v, n, a, f) => { say = f; }; const v = { clientWidth: 800, clientHeight: 500, style: {}, innerHTML: '', setAttribute() {}, parentNode: { querySelector: () => rd }, querySelector: () => null }; c.draw(v); w.wkTap = tap; return { dash: (v.innerHTML.match(/stroke-dasharray/g) || []).length, say, rd: rd.textContent }; };
  const DASH = 'Dashed: a day that was read only in part.', gust = (skip) => w.weekRead(read(() => ({ min: 1, max: 12, mean: 6 }), skip), b, 0, 150), six = heatDay(3).slice(0, 4);
  for (const [k, l, whole, want] of [['gas', meter('gas', count(() => .1, few)), meter('gas', count(() => .1)), 'Saturday: 0.6 ccf, read for 6 of 24 hours, 2.4 the week before'], ['rain', meter('rain', count(() => .01, few)), meter('rain', count(() => .01)), 'Saturday: 0.06 inches, read for 6 of 24 hours'],
    ['heat', w.weekHeat(week(10, six), b), w.weekHeat(week(99), b), 'Saturday: 2.0 hours of heat, read for 6 of 24 hours'], ['gust', gust(few), gust(), 'Saturday: up to 12 mph, at 12 AM, read for 6 of 24 hours']]) {
    const x = drawn(card(k, l)), y = drawn(card(k, whole));
    check(k + ': a day read for six hours is dashed and says so', x.dash === 1 && x.say(3) === want && x.rd.indexOf(DASH) === 0, [x.dash, x.say(3), x.rd]);
    check(k + ': a week read to the end has no dashes', y.dash === 0 && !/read for/.test(y.say(3)) && !/Dashed/.test(y.rd), [y.dash, y.say(3), y.rd]); }
}
const DAY = /(mon|tues|wednes|thurs|fri|satur|sun)day|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/, svg = () => ({ clientWidth: 800, clientHeight: 500, style: {}, innerHTML: '', setAttribute() {}, parentNode: { querySelector: () => ({ textContent: '' }) }, querySelector: () => null });
const words = (c) => { const v = svg(); if (c.draw) c.draw(v); return [c.k, c.n, c.s, c.c, c.m, c.html ? c.html() : '', v.innerHTML].join(' | '); };
let cards = w.weekCards(full());
check('twelve pages, from the cover to the table', cards.map((c) => c.id).join() === 'cover,out,ins,heat,gas,power,water,rain,gust,doors,best,all', cards.map((c) => c.id));
check('nothing on any page is NaN, undefined or Infinity', cards.every((c) => !/NaN|undefined|Infinity|null/.test(words(c))), cards.filter((c) => /NaN|undefined|Infinity|null/.test(words(c))).map(words));
check('electric, water, doors and inside: the week only, no day anywhere', ['power', 'water', 'doors', 'ins'].every((id) => !DAY.test(words(cards.find((c) => c.id === id)))), cards.filter((c) => /power|water|doors|ins/.test(c.id)).map(words).join('\n').match(DAY));
check('the moments are the sky, the rain and the furnace only', !/door|water|kwh|electric|inside|gallon/i.test(w.weekMoments(full()).join(' ')) && w.weekMoments(full()).length >= 5, w.weekMoments(full()));
let none = w.weekCards({ b, out: null, ins: null, gust: null, rain: null, power: null, water: null, gas: null, ltg: null, heat: null, doors: null });
check('the house did not answer: every page says so, and shows no number', none.filter((c) => !/cover|best|all/.test(c.id)).every((c) => c.none && /did not answer/.test(c.s) && !/\d/.test(c.n)) && !/\d (kWh|gal|ccf)/.test(words(none[none.length - 1])), none.map((c) => c.s));
const old = full(); ['power', 'gas', 'rain'].forEach((k) => { old[k] = meter(k, count(() => .1, (i) => i < 168)); }); old.water = meter('water', count(() => 5, (i) => i < 168)); old.out = w.weekRead(read(temp, (i) => i < 168), b, -20, 115);
check('the table says how much is missing, and only where it is', !/missing/.test(w.weekTable(full())) && (w.weekTable(Object.assign(full(), { gas: meter('gas', count(() => .1, (i) => i >= 200 && i < 247)) })).match(/2 of 7 days missing/g) || []).length === 1, w.weekTable(full()));
cards = w.weekCards(old); check('no week before: every page that compares says no record', ['out', 'gas', 'power', 'water', 'rain'].every((id) => /no record/.test(cards.find((c) => c.id === id).c)) && /no record/.test(words(cards.find((c) => c.id === 'water'))), cards.map((c) => c.c));

check('"10 PM" and "17.3 hours" stay on one line', w.wkTie('Tuesday, 10 PM (17.3 hours). 5 inches') === 'Tuesday, 10\u00a0PM (17.3\u00a0hours). 5\u00a0inches', w.wkTie('Tuesday, 10 PM (17.3 hours).'));

// ── the file and the button
const print = crypto.createHash('sha256').update(SRC).digest('hex').slice(0, 10), used = (/js\/week\.js\?v=([0-9a-f]+)/.exec(PAGE) || [])[1];
check('index.html asks for this very file (v=' + print + ')', used === print, used);
check('the page may be opened on the site, and is not written into index.html', /^\/js\/week\.js \/js\/week\.js 200$/m.test(fs.readFileSync(path.join(ROOT, '_redirects'), 'utf8')) && !/<script[^>]+week\.js/.test(PAGE), 0);

(async () => {
  { // the furnace days are read one by one: one gets no answer, the page is closed and opened again
    const { w } = openPage(readPage(ROOT, []), { clock: '2026-06-17T17:00:00Z' }); vm.runInContext(SRC.replace("'use strict';", ''), w); const asked = []; let deaf = b[9];
    Object.assign(w, { AbortSignal: { timeout: () => null }, getHaToken: () => 'made-up', weekShow() {}, hccDoorSensors: () => [], haStatsFetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ statistics: [] }) }),
      haFetch: (u) => { if (!/climate/.test(u)) return Promise.resolve({ ok: true, json: () => Promise.resolve([]) }); const a = Date.parse(/period\/([^?]+)/.exec(u)[1]); asked.push(a); return Promise.resolve(a === deaf ? { ok: false, status: 502 } : { ok: true, json: () => Promise.resolve([heatDay((a - b[7]) / (24 * HOUR))]) }); } });
    w.WEEK.open = true; await w.weekLoad(); const one = w.WEEK.d.heat, first = asked.length; deaf = 0; await w.weekLoad(); const two = w.WEEK.d.heat; await w.weekLoad();
    check('furnace: opened again it asks for the day without an answer, only that one, and then no more', first === 14 && near(one.now.sum, 12) && asked.slice(14).join() === String(b[9]) && near(two.now.sum, 14) && two.now.full, [first, one.now, asked.slice(14), two.now]);
  }
  if (process.argv.includes('--sums')) return;
  const { chromium } = require('playwright'), asked = [], ID = {}; Object.keys(STAT).forEach((k) => { ID[STAT[k][0]] = k; });
  let slow = false;
  const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'), json = (o) => { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(o)); }; if (u.pathname !== '/') asked.push(u.pathname + u.search);
    if (u.pathname === '/') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end(PAGE); }
    if (u.pathname === '/js/week.js') { r.setHeader('Content-Type', 'text/javascript'); return r.end(SRC); }
    if (u.pathname === '/api/ha-stats') { const k = ID[u.searchParams.get('statistic_id')], a = Date.parse(u.searchParams.get('start_time')), z = Date.parse(u.searchParams.get('end_time')), o = []; let s = 100;
      for (let t = Math.ceil(a / HOUR) * HOUR, i = 0; t < z; t += HOUR, i++) { s += { power: 1.2, water: 4, gas: .1, rain: i % 50 ? 0 : .2, ltg: i === 200 ? 3 : 0 }[k] || 0; o.push({ start: new Date(t).toISOString(), sum: s, min: 40 + i % 24, max: 42 + i % 24, mean: 41 + i % 24 }); } return json({ statistics: o }); }
    if (u.pathname === '/api/ha') { const p = u.searchParams.get('path') || ''; if (p === '/api/states') return json([{ entity_id: 'binary_sensor.front_door_contact', state: 'off', attributes: { friendly_name: 'Front Door Contact', device_class: 'door' } }, { entity_id: 'binary_sensor.garage_door_down_contact', state: 'off', attributes: {} }, { entity_id: 'sensor.water_meter_last_seen', state: new Date().toISOString(), attributes: {} }]);
      if (/history\/period/.test(p)) { const a = Date.parse(/period\/([^?]+)/.exec(p)[1]), e = (/filter_entity_id=([^&]+)/.exec(p) || [])[1] || ''; if (/climate/.test(e)) return json([Array.from({ length: 48 }, (_, i) => ({ entity_id: 'climate.hcc_thermostat', state: 'heat', last_updated: new Date(a + i * HOUR / 2).toISOString(), attributes: { hvac_action: i % 6 ? 'idle' : 'heating' } }))]);
        return json(decodeURIComponent(e).split(',').map((id) => ['off', 'on', 'off', 'on', 'off'].map((s, i) => ({ entity_id: id, state: s, last_changed: new Date(a + (i - 1) * HOUR).toISOString() })))); }
      return json(p === '/api/' ? { message: 'API running.' } : {}); }
    r.statusCode = 404; r.end('{}'); });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s)); const url = 'http://127.0.0.1:' + srv.address().port + '/', br = await chromium.launch(), errs = [];
  const open = async (width, height, o) => { o = o || {}; const c = await br.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: 'block', timezoneId: 'America/Chicago', reducedMotion: o.still ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.on('pageerror', (e) => { if (/week|wk/i.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await p.addInitScript(([k, d]) => { if (k) { localStorage.setItem('ha_token', k); localStorage.setItem('ctrl_token', k); } localStorage.setItem('hcc_theme', d ? 'dark' : 'light'); }, [o.out ? '' : 'a-key', !!o.dark]);
    await p.goto(url, { waitUntil: 'load' }); return p; };
  const loaded = (p) => p.waitForFunction(() => typeof WEEK !== 'undefined' && WEEK.d && Object.keys(WEEK.STAT).concat('heat', 'doors').every((k) => WEEK.d[k] !== undefined), null, { timeout: 20000 });

  let p = await open(390, 844, { out: 1 }); await p.waitForTimeout(3000);
  let r = await p.evaluate(() => { const before = !!document.getElementById('weekBtn'); if (typeof fpTiles === 'function') fpTiles([{ entity_id: 'sensor.x', state: '1', attributes: {} }]); const now = !!document.getElementById('weekBtn'); weekGo(); return { before, now }; }); await p.waitForTimeout(600);
  check('signed out: no button, and nothing is read', !r.before && !r.now && !asked.some((a) => /week\.js/.test(a)) && !(await p.$('#week')), [r, asked.filter((a) => /week/.test(a))]);
  const was = asked.length; r = await p.evaluate(async (src) => { (0, eval)(src.replace("'use strict';", '')); weekOpen(); await new Promise((s) => setTimeout(s, 600)); return { box: !!document.getElementById('week') }; }, SRC);
  check('signed out: even with the file in hand it does not open and asks the house nothing', !r.box && !asked.slice(was).some((a) => /ha-stats|history/.test(a)), [r, asked.slice(was)]); await p.context().close();

  for (const [name, width, height, o] of [['phone', 390, 844], ['iPad', 820, 1180, { dark: 1 }], ['kitchen iPad', 1024, 768], ['TV', 1536, 864, { dark: 1, still: 1 }]]) {
    asked.length = 0; p = await open(width, height, o); await p.waitForSelector('#weekBtn', { state: 'attached', timeout: 20000 });
    check(name + ': signed in there is one button, and the file is not read before it is touched', (await p.$$('#weekBtn')).length === 1 && !asked.some((a) => /week\.js/.test(a)), asked);
    r = await p.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; const q = document.getElementById('weekBtn').getBoundingClientRect(); return { h: q.height, over: q.right - innerWidth }; }); check(name + ': the button can be touched and fits', r.h >= 44 && r.over <= 0, r);
    await p.evaluate(() => { const e = document.getElementById('weekBtn'); e.focus(); e.click(); }); await loaded(p); const pages = [];
    const len = await p.evaluate(() => WEEK.cards.length);
    for (let i = 0; i < len; i++) { await p.evaluate((k) => { WEEK.i = k; weekShow(false, 'next'); }, i); await p.waitForTimeout(700); await p.evaluate(() => Promise.all(document.querySelector('.wk-p:not(.out)').getAnimations().map((a) => a.finished)));   // it has slid in
      pages.push(await p.evaluate(() => { const s = document.querySelector('.wk-p:not(.out)'), box = document.getElementById('week'), out = [];
        const lim = innerWidth + 1; s.querySelectorAll('p,li,td,th,text,time,button').forEach((e) => { const q = e.getBoundingClientRect(); if (q.width && (q.right > lim || q.left < -1) && !e.closest('.wk-hid')) out.push(e.textContent.slice(0, 30)); });
        const tiny = []; box.querySelectorAll('p,li span,li b,time,td,th,text,.wk-bot span,button').forEach((e) => { const t = e.textContent.trim(); if (!t || !e.getBoundingClientRect().width || e.querySelector('.wk-hid') || e.closest('.wk-p.out')) return; const px = parseFloat(getComputedStyle(e).fontSize) * (e.closest('svg') ? e.getScreenCTM().a : 1); if (px < 17.9) tiny.push(t.slice(0, 20) + ' ' + px); });
        const head = s.querySelector('.wk-n'), mate = s.querySelector('.wk-x,.wk-g'), hr = document.createRange(); hr.selectNodeContents(head); const hq = hr.getBoundingClientRect(), mq = mate && mate.getBoundingClientRect(), over = !!mq && hq.right > mq.left - 20 && hq.bottom > mq.top && hq.top < mq.bottom;
        return { cut: s.querySelector('.wk-k').getBoundingClientRect().top < document.querySelector('.wk-stage').getBoundingClientRect().top || s.scrollHeight > s.clientHeight + 1, tiny, over, id: s.dataset.id, n: document.querySelectorAll('.wk-p:not(.out)').length, side: Math.max(s.scrollWidth - s.clientWidth, box.scrollWidth - innerWidth, document.documentElement.scrollWidth - innerWidth), out, small: [...box.querySelectorAll('button')].filter((x) => { const q = x.getBoundingClientRect(); return q.width < 44 || q.height < 44 || q.bottom > innerHeight + 1 && !x.closest('.wk-p'); }).map((x) => x.className), pic: [...s.querySelectorAll('.wk-g svg')].map((v) => v.clientHeight) }; })); }
    check(name + ': all pages open, one at a time', pages.length >= 12 && new Set(pages.map((x) => x.id)).size === pages.length && pages.every((x) => x.n === 1), pages.map((x) => [x.id, x.n]));
    check(name + ': nothing scrolls sideways and no word leaves the screen', pages.every((x) => x.side <= 0 && !x.out.length), pages.filter((x) => x.side > 0 || x.out.length));
    check(name + ': every button is 44 or more', pages.every((x) => !x.small.length), pages.filter((x) => x.small.length));
    check(name + ': every page fits, from its name at the top to the last word', pages.every((x) => !x.cut), pages.filter((x) => x.cut).map((x) => x.id));
    check(name + ': the big words keep clear of the picture beside them', pages.every((x) => !x.over), pages.filter((x) => x.over).map((x) => x.id));
    if (width === 1536) check(name + ': no word under 18 on the TV', pages.every((x) => !x.tiny.length), pages.filter((x) => x.tiny.length).map((x) => [x.id, x.tiny]));
    check(name + ': every picture has room', pages.every((x) => x.pic.every((y) => y >= 80)), pages.map((x) => [x.id, x.pic]));
    if (width === 390) {
      await p.evaluate(() => { WEEK.i = 0; weekShow(false); }); const seen = () => p.evaluate(() => WEEK.i);
      const swipe = (a, z) => p.evaluate(([a, z]) => { const s = document.querySelector('.wk-stage'), f = (t, x) => s.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: 400, isPrimary: true, bubbles: true, pointerType: 'touch' })); f('pointerdown', a); f('pointerup', z); }, [a, z]);
      await swipe(300, 100); const a1 = await seen(); await swipe(100, 300); const a2 = await seen(); check('a swipe turns the page and back', a1 === 1 && a2 === 0, [a1, a2]);
      await p.keyboard.press('ArrowRight'); const a3 = await seen(); await p.keyboard.press('Escape'); r = await p.evaluate(() => ({ hid: document.getElementById('week').hidden, on: document.activeElement.id, roll: document.documentElement.style.overflow })); check('the arrow key turns, Escape closes and gives the button back', a3 === 1 && r.hid && r.on === 'weekBtn' && !r.roll, [a3, r]);
      await p.evaluate(() => { WEEK.TURN = 400; weekOpen(); document.querySelector('.wk-go').click(); }); await p.waitForTimeout(1500); const a4 = await seen(); await p.click('.wk-pl'); const a5 = await seen(); await p.waitForTimeout(900); const a6 = await seen(); check('Play turns the pages, Pause stops them', a4 >= 2 && a5 === a6, [a4, a5, a6]);
      await p.evaluate(() => { WEEK.i = WEEK.cards.length - 1; weekPlay(true); }); await p.waitForTimeout(550); check('Play starts again after the last page', (await seen()) <= 1, await seen()); await p.evaluate(() => { WEEK.i = 2; weekShow(false); weekPlay(true); Object.defineProperty(document, 'hidden', { get: () => !!window.dark, configurable: true }); window.dark = true; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(1000); const h1 = await seen(); await p.evaluate(() => { window.dark = false; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(600); const h2 = await seen(); check('Play waits while the screen is hidden, and goes on after', h1 === 2 && h2 > 2, [h1, h2]);
      await p.evaluate(() => { weekPlay(true); weekClose(); window.turns = 0; const o = weekTurn; weekTurn = function(){ window.turns++; return o.apply(null, arguments); }; }); await p.waitForTimeout(1000); r = await p.evaluate(() => ({ t: window.turns, play: WEEK.play, left: document.querySelector('.wk-stage').children.length, moving: document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#week')).length })); check('closed: nothing turns, nothing is drawn, nothing moves', !r.t && !r.play && !r.left && !r.moving, r);
      const before = asked.length; await p.evaluate(() => { WEEK.d = null; WEEK.busy = {}; weekOpen(); weekClose(); }); await p.waitForTimeout(1500); check('closed while it reads: it stops asking', asked.slice(before).filter((a) => /ha-stats|climate/.test(a)).length <= 4, asked.length - before);
      await p.evaluate(() => { weekOpen(); }); await loaded(p); check('opened again it reads the rest', await p.evaluate(() => weekCards(WEEK.d).every((c) => !c.none)), 0); await p.evaluate(() => weekClose());
    }
    if (o && o.still) { await p.evaluate(() => { WEEK.i = 3; weekShow(false, 'next'); }); r = await p.evaluate(() => [...document.querySelectorAll('#week *')].filter((e) => getComputedStyle(e).animationName !== 'none').map((e) => e.className.baseVal || e.className)); check('reduced motion: nothing moves', !r.length, r); }
    await p.context().close();
  }
  // The wall screen (?kiosk=1) goes round the app by itself.
  for (const out of [1, 0]) { asked.length = 0; const c = await br.newContext({ viewport: { width: 1536, height: 864 }, serviceWorkers: 'block', timezoneId: 'America/Chicago' }); p = await c.newPage(); p.on('pageerror', (e) => { if (/week|wk/i.test(e.stack || '')) errs.push(e.message); }); await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await p.addInitScript((k) => { if (k) { localStorage.setItem('ha_token', k); localStorage.setItem('ctrl_token', k); } }, out ? '' : 'a-key'); await p.goto(url + '?kiosk=1&rot=6', { waitUntil: 'load' });
    if (out) { await p.waitForTimeout(3000); check('wall screen, not signed in: no button', !(await p.$('#weekBtn')) && !asked.some((a) => /week\.js/.test(a)), asked); await c.close(); continue; }
    await p.waitForSelector('#weekBtn', { state: 'attached', timeout: 20000 }); let tabs = 0; await p.mouse.move(5, 5); for (; tabs < 80; tabs++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.id === 'weekBtn')) break; }
    console.log('       wall screen: ' + (tabs + 1) + ' x Tab to the button'); check('wall screen, signed in: the button is reached and opened with keys alone', tabs < 80, tabs); await p.keyboard.press('Enter'); await loaded(p);
    await p.evaluate(() => { WEEK.TURN = 1500; }); await p.keyboard.press('Enter'); check('wall screen: Enter plays the week', await p.evaluate(() => WEEK.play !== 0 && WEEK.i === 1), await p.evaluate(() => [WEEK.play, WEEK.i]));
    await p.waitForTimeout(12500); r = await p.evaluate(() => ({ open: WEEK.open, i: WEEK.i, on: document.querySelector('.hcc-section.active').id })); check('wall screen: its own round waits while the week plays', r.open && r.i >= 6 && r.on === 'section-home', r);
    r = await p.evaluate(() => { const q = [...document.querySelectorAll('.wk-seg i,.wk button')].map((e) => e.getBoundingClientRect()).filter((x) => x.width), k = document.getElementById('kioskChrome').getBoundingClientRect(); return q.filter((x) => x.right > k.left && x.left < k.right && x.bottom > k.top && x.top < k.bottom).length; }); check('wall screen: nothing lies under its own exit button', !r, r);
    await p.evaluate(() => { WEEK.i = WEEK.cards.length - 1; weekShow(false); }); await p.waitForTimeout(2200); check('wall screen: after the last page the week closes by itself', !(await p.evaluate(() => WEEK.open)), 0);
    await p.evaluate(() => weekOpen()); await p.waitForTimeout(17000); check('wall screen: left alone and not playing, it closes and the round goes on', !(await p.evaluate(() => WEEK.open)), 0); await c.close(); }
  check('no error in the page', !errs.length, errs); await br.close(); srv.close();
})().catch((e) => check('the browser part ran', false, e.stack)).then(() => { console.log(`\nweek-page-test: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0); });
