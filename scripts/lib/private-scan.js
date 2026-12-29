// Finds a car's VIN (by its check digit), the weather station's ID and an exact position near home, whatever they
// are called around them. Used by private-ids-test.mjs, lockdown-test.js and project-files-pack.js. find() gives kinds
// and lines, never the value; spans() says where each one sits, so that a copy can blank it out.
'use strict';
const VALUE = {}; '0123456789'.split('').forEach((d) => { VALUE[d] = +d; });
Object.assign(VALUE, { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9 });
const WEIGHT = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
const checkDigit = (s) => { let n = 0; for (let i = 0; i < 17; i++) n += VALUE[s[i]] * WEIGHT[i]; return n % 11 === 10 ? 'X' : String(n % 11); };
const isVin = (s) => /[A-Z]/.test(s) && /\d{4}$/.test(s) && s[8] === checkDigit(s);
// The town, give or take ten miles. Two decimals is a town; three is a street; four is a house.
const inLat = (n) => n > 36.3 && n < 36.65, inLon = (n) => Math.abs(n) > 86.4 && Math.abs(n) < 86.9;
const NEAR = 160;   // characters between the two halves of a position ("lat": .., "lon": ..)
// strict (for the family copy): one half finer than two decimals is enough, when the other half stands next to it.
function spans(text, strict) {   // -> [[kind, from, to]]
  const out = [], add = (kind, m) => out.push([kind, m.index, m.index + m[0].length]);
  for (const m of text.matchAll(/(?<![A-Za-z0-9])[A-HJ-NPR-Z0-9]{17}(?![A-Za-z0-9])/g)) if (isVin(m[0])) add('VIN', m);
  for (const m of text.matchAll(/(?<![A-Za-z0-9])KTN[A-Z]{3,10}\d{1,4}(?![A-Za-z0-9])/gi)) add('station ID', m);
  const fine = (m) => /\.\d{3}/.test(m[0]), nums = [...text.matchAll(/(?<![\d.])-?\d{2}\.\d{2,}/g)].filter((m) => strict || fine(m)), lats = nums.filter((m) => inLat(+m[0])), lons = nums.filter((m) => inLon(+m[0]));
  const near = (m, others) => others.some((o) => Math.abs(o.index - m.index) < NEAR);
  for (const m of lats) if (fine(m) && near(m, lons)) add('position', m);
  for (const m of lons) if (fine(m) && near(m, lats)) add('its other half', m);
  // The coverage grid's form: whole numbers of 0.00001 degree.
  for (const m of text.matchAll(/(?<!\d)(\d{7}),\s*-(\d{7})(?!\d)/g)) if (inLat(m[1] / 1e5) && inLon(m[2] / 1e5)) add('grid cell', m);
  // The station's name leads to the same page as its ID. It has no shape of its own, so it is known by its label.
  for (const m of text.matchAll(/Station Name(?:<\/\w+>\s*<\w+[^>]*>|["'`*|]*\s*[:=|]\s*["'`*]*)([^<>"'`|\n]{4,60})/dgi)) if (!/^\s*(?:Sign in|Log in to see it|REDACTED|Not saved)/.test(m[1])) out.push(['station name', ...m.indices[1]]);
  return out;
}
const find = (text, strict) => spans(text, strict).filter((s) => strict || s[0] !== 'its other half').map((s) => [s[0], text.slice(0, s[1]).split('\n').length]);
module.exports = { find, spans, checkDigit };
