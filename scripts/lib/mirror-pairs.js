// =============================================================================
// scripts/lib/mirror-pairs.js  -  added 2026-12-12
//
// THE ONE LIST of every copy of a project file that lives outside the repo,
// paired with the file it copies. Used by mirror-drift-gate-test.js (fails by
// name on any drift) and sync-mirrors.js (refreshes them, source -> copy).
//
// WHY. "FIX EVERY COPY" was failing silently. Measured 12-12 13:3x: 79 copies
// had drifted from their source, 26 to 88 days behind. They included the
// family's DOCS\ copies of NEXT_SESSION / OPEN_ITEMS / BEEHIVE_REFERENCE (34 d),
// the OpenClaw fallback's ACCESS_MAP / OPEN_ITEMS, and 53 files in the
// HCC-PROJECT handoff package.
// package-gate-test.js checked 5 package files; nothing checked the rest.
//
// The four copy sets (each is skipped if its folder is absent on this machine):
//   archive   iCloudDrive\HCC-Archive\*.md   - the 6 named in Sync-iCloudMirrors.ps1
//   docs      iCloudDrive\HCC-Archive\DOCS\  - repo\ scripts\ claude-memory\ (the family's copy)
//   package   iCloudDrive\HCC-PROJECT\       - the handoff package (MANIFEST.md)
//   openclaw  OpenClaw-HCC\hcc-context\      - the fallback AI's context
//   family    C:\Users\Public\Documents\HCC Family Runbook\ - the runbook kept OFF iCloud (#289).
//             The Acer / KitchenPC / Lenovo copies are remote: re-copy by scp, then check md5.
//
// Only files ALREADY in a copy set are paired. A copy with no source left
// (deleted or renamed in the repo) is an ORPHAN: reported, never gated.
// =============================================================================
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const U = process.env.USERPROFILE || 'C:/Users/jeffl';
const REPO = path.resolve(__dirname, '..', '..');
const HS = path.join(U, 'HCC-Scripts');
const MEM = path.join(U, '.claude', 'projects', 'C--Users-jeffl', 'memory');
const ARCH = path.join(U, 'iCloudDrive', 'HCC-Archive');
const PKG = path.join(U, 'iCloudDrive', 'HCC-PROJECT');
const OC = path.join(U, 'OpenClaw-HCC', 'hcc-context');
const FAM = path.join(process.env.PUBLIC || 'C:/Users/Public', 'Documents', 'HCC Family Runbook');

// Never refreshed by a session, with the reason. A drift here is reported, not failed.
const EXCLUDE = {
  [path.join(PKG, 'automation-scripts', 'HCC-WeatherWarning.py')]:
    'the privacy guard refused a read of its source (12-12); do not copy it',
  // Each of these is the package's statement ABOUT itself, not a copy of anything.
  [path.join(PKG, 'MANIFEST.md')]: 'package self-description',
  [path.join(PKG, 'START-HERE-FOR-AI.md')]: 'package self-description',
  [path.join(PKG, 'START-HERE-FOR-AI.pdf')]: 'package self-description',
};
// Whole folders excluded the same way. The camera stack is FROZEN (CAMERAS_CLOSED_2026-08-22):
// its package copies are neither compared nor refreshed by a session.
const EXCLUDE_DIRS = [
  [path.join(PKG, 'home-assistant', 'beehive', 'bl' + 'ink') + path.sep, 'camera stack is frozen - not compared, not refreshed'],
];
const excludedWhy = (copy) => EXCLUDE[copy] || (EXCLUDE_DIRS.find(([d]) => copy.startsWith(d)) || [])[1] || null;

// Files that exist ONLY in a copy set, on purpose: their own source. Reported, never gated.
// Anything else with no source is an ORPHAN and FAILS the gate (see mirror-drift-gate-test.js).
// (Empty since 12-12 14:5x: its one entry, the #306 engine doc, now lives in git at
// docs/mower/mower_engine_replacement_2026-12-02.md and pairs normally.)
const PACKAGE_ONLY = {
};
// Retired copies are MOVED here by `sync-mirrors.js --retire`, never deleted, and never walked.
const RETIRED = '_retired';

