#!/usr/bin/env node
// ONE TRUTH EVERYWHERE (2026-12-25). 301 GUARDIAN said "One thing needs you" while the 3D house on HMAP said "Three things to look
// at": the front page and the map each had their own rule. Now houseNeeds() in index.html decides alone what needs you (a person has
// to do something) and what is worth a look (it does not answer, or a machine is off), and every view asks it. Here one made-up house
// is given to all of them: the front page, the map inside the app, the map opened on its own. Same counts, same names, same words.
// No browser.   node scripts/one-truth-test.js [folder with another copy of the site]
const fs = require('fs'), path = require('path'), vm = require('vm'), { readPage, openPage } = require('./lib/page-functions');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), PLAN = path.join(DIR, 'docs/house-plan'), read = (f) => fs.readFileSync(path.join(PLAN, f), 'utf8').replace(/\r/g, '');
let fails = 0; const ok = (n, good, got) => { if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got))); };
const DAY = Date.parse('2030-01-15T18:00:00Z'), NIGHT = Date.parse('2030-01-16T05:00:00Z');   // noon and 11 PM at the house
const page = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), code = readPage(DIR, ['var FD_CARD', 'var MOWER_OUT_OF_SERVICE', 'var INV_SERVER'].filter((v) => page.includes('\n' + v)));

/* ---- the made-up house: every reading the map knows, quiet and in order ---- */
const src = read('plan-live.js'), ids = [...new Set(src.match(/\b(binary_sensor|sensor|cover|climate|siren|vacuum|media_player|light|switch|camera|alarm_control_panel|lock)\.[a-z0-9_]+[a-z0-9]\b/g))];
const helpers = [...src.matchAll(/\b(Z|LK|MO)\('([a-z0-9_]+)'/g)];
function house(now, change) {
  const S = {}, ago = (m) => new Date(now - m * 60000).toISOString();
  const put = (id, state, a) => { S[id] = { entity_id: id, state, attributes: Object.assign({ friendly_name: id.split('.')[1].replace(/_/g, ' ').replace(/\b\w/, (c) => c.toUpperCase()) }, a), last_changed: ago(600), last_updated: ago(2), last_reported: ago(2) }; };
  ids.forEach((id) => put(id, /^(sensor)/.test(id) ? (/(last_seen|heartbeat)$/.test(id) ? ago(9) : '50') : /^(media_player|vacuum|camera)/.test(id) ? 'idle' : /^cover/.test(id) ? 'closed' : /^climate/.test(id) ? 'heat' : /_(online|state)$|remote_ui$/.test(id) ? 'on' : 'off'));
  helpers.forEach(([, k, n]) => { if (k === 'MO') return put('binary_sensor.' + n + '_motion', 'off'); put('binary_sensor.' + n + (k === 'Z' ? '_contact' : '_water_leak'), 'off', { device_class: k === 'Z' ? 'door' : 'moisture' }); put('binary_sensor.' + n + '_battery_low', 'off'); put('sensor.' + n + '_battery', '80'); });
  put('sensor.hcc_studio_lab_ready', '20', { fail: 0, wait: 0, checked: ago(5) }); put('input_boolean.grandfather_clock', 'on');
  put('climate.hcc_thermostat', 'heat', { current_temperature: 68 }); put('sensor.my_weather_station_temperature', '40', { unit_of_measurement: '°F' });
  put('binary_sensor.smoke_and_co2_smoke_alarm', 'off', { device_class: 'smoke' }); put('binary_sensor.smoke_and_co2_co_alarm', 'off', { device_class: 'carbon_monoxide' }); put('binary_sensor.smoke_and_co2_online', 'on'); put('sensor.smoke_and_co2_last_seen', ago(60)); put('binary_sensor.smoke_and_co2_lost', 'off');
  Object.keys(change || {}).forEach((id) => { if (change[id] === null) delete S[id]; else put(id, change[id], (S[id] || {}).attributes); });
  return Object.values(S);
}
const text = (el) => (el.textContent || '') + (el.kids || []).map(text).join('');
const box = () => { const e = { kids: [], style: {}, className: '', dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => true }, setAttribute() {}, appendChild(c) { e.kids.push(c); }, insertBefore(c) { e.kids.unshift(c); }, addEventListener() {}, querySelectorAll: (q) => { const l = []; (function go(x) { x.kids.forEach((k) => { if (('.' + k.className.split(' ')[0]) === q) l.push(k); go(k); }); })(e); return l; } };
  let t = ''; Object.defineProperty(e, 'textContent', { get: () => t, set: (v) => { t = String(v); e.kids = []; } }); return e; };

