#!/usr/bin/env node
// =============================================================================
// mirror-drift-gate-test.js  -  added 2026-12-12
//
// FAILS, BY NAME, ON ANY COPY OF A PROJECT FILE THAT NO LONGER MATCHES ITS SOURCE,
// AND ON ANY COPY WHOSE SOURCE IS GONE (an orphan).
//
// Why: on 12-12 the iCloud OPEN_ITEMS.md turned out to be behind HEAD before
// anyone had touched it. The full sweep found 87 drifted copies across the copy
// sets (list + reasons: scripts/lib/mirror-pairs.js). That is "FIX EVERY COPY"
// failing silently, and those copies are what the family, the OpenClaw fallback
// and the next session read.
//
// The fix for a DRIFTED line is ONE command, then re-run the gate:
//     node scripts/sync-mirrors.js
// It copies source -> copy only when the copy is provably OLDER. A copy that is
// NEWER than its source is refused and named: read both and reconcile by hand.
//
// ORPHANS FAIL TOO (12-12 14:3x). An orphan is a stale file in a copy set that the
// next reader will believe. Classify each one:
//   - renamed: fix the mapping in mirror-pairs.js so it pairs with the new path;
//   - retired: node scripts/sync-mirrors.js --retire MOVES it (never deletes) into
//     that set's _retired folder and logs file, why and commit in its README.md;
//   - meant to live only there: declare it in PACKAGE_ONLY in mirror-pairs.js.
// Fail, not warn: the first version only counted orphans, and that count hid a
// mapping bug (32 false orphans) and 4 real drifts behind it.
//
// HCC_MIRROR_ONLY=<substring> limits the check to matching copies (for proving red).
// =============================================================================
'use strict';
const { measure, short } = require('./lib/mirror-pairs');

const only = process.env.HCC_MIRROR_ONLY || '';
const rows = measure().filter((r) => !only || r.copy.includes(only));
if (!rows.length) {
  console.log('mirror-drift-gate-test.js: SKIPPED - no copy sets on this machine');
  process.exit(0);
}
const sets = {};
for (const r of rows) {
  const s = (sets[r.set] = sets[r.set] || { same: 0, drift: [], missing: [], orphan: [], excluded: 0, 'package-only': [] });
  if (Array.isArray(s[r.state])) s[r.state].push(r); else s[r.state]++;
}
let fails = 0;
console.log('\nmirror-drift-gate-test.js - every copy must match its source, and every copy must have one\n');
for (const [name, s] of Object.entries(sets)) {
  const line = `${name}: ${s.same} match, ${s.drift.length} drifted, ${s.missing.length} missing, ${s.orphan.length} orphan, ${s.excluded} excluded, ${s['package-only'].length} package-only`;
  if (s.drift.length || s.orphan.length || s.missing.length) {
    console.log('  FAIL ' + line);
    s.drift.forEach((d) => console.log('       DRIFTED ' + short(d.copy) + '  <-  ' + short(d.source)));
    // MISSING (12-12 17:2x): a live memory note with no copy in a memory set (see mirror-pairs.js).
    s.missing.forEach((d) => console.log('       MISSING ' + short(d.copy) + '  <-  ' + short(d.source)));
    s.orphan.forEach((d) => console.log('       ORPHAN  ' + short(d.copy) + '  (no source found)'));
    fails += s.drift.length + s.orphan.length + s.missing.length;
  } else console.log('  ok   ' + line);
  s['package-only'].forEach((d) => console.log('       package-only, named, not gated: ' + short(d.copy)));
}
if (fails) {
  console.log(`\n${fails} COPY(IES) DRIFTED OR ORPHANED. Fix: node scripts/sync-mirrors.js  (orphans: --retire, or declare them)  then re-run this gate`);
  process.exit(1);
}
console.log('\nALL COPIES MATCH THEIR SOURCE, AND EVERY COPY HAS ONE');
