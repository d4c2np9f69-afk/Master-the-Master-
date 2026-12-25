#!/usr/bin/env node
// =============================================================================
// family-runbook-print-gate-test.js  -  added 2026-12-12
//
// FAILS when the paper copy for the safe (docs/projects/FAMILY_RUNBOOK_PRINT.html)
// no longer says exactly what the live master (HCC-Archive\FAMILY_RUNBOOK.md) says.
// Fix: node scripts/build-family-runbook-print.js, then re-run the gate
// (and re-copy the 4 PC copies; see OPEN_ITEMS_CLOSED #289).
// Skips if the iCloud master is not on this machine.
// =============================================================================
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const U = process.env.USERPROFILE || 'C:/Users/jeffl';
if (!fs.existsSync(path.join(U, 'iCloudDrive', 'HCC-Archive', 'FAMILY_RUNBOOK.md'))) {
  console.log('family-runbook-print-gate-test.js: SKIPPED - no iCloud master on this machine');
  process.exit(0);
}
try {
  console.log(execFileSync(process.execPath, [path.join(__dirname, 'build-family-runbook-print.js'), '--check']).toString().trim());
} catch (e) {
  console.log('FAIL ' + (e.stdout || '').toString().trim());
  process.exit(1);
}