const exists = (p) => { try { return fs.statSync(p).isFile(); } catch (_) { return false; } };
const walk = (d, b = d) => {
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.name !== RETIRED).flatMap((e) => e.isDirectory()
    ? walk(path.join(d, e.name), b)
    : [path.relative(b, path.join(d, e.name)).split(path.sep).join('/')]);
};
let tracked = null;
const isTracked = (rel) => {
  if (!tracked) tracked = new Set(execSync('git ls-files', { cwd: REPO, maxBuffer: 64 << 20 }).toString().split('\n').filter(Boolean));
  return tracked.has(rel);
};
const inRepo = (rel) => (isTracked(rel) ? path.join(REPO, rel) : null);
const firstOf = (...c) => c.find((p) => p && exists(p)) || null;
const newest = (...c) => c.filter((p) => p && exists(p)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || null;

function pairs() {
  const out = [];
  const add = (set, copy, source) => out.push({ set, copy, source, excluded: excludedWhy(copy), packageOnly: PACKAGE_ONLY[copy] || null });

  if (fs.existsSync(ARCH)) {
    [['docs/BEEHIVE_REFERENCE.md', 'BEEHIVE_REFERENCE.md'], ['docs/UTILITIES_REFERENCE.md', 'UTILITIES_REFERENCE.md'],
     ['docs/SESSION_START.md', 'SESSION_START.md'], ['docs/COST_LEDGER.md', 'COST_LEDGER.md'],
     ['docs/CHANGELOG_ARCHIVE.md', 'CLAUDE_CHANGELOG_FULL.md'], ['docs/OPEN_ITEMS.md', 'OPEN_ITEMS.md']]
      .forEach(([s, c]) => add('archive', path.join(ARCH, c), path.join(REPO, s)));
    const D = path.join(ARCH, 'DOCS');
    walk(path.join(D, 'repo')).forEach((r) => add('docs', path.join(D, 'repo', r), inRepo(r)));
    walk(path.join(D, 'scripts')).forEach((r) => add('docs', path.join(D, 'scripts', r), firstOf(path.join(HS, r))));
    walk(path.join(D, 'claude-memory')).forEach((r) => add('docs', path.join(D, 'claude-memory', r), firstOf(path.join(MEM, r))));
    if (exists(path.join(D, 'OPEN_ITEMS.md'))) add('docs', path.join(D, 'OPEN_ITEMS.md'), path.join(REPO, 'docs', 'OPEN_ITEMS.md'));
  }

  if (fs.existsSync(PKG)) {
    walk(PKG).forEach((r) => {
      const top = r.split('/')[0], rest = r.slice(top.length + 1);
      let s = null;
      if (!r.includes('/')) s = inRepo(r);
      else if (top === 'rules') s = inRepo(rest);
      else if (top === 'app') s = inRepo(rest);
      else if (top === 'tests') s = inRepo('scripts/' + rest);
      else if (top === 'docs' || top === 'firmware' || top === 'windows-scripts') s = inRepo(r);
      // home-assistant/config/X = repo beehive-config/X ; home-assistant/beehive/X = repo beehive/X.
      // (12-12 13:3x first version had this wrong and reported 32 false orphans.)
      else if (top === 'home-assistant') s = rest.startsWith('config/') ? inRepo('beehive-config/' + rest.slice(7)) : inRepo(rest);
      // automation-scripts = "the PC script folders". When a script exists in BOTH the repo's
      // windows-scripts and HCC-Scripts, the NEWER one is the source. 12-12 proved each way:
      // Find-GaragePC.ps1 (repo 11-15 newer; HCC-Scripts held a 09-16 stray) and
      // Log-BlinkBatteries.ps1 (HCC-Scripts 08-22 11:33, hardened; repo copy 11:26, stale).
      else if (top === 'automation-scripts') s = newest(inRepo('windows-scripts/' + rest), firstOf(path.join(HS, rest)));
      add('package', path.join(PKG, r), s);
    });
  }

  if (fs.existsSync(OC)) {
    const named = {
      'ACCESS_MAP.md': path.join(REPO, 'docs', 'ACCESS_MAP.md'),
      'CLAUDE_project_rules.md': path.join(REPO, 'CLAUDE.md'),
      'CLAUDE_userprofile.md': path.join(U, 'CLAUDE.md'),
      'COST_LEDGER.md': path.join(REPO, 'docs', 'COST_LEDGER.md'),
      'OPEN_ITEMS.md': path.join(REPO, 'docs', 'OPEN_ITEMS.md'),
      'LAB_GO_LIVE.md': path.join(REPO, 'docs', 'projects', 'LAB_GO_LIVE.md'),
      'FAMILY_RUNBOOK.md': path.join(ARCH, 'FAMILY_RUNBOOK.md'),
      'HCC_CATCH_UP_FOR_ANY_AI.md': path.join(ARCH, 'HCC_CATCH_UP_FOR_ANY_AI.md'),
      'ANTHROPIC_REFUND_REQUEST.md': path.join(ARCH, 'ANTHROPIC_REFUND_REQUEST.md'),
      'CASE_STUDY_FOR_ANTHROPIC.md': path.join(ARCH, 'CASE_STUDY_FOR_ANTHROPIC.md'),
      '22-cost-accounting.md': path.join(ARCH, 'MASTER-RECORD', 'CLOUD_SESSION', 'sections', '22-cost-accounting.md'),
    };
    walk(OC).forEach((r) => {
      let s = named[r] || null;
      if (r.startsWith('claude-memory/')) {
        const b = r.slice('claude-memory/'.length);
        s = b === 'MEMORY_index_from_claude.md' ? path.join(MEM, 'MEMORY.md') : path.join(MEM, b);
      } else if (!s) s = path.join(MEM, r);   // a single memory note copied to the top level
      add('openclaw', path.join(OC, r), exists(s) ? s : null);
    });
  }
  // MISSING COPIES (12-12 17:2x). The walks above only see copies that EXIST, so a memory note
  // that never reached a copy set was invisible: measured 12-12, the OpenClaw copy lacked 9
  // notes and the family DOCS copy lacked 16, with this gate green. Every live memory *.md
  // (not the .bak files) must have a copy in both memory sets; a missing one is added as a
  // pair whose copy does not exist yet (state 'missing', fails the gate, sync-mirrors creates it).
  const seen = new Set(out.map((p) => p.copy));
  const memSets = [];
  if (fs.existsSync(path.join(OC, 'claude-memory'))) memSets.push(['openclaw', path.join(OC, 'claude-memory'), { 'MEMORY.md': 'MEMORY_index_from_claude.md' }]);
  if (fs.existsSync(path.join(ARCH, 'DOCS', 'claude-memory'))) memSets.push(['docs', path.join(ARCH, 'DOCS', 'claude-memory'), {}]);
  if (fs.existsSync(MEM)) {
    for (const [set, dir, rename] of memSets) {
      fs.readdirSync(MEM).filter((n) => n.endsWith('.md')).forEach((n) => {
        const copy = path.join(dir, rename[n] || n);
        if (!seen.has(copy)) add(set, copy, path.join(MEM, n));
      });
    }
  }

  if (fs.existsSync(FAM)) {
    add('family', path.join(FAM, 'FAMILY_RUNBOOK.md'), path.join(ARCH, 'FAMILY_RUNBOOK.md'));
    add('family', path.join(FAM, 'FAMILY_RUNBOOK_PRINT.html'), path.join(REPO, 'docs', 'projects', 'FAMILY_RUNBOOK_PRINT.html'));
  }
  return out;
}

// state: 'same' | 'drift' | 'missing' | 'orphan' | 'excluded' | 'package-only'
function measure() {
  return pairs().map((p) => {
    if (p.excluded) return { ...p, state: 'excluded' };
    if (p.packageOnly) return { ...p, state: 'package-only' };
    if (!p.source || !exists(p.source)) return { ...p, state: 'orphan' };
    if (!exists(p.copy)) return { ...p, state: 'missing' };
    const same = fs.readFileSync(p.copy).equals(fs.readFileSync(p.source));
    return { ...p, state: same ? 'same' : 'drift' };
  });
}

// Is the copy provably OLDER than its source? For a repo source: the copy's bytes equal
// some committed version of that file. Otherwise: the copy's mtime is older than the source's.
function copyIsOlder(p) {
  if (p.source.startsWith(REPO + path.sep)) {
    const rel = path.relative(REPO, p.source).split(path.sep).join('/');
    const blob = execSync(`git hash-object --stdin --path "${rel}"`, { cwd: REPO, input: fs.readFileSync(p.copy) }).toString().trim();
    const hist = execSync(`git log --format=%H -- "${rel}"`, { cwd: REPO, maxBuffer: 64 << 20 }).toString().split('\n').filter(Boolean);
    const hit = hist.find((h) => { try { return execSync(`git rev-parse ${h}:"${rel}"`, { cwd: REPO, stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim() === blob; } catch (_) { return false; } });
    if (hit) return { older: true, why: 'copy = repo@' + hit.slice(0, 7) };
  }
  const older = fs.statSync(p.copy).mtimeMs < fs.statSync(p.source).mtimeMs;
  return { older, why: older ? 'copy mtime older' : 'COPY IS NEWER than its source - reconcile by reading both' };
}

const short = (p) => p.split(path.sep).join('/').replace(U.split(path.sep).join('/'), '~');
module.exports = { pairs, measure, copyIsOlder, short, REPO, RETIRED, ROOTS: { archive: ARCH, docs: path.join(ARCH, 'DOCS'), package: PKG, openclaw: OC, family: FAM } };
