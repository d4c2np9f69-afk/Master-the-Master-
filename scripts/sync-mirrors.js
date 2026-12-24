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
// It also makes the family copy of the closed project files (docs/family-copy, see
// project-files-pack.js) again when a STAGED closed file is newer than it, and stages
// that copy. So: git add your changes, run this, run the gates, commit.
//
// --retire    also MOVE every orphan (a copy whose source is gone) into the
//             _retired folder at the root of its copy set, and append a row to
//             _retired/README.md: the file, the date, why, and the commit that
//             deleted its source if git knows one. Never deletes anything.
//             Classify first (renamed? package-only?): retire is for files that
//             really are dead.
// --dry-run   list what would change, write nothing.
// Not a gate (run-all-gates only picks up *-test.js).
// =============================================================================
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { measure, copyIsOlder, short, REPO, RETIRED, ROOTS } = require('./lib/mirror-pairs');

const dry = process.argv.includes('--dry-run');
const retire = process.argv.includes('--retire');
let done = 0, refused = 0, retired = 0;
const rows = measure();
for (const r of rows.filter((x) => x.state === 'drift')) {
  const v = copyIsOlder(r);
  if (!v.older) { console.log('  REFUSED  ' + short(r.copy) + '  (' + v.why + ')'); refused++; continue; }
  if (!dry) fs.copyFileSync(r.source, r.copy);
  console.log((dry ? '  WOULD    ' : '  UPDATED  ') + short(r.copy) + '  <-  ' + short(r.source) + '  (' + v.why + ')');
  done++;
}

// MISSING copies (a live memory note not yet in a memory set): create them. Nothing to
// compare, so nothing can be overwritten.
for (const r of rows.filter((x) => x.state === 'missing')) {
  if (!dry) fs.copyFileSync(r.source, r.copy);
  console.log((dry ? '  WOULD ADD ' : '  ADDED    ') + short(r.copy) + '  <-  ' + short(r.source));
  done++;
}

if (retire) {
  for (const r of rows.filter((x) => x.state === 'orphan')) {
    const root = ROOTS[r.set];
    const rel = path.relative(root, r.copy).split(path.sep).join('/');
    const base = path.basename(r.copy);
    let commit = '';
    try {
      commit = execSync(`git log --all -1 --diff-filter=D --format="%h %ad %s" --date=short -- "*${base}"`, { cwd: REPO }).toString().trim();
    } catch (_) { /* none */ }
    const dest = path.join(root, RETIRED, rel);
    console.log((dry ? '  WOULD RETIRE ' : '  RETIRED  ') + short(r.copy) + '  ->  ' + short(dest) + (commit ? '  (source deleted in ' + commit.split(' ')[0] + ')' : '  (no deletion commit found)'));
    if (!dry) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      // NOT fs.renameSync: on 12-12, with iCloud for Windows signed out, a rename inside
      // iCloudDrive was silently UNDONE by the sync client (the file reappeared at its old
      // path; the new one vanished). Copy, prove the bytes, then remove the original.
      fs.copyFileSync(r.copy, dest);
      if (!fs.readFileSync(dest).equals(fs.readFileSync(r.copy))) { console.log('  ABORTED  copy did not verify: ' + short(dest)); process.exit(1); }
      fs.unlinkSync(r.copy);
      const readme = path.join(root, RETIRED, 'README.md');
      if (!fs.existsSync(readme)) {
        fs.writeFileSync(readme, '# Retired copies\n\nMoved here by `scripts/sync-mirrors.js --retire` because their source no longer exists.\n' +
          'Nothing in this folder is current. Nothing was deleted.\n\n| File | Retired | Why | Commit that removed the source |\n|---|---|---|---|\n');
      }
      fs.appendFileSync(readme, `| \`${rel}\` | ${new Date().toISOString().slice(0, 10)} | no source found by mirror-pairs.js | ${commit || 'none in git (never tracked, or deleted outside the repo)'} |\n`);
    }
    retired++;
  }
}

// The copy the family opens in PROJECT FILES. It goes by what is staged, because this repo is public and somebody
// else's half-done edit must not go out with it. What is changed and not staged is named, never packed.
try {
  const pack = require('./project-files-pack'), src = pack.staged(), old = pack.check(src), later = pack.unstaged();
  if (!old.length) console.log('  Family copy: up to date');
  else {
    console.log(`  ${dry ? 'WOULD MAKE' : 'MAKING'} the family copy again: ${old.length} changed: ${old.slice(0, 5).join(', ')}${old.length > 5 ? ', ...' : ''}`);
    if (!dry) pack.record(src);
  }
  if (later.length) console.log(`  Not in the family copy, because not staged: ${later.slice(0, 5).join(', ')}${later.length > 5 ? `, and ${later.length - 5} more` : ''}. If they belong to this commit: git add them and run this again.`);
} catch (e) { console.log('  REFUSED  the family copy was not made: ' + e.message.split('\n')[0]); refused++; }

console.log(`\n${done} ${dry ? 'would be ' : ''}refreshed, ${refused} refused` + (retire ? `, ${retired} ${dry ? 'would be ' : ''}retired` : ''));
process.exit(refused ? 1 : 0);
