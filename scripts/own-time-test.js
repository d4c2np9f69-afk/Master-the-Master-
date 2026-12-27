/* Whose time is it? (Jeff, 26 Dec 2026: the 3D house said a sprinkler zone "checked in 15 min ago" with the timer unplugged for weeks.)
   "Checked in" and the light that runs through the 3D house belong only to a device that sent a time of its own. The house system's
   last_reported and last_updated move at every restart. A timer Orbit does not hear is off, whatever its switches say.
   No browser. Every value here is invented.   node scripts/own-time-test.js [--root <copy of the site>] */
const fs = require('fs'), path = require('path'), vm = require('vm'), i = process.argv.indexOf('--root'), root = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
let n = 0, bad = 0; const ok = (what, v, got) => { n++; if (!v) bad++; console.log((v ? 'ok    ' : 'FAIL  ') + what + (v ? '' : '   got: ' + JSON.stringify(got))); };
const WINTER = Date.parse('2027-01-15T18:00:00Z'), SUMMER = Date.parse('2027-06-15T18:00:00Z');
const ZONES = { 43: 'switch.z1_front_right', 44: 'switch.z2_front_left', 45: 'switch.z3_back_left', 46: 'switch.z4_back_right', 47: 'switch.z5_right_side_drive', 48: 'switch.garden' };
const make = () => { const e = { style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: (c) => c === 'house3d' }, children: [], appendChild(c) { e.children.push(c); return c; }, setAttribute() {}, addEventListener() {}, querySelectorAll: () => [], innerHTML: '', textContent: '' }; return e; };

