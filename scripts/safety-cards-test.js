#!/usr/bin/env node
// THE SAFETY TILES NEED PROOF (2026-12-25). Smoke and CO, leaks, doors, garage and "Nothing needs you": what do they say when a
// sensor is silent, gone, or the house sends an empty list? A green word is only for a sensor that has just answered.
// Runs the page's own loadGuardian(), houseNeeds() and Night Check on a made-up house. No browser, no network.
//   node scripts/safety-cards-test.js [folder with another copy of the site]
const path = require('path'), fs = require('fs'), R = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..');
const { readPage, openPage } = require('./lib/page-functions');
const src = fs.readFileSync(R + '/index.html', 'utf8').replace(/\r/g, '');
const code = readPage(R, ['var FD_CARD', 'var MOWER_OUT_OF_SERVICE', 'var INV_SERVER', 'var LIGHT_CONFIG_SUFFIX'].filter(v => src.includes('\n' + v)));
const NOW = Date.parse('2030-01-15T18:00:00Z'), ago = m => new Date(NOW - m * 60000).toISOString();
function house(ch) {
  const S = {}; const put = (id, state, a) => S[id] = { entity_id: id, state, attributes: Object.assign({ friendly_name: id.split('.')[1].replace(/_/g, ' ') }, a), last_changed: ago(600), last_updated: ago(2), last_reported: ago(2) };
  const h = src.slice(src.indexOf('var HAS = {'), src.indexOf('var names = Object.keys(HAS)'));
  (h.match(/\b(binary_sensor|sensor|cover|climate|siren|vacuum|media_player|light|switch|input_boolean)\.[a-z0-9_]+/g) || []).forEach(id => put(id, /^cover/.test(id) ? 'closed' : /^sensor/.test(id) ? '50' : /_online$|remote_ui|_state$/.test(id) ? 'on' : /vacuum|media/.test(id) ? 'idle' : 'off'));
  Object.values(S).forEach(s => { if (/_contact$/.test(s.entity_id)) s.attributes.device_class = 'door'; if (/_leak$/.test(s.entity_id)) s.attributes.device_class = 'moisture'; });
  put('climate.hcc_thermostat', 'heat', { current_temperature: 68, hvac_action: 'idle' }); put('sensor.my_weather_station_temperature', '40');
  const K = 'smoke_and_co2'; put('binary_sensor.' + K + '_smoke_alarm', 'off', { device_class: 'smoke' }); put('binary_sensor.' + K + '_co_alarm', 'off', { device_class: 'carbon_monoxide' }); put('binary_sensor.' + K + '_online', 'on'); put('binary_sensor.' + K + '_lost', 'off'); put('sensor.' + K + '_last_seen', ago(60)); put('binary_sensor.' + K + '_battery_state', 'off', { device_class: 'battery' }); put('binary_sensor.' + K + '_co_sensor_fault', 'off', { device_class: 'problem' });
  put('binary_sensor.hcc_machines_acer_laptop_online', 'on');
  put('sensor.hcc_studio_studio_driver_heartbeat', ago(3)); put('sensor.hcc_studio_lab_ready', '20', { fail: 0, checked: ago(5) });
  put('sensor.gas_meter_reading', '100'); put('sensor.gas_meter_last_seen', ago(5)); put('sensor.water_meter_reading', '100'); put('sensor.water_meter_last_seen', ago(5)); put('sensor.electric_smarthub_monthly_usage_1', '100', { device_class: 'energy', unit_of_measurement: 'kWh', last_reading_time: ago(30 * 60) });
  for (const [id, c] of Object.entries(ch || {})) { if (c === null) delete S[id]; else put(id, c.state || c, Object.assign({}, (S[id] || {}).attributes, c.a)); }
  return Object.values(S);
}
const tick = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };
async function run(states, o = {}) {
  const { w, els } = openPage(code, { clock: new Date(o.now || NOW) }), made = [], get = w.document.getElementById;
  w.document.getElementById = id => { const e = get(id); if (id === 'fdNeeds') e.appendChild = c => made.push(c); return e; };
  w.document.createElement = () => { const k = []; return { appendChild: c => k.push(c), get txt() { return k.map(x => x.textContent).join(''); } }; };
  w.document.documentElement = { classList: { toggle() {}, add() {} } }; w.document.querySelectorAll = q => /hs-val/.test(q) ? Object.keys(els).filter(k => /^grd-/.test(k)).map(k => els[k]) : [];
  w.lightName = w.lightName; w.AbortSignal = { timeout() {} }; let ans = states;
  Object.assign(w, { fdHouse: null, ALERTS: [], ALERTS_OK: true, STORM: {}, stormShow: () => null, stormKept: () => [], getHaToken: () => 'x', picsNow() {}, gfanDraw() {}, grdLastKeep() {}, fpTiles() {}, fdRain() {}, leakMeter: Object.assign((t) => { wetAt = t; }, { say: '' }), haFetch: (p) => /history/.test(p) && o.past ? Promise.resolve({ ok: true, json: () => Promise.resolve([o.past]) }) : ans === 'dead' ? Promise.reject(new Error('HTTP 502')) : Promise.resolve({ ok: true, json: () => Promise.resolve(ans) }) });
  let wetAt = ''; const go = async () => { made.length = 0; w.loadGuardian(); await tick(); };
  await go(); if (o.then) { ans = o.then; await go(); }
  w.haFetchX = 1; w.guardianNightCheck(); await tick();
  w.guardianNightCheck(); await tick();
  const T = id => ((els[id] || {}).innerHTML || (els[id] || {}).textContent || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const c = {}; ['water', 'gas', 'smoke', 'hvac', 'garage', 'doors', 'electric', 'devices'].forEach(k => c[k] = (els['grd-' + k] || {}).textContent + ' [' + ((els['grd-' + k] || {}).className || '').replace('hs-val ', '') + ']');
  return { wetAt, say: els.fdSay && els.fdSay.textContent, sub: els.fdSub && els.fdSub.textContent, lines: made.map(m => m.txt), c, smoke: ['smokeBanner', 'smokeConn', 'smokeList', 'smokeDetail', 'smokeFaults', 'smokeNote'].map(T), garage: [T('garageState'), T('garageConn')], doors: [T('doorsConn'), T('doorsNote')], night: T('grdModalBody').slice(0, 330) };
}

let fails = 0; const ok = (n, good, got) => { if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got).slice(0, 700))); };
(async () => {
  const U = 'unavailable', B = 'binary_sensor.', K = B + 'smoke_and_co2_', leaks = ['guest_bath', 'kitchen_sink', 'kitchen_refrigerator'].map((n) => B + n + '_leak_water_leak'), Z = B + 'zigbee2mqtt_bridge_connection_state';
  const at = (change, o) => run(house(change), o), green = (v) => /hs-ok/.test(v), named = (r, re) => r.lines.some((l) => re.test(l));
  let r = await at({});
  ok('a quiet house: every tile green, nothing needs you, "good night"', ['water', 'gas', 'electric', 'smoke', 'garage', 'doors'].every((k) => green(r.c[k])) && r.say === 'All is well.' && r.sub === 'Alarms clear, doors closed, garage closed, nothing leaking.' && /good night/.test(r.night), r);

  // one alarm of the unit silent, the other fine
  for (const [n, id] of [['smoke', K + 'smoke_alarm'], ['CO', K + 'co_alarm']]) for (const how of [U, 'unknown']) {
    r = await at({ [id]: how });
    ok(`the ${n} alarm is ${how}: the tile is not green, it needs you, the line does not say "alarms clear"`, !green(r.c.smoke) && /^One thing/.test(r.say) && named(r, /^Smoke alarm not reporting/) && !/alarms clear/i.test(r.sub), r);
    ok(`the ${n} alarm is ${how}: its card says so, not LIVE and not "All 2 clear"`, /No data/.test(r.smoke[2]) && !/LIVE/.test(r.smoke[1]) && /no reading from 1 of 2/.test(r.smoke[5]), r.smoke);
  }
  r = await at({ [K + 'co_alarm']: null });
  ok('the CO alarm is gone from Home Assistant: not green, and it is named', !green(r.c.smoke) && named(r, /^CO alarm: not found/), r);
  r = await at({ [K + 'co_alarm']: null, [K + 'online']: null }); ok('a plain smoke alarm without a CO part: nothing is missed', green(r.c.smoke) && r.say === 'All is well.', r);
  r = await at({ [K + 'co_alarm']: U, [K + 'smoke_alarm']: 'on' });
  ok('smoke while the CO alarm is silent: the alarm wins', /SMOKE ALARM/.test(r.c.smoke) && r.say === 'Look at this now.', r);
  r = await at({ [K + 'battery_state']: 'on' });
  ok('the alarm’s own battery is low: it needs you', named(r, /^Smoke alarm: battery low/), r);
  r = await at({ [K + 'battery_state']: 'on', [K + 'main_board_low_battery_fault']: { state: 'on', a: { device_class: 'problem' } } });
  ok('battery low and its fault flag: one thing, not two', r.say === 'One thing needs you.', r);
  const silent = {}; ['smoke_alarm', 'co_alarm', 'online', 'lost', 'battery_state', 'co_sensor_fault'].forEach((x) => { silent[K + x] = U; }); silent[K + 'smoke_hushed'] = U; silent['switch.house_alarm'] = U;
  r = await at(silent);
  ok('the whole unit is silent: no self-check, sounder or siren reads as fine, and "no data" is not "offline"', !/self-checks OK/.test(r.smoke[4]) && !/Active|Ready|OFFLINE/.test(r.smoke[3]), r.smoke);

  // cloud alarm: these must stay quiet, or it cries wolf
  r = await at({ ['sensor.smoke_and_co2_last_seen']: ago(19 * 60) }); ok('last check-in 19 hours ago is normal: green', green(r.c.smoke) && r.say === 'All is well.', r);

  // leaks
  r = await at(Object.fromEntries(leaks.map((l) => [l, null])));
  ok('all leak sensors gone: a water meter does not make it NORMAL', !green(r.c.water) && !/nothing leaking/.test(r.sub), r);
  r = await at({ [leaks[0]]: null }); ok('one leak sensor gone: not NORMAL, not "nothing leaking"', /1 LEAK SENSOR NOT/.test(r.c.water) && !/nothing leaking/.test(r.sub), r);
  r = await at({ [leaks[0]]: null, [leaks[1]]: 'on' }); ok('one gone, one wet: LEAK', /^LEAK/.test(r.c.water), r);
  { const past = (...l) => l.map(([state, h]) => ({ state, last_changed: new Date(+new Date(NOW) - h * 36e5).toISOString() })), wet = async (p) => { const q = await run(house({ [leaks[1]]: 'on' }), { past: p }); return /^LEAK/.test(q.c.water) ? q.wetAt : 'no LEAK'; };
    let q = await wet(past(['off', 240], ['on', 5], ['unavailable', 1.1], ['on', 1])); ok('wet for five hours, a restart an hour ago: since five hours', q === past(['on', 5])[0].last_changed, q);
    q = await wet(past(['on', 240], ['unavailable', 1.1], ['on', 1])); ok('since when it is wet is not known: LEAK, and no time', q === '', q); }

  // doors and garage
  r = await at({ [B + 'front_door_contact']: null });
  ok('the front door sensor is gone: not ALL CLOSED, not "doors closed"', !green(r.c.doors) && !/doors closed/i.test(r.sub), r);
  ok('the front door sensor is gone: Night Check does not say good night', !/good night/.test(r.night) && /not in Home Assistant/.test(r.night), r.night);
  r = await at({ [B + 'garage_door_down_contact']: U });
  ok('the garage contact is silent under a "closed" cover: not CLOSED anywhere', !green(r.c.garage) && !/garage closed/.test(r.sub) && r.garage[0] !== 'CLOSED' && !/good night/.test(r.night), r);
  ok('... and it is one thing, not two', r.say === 'One thing needs you.' && named(r, /^Garage door: not answering/), r);
  r = await at({ [B + 'garage_door_down_contact']: U, 'cover.garage_door': 'open' }); ok('the same with the cover open: OPEN', /^OPEN/.test(r.c.garage), r.c);
  const late = '2030-01-16T05:00:00Z', G = { [B + 'garage_door_down_contact']: 'on' };   // 11 PM in the house
  r = await at(G); ok('the contact says open, the cover closed, at noon: OPEN on the tile, the card and Night Check, and no "garage closed"', /^OPEN/.test(r.c.garage) && r.garage[0] === 'OPEN' && /Garage door OPEN/.test(r.night) && !/garage closed/.test(r.sub) && named(r, /^Garage open$/), r);
  r = await at(G, { now: late }); ok('the same at 11 PM: it needs you, once', r.say === 'One thing needs you.' && named(r, /^Garage open$/), r);
  r = await at({ [Z]: 'off' });
  ok('Zigbee is down: doors, garage and leaks are not called fine', !['water', 'garage', 'doors'].some((k) => green(r.c[k])) && !/closed|leaking/i.test(r.sub), r);
  ok('Zigbee is down: the door and garage cards and Night Check do not call them closed', !/LIVE|All/.test(r.doors.join(' ')) && !/CLOSED|LIVE/.test(r.garage.join(' ')) && !/good night|All closed/.test(r.night), [r.doors, r.garage, r.night]);
  r = await at({ [Z]: 'off', [B + 'front_door_contact']: 'on' }); ok('Zigbee is down and a door was open: still said as open', /1 open/i.test(r.doors.join(' ')), r.doors);
  r = await at({ [B + 'front_door_contact']: null }); ok('the front door sensor is gone: the doors card counts it, not LIVE', /1 not reporting/.test(r.doors[0]) && !/All \d+ closed/.test(r.doors.join(' ')), r.doors);

  // Home Assistant is still starting: a few things are there, and one door of three
  const few = (ch) => house(ch).filter((s) => /smoke_and_co2|front_door_contact|thermostat|garage_door|garage_door_down|weather_station|_meter_/.test(s.entity_id));
  r = await run(few({}));
  ok('starting up, one door of three there: "starting up" on the tile, the card and Night Check, no "doors closed"', /^STARTING UP/.test(r.c.doors) && !green(r.c.doors) && /Starting up/.test(r.doors[0]) && !/All \d closed/.test(r.doors[1]) && /Starting up/.test(r.night) && !/All closed|good night/.test(r.night) && !/doors closed/i.test(r.sub), r);
  ok('... and the sentence is not "All is well"', r.say === 'One thing needs you.' && named(r, /most of the house is not there yet/), r);
  r = await run(few({ [B + 'front_door_contact']: 'on' })); ok('starting up and that door open: OPEN', /^1 OPEN/.test(r.c.doors) && named(r, /open$/), r);
  r = await run(few({}).concat(house({}).filter((s) => /(back_deck_door|garage_man_door)_contact/.test(s.entity_id)))); ok('starting up, but all three doors have answered: closed', /^ALL CLOSED/.test(r.c.doors) && /doors closed/i.test(r.sub), r);

  // the same with the leak sensors
  const some = (n, ch) => few(ch).concat(house(ch).filter((s) => leaks.slice(0, n).includes(s.entity_id)));
  for (const n of [1, 2]) { r = await run(some(n)); ok(`starting up, ${n} of 3 leak sensors there: "starting up", not "nothing leaking"`, /^STARTING UP/.test(r.c.water) && !green(r.c.water) && !/leaking/.test(r.sub) && r.say !== 'All is well.', r); }
  r = await run(some(1).filter((s) => !/_contact$/.test(s.entity_id))); ok('... also when no door is there yet, and the list of what needs you says why', /^STARTING UP/.test(r.c.water) && !/leaking/.test(r.sub) && named(r, /most of the house is not there yet/), r);
  r = await run(some(1, { [leaks[0]]: 'on' })); ok('starting up and that one is wet: LEAK', /^LEAK/.test(r.c.water), r);
  r = await run(some(3)); ok('starting up, all three leak sensors have answered: nothing leaking', green(r.c.water) && /nothing leaking/.test(r.sub), r);

  // the thermostat answers but does not know how warm it is; and "cold inside" goes by the number the front page shows
  const C = 'climate.hcc_thermostat', IN = 'sensor.my_weather_station_inside_temperature', th = (t, act, st) => ({ state: st || 'heat', a: { current_temperature: t, hvac_action: act || 'idle' } });
  for (const [act, say] of [['idle', /^Thermostat: no room temperature/], ['heating', /^Heating: no room temperature/], ['cooling', /^Cooling: no room temperature/], ['fan', /^Thermostat: no room temperature/]]) { r = await at({ [C]: th(null, act) }); ok(`the thermostat says ${act} and no room temperature: said so, not green`, say.test(r.c.hvac) && !green(r.c.hvac), r.c.hvac); }
  r = await at({ [C]: th(68) }); ok('with a room temperature: Idle', /^Idle/.test(r.c.hvac) && green(r.c.hvac), r.c.hvac);
  for (const [n, ch, cold] of [['the station reads 45, the thermostat 68', { [IN]: '45', [C]: th(68) }, 1], ['the station reads 45, the thermostat has no number', { [IN]: '45', [C]: th(null) }, 1], ['the station reads 45, the thermostat is silent', { [IN]: '45', [C]: U }, 1], ['no station, the thermostat reads 45', { [IN]: null, [C]: th(45) }, 1],
    ['the station is silent, the thermostat reads 45', { [IN]: U, [C]: th(45) }, 1], ['the station reads 68, the thermostat 45: the colder one counts', { [IN]: '68', [C]: th(45) }, 1], ['both read 68', { [IN]: '68', [C]: th(68) }, 0], ['neither has a number', { [IN]: U, [C]: th(null) }, 0]]) { r = await at(ch); ok(`${n}: ${cold ? '"Cold inside: 45°"' : 'not called cold'}`, named(r, /^Cold inside: 45°/) === !!cold && named(r, /^Cold inside/) === !!cold, r.lines); }
  r = await at({ [IN]: '45', [C]: th(null, 'off', 'off'), 'sensor.my_weather_station_temperature': '20' }); ok('heat off, freezing, 45 inside by the station: one line with the number', named(r, /^Heat is off and it is freezing outside, 45° inside/) && !named(r, /^Cold inside/), r.lines);

  // the electric meter: its reading comes a day late by nature, and that is fine
  const E = 'sensor.electric_smarthub_monthly_usage_1', W = { 'sensor.plug_power': { state: '5', a: { device_class: 'power', unit_of_measurement: 'W' } } };
  for (const [n, ch, tile, say] of [['gives no reading', { [E]: U }, /^NO READING/, /no reading/], ['gives no time', { [E]: { state: '100', a: { last_reading_time: null } } }, /^TIME UNKNOWN/], ['has been quiet for four days', { [E]: { state: '100', a: { last_reading_time: ago(96 * 60) } } }, /^QUIET 96 H/, /quiet for 4 days/]]) {
    r = await at(Object.assign({}, W, ch)); ok(`the electric meter ${n}, a plug measures power: not NORMAL${say ? ', and the front page says the same' : ''}`, tile.test(r.c.electric) && !green(r.c.electric) && (!say || named(r, new RegExp('Electric meter, .*' + say.source))), r);
  }
  r = await at(Object.assign({}, W, { [E]: null })); ok('no electric meter, only a plug: not NORMAL', !green(r.c.electric), r.c.electric);

  // the gas meter
  for (const how of ['unknown', U, null]) { r = await at({ 'sensor.gas_meter_last_seen': how }); ok(`the gas meter has a number, its time is ${how || 'gone'}: not NORMAL`, /^TIME UNKNOWN/.test(r.c.gas) && !green(r.c.gas), r.c.gas); }

  // the answer itself
  r = await run([]); ok('an empty list: nobody says "All is well"', !/well|Nothing needs/.test(r.say), r.say);
  r = await at({}, { then: [] }); ok('good, then an empty list: old, with its time, nothing green', /old: last read/.test(r.sub) && !Object.values(r.c).some(green), r);
  r = await at({ [K + 'smoke_alarm']: 'on' }, { then: 'dead' });
  ok('smoke, then the house goes quiet: the alarm stays up, with its time', named(r, /^Smoke alarm: .*Last heard at /), r);
  r = await at({}, { then: 'dead' }); ok('no alarm, then quiet: no alarm is made up', !r.lines.length && !Object.values(r.c).some(green), r);
  console.log('\nsafety-cards-test.js: ' + (fails ? fails + ' problem(s)' : 'clean') + '.'); process.exit(fails ? 1 : 0);
})();
