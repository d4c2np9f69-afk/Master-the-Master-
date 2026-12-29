#!/usr/bin/env node
// FAKE-GREEN RENDER GATE — feed the REAL app dead readings and read what the SCREEN says.
//
// 2026-12-10. fake-green-gate-test.js checks source text; that is a component check (a reviewer
// session called it out, rightly). This one loads index.html in Chromium, answers every /api/ha
// call from a fixture, runs the real loaders, and asserts on the rendered DOM text.
//   Scenario DEAD: leak sensor, a door, a light, Sharky and the car's warning sensors unavailable.
//     Nothing may read NORMAL / ALL CLOSED / All off / Docked / No warnings.
//   Scenario LOWBATT: everything reporting, but the guest bath leak battery is really low
//     (Jeff 12-10: "somebody has set that to report okay"). Water must say BATTERY, doors ALL CLOSED.
// Fixture is synthetic (repo is public) but uses the real entity ids / device classes from live HA.
// Usage: node scripts/fake-green-render-test.js
const path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
// 2026-12-12: served from disk via route.fulfill (no local http server); every local load that fails is named.
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

const E = (id, state, attrs) => ({ entity_id: id, state, attributes: attrs || {}, last_changed: '2026-12-10T12:00:00Z', last_updated: '2026-12-10T12:00:00Z' });
function base(o) {
  const u = o.dead;
  return [
    E('binary_sensor.guest_bath_leak_water_leak', u ? 'unavailable' : 'off', { device_class: 'moisture', friendly_name: 'Guest Bath Leak Water Leak' }),
    E('binary_sensor.kitchen_sink_leak_water_leak', 'off', { device_class: 'moisture', friendly_name: 'Kitchen Sink Leak Water Leak' }),
    E('binary_sensor.guest_bath_leak_battery_low', 'off', { device_class: 'battery' }),
    E('binary_sensor.guest_bath_leak_battery_really_low', o.lowBatt ? 'on' : 'off', { device_class: 'battery', friendly_name: 'Guest Bath Leak Battery Really Low' }),
    E('sensor.guest_bath_leak_battery', '50', { device_class: 'battery' }),
    E('sensor.water_meter_reading', '292449.0', {}),
    E('binary_sensor.front_door_contact', 'off', { device_class: 'door', friendly_name: 'Front Door Contact' }),
    E('binary_sensor.back_deck_door_contact', u ? 'unavailable' : 'off', { device_class: 'door', friendly_name: 'Back Deck Door Contact' }),
    E('sensor.front_door_battery', '100', { device_class: 'battery' }),
    E('sensor.back_deck_door_battery', '90', { device_class: 'battery' }),
    E('light.bedroom_cans', u ? 'unavailable' : 'off', { friendly_name: 'Bedroom Cans' }),
    E('light.livingroom_cans', o.lightOn ? 'on' : 'off', { friendly_name: 'Livingroom Cans' }),
    E('light.garage_repeater', 'on', { friendly_name: 'Garage Repeater' }),   // mesh repeater, on 24/7 on purpose
    E('light.all_lights', o.lightOn ? 'on' : 'off', { friendly_name: 'All Lights', entity_id: ['light.livingroom_cans', 'light.kitchen_dining_room_cans'] }),   // an HA GROUP of lights listed above - not a device (live walk 12-11)
    E('vacuum.sharky', u ? 'unavailable' : 'docked', u ? { friendly_name: 'Sharky' } : { friendly_name: 'Sharky', battery_level: 100 }),
    E('lock.gle_350_lock', 'unlocked', { friendly_name: 'GLE 350 Lock' }),
    E('sensor.gle_350_odometer', '60106', { vin: 'TESTCAR00M0000001' }),   // made up; the page has no VIN of its own (2026-12-23)
    E('sensor.gle_350_distance_start', '3.9', { drivenTimeStart: '81', unit_of_measurement: 'mi' }),
    E('sensor.gle_350_average_speed_start', '11', {}),
    E('sensor.gle_350_range_liquid', '112', {}),
    E('sensor.gle_350_liquid_consumption_start', '12.6', {}),
    E('binary_sensor.hcc_machines_garage_laptop_online', 'on', { friendly_name: 'HCC Machines Garage laptop online' }),
    E('binary_sensor.hcc_studio_recording', u ? 'unavailable' : 'off', { friendly_name: 'HCC Studio Recording' }),
    // 2026-12-22: STUDIO lists the garage's doors and motion only (it used to match laptops, battery flags and
    // the smoke alarm by name), so its banner needs a real garage sensor here to be judged on.
    E('binary_sensor.garage_man_door_contact', 'off', { device_class: 'door', friendly_name: 'Garage Man Door Door' }),
    E('binary_sensor.garage_motion', u ? 'unavailable' : 'off', { device_class: 'motion', friendly_name: 'Garage Motion' }),
    ...['engine_light_warning', 'low_brake_fluid_warning', 'low_coolant_level_warning', 'tire_warning', 'low_wash_water_warning']
      .map((k) => E('binary_sensor.gle_350_' + k, u ? 'unavailable' : 'off', {})),
    // 2026-12-10: Home Status counted every *door* binary_sensor - these three 'on' read as "3 open".
    ...(o.noise ? [E('binary_sensor.front_door_battery_low', 'on', { device_class: 'battery' }),
      E('binary_sensor.301_front_doorbell_motion', 'on', { device_class: 'motion' }),
      E('binary_sensor.ai_doorbell_301_driveway', 'on', {})] : []),
  ];
}
const vacHistory = [[{ state: 'idle', last_changed: '2026-12-06T19:52:00Z' }, { state: 'unavailable', last_changed: '2026-12-10T19:10:00Z' }]];

