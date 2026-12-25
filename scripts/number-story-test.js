#!/usr/bin/env node
// number-story-test.js - every number that opens its history exists on the page and has a history to open. (2026-12-24)
// Usage: node scripts/number-story-test.js [--root <dir>]
'use strict';
const fs = require('fs'), path = require('path'), i = process.argv.indexOf('--root');
const html = fs.readFileSync(path.join(i > 0 ? process.argv[i + 1] : path.join(__dirname, '..'), 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => { const x = html.indexOf(a), y = html.indexOf(b, x); if (x < 0 || y < 0) { console.log('  FAIL cannot find ' + a); process.exit(1); } return html.slice(x, y); };
const { FS, FS_R, FS_CELLS } = new Function(cut('var FS_W = ', 'function fpStory(') + cut('var FS_CELLS = ', 'function fsWire(') + 'return {FS:FS,FS_R:FS_R,FS_CELLS:FS_CELLS};')();
let bad = 0; const check = (n, list) => { console.log((list.length ? '  FAIL ' : '  ok   ') + n + (list.length ? '  -> ' + list.join(', ') : '')); if (list.length) bad++; };
const ids = Object.keys(FS_CELLS);
check('every one of the ' + ids.length + ' numbers is on the page, once', ids.filter((id) => html.split('id="' + id + '"').length !== 2));
check('every one names a history and a range that exist', ids.filter((id) => { const k = FS_CELLS[id].split(','); return !FS[k[0]] || (k[1] && !FS_R[k[1]]); }));
check('every history has a title, a source, a unit and sane limits', Object.keys(FS).filter((k) => { const m = FS[k]; return !m.t || !/^\w+[.:]\w+$/.test(m.id) || typeof m.u !== 'string' || !(m.ok[0] < m.ok[1]); }));
check('the front page, thermostat, utilities, ink and car are among them', ['fdTemp', 'tsCur', 'util-water-month', 'util-gas-month', 'util-elec-month', 'inkBlack', 'carFuel', 'carTireRR'].filter((id) => !FS_CELLS[id]));
console.log(bad ? 'number-story-test: ' + bad + ' FAILED' : 'number-story-test: all passed'); process.exit(bad ? 1 : 0);
