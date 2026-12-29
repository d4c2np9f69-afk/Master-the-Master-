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
// Until 2026-12-23 this looked for the text of a badge whose element had been deleted in September, so it passed on
// code nobody could see. It now needs the element to exist and "live" to come only after both age checks.
must('app: the station note is on the page', /id="wxStationNote"/.test(app));
must('app: the station says live only when both radios were heard lately', /inOld \? 'NOT LIVE: [\s\S]{0,400}?outOld \? '[\s\S]{0,200}?: 'live from the console/.test(app) && (app.match(/'live from the console/g) || []).length === 1);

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

// 9. 2026-12-10 round 2 (Jeff: guest bath leak battery "set to report okay", Sharky "not on the
//    charger", "no way to tell if the doors are locked only closed").
must('water chip: NORMAL blocked by a not-reporting leak sensor or a dying leak battery',
  /var moistNr = moist\.filter\(hccNoData\)/.test(app) && /leakBatt = A\.needs\.filter\(function\(x\)\{ return x\.leak; \}\)/.test(app) && /_battery\(_really\)\?_low\$/.test(app));
must('doors hero: never "SECURE" (no house locks exist); not-reporting blocks ALL CLOSED',
  !/: 'SECURE'/.test(app) && /nrD \? nrD \+ ' NOT REPORTING' : 'ALL CLOSED'/.test(app));
must("night check doors: says locks are not monitored", /'All closed \(locks not monitored\)'/.test(app));
must('doors card: battery LOW also from *_battery_really_low (7-day worst %)', /rlow && rlow\.state === 'on'/.test(app));
must('vacuum: unavailable = OFFLINE with last real report, never "often clears on its own" alone',
  /if \(hccNoData\(vac\)\)\{/.test(app) && /NOT proven docked or charging/.test(app));
must('car banner: no hardcoded green "Everything in Control", no undeclared engine',
  !/Everything in Control/.test(app) && !/engine && engine\.state/.test(app));
must('car banner: unlocked is never an issue (on purpose)', !/issues\.push\('Unlocked'\)/.test(app));
must('HA: battery_really_low template sensors exist for the leak sensors',
  /hcc_guest_bath_leak_battery_really_low/.test(hccYaml));
const autoYaml = R('beehive-config/automations.yaml');
must('HA: low-battery alert triggers on *_battery_really_low', /binary_sensor\.guest_bath_leak_battery_really_low/.test(autoYaml));

// 10. The spoken house status (HCC-Audit.py, Beast only - not in this repo) may exempt a known
//     outage ONLY while its OPEN_ITEMS row is live. 12-10: a permanent mower exemption would have
//     kept the clock saying "everything is good" after a new engine went in with a silent box.
const AUDIT = 'C:\\Users\\jeffl\\HCC-Scripts\\HCC-Audit.py';
if (fs.existsSync(AUDIT)) {
  const au = fs.readFileSync(AUDIT, 'utf8');
  must('audit: mower exemption is conditional on the live #306 row',
    /if MOWER_ENGINE_DEAD and eid in MOWER_DEAD_EXEMPT:/.test(au) && /"MOWER ENGINE DEAD" in f\.read\(\)/.test(au) &&
    !/BASELINE_EXACT = \{[^}]*hcc_mower/.test(au) && !/KNOWN_NOW/.test(au));
  must('audit: AI-server exemption is conditional on the live #308 row',
    /if AI_OFF_ON_PURPOSE and eid == "binary_sensor\.camera_ai_server_reachable":/.test(au) &&
    !/BASELINE_EXACT = \{[^}]*camera_ai_server_reachable/.test(au));
} else console.log('SKIP audit exemption checks (HCC-Audit.py lives on the Beast only)');

// 11a. 2026-12-10: with the engine holed (#306) the readiness panel said "Mower health excellent (97%)".
//      The out-of-service flag must be set exactly while the #306 row is open - never left on, never forgotten.
{
  const rowOpen = /MOWER ENGINE DEAD/.test(R('docs/OPEN_ITEMS.md'));
  const m = app.match(/var MOWER_OUT_OF_SERVICE = '([^']*)';/);
  must('mower: out-of-service flag exists and matches the #306 row (' + (rowOpen ? 'open' : 'closed') + ')',
    !!m && (rowOpen ? m[1].length > 0 : m[1] === '') && /if\(MOWER_OUT_OF_SERVICE\)\{ rs\.push/.test(app) && /MOWER_OUT_OF_SERVICE\?'DOWN'/.test(app));
}

// 11. 2026-12-10: the clock card said "Silent 10:01 PM - 6 AM" for weeks; the real speaker gate
//     (chime_listener.py, Jeff 11-17 "only chime or announce from 8am to 10pm") is 22:10-08:00.
const CHIME = 'C:\\Users\\jeffl\\HCC-Scripts\\chime_listener.py';
if (fs.existsSync(CHIME)) {
  const ch = fs.readFileSync(CHIME, 'utf8');
  const f = ch.match(/QUIET_FROM = (\d+) \* 60 \+ (\d+)/), u = ch.match(/QUIET_UNTIL = (\d+) \* 60\b/);
  const clk = (h, m) => ((h % 12) || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM');
  const want = f && u ? 'Silent ' + clk(+f[1], +f[2]) + ' &ndash; ' + ((+u[1] % 12) || 12) + (+u[1] < 12 ? ' AM' : ' PM') : null;
  must('clock card quiet hours match chime_listener.py (' + want + ')', !!want && app.indexOf('id="clockNote">' + want) >= 0);
  // 2026-12-23: the note was right and the buttons under it still said "7 AM weather": the clock moved to 8 AM on 11-17.
  must('the card\'s own quiet test uses the same hours', !!f && !!u && app.includes('m >= ' + +f[1] + ' * 60 + ' + +f[2] + ' || m < ' + +u[1] + ' * 60;'));
  const soon = [...app.matchAll(/data-label="([^"]*?(\d+) AM[^"]*)"/g)].filter((x) => +x[2] < +u[1]).map((x) => x[1]);
  must('no clock button names an hour when the clock is silent' + (soon.length ? ' (' + soon.join(', ') + ')' : ''), /data-label="8 AM weather"/.test(app) && !soon.length);
} else console.log('SKIP clock quiet-hours check (chime_listener.py lives on the Beast only)');

console.log(fails ? `\n${fails} FAKE-GREEN CHECK(S) FAILED` : '\nALL FAKE-GREEN CHECKS PASS');
process.exit(fails ? 1 : 0);
