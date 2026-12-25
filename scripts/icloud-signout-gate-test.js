#!/usr/bin/env node
// =============================================================================
// icloud-signout-gate-test.js  -  added 2026-12-12
//
// WHY THIS EXISTS. iCloud for Windows sat SIGNED OUT from Fri 12-04 12:20 PM CT
// to 12-12 (its log: kAOSErrorInvalidCredentials once a minute, 11,306 times).
// Every HA backup tar from 12-05 on sat "Sync pending" on the Beast, so the
// newest copy that would survive losing the Beast was 12-04's - and NOTHING
// said so for 8 days: the backup task logged OK (its job ends at the local
// folder) and the hourly audit's scheduled-task check saw a healthy task.
//
// HCC-Audit.py now has check_icloud() (FAIL -> session briefing, never a phone
// push). This gate runs its --selftest, which mocks the log + upload states and
// must NAME the sign-out, stay silent when healthy, and still catch a tar stuck
// "Sync pending" > 24 h with no credential error. It also pins that main()
// actually calls check_icloud() - a check that is never called is not a check.
//
// The audit lives in HCC-Scripts (outside this PUBLIC repo, by design - it
// reads the token path). HCC_AUDIT_PATH overrides the path, for proving this
// gate goes red on a broken copy.
// =============================================================================
const fs = require('fs');
const { spawnSync } = require('child_process');

const AUD = process.env.HCC_AUDIT_PATH || 'C:/Users/jeffl/HCC-Scripts/HCC-Audit.py';
let fails = 0;
const fail = (m) => { console.log('  FAIL ' + m); fails++; };
const pass = (m) => console.log('  ok   ' + m);

if (!fs.existsSync(AUD)) {
  console.log('FAIL: ' + AUD + ' not found. This gate guards the live audit on the Beast;');
  console.log('      it is outside the repo by design. Fix the path, do not delete the gate.');
  process.exit(1);
}
const src = fs.readFileSync(AUD, 'utf8');
const mainBody = (src.split(/\ndef main\(\):/)[1] || '');
/^\s+check_icloud\(\)\s*$/m.test(mainBody)
  ? pass('main() calls check_icloud()')
  : fail('main() does not call check_icloud() - the iCloud sign-out would go unnamed again');

const r = spawnSync('python', [AUD, '--selftest'], { encoding: 'utf8', timeout: 170000 });
const out = String(r.stdout || '') + String(r.stderr || '');
const NEED = [
  'iCloud SIGNED OUT is named as FAIL with the newest off-site backup (12-04)',
  'healthy iCloud log + uploaded tars -> no iCloud finding',
  'a credential streak that ENDED 2 h ago (Jeff signed in) -> no finding',
  "no credential error but newest tar 'Sync pending' 30 h -> FAIL (any upload stall)",
  'newest tar pending only 5 h (normal upload lag) -> no finding',
];
for (const n of NEED) {
  const line = out.split('\n').find((l) => l.includes(n));
  if (!line) fail('selftest case missing: ' + n);
  else if (/^\s*pass\s/.test(line)) pass(n);
  else fail(line.trim().slice(0, 220));
}
r.status === 0 ? pass('HCC-Audit.py --selftest exit 0 (' + ((out.match(/SELF-TEST \d+\/\d+ PASS/) || [''])[0]) + ')')
  : fail('HCC-Audit.py --selftest exit ' + r.status + ': ' + ((out.match(/SELF-TEST FAILED[^\n]*/) || [''])[0]).slice(0, 200));

console.log(fails ? '\n' + fails + ' iCLOUD-AUDIT CHECK(S) FAILED' : '\nALL iCLOUD-AUDIT CHECKS PASS');
process.exit(fails ? 1 : 0);
