#!/usr/bin/env node
// A SILENT THING MUST NOT LOOK LIKE A WORKING ONE (2026-12-25). With the outdoor sensors dead the weather photo was filled
// from the forecast, a sensor that stopped left its last number under "live", and the thermostat card kept COOLING lit under
// "not reporting". Made-up values. No browser.
//   node scripts/silent-sensor-test.js [folder holding another index.html]
process.env.TZ = 'Asia/Tokyo';   // a device far from home: every time below must still be the house's
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..');
const NOW = '2026-07-08T20:00:00Z';   // 3 PM at the house
let fails = 0;
const ok = (n, got, want) => { const good = want instanceof RegExp ? want.test(got) : got === want; if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got) + ', want ' + want)); };
const code = readPage(DIR, ['var STATION_HA_LIVE', 'var STATION=null', 'var WIND_AIR', 'var DROUGHT', 'var IRR=', 'var IRR_WINTERIZED', 'var WX', 'var CAR_VIN', 'var CAR_FRESH_MS', 'var CLOCK_IDS', 'var INV_SERVER', 'var ALERTS', 'var ALERTS_OK', 'var GFAN']);
const wait = () => new Promise((r) => setTimeout(r, 20));
const reply = (d, status) => ({ ok: !status || status < 400, status: status || 200, json: async () => d, text: async () => JSON.stringify(d) });
function open(more) {
  const o = openPage(code, { clock: NOW }), get = o.w.document.getElementById;
  o.w.document.getElementById = (id) => { const e = get(id); if (!e.has) { const s = new Set(); e.has = s; e.closest = () => null; e.querySelector = () => null; e.setAttribute = e.setAttribute || (() => {}); e.getAttribute = e.getAttribute || (() => null); e.classList = { add: (...a) => a.forEach((x) => s.add(x)), remove: (...a) => a.forEach((x) => s.delete(x)), toggle: (x, on) => (on === undefined ? !s.has(x) : on) ? s.add(x) : s.delete(x), contains: (x) => s.has(x) }; } return e; };
  o.w.realMow = o.w.applyMowVerdict; Object.assign(o.w, { applyMowVerdict() {}, AbortSignal: { timeout: () => null }, AbortController: class { abort() {} }, HA_BASE: 'x', IRR_FLOW: {}, IRR_RUNMIN: {}, IRR_DAYS_WK: 0, scrollTo() {}, Event: class {}, renderNwsAlerts() {}, updateAlertBadge() {}, renderBurn() {}, renderReadiness() {}, checkAndNotify() {}, getHaToken: () => 'x', gfanDraw() {}, gfanShow() {}, getCtrlToken: () => 'x' }, more);
  o.w.document.dispatchEvent = () => {}; return o;
}
const at = (min) => new Date(Date.parse(NOW) - min * 60000).toISOString();
const NUM = /\d/, cells = ['wxTemp', 'wxFeels', 'wxDew', 'wxHumidity', 'wxWindSpd', 'wxWindDir', 'wxHeroGust', 'wxRainDay', 'wxRainRate', 'wxUV', 'wxSolarRad'];
const MODEL = { temp: 71, dewpt: 60, heatIndex: 71, humidity: 55, precipTotal: 0.2, precipRate: 0, windSpeed: 6, windGust: 9, winddir: 180, windDirCard: 'S', pressure: 30, uv: 3, solarRadiation: 200, station: 'Backyard station array dark - Open-Meteo', stationDark: true, obsTimeLocal: '2026-07-08 14:55:00' };
const HOUSE = { indoor: '70', indoor_hum: '50', indoor_reported: at(1), out_temp: '80', out_reported: at(1), out_hum: '60', feels: '82', dew: '65', wind: '3', gust: '5', wind_dir: '90', max_gust: '9', rain_today: '0.1', rain_rate: '0', rain_month: '1', rain_life: '9', pressure: '30', abs_pressure: '29', uv: '4', solar: '300', lux: '5000' };
const GONE = Object.fromEntries(Object.keys(HOUSE).map((k) => [k, /^(indoor|pressure|abs)/.test(k) ? HOUSE[k] : 'unavailable']));

