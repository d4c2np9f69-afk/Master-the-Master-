#!/usr/bin/env node
/* studio-obs-gate-test.js - written 2026-11-14, the same session as the mistakes.
 *
 * Jeff's rule, 2026-09-16 00:10: "Every mistake you make gets a test in the gate that fails on
 * exactly that mistake, written the same session you made it. Not an apology, not a note - a test."
 *
 * WHAT THIS GUARDS: the lab's OBS control channel (#300 step 4) -
 *   windows-scripts/garage-studio/Studio-Obs.ps1          (the obs-websocket v5 client)
 *   windows-scripts/garage-studio/Enable-ObsWebsocket.ps1 (turns the server on - it ships OFF)
 *
 * It is a STATIC gate on purpose. The live proof needs OBS running on the Acer, which no CI run
 * and no other machine can have; a gate that can only pass on one box gets disabled. So this
 * asserts the invariants that, when broken, produced a WRONG REPORT rather than a loud error -
 * which is this project's whole failure family.
 *
 * Checked for duplication first (build-first-search): Search-HCC.ps1 "obs-websocket|obswebsocket|
 * Studio-Obs|SetCurrentProgramScene" returns the plan doc, row #300 and these two scripts only.
 * No other gate in scripts/ touches OBS.
 *
 * ---------------------------------------------------------------------------------------------
 * THE FOUR MISTAKES THIS FAILS ON, all made and fixed on 2026-11-14:
 *
 * 1. Say() used Write-Output. Inside a function that is the RETURN VALUE, not a print. The build
 *    log silently lost every line proving the cameras bound, and reported "kiyo=System.Object[]".
 *    A log that cannot say what it did is the component-check trap in miniature.
 *
 * 2. [Console]::Out.WriteLine("[{0}] {1}" -f $k, $m) - PowerShell splits a .NET method's arguments
 *    on the comma BEFORE -f runs, so -f got one argument and the script died mid-build.
 *
 * 3. StopRecord returns BEFORE the output is down. Reading GetRecordStatus straight after a
 *    SUCCESSFUL stop still reported recording=True - the script said the opposite of the truth.
 *
 * 4. CreateSceneCollection hands back a collection that already holds a default scene named
 *    "Scene", so the first build reported 6 scenes when it had created 5.
 *
 * ---------------------------------------------------------------------------------------------
 * AND THE TWO DESIGN DECISIONS THAT ARE LOAD-BEARING - break either and the lab quietly degrades:
 *
 * A. DEVICES BIND BY PnP PATH, NEVER BY FRIENDLY NAME. Measured on the Acer: the Razer Kiyo Pro
 *    enumerates as the generic DirectShow name "USB Video Device", and the no-name UVC microscope
 *    (arriving week of 2026-11-16) will very likely claim that SAME name. Bind by name and OBS
 *    takes whichever it found first, silently, and the microscope scene shows the bench.
 *
 * B. OBS MUST NOT HOLD THE KIYO WHEN IT IS NOT SHOWING IT. The Kiyo IS the bench light meter
 *    (hcc-studio.ps1 -> sensor.hcc_studio_bench_luma_yavg). Every dshow input therefore sets
 *    deactivate_when_not_showing, and the parked scene holds no video device at all. Proven
 *    2026-11-14 19:18:13Z: a driver cycle with OBS RUNNING and parked on "00 IDLE" returned
 *    meter_status=ok, YAVG 70.1. Drop either half and the house loses the light meter whenever
 *    OBS is up - and it fails SILENTLY, as "no reading", which looks like a dead camera.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CLIENT = path.join(ROOT, 'windows-scripts', 'garage-studio', 'Studio-Obs.ps1');
const ENABLER = path.join(ROOT, 'windows-scripts', 'garage-studio', 'Enable-ObsWebsocket.ps1');

if (!fs.existsSync(CLIENT) || !fs.existsSync(ENABLER)) {
  console.log('SKIPPED - the garage-studio OBS scripts are not in this checkout');
  process.exit(0);
}

const src = fs.readFileSync(CLIENT, 'utf8');
const enb = fs.readFileSync(ENABLER, 'utf8');
const fails = [];
const checks = [];

function assert(cond, name, why) {
  if (cond) checks.push(name);
  else fails.push(name + '\n      ' + why);
}

// --- 1. Say must not return its message into the caller's assignment ---------------------------
const sayLine = (src.match(/^function Say\b.*$/m) || [''])[0];

assert(sayLine && !/Write-Output/.test(sayLine),
  'Say() prints instead of returning',
  'function Say uses Write-Output. Inside a function that is the RETURN VALUE: every Say in\n'
  + '      Ensure-Cam gets swallowed by the caller assignment and the build log stops being able\n'
  + '      to prove what it bound. Use [Console]::Out.WriteLine.');

assert(/\[Console\]::Out\.WriteLine/.test(sayLine),
  'Say() writes to the console stream',
  'function Say no longer writes via [Console]::Out.WriteLine.');

// --- 2. the -f comma trap in any .NET method call ----------------------------------------------
// WriteLine("{0} {1}" -f $a, $b) parses as TWO arguments. It must be WriteLine(("..." -f $a, $b)).
const commaTrap = src.split('\n')
  .map((l, i) => [i + 1, l])
  .filter(function (pair) {
    const l = pair[1];
    return /\[Console\]::Out\.WriteLine\(\s*(?:@?"|')/.test(l)
        && /-f\s/.test(l)
        && !/WriteLine\(\(/.test(l);
  });

assert(commaTrap.length === 0,
  'no unparenthesised -f inside a .NET method call',
  'line(s) ' + commaTrap.map(function (p) { return p[0]; }).join(', ')
  + ': PowerShell splits method arguments on the\n'
  + '      comma BEFORE -f runs, so the format string gets only its first value and the call dies\n'
  + '      with "Index (zero based) must be ... less than the size of the argument list".');

// --- 3. StopRecord is async: the script must poll, not read once -------------------------------
const stopIdx = src.indexOf("'StopRecord'");
const afterStop = stopIdx === -1 ? '' : src.slice(stopIdx, stopIdx + 1400);

assert(stopIdx !== -1 && /while\s*\(\(Invoke-Obs\s+'GetRecordStatus'\)\.outputActive/.test(afterStop),
  'record stop waits for the output to actually go down',
  'StopRecord is not followed by a poll of GetRecordStatus.outputActive. OBS returns from\n'
  + '      StopRecord while it is still finalising the container, so a single read straight after\n'
  + '      a SUCCESSFUL stop reports recording=True - the script states the opposite of the truth.');

assert(/Test-Path\s+\$f\.outputPath/.test(afterStop),
  'record stop confirms the file is on disk',
  'nothing checks that the file OBS named actually exists. "OBS said it saved it" is not proof\n'
  + '      that it saved it.');

// --- 4. the default "Scene" that CreateSceneCollection hands back ------------------------------
assert(/RemoveScene/.test(src) && /\$_\s+-eq\s+'Scene'/.test(src),
  'the default empty scene is removed, and only by that exact name',
  'the build no longer removes the default scene named "Scene" that CreateSceneCollection\n'
  + '      creates - or it removes scenes by something looser than an exact name match, which\n'
  + '      would delete scenes Jeff added by hand.');

// --- A. bind by PnP path, never by friendly name -----------------------------------------------
assert(/vid_1532/.test(src) && /vid_04f2/.test(src),
  'cameras are identified by USB vendor id',
  'the vendor ids are gone. vid_1532 = Razer Kiyo Pro, vid_04f2 = the Acer lid cam. Without\n'
  + '      them the only thing left to match on is the friendly name.');

assert(/video_device_id\s*=\s*\$dev\.itemValue/.test(src),
  'video_device_id is set from the device PATH, not the display name',
  'video_device_id is no longer assigned from the PnP path. The Kiyo enumerates as the generic\n'
  + '      "USB Video Device" and the USB microscope will very likely claim the same name - bind\n'
  + '      by name and OBS silently takes whichever it saw first.');

assert(!/video_device_id\s*=\s*['"](?:USB Video Device|HD WebCam)/i.test(src),
  'no device is bound by a literal friendly name',
  'a literal DirectShow friendly name is being used as video_device_id.');

// --- B. OBS must not hold the Kiyo when it is not showing it -----------------------------------
const dshowBlocks = src.match(/inputKind\s*=\s*'dshow_input'/g) || [];
const deactivates = src.match(/deactivate_when_not_showing\s*=\s*\$true/g) || [];

assert(dshowBlocks.length > 0 && deactivates.length >= dshowBlocks.length,
  'every dshow input releases the camera when not showing',
  'found ' + dshowBlocks.length + ' dshow_input creation(s) but only ' + deactivates.length
  + ' deactivate_when_not_showing = $true.\n'
  + '      The Kiyo IS the bench light meter. An OBS that keeps the device open blinds it, and it\n'
  + '      fails as "no reading" - which looks exactly like a dead camera.');

assert(/SetCurrentProgramScene'\s*@\{\s*sceneName\s*=\s*'00 IDLE'/.test(src),
  'the build parks on the camera-free idle scene',
  'the build no longer ends on "00 IDLE". If OBS is left showing a camera scene, the light\n'
  + '      meter stays blind for as long as nobody notices.');

assert(/color_source_v3/.test(src),
  'the idle scene holds a colour source, not a camera',
  'the idle scene no longer gets a non-video source. A scene is only safe for the light meter\n'
  + '      if it holds no video device at all.');

// --- the auth chain: obs-websocket v5 needs the double sha256 ----------------------------------
const shaCount = (src.match(/ComputeHash/g) || []).length;

assert(shaCount >= 2 && /authentication/.test(src),
  'the obs-websocket v5 auth chain is intact',
  'expected two sha256 passes - base64(sha256(password+salt)) then base64(sha256(that+challenge)).\n'
  + '      Found ' + shaCount + '. "Simplifying" this makes every Identify fail as a wrong password.');

// --- no secret may ever enter this repo --------------------------------------------------------
assert(!/(?:password|ServerPassword)\s*=\s*['"][A-Za-z0-9+/=]{12,}['"]/i.test(src),
  'no literal credential in the client',
  'a long literal looks like a credential. This repo is PUBLIC: the password is read at runtime\n'
  + '      from the path ACCESS_MAP documents, never stored here.');

assert(!/ServerPassword\s*=\s*['"][A-Za-z0-9]{12,}['"]/.test(enb),
  'no literal credential in the enabler',
  'Enable-ObsWebsocket.ps1 contains what looks like a hardcoded password. It must GENERATE one\n'
  + '      and write it outside the repo.');

// --- the enabler must never edit global.ini while OBS is alive ---------------------------------
assert(/Get-Process\s+obs64/.test(enb),
  'the enabler refuses to edit the config while OBS is running',
  'Enable-ObsWebsocket.ps1 no longer checks for a running obs64. OBS REWRITES its config from\n'
  + '      memory when it exits, so an edit made while it is up is erased at the next shutdown -\n'
  + '      and the symptom is "the setting did not take", with nothing in any log.');

assert(/UTF8Encoding/.test(enb) && /bom/i.test(enb),
  'the enabler preserves the BOM it measured',
  'the UTF-8-BOM handling is gone. The config on the Acer was measured as UTF-8 WITH BOM and\n'
  + '      LF-only; a naive rewrite produces a file OBS silently ignores, which is\n'
  + '      indistinguishable from the setting not taking.');

// --- report ------------------------------------------------------------------------------------
console.log('studio-obs gate - ' + checks.length + ' invariant(s) held');
checks.forEach(function (c) { console.log('  PASS  ' + c); });

if (fails.length) {
  console.log('');
  fails.forEach(function (f) { console.log('  FAIL  ' + f); });
  console.log('\n' + fails.length + ' FAILED - see the header for why each one matters.');
  process.exit(1);
}
process.exit(0);
