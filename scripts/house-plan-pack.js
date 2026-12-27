// The house map as the Function hands it out (2026-12-23). /docs/house-plan/ is behind the family login, and the
// Function that checks it (functions/docs/house-plan/[[path]].js) cannot read files, so the page and its scripts go
// into one module. Made by:  node scripts/asset-version-gate-test.js --record   (which fails when it is out of date)
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'docs', 'house-plan'), OUT = path.join(DIR, 'served.js');
// The rule for what needs you is written once, in the app's own index.html. The house plan can be opened without the app,
// so it carries the same lines as plan-needs.js, taken from there function by function and never edited by hand.
const NEEDS = ['MOWER_OUT_OF_SERVICE', 'INV_SERVER', 'IRR_WINTERIZED'], RULE = ['houseNeeds', 'irrTimer', 'irrOffState', 'irrWinterized', 'irrDay', 'houseTime', 'houseInside', 'hccQuietThings', 'hccNormallyUnknown', 'hccNoData', 'hccMeter', 'hccElectric', 'houseParts', 'alertSeverityClass', 'nwsFact', 'hccDoorSensors', 'hccDoorIsOpen',
  'garageIsOverheadDoor', 'garagePickOne', 'garagePick', 'garageOpenerId', 'garagePositionId', 'garageSensorIsOpen', 'hccSmokeDetectors', 'hccSmokeBase', 'hccSmokeSib', 'hccSmokeGone', 'hccSmokeFaults',
  'houseAt', 'escHtml', 'fpHour'];   // these three and houseParts: what js/week.js needs from the page it runs in
const NEEDS_FILE = path.join(DIR, 'plan-needs.js');
function needs() {
  const { takeFrom } = require('./lib/page-functions'), take = takeFrom(path.join(__dirname, '..'));
  return '// MADE from index.html by scripts/house-plan-pack.js: what needs you, and what is worth a look. Do not edit: change houseNeeds() in\n// index.html, then  node scripts/asset-version-gate-test.js --record\n(function () {\n'
    + NEEDS.map((n) => take('var ' + n + ' ')).concat(RULE.map((n) => take('function ' + n + '('))).join('\n') + '\nwindow.hccNeeds = { ask: houseNeeds, inside: houseInside, timer: irrTimer, garage: garagePick, mowerOut: !!MOWER_OUT_OF_SERVICE };\nObject.assign(window, { houseParts: houseParts, houseAt: houseAt, escHtml: escHtml, fpHour: fpHour });\n})();\n';
}
const needsFresh = () => fs.existsSync(NEEDS_FILE) && fs.readFileSync(NEEDS_FILE, 'utf8').replace(/\r\n/g, '\n') === needs();
const writeNeeds = () => fs.writeFileSync(NEEDS_FILE, needs());
/** The page, and every script and style it names from its own folder. */
function served() {
  const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n'), html = read('index.html');
  const names = ['index.html', ...new Set([...html.matchAll(/(?:src|href)\s*=\s*"([\w.-]+\.(?:js|css))(?:\?[^"]*)?"/g)].map((m) => m[1]))];
  return '// MADE BY scripts/house-plan-pack.js. Do not edit: change the real files, then\n//   node scripts/asset-version-gate-test.js --record\nexport const FILES = {\n'
    + names.map((f) => JSON.stringify(f) + ': ' + JSON.stringify(read(f)) + ',\n').join('') + '};\n';
}
const upToDate = () => fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') === served();
const write = () => fs.writeFileSync(OUT, served());
module.exports = { needs, needsFresh, writeNeeds, served, upToDate, write, OUT };
