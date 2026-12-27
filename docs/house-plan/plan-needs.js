// MADE from index.html by scripts/house-plan-pack.js: what needs you, and what is worth a look. Do not edit: change houseNeeds() in
// index.html, then  node scripts/asset-version-gate-test.js --record
(function () {
var MOWER_OUT_OF_SERVICE = 'Replacement engine installed 12-19 is defective (never ran) — warranty claim in progress';
var INV_SERVER = 'binary_sensor.hcc_machines_acer_laptop_online';
var IRR_WINTERIZED = {from:'2026-12-09', until:'2027-04-01'};
function houseNeeds(states, warned, warnedOk){
  var out = { red: [], needs: [], look: [], tell: [] }, by = {}, now = Date.now(), used = {}; states.forEach(function(s){ by[s.entity_id] = s; });
  function add(k, name, say, go, ids, text){ var x = { name: name, say: say, text: text || name + ': ' + say, go: go, ids: ids || [] }; out[k].push(x); x.ids.forEach(function(i){ used[i] = 1; }); return x; }
  function nm(s){ return String((s.attributes && s.attributes.friendly_name) || s.entity_id.split('.')[1].replace(/_/g, ' ')).trim(); }
  function low(t){ return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); }
  function span(ms){ var m = Math.round(ms / 60000); return m < 90 ? m + ' minutes' : m < 2880 ? Math.round(m / 60) + ' hours' : Math.round(m / 1440) + ' days'; }
  function mute(){ return 'not answering'; }   // without how long: Home Assistant's own time for it moves at every restart (27 Dec 2026)
  function sensor(cls, end){ return states.filter(function(s){ return s.entity_id.indexOf('binary_sensor.') === 0 && ((s.attributes && s.attributes.device_class === cls) || (end && end.test(s.entity_id))); }); }

  sensor('moisture', /_water_leak$/).forEach(function(s){
    var n = nm(s).replace(/\s+(Moisture|Water leak)$/i, '');
    if (s.state === 'on') add('red', 'Water leak', n, 'utilWater', [s.entity_id]).wet = true;
    else if (hccNoData(s)) add('needs', low(n) + ' sensor', mute(s), 'utilWater', [s.entity_id]);
  });
  sensor('gas').forEach(function(s){ if (s.state === 'on') add('red', 'Gas alarm', nm(s), 'utilGas', [s.entity_id]); });
  var smoke = hccSmokeDetectors(states), on = smoke.filter(function(s){ return s.state === 'on'; });
  on.forEach(function(s){ add('red', (s.attributes.device_class === 'carbon_monoxide' ? 'Carbon monoxide' : 'Smoke') + ' alarm', nm(s), 'smokeCard', [s.entity_id]); });
  if (!smoke.length) { if (states.length) add('needs', 'Smoke & CO alarms', 'not found', 'smokeCard'); }
  else if (!on.length) {
    var base = hccSmokeBase(smoke[0]), seen = hccSmokeSib(states, base, 'sensor', '_last_seen'), onl = hccSmokeSib(states, base, 'binary_sensor', '_online'), lost = hccSmokeSib(states, base, 'binary_sensor', '_lost');
    var q = (onl && onl.state === 'off') || (lost && lost.state === 'on') ? 'Offline' : smoke.some(hccNoData) ? 'Not updating' : seen && now - Date.parse(seen.state) > 26 * 3600000 ? 'No check-in' : '';
    if (q) add('needs', 'Smoke alarm', q.toLowerCase(), 'smokeCard', smoke.map(function(s){ return s.entity_id; }), 'Smoke alarm not reporting: ' + q);
    var bust = hccSmokeFaults(states, base).filter(function(s){ return /_fault$/.test(s.entity_id) && s.state === 'on'; }), cell = hccSmokeSib(states, base, 'binary_sensor', '_battery_state');
    bust.forEach(function(s){ add('needs', 'Smoke alarm fault', nm(s), 'smokeCard', [s.entity_id]); });
    if (cell && cell.state === 'on' && !bust.some(function(s){ return /battery/.test(s.entity_id); })) add('needs', 'Smoke alarm', 'battery low, change it', 'smokeCard', [cell.entity_id]);
    if (hccSmokeGone(states, smoke)) add('needs', hccSmokeGone(states, smoke), 'not found', 'smokeCard');
  }

  var h = houseParts().h, g = garagePick(states), gs = g.cover || g.sensor;
  if (gs) {
    var open = g.cover ? /^(open|opening|closing)$/.test(gs.state) : !hccNoData(gs) && garageSensorIsOpen(gs), ids = [gs.entity_id].concat(gs.by || []);
    if (open) add(h >= 6 && h < 22 ? 'tell' : 'needs', 'Garage', 'open', 'garageCard', ids, 'Garage open');
    else if (g.cover ? gs.state !== 'closed' : hccNoData(gs)) add('needs', 'Garage door', mute(gs), 'garageCard', ids);
  }
  hccDoorSensors(states).forEach(function(s){
    var n = nm(s).replace(/(\s+door)(\s+(door|contact))+$/i, '$1').trim();
    if (hccDoorIsOpen(s)) add('needs', n, 'open', 'doorsCard', [s.entity_id], n + ' open'); else if (hccNoData(s)) add('needs', n, mute(s), 'doorsCard', [s.entity_id]);
  });
  states.forEach(function(s){
    var b = /^binary_sensor\.((?!.*(blink|camera|doorbell)).*(door|leak|contact|window).*)_battery(_really)?_low$/.exec(s.entity_id), p; if (!b || used['battery ' + b[1]]) return;
    p = by['sensor.' + b[1] + '_battery']; if (s.state !== 'on' && !(p && !hccNoData(p) && +p.state < 15)) return;
    used['battery ' + b[1]] = 1; var leak = /leak/.test(b[1]), wk = by['binary_sensor.' + b[1] + '_battery_really_low'], fell = wk && wk.state === 'on' && wk.attributes ? +wk.attributes.lowest_7d : NaN;
    add('needs', low(nm(s).replace(/\s+Battery( Really)? Low$/i, '').replace(/(\s+door)\s+door$/i, '$1')) + ' sensor', 'battery low, change it' + (p && fell < +p.state ? ', fell to ' + Math.round(fell) + '% this week' : ''), leak ? 'utilWater' : 'doorsCard', [s.entity_id, 'binary_sensor.' + b[1] + '_battery_low']).leak = leak;
  });
  var t = by['climate.hcc_thermostat'], warm = houseInside(states), tv = t && !hccNoData(t) ? parseFloat((t.attributes || {}).current_temperature) : NaN;   // the front page's own number ...
  if (tv < 50 && !(warm && warm.v < 50)) warm = { v: Math.round(tv), station: false, only: true };   // ... but a warm bedroom does not outvote a cold thermostat
  var cold = !!warm && warm.v < 50;
  // freezing by our own weather station, and only on a reading from the last hour: an old one or none claims nothing
  var o = by['sensor.my_weather_station_temperature'], ice = !!o && !hccNoData(o) && String(o.state).trim() !== '' && +o.state <= 32 && now - Date.parse(o.last_reported || o.last_updated) <= 3600000;
  if (t && hccNoData(t)) add('needs', 'Thermostat', mute(t), 'tstatCard', [t.entity_id]);
  else if (ice && t && /^(off|cool|dry|fan_only)$/.test(t.state)) add('needs', 'Heat', 'off, and it is freezing outside', 'tstatCard', [t.entity_id], 'Heat is off and it is freezing outside' + (cold ? ', ' + warm.v + '\u00b0 inside' : ''));
  if (cold && !out.needs.some(function(x){ return x.name === 'Heat'; })) add('needs', 'Cold inside', warm.v + '\u00b0' + (warm.only ? ' at the thermostat' : ''), 'tstatCard', [warm.station ? 'sensor.my_weather_station_inside_temperature' : t.entity_id]);
  states.forEach(function(s){ if (s.entity_id.indexOf('siren.') === 0 && hccNoData(s)) add('needs', nm(s) + ' siren', mute(s), '', [s.entity_id]); });
  s = by['binary_sensor.zigbee2mqtt_bridge_connection_state']; if (s && s.state === 'off') add('needs', 'Zigbee', 'down, so doors and leaks cannot be seen', '', [s.entity_id]);
  (warned || []).forEach(function(a){
    var c = alertSeverityClass(a), w = nwsFact(a.description, 'WHEN').replace(/^From .* to /, 'Until ').replace(/\s+C[SD]T\b/, '').replace(/\.$/, ''), ev = a.event || 'Weather alert';
    add(c === 'al-warning' ? 'red' : c === 'al-watch' ? 'needs' : 'tell', ev, w, 'wxAlertsCard', [], ev + (w && w.length < 40 ? '. ' + w : '')).alert = a;
  });
  if (warnedOk === false) add('tell', 'Weather warnings', 'could not be read', 'wxAlertsCard', [], 'Weather warnings could not be read');

  // Worth a look.
  var s = by['binary_sensor.hcc_machines_beast_online']; if (s && s.state === 'off') add('look', 'The Beast', 'not answering', '', [s.entity_id]);
  s = by['binary_sensor.remote_ui']; if (s && s.state === 'off') add('look', 'Home Assistant cloud link', 'down', '', [s.entity_id]);
  ['Water', 'Gas'].forEach(function(k){
    var m = hccMeter(states, k.toLowerCase()), v = by['sensor.gas_meter_reading'];
    if (m.old) add('look', k + ' meter', 'quiet for ' + span(m.age), 'util' + k, [m.id]); else if (k === 'Gas' && v && hccNoData(v)) add('look', 'Gas meter', 'no reading', 'utilGas', [v.entity_id]);
  });
  var em = hccElectric(states), emBad = !em ? '' : em.none ? 'no reading' : em.old ? 'quiet for ' + span(em.age) : '';
  if (emBad) add('look', 'Electric meter', emBad, 'utilElectric', [em.id]);
  s = by['sensor.my_weather_station_temperature'];
  if (s && hccNoData(s)) add('look', 'Weather station', mute(s), '', [s.entity_id]); else if (s && now - Date.parse(s.last_reported || s.last_updated) > 3600000) add('look', 'Weather station', 'no new reading for ' + span(now - Date.parse(s.last_reported || s.last_updated)), '', [s.entity_id]);
  s = by['input_boolean.grandfather_clock'];   // switched on is not alive: the clock's own program says so every 5 minutes
  if (s && s.state === 'on') { var beat = ((by['input_datetime.grandfather_clock_heartbeat'] || {}).attributes || {}).timestamp * 1000; if (!(now - beat <= 900000)) add('look', 'Grandfather clock', beat ? 'no sign of life for ' + span(now - beat) : 'no sign of life', '', [s.entity_id]); }
  if (by[INV_SERVER] && by[INV_SERVER].state === 'on') {
    s = by['sensor.hcc_studio_studio_driver_heartbeat']; if (s && !(now - Date.parse(s.state) <= 720000)) add('look', 'Studio driver', isNaN(Date.parse(s.state)) ? mute(s) : 'last ran ' + span(now - Date.parse(s.state)) + ' ago', '', [s.entity_id]);
    s = by['sensor.hcc_studio_lab_ready'];
    if (s) {
      var a = s.attributes || {}, late = now - Date.parse(a.checked), bad = hccNoData(s) ? mute(s) : +a.fail > 0 ? a.fail + ' failing' : isNaN(late) ? 'no check time' : late > 2700000 ? 'last checked ' + span(late) + ' ago' : '';
      if (bad) add('look', 'Studio go-live board', bad, '', [s.entity_id]);
    }
  }
  s = by['sensor.hp_officejet_4650_series']; if (s && s.state === 'stopped') add('look', 'Printer', 'stopped', '', [s.entity_id]);
  states.forEach(function(x){ if (/^binary_sensor\..*_contact$/.test(x.entity_id) && hccNoData(x) && !used[x.entity_id]) add(/garage_door_down/.test(x.entity_id) ? 'needs' : 'look', low(nm(x).replace(/\s+(door|contact)$/i, '')) + ' sensor', mute(x), 'doorsCard', [x.entity_id]); });
  // What the house map keeps an eye on, by name: only who knows what should be there can miss a thing Home Assistant has lost altogether.
  // '!' = it guards the house or closes it. Less than half of them there: Home Assistant is still starting; that is one thing, not forty.
  var HAS = { '!Front door': 'binary_sensor.front_door_contact', '!Back deck door': 'binary_sensor.back_deck_door_contact', '!Garage man door': 'binary_sensor.garage_man_door_contact', '!Garage door down sensor': 'binary_sensor.garage_door_down_contact',
    '!Guest bath leak sensor': 'binary_sensor.guest_bath_leak_water_leak', '!Kitchen sink leak sensor': 'binary_sensor.kitchen_sink_leak_water_leak', '!Kitchen refrigerator leak sensor': 'binary_sensor.kitchen_refrigerator_leak_water_leak',
    '!Garage door': 'cover.garage_door', '!Garage door opener': 'switch.garage_garage_door_opener', '!Thermostat': 'climate.hcc_thermostat', '!301 alarm siren': 'siren.301_alarm', '!Zigbee': 'binary_sensor.zigbee2mqtt_bridge_connection_state',
    'Smoke alarm check-in time': 'sensor.smoke_and_co2_last_seen', 'Spare contact': 'binary_sensor.spare_contact_1_contact', 'The Beast': 'binary_sensor.hcc_machines_beast_online', 'Home Assistant cloud link': 'binary_sensor.remote_ui',
    'Front doorbell camera': 'binary_sensor.301_front_doorbell_motion', 'Driveway camera': 'binary_sensor.301_driveway_motion', 'Front right camera': 'binary_sensor.front_right_motion', 'Back left camera': 'binary_sensor.back_left_motion', 'Backyard camera': 'binary_sensor.301_backyard_motion', 'Garage camera': 'binary_sensor.garage_motion',
    'Bedroom cans': 'light.bedroom_cans', 'Kitchen and dining cans': 'light.kitchen_dining_room_cans', 'Living room cans': 'light.livingroom_cans', 'Master bath cans': 'switch.masterbath_cans', 'Jeff\u2019s bed lamp': 'switch.bed_lamp_socket_1', 'Angela\u2019s bed lamp': 'switch.smart_socket_2_socket_1',
    'Garage fan plug': 'switch.mini_smart_socket11_2_socket_1', 'Hot water pump': 'switch.hot_water_heater_socket_1', 'Garage repeater plug': 'light.garage_repeater', 'Floating repeater plug': 'light.floating_repeater', 'Fire TV': 'media_player.fire_tv_viewing_room', 'Apple TV': 'media_player.bedroom_apple_tv',
    'Living room Echo Dot': 'media_player.living_room_echo_dot', 'Sharky': 'vacuum.sharky', 'Weather station': 'sensor.my_weather_station_temperature', 'Grandfather clock': 'input_boolean.grandfather_clock', 'Garage laptop watch': 'binary_sensor.hcc_machines_garage_laptop_online', 'KitchenPC watch': 'binary_sensor.hcc_machines_kitchenpc_online',
    'Garage PC': 'media_player.garagepc', 'Printer': 'sensor.hp_officejet_4650_series', 'Watering timer': 'switch.z1_front_right switch.z2_front_left switch.z3_back_left switch.z4_back_right switch.z5_right_side_drive switch.garden' };
  HAS['Acer laptop watch'] = INV_SERVER;
  if (by[INV_SERVER] && by[INV_SERVER].state === 'on') { HAS['Studio driver'] = 'sensor.hcc_studio_studio_driver_heartbeat'; HAS['Studio go-live board'] = 'sensor.hcc_studio_lab_ready'; }
  var names = Object.keys(HAS), there = names.filter(function(k){ return HAS[k].split(' ').some(function(i){ return by[i]; }); }).length;
  if (there * 2 >= names.length) names.forEach(function(k){
    // the Garage PC and the printer do not answer when they are switched off, and that is no fault
    var ids = HAS[k].split(' '), gone = ids.filter(function(i){ return !by[i]; }), dumb = ids.filter(function(i){ return by[i] && hccNoData(by[i]) && !(by[i].state === 'unavailable' && /garagepc|officejet/.test(i)); });
    if ((gone.length || dumb.length) && !ids.some(function(i){ return used[i]; })) add(k.charAt(0) === '!' ? 'needs' : 'look', k.replace('!', ''), dumb.length ? mute(by[dumb[0]]) : 'not in Home Assistant any more', '', ids);
  });
  // Home Assistant is still starting and has not named every house door (or leak sensor) yet: the ones it has cannot stand for all of them.
  function partly(re){ var l = names.map(function(k){ return HAS[k]; }).filter(function(i){ return re.test(i); }); return there * 2 < names.length && l.some(function(i){ return by[i]; }) && l.some(function(i){ return !/garage_door_down|spare/.test(i) && !by[i]; }); }
  out.starting = partly(/_contact$/); out.startingLeaks = partly(/_water_leak$/);
  if (ice) out.needs.forEach(function(x){ if (x.name === 'Thermostat') { x.say += ', and it is freezing outside'; x.text += ', and it is freezing outside'; } });
  if (there * 2 < names.length && (states.length > 100 || out.starting || out.startingLeaks)) add('needs', 'Home Assistant', 'most of the house is not there yet', 'guardianCard');
  var quiet = hccQuietThings(states);
  quiet.list.forEach(function(x){ if (!x.ids.some(function(i){ return used[i]; })) add('look', x.name, mute(x.first), 'devices', x.ids); });
  var all = states.filter(function(x){ return /^(light|switch|sensor|binary_sensor|cover|lock|climate|camera|media_player|fan|vacuum|number|select)\./.test(x.entity_id); });
  var off = all.filter(function(x){ return /^(unavailable|unknown)$/.test(x.state) && !hccNormallyUnknown(x.entity_id); }).length;
  if (off > 0.15 * all.length) add('needs', off + (off === 1 ? ' device' : ' devices'), 'offline', 'guardianCard', [], off + (off === 1 ? ' device' : ' devices') + ' offline');

  var n = out.needs.length, l = out.look.length;
  out.say = out.red.length ? 'Look at this now.' : n === 1 ? 'One thing needs you.' : n ? n + ' things need you.' : l ? 'Nothing needs you.' : 'All is well.';
  out.lookSay = l === 1 ? 'One thing worth a look' : l ? l + ' things worth a look' : '';
  return out;
}
function irrTimer(zones){
  var z=zones.filter(Boolean), a=(z[0]&&z[0].attributes)||{}, at=a.connection_raw&&a.connection_raw.last_connected_at;
  if(!z.length || a.connected===true || z.some(function(x){ return x.state==='on'; }) || z.every(hccNoData)) return null;
  if(a.connected!==false) return {why:'unknown', say:'Orbit has not said whether the timer is connected'};
  var o=irrOffState(false,at), on=at?irrDay(at):'';
  return {why:o.why, say:o.zone+(on?', last heard '+on:'')};
}
function irrOffState(connected,lastConn){
  if(connected===true) return null;
  if(irrWinterized()) return {why:'winter', mode:'WINTER', badge:'OFF', pill:'OFF FOR WINTER', color:'var(--muted)', cls:'wx-load',
    banner:'&#10052;&#65039; Winterized '+irrDay(IRR_WINTERIZED.from)+' and unplugged. Nothing runs until spring.', zone:'Off for the winter'};
  if(connected===false){ var since=lastConn?' since '+irrDay(lastConn):'';
    return {why:'offline', mode:'OFFLINE', badge:'OFFLINE', pill:'OFFLINE'+since, color:'var(--bad)', cls:'wx-no',
      banner:'&#128688; The timer is OFFLINE'+since+'. Nothing will water until it is back.', zone:'Timer offline'}; }
  return {why:'unknown', mode:'', badge:'', pill:'CHECK APP', color:'var(--warn)', cls:'wx-load',
    banner:'No zone is running, but B-Hyve has not said whether the timer is connected.', zone:''};
}
function irrWinterized(){ var d=new Date().toLocaleDateString('en-CA'); return d>=IRR_WINTERIZED.from && d<IRR_WINTERIZED.until; }
function irrDay(t){ try{ return houseTime(t).toLocaleDateString([],{timeZone:'America/Chicago', month:'short',day:'numeric'}); }catch(e){ return ''; } }
function houseTime(v){
  var m=/^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?)?$/.exec(String(v));
  return m ? houseAt(+m[1],m[2]-1,+m[3],m[4]==null?12:+m[4],+(m[5]||0),+(m[6]||0)) : new Date(v||NaN);
}
function houseInside(states, example){
  function get(id){ return states.find(function(s){ return s.entity_id === id; }); }
  var s = get('sensor.my_weather_station_inside_temperature'), v = hccNoData(s) ? NaN : parseFloat(s.state), t = get('climate.hcc_thermostat');
  if (isFinite(v) && (example || !(Math.round((Date.now() - Date.parse(s.last_reported || s.last_updated)) / 60000) > 60))) return { v: Math.round(v), station: true };
  v = hccNoData(t) ? NaN : parseFloat((t.attributes || {}).current_temperature); return isFinite(v) ? { v: Math.round(v), station: false } : null;
}
function hccQuietThings(states){
  var DOM = /^(light|switch|sensor|binary_sensor|cover|lock|climate|camera|media_player|fan|vacuum|number|select)\./;
  var all = states.filter(function(s){ return DOM.test(s.entity_id); }), acer = states.filter(function(s){ return s.entity_id === INV_SERVER; })[0];
  function tail(s){ return s.entity_id.split('.')[1]; }
  function dead(s){ return s.state === 'unavailable' || s.state === 'unknown'; }
  function known(s){
    var id = s.entity_id;
    return hccNormallyUnknown(id) ||
      id === 'sensor.thermostat_timestamp' ||                       // no timed hold is set
      /^sensor\.home_lightning_/.test(id) ||                        // no strike yet
      /^media_player\.(garagepc|dellmasterbed)$/.test(id) || /alexa_app_for_pc$/.test(id) ||   // computers that are off, app names
      id === 'binary_sensor.gle_350_engine_state' ||                // the car service that ended
      // The front doorbell has never sent these two: not one stored value in the six months its neighbors have. 'unknown' is all there is,
      // so it is no reading that went blank. 'unavailable' is something else and is still told.
      (s.state === 'unknown' && /_301_front_doorbell_(temperature|wi_fi_signal_strength)$/.test(id)) ||
      /^(switch|select)\..*(echo|fire_tv).*_bluetooth(_source)?$/.test(id) ||   // Alexa's Bluetooth choice: a setting, no device, and a speaker group has none (27 Dec 2026)
      id.indexOf('sensor.hp_officejet') === 0 ||                    // a printer that is switched off
      (/\.hcc_studio_/.test(id) && acer && acer.state === 'off') || // the studio computer is off
      (/^sensor\.hcc_mower_/.test(id) && !!MOWER_OUT_OF_SERVICE);   // the mower is out of service
  }
  // only readings with the same first word can be kin. Asking all of them each time cost a slow phone a quarter of a second
  var things = {}, blank = [], list = {}, by = Object.create(null);
  all.forEach(function(s){ var w = tail(s).split('_')[0]; (by[w] = by[w] || []).push(s); });
  all.forEach(function(s){
    if (!dead(s) || known(s)) return;
    var p = tail(s).split('_'), root = '', n = 0, kin = [];
    for (var i = 1; i <= p.length && !root; i++){
      var pre = p.slice(0, i).join('_'); kin = by[p[0]].filter(function(x){ var t = tail(x); return t === pre || t.indexOf(pre + '_') === 0; });
      if (kin.every(dead)){ root = pre; n = kin.length; }
    }
    if (!root){ root = tail(s); n = 1; kin = [s]; }   // others of its family still answer: then it is this one alone, under its own name
    var solo = /^(light|switch|cover|lock|climate|media_player|fan|vacuum)\./.test(s.entity_id);
    // 'unknown' = the thing answers but has no value; only 'unavailable' means nobody is answering
    if (kin.some(function(x){ return x.state === 'unavailable'; }) && (n > 1 || solo || root === p[0])) things[root] = (n === 1 && s.attributes && s.attributes.friendly_name) || root.replace(/_/g, ' ').replace(/\b[a-z]/g, function(c){ return c.toUpperCase(); });
    else { blank.push(s.entity_id); return; }
    list[root] = { name: things[root], ids: kin.map(function(x){ return x.entity_id; }), first: s };
  });
  var names = Object.keys(things).map(function(k){ return things[k]; });
  return { things: names, list: Object.keys(list).map(function(k){ return list[k]; }), blank: blank, say: names.slice(0, 2).join(', ') + (names.length > 2 ? ' + ' + (names.length - 2) + ' more' : '') +
    (blank.length ? (names.length ? ', ' : '') + blank.length + ' blank reading' + (blank.length > 1 ? 's' : '') : '') };
}
function hccNormallyUnknown(id){
  // Alexa timer/alarm/reminder: 'unknown' means NOTHING IS SET. Settled 2026-09-04,
  // when these same readings were added to HCC-Audit.py's baseline for this reason.
  if (/_next_(alarm|timer|reminder)$/.test(id)) return true;
  // iOS Companion sensors the phone only reports under specific conditions.
  if (id.indexOf('iphone') !== -1 &&
      /_(ssid|bssid|sim_1|sim_2|storage|connection_type|geocoded_location|last_update_trigger|audio_output|camera_stream|activity|steps|pressure|distance|current_pace|average_active_pace|current_cadence|floors_ascended|floors_descended|kiosk_mode|kiosk_volume|kiosk_brightness|focus)$/.test(id)) return true;
  // The garage camera is a MAINS-POWERED MINI WITH NO BATTERY, so no temperature and no
  // wi-fi sensor is documented-normal (SESSION_START.md section 5). Never report it as a fault.
  if (id.indexOf('blink_garage_temperature') !== -1 || id.indexOf('blink_garage_wi_fi') !== -1) return true;
  // EV-only entity on a gas vehicle - it can never populate on the GLE 350.
  if (id === 'sensor.gle_350_end_of_charge') return true;
  // The siren's volume select is WRITE-ONLY in practice - zigbee_mesh_routers_2026-08-27.md:
  // "never reports state - it stayed unknown through every set." Automations pass the level
  // in the mqtt payload and never trust the select, so unknown here is expected forever.
  if (id === 'select.301_alarm_volume') return true;
  return false;
}
function hccNoData(s){ return !s || s.state === 'unavailable' || s.state === 'unknown' || s.state == null || s.state === ''; }
function hccMeter(states, k){
  var e = states.filter(function(s){ return s.entity_id === 'sensor.' + k + '_meter_last_seen'; })[0], age = Date.now() - (hccNoData(e) ? NaN : Date.parse(e.state));
  return { id: e ? e.entity_id : null, age: age, old: age > 6 * 3600000 };
}
function hccElectric(states){
  function get(r){ return states.filter(function(s){ return r.test(s.entity_id); })[0]; }
  var now = get(/^sensor\.electric_(now|power)$/), m = now || get(/^sensor\..*smarthub.*monthly/); if (!m) return null;
  var age = Date.now() - Date.parse(now ? m.last_reported || m.last_updated : (m.attributes || {}).last_reading_time);
  return { id: m.entity_id, none: hccNoData(m) || !isFinite(parseFloat(m.state)), age: age, old: age > (now ? 2 : 72) * 3600000 };
}
function houseParts(t){
  var n=t==null?Date.now():+new Date(t), o={};
  if(!isFinite(n)) return {y:NaN,m:NaN,d:NaN,h:NaN,min:NaN,s:NaN};
  houseParts.f=houseParts.f||new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
  houseParts.f.formatToParts(n).forEach(function(p){ o[p.type]=+p.value; });
  return {y:o.year,m:o.month-1,d:o.day,h:o.hour,min:o.minute,s:o.second};
}
function alertSeverityClass(a){
  var ev=(a.event||'').toLowerCase();
  if(/\bwarning\b/.test(ev)) return 'al-warning';
  if(/\bwatch\b/.test(ev))   return 'al-watch';
  if(/advisory|statement/.test(ev)) return 'al-advisory';
  return 'al-other';
}
function nwsFact(desc,name){ var m=new RegExp('\\*\\s*'+name+'\\.\\.\\.([\\s\\S]*?)(?=\\n\\s*\\n|\\n\\*|$)').exec(String(desc||'').replace(/\r/g,'')); return m?m[1].replace(/\s+/g,' ').trim():''; }
function hccDoorSensors(states){
  return states.filter(function(s){
    if (s.entity_id.indexOf('binary_sensor.') !== 0) return false;
    var id = s.entity_id.toLowerCase();
    if (id.indexOf('ai_doorbell') >= 0) return false;
    if (/(battery|_low|motion|camera|tamper|spare|update|connectivity|problem|linkquality|signal)/.test(id)) return false;
    if (id.indexOf('mercedes') >= 0 || id.indexOf('gle') >= 0 || id.indexOf('mbapi') >= 0) return false;
    if (garageIsOverheadDoor(id)) return false;
    var dc = (s.attributes && s.attributes.device_class) || '';
    if (dc === 'door' || dc === 'window' || dc === 'opening') return true;
    return id.indexOf('door') >= 0 || id.indexOf('window') >= 0;
  });
}
function hccDoorIsOpen(s){ return s.state === 'on' || s.state === 'open'; }
function garageIsOverheadDoor(entityId){
  var id = String(entityId || '').toLowerCase();
  if (id.indexOf('garage') < 0) return false;
  return !/(battery|_low|motion|camera|tamper|spare|update|connectivity|problem|linkquality|signal|man_door|man-door|person_door|light|lock|laptop|online|hcc_machines|hcc_studio|secure)/.test(id);  // 12-11: + machine-presence/studio sensors and garage_secure (both on = fine, read as door OPEN on the fallback path)
}
function garagePickOne(states, domain, exactId, extraOk){
  var exact = states.filter(function(s){ return s.entity_id === exactId; })[0];
  if (exact) return exact;
  return states.filter(function(s){
    return s.entity_id.indexOf(domain) === 0 && garageIsOverheadDoor(s.entity_id) && (!extraOk || extraOk(s.entity_id));
  })[0];
}
function garagePick(states){
  var cover = garagePickOne(states, 'cover.', null);
  var sw = garagePickOne(states, 'switch.', garageOpenerId());
  var sensor = garagePickOne(states, 'binary_sensor.', garagePositionId());
  // The cover is worked out from the contact on the door. With the contact silent its "closed" is a memory, not a reading.
  if (cover && cover.state === 'closed' && hccNoData(sensor)) cover = Object.assign({}, cover, { state: 'unknown' }, sensor ? { last_changed: sensor.last_changed, by: sensor.entity_id } : {});
  // The contact is the one on the door: it says open, so open it is, whatever the cover still says.
  else if (cover && cover.state === 'closed' && sensor && garageSensorIsOpen(sensor)) cover = Object.assign({}, cover, { state: 'open', last_changed: sensor.last_changed, by: sensor.entity_id });
  return { cover: cover, sw: sw, sensor: sensor };
}
function garageOpenerId(){ return 'switch.garage_garage_door_opener'; }
function garagePositionId(){ return 'binary_sensor.garage_door_down_contact'; }
function garageSensorIsOpen(sensor){
  var isOn = String(sensor.state || '').toLowerCase() === 'on';
  var inverted = /closed/i.test(sensor.entity_id) || /closed/i.test((sensor.attributes && sensor.attributes.friendly_name) || '');
  return inverted ? !isOn : isOn;
}
function hccSmokeDetectors(states){
  var cls = { smoke: 1, carbon_monoxide: 1 };
  return states.filter(function(s){
    return s.entity_id.indexOf('binary_sensor.') === 0
        && s.attributes && cls[s.attributes.device_class]
        && s.entity_id.toLowerCase().indexOf('too_much') < 0;
  });
}
function hccSmokeBase(det){
  return String(det.entity_id).replace(/^binary_sensor\./, '')
         .replace(/_(hardwire_smoke|smoke|co|carbon_monoxide)_alarm$/, '');
}
function hccSmokeSib(states, base, domain, suffix){
  var want = domain + '.' + base + suffix;
  for (var i = 0; i < states.length; i++) if (states[i].entity_id === want) return states[i];
  return null;
}
function hccSmokeGone(states, det){
  if (!hccSmokeSib(states, hccSmokeBase(det[0]), 'binary_sensor', '_online')) return '';
  var has = function(c){ return det.some(function(d){ return d.attributes.device_class === c; }); };
  return !has('smoke') ? 'Smoke alarm' : !has('carbon_monoxide') ? 'CO alarm' : '';
}
function hccSmokeFaults(states, base){
  var pre = 'binary_sensor.' + base + '_';
  return states.filter(function(s){
    return s.entity_id.indexOf(pre) === 0 && s.attributes && s.attributes.device_class === 'problem';
  });
}
function houseAt(y,m,d,h,min,s){
  var want=Date.UTC(y,m,d,h||0,min||0,s||0), t=want;
  for(var i=0;i<2;i++){ var p=houseParts(t); t+=want-Date.UTC(p.y,p.m,p.d,p.h,p.min,p.s); }
  return new Date(t);
}
function escHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function fpHour(t){ var h = houseParts(t).h; return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); }
window.hccNeeds = { ask: houseNeeds, inside: houseInside, timer: irrTimer, garage: garagePick, mowerOut: !!MOWER_OUT_OF_SERVICE };
Object.assign(window, { houseParts: houseParts, houseAt: houseAt, escHtml: escHtml, fpHour: fpHour });
})();