(async () => {
  console.log('the weather photo');
  let o = open({ fetch: async () => reply(MODEL) });
  o.w.loadStation(); await wait();
  ok('the station is silent: no cell holds a forecast number', cells.filter((c) => NUM.test(o.els[c].innerHTML)).join(), '');
  ok('and the line under it says so', o.els.wxStationNote.textContent, /^No reading from the outdoor sensors/);
  ok('nor does the big number on the photo', o.els.wxHeroTemp.innerHTML, '--&#176;');
  o = open({ fetch: async () => reply({ ...MODEL, station: 'Backyard station', stationDark: false }) });
  o.w.loadStation(); await wait();
  ok('our own station by way of Weather Underground still fills them', cells.filter((c) => !NUM.test(o.els[c].innerHTML)).join(), '');
  ok('with the time it was measured, 12-hour', o.els.wxStationNote.textContent, /measured 2:55 PM/);
  ok('and the big number', o.els.wxHeroTemp.innerHTML, '71&#176;');

  o = open({ fetch: async () => reply(MODEL) });
  o.w.stRender(HOUSE); ok('the console draws them all', cells.filter((c) => !NUM.test(o.els[c].innerHTML)).join(), '');
  o.w.stRender({ ...HOUSE, uv: 'unavailable', rain_rate: 'unavailable', lux: 'unknown' });
  ok('one sensor goes silent: its old number goes', [o.els.wxUV.innerHTML, o.els.wxRainRate.innerHTML, o.els.wxLux.innerHTML].join(), '--,--,--');
  o.w.stRender(GONE); await wait();
  ok('all of them go silent: no old number and no forecast', cells.filter((c) => NUM.test(o.els[c].innerHTML)).join(), '');
  ok('the console\'s own readings stay', [o.els.wxInTemp.innerHTML, o.els.wxPressure.innerHTML].join(), '70&deg;F,30.00 inHg');
  ok('and its own words', o.els.wxStationNote.textContent, /OUTDOOR ARRAY NOT REPORTING/);

  console.log('the thermostat card');
  const T = { ...HOUSE, ts_cur: 72, ts_set: 74, ts_mode: 'cool', ts_act: 'cooling', ts_fan: 'low', ts_fanrun: '1' };
  o = open(); o.w.tsRender(T);
  ok('working: the outside number and the lit button', o.els.tsOutTemp.innerHTML + o.els.tsBtnCool.has.has('lmb-active-cool'), '80&deg;true');
  o.w.tsRender({ ...T, out_reported: at(200) });
  ok('an outside number from three hours ago is not shown as now', o.els.tsOutTemp.innerHTML + o.els.tsFeelsLike.innerHTML, '--&deg;--&deg;');
  o.w.tsRender({ ...T, ts_cur: null, ts_mode: 'unavailable' });
  ok('not reporting: nothing says COOL, COOLING or RUNNING', o.els.tsModeBadge.textContent + ' ' + o.els.tsFanBadge.textContent + ' ' + o.els.tsActBadge.style.display, '-- -- none');
  o.w.tsRender({ ...T, ts_cur: null });
  ok('it answers, but sends no room temperature: the card says that, not "not reporting"', /answers, but sends no room temperature/.test(o.els.tsBanner.innerHTML) && !/OFFLINE/.test(o.els.tsConn.innerHTML), true);
  o.w.tsRender({ ...T, ts_cur: null, ts_mode: 'unavailable' });
  ok('and no button is lit', [...o.els.tsBtnCool.has, ...o.els.tsFanLow.has].join(), '');

  const HA = (states, more) => ({ haFetch: async (p) => { const m = /^\/api\/states\/(.+)$/.exec(p); if (more && more[p]) return more[p](); if (m) { const s = states.find((x) => x.entity_id === m[1]); return s ? reply(s) : reply({}, 404); } return reply(states); } });
  const S = (id, state, a) => ({ entity_id: id, state, attributes: a || {}, last_updated: at(1), last_reported: at(1), last_changed: at(1) });

  console.log('rain that was not measured');
  const mow = (st) => { const p = open(); p.w.STATION = st; p.w.WX = { forecast: true, risk: 5, temp: 75 }; p.w.realMow(); return p; };
  o = mow({ temp: 75, precipTotal: 0, station: 'Backyard station' });
  ok('no rain, read from the station: good to mow', o.w.WX.status + o.els.wxRainToday.innerHTML, 'YES0.00"');
  o = mow(null); ok('no rain reading at all is not "no rain"', o.w.WX.status, 'CAUTION');
  o = mow(MODEL); ok('"Rain Today (station)" never holds the forecast\'s rain', o.els.wxRainToday.innerHTML, '&mdash;');

  console.log('the car');
  const car = (ts) => [S('sensor.gle_350_odometer', '1000', { timestamp: ts }), ...['engine_light', 'low_brake_fluid', 'low_coolant_level', 'tire', 'low_wash_water'].map((w) => S('binary_sensor.gle_350_' + w + '_warning', 'off', { timestamp: ts }))];
  const carPage = (h) => { const p = open(h), b = { textContent: 'Loading car data…' }, n = {}; p.w.document.querySelector = (q) => /wx-banner/.test(q) ? b : /wx-note/.test(q) ? n : null; p.banner = b; return p; };
  o = carPage({ haFetch: async () => reply({}, 502) }); o.w.loadCar(); await wait();
  ok('a first read that fails does not say Loading for ever', o.banner.textContent, 'Could not read the car just now.');
  o = carPage(HA(car('2026-07-01 09:00:00'))); o.w.loadCar(); await wait();
  ok('no warnings a week ago carries its date', o.banner.textContent, /^No warnings from the car as of Jul 1/);
  o.w.haFetch = HA(car('2026-07-08 14:00:00').slice(1)).haFetch; o.w.loadCar(); await wait();
  ok('no warnings today says it plainly', o.banner.textContent, 'No warnings from the car');
  ok('a reading the car stopped sending goes', o.els.carOdo.textContent, '--');

  console.log('the inventory');
  o = open({ getCtrlToken: () => 'x', fetch: async (u) => /athome/.test(u) ? reply({ home: false, known: true }) : reply({}), haFetch: async () => reply({}, 404) });
  o.w.invOpen(); await wait();
  ok('an answer with no list is not an empty house', o.els.invSum.textContent, /^Could not load the saved copy/);
  let waits = 0; o = open({ getCtrlToken: () => 'x', fetch: async (u, p) => { if (!p.signal) waits++; return reply({}); }, haFetch: async () => reply({}, 404), AbortSignal: { timeout: () => ({}) } });
  o.w.invOpen(); o.w.loadStation(); o.w.loadAlerts(); await wait();
  ok('inventory, station and alerts all stop waiting some time', waits, 0);

  console.log('the clock');
  const clock = (beat, extra) => [S('input_boolean.grandfather_clock', 'on'), S('input_boolean.grandfather_clock_quarter_chimes', 'on'), S('automation.hcc_grandfather_clock', 'on', { last_triggered: at(0) }), S('input_datetime.grandfather_clock_heartbeat', beat), ...(extra || [])];
  o = open(HA(clock('2026-07-08 14:57:00'))); o.w.loadClock(); await wait();
  ok('checked in 3 minutes ago: chiming', o.els.clockBanner.innerHTML, /Chiming &mdash; every quarter hour/);
  o = open(HA(clock('2026-07-08 11:00:00'))); o.w.loadClock(); await wait();
  ok('not checked in for four hours: it does not say chiming', o.els.clockBanner.innerHTML, /has not checked in since 11:00 AM/);
  o = open(HA(clock('2026-07-08 14:57:00'), { '/api/states/input_boolean.grandfather_clock_quarter_chimes': () => reply({}, 500) })); o.w.loadClock(); await wait();
  ok('a failed read of the quarters does not say how often it chimes', o.els.clockBanner.innerHTML, /Chiming$/);
  const sw = async (r) => { const b = { getAttribute: (a) => a === 'data-label' ? 'Holidays' : 'input_boolean.x' }; const p = open({ haFetch: async () => r }); p.w.document.querySelectorAll = () => [b]; p.w.clockRenderSwitches(); await wait(); return b.innerHTML; };
  ok('a switch: a failed read is not "not set up"', await sw(reply({}, 502)), 'Holidays &mdash; no reading');
  ok('a silent switch is not OFF', await sw(reply(S('input_boolean.x', 'unavailable'))), 'Holidays &mdash; no reading');
  ok('one that is not there still says so', await sw(reply({}, 404)), /not set up/);

  console.log('the mail');
  const mail = (when, box) => HA([S('input_datetime.mail_last_arrived', when), S('binary_sensor.mailbox_contact', box || 'off'), S('input_boolean.mail_collected', 'off')]);
  o = open(mail('2026-07-08 12:30:00')); o.w.loadMail(); await wait();
  ok('today\'s mail, at the house\'s hour', o.els.mailHeadline.textContent + ' ' + o.els.mailSub.textContent, 'MAIL HAS ARRIVED Delivered at 12:30 PM');
  o = open(mail('2026-07-07 12:30:00', 'unavailable')); o.w.loadMail(); await wait();
  ok('a silent mailbox does not say there is no mail', o.els.mailHeadline.textContent, 'MAILBOX NOT REPORTING');
  let said = ''; o = open({ haFetch: async () => reply({}, 500), alert: (t) => { said = t; } }); o.w.mailCollected(); await wait();
  ok('a refused GOT THE MAIL is told', said, /did not confirm/);

  console.log('the meters');
  const met = (h) => HA([S('sensor.water_gallons', '123.4'), S('sensor.water_meter_last_seen', at(h * 60)), S('sensor.gas_ccf', '1.2'), S('sensor.gas_meter_last_seen', at(h * 60))]);
  o = open({ ...met(0.1), localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }); o.w.loadUtilities(); await wait();
  ok('heard just now: LIVE', o.els['util-water-chip'].textContent + o.els['util-gas-chip'].textContent, 'LIVELIVE');
  o = open({ ...met(9), localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }); o.w.loadUtilities(); await wait();
  ok('silent for nine hours: not LIVE, and since when', o.els['util-water-chip'].textContent + o.els['util-gas-foot'].innerHTML, /^NOT LIVE.*last heard 6:00 AM/);

  // one rule for "no reading": six hours for water and gas, three days for the electric meter, and no time at all is never LIVE
  const util = async (list) => { const p = open({ ...HA(list), CACHE_UTILITY_READS: false, haStatsFetch: async () => reply({}, 500), localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }); p.w.loadUtilities(); await wait(); return p; };
  const both = (t) => [S('sensor.water_gallons', '100'), S('sensor.water_meter_last_seen', t), S('sensor.gas_ccf', '10'), S('sensor.gas_meter_last_seen', t)];
  const chips = (p) => p.els['util-water-chip'].textContent + p.els['util-gas-chip'].textContent;
  ok('four hours without a word happens: still LIVE', chips(await util(both(at(4 * 60)))), 'LIVELIVE');
  for (const t of ['unknown', 'unavailable']) { o = await util(both(t)); ok('a number, but its time is ' + t + ': not LIVE', chips(o) + o.els['util-water-foot'].innerHTML, /^NOT LIVENOT LIVE.*not known/); }
  const elec = async (h, st) => { const p = await util([Object.assign(S('sensor.electric_smarthub_monthly_usage_1', st || '100'), { attributes: h == null ? {} : { last_reading_time: at(h * 60) } })]); return (p.els['util-elec-chip'] || {}).textContent + ' ' + (p.els['util-elec-foot'] || {}).innerHTML; };
  ok('the electric reading is 30 hours old, as it always is: not called quiet', await elec(30), /^(?!NOT LIVE)/);
  ok('four days old: not LIVE, and since when', await elec(96), /^NOT LIVE.*last read .*\d/);
  ok('no time: not LIVE', await elec(null), /^NOT LIVE.*not known/);
  ok('no reading: not LIVE', await elec(1, 'unavailable'), /^NOT LIVE.*No reading/);
  o = open({});
  for (const [h, want] of [[5, ''], [7, 'Water,Gas']]) ok('the list of what needs a look at ' + h + ' hours', o.w.houseNeeds(both(at(h * 60)), [], true).look.filter((x) => /quiet for/.test(x.text || x.what || JSON.stringify(x))).map((x) => x.name.split(' ')[0]).join(), want);

  console.log('blank readings on the front page');
  const cam = (n, st) => ['temperature', 'wi_fi_signal_strength'].map((w) => S('sensor.blink_301_' + n + '_' + w, st)), bell = S('binary_sensor.front_doorbell', 'off'), yard = S('sensor.blink_301_backyard_battery', '80');
  const quiet = (l) => open({}).w.hccQuietThings(l);
  ok('what the doorbell never sent is not a reading that went blank', quiet([bell, ...cam('front_doorbell', 'unknown')]).say, '');
  ok('a Bluetooth choice Alexa offers for a speaker group is no device that fell silent', quiet([bell, { entity_id: 'switch.2nd_all_devices_echo_dot_bluetooth', state: 'unavailable', attributes: { friendly_name: 'Group Bluetooth' } }, { entity_id: 'media_player.living_room_echo_dot', state: 'idle', attributes: {} }]).list.length, 0);
  ok('the Echo itself is still told', quiet([bell, { entity_id: 'media_player.living_room_echo_dot', state: 'unavailable', attributes: {} }]).list.length, 1);
  ok('the same two on a camera that does send them are counted', quiet([yard, ...cam('backyard', 'unknown')]).say, '2 blank readings');
  ok('a doorbell nobody can reach is still told', quiet([bell, ...cam('front_doorbell', 'unavailable')]).things.length, 1);
  const st = (n, v) => S('sensor.my_weather_station_' + n, v);
  ok('a rain sensor with no value is counted', quiet([st('temperature', '50'), st('precipitation_intensity', 'unknown')]).say, '1 blank reading');
  ok('one that sent 0 hours ago, and nothing new since, is not', quiet([st('temperature', '50'), Object.assign(st('precipitation_intensity', '0'), { last_reported: at(600), last_updated: at(600) })]).say, '');

  console.log('the studio');
  const lab = (on) => HA([S('sensor.hcc_studio_mode', 'idle'), S('binary_sensor.hcc_machines_acer_laptop_online', on)]);
  o = open(lab('off')); o.w.loadStudio(); await wait();
  ok('the laptop is off: its old words do not make it on', o.els.studioPc.innerHTML, /off or away/);
  o = open(lab('on')); o.w.loadStudio(); await wait();
  ok('and on when it is', o.els.studioPc.innerHTML, /<\/b> on/);

  console.log(fails ? '\n' + fails + ' failed' : '\nAll passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
