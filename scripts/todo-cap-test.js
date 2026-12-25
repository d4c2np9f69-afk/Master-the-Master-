#!/usr/bin/env node
/* todo-cap-test.js — the todo list holds TEN items, and that is enforced, not remembered.
 *
 * Jeff, 2026-11-16 10:17 AM, verbatim:
 *   "From now on agents are not allowed to put items on the todo list unless there are less the
 *    10 items on it! To add a item one has to be taken off, solved, completed, finished."
 *
 * Why a gate: the list reached 28 rows by sessions each adding "just one more" — every one of them
 * reasonable on its own. A rule that lives only in prose loses to that every time.
 *
 * RULES (exit 0 is the only pass):
 *   1. The "MY LIST" section of docs/OPEN_ITEMS.md has at most CAP numbered rows.
 *   2. The heading's "N of 10 slots used" equals the real count (a stale count is a lie the next
 *      session reads first).
 *   3. Every row names an owner (**CLAUDE or **JEFF).
 * Do NOT raise CAP. The cap is the point.
 */
const fs = require('fs');
const path = require('path');
const CAP = 10;
const TODO = path.join(__dirname, '..', 'docs', 'OPEN_ITEMS.md');
if (!fs.existsSync(TODO)) { console.log('todo-cap-test.js: SKIPPED — docs/OPEN_ITEMS.md not found.'); process.exit(0); }

const lines = fs.readFileSync(TODO, 'utf8').split(/\r?\n/);
const start = lines.findIndex(l => /^##\s.*MY LIST/.test(l));
let fails = 0;
const fail = m => { fails++; console.log('  FAIL  ' + m); };
const pass = m => console.log('  PASS  ' + m);

if (start < 0) {
  fail('no "## ... MY LIST" heading in docs/OPEN_ITEMS.md — the gate cannot count what it cannot find');
} else {
  let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  const rows = lines.slice(start + 1, end).filter(l => /^\|[^|]*\*\*#\d+[a-z]?\*\*/.test(l));
  const ids = rows.map(r => (r.match(/\*\*#(\d+[a-z]?)\*\*/) || [])[1]);
  if (rows.length > CAP) fail(`MY LIST has ${rows.length} rows (${ids.join(', ')}) — the cap is ${CAP}. Finish one before adding one.`);
  else pass(`MY LIST has ${rows.length} of ${CAP} rows (${ids.join(', ')})`);

  const m = lines[start].match(/(\d+)\s+of\s+(\d+)\s+slots/i);
  if (!m) fail('MY LIST heading does not state "N of 10 slots used"');
  else if (+m[1] !== rows.length || +m[2] !== CAP) fail(`heading says "${m[1]} of ${m[2]}" but the list really has ${rows.length} of ${CAP}`);
  else pass(`heading count "${m[1]} of ${m[2]}" matches the rows`);

  const noOwner = rows.filter(r => !/\*\*(CLAUDE|JEFF)/.test(r)).map(r => (r.match(/\*\*#(\d+[a-z]?)\*\*/) || [])[1]);
  if (noOwner.length) fail(`rows with no owner: #${noOwner.join(', #')}`);
  else pass('every row names an owner');
}
console.log(fails ? `todo-cap-test.js: ${fails} FAIL` : 'todo-cap-test.js: ALL PASS');
process.exit(fails ? 1 : 0);
