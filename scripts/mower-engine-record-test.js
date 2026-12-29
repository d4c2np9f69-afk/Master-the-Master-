#!/usr/bin/env node
/*
 * mower-engine-record-test.js — the TimeMaster record names the replacement engine, not the dead one.
 *
 * #306, 2026-12-15: the 14D935-0111-F1 holed its crankcase 12-02. The replacement is a
 * Briggs & Stratton 14D932-0110-F1, label photographed by Jeff 12-15 4:28 PM:
 *   M/N 14D9320110F1, S/N 2610087044219, Model Year 2026, DOM October 2026, 223 cc.
 * The app still listed the dead engine (spec strip, Engine card, both parts-diagram cards).
 * Before building: Search-HCC "14D932" + grep of scripts/ for 14D935/spec-val = no existing check.
 * (First RUN on the new engine is NOT asserted here: MOWER_OUT_OF_SERVICE stays until it runs.)
 *
 * Asserts on index.html (static, no network):
 *   1. every "current engine" spot names 14D932-0110-F1 and none names 14D935 as current
 *   2. the S/N from the label is recorded
 *   3. every engine-diagram link is for 14d932-0110-f1 (both URLs opened live 12-15 before use)
 *   4. the old engine is KEPT as history (14D935-0111-F1 + "replaced"), not erased
 *   5. the deck serial 401338948 is unchanged
 *
 * Optional: MOWER_ENGINE_INDEX=<file in repo root> checks another copy (the red-on-old proof).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', process.env.MOWER_ENGINE_INDEX || 'index.html');
const html = fs.readFileSync(file, 'utf8').replace(/\r/g, '');
let fails = 0;
function ok(cond, name, got) {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (cond || got === undefined ? '' : '   got: ' + JSON.stringify(got)));
  if (!cond) fails++;
}

// 1. the spec strip (Engine spec-item) and the Engine card's first row
const strip = (html.match(/<div class="spec-label">Engine<\/div><div class="spec-val">([^<]*)<\/div>/) || [])[1] || '(missing)';
ok(/14D932/.test(strip) && !/14D935/.test(strip), 'spec strip Engine shows the new 14D932, not the dead 14D935', strip);
const card = (html.match(/<li><span class="sk">Engine<\/span><span class="sv">([^<]*)<\/span><\/li>/) || [])[1] || '(missing)';
ok(/14D932-0110-F1/.test(card) && !/14D935/.test(card), 'Engine card names B&S 14D932-0110-F1 as the engine', card);

// 2. S/N from the label
ok(/2610087044219/.test(html), 'engine S/N 2610087044219 (from the label) is recorded');

// 3. engine diagram links
const engLinks = (html.match(/href="https:\/\/www\.(partstree|jackssmallengines)\.com\/[^"]*14d93[0-9][^"]*"/g) || []);
const stale = engLinks.filter((l) => /14d935/.test(l));
ok(engLinks.length >= 3 && stale.length === 0, 'every engine-diagram link points at 14d932-0110-f1 (none at the dead 14d935)', { count: engLinks.length, stale });

// 4. history kept
ok(/14D935-0111-F1[^<]{0,80}replaced|replaced[^<]{0,80}14D935-0111-F1/i.test(html), 'the dead 14D935-0111-F1 is kept as history ("replaced"), not erased');

// 4b. HISTORY tab: the failure and the replacement are on the mower's own record (missing until 12-22)
const restBlock = (html.match(/RESTORATION\.unshift\(([\s\S]*?)\n\);/) || [])[1] || '';
ok(/date:'2026-12-02'[^\n]*Engine failed[^\n]*14D935-0111-F1/.test(restBlock), 'maintenance history lists the 12-02 engine failure');
ok(/date:'2026-12-19'[^\n]*Replacement engine installed[^\n]*14D932-0110-F1/.test(restBlock), 'maintenance history lists the 12-19 replacement engine');

// 5. deck serial unchanged
ok(/<div class="spec-label">Serial<\/div><div class="spec-val">401338948<\/div>/.test(html), 'deck serial 401338948 is unchanged');

// 6. #306 part 2 (12-15 ~5 PM): the PARTS list's ENGINE entries carry 14D932-0110-F1 numbers.
//    Source: the 12 PartsTree diagram pages for 14d932-0110-f1, read in real Edge 12-15. The old list's
//    593260 / 139-0720 / RJ19LM / 590750 / 691859 / 690970 / 692236 were on NEITHER engine's list.
//    Same on both engines and kept: 691035 fuel filter, 590944 carburetor, 796497 rewind starter.
const partsBlock = (html.match(/var PARTS = \[([\s\S]*?)\n\];/) || [])[1] || '';
const entry = (name) => (partsBlock.match(new RegExp("\\{name:'" + name + "[^\\n]*")) || [''])[0];
const want = {
  'Spark Plug': '692051', 'Air Filter': '795066', 'Ignition Coil': '595959', 'Fuel Filter': '691035',
  'Carburetor': '590944', 'WOTIAN 796497': '796497', 'Pull Cord': '697316', 'Engine Governor Spring': '796926',
  'Valve Cover Gasket': '796480', 'Head Gasket': '799275',
};
const wrongParts = Object.keys(want).filter((n) => !entry(n).includes(want[n]));
ok(partsBlock && wrongParts.length === 0, 'every engine part in PARTS carries its 14D932-0110-F1 PartsTree number', wrongParts.map((n) => n + ' -> ' + want[n]));
const deadNums = ['593260', '139-0720', 'RJ19LM', '590750', '691859', '690970', '692236', '14D935'].filter((n) => partsBlock.includes(n));
ok(partsBlock && deadNums.length === 0, 'no PARTS entry still names a number that is not on the 14D932 list (or 14D935)', deadNums);

if (fails) { console.log('\n' + fails + ' MOWER-ENGINE-RECORD CHECK(S) FAILED'); process.exit(1); }
console.log('\nmower-engine-record-test.js: clean - the record names the replacement engine');
