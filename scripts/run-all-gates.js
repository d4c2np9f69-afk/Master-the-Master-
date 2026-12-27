#!/usr/bin/env node
/* run-all-gates.js - ONE command that runs every gate (2026-09-16)
 *
 * WHY: on 2026-09-15 a session (mine) reported "13/13 green" after running the
 * gates BY HAND. There was no runner, so the list of gates lived only in that
 * session's head - and a boot crash shipped anyway. A gate nobody runs is not a
 * gate, and a gate list that is not written down is not a list.
 *
 *   node scripts/run-all-gates.js          # static gates only (no network)
 *   node scripts/run-all-gates.js --live   # also the gates that hit the live site
 *   node scripts/run-all-gates.js --jobs=1 # one after another
 *
 * Exit 0 only if every gate it ran exited 0.
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const LIVE = process.argv.includes('--live');

// Gates that need the network / the deployed site.
const LIVE_GATES = new Set(['live-e2e-test.js']);

// Gates that take a live HA /api/states dump as argv[2]. They are NOT broken and
// they are NOT optional - they simply cannot assert anything without real entity
// data. Dump one with the app open and logged in:
//   fetch('/api/ha?path=/api/states',{headers:{Authorization:'Bearer '+localStorage.ha_token}})
// then:  node scripts/run-all-gates.js --states=path\to\states.json
const ARG_GATES = new Set(['doors-entity-test.js', 'garage-entity-test.js',
  // added 2026-09-20 — without the states file this one self-skips, and on its
  // first real run it caught a SILENT siren and two SILENT repeaters that every
  // other gate in this directory was blind to.
  'sensor-liveness-test.js']);
const statesArg = (process.argv.find((a) => a.startsWith('--states=')) || '').slice(9);

// Some gates need HCC_HA_TOKEN and EXIT 0 WITH A "SKIPPED" MESSAGE without it.
// Reasonable on its own - a missing local secret is not a broken app - but it meant
// sensor-coverage-test.js reported `pass` in 0.1s while asserting NOTHING, and that
// false pass went into a "20/20" reported to Jeff. A skip is not a pass: the runner
// now detects the word SKIPPED in a gate's own output and labels it SKIP.
// Set the token from the location ACCESS_MAP.md section 1 documents before running:
//   PowerShell: $env:HCC_HA_TOKEN = (Get-Content <path from HCC_ACCESS.md §1> -Raw).Trim()
// It is deliberately NOT read here - this file is in the public repo.
const HAVE_HA_TOKEN = !!(process.env.HCC_HA_TOKEN || '').trim();

// Audits that report rather than assert pass/fail - not run as gates.
const NOT_GATES = new Set(['run-all-gates.js', 'button-audit.js', 'contrast-check.js',
  'image-fit-audit.js']);

const gates = fs.readdirSync(DIR)
  // Every *-test.js and *-test.mjs is a gate. mower-hours-test.mjs sat outside the runner until 11-05 because
  // .mjs files were named here one by one, and it is the only test of functions/api/hours.js.
  .filter((f) => /-test\.m?js$/.test(f) || f === 'lint-app.js')
  .filter((f) => !NOT_GATES.has(f))
  .sort();

// SEVERAL AT A TIME (2026-12-26). One after another took 54 minutes. --jobs=1 is the old way. Every test has its own
// process, browser and port. A test that measures time or movement (it says so in its own code) runs alone at the end.
// A test that fails in the group runs once more alone and BOTH results are printed; it still counts as failed.
const JOBS = Math.max(1, parseInt((process.argv.find((a) => a.startsWith('--jobs=')) || '--jobs=4').slice(7), 10) || 1);
const FIRST = ['walk-inside-test.js', 'house-3d-test.js', 'front-door-test.js', 'hafetch-token-guard-test.js', 'long-pages-test.js',
  'home-first-screen-test.js', 'week-page-test.js', 'guardian-buttons-test.js'];   // the slowest, so the end is not one long wait
const ALONE = /performance\.now|\.frames\b|requestAnimationFrame|PerformanceObserver|setCPUThrottlingRate|house-3d-life-test\.js|house-card-test\.js|real-change-time-test\.js/;   // the three named ones wait for the house to be drawn within a set time
// The layout of the house takes longer than one test may at all sizes together (2026-12-27): one start for each size, nothing left out.
const SPLIT = { 'house-3d-layout-test.js': [.../^const SIZES = .*$/m.exec(fs.readFileSync(path.join(DIR, 'house-3d-layout-test.js'), 'utf8'))[0].matchAll(/\['([^']+)'/g)].map((m) => m[1]) };
const results = [];
let failed = 0;

function start(name) {
  const [g, size] = name.split(' @ ');
  const argv = [path.join(DIR, g)];
  if (size) argv.push('--only', size);
  if (ARG_GATES.has(g)) argv.push(statesArg);
  return new Promise((done) => {
    const t0 = Date.now(), kid = spawn(process.execPath, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '', late = false;
    kid.stdout.setEncoding('utf8').on('data', (d) => { out += d; }); kid.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    const t = setTimeout(() => { late = true; kid.kill(); }, 600000);
    kid.on('error', (e) => { err += e.stack; });
    kid.on('close', (status, signal) => { clearTimeout(t); done({ ms: Date.now() - t0, code: status === null ? 1 : status, out, err, killed: late ? 'timeout' : status === null ? signal || 'no start' : '' }); });
  });
}
// 2026-12-12: the tail alone hid WHICH check failed (yard-map-test 24/25 - its FAIL line was
// mid-output, not in the last 6). Print every FAIL/error line first, then the tail.
function words(r) {
  const lines = (r.out + r.err).trim().split('\n');
  const hits = lines.filter((l) => /\bFAIL\b|\b[A-Z][A-Za-z]*Error\b|Timeout|timed out/.test(l) && !/\d+ passed, \d+ failed/.test(l)).slice(0, 12);
  const tl = lines.slice(-6).filter((l) => hits.indexOf(l) < 0);
  return hits.concat(r.killed ? ['(killed: ' + r.killed + ')'] : []).concat(tl).join('\n');
}
async function one(g, grouped) {
  const r = await start(g), row = { gate: g, code: r.code, ms: r.ms, note: r.code === 0 ? 'pass' : 'FAIL', tail: '', again: grouped && r.code !== 0 };
  // A gate that exits 0 saying SKIPPED has asserted nothing. Never call that a pass.
  if (r.code === 0 && /\bSKIPPED\b/.test(r.out)) { row.code = null; row.note = 'skipped (gate needs HCC_HA_TOKEN)'; } else if (r.code !== 0) { failed++; row.tail = words(r); }
  results.push(row);
  console.log('  ' + (row.code === null ? 'SKIP' : row.note).padEnd(5) + g + ' ' + (r.ms / 1000).toFixed(1) + 's' + (grouped ? '' : ' (alone)'));
}

(async () => {
const todo = [], alone = [], t0 = Date.now();
for (const g of gates) {
  if (LIVE_GATES.has(g) && !LIVE) results.push({ gate: g, code: null, note: 'skipped (needs --live)' });
  else if (ARG_GATES.has(g) && !statesArg) results.push({ gate: g, code: null, note: 'skipped (needs --states=<file>)' });
  else (JOBS === 1 || LIVE_GATES.has(g) || ALONE.test(fs.readFileSync(path.join(DIR, g), 'utf8')) ? alone : todo).push(...(SPLIT[g] || ['']).map((s) => (s ? g + ' @ ' + s : g)));
}
const rank = (g) => (FIRST.indexOf(g) + 1) || 99;
todo.sort((a, b) => rank(a) - rank(b));
for (const g of alone) await one(g, false);   // first: they hold the machine to its word, and they are the long ones to wait for
await Promise.all(Array.from({ length: Math.min(JOBS, todo.length) }, async () => { while (todo.length) await one(todo.shift(), true); }));
for (const row of results.filter((x) => x.again)) {
  const r = await start(row.gate);
  row.tail += '\nALONE AFTERWARDS: ' + (r.code === 0 ? 'pass' : 'FAIL again\n' + words(r)) + ' (' + (r.ms / 1000).toFixed(1) + 's). In the group it failed, and that counts.';
}
results.sort((a, b) => (a.gate < b.gate ? -1 : 1));
console.log('\n  ' + JOBS + ' at a time, ' + Math.round((Date.now() - t0) / 60000) + ' minutes');

console.log('\n  GATE                              RESULT');
console.log('  ' + '-'.repeat(56));
for (const r of results) {
  const label = r.code === null ? 'SKIP' : (r.code === 0 ? 'pass' : 'FAIL');
  const time = r.ms != null ? (' ' + (r.ms / 1000).toFixed(1) + 's') : '';
  console.log('  ' + r.gate.padEnd(34) + label + time + (r.code === null ? '  ' + r.note : ''));
  if (r.tail) console.log(r.tail.split('\n').map((l) => '        | ' + l).join('\n'));
}

const ran = results.filter((r) => r.code !== null).length;
console.log('  ' + '-'.repeat(56));
console.log('  ' + (ran - failed) + '/' + ran + ' passed' +
  (LIVE ? '' : '   (live gates skipped - add --live)'));

if (failed) { console.log('\n  ' + failed + ' GATE(S) FAILED.\n'); process.exit(1); }

// 2026-11-04: this printed "all gates clean." on any run where nothing FAILED - including
// runs where five gates asserted NOTHING. That one sentence is how live-e2e-test.js, the
// only whole-app feature test in this repo, stayed red for 9 days (10-26 d5e5b10 -> 11-04)
// with nobody knowing: it self-skips with exit 0 when HCC_HA_TOKEN is unset, the summary
// said clean, and "29/29 clean" is what got reported to Jeff. SESSION_START already says
// A SKIP IS NOT A PASS - the runner now refuses to say otherwise.
// Exit stays 0 on purpose: a run that goes red merely because a local secret is unset
// trains you to ignore the runner, which is the same failure one level up.
const skipped = results.filter((r) => r.code === null);
if (skipped.length) {
  console.log('\n  ' + (ran - failed) + ' ran clean, but ' + skipped.length + ' GATE(S) ASSERTED NOTHING.');
  console.log('  THIS IS NOT AN ALL CLEAR. These were never executed:');
  for (const sk of skipped) console.log('    - ' + sk.gate.padEnd(34) + sk.note);
  console.log('\n  Run them - one states dump feeds all of them:');
  console.log('    $env:HCC_HA_TOKEN = (Get-Content <path from HCC_ACCESS.md section 1> -Raw).Trim()');
  console.log('    node scripts/run-all-gates.js --live --states=<states.json>\n');
  process.exit(0);
}
console.log('\n  all gates clean - nothing skipped.\n');
process.exit(0);
})();
