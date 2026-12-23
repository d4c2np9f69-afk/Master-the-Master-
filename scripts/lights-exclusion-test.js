#!/usr/bin/env node
// lights-exclusion-test.js — what the GUARDIAN "Lights & Plugs" card may and may NOT control.
//
// Why this exists (each line is a real incident):
//  - 2026-09-24: "ALL OFF" was killing the A/C (switch.ac_relay) and PULSING the garage door
//    (switch.garage_garage_door_opener); the siren strobe (switch.301_alarm_light) is not a light.
//  - 2026-09-28, Jeff: "make sure that the repeaters stay on 24-7 they are listed as on they come
//    up as lights". The Zigbee USB repeaters are light.* — every light.* was admitted, so ALL OFF
//    and the brightness slider switched the mesh's routers off.
//
// Runs the REAL filter: it cuts the `states.filter(function(s){ ... })` block out of index.html
// and evaluates it, so a later edit to that block is what gets tested — not a copy of it.
// Usage: node scripts/lights-exclusion-test.js [path/to/index.html]
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', 'index.html');
const src = fs.readFileSync(file, 'utf8');

// 2026-12-22: the filter is now one shared function (card, Night Check and HOME), so the whole function is cut
// out by name, with the helpers it calls.
const cut = (name) => {
  const a = src.search(new RegExp('^function ' + name + '\\(', 'm'));
  if (a < 0) { console.error('✗ lights-exclusion-test: function ' + name + ' not found in ' + file); process.exit(1); }
  const one = src.slice(a, src.indexOf('\n', a)).trim();
  if (one.endsWith('}')) return one;                              // a one-line function
  return src.slice(a, src.indexOf('\n}', a) + 2);
};
const sfx = src.match(/var LIGHT_CONFIG_SUFFIX = (\/.*\/);/);
if (!sfx) { console.error('✗ lights-exclusion-test: LIGHT_CONFIG_SUFFIX not found'); process.exit(1); }
const app = new Function(sfx[0] + '\n'
  + ['lightIsIrrigation', 'hccIsGroup', 'hccLightsAndPlugs', 'hccIsLight', 'hccRealLights', 'lightName', 'lightsAll'].map(cut).join('\n')
  + '\nvar sent = null, window = {}; function loadLights(){} function haSend(p, body){ sent = { svc: p.split("/").pop(), ids: body.entity_id }; return { then: function(){} }; }'
  + '\nreturn { list: hccLightsAndPlugs, lights: hccRealLights, name: lightName, all: function(states, on){ window._lights = hccLightsAndPlugs(states); lightsAll(on); return sent; } };')();

const st = (id, a) => ({ entity_id: id, state: 'on', attributes: a || {} });
const states = [
  st('light.garage_repeater'), st('light.floating_repeater'),                        // must be OUT
  st('switch.ac_relay', { device_class: 'outlet' }),
  st('switch.garage_garage_door_opener', { device_class: 'outlet' }),
  st('switch.301_alarm_light'),
  // 2026-10-20: the siren's own switch sat in Lights & Plugs reading "OFF" (its original_name is
  // "Socket 1"), which made ALL ON a button that sounds the 120 dB house siren. Jeff: "the siren
  // plug needs to be relabeled and moved out of the light chain and protected with the alarm."
  st('switch.house_alarm', { device_class: 'outlet' }),
  // 2026-10-20, found by running this filter against a LIVE /api/states dump rather than trusting
  // the card to look right: the card held 16 entities and only 9 were lights or plugs.
  st('switch.smoke_and_co2_identifying'),            // fires the Kidde's own chirp
  st('switch.living_room_echo_dot_amazon_kids'),     // an Alexa setting, not a device
  // 2026-12-11 live walk: an HA light GROUP of two cans already listed - a 9th 'device', a 2nd 'on'.
  st('light.all_lights', { entity_id: ['light.livingroom_cans', 'light.kitchen_dining_room_cans'] }),
  st('light.livingroom_cans'), st('light.bedroom_cans'), st('light.kitchen_dining_room_cans'), // must be IN
  st('switch.bed_lamp_socket_1', { device_class: 'outlet', friendly_name: 'Jeff’s Bed lamp Socket' }), st('switch.masterbath_cans', { friendly_name: 'Masterbath cans ' }),
  st('switch.smart_socket_2_socket_1', { device_class: 'outlet', friendly_name: 'Angela’s Bed Lamp  Socket' }),
  // 2026-12-22: plugs that are not lights. ALL OFF would have cut the hot water pump, ALL ON started the garage fan.
  st('switch.hot_water_heater_socket_1', { device_class: 'outlet', friendly_name: '    Hot Water Circulation Pump Socket' }),
  st('switch.mini_smart_socket11_2_socket_1', { device_class: 'outlet', friendly_name: 'Garage fan  Socket' }),
];
const kept = app.list(states).map((d) => d.entity_id);

const mustOut = ['light.garage_repeater', 'light.floating_repeater', 'switch.ac_relay',
  'switch.garage_garage_door_opener', 'switch.301_alarm_light', 'switch.house_alarm',
  'switch.smoke_and_co2_identifying', 'switch.living_room_echo_dot_amazon_kids', 'light.all_lights'];
const mustIn = ['light.livingroom_cans', 'light.bedroom_cans', 'light.kitchen_dining_room_cans',
  'switch.bed_lamp_socket_1', 'switch.masterbath_cans', 'switch.smart_socket_2_socket_1',
  'switch.hot_water_heater_socket_1', 'switch.mini_smart_socket11_2_socket_1'];   // each plug keeps its own button
const lamps = ['light.livingroom_cans', 'light.bedroom_cans', 'light.kitchen_dining_room_cans',
  'switch.bed_lamp_socket_1', 'switch.masterbath_cans', 'switch.smart_socket_2_socket_1'];

let bad = 0;
for (const id of mustOut) if (kept.includes(id)) { bad++; console.error('✗ ' + id + ' is controllable from Lights & Plugs (ALL OFF would switch it)'); }
for (const id of mustIn) if (!kept.includes(id)) { bad++; console.error('✗ ' + id + ' is MISSING from Lights & Plugs'); }
const same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
// Night Check and HOME: a lamp or the master bath cans left on is a light left on; the pump and the fan are not.
const night = app.lights(states).map((d) => d.entity_id);
if (!same(night, lamps)) { bad++; console.error('✗ Night Check counts ' + night.join(', ') + ' - expected ' + lamps.join(', ')); }
for (const on of [true, false]) {
  const sent = app.all(states, on);
  if (sent.svc !== (on ? 'turn_on' : 'turn_off') || !same(sent.ids, lamps)) { bad++; console.error('✗ ALL ' + (on ? 'ON' : 'OFF') + ' would send ' + JSON.stringify(sent)); }
}
const pump = app.name(states.find((s) => s.entity_id === 'switch.hot_water_heater_socket_1'));
if (pump !== 'Hot Water Circulation Pump') { bad++; console.error('✗ the pump is named "' + pump + '" on the card'); }
if (bad) { console.error('✗ lights-exclusion-test: ' + bad + ' failure(s)'); process.exit(1); }
console.log('✓ lights-exclusion-test: ' + mustOut.length + ' excluded (repeaters, A/C, garage door, strobe, house siren, Kidde chirp, Alexa Kids), ' + mustIn.length + ' lights and plugs listed; ALL ON, ALL OFF and Night Check use the ' + lamps.length + ' lights only');
