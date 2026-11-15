#!/usr/bin/env node
/* studio-mode-gate-test.js - written 2026-11-14, the same session as the mistakes.
 *
 * Jeff's rule, 2026-09-16 00:10: "Every mistake you make gets a test in the gate that fails on
 * exactly that mistake, written the same session you made it. Not an apology, not a note - a test."
 *
 * WHAT THIS GUARDS: THE MODE MACHINE (#300 "the brain") inside the studio driver
 *   C:\Users\jeffl\HCC-Scripts\hcc-studio\hcc-studio.ps1
 *
 * THAT FILE IS DELIBERATELY NOT IN THIS REPO. It names the HA credential file, and this repo is
 * PUBLIC - the secret guard refused a repo copy and was right to (same reason as
 * Publish-MachineHealth.ps1, docs/ACCESS_MAP.md). So this gate SKIPS cleanly anywhere the driver
 * is absent, exactly like studio-obs-gate-test.js skips without the garage-studio scripts. A gate
 * that can only pass on one box gets disabled; a gate that skips stays honest.
 *
 * Checked for duplication first (search before claiming): Search-HCC.ps1 "mode machine|
 * Resolve-StudioMode|mode_request" returns row #300, docs/projects/lab_studio_build_2026-11-14.md
 * and the driver itself. studio-obs-gate-test.js guards the OBS CLIENT; nothing guarded the
 * RESOLVER until now.
 *
 * ---------------------------------------------------------------------------------------------
 * WHY A RESOLVER NEEDS A GATE AT ALL
 *
 * A mode is a CLAIM ABOUT THE PHYSICAL WORLD. "RECORD" does not mean Jeff asked for RECORD, it
 * means OBS IS ROLLING RIGHT NOW. Every failure in this project's whole family is the same shape:
 * reporting what was CONFIGURED instead of what was HAPPENING. On 2026-08-21 a camera stream
 * check printed ALL GOOD eleven minutes after the TV popups were dead. A mode machine that echoed
 * the knob back as truth would be that bug wearing a new costume - and it would be invisible,
 * because the report would look perfect right up until a take was lost.
 *
 * ---------------------------------------------------------------------------------------------
 * THE FIVE MISTAKES THIS FAILS ON, all made and fixed on 2026-11-14:
 *
 * 1. Say/Head/Write-StudioLog used Write-Output. Inside a function that is the RETURN VALUE, not
 *    a print - and -SelfTest is dispatched as  if (-not (Invoke-ModeSelfTest)) { exit 1 }, so the
 *    whole truth table was swallowed by that expression. The run printed NOTHING and exited 0.
 *    A test that silently prints nothing and passes is worse than no test at all.
 *
 * 2. [Console]::Out.WriteLine("{0} {1}" -f $a, $b) - PowerShell splits a .NET method's arguments
 *    on the comma BEFORE -f runs, so -f receives one argument and the call dies.
 *
 * 3. Branch 2 of the resolver asserted an observation it did not have. Its reason read "no
 *    readable mode request, and OBS is not rolling" unconditionally - but reaching branch 2 only
 *    proves branch 1 did not fire, and branch 1 also does not fire when OBS COULD NOT BE ASKED.
 *    "I could not ask" and "the answer is no" are not the same fact and this driver is not
 *    allowed to blur them.
 *
 * 4. HA IGNORES object_id IN MQTT DISCOVERY. entity_id is built from <device name> + <entity
 *    name>, so device 'HCC Studio' + name 'Studio mode request' produced
 *    select.hcc_studio_STUDIO_mode_request and every lookup 404'd. The -Slug only names the MQTT
 *    state topic. A name that starts with "Studio " re-creates the doubled id.
 *
 * 5. And the fix written down before it was tested was WRONG: publishing the discovery config
 *    topic EMPTY removed the entities from /api/states (verified: "Entity not found" on all four)
 *    but HA KEPT the registry entries, so the corrected re-publish reattached to the SAME old
 *    ids. entity_id is REGISTRY state. What actually renamed them was
 *    config/entity_registry/update over HA's WebSocket (HCC-Scripts\tools\Rename-HaEntityIds.py,
 *    all four OK at 4:24 PM). That lesson lives in the driver's own comment and check 7 keeps it
 *    there.
 *
 * ---------------------------------------------------------------------------------------------
 * AND THE THREE DESIGN DECISIONS THAT ARE LOAD-BEARING
 *
 * A. THE REQUEST KNOB MUST STAY OPTIMISTIC (no state_topic). MQTT port 1883 answers but
 *    ANONYMOUS AUTH IS REFUSED and there are no manual Mosquitto logins
 *    (docs/zigbee/zigbee_mesh_routers_2026-08-27.md). The driver therefore CANNOT subscribe to a
 *    command topic: HA sets the select's own state, and the driver reads it back over REST. Give
 *    the knob a state_topic and it reads unknown forever, because nothing will ever publish it.
 *
 * B. THE RECORDING BINARY_SENSOR IS PUBLISHED ONLY WHEN THE OBS READ SUCCEEDED. Publish it
 *    unconditionally and a failed read becomes a confident "off" - a frozen sensor that is
 *    indistinguishable from "not recording", which is the exact trap in
 *    memory/reference_frozen_cloud_sensor_blinds_an_alarm.md. Withholding the publish lets
 *    expire_after turn it UNAVAILABLE instead.
 *
 * C. THE RESOLVER IS PURE - no I/O, no clock, no network. That is what makes -SelfTest provable
 *    on any machine with no OBS, no HA and no bench. Put a web call in it and the only honest
 *    test becomes a live one, and live-only tests get skipped.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const DRIVER = path.join(os.homedir(), 'HCC-Scripts', 'hcc-studio', 'hcc-studio.ps1');

if (!fs.existsSync(DRIVER)) {
  console.log('SKIPPED - the studio driver is not on this machine (it lives outside the repo on');
  console.log('          purpose, because it names a credential file): ' + DRIVER);
  process.exit(0);
}

const src = fs.readFileSync(DRIVER, 'utf8');
const lines = src.split(/\r?\n/);
const fails = [];
const checks = [];

/* CODE, with comment lines removed.
 * Both of these cost a run on 2026-11-14 - the gate failed on ITSELF, not on the driver:
 *   - the -f comma check matched line 173, which is the COMMENT that WARNS about the trap.
 *     A gate that fires on its own documentation teaches people to delete the documentation.
 * The driver's comment blocks are whole lines starting with #, so dropping those is enough and
 * does not need a PowerShell tokenizer. Checks that are ABOUT the comments use `src`. */
