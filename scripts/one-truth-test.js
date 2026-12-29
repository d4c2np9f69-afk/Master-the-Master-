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
  put('sensor.hcc_studio_lab_ready', '20', { fail: 0, wait: 0, checked: ago(5) }); put('input_boolean.grandfather_clock', 'on'); put('input_datetime.grandfather_clock_heartbeat', 'x', { timestamp: (now - 4 * 60000) / 1000 });
  put('climate.hcc_thermostat', 'heat', { current_temperature: 68 }); put('sensor.my_weather_station_temperature', '40', { unit_of_measurement: '°F' });
  put('binary_sensor.smoke_and_co2_smoke_alarm', 'off', { device_class: 'smoke' }); put('binary_sensor.smoke_and_co2_co_alarm', 'off', { device_class: 'carbon_monoxide' }); put('binary_sensor.smoke_and_co2_online', 'on'); put('sensor.smoke_and_co2_last_seen', ago(60)); put('binary_sensor.smoke_and_co2_lost', 'off');
  Object.keys(change || {}).forEach((id) => { const c = change[id]; if (c === null) return delete S[id]; put(id, c.state || c, Object.assign({}, (S[id] || {}).attributes, c.a)); if (c.age) S[id].last_updated = S[id].last_reported = ago(c.age); });
  return Object.values(S);
}
const text = (el) => (el.textContent || '') + (el.kids || []).map(text).join('');
const box = () => { const e = { kids: [], style: {}, className: '', dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => true }, setAttribute() {}, appendChild(c) { e.kids.push(c); }, insertBefore(c) { e.kids.unshift(c); }, addEventListener() {}, querySelectorAll: (q) => { const l = []; (function go(x) { x.kids.forEach((k) => { if (('.' + k.className.split(' ')[0]) === q) l.push(k); go(k); }); })(e); return l; } };
  let t = ''; Object.defineProperty(e, 'textContent', { get: () => t, set: (v) => { t = String(v); e.kids = []; } }); return e; };

function app(states, now, warn) {
  const { w, els } = openPage(code, { clock: new Date(now) }), made = [];
  const get = w.document.getElementById; w.document.getElementById = (id) => { const e = get(id); if (id === 'fdNeeds') e.appendChild = (c) => made.push(c); if (/^grd-/.test(id)) e.className = 'hs-neutral'; return e; };
  w.document.createElement = box; Object.assign(w, { haFetch: async () => ({ ok: true, json: async () => states }) /* the map takes its first reading from the app (28 Dec) */, fdHouse: null, fdNums() {}, ALERTS: (warn || {}).list || [], ALERTS_OK: warn ? warn.ok : true, stormShow: () => null, stormKept: () => (warn || {}).list || [], leakMeter: Object.assign(() => {}, { say: '' }) });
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
  try { vm.runInContext('(function () { const P = window.PLAN, devs = () => P.devices, res = (n) => window.hccLive.get(n), BAD = { warn: 1, down: 1, alarm: 1 }, COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"], full = (d) => d.name, plain = () => "", live = () => window.hccLive || {}, S = () => live().states && live().states(), replay = null, round = null, inside = false, look = "", W = null, PUT = {}, temp = () => "", running = () => "", make = (t, c, p, x) => { const e = window.box(); e.className = c || ""; if (x != null) e.textContent = x; if (p) p.appendChild(e); return e; }, head = window.head, heard = () => !!S(), signedIn = () => heard(); let unfolded = false;\n' + (f < 0 ? '' : p3.slice(f, p3.indexOf('\n', f))) + '\n' + p3.slice(a, b) + '\nsayHead(); })()', w); } catch (e) { err = String(e); }
  const pick = (c) => w.head.querySelectorAll('.' + c).map(text);
  return { w, bar: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), need: pick('h3-need'), now: pick('h3-now')[0], go: pick('h3-go'), err };
}

