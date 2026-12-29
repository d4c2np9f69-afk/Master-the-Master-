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
  [...src.matchAll(/(Z|LK)\('([a-z0-9_]+)', '([a-z0-9_]+)'\)/g)].forEach((m) => { put('binary_sensor.' + m[2] + (m[1] === 'Z' ? '_contact' : '_water_leak'), 'off'); put('sensor.' + m[2] + '_battery', '80'); put('sensor.' + m[3] + '_linkquality', '90'); });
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
  /* EVERY DEVICE ON THE MAP, FOUR TIMES (27 Dec 2026): unplugged, quiet, gone, restarted. The list is the map's own, so a new device is in here by itself.
     The house in which all is well comes first: each device must be green in it, or stand in NEVER with the reason, or its four turns would prove nothing.
     unplugged, gone: one device at a time, the rest of the house answering. Never green, never "checked in", never a word of reporting.
     quiet:     the last words stand there, nobody has written for three days. Who has a time of its own is not green. The others are read again and again by Home
                Assistant, which calls them unavailable itself: they stay as they are (a steady lamp is no silent lamp), and a battery sensor says how long that takes.
     restarted: every record is new, no device has said anything. Nothing on the map may read differently, whether all answer or every second one is silent. */
  { const src = read('docs/house-plan/plan-live.js'), i = src.indexOf('  const CAM = '), MAP = vm.runInNewContext('(() => {' + src.slice(i, src.indexOf('\n  };', src.indexOf('  const MAP = {', i)) + 5) + ' return MAP; })()'), every = Object.keys(MAP).map(Number);
    const NEVER = { 29: 'not in Home Assistant', 37: 'not in Home Assistant', 54: 'on and unplugged look the same', 66: 'a bill, not a device', 80: 'out of service' }, day3 = 3 * 864e5, tip = (l, k) => String(l.tip(k) || ''), all0 = (l) => every.filter((k) => l.get(k).lvl === 'ok');
    const well = () => { const S = house(SUMMER, { connected: true }).S, up = (id, state, attributes) => { S[id] = Object.assign({ last_changed: new Date(SUMMER - 5000).toISOString(), last_updated: new Date(SUMMER - 5000).toISOString(), last_reported: new Date(SUMMER - 5000).toISOString() }, S[id], { entity_id: id, state }, attributes ? { attributes } : {}); };
      Object.values(MAP).forEach((m) => (m.e || []).forEach((id) => up(id, /^media_player/.test(id) ? 'playing' : /^climate/.test(id) ? 'heat' : /^sensor/.test(id) ? '50' : /^(light|input_boolean)|_online$|remote_ui$|connection_state$/.test(id) ? 'on' : /^cover/.test(id) ? 'closed' : /^vacuum/.test(id) ? 'docked' : 'off')));
      up('sensor.hcc_studio_bench_meter_status', 'ok'); up('binary_sensor.hcc_studio_bench_lit_for_camera', 'on'); up('sensor.hcc_studio_lab_ready', '9', { checked: new Date(SUMMER - 6e5).toISOString(), fail: 0, wait: 0 }); up('binary_sensor.smoke_and_co2_smoke_alarm', 'off'); up('binary_sensor.smoke_and_co2_co_alarm', 'off'); return S; };
    const own = (m) => !!(m.fresh || m.beat || m.beats || m.smoke || m.quietMin), its = (m, S) => m.smoke ? Object.keys(S).filter((id) => id.split('.')[1].startsWith(m.smoke + '_')) : [].concat(m.e || [], m.fresh || [], m.beat || [], m.beats || []);
    const S0 = well(), L0 = await map(S0, SUMMER), green = all0(L0), lamps = every.filter((k) => !NEVER[k] && k !== 3);
    ok('all is well: every device the map can judge is green', !lamps.some((k) => !green.includes(k)), lamps.filter((k) => !green.includes(k)).map((k) => [k, L0.get(k)]));
    ok('and the ones that cannot be judged have no green lamp', !Object.keys(NEVER).some((k) => green.includes(+k)), Object.keys(NEVER).filter((k) => green.includes(+k)));
    for (const [how, turn] of [['unplugged', (s) => Object.assign({}, s, { state: 'unavailable', attributes: { friendly_name: s.entity_id } })], ['gone', () => null]]) {
      const wrong = [], heard = []; for (const k of lamps) { const S = Object.assign({}, S0), ids = its(MAP[k], S); if (!ids.length) wrong.push([k, 'the test knows none of its readings']); ids.forEach((id) => { const q = S[id] && turn(S[id]); if (q) S[id] = q; else delete S[id]; }); const l = await map(S, SUMMER), r = l.get(k); if (r.lvl === 'ok' || /\bReporting\b/.test(tip(l, k))) wrong.push([k, r, tip(l, k)]); if (l.heard(k)) heard.push(k); }
      ok(how + ', one at a time, ' + lamps.length + ' devices: none stays green', !wrong.length, wrong.slice(0, 4)); ok(how + ': none checks in', !heard.length, heard);
      const S = {}; Object.keys(S0).forEach((id) => { const q = turn(S0[id]); if (q) S[id] = q; }); const l = await map(S, SUMMER); ok(how + ', all at once: none green, none checks in', !all0(l).some((k) => k !== 3) && !every.some((k) => l.heard(k)), [all0(l), every.filter((k) => l.heard(k))]);
    }
    { const old = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(Date.parse(v) - day3).toISOString() : v, S = {};
      Object.keys(S0).forEach((id) => { const s = S0[id], a = Object.assign({}, s.attributes); Object.keys(a).forEach((x) => { a[x] = x === 'timestamp' ? a[x] - day3 / 1000 : old(a[x]); }); S[id] = Object.assign({}, s, { state: old(s.state), attributes: a, last_changed: old(s.last_changed), last_updated: old(s.last_updated), last_reported: old(s.last_reported) }); });
      const l = await map(S, SUMMER), timed = lamps.filter((k) => own(MAP[k])), rest = lamps.filter((k) => !own(MAP[k])), say = (x, k) => x.get(k).lvl + ' ' + x.get(k).lines.join(' / ');
      ok('quiet for three days: who has a time of its own is not green', timed.length >= 6 && !timed.some((k) => l.get(k).lvl === 'ok'), timed.map((k) => [k, say(l, k)]));
      ok('quiet: when it last checked in is three days ago, not today', !every.some((k) => l.heard(k) > SUMMER - day3), every.filter((k) => l.heard(k) > SUMMER - day3));
      ok('quiet: the others keep their word, a steady lamp is no silent one', !rest.some((k) => say(l, k) !== say(L0, k)), rest.filter((k) => say(l, k) !== say(L0, k)).map((k) => [say(L0, k), say(l, k)]));
      const cells = rest.filter((k) => MAP[k].bat); ok('quiet: each battery sensor says how long it takes to be missed', cells.length >= 8 && cells.every((k) => /within about 25 hours/.test(say(l, k))), cells.filter((k) => !/within about 25 hours/.test(say(l, k)))); }
    const at = (S, ms) => { const o = {}; Object.keys(S).forEach((id) => { const d = new Date(ms).toISOString(); o[id] = Object.assign({}, S[id], { last_changed: d }); }); return o; }, nd = (l) => { const A = l.needs(); return ['red', 'needs', 'look'].map((k) => (A[k] || []).map((x) => x.text).join()).join('|'); };
    for (const [how, half] of [['all answering', -1], ['every second one silent', 1], ['the other half silent', 0]]) { const S = {}; Object.keys(S0).forEach((id, i) => { S[id] = i % 2 === half ? Object.assign({}, S0[id], { state: 'unavailable' }) : S0[id]; });
      const a = await map(at(S, SUMMER - 6 * 864e5), SUMMER), b = await map(at(S, SUMMER - 5000), SUMMER), say = (l, k) => JSON.stringify([l.get(k), tip(l, k), l.heard(k)]), other = every.filter((k) => say(a, k) !== say(b, k));
      ok('restarted, ' + how + ': every device reads as before the restart', !other.length, other.slice(0, 4).map((k) => [say(a, k), say(b, k)])); ok('restarted, ' + how + ': so does the list of what needs somebody', nd(a) === nd(b), [nd(a), nd(b)]); } }
  // One reading cut at a time (26 Dec 2026). The house system keeps the last word of a device whose road is cut; the map must not pass it on as now.
  const cut = async (change, now) => { const q = house(SUMMER, { connected: true }); Object.entries(change).forEach(([id, v]) => { if (v === null) delete q.S[id]; else q.S[id] = Object.assign({}, q.S[id] || { entity_id: id, attributes: {}, last_changed: '2027-06-15T17:59:55Z' }, v); }); return map(q.S, now || SUMMER); }, SM = 'binary_sensor.smoke_and_co2_', st = (state) => ({ state });
  { const full = { [SM + 'smoke_alarm']: st('off'), [SM + 'co_alarm']: st('off'), [SM + 'contact_lost']: st('off'), [SM + 'lost']: st('off') };
    L = await cut(full); ok('smoke: both alarms say off, so clear', L.get(93).lvl === 'ok' && /Smoke clear/.test(L.get(93).lines.join()), L.get(93));
    for (const [what, more] of [['the smoke alarm cannot be read', { [SM + 'smoke_alarm']: st('unavailable') }], ['the CO alarm cannot be read', { [SM + 'co_alarm']: st('unknown') }], ['the smoke alarm is gone from the list', { [SM + 'smoke_alarm']: null }], ['Kidde calls it lost', { [SM + 'lost']: st('on') }], ['Kidde calls it offline', { [SM + 'online']: st('off') }]]) { L = await cut(Object.assign({}, full, more)); const r = L.get(93); ok('smoke: ' + what + ' = red and never the word clear', r.lvl === 'down' && !/clear/i.test(r.lines.join()), r); }
    L = await cut(Object.assign({}, full, { [SM + 'smoke_alarm']: st('on'), [SM + 'lost']: st('on') })); ok('smoke: a real alarm stays an alarm', L.get(93).lvl === 'alarm', L.get(93)); }
  for (const v of ['unavailable', 'unknown', null]) { L = await cut({ 'binary_sensor.garage_door_down_contact': v && st(v) }); const r = L.get(41); ok('garage door, its contact ' + (v || 'gone') + ': not known, the old word named as old, and the drawing knows no state', r.lvl === 'unknown' && /Not known/.test(r.lines.join()) && L.states()['cover.garage_door'].state === 'unknown', r); }
  L = await cut({ 'binary_sensor.garage_door_down_contact': st('on') }); ok('garage door: the contact says open, so open', L.states()['cover.garage_door'].state === 'open', L.states()['cover.garage_door']);
  { const HUB = 'binary_sensor.zigbee2mqtt_bridge_connection_state'; L = await cut({ [HUB]: st('off'), 'binary_sensor.front_door_contact': st('on'), 'binary_sensor.kitchen_sink_leak_water_leak': st('on') });
    const z = [25, 26, 27, 28, 30, 31, 32, 33, 34, 35, 36]; ok('Zigbee hub down: none of its 11 devices is green', z.every((k) => L.get(k) && L.get(k).lvl !== 'ok'), z.map((k) => [k, L.get(k).lvl])); ok('and an open door stays open, a wet floor an alarm, the garage not known', L.states()['binary_sensor.front_door_contact'].state === 'on' && L.get(32).lvl === 'alarm' && L.get(41).lvl === 'unknown', [L.get(32), L.get(41)]); }
  L = await cut({ 'binary_sensor.remote_ui': st('off') }); ok('internet link down: the four cloud plugs and Sharky are last known, not on or green', [21, 22, 23, 24, 62].every((k) => L.get(k).lvl === 'unknown' && /Last known/.test(L.get(k).lines.join())), [21, 22, 23, 24, 62].map((k) => L.get(k))); ok('and the Kasa lights, which are in the house, still report', L.get(16).lvl === 'ok', L.get(16));
  L = await cut({ 'input_boolean.grandfather_clock': st('on'), 'input_datetime.grandfather_clock_heartbeat': { attributes: { timestamp: (SUMMER - 5 * 3600000) / 1000 } } }); ok('clock switched on, no sign of life for 5 hours: not green', L.get(79).lvl === 'warn', L.get(79));
  L = await cut({ 'input_boolean.grandfather_clock': st('on') }); ok('clock switched on and alive: green', L.get(79).lvl === 'ok', L.get(79));
  L = await cut({ 'media_player.living_room_echo_dot': st('idle'), 'media_player.bedroom_apple_tv': st('off') }); ok('Echo and Apple TV: on and unplugged look the same, so no green, and the card says so', [51, 54].every((k) => L.get(k).lvl === 'unknown' && /look the same/.test(L.get(k).lines.join())), [L.get(51), L.get(54)]);
  { const live = read('docs/house-plan/plan-live.js'); ok('the flat drawing writes GARAGE DOOR OPEN only for open, opening, closing, never for not known', /e && gd && \/\^open\|closing\/\.test\(e\.state\)/.test(live) && !/gd && e\.state !== 'closed'/.test(live)); }
  // A connection that hangs (26 Dec 2026): the last picture may not stand there as now for ever.
  { const src = read('docs/house-plan/plan-live.js'), i = src.indexOf('async function getJson('), f = i < 0 ? null : src.slice(i, src.indexOf('\n  }', i) + 4); let r = 'no time limit', wait = 0;
    if (f) { const go = new Function('fetch', 'setTimeout', 'clearTimeout', 'AbortController', f + '\nreturn getJson;')((u, o) => new Promise((y, n) => o.signal.addEventListener('abort', () => n(new Error('cut off')))), (g, ms) => { wait = ms; setImmediate(g); return 1; }, () => {}, AbortController); try { await go('/x'); r = 'answered'; } catch (e) { r = e.message; } }
    ok('a connection that hangs counts as no answer within 30 seconds', r === 'cut off' && wait > 0 && wait <= 30000, [r, wait]); { const j = src.indexOf('async function poll()'), poll = src.slice(j, src.indexOf('function show(read)', j)); ok('and every reading of the map goes through it', !!f && j > 0 && poll.length < 4000 && !/fetch\(/.test(poll), 'a fetch without a limit');
    const app = read('index.html'), k = app.indexOf("if (path === '/api/states')"), share = src.slice(src.indexOf('async function shared()'), src.indexOf('function keptByApp()')); ok('the first one, shared with the app, has the limit of the app, and one that hangs is not asked a second time', /haFetchRaw\(path, \{ signal: AbortSignal\.timeout\(25000\)/.test(app.slice(k, k + 300)) && share.length > 100 && !/catch/.test(share), share.slice(0, 200)); } }
  // the app's own page
  const page = read('index.html'), { takeFrom } = require('./lib/page-functions'); let q = null; try { q = takeFrom(root); } catch (e) { /* older page */ }
  const fn = (now) => { class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } } return new Function('Date', ['IRR_WINTERIZED'].map((x) => q('var ' + x + ' ')).concat(['irrTimer', 'irrOffState', 'irrWinterized', 'irrDay', 'houseTime', 'houseAt', 'houseParts', 'hccNoData', 'irrOut'].map((x) => q('function ' + x + '('))).join('\n') + '\nreturn irrOut;')(Clock); };
  let out = null; try { out = fn(WINTER); } catch (e) { out = null; }
  ok('the Devices tile does not count the unplugged timer as answering', !!out && out(Object.values(house(WINTER, dead).S)) === true && /irrOut\(states\) \? 'All but sprinklers' : 'All answering'/.test(page));
  ok('and does when Orbit hears it', !!out && out(Object.values(house(SUMMER, { connected: true }).S)) === false);
  ok('the watering page has no made-up zone cards and no fixed word of live', !/id="irrZonesPreview">\s*<div class="zone-card"/.test(page) && !/Live from Orbit B-Hyve/.test(page) && !/automatically skips watering/.test(page) && !/&middot; 6 zones/.test(page));
  console.log(n - bad + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