function app(states, now, warn) {
  const { w, els } = openPage(code, { clock: new Date(now) }), made = [];
  const get = w.document.getElementById; w.document.getElementById = (id) => { const e = get(id); if (id === 'fdNeeds') e.appendChild = (c) => made.push(c); if (/^grd-/.test(id)) e.className = 'hs-neutral'; return e; };
  w.document.createElement = box; Object.assign(w, { fdHouse: null, fdNums() {}, ALERTS: (warn || {}).list || [], ALERTS_OK: warn ? warn.ok : true, stormShow: () => null, stormKept: () => (warn || {}).list || [], leakMeter: Object.assign(() => {}, { say: '' }) });
  return { w, say() { if (w.fdAsk) w.fdSay(states); else w.fdSay([], []); return { say: els.fdSay.textContent, lines: made.map(text) }; } };
}
/** The map: plan-live.js itself, with the house behind /api/ha. parent = the app around it, or nothing. */
async function map(states, now, o) {
  o = o || {}; const bar = box(); let html = ''; Object.defineProperty(bar, 'innerHTML', { get: () => html, set: (v) => { html = v; } });
  class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const w = { console, Date: Clock, setTimeout() {}, setInterval() {}, localStorage: { getItem: (k) => (k === 'ha_token' && !o.guest ? 'x' : null), setItem() {} },
    document: { hidden: false, body: { classList: { add() {}, remove() {}, toggle() {}, contains: (c) => c === 'house3d' } }, getElementById: (id) => (id === 'live' ? bar : null), addEventListener() {}, createElement: box, createElementNS: box },
    fetch: async (u) => ({ ok: !o.dead, status: o.dead ? 502 : 200, json: async () => (/api\/ha/.test(u) ? states : /alerts/.test(u) ? { ok: !(o.warn && o.warn.ok === false), alerts: (o.warn || {}).list || [] } : {}) }) };
  w.window = w; w.parent = o.parent || w; w.addEventListener = () => {}; w.hccHouse = { update() {} }; vm.createContext(w);
  ['plan-data.js', 'plan-needs.js', 'plan-live.js'].forEach((f) => { if (fs.existsSync(path.join(PLAN, f))) vm.runInContext(read(f), w); });
  for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r));
  // the words over the 3D house: their own lines of plan-3d.js, without the model
  const p3 = read('plan-3d.js'), a = p3.indexOf('  function sayHead() {'), b = p3.indexOf('  function stateOf('), f = p3.indexOf('  const failing = '); w.head = box(); w.box = box; let err;
  try { vm.runInContext('(function () { const P = window.PLAN, devs = () => P.devices, res = (n) => window.hccLive.get(n), BAD = { warn: 1, down: 1, alarm: 1 }, COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"], full = (d) => d.name, plain = () => "", live = () => window.hccLive || {}, S = () => live().states && live().states(), replay = null, inside = false, look = "", W = null, PUT = {}, temp = () => "", running = () => "", make = (t, c, p, x) => { const e = window.box(); e.className = c || ""; if (x != null) e.textContent = x; if (p) p.appendChild(e); return e; }, head = window.head; let unfolded = false;\n' + (f < 0 ? '' : p3.slice(f, p3.indexOf('\n', f))) + '\n' + p3.slice(a, b) + '\nsayHead(); })()', w); } catch (e) { err = String(e); }
  const pick = (c) => w.head.querySelectorAll('.' + c).map(text);
  return { w, bar: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), need: pick('h3-need'), go: pick('h3-go'), err };
}

