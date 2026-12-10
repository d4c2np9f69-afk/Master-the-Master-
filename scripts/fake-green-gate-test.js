#!/usr/bin/env node
// FAKE-GREEN GATE — a status may only be green when a real reading says so.
//
// 2026-12-10. Jeff unplugged the B-Hyve for winter and the app said "Online" for the whole
// off-season. The 08-20 fix (irr-offline-test.js) had removed `|| timer.hardware_version`
// from functions/api/irrigation — but the SAME expression lived on in the HA custom
// integration (beehive/custom_components/bhyve/coordinator.py), and the app's HA path
// decided "Online" from entity AVAILABILITY. One fix, two copies, one never ported.
// Jeff: "What good do it do if it's set to show all good when the shit is not working !!!"
//
// The same sweep found: Mercedes diagnostics rows that started at a green "Normal" and
// four of them (Transmission/ABS/Airbags/4MATIC) were never written by any code; a static
// "RUNNING PERFECTLY" on the mower; two hardcoded 98% scores padding mower Condition;
// `run_mode || 'AUTO'`; a weather-station LIVE badge set on ANY reply.
//
// Each check below is a pattern that FAILS on the old code (proven 2026-12-10 against the
// pre-fix text) and passes on the fixed code.
// Usage: node scripts/fake-green-gate-test.js
const fs = require('fs');
const path = require('path');
const R = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

let fails = 0;
function must(name, ok) { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fails++; }

const app = R('index.html');
const coord = R('beehive/custom_components/bhyve/coordinator.py');
const fn = R('functions/api/irrigation/index.js');

// 1. B-Hyve connected must never be inferred from hardware_version — in ANY copy.
const codeOnly = (s) => s.split('\n').filter((l) => !/^\s*(#|\/\/)/.test(l)).join('\n');
must('bhyve coordinator: connected not derived from hardware_version',
  !/hardware_version/.test(codeOnly(coord).split('"connected"')[1] || '') &&
  /"connected":\s*_connected\(timer,\s*status\)/.test(coord));
must('irrigation function: connected not derived from hardware_version',
  !/isConnected\s*=[^;]*hardware_version/.test(codeOnly(fn)));

// 2. App irrigation labels: Online only on connected===true; no guessed AUTO mode.
must("app: no run_mode||'AUTO' default", !/run_mode\s*\|\|\s*'AUTO'/.test(app));
must('app: irrIntelConn Online is gated on connected===true (both paths)',
  (app.match(/connected===true\)\s*i?set(HA)?\('irrIntelConn','&#128994; Online'/g) || []).length === 2);
must('app: irrIntelConn never decided by a truthy dev.connected', !/dev\.connected\?'&#128994; Online'/.test(app));

// 3. No status row may START green with nothing behind it.
must('app: no static "RUNNING PERFECTLY"', !/RUNNING PERFECTLY/.test(app));
must('app: no hardcoded green "Normal" rows (class s-ok + literal Normal)', !/class="sv s-ok"[^>]*>Normal</.test(app));
must('app: no hardcoded green "No Codes"', !/class="sv s-ok"[^>]*>No Codes</.test(app));
must('app: mower Condition not padded by constant scores', !/\+98\+98\)/.test(app));

// 4. Weather-station LIVE needs fresh reports, not just any reply.
must('app: station template fetches the outdoor report time', /'out_reported'/.test(app));
must('app: station LIVE badge is conditional (STALE branch exists)', /STALE: ' \+ stale\.join/.test(app));

// 5. Mower sensor card: a payload older than 30 min can never paint chips green or say connected.
must('mower: sensor card computes payload age (boxStale)', /var boxStale = !isStub && !\(boxAgeMin <= 30\)/.test(app));
must('mower: stale payload forces chips grey', /if\(boxStale\)\{ state='unk'/.test(app));
must('mower: no fake HTML defaults (2.5 h / 99% / 2 mows)', !/id="(mainHours|hdrHours)">2\.5</.test(app) && !/id="(dashCond|hdrCond)"[^>]*>99%</.test(app) && !/id="totalMows"[^>]*>2</.test(app));

// 6. Splash screen: no constant Armed/Online/Normal.
must("splash: no constant 'Online'/'Normal' status", !/textContent='Online'/.test(app) && !/textContent='Normal'/.test(app) && !/var sec='Armed', net='Online'/.test(app));
must('NWS render: a missing ok flag is a FAILED check, never all-clear', !/if\(ok===undefined\) ok=true/.test(app));
must('weather alerts title does not start as all-clear', !/id="wxAlertsTitle">&#128994; No Active Warnings</.test(app));

// 7. HA mower template sensors: 0 means "never heard", so they must go unavailable, never show 0.0 h / 0.0 V.
const hccYaml = R('beehive-config/hcc.yaml');
must('HA: HCC Mower Hours/Battery carry an availability guard',
  /availability: "\{\{ states\('input_number\.mower_hours'\) \| float\(0\) > 0 \}\}"/.test(hccYaml) &&
  /availability: "\{\{ states\('input_number\.mower_battery_voltage'\) \| float\(0\) > 0 \}\}"/.test(hccYaml));

// 8. A sensor that is unavailable/unknown is NO DATA - never Secure / Closed / Clear / OK / LIVE.
must('guardian doors: not-reporting contacts block "Secure"', /dnr = doors\.filter\(hccNoData\)/.test(app) && !/grdRow\(od === 0, 'Doors \/ windows', od === 0 \? 'Secure'/.test(app));
must('guardian garage: all-unavailable is "Not reporting", not "Closed"', /gnr \? 'Not reporting' : 'Closed'/.test(app));
must('doors card: unavailable row reads NO DATA', /hccNoData\(d\) \? 'NO DATA' : 'Closed'/.test(app));
// Only ONE unconditional LIVE may remain: the lights card's "no devices matched" diagnostic,
// where there is no device to be stale. Every card drawn from devices uses hccLiveBadge.
must('cards: LIVE badge only via hccLiveBadge / doors nrN (unavailable = "not reporting")',
  (app.match(/conn\.textContent = '● LIVE'; conn\.style\.color = 'var\(--ok\)'; \}/g) || []).length === 1 &&
  (app.match(/hccLiveBadge\(conn, (?!ents\))/g) || []).length === 5 && /nrN \? '⚠ ' \+ nrN/.test(app));
must('night check: lights "All off" only when every light really reports', /var lnr = lights\.filter\(hccNoData\)/.test(app));
must('mower: Tip Risk never OK from a stale payload', /setRow\('sensorTip', boxStale \?/.test(app));
must('car: windows "All Closed" only when every window sensor reports', /wNr \? 'No data' : 'All Closed'/.test(app));
must('smoke card: battery OK only on a real off', !/put\('Battery', bat2\.state === 'on' \? 'LOW' : 'OK'/.test(app));
must("viewer: motion 'Clear' only on a real off", !/motion\.state === 'on' \? 'Detected' : 'Clear'\)/.test(app));

console.log(fails ? `\n${fails} FAKE-GREEN CHECK(S) FAILED` : '\nALL FAKE-GREEN CHECKS PASS');
process.exit(fails ? 1 : 0);
