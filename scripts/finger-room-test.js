#!/usr/bin/env node
// EVERY SPOT A FINGER HAS TO HIT IS 44 PX, AND NO TWO SHARE A POINT (2026-12-25). On a phone the emergency and phone-number tiles of the
// dispatch board were 28 to 39 px tall, and a number that opens its chart could be a 16 px strip. No browser: the board's own
// style rules are worked out for each screen, and the page's own fingerBoxes() gets made-up boxes.
//   node scripts/finger-room-test.js [folder holding another index.html]
const fs = require('fs'), path = require('path');
const { takeFrom } = require('./lib/page-functions');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..');
const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').replace(/\r/g, ''), css = html.slice(0, html.indexOf('</style>'));
let fails = 0; const ok = (name, good, got) => { if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + name + (good ? '' : '   ' + JSON.stringify(got))); };
const size = (b) => [b.r - b.l, b.b - b.t].map((n) => Math.round(n * 10) / 10);
const small = (list) => list.filter((b) => b.r - b.l < 43.95 || b.b - b.t < 43.95).map((b) => [b.n].concat(size(b)));
const clash = (list) => { const out = []; list.forEach((a, i) => list.slice(i + 1).forEach((b) => { if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > .1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > .1) out.push(a.n + ' + ' + b.n); })); return out; };

// ---- the board ----
const NAMES = [...html.matchAll(/class="hotspot (\w+)"/g)].map((m) => m[1]);
// the gold frames as they are drawn in the picture, in percent of its height: top and bottom of each row
const DRAWN = { police: [17.3, 32], sewer: [32.7, 46], mayor: [46.8, 63], cityWeb: [63.7, 77.3], emergency: [78.5, 90.9] };
function board(vw, W) {
  const H = W * 1086 / 1448, vars = {}, st = {};
  const read = (text) => { for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((s) => s.trim());
    for (const d of m[2].split(';')) { const k = d.slice(0, d.indexOf(':')).trim(), v = d.slice(d.indexOf(':') + 1).trim();
      sel.forEach((s) => { if (s === '.dispatch-card' && k.startsWith('--')) vars[k] = v; const n = /^\.dispatch-card \.(\w+)$/.exec(s); if (n && NAMES.includes(n[1])) (st[n[1]] = st[n[1]] || {})[k] = v; }); } } };
  for (const line of css.split('\n').filter((l) => l.includes('.dispatch-card'))) { const m = /^\s*@media\(max-width:(\d+)px\)\{(.*)\}\s*$/.exec(line); if (!m) read(line); else if (vw <= +m[1]) read(m[2]); }
  const px = (v, full) => { while (/var\(/.test(v)) v = v.replace(/var\((--\w+)\)/g, (_, k) => '(' + vars[k] + ')'); return Function('return ' + v.replace(/calc/g, '').replace(/([\d.]+)%/g, (_, n) => '(' + n / 100 * full + ')').replace(/px/g, ''))(); };
  return { H, spots: NAMES.map((n) => { const s = st[n], l = px(s.left, W), t = px(s.top, H); return { n, l, t, r: s.right ? W - px(s.right, W) : l + px(s.width, W), b: s.bottom ? H - px(s.bottom, H) : t + px(s.height, H) }; }) };
}
ok('the board has its 13 spots', NAMES.length === 13, NAMES);
for (const [vw, W] of [[360, 330], [375, 345], [390, 360], [430, 400], [450, 420], [451, 421], [820, 790], [1024, 980], [1200, 560], [1536, 730]]) {
  const { H, spots } = board(vw, W), at = 'board on a ' + vw + ' px screen: ';
  ok(at + 'every spot is 44 px both ways', !small(spots).length, small(spots));
  ok(at + 'no two overlap, none leaves the board', !clash(spots).length && spots.every((b) => b.l >= 0 && b.t >= 0 && b.r <= W + .1 && b.b <= H + .1), clash(spots));
  const off = Object.keys(DRAWN).filter((n) => { const b = spots.find((x) => x.n === n), mid = (DRAWN[n][0] + DRAWN[n][1]) / 200 * H; return mid - H * .03 < b.t || mid + H * .03 > b.b; });
  ok(at + 'the middle of each tile, with its phone sign, lies in its own spot', !off.length, off);
}

// ---- the numbers that open a chart ----
let boxes; try { boxes = new Function(takeFrom(DIR)('function fingerBoxes(') + '\nreturn fingerBoxes;')(); } catch (e) { boxes = (l) => l; }
const B = (n, l, t, w, h) => ({ n, l, t, r: l + w, b: t + h }), room = (l, t, w, h) => B('', l, t, w, h);
const run = (links, walls, edge) => boxes(links, walls || [], links.map(() => edge || room(0, 0, 400, 400))).map((b, i) => Object.assign({ n: links[i].n }, b));
let r = run([B('one', 100, 100, 60, 16)]); ok('a low strip grows to 44 px, evenly', !small(r).length && r[0].t === 86 && r[0].b === 130 && r[0].l === 100, r);
r = run([B('black', 200, 60, 150, 18), B('color', 200, 95, 150, 18)]); ok('two rows 17 px apart are both 44 px and do not overlap', !small(r).length && !clash(r).length, r);
r = run([B('a', 100, 100, 30, 18), B('b', 140, 100, 30, 18), B('c', 172, 120, 30, 18)]); ok('three in a corner never overlap, sideways or slanting', !clash(r).length, r);
r = run([B('temp', 100, 100, 60, 30)], [B('button', 100, 135, 60, 44)]); ok('a number stops before the button under it and takes the room above', !small(r).length && r[0].b <= 135, r);
r = run([B('top', 10, 4, 60, 20)], [], room(0, 0, 200, 90)); ok('at the edge of its panel it grows inward', !small(r).length && r[0].t >= 0, r);
r = run([B('big', 10, 10, 90, 60)]); ok('what is big enough stays as it is', r[0].t === 10 && r[0].b === 70 && r[0].l === 10, r);
const grid = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 3; x++) grid.push(B(x + ',' + y, 8 + x * 118, 60 + y * 38, 114, 31));
r = run(grid, [], room(0, 50, 366, 330)); ok('in a tight block every gap is given away and nothing overlaps', !clash(r).length && r.every((b) => b.b - b.t >= 37.9), r.map(size).slice(0, 4));
// ---- the page uses it ----
ok('the grown room is on the page: a clear layer on each number, filled in by fingerRoom()', /\[data-story\]::after\{[^}]*top:var\(--ft/.test(css) && /fingerRoom\(\);/.test(html));
ok('a tire is one button, not only its number', /closest\('[^']*\.car-tire'\)/.test(html));
const seg = /\.fs-seg button\{[^}]*min-height:(\d+)px/.exec(css), more = /\.fs-seg button::after\{[^}]*inset:-(\d+)px 0/.exec(css); ok('24 hours, 7 days, Season: 44 px or more', +seg[1] + 2 * (more ? +more[1] : 0) >= 44, seg[1]);
console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS'); process.exit(fails ? 1 : 0);