const code = lines.filter(function (l) { return !/^\s*#/.test(l); }).join('\n');

function assert(cond, name, why) {
  if (cond) checks.push(name);
  else fails.push(name + '\n      ' + why);
}

/* The body of a top-level PowerShell function: from its declaration to the next top-level
 * declaration or banner, comments stripped.
 *   - BRACE MATCHING WAS TRIED FIRST AND IS WRONG HERE. This driver contains '^\s*\{' as a
 *     regex literal and '{0}' as a format string; a naive counter treats those as real braces,
 *     mis-finds the end of Get-ObsState, and the gate reports a defect that does not exist.
 *     Every function in this file is top-level, so boundaries are the honest way to slice it. */
function fnBody(name) {
  const i = code.search(new RegExp('^function\\s+' + name + '\\b', 'm'));
  if (i < 0) return '';
  const rest = code.slice(i + 1);
  const j = rest.search(/^(function\s|\$script:|# =====)/m);
  return j < 0 ? code.slice(i) : code.slice(i, i + 1 + j);
}

// --- 1. no print helper may return its message into the caller's expression --------------------
['Write-StudioLog', 'Say', 'Head'].forEach(function (fn) {
  const body = fnBody(fn);
  assert(body.length > 0 && !/Write-Output/.test(body),
    fn + '() prints instead of returning',
    fn + ' is missing, or uses Write-Output. Inside a function that is the RETURN VALUE, not a\n'
    + '      print - and -SelfTest is dispatched as  if (-not (Invoke-ModeSelfTest)) { exit 1 }, so\n'
    + '      every line gets swallowed by that expression and the run prints NOTHING while exiting\n'
    + '      0. Use [Console]::Out.WriteLine.');
});

// --- 2. the -f comma trap ---------------------------------------------------------------------
assert(!/WriteLine\(\s*(["'])(?:(?!\1).)*\1\s*-f\s*[^)\n]*,/.test(code),
  'no -f format string passed straight into WriteLine with a comma',
  'found [Console]::Out.WriteLine("..." -f $a, $b). PowerShell splits a .NET method\'s arguments\n'
  + '      on the comma BEFORE -f runs, so -f receives one argument and the call dies mid-run.\n'
  + '      Build the string first, or wrap the whole -f expression in its own parentheses.');

// --- 3. the resolver stays pure ---------------------------------------------------------------
const resolver = fnBody('Resolve-StudioMode');
assert(resolver.length > 0, 'Resolve-StudioMode exists',
  'the resolver is gone from the driver. It is the one piece of the mode machine that is\n'
  + '      provable without OBS, HA or the bench.');
assert(resolver.length > 0
  && !/Invoke-RestMethod|Invoke-WebRequest|Get-Date|Start-Process/.test(resolver),
  'Resolve-StudioMode is pure - no I/O, no clock, no network',
  'the resolver now does I/O, reads the clock, or starts a process. Purity is what makes every\n'
  + '      branch provable by -SelfTest on a machine with no OBS, no HA and no bench. Move the\n'
  + '      reading into Get-ObsState / Get-ModeRequest and pass the result in.');

// --- 4. "I could not ask" must never be worded as "the answer is no" --------------------------
assert(!/no readable mode request, and OBS is not rolling/.test(resolver),
  'branch 2 does not assert an observation it lacks',
  'the no-readable-request branch states "OBS is not rolling" unconditionally. Reaching it only\n'
  + '      proves rule 1 did not fire - and rule 1 also does not fire when OBS could not be ASKED.\n'
  + '      Branch on $obsKnown and say the recording state is UNKNOWN when the channel was\n'
  + '      unreadable.');

assert(/\$obsKnown/.test(resolver) && /UNPROVEN/.test(resolver),
  'the resolver distinguishes unreadable from not-recording',
  'either $obsKnown is gone from the resolver or the word UNPROVEN is. A closed OBS control\n'
  + '      channel and a stopped recording are indistinguishable from the driver\'s position; the\n'
  + '      blind branch must refuse to produce a recording mode and must say so in its reason.');

// --- 5. no recording mode may be minted on the blind path -------------------------------------
// Branch 3 and branch 4 both test $MODE_BASE_OF.ContainsKey, so the LAST one starts the blind
// branch. (The '# ---- 4.' marker cannot be used as the anchor - `resolver` has comments
// stripped, by design, so the gate never grades the driver's prose.)
const blindAt = resolver.lastIndexOf('$MODE_BASE_OF.ContainsKey');
const blind = blindAt >= 0 ? resolver.slice(blindAt) : '';
assert(blind.length > 0 && /OBS UNREADABLE/.test(blind) && !/\$MODE_RECORDING_OF/.test(blind),
  'the OBS-unreadable branch cannot promote to a recording mode',
  'branch 4 (OBS unreadable) is missing, or references $MODE_RECORDING_OF. A recording mode is a\n'
  + '      claim that the output is live; that branch has no observation to support one. It may\n'
  + '      only hold at the non-recording twin, with .Observed = $false and .Actionable = $false.');

const obsState = fnBody('Get-ObsState');
assert(/Known\s*=\s*\$false/.test(obsState) && /\$res\.Known\s*=\s*\$true/.test(obsState),
  'Get-ObsState defaults .Known to $false and sets it only on a real read',
  'Get-ObsState no longer initialises .Known to $false, or never sets it $true. It must ALWAYS\n'
  + '      return an object whose .Known is $false unless the recording state was really read - a\n'
  + '      caller reading .Recording while .Known is $false asserts an observation it lacks.');

// --- 6. HA builds entity_id from the NAME, so no name may start with "Studio " ----------------
const badNames = [];
const nameRe = /-Slug\s+'([a-z_]+)'\s+-Name\s+'([^']+)'/g;
let m;
while ((m = nameRe.exec(code)) !== null) {
  // sensor.hcc_studio_studio_driver_heartbeat predates this finding and is EXEMPT: renaming it
  // would change its entity_id and orphan the #287 Studio tab that already reads it.
  if (/^Studio\b/.test(m[2]) && m[1] !== 'heartbeat') badNames.push(m[1] + " -> '" + m[2] + "'");
}
assert(badNames.length === 0,
  'no entity name re-creates the doubled "studio" entity_id',
  'these -Name values start with "Studio ": ' + badNames.join(', ') + '\n'
  + '      MEASURED 2026-11-14: HA IGNORES object_id in MQTT discovery and builds entity_id from\n'
  + '      <device name> + <entity name>. The device is already called "HCC Studio", so the name\n'
  + '      "Studio mode request" yields select.hcc_studio_STUDIO_mode_request and every lookup\n'
  + '      404s. And it is NOT cheap to undo - see check 7.');

// --- 7. the object_id lesson, and the fix that actually worked, must stay in the file ---------
assert(/IGNORES\s+`?object_id`?/i.test(src) && /entity_registry\/update/.test(src),
  'the entity_id lesson and its real fix are recorded in the driver',
  'the comment documenting that HA ignores object_id, or that only\n'
  + '      config/entity_registry/update over the WebSocket actually renames an entity, has been\n'
  + '      deleted. Both cost a session to establish: clearing the discovery topic LOOKS like it\n'
  + '      worked (the entities vanish from /api/states) but HA keeps the registry entry and the\n'
  + '      re-publish reattaches to the old id.');

// --- 8. the request knob stays optimistic -----------------------------------------------------
const selIdx = code.indexOf("-Domain 'select' -Slug 'mode_request'");
const selectPublish = selIdx >= 0 ? code.slice(selIdx, selIdx + 600) : '';
assert(/-Optimistic/.test(selectPublish),
  'the mode request knob is published optimistic (no state_topic)',
  'the select is missing, or lost -Optimistic. MQTT 1883 refuses anonymous auth and there are no\n'
  + '      manual Mosquitto logins (docs/zigbee/zigbee_mesh_routers_2026-08-27.md), so this driver\n'
  + '      cannot subscribe to anything. With a state_topic the knob reads unknown forever,\n'
  + '      because nothing will ever publish it. HA owns the request state; the driver reads it\n'
  + '      back over REST.');

// --- 9. the recording sensor is withheld when the OBS read failed -----------------------------
const recIdx = code.indexOf("-Domain 'binary_sensor' -Slug 'recording'");
const recPublish = recIdx >= 0 ? code.slice(Math.max(0, recIdx - 500), recIdx + 200) : '';
assert(/\.Known/.test(recPublish),
  'the recording sensor is published only when OBS was actually read',
  'the recording binary_sensor publish is missing, or is no longer guarded by the OBS read\n'
  + '      succeeding. An unguarded publish turns "I could not ask" into a confident "off" - a\n'
  + '      frozen sensor that reads exactly like "not recording". Withhold it and expire_after\n'
  + '      shows UNAVAILABLE, which is the truth.\n'
  + '      (memory/reference_frozen_cloud_sensor_blinds_an_alarm.md)');

// --- 10. the self-test must keep both halves --------------------------------------------------
const selfTest = fnBody('Invoke-ModeSelfTest');
assert(/INVARIANT/.test(selfTest),
  'the self-test keeps its independent invariant sweep',
  'the INVARIANT sweep is gone from Invoke-ModeSelfTest. The hand-written truth table only\n'
  + '      covers the cases someone thought of; the sweep asserts across every combination that no\n'
  + '      recording mode is produced without an observation and nothing is actionable without\n'
  + '      one - so a future branch gets caught even if nobody updates the table.');

// --- 11. no credential may ever leak out of the driver -----------------------------------------
assert(!/eyJ[A-Za-z0-9_-]{20,}/.test(src),
  'no long-lived token literal in the driver',
  'something that looks like a JWT is in the driver. The token is READ AT RUNTIME from the path\n'
  + '      HCC_ACCESS.md documents. This gate reads the driver from outside the repo; a literal\n'
  + '      there would be one copy-paste away from becoming public.');

// --- 12. and the real one: the driver's own truth table must still pass ------------------------
// The static checks catch the SHAPE of today's mistakes. This runs the resolver.
let ranSelfTest = false;
try {
  const out = execFileSync('powershell',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', DRIVER, '-SelfTest'],
    { encoding: 'utf8', timeout: 180000, stdio: ['ignore', 'pipe', 'pipe'] });
  ranSelfTest = true;
  const summary = out.match(/(\d+) of (\d+) cases pass, invariant holds/);
  assert(summary !== null && summary[1] === summary[2],
    'the driver\'s own -SelfTest truth table passes',
    'hcc-studio.ps1 -SelfTest did not report every case passing with the invariant holding.\n'
    + '      Its last words: ' + out.trim().split('\n').slice(-3).join(' / '));
  assert(/\bPASS\b/.test(out),
    '-SelfTest actually PRINTS its results',
    '-SelfTest exited 0 but printed no PASS lines. That is mistake 1 exactly: a print helper\n'
    + '      returning into  if (-not (Invoke-ModeSelfTest)), swallowing the whole table. A test\n'
    + '      that silently prints nothing and passes is worse than no test at all.');
} catch (e) {
  if (e.code === 'ENOENT') {
    // Not a failure: this gate also has to be runnable where powershell is not on PATH.
    console.log('  NOTE  powershell not on PATH - static checks only, -SelfTest not run');
  } else {
    fails.push('the driver\'s own -SelfTest truth table passes\n'
      + '      hcc-studio.ps1 -SelfTest FAILED (exit ' + e.status + ').\n      '
      + String((e.stdout || '') + (e.stderr || '')).trim().split('\n').slice(-4).join('\n      '));
  }
}

// --- report -----------------------------------------------------------------------------------
console.log('studio-mode gate - ' + checks.length + ' invariant(s) held'
  + (ranSelfTest ? ' (including a live -SelfTest run)' : ' (static only)'));
checks.forEach(function (c) { console.log('  PASS  ' + c); });

if (fails.length) {
  console.log('');
  fails.forEach(function (f) { console.log('  FAIL  ' + f); });
  console.log('\n' + fails.length + ' FAILED - see the header for why each one matters.');
  process.exit(1);
}
process.exit(0);