(async () => {
  const watch = { event: 'Winter Storm Watch', severity: 'Severe', description: '* WHEN...From this evening to Friday noon.', headline: '' }, warning = { event: 'Tornado Warning', severity: 'Extreme', description: '* WHEN...Until 1 PM.', headline: '' };
  const T = 'climate.hcc_thermostat', O = 'sensor.my_weather_station_temperature';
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
    // the heat, while it freezes outside by our own station (2026-12-25): the thermostat reading 'off' only made its tile amber
    ['heat off, 20 outside', DAY, { [T]: 'off', [O]: '20' }, 'One thing needs you.', '', ['Heat is off and it is freezing outside']],
    ['set to cool, exactly 32 outside', DAY, { [T]: 'cool', [O]: '32' }, 'One thing needs you.', '', ['Heat is off and it is freezing outside']],
    ['heat off, 20 outside, cold inside: one thing, not two', DAY, { [T]: { state: 'off', a: { current_temperature: 45 } }, 'sensor.my_weather_station_inside_temperature': '45', [O]: '20' }, 'One thing needs you.', '', ['Heat is off and it is freezing outside, 45\u00b0 inside']],
    ['thermostat silent, 20 outside: that is not "off"', DAY, { [T]: 'unavailable', [O]: '20' }, 'One thing needs you.', '', [/^Thermostat: not answering, and it is freezing outside$/]],
    ['thermostat gone, 20 outside', DAY, { [T]: null, [O]: '20' }, 'One thing needs you.', '', ['Thermostat: not in Home Assistant any more, and it is freezing outside']],
    ['thermostat silent, 40 outside: nothing about freezing', DAY, { [T]: 'unavailable' }, 'One thing needs you.', '', [/^Thermostat: not answering$/]],
    ['heating, 20 outside', DAY, { [O]: '20' }, 'All is well.', '', []],
    ['heat off, 33 outside', DAY, { [T]: 'off', [O]: '33' }, 'All is well.', '', []],
    ['heat off, the station is silent: no word about freezing', DAY, { [T]: 'off', [O]: 'unavailable' }, 'Nothing needs you.', 'One thing worth a look', [/^Weather station: not answering/]],
    ['heat off, the last 20 outside is two hours old: no word about freezing', DAY, { [T]: 'off', [O]: { state: '20', age: 120 } }, 'Nothing needs you.', 'One thing worth a look', [/^Weather station: no new reading/]],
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
    names.filter((n) => !look || !/Sharky|Beast|Weather station/.test(String(n))).forEach((n) => ok(name + ': the front page names it too (' + n + ')', has(f.lines, n), f.lines));
  }
  // how warm it is inside: the big number of the Climate tile, the small line over the photo and the words over the 3D house
  const I = 'sensor.my_weather_station_inside_temperature', at71 = (state, more) => Object.assign({ [T]: { state: 'heat', a: { current_temperature: 71 } }, [I]: state }, more);
  for (const [name, change, v, where] of [['the station says 73, the thermostat 71', at71('73.4'), 73, 'inside'], ['the station steady for ten hours, but it reported', at71({ state: '73.4', age: 59 }), 73, 'inside'], ['the station has sent nothing for two hours', at71({ state: '73.4', age: 120 }), 71, 'at the thermostat'],
    ['the station does not answer', at71('unavailable'), 71, 'at the thermostat'], ['the station is unknown', at71('unknown'), 71, 'at the thermostat'], ['the station is gone', at71(null), 71, 'at the thermostat'], ['the thermostat is silent, the station is not', at71('73.4', { [T]: 'unavailable' }), 73, 'inside'], ['both silent', at71('unavailable', { [T]: { state: 'unavailable', a: { current_temperature: 71 } } }), 0, '']]) {
    const S = house(DAY, change), { w, els } = openPage(code, { clock: new Date(DAY) }); Object.assign(w, { WIND_STUCK: false, fpCharts() {}, weekSlot() {}, billsSlot() {}, showSlot() {}, fdRain() {}, fpBars() {} }); let err = ''; try { w.fdNums(S); } catch (e) { err = String(e); }
    const tile = els.fpCliV ? els.fpCliV.innerHTML.replace(/<[^>]+>/g, '') : err, small = els['fdn-hvac'] ? els['fdn-hvac'].textContent : err, m = await map(S, DAY), head = m.now;
    ok('inside, ' + name + ': the tile', tile === (v ? v + '\u00b0' : '\u2014') && (els.fpCliK || {}).textContent === (v && where !== 'inside' ? 'Thermostat' : 'Climate'), [tile, (els.fpCliK || {}).textContent, err]); ok('inside, ' + name + ': the line over the photo', small === (v ? v + '\u00b0 ' + where : ''), [small, err]);
    ok('inside, ' + name + ': the 3D house says the same', v ? head === v + '\u00b0 ' + where : head === 'The house', [head, m.err]);
  }
  // outside: a number older than an hour is not the weather now, in the corner of the photo and on the weather tile
  for (const [name, o, v] of [['reported this hour', { state: '40', age: 59 }, '40'], ['sent nothing for two hours', { state: '40', age: 120 }, ''], ['does not answer', 'unavailable', '']]) {
    const { w, els } = openPage(code, { clock: new Date(DAY) }); Object.assign(w, { WIND_STUCK: false, fpCharts() {}, weekSlot() {}, billsSlot() {}, showSlot() {}, fdRain() {}, fpBars() {} }); let err = ''; try { w.fdNums(house(DAY, { [O]: o })); } catch (e) { err = String(e); }
    const corner = els.fdTemp ? els.fdTemp.textContent : err, tile = els.fpWxV ? els.fpWxV.innerHTML.replace(/<[^>]+>/g, '') : err;
    ok('outside, ' + name + ': the corner of the photo', corner === (v && v + '\u00b0'), [corner, err]); ok('outside, ' + name + ': the weather tile', v ? tile.startsWith(v + '\u00b0') : /^\u2014/.test(tile), tile);
  }
  // every reading the map watches, silenced and then taken away, one at a time: the map counts what the front page counts, no more, no less
  for (const [how, to] of [['silent', 'unavailable'], ['blank', 'unknown'], ['gone', null]]) {
    const odd = [], dark = []; for (const s of house(DAY)) { const S = house(DAY, { [s.entity_id]: to }), P = app(S, DAY), n = (x) => (x ? x.needs.concat(x.look).map((q) => q.text).sort().join(' | ') : 'no list'), a = n(P.w.fdAsk && P.w.fdAsk(S)), m = (await map(S, DAY)).w.hccLive, b = n(m.needs && m.needs()); if (a !== b || a === 'no list') odd.push(s.entity_id + ': ' + a + ' // ' + b);
      const bad = m.level ? [...Array(100).keys()].filter((i) => /^(warn|down|alarm)$/.test(m.level(i))) : []; if (bad.length && (a === '' || a === 'no list')) dark.push(s.entity_id + ', lamps ' + bad); }
    ok('each reading ' + how + ', one at a time: no lamp is red or amber without a line that says why', !dark.length, dark);
    ok('each reading ' + how + ', one at a time: front page and map agree', !odd.length, odd.slice(0, 40));
  }
  // the water and gas meter on the map: quiet after 6 hours without being heard, as in the app, and no word that hours of silence are normal
  for (const [n, id] of [[64, 'sensor.water_meter_last_seen'], [65, 'sensor.gas_meter_last_seen']]) for (const [hours, lvl] of [[5, 'ok'], [7, 'warn'], [25, 'down']]) {
    const r = (await map(house(DAY, { [id]: new Date(DAY - hours * 3600000).toISOString() }), DAY)).w.hccLive.get(n); ok('meter ' + n + ', last heard ' + hours + ' hours ago: ' + lvl + ', and nothing called normal', !!r && r.lvl === lvl && /^Last meter read/.test(r.lines[0]) && !/normal|only sends/.test(r.lines.join(' ')), r);
  }
  const none = await map(house(DAY), DAY, { guest: 1 }); ok('signed out: the map gives no counts and says log in', !/need|worth|\d+ reporting/.test(none.bar) && /log(ged)? in/i.test(none.bar), none.bar);
  const dead = await map(house(DAY), DAY, { dead: 1 }); ok('the house does not answer: nobody says "all is well"', !/All is well|Nothing needs/.test(dead.bar + dead.need.join() + dead.go.join()), dead.bar);
  const deaf = await map(house(DAY), DAY, { warn: { ok: false } }); ok('storm warnings that cannot be read are said by the map on its own', !!deaf.w.hccLive.needs && deaf.w.hccLive.needs().tell.some((x) => /could not be read/.test(x.text)), null);
  console.log('\none-truth-test.js: ' + (fails ? fails + ' problem(s)' : 'clean') + '.'); process.exit(fails ? 1 : 0);
})();