let fails = 0;
function must(name, ok, got) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; }

async function run(browser, states) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1536, height: 864 } });
  await ctx.route('**/api/**', (rt) => {
    const u = new URL(rt.request().url());
    if (u.pathname === '/api/ha') {
      const hp = u.searchParams.get('path') || '';
      if (hp === '/api/states') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(states) });
      if (hp.indexOf('/api/history/period/') === 0 && hp.indexOf('vacuum.sharky') >= 0) return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(vacHistory) });
      if (hp.indexOf('/api/states/') === 0) { const s = states.find((x) => x.entity_id === hp.slice(12)); return rt.fulfill({ status: s ? 200 : 404, contentType: 'application/json', body: JSON.stringify(s || {}) }); }
      return rt.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    // 2026-12-11: /api/drought + /api/hours fixtures for the IRR drought cell and the mower engine-off rows.
    if (u.pathname === '/api/drought') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ category: 'None', label: 'No Drought', percent: 0 }) });
    if (u.pathname === '/api/hours') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ lastSync: new Date().toISOString(), source: 'heartbeat', engine_running: false, hours: 7.7, hours_seconds: 27720, battery: 13.1, rpm_peak: 0, rpm_avg: 0, dist_total_m: 9541, dist_session_m: 0, fw: '1.4.0', history: [] }) });
    return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await serveFromDisk(ctx, REPO);
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await watchLoads(pg, errs);
  await pg.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); });
  await pg.addInitScript((s) => { window.__st = s; }, states);
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(3000);
  await pg.evaluate(() => { if (typeof haStatesInvalidate === 'function') haStatesInvalidate(); loadGuardian(); loadCar(); loadVacuum(); guardianNightCheck(); if (typeof loadHomeStatus === 'function') loadHomeStatus(); if (typeof loadStudio === 'function') loadStudio(); if (typeof updateDashboard === 'function') { try { updateDashboard(); } catch (e) {} } if (typeof renderReadiness === 'function') { try { renderReadiness(); } catch (e) {} } });
  await pg.waitForTimeout(4000);
  const out = await pg.evaluate(() => {
    const t = (el) => (el ? el.innerText.replace(/\s+/g, ' ').trim() : '(missing)');
    return {
      devices: { val: t(document.getElementById('grd-devices')), sub: t(document.getElementById('fdn-devices')), all: (window.__q = hccQuietThings(window.__st || [])).things, blank: window.__q.blank }, water: t(document.getElementById('grd-water')), doors: t(document.getElementById('grd-doors')),
      vac: t(document.getElementById('vacBanner')), car: t(document.querySelector('#tab-car-status .wx-banner')),
      doorsCard: t(document.getElementById('doorsCard')), studio: t(document.getElementById('studioBanner')), carCells: ['carTripDist','carTripTime','carMPG','carAvgSpeed','carFuelUsed','carVIN','carYear'].map((i) => t(document.getElementById(i))),
      painted2dash: [...document.querySelectorAll('#tab-car-trip .car-stat-val, #tab-car-trip .sv, #tab-car-maint .sv, #tab-car-assist .sv, #tab-ford-status .car-stat-val, #tab-ford-status .sv, #tab-ford-mods .sv')]
        .filter((e) => e.closest('[data-nosource]') === null && /^--$/.test(e.textContent.trim())).map((e) => e.id), cond: t(document.getElementById('dashCond')), ready: t(document.getElementById('readyReasons')), home: t(document.getElementById('homeStatusRows')), body: document.body.innerText.replace(/\s+/g, ' '),
    };
  });
  // IRR: open the tab the way the nav does, then read the drought cell + the winter note (date-independent).
  await pg.evaluate(() => { try { loadLights(); hccSection('irrigation', null); } catch (e) {} });
  await pg.waitForTimeout(2500);
  out.extra = await pg.evaluate(() => {
    const keep = IRR_WINTERIZED;
    IRR_WINTERIZED = { from: '2000-01-01', until: '2999-01-01' }; const inWin = irrWinterNote();
    IRR_WINTERIZED = { from: '2999-01-01', until: '2999-02-01' }; const outWin = irrWinterNote();
    IRR_WINTERIZED = keep;
    const g = (i) => { const e = document.getElementById(i); return e ? e.textContent.trim() : '(missing)'; };
    return { drought: g('wxDroughtCat'), inWin, outWin, rpm: g('sensorRpm'), speed: g('sensorSpeed'), lightsBanner: g('lightsBanner'), lightsRows: [...document.querySelectorAll('#lightsList .hs-label')].map((e) => e.textContent.trim()) };
  });
  await ctx.close();
  out.errs = errs;
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const nc = (b) => (b.match(/Night Check.{0,400}/) || [''])[0];
  try {
    const d = await run(browser, base({ dead: true }));
    must('DEAD water chip: not NORMAL, says NOT REPORTING', !/NORMAL/i.test(d.water) && /NOT REPORTING/i.test(d.water), d.water);
    must('DEAD doors hero: not ALL CLOSED/SECURE, says NOT REPORTING', !/ALL CLOSED|SECURE/i.test(d.doors) && /NOT REPORTING/i.test(d.doors), d.doors);
    must('DEAD doors card: the dead contact reads NO DATA', /NO DATA/.test(d.doorsCard), d.doorsCard);
    must('DEAD vacuum: OFFLINE + last real report, never "Docked"', /OFFLINE/.test(d.vac) && /Last real report/.test(d.vac) && !/Docked/.test(d.vac), d.vac);
    must('DEAD car banner: not an all-clear', !/No warnings from the car|Everything in Control/.test(d.car), d.car);
    must('DEAD night check: doors + lights say not reporting, no "All closed"/"All off"',
      /Doors \/ windows[^]*not reporting/.test(d.body) && /Lights[^]*not reporting/.test(d.body) && !/All closed \(locks not monitored\)/.test(d.body) && !/All off/.test(d.body), nc(d.body));
    // #357 phase 2 (12-15): the Home Status card was dropped (its rows duplicated the hero, Night Check and the cards).
    // Its fake-green rules live on in the Night Check / doors / lights checks in this file.
    must('Home Status card is gone (merged tab) - nothing renders a second, stale copy', d.home === '(missing)', d.home);
    must('DEAD: no page errors', d.errs.length === 0, d.errs);
    // 2026-12-11 live walk: banner said 'Bench online - 15 reporting' over 3 UNAVAILABLE studio rows.
    must('DEAD studio banner: an unavailable studio entity is not counted as reporting', /not reporting/.test(d.studio) && !/Garage online/.test(d.studio), d.studio);

    const g = await run(browser, base({ dead: false, lowBatt: true }));
    // 2026-12-25: 'BATTERY LOW: KITCHEN SINK LEAK' could be read as water at the sink, so the word sensor is said.
    must('LOWBATT water chip: says Guest bath leak sensor: battery low, not NORMAL', /^Guest bath leak sensor: battery low$/i.test(g.water.trim()) && !/NORMAL/i.test(g.water), g.water);
    must('LOWBATT doors hero: ALL CLOSED (never SECURE)', /ALL CLOSED/i.test(g.doors) && !/SECURE/i.test(g.doors), g.doors);
    must('LOWBATT night check: "All closed (locks not monitored)", never "All secure" (no house locks exist)',
      /All closed \(locks not monitored\)/.test(g.body) && /door locks are not monitored/.test(g.body) && !/All secure/.test(g.body), nc(g.body));
    must('LOWBATT car banner: real all-clear only now, unlocked not an issue', /No warnings from the car/.test(g.car), g.car);
    must('LOWBATT vacuum: Docked, and NOT "charging" (HA reports no charging status)', /Docked/.test(g.vac) && !/charging/i.test(g.vac), g.vac);
    must('LOWBATT doors card footer: closed, never "secure"', /closed \(locks not monitored\)/.test(g.doorsCard) && !/secure/i.test(g.doorsCard), g.doorsCard);
    must('LOWBATT night check: an on repeater is not a light left on', /Lights[^]{0,40}All off/.test(g.body) && !/still on/.test(nc(g.body)), nc(g.body));
    must('LOWBATT: the car lock (unlocked on purpose) is never a red CHECK anywhere on the page', !/Locks[^]{0,20}CHECK/.test(g.body), nc(g.body));
    must('MOWER: engine down (#306) - Condition never a % and readiness never "health excellent"',
      /DOWN/.test(g.cond) && !/health excellent/.test(g.ready), { cond: g.cond, ready: g.ready });
    must('LOWBATT: no page errors', g.errs.length === 0, g.errs);
    must('LOWBATT studio banner: every garage entity live -> Garage online', /Garage online/.test(g.studio) && !/not reporting/.test(g.studio), g.studio);
    // 2026-12-11 live walk #2 (Yard / Irrigation).
    must('IRR drought cell fills when IRRIGATION opens (was a dash unless WEATHER was opened first)', g.extra.drought === 'No Drought', g.extra.drought);
    must('IRR offline note: says winterized inside the window, silent outside it', /winterized/.test(g.extra.inWin) && g.extra.outWin === '', [g.extra.inWin, g.extra.outWin]);
    must('YARD: live box + engine off -> RPM and GPS Speed read "engine off", not a bare dash', g.extra.rpm === 'engine off' && g.extra.speed === 'engine off', [g.extra.rpm, g.extra.speed]);
    // 2026-12-11 live walk: ~37 CAR/Ford cells were static '--' with no writer at all.
    must('CAR trip/assist cells wired from the car: 3.9 / 1h 21m / 12.6 / 11 mph / 0.31 gal / VIN / 2021', g.carCells[0] === '3.9' && g.carCells[1] === '1h 21m' && g.carCells[2] === '12.6' && g.carCells[3] === '11 mph' && /0\.31 gal/.test(g.carCells[4]) && g.carCells[5] === 'TESTCAR00M0000001' && /^2021/.test(g.carCells[6]), g.carCells);
    must('CAR/Ford: no visible cell is a permanent "--" (no-source rows are hidden, not blank)', g.painted2dash.length === 0, g.painted2dash);

    // 2026-12-24: the tile said "422 / 460 ONLINE", counting readings. It names the things that are silent now.
    must('DEVICES tile names what is silent, and a dead light or leak sensor is never hidden', /not answering/i.test(d.devices.val) && d.devices.all.some((x) => /Sharky/.test(x)) && d.devices.all.some((x) => /Bedroom Cans/.test(x)) && d.devices.blank.includes('binary_sensor.guest_bath_leak_water_leak'), d.devices);
    must('DEVICES tile: everything answering reads All answering', /all answering/i.test(g.devices.val) && !g.devices.sub, g.devices);
    const l = await run(browser, base({ dead: false, lightOn: true }));

    // 2026-12-11 live walk: light.all_lights is an HA GROUP of two cans already listed; it counted as a 9th device and a 2nd 'on'.
    must('LIGHT ON lights card: a light GROUP is not a device - "1 of 2 on", no "All Lights" row', /1 of 2 on/.test(l.extra.lightsBanner) && !l.extra.lightsRows.includes('All Lights'), [l.extra.lightsBanner, l.extra.lightsRows]);
    const z = await run(browser, base({ dead: false, noise: true }));
    must('NOISE doors hero: a door battery-low flag, doorbell motion and a camera AI sensor are not open doors',
      /ALL CLOSED/i.test(z.doors) && !/OPEN/i.test(z.doors), z.doors);
    // 2026-12-22: Night Check read light.* only and gave a bare number. It now counts wall switches and lamps, and names them.
    must('LIGHT ON night check: names the light that is on', /1 still on: Livingroom Cans/.test(l.body), nc(l.body));
    must('DEAD night check: names the door and the light that are not reporting',
      /not reporting: [^<]*Back Deck Door/.test(d.body) && /not reporting: Bedroom Cans/.test(d.body), nc(d.body));
    must('LIGHT ON night check: headline never "All closed & off" while a light is on', !/All closed & off/.test(l.body) && /A few things need a look/.test(l.body) && /1 still on/.test(nc(l.body)), nc(l.body));
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} RENDER CHECK(S) FAILED` : '\nALL FAKE-GREEN RENDER CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
