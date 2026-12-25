// The house map as the Function hands it out (2026-12-23). /docs/house-plan/ is behind the family login, and the
// Function that checks it (functions/docs/house-plan/[[path]].js) cannot read files, so the page and its scripts go
// into one module. Made by:  node scripts/asset-version-gate-test.js --record   (which fails when it is out of date)
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'docs', 'house-plan'), OUT = path.join(DIR, 'served.js');
/** The page, and every script and style it names from its own folder. */
function served() {
  const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n'), html = read('index.html');
  const names = ['index.html', ...new Set([...html.matchAll(/(?:src|href)\s*=\s*"([\w.-]+\.(?:js|css))(?:\?[^"]*)?"/g)].map((m) => m[1]))];
  return '// MADE BY scripts/house-plan-pack.js. Do not edit: change the real files, then\n//   node scripts/asset-version-gate-test.js --record\nexport const FILES = {\n'
    + names.map((f) => JSON.stringify(f) + ': ' + JSON.stringify(read(f)) + ',\n').join('') + '};\n';
}
const upToDate = () => fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') === served();
const write = () => fs.writeFileSync(OUT, served());
module.exports = { served, upToDate, write, OUT };