/** A house in which every device answers and the house system wrote every record this minute, as it does after a restart. */
function house(now, zone) {
  const S = {}, src = read('docs/house-plan/plan-live.js'), fresh = new Date(now - 5000).toISOString(), put = (id, state, a) => { S[id] = { entity_id: id, state, attributes: Object.assign({ friendly_name: id.split('.')[1] }, a), last_changed: fresh, last_updated: fresh, last_reported: fresh }; };
  (src.match(/'(?:binary_sensor|sensor|switch|light|cover|media_player|vacuum|climate|siren|input_boolean)\.[a-z0-9_]+'/g) || []).forEach((q) => { const id = q.slice(1, -1); put(id, /_online$|remote_ui$|connection_state$/.test(id) ? 'on' : /^sensor/.test(id) ? '50' : /^cover/.test(id) ? 'closed' : 'off'); });
  [...src.matchAll(/(?:Z|LK)\('([a-z0-9_]+)', '([a-z0-9_]+)'\)/g)].forEach((m) => { put('binary_sensor.' + m[1] + '_contact', 'off'); put('binary_sensor.' + m[1] + '_water_leak', 'off'); put('sensor.' + m[1] + '_battery', '80'); put('sensor.' + m[2] + '_linkquality', '90'); });
  const own = { water: now - 4 * 60000, gas: now - 7 * 60000, smoke: now - 3 * 3600000, studio: now - 2 * 60000, clock: now - 9 * 60000 };
  put('sensor.water_meter_last_seen', new Date(own.water).toISOString()); put('sensor.gas_meter_last_seen', new Date(own.gas).toISOString()); put('sensor.smoke_and_co2_last_seen', new Date(own.smoke).toISOString()); put('sensor.hcc_studio_studio_driver_heartbeat', new Date(own.studio).toISOString());
  put('input_datetime.grandfather_clock_heartbeat', '2027-01-01 00:00:00', { timestamp: own.clock / 1000 }); put('binary_sensor.smoke_and_co2_online', 'on');
  Object.values(ZONES).forEach((id) => put(id, 'off', Object.assign({ is_watering: false }, zone)));
  return { S, own };
}
async function map(S, now) {
  class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const bar = make(), w = { console, Date: Clock, setTimeout() {}, setInterval() {}, localStorage: { getItem: (k) => (k === 'ha_token' ? 'x' : null), setItem() {} }, document: { hidden: false, body: make(), getElementById: (id) => (id === 'live' ? bar : null), addEventListener() {}, createElement: make, createElementNS: make },
    fetch: async (u) => ({ ok: true, status: 200, json: async () => (/api\/ha/.test(u) ? Object.values(S) : /alerts/.test(u) ? { ok: true, alerts: [] } : {}) }) };
  w.window = w; w.parent = w; w.addEventListener = () => {}; w.hccHouse = { update() {} }; vm.createContext(w);
  ['plan-data.js', 'plan-needs.js', 'plan-live.js'].forEach((f) => vm.runInContext(read('docs/house-plan/' + f), w)); for (let k = 0; k < 12; k++) await new Promise((r) => setImmediate(r));
  return w.hccLive;
}
const lastConn = '2026-12-09T22:30:46Z', dead = { connected: false, connection_raw: { last_connected_at: lastConn } };
(async () => {
  let h = house(WINTER, dead), L = await map(h.S, WINTER); const all = [...Array(120).keys()], OWN = { 64: 'water', 65: 'gas', 79: 'clock', 87: 'studio', 93: 'smoke' };
  ok('the plan was read and judged', !!L.get(25) && L.get(25).lvl === 'ok', L.get(25));
  const loud = all.filter((k) => L.heard(k)); ok('after a restart nobody checks in who has no time of their own', loud.join() === Object.keys(OWN).join(), loud);
  Object.keys(OWN).forEach((k) => ok(OWN[k] + ' keeps its own time, not the time of the record', Math.abs(L.heard(+k) - h.own[OWN[k]]) < 1000, [L.heard(+k), h.own[OWN[k]]]));
  for (const k of [42, 43, 44, 45, 46, 47, 48]) { const r = L.get(k); ok('device ' + k + ', timer unplugged for the winter: black, since when, and no word of idle or reporting', r.lvl === 'off' && r.lines.join() === 'Off for the winter, last heard Dec 9' && !/reporting|idle/i.test(L.tip(k)) && L.heard(k) === 0, [r, L.tip(k)]); }
  { const S = Object.assign({}, h.S), gone = Object.assign({}, S['sensor.water_meter_last_seen'], { state: 'unavailable' }); S['sensor.water_meter_last_seen'] = gone; ok('a meter whose time cannot be read says nothing', (await map(S, WINTER)).heard(64) === 0); }
  h = house(SUMMER, dead); L = await map(h.S, SUMMER); ok('unplugged in summer: off, and since when, without the word winter', L.get(45).lvl === 'off' && L.get(45).lines.join() === 'Timer offline, last heard Dec 9', L.get(45));
  h = house(SUMMER, { connected: true }); L = await map(h.S, SUMMER); ok('Orbit hears the timer: reporting and idle, but still no "checked in"', L.get(42).lvl === 'ok' && L.get(42).lines[0] === 'All zones idle' && L.heard(45) === 0, L.get(42));
  h = house(SUMMER, {}); L = await map(h.S, SUMMER); ok('Orbit says nothing about the timer: unknown, never reporting', L.get(45).lvl === 'unknown', L.get(45));
  h = house(SUMMER, dead); h.S[ZONES[45]].state = 'on'; L = await map(h.S, SUMMER); ok('a zone that runs is shown running', /Watering now/.test(L.get(42).lines.join()), L.get(42));
  // the app's own page
  const page = read('index.html'), { takeFrom } = require('./lib/page-functions'); let q = null; try { q = takeFrom(root); } catch (e) { /* older page */ }
  const fn = (now) => { class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } } return new Function('Date', ['IRR_WINTERIZED'].map((x) => q('var ' + x + ' ')).concat(['irrTimer', 'irrOffState', 'irrWinterized', 'irrDay', 'houseTime', 'houseAt', 'houseParts', 'hccNoData', 'irrOut'].map((x) => q('function ' + x + '('))).join('\n') + '\nreturn irrOut;')(Clock); };
  let out = null; try { out = fn(WINTER); } catch (e) { out = null; }
  ok('the Devices tile does not count the unplugged timer as answering', !!out && out(Object.values(house(WINTER, dead).S)) === true && /irrOut\(states\) \? 'All but sprinklers' : 'All answering'/.test(page));
  ok('and does when Orbit hears it', !!out && out(Object.values(house(SUMMER, { connected: true }).S)) === false);
  ok('the watering page has no made-up zone cards and no fixed word of live', !/id="irrZonesPreview">\s*<div class="zone-card"/.test(page) && !/Live from Orbit B-Hyve/.test(page) && !/automatically skips watering/.test(page) && !/&middot; 6 zones/.test(page));
  console.log(n - bad + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
