#!/usr/bin/env node
// ipad-front-rows-test.js - the front page on an iPad is short, and nothing that needs you is out of sight. (2026-12-25)
//
// Lights, vacuum, clock, ink and Guardian are one row each there, the way they are on a phone, and open in the sheet.
//   what shows     worked out from the page's own style rules at each width; phone and TV as they were
//   the rows       the page's own code, with made-up banners: the whole line, in color when something is wrong
//   one touch      the page's own homeJump: these five come in the sheet, the rest still scroll
// Plain node, no browser. How tall the page really is, is measured in front-door-test.js.
// Usage: node scripts/ipad-front-rows-test.js [--root <dir>]
'use strict';
process.exitCode = 1;
const fs = require('fs'), path = require('path'), vm = require('vm');
const { takeFrom } = require('./lib/page-functions');
const at = process.argv.indexOf('--root'), ROOT = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r/g, '');
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (got === undefined ? '' : '  -> ' + JSON.stringify(got).slice(0, 300))); } };

// ---- the style rules that hold at one width
const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
function rulesAt(width, text = css, out = []) {
  for (let i = 0; ;) {
    const a = text.indexOf('{', i); if (a < 0) return out;
    let n = 1, b = a + 1; for (; n && b < text.length; b++) n += text[b] === '{' ? 1 : text[b] === '}' ? -1 : 0;
    const head = text.slice(i, a).split(';').pop().trim(), body = text.slice(a + 1, b - 1); i = b;
    if (/^@media/.test(head)) {
      const w = [...head.matchAll(/(min|max)-width:\s*(\d+)px/g)];
      if (!/print|prefers|orientation|height|hover|pointer|,/.test(head) && w.every((m) => (m[1] === 'min' ? width >= +m[2] : width <= +m[2]))) rulesAt(width, body, out);
    } else if (head[0] !== '@') head.split(',').forEach((sel) => out.push({ sel: sel.trim(), body, order: out.length }));
  }
}
// an element is a list from itself up to the section: { id, cls }
const one = (part, e) => part.replace(/:not\(([^)]*)\)/g, (x, no) => (one(no, e) ? '#NEVER' : '')).match(/[#.]?[\w-]+|\S/g).every((p) => (p[0] === '#' ? e.id === p.slice(1) : p[0] === '.' ? e.cls.includes(p.slice(1)) : false)) ;
function fits(sel, chain) {
  if (/[\[>+~*]|:(?!not)/.test(sel)) return false;
  const parts = sel.split(/\s+/); const own = parts.pop().replace(/^$/, '#NEVER');
  const bare = (p, e) => { const no = [...p.matchAll(/:not\(([^)]*)\)/g)].map((m) => m[1]), yes = p.replace(/:not\([^)]*\)/g, ''); return (yes === '' || one(yes, e)) && !no.some((n) => one(n, e)); };
  if (!bare(own, chain[0])) return false;
  let k = 1; for (const p of parts.reverse()) { while (k < chain.length && !bare(p, chain[k])) k++; if (k++ >= chain.length) return false; }
  return true;
}
const weight = (sel) => (sel.match(/#/g) || []).length * 100 + (sel.match(/\./g) || []).length;
function value(rules, chain, prop) {
  let best = null;
  for (const r of rules) {
    if (!r.body.includes(prop) || !fits(r.sel, chain)) continue;
    for (const d of r.body.split(';')) {
      const m = new RegExp('^\\s*' + prop + '\\s*:\\s*(.*?)\\s*(!important)?\\s*$').exec(d); if (!m) continue;
      const w = (m[2] ? 1e6 : 0) + weight(r.sel);
      if (!best || w >= best.w) best = { w, v: m[1] };
    }
  }
  return best && best.v;
}
const tag = (id) => { const m = new RegExp('<[^>]*\\bid="' + id + '"[^>]*>').exec(html); return { id, cls: ((/class="([^"]*)"/.exec(m[0]) || [])[1] || '').split(/\s+/) }; };
const home = { id: 'section-home', cls: ['hcc-section', 'active'] };
const rows = [...html.matchAll(/<button[^>]*class="(fd-row[^"]*)"[^>]*data-card="(\w+)"[^>]*>/g)].map((m) => ({ cls: m[1].split(' '), card: m[2], tag: m[0] }));
const FIVE = ['lightsCard', 'vacuumCard', 'clockCard', 'inkCard', 'guardianCard'];
const STAY = ['smokeCard', 'doorsCard', 'tstatCard', 'acCard', 'gfanCard', 'luxCard', 'utilWater', 'utilGas', 'utilElectric', 'garageCard', 'mailCard'];
const nav = tag('fdRows'), away = (r, chain) => value(r, chain, 'display') === 'none';
const col = html.lastIndexOf('<div class="tv-col', html.indexOf('id="fdRows"')) > html.indexOf('id="jumpRow"') ? { id: '', cls: ['tv-col', 'fd-col'] } : { id: '', cls: [] };
const shownRows = (r) => (away(r, [nav, col, home]) ? [] : rows.filter((b) => !away(r, [{ id: '', cls: b.cls }, nav, col, home])).map((b) => b.card));
const words = (r, cls) => { const b = rows.find((x) => x.card === 'guardianCard'); return !away(r, [{ id: '', cls: [cls] }, { id: '', cls: b.cls }, nav, col, home]); };

console.log('\nwhat shows at each width');
for (const width of [768, 820, 1024, 1180, 1199]) {
  const r = rulesAt(width), put = [...FIVE, ...STAY].filter((id) => away(r, [tag(id), home]));
  check(`iPad ${width}: the five are off the page`, FIVE.every((id) => put.includes(id)), put);
  check(`iPad ${width}: smoke, doors, thermostat, garage, meters, mail and the air conditioner stay`, !STAY.some((id) => put.includes(id)), put);
  check(`iPad ${width}: each of the five has its row, and only they`, shownRows(r).sort().join() === [...FIVE].sort().join(), shownRows(r));
  check(`iPad ${width}: a row says the whole line, and wraps instead of cutting it off`, words(r, 'fd-row-all') && !words(r, 'fd-row-now') && !value(r, [{ id: '', cls: ['fd-row-all'] }, nav, home], 'white-space'));
  check(`iPad ${width}: a row is 54 px high for a finger`, /^54px$/.test(value(r, [{ id: '', cls: ['fd-row', 'fd-pad'] }, nav, home], 'min-height') || ''));
  check(`iPad ${width}: bad and careful have their colors`, ['bad', 'warn'].every((c) => value(r, [{ id: '', cls: ['fd-row-all', c] }, nav, home], 'color') === 'var(--' + c + ')'));
}
for (const width of [320, 390, 767]) {
  const r = rulesAt(width);
  check(`phone ${width}: as it was, all cards put away and all nine rows, with the short words`, [...FIVE, ...STAY].every((id) => away(r, [tag(id), home])) && shownRows(r).length === 9 && words(r, 'fd-row-now') && !words(r, 'fd-row-all'), shownRows(r));
}
for (const width of [1200, 1536]) {
  const r = rulesAt(width);
  check(`TV ${width}: as it was, every card on the page and no rows`, ![...FIVE, ...STAY].some((id) => away(r, [tag(id), home])) && !shownRows(r).length);
}
check('the rows still come before the dispatch board on a phone', html.indexOf('id="fdRows"') < html.indexOf('<section class="dispatch-card"'));
check('on paper the five are printed', /@media print\{[^\n]*#section-home \.tuck:not\(\[style\*="none"\]\)\{display:block !important\}/.test(html) && FIVE.every((id) => tag(id).cls.includes('tuck')));

console.log('\nthe words in a row');
const take = takeFrom(ROOT);
const get = (name) => { try { return take(name); } catch (e) { return ''; } };
function page(put, live) {
  const els = {}, el = (id) => (els[id] = els[id] || { id, className: '', textContent: '', childNodes: [], style: {}, previousElementSibling: { textContent: '' }, querySelector: () => null, getAttribute: () => null });
  Object.entries(put).forEach(([id, [cls, ...text]]) => { const e = el(id); e.className = cls; e.childNodes = text.map((t) => ({ textContent: t })); e.textContent = text.join(''); });
  Object.entries(live || {}).forEach(([id, t]) => { el(id).querySelector = (q) => (q === '.irr-conn' ? { textContent: t } : null); });
  const made = rows.map((r) => { const kids = [], now = { className: 'fd-row-now', textContent: '' }; return { card: r.card, now, kids, getAttribute: (a) => (new RegExp(' ' + a + '="([^"]*)"').exec(r.tag) || [])[1] || null, querySelector: () => now, appendChild: (k) => kids.push(k) }; });
  const w = { MutationObserver: class { observe() {} }, document: { getElementById: el, createElement: () => ({ className: '', textContent: '' }), querySelectorAll: () => made } };
  vm.createContext(w); vm.runInContext([get('function fdWords('), get('function fdLine('), get('(function fdRows()')].join('\n'), w);
  return (card) => { const b = made.find((x) => x.card === card), a = b.kids[0]; return { all: a ? a.textContent : '', cls: a ? a.className : '', now: b.now.textContent, nowCls: b.now.className }; };
}
const BAD = /\bbad\b/, WARN = /\bwarn\b/;
let row = page({ guardianBanner: ['wx-banner wx-no', '\ud83d\uded1 ALERT \u2014 Smoke: Test Hall'], vacBanner: ['wx-banner wx-no', '\u26a0\ufe0f OFFLINE \u2014 Robot is not reporting.', '', 'Last real report: docked on Jun 1'],
  clockBanner: ['wx-banner wx-caution', '\u26a0\ufe0f Clock switch not reporting to Beehive (unavailable)'], lightsBanner: ['wx-banner wx-go', '\ud83d\udca1 2 of 9 on'], inkBlack: ['sv s-warn', '15% \u2014 low'], inkColor: ['sv s-ok', '80%'] },
  { lightsCard: '\u26a0 3 not reporting', clockCard: '\u26a0 1 not reporting', vacuumCard: '\u26a0 1 not reporting', guardianCard: '\u25cf LIVE' });
let g = row('guardianCard'); check('an alarm stands in the Guardian row, in red', g.all === 'ALERT \u2014 Smoke: Test Hall' && BAD.test(g.cls), g);
g = row('vacuumCard'); check('the vacuum is lost: the first words, in red; the rest is on its card', g.all === 'OFFLINE \u2014 Robot is not reporting' && BAD.test(g.cls), g);
g = row('clockCard'); check('the clock switch is quiet: said once, in its color', g.all === 'Clock switch not reporting to Beehive (unavailable)' && WARN.test(g.cls), g);
g = row('lightsCard'); check('three lamps are quiet: the row says so too', g.all === '2 of 9 on, 3 not reporting' && WARN.test(g.cls), g);
g = row('inkCard'); check('ink that is low says low', g.all === 'Black 15% \u2014 low, color 80%' && WARN.test(g.cls), g);
check('the phone keeps its short words', row('vacuumCard').now === 'OFFLINE' && row('lightsCard').now === '2 of 9 on' && row('inkCard').now === 'Black 15%, color 80%', [row('vacuumCard'), row('inkCard')]);
row = page({ guardianBanner: ['wx-banner wx-go', '\ud83d\udee1\ufe0f PROTECTED'], lightsBanner: ['wx-banner wx-load', '\ud83d\udca1 The house is not answering'], vacBanner: ['wx-banner wx-load', '\ud83c\udfe0 Docked'] }, { lightsCard: '\u25cf OFFLINE', vacuumCard: '\u25cf LIVE', guardianCard: '\u25cf LIVE' });
g = row('guardianCard'); check('all is well: said without a color', g.all === 'PROTECTED' && !BAD.test(g.cls) && !WARN.test(g.cls), g);
g = row('lightsCard'); check('no answer is said, not left empty', g.all === 'The house is not answering' && BAD.test(g.cls), g);
g = row('vacuumCard'); check('a docked vacuum has no color', g.all === 'Docked' && !BAD.test(g.cls) && !WARN.test(g.cls), g);

console.log('\none touch');
function jump(width, id, hidden) {
  const did = [], r = rulesAt(width), els = {};
  const el = (i) => els[i] || (els[i] = (() => { const t = tag(i), none = (hidden || []).includes(i), off = none || away(r, [t, home]); return { id: i, style: { display: none ? 'none' : '' }, offsetParent: off ? null : {}, classList: { contains: (c) => t.cls.includes(c) } }; })());
  const w = { document: { getElementById: el }, getHaToken: () => 'x', setTimeout: (f) => f(), hccScroll: (i) => did.push('scroll ' + i), sheetOpen: (i) => did.push('sheet ' + i), hccSection() {} };
  w.window = w; w.matchMedia = (q) => ({ matches: [...q.matchAll(/(min|max)-width:\s*(\d+)px/g)].every((m) => (m[1] === 'min' ? width >= +m[2] : width <= +m[2])) });
  vm.createContext(w); vm.runInContext(take('function homeJump('), w); w.homeJump(id); return did.join();
}
for (const width of [820, 1024]) {
  check(`iPad ${width}: each of the five opens in the sheet`, FIVE.every((id) => jump(width, id) === 'sheet ' + id), FIVE.map((id) => jump(width, id)));
  check(`iPad ${width}: the others are still scrolled to`, STAY.concat('utilHdr').every((id) => jump(width, id) === 'scroll ' + id), STAY.map((id) => jump(width, id)));
  check(`iPad ${width}: a card that is not there brings Guardian`, jump(width, 'garageCard', ['garageCard']) === 'sheet guardianCard' && jump(width, 'vacuumCard', ['vacuumCard']) === 'sheet guardianCard', jump(width, 'garageCard', ['garageCard']));
}
check('phone: everything in the sheet, as before', FIVE.concat(STAY).every((id) => jump(390, id) === 'sheet ' + id));
check('TV: everything scrolled to, as before', FIVE.concat(STAY).every((id) => jump(1536, id) === 'scroll ' + id));

console.log(`\n${pass} ok, ${fail} failed`); process.exitCode = fail ? 1 : 0;
