#!/usr/bin/env node
// =============================================================================
// mirror-drift-gate-test.js  -  added 2026-12-12
//
// FAILS, BY NAME, ON ANY COPY OF A PROJECT FILE THAT NO LONGER MATCHES ITS SOURCE.
//
// Why: on 12-12 the iCloud OPEN_ITEMS.md turned out to be behind HEAD before
// anyone had touched it. The full sweep found 79 drifted copies across the 4 copy
// sets (list + reasons: scripts/lib/mirror-pairs.js). That is "FIX EVERY COPY"
// failing silently, and those copies are what the family, the OpenClaw fallback
// and the next session read.
//
// The fix for a red here is ONE command, then re-run the gate:
//     node scripts/sync-mirrors.js
// It copies source -> copy only when the copy is provably OLDER. A copy that is
// NEWER than its source is refused and named: read both and reconcile by hand.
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
  const s = (sets[r.set] = sets[r.set] || { same: 0, drift: [], orphan: 0, excluded: 0 });
  if (r.state === 'drift') s.drift.push(r); else s[r.state]++;
}
let fails = 0;
console.log('\nmirror-drift-gate-test.js - every copy must match its source\n');
for (const [name, s] of Object.entries(sets)) {
  const line = `${name}: ${s.same} match, ${s.drift.length} drifted, ${s.orphan} orphan (no source; not gated), ${s.excluded} excluded`;
  if (s.drift.length) {
    console.log('  FAIL ' + line);
    s.drift.forEach((d) => console.log('       DRIFTED ' + short(d.copy) + '  <-  ' + short(d.source)));
    fails += s.drift.length;
  } else console.log('  ok   ' + line);
}
if (fails) {
  console.log(`\n${fails} COPY(IES) DRIFTED. Fix: node scripts/sync-mirrors.js  (then re-run this gate)`);
  process.exit(1);
}
console.log('\nALL COPIES MATCH THEIR SOURCE');
