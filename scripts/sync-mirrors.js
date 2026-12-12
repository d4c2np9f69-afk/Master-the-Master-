#!/usr/bin/env node
// =============================================================================
// sync-mirrors.js  -  added 2026-12-12
//
// Refreshes every drifted copy in scripts/lib/mirror-pairs.js from its source.
// ONE-WAY, and only when the copy is provably OLDER:
//   repo source  -> the copy's bytes equal a committed version of that file
//   other source -> the copy's mtime is older than the source's
// A copy that is NEWER is REFUSED and named (exit 1). Read both, reconcile
// into the source by hand, then re-run.
//
// --dry-run   list what would change, write nothing.
// Not a gate (run-all-gates only picks up *-test.js).
// =============================================================================
'use strict';
const fs = require('fs');
const { measure, copyIsOlder, short } = require('./lib/mirror-pairs');

const dry = process.argv.includes('--dry-run');
let done = 0, refused = 0;
for (const r of measure().filter((x) => x.state === 'drift')) {
  const v = copyIsOlder(r);
  if (!v.older) { console.log('  REFUSED  ' + short(r.copy) + '  (' + v.why + ')'); refused++; continue; }
  if (!dry) fs.copyFileSync(r.source, r.copy);
  console.log((dry ? '  WOULD    ' : '  UPDATED  ') + short(r.copy) + '  <-  ' + short(r.source) + '  (' + v.why + ')');
  done++;
}
console.log(`\n${done} ${dry ? 'would be ' : ''}refreshed, ${refused} refused`);
process.exit(refused ? 1 : 0);