(async () => {
  const watch = { event: 'Winter Storm Watch', severity: 'Severe', description: '* WHEN...From this evening to Friday noon.', headline: '' }, warning = { event: 'Tornado Warning', severity: 'Extreme', description: '* WHEN...Until 1 PM.', headline: '' };
  const cases = [
    ['a quiet house', DAY, {}, 'All is well.', '', []],
    ['one battery, one vacuum that does not answer', DAY, { 'binary_sensor.guest_bath_leak_battery_low': 'on', 'vacuum.sharky': 'unavailable' }, 'One thing needs you.', 'One thing worth a look', ['Guest bath leak sensor: battery low, change it', /^Sharky: not answering/]],
    ['only the vacuum', DAY, { 'vacuum.sharky': 'unavailable' }, 'Nothing needs you.', 'One thing worth a look', [/^Sharky: not answering/]],
    ['garage open at noon', DAY, { 'cover.garage_door': 'open' }, 'All is well.', '', []],
    ['garage open at 11 PM', NIGHT, { 'cover.garage_door': 'open' }, 'One thing needs you.', '', ['Garage open']],
    ['garage opener silent', DAY, { 'cover.garage_door': 'unavailable' }, 'One thing needs you.', '', [/^Garage door: not answering/]],
    ['water under the sink', DAY, { 'binary_sensor.kitchen_sink_leak_water_leak': 'on' }, 'Look at this now.', '', [/^Water leak: Kitchen sink/]],
    ['smoke', DAY, { 'binary_sensor.smoke_and_co2_smoke_alarm': 'on' }, 'Look at this now.', '', [/^Smoke alarm: /]],
    ['a leak sensor that does not answer, and an open door', DAY, { 'binary_sensor.guest_bath_leak_water_leak': 'unavailable', 'binary_sensor.front_door_contact': 'on' }, '2 things need you.', '', [/^Guest bath.*: not answering/, /^Front door.* open$/i]],
    ['the always-on PC is off', DAY, { 'binary_sensor.hcc_machines_beast_online': 'off' }, 'Nothing needs you.', 'One thing worth a look', ['The Beast: not answering']],
    ['a storm watch', DAY, {}, 'One thing needs you.', '', [/^Winter Storm Watch/], { ok: true, list: [watch] }],
    ['a tornado warning', DAY, {}, 'Look at this now.', '', [/^Tornado Warning/], { ok: true, list: [warning] }],
  ];
  for (const [name, now, change, say, look, names, warn] of cases) {
    const S = house(now, change), P = app(S, now, warn), f = P.say(), alone = await map(S, now, { warn }), inApp = await map(S, now, { parent: P.w });
    ok(name + ': the front page says "' + say + '"', f.say === say, f);
    const has = (list, n) => list.some((l) => (n instanceof RegExp ? n.test(l) : l === n));
    for (const [where, m] of [['on its own', alone], ['in the app', inApp]]) {
      ok(name + ', map ' + where + ': the same words over the house', m.need[0] === say && (m.need[1] || '') === (look ? look + ':' : ''), m.err || m.need);
      ok(name + ', map ' + where + ': the same names, no more and no fewer', m.go.length === names.length && names.every((n) => has(m.go, n)), m.go);
      ok(name + ', map ' + where + ': the same in its list view', m.bar.includes('LIVE ' + say) && (look ? m.bar.includes(look) : !/worth a look/.test(m.bar)), m.bar);
    }
    if (look) ok(name + ': the front page has the same second line', f.lines.some((l) => l.startsWith(look + ': ')), f.lines);
    names.filter((n) => !look || !/Sharky|Beast/.test(String(n))).forEach((n) => ok(name + ': the front page names it too (' + n + ')', has(f.lines, n), f.lines));
  }
  // every reading the map watches, silenced and then taken away, one at a time: the map counts what the front page counts, no more, no less
  for (const [how, to] of [['silent', 'unavailable'], ['blank', 'unknown'], ['gone', null]]) {
    const odd = [], dark = []; for (const s of house(DAY)) { const S = house(DAY, { [s.entity_id]: to }), P = app(S, DAY), n = (x) => (x ? x.needs.concat(x.look).map((q) => q.text).sort().join(' | ') : 'no list'), a = n(P.w.fdAsk && P.w.fdAsk(S)), m = (await map(S, DAY)).w.hccLive, b = n(m.needs && m.needs()); if (a !== b || a === 'no list') odd.push(s.entity_id + ': ' + a + ' // ' + b);
      const bad = m.level ? [...Array(100).keys()].filter((i) => /^(warn|down|alarm)$/.test(m.level(i))) : []; if (bad.length && (a === '' || a === 'no list')) dark.push(s.entity_id + ', lamps ' + bad); }
    ok('each reading ' + how + ', one at a time: no lamp is red or amber without a line that says why', !dark.length, dark);
    ok('each reading ' + how + ', one at a time: front page and map agree', !odd.length, odd.slice(0, 40));
  }
  const none = await map(house(DAY), DAY, { guest: 1 }); ok('signed out: the map gives no counts and says log in', !/need|worth|\d+ reporting/.test(none.bar) && /log(ged)? in/i.test(none.bar), none.bar);
  const dead = await map(house(DAY), DAY, { dead: 1 }); ok('the house does not answer: nobody says "all is well"', !/All is well|Nothing needs/.test(dead.bar + dead.need.join() + dead.go.join()), dead.bar);
  const deaf = await map(house(DAY), DAY, { warn: { ok: false } }); ok('storm warnings that cannot be read are said by the map on its own', !!deaf.w.hccLive.needs && deaf.w.hccLive.needs().tell.some((x) => /could not be read/.test(x.text)), null);
  console.log('\none-truth-test.js: ' + (fails ? fails + ' problem(s)' : 'clean') + '.'); process.exit(fails ? 1 : 0);
})();
