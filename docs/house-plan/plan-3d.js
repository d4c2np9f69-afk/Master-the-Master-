/* THE HOUSE AS A MODEL (2026-12-23). The same plan (plan-data.js) and the same live readings (plan-live.js), drawn
   as a small model you can turn: a room glows when its lamp is on, a door that opens, opens, a wet sensor turns its
   room blue, and tapping a room lists everything in it. The blueprint stays, one tap away (the switch in the header).

   Rules it keeps:
   - It only draws what is known. A door has a leaf only if it has a sensor; a room glows only if Home Assistant says
     its lamp is on. What does not answer is drawn gray and says "not answering", never "closed" or "off".
   - Read-only, and no calls of its own: hccLive polls, this draws.
   - It draws when something changed or somebody turns it, then stands still. No endless animation (the wall screens
     are slow machines, see "HOLD STILL" in index.html). While it shows, the blueprint is not drawn at all.
   - No WebGL on the device: the blueprint opens as before and the switch is not offered. */
(function () {
  'use strict';
  const P = window.PLAN, stage = document.querySelector('.stage'), body = document.body, KEY = 'hccPlanView';
  if (!P || !stage) return;
  const make = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
  const cv = make('canvas', 'h3-cv', stage), gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { cv.remove(); return; }

  /* ---------- 1. Rooms: which part of the plan belongs to which place ---------- */
  // Strips and closets belong to the room they open into. Two devices stand on a line between two rooms.
  const PART_OF = { mwc: 'mbath', mvest: 'mbath', egap1: 'gbath', egap2: 'office', fclo: 'office', fp: 'living' }, PUT = { 94: 'master', 35: 'office' };
  const NAMES = { garage: 'Garage', master: 'Master bedroom', mbath: 'Master bath', jclo: 'Jeff’s closet', aclo: 'Angela’s closet', laundry: 'Laundry', foyer: 'Foyer',
    porch: 'Porch', guest: 'Guest bedroom', gbath: 'Guest bath', kitchen: 'Kitchen', hall: 'Hallway', living: 'Living room', office: 'Office', out: 'Outside' };
  const ORDER = ['kitchen', 'living', 'master', 'garage', 'hall', 'office', 'guest', 'gbath', 'mbath', 'laundry', 'foyer', 'porch', 'out'];
  const polyOf = (r) => r.poly || [[r.rect[0], r.rect[1]], [r.rect[0] + r.rect[2], r.rect[1]], [r.rect[0] + r.rect[2], r.rect[1] + r.rect[3]], [r.rect[0], r.rect[1] + r.rect[3]]];
  const within = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const placeAt = (x, y) => { for (let i = P.rooms.length - 1; i >= 0; i--) { const r = P.rooms[i]; if (within(x, y, polyOf(r))) return PART_OF[r.id] || r.id; } return within(x, y, P.outline) ? 'garage' : 'out'; };
  const room = (id) => P.rooms.find((r) => r.id === id);
  const devs = () => { const d = (window.hccPlan && window.hccPlan.devices) || {}, out = Object.keys(d).map((n) => d[n]).filter((x) => x && !x.removed && x.x != null); return out.length ? out : P.devices; };
  const inPlace = (id) => devs().filter((d) => (PUT[d.n] || placeAt(d.x, d.y)) === id);

  /* ---------- 2. Walls: every room edge once, with the doorways cut out ---------- */
  const TOP = 4.5, HALF = 3.5, GROUND = -0.7, ext = [], inn = [];
  const same = (a, b) => Math.abs(a - b) < 0.12;
  const edge = (a, b) => same(a[0], b[0]) ? { v: true, c: a[0], a: Math.min(a[1], b[1]), b: Math.max(a[1], b[1]) } : { v: false, c: a[1], a: Math.min(a[0], b[0]), b: Math.max(a[0], b[0]) };
  const seg = (s) => edge([s[0], s[1]], [s[2], s[3]]);
  const cut = (list, o) => list.reduce((out, w) => {
    if (w.v !== o.v || Math.abs(w.c - o.c) > (o.near || 0.12) || o.b <= w.a || o.a >= w.b) return out.concat([w]);
    if (o.a > w.a + 0.05) out.push(Object.assign({}, w, { b: o.a }));
    if (o.b < w.b - 0.05) out.push(Object.assign({}, w, { a: o.b }));
    return out; }, []);
  P.outline.forEach((p, i) => ext.push(edge(p, P.outline[(i + 1) % P.outline.length])));
  P.rooms.forEach((r) => { if (/^(garage|porch|egap1|egap2|fp)$/.test(r.id)) return;
    polyOf(r).forEach((p, i, a) => { let w = [edge(p, a[(i + 1) % a.length])]; ext.concat(inn).forEach((o) => { w = cut(w, o); }); w.forEach((x) => { if (x.b - x.a > 0.3) inn.push(x); }); }); });
  // Open edges of the plan: foyer to hallway, hallway to living room, and kitchen to living room, where the half wall stands.
  const f = room('foyer').rect, k = P.halfWalls[0].seg, lv = room('living').rect;
  const openEdges = P.dashedWalls.map((d) => seg(d.seg)).concat([{ v: false, c: f[1] + f[3], a: f[0], b: f[0] + f[2] }, { v: true, c: k[0], a: k[1], b: k[3] }, { v: true, c: lv[0], a: k[1], b: k[3] }, { v: false, c: k[1], a: lv[0], b: k[0] }]);
  const gaps = P.doors.map((d) => Object.assign(seg(d.gap), { near: 0.9, id: d.id })), big = P.bigDoors.map((d) => Object.assign(seg(d.seg), { id: d.id })), wins = P.windows.map((w) => seg(w.seg));
  let walls = inn; openEdges.concat(gaps).forEach((o) => { walls = cut(walls, o); });
  let outer = ext; gaps.concat(big, wins).forEach((o) => { outer = cut(outer, o); });
  const all = walls.concat(outer, wins), onOutline = (g) => ext.some((e) => e.v === g.v && Math.abs(e.c - g.c) <= 0.9);
  const solid = all.concat(gaps.filter(onOutline), big);   // what lamp light does not pass

  /* ---------- 3. The model: boxes with a color and a surface ---------- */
  const PLAIN = 0, WOOD = 1, TILE = 2, CARPET = 3, CONCRETE = 4, BRICK = 5, GRASS = 6, BOARDS = 7, GLOW = 8, GLASS = 9, TINT = 10, MARBLE = 11, LEATHER = 12, SPECK = 13, PATTERN = 14, STEEL = 15, STONE = 16, LEAF = 17;
  const rgb = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));
  let buf = [], feet = [];
  const quad = (a, b, c, d, n, col, mat) => { [a, b, c, a, c, d].forEach((p) => buf.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], mat)); };
  // A box from (x0,y0,z0) to (x1,y1,z1): y is up, z is the plan's y (toward the back of the house).
  function box(x0, y0, z0, x1, y1, z1, color, mat, o) {
    o = o || {}; mat = mat || PLAIN; const col = rgb(color), c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0), at = o.at || [0, 0];
    const t = (x, y, z) => { const dx = x - at[0], dz = z - at[1]; return [at[0] + dx * c - dz * s, y, at[1] + dx * s + dz * c]; };
    const side = (a, b, nx, nz) => { const brick = o.out && o.out([nx, nz]); quad(t(a[0], y0, a[1]), t(b[0], y0, b[1]), t(b[0], y1, b[1]), t(a[0], y1, a[1]), [nx * c - nz * s, 0, nx * s + nz * c], brick ? rgb('#a5634c') : col, brick ? BRICK : mat); };
    quad(t(x0, y1, z0), t(x1, y1, z0), t(x1, y1, z1), t(x0, y1, z1), [0, 1, 0], o.top ? rgb(o.top) : col, o.topMat == null ? mat : o.topMat);
    side([x0, z0], [x1, z0], 0, -1); side([x0, z1], [x1, z1], 0, 1); side([x0, z0], [x0, z1], -1, 0); side([x1, z0], [x1, z1], 1, 0);
  }
  const rbox = (r, y0, y1, col, mat, o) => box(r[0], y0, r[1], r[0] + r[2], y1, r[1] + r[3], col, mat, o);
  function flat(p, y, color, mat) {   // a floor: the plan's shapes are made of right angles, so cut them into rectangles
    const line = (i) => p.map((q) => q[i]).filter((v, n, a) => a.indexOf(v) === n).sort((a, b) => a - b), xs = line(0), zs = line(1), col = rgb(color);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) if (within((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2, p)) quad([xs[i], y, zs[j]], [xs[i + 1], y, zs[j]], [xs[i + 1], y, zs[j + 1]], [xs[i], y, zs[j + 1]], [0, 1, 0], col, mat);
  }
  function tube(x, z, r, y0, y1, color, mat) {
    const col = rgb(color), n = 20, at = (i, y) => [x + r * Math.cos(i / n * 6.2832), y, z + r * Math.sin(i / n * 6.2832)];
    for (let i = 0; i < n; i++) { const m = (i + .5) / n * 6.2832; quad(at(i, y0), at(i + 1, y0), at(i + 1, y1), at(i, y1), [Math.cos(m), 0, Math.sin(m)], col, mat || PLAIN); quad([x, y1, z], at(i, y1), at(i + 1, y1), [x, y1, z], [0, 1, 0], col, mat || PLAIN); }
  }
  const slab = (w, t, y0, y1, col, mat, o) => (w.v ? box(w.c - t, y0, w.a - t, w.c + t, y1, w.b + t, col, mat, o) : box(w.a - t, y0, w.c - t, w.b + t, y1, w.c + t, col, mat, o));
  // The colors of the rooms, from Jeff's photos of 24 Dec 2026. A room without a photo keeps the plain cream.
  const CREAM = '#e9e2d6', PAINT = { master: '#c2ab80', living: '#bdb498', hall: '#bdb498', foyer: '#bdb498', kitchen: '#c9ccc8', mbath: '#d3cab4', laundry: '#e4e0d4', office: '#55666f', guest: '#7b7062' };
  const BLACKRED = [[-9, 2.3, '#1f2022'], [2.3, 3.2, '#b9bcbc'], [3.2, 3.75, '#a81f24'], [3.75, 9, '#b9bcbc']];   // the garage: black below, gray above, one red stripe
  const bands = (place, w, side) => (place === 'garage' ? BLACKRED : [[-9, 9, place === 'mbath' && !w.v && side > 0 && same(w.c, 11) ? '#43372c' : PAINT[place] || CREAM]]);
  // A wall: each long face in the color of the room it looks into, cut where the room behind it changes, with a white baseboard.
  function wall(w, y0, y1, o) {
    o = o || {}; const t = o.t || .2, out = o.out || (() => false), look2 = (u, d) => (w.v ? placeAt(w.c + d * .65, u) : placeAt(u, w.c + d * .65)), n = Math.max(1, Math.round((w.b - w.a) / .25)), at = (i) => w.a + (w.b - w.a) * i / n, white = rgb('#f6f3ec');
    const p3 = (u, y, c) => (w.v ? [c, y, u] : [u, y, c]), face = (a, b, lo, hi, d, off, col, mat) => { if (hi > lo) quad(p3(a, lo, w.c + d * off), p3(b, lo, w.c + d * off), p3(b, hi, w.c + d * off), p3(a, hi, w.c + d * off), w.v ? [d, 0, 0] : [0, 0, d], col, mat); };
    [-1, 1].forEach((d) => { if (out(w.v ? [d, 0] : [0, d])) return face(w.a - t, w.b + t, y0, y1, d, t, rgb('#a5634c'), BRICK);
      let from = 0, was = null; for (let i = 0; i <= n; i++) { const r = i < n ? look2((at(i) + at(i + 1)) / 2, d) : null; if (i && r !== was) { const a = from ? at(from) : w.a - t, b = i === n ? w.b + t : at(i), low = Math.max(0, y0);
        (o.paint ? [[-9, 9, o.paint]] : bands(was, w, d)).forEach((k) => face(a, b, Math.max(y0, k[0]), Math.min(y1, k[1]), d, t, rgb(k[2]), PLAIN)); if (low < .2 && !/^(garage|out|porch)$/.test(was)) { face(a, b, 0, .36, d, t + .05, white, PLAIN); quad(p3(a, .36, w.c + d * t), p3(b, .36, w.c + d * t), p3(b, .36, w.c + d * (t + .05)), p3(a, .36, w.c + d * (t + .05)), [0, 1, 0], white, PLAIN); } from = i; } was = r; } });
    [[w.a - t, -1], [w.b + t, 1]].forEach((e) => { const brick = out(w.v ? [0, e[1]] : [e[1], 0]); quad(p3(e[0], y0, w.c - t), p3(e[0], y0, w.c + t), p3(e[0], y1, w.c + t), p3(e[0], y1, w.c - t), w.v ? [0, 0, e[1]] : [e[1], 0, 0], brick ? rgb('#a5634c') : white, brick ? BRICK : PLAIN); });
    quad(p3(w.a - t, y1, w.c - t), p3(w.b + t, y1, w.c - t), p3(w.b + t, y1, w.c + t), p3(w.a - t, y1, w.c + t), [0, 1, 0], rgb('#fbf7ef'), PLAIN);
  }
  // Which faces of an outside wall are brick: the long face toward the yard, and an end that stands on a corner of the house.
  const outward = (w) => { const away = (u, c) => !(w.v ? within(c, u, P.outline) : within(u, c, P.outline)), m = (w.a + w.b) / 2;
    return (n) => { const over = w.v ? n[0] : n[1], on = w.v ? n[1] : n[0], u = on > 0 ? w.b + .6 : w.a - .6; return over ? away(m, w.c + over) : away(u, w.c - .5) && away(u, w.c + .5); }; };

  function house() {
    buf = [];
    quad([-30, GROUND, -36], [85, GROUND, -36], [85, GROUND, 72], [-30, GROUND, 72], [0, 1, 0], rgb('#4f7d45'), GRASS);
    P.yard.forEach((y) => { const r = y.rect;
      if (y.kind === 'street') quad([-30, GROUND + .04, -36], [85, GROUND + .04, -36], [85, GROUND + .04, y.seg[1] - .2], [-30, GROUND + .04, y.seg[1] - .2], [0, 1, 0], rgb('#4b4f54'), CONCRETE);
      if (y.kind === 'drive') flat(y.poly.map((q) => [q[0], Math.max(q[1], -8.2)]), GROUND + .06, '#b9b7b0', CONCRETE);
      if (y.kind === 'walk') flat(y.poly, GROUND + .05, '#c4c1b8', CONCRETE);
      if (y.kind === 'deck') { const xs = y.poly.map((q) => q[0]), zs = y.poly.map((q) => q[1]); box(Math.min(...xs), GROUND, Math.min(...zs), Math.max(...xs), -.06, Math.max(...zs), '#8a5f3f', PLAIN, { top: '#a87850', topMat: BOARDS }); }
      if (y.kind === 'steps') { const back = r[1] > 20; for (let i = 0; i < 3; i++) box(r[0], GROUND, r[1] + r[3] * i / 3, r[0] + r[2], back ? -.2 - i * .16 : -.5 + i * .16, r[1] + r[3] * (i + 1) / 3, back ? '#94683f' : '#bdb9b0', back ? BOARDS : CONCRETE); }
      if (y.kind === 'firepit') { tube(y.at[0], y.at[1], y.r, GROUND, GROUND + 1.1, '#8d8478', CONCRETE); tube(y.at[0], y.at[1], y.r * .7, GROUND + 1.1, GROUND + 1.12, '#2a2521'); }
      if (y.kind === 'box') { const ac = /A\/C/.test(y.label); rbox(ac ? [r[0] + .6, r[1] + .3, 3.2, 3.4] : [r[0], r[1], r[2] * .45, r[3] * .6], GROUND, ac ? 2.6 : .5, ac ? '#c9ccca' : '#4d6b58', PLAIN, { top: ac ? '#8f9694' : '#5d7d69' }); if (ac) tube(r[0] + 2.2, r[1] + 2, 1.2, 2.6, 2.72, '#4a5150'); }
    });
    const FLOOR = { hardwood: ['#a9713f', WOOD], tile: ['#ded5c8', TILE], carpet: ['#cbb996', CARPET], concrete: ['#a9aaa8', CONCRETE] };
    flat(P.outline, -.02, '#54575a', SPECK);   // the garage floor; every other room lies on top of it
    P.rooms.forEach((r) => { if (r.id === 'garage' || r.id === 'fp') return; const q = FLOOR[r.floor || (room(PART_OF[r.id]) || {}).floor || 'carpet']; flat(polyOf(r), r.small ? .015 : r.id === 'living' ? -.005 : .005, q[0], q[1]); });   // the kitchen floor reaches under the half wall
    outer.forEach((w) => wall(w, GROUND, TOP, { t: .25, out: outward(w) }));
    walls.forEach((w) => wall(w, 0, TOP));
    P.halfWalls.forEach((h) => { const w = seg(h.seg); wall(w, 0, HALF, { paint: PAINT.kitchen }); slab(w, .32, HALF, HALF + .1, '#ffffff'); });
    wins.forEach((w) => { wall(w, GROUND, 2.1, { t: .25, out: outward(w) }); slab(w, .32, 2.1, 2.22, '#f6f3ec'); });
    gaps.concat(big.filter((d) => d.id !== 'garage-door')).forEach((g) => [g.a, g.b].forEach((u) => (g.v ? box(g.c - .27, 0, u - .14, g.c + .27, TOP + .01, u + .14, '#f6f3ec') : box(u - .14, 0, g.c - .27, u + .14, TOP + .01, g.c + .27, '#f6f3ec'))));   // white trim at the doorways
    const F = room('fp').rect; rbox(F, 0, TOP, PAINT.office, PLAIN, { top: '#fbf7ef' });
    vents().forEach((v) => { const e = v.path[v.path.length - 1]; box(e[0] - .5, 0, e[1] - .25, e[0] + .5, .06, e[1] + .25, '#6b4a34'); });
    const from = buf.length; furnish(); deck(); feet = []; for (let i = from; i < buf.length; i += 30) { const y = [buf[i + 1], buf[i + 11], buf[i + 21]]; if (Math.min(...y) < .15 && Math.min(...y) > -.1 && Math.max(...y) > .5) { let a = [i, i + 10], far = -1; [[i, i + 10], [i + 10, i + 20], [i, i + 20]].forEach((q) => { const l = Math.hypot(buf[q[0]] - buf[q[1]], buf[q[0] + 2] - buf[q[1] + 2]); if (l > far) { far = l; a = q; } }); feet.push([buf[a[0]], buf[a[0] + 2], buf[a[1]], buf[a[1] + 2]]); } }   // where furniture meets the floor, for its soft shadow
  }
  // Every run of the ductwork, in the direction the air goes: the trunk, then each branch to its register in the floor.
  const vents = () => P.duct.branches.map((b) => ({ size: b.size, path: window.hccPlan && window.hccPlan.branchGeom ? window.hccPlan.branchGeom(b).path : b.side ? [[b.tapX, P.duct.supplyY], [b.tapX, b.reg[1]], b.reg] : [[b.reg[0], P.duct.supplyY], b.reg] }));
  const trunk = () => { const t = P.duct.trunk; return { size: 14, path: [[t[0].from + .8, P.duct.supplyY], [t[t.length - 1].to, P.duct.supplyY]] }; };
  /* ---------- 3b. The furniture, from Jeff's photos of 24 Dec 2026 ----------
     Only what the plan or the photos show, placed by eye where nothing was measured: no car, no tree is made up. No people, names, signs or certificates' words. */
  function ringOf(levels, cx, cz, n, col, mat) {   // rings of points stacked up, shaded round: [radius along x, radius along z, y, how much it looks up]
    const pt = (l, i) => { const m = i / n * 6.2832, c = Math.cos(m), s = Math.sin(m), k = Math.sqrt(1 - l[3] * l[3]); return [cx + l[0] * c, l[2], cz + l[1] * s, c * k, l[3], s * k]; }, put = (p) => buf.push(p[0], p[1], p[2], p[3], p[4], p[5], col[0], col[1], col[2], mat);
    for (let j = 0; j < levels.length - 1; j++) for (let i = 0; i < n; i++) { const a = pt(levels[j], i), b = pt(levels[j], i + 1), c = pt(levels[j + 1], i + 1), d = pt(levels[j + 1], i); [a, b, c, a, c, d].forEach(put); }
  }
  const cone = (x, z, r0, r1, y0, y1, color, mat, shut) => { ringOf([[r0, r0, y0, 0], [r1, r1, y1, 0]].concat(shut === false ? [] : [[r1, r1, y1, 1], [0, 0, y1, 1]]), x, z, 16, rgb(color), mat || PLAIN); };
  const ball = (x, y, z, r, h, color, mat) => ringOf([-.9, -.5, 0, .5, .87, 1].map((v) => [r * Math.sqrt(1 - v * v), r * Math.sqrt(1 - v * v), y + h * v, v]), x, z, 10, rgb(color), mat || LEAF);
  // A cushion: a box with round corners and a round upper edge.
  function soft(x0, y0, z0, x1, y1, z1, color, mat, r) {
    r = Math.min(r || .22, (x1 - x0) / 2.1, (z1 - z0) / 2.1, (y1 - y0) / 1.2); const col = rgb(color), m = mat == null ? LEATHER : mat, P8 = [];
    [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]].forEach((c) => { for (let i = 0; i < 3; i++) { const a = (c[2] + i / 2) * 1.5708; P8.push([c[0], c[1], Math.cos(a), Math.sin(a)]); } });
    const L = [[r, y0, 0], [r, y1 - r, 0], [r * .72, y1 - r * .28, .7], [0, y1, 1]], pt = (l, i) => { const p = P8[i % 12], k = Math.sqrt(1 - l[2] * l[2]); return [p[0] + p[2] * l[0], l[1], p[1] + p[3] * l[0], p[2] * k, l[2], p[3] * k]; }, put = (p) => buf.push(p[0], p[1], p[2], p[3], p[4], p[5], col[0], col[1], col[2], m);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) { const a = pt(L[j], i), b = pt(L[j], i + 1), c = pt(L[j + 1], i + 1), d = pt(L[j + 1], i); [a, b, c, a, c, d].forEach(put); }
    quad([x0, y1, z0 + r], [x1, y1, z0 + r], [x1, y1, z1 - r], [x0, y1, z1 - r], [0, 1, 0], col, m); quad([x0 + r, y1, z0], [x1 - r, y1, z0], [x1 - r, y1, z1], [x0 + r, y1, z1], [0, 1, 0], col, m);
  }
  // Something drawn around (0,0), turned, and set down at (x,z).
  function set(x, z, a, fn) { let i = buf.length; const c = Math.cos(a), s = Math.sin(a); fn(); for (; i < buf.length; i += 10) { const p = buf[i], q = buf[i + 2], n = buf[i + 3], m = buf[i + 5]; buf[i] = x + p * c - q * s; buf[i + 2] = z + p * s + q * c; buf[i + 3] = n * c - m * s; buf[i + 5] = n * s + m * c; } }
  function lamp(x, z, y, h, on, base, shade2) { cone(x, z, .28, .2, y, y + .1, base || '#231712'); cone(x, z, .15, .1, y + .1, y + h * .55, base || '#231712'); cone(x, z, .52, .36, y + h * .5, y + h, on ? '#ffd58a' : shade2 || '#c8b78e', on ? GLOW : PLAIN); }
  function plant(x, z, y, size, pot) {
    cone(x, z, size * .3, size * .4, y, y + size * .55, pot || '#2a2c2e', PLAIN); const g = ['#2f6b2c', '#3f8238', '#265a28'].map(rgb);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = size * (.35 + .5 * ((i * 7) % 5) / 5), up = y + size * (.8 + .9 * ((i * 5) % 7) / 7), c = Math.cos(a), s = Math.sin(a), w = size * .16; quad([x, y + size * .5, z], [x + c * r * .6 - s * w, up - size * .15, z + s * r * .6 + c * w], [x + c * r, up, z + s * r], [x + c * r * .6 + s * w, up - size * .15, z + s * r * .6 - c * w], [c * .5, .8, s * .5], g[i % 3], LEAF); }
  }
  // A thing flat against a wall that runs along x (or z): facing d, from u0 to u1, y0 to y1.
  const onWall = (v, c, d, u0, u1, y0, y1, thick, color, mat) => { const a = c + d * .2, b = a + d * thick; v ? box(Math.min(a, b), y0, u0, Math.max(a, b), y1, u1, color, mat) : box(u0, y0, Math.min(a, b), u1, y1, Math.max(a, b), color, mat); };
  const picture = (v, c, d, u0, u1, y0, y1, frame, inside, mat) => { onWall(v, c, d, u0, u1, y0, y1, .08, frame); onWall(v, c, d, u0 + .12, u1 - .12, y0 + .12, y1 - .12, .1, inside, mat); };
  // A cabinet with drawer or door fronts on one side (n, s, e or w).
  function cabinet(r, y0, y1, face, cols, rows, color, front, o) {
    o = o || {}; rbox(r, y0, y1, color, o.mat || PLAIN, { top: o.top || color, topMat: o.topMat == null ? PLAIN : o.topMat }); const along = /[ns]/.test(face) ? 0 : 1, d = /[se]/.test(face) ? 1 : -1, c = along ? r[0] + (d > 0 ? r[2] : 0) : r[1] + (d > 0 ? r[3] : 0), L = r[2 + along], h = (y1 - y0 - .2) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const u0 = r[along] + L * i / cols + .06, u1 = r[along] + L * (i + 1) / cols - .06, lo = y0 + .12 + j * h, hi = lo + h - .08, m = (u0 + u1) / 2;
      onWall(!!along, c - d * .2, d, u0, u1, lo, hi, .05, front); if (o.panel) onWall(!!along, c - d * .2, d, u0 + .14, u1 - .14, lo + .14, hi - .14, .075, front); const k = o.panel ? hi - .2 : (lo + hi) / 2; onWall(!!along, c - d * .2, d, m - .08, m + .08, k - .04, k + .04, .13, o.knob || '#17181a', STEEL); }
  }
  const blind = (w, d) => { for (let y = 2.35; y < TOP - .15; y += .17) w.v ? box(w.c + d * .16 - .02, y, w.a + .1, w.c + d * .16 + .02, y + .07, w.b - .1, '#f4f3ee') : box(w.a + .1, y, w.c + d * .16 - .02, w.b - .1, y + .07, w.c + d * .16 + .02, '#f4f3ee'); };
  // Leather seats: n cushions wide, back toward -x before it is turned.
  function seat(w, depth, n, color, arm) { const a = arm || .6, h = w / 2, d = depth / 2; soft(-d, .15, -h, d, 1.05, h, color); for (let i = 0; i < n; i++) { const z0 = -h + a + i * (w - 2 * a) / n, z1 = z0 + (w - 2 * a) / n; soft(-d + .6, 1.02, z0 + .02, d + .06, 1.55, z1 - .02, color); soft(-d + .25, 1.45, z0 + .04, -d + .95, 2.75, z1 - .04, color); } soft(-d, .3, -h, -d + .55, 2.6, h, color); [-1, 1].forEach((s) => soft(-d, .3, s > 0 ? h - a : -h, d, 1.95, s > 0 ? h : -h + a, color)); }
  function chair(seatCol, wood, arms) {   // a dining chair, back toward -x
    [[-.72, -.68], [.62, -.68], [-.72, .58], [.62, .58]].forEach((c) => box(c[0], 0, c[1], c[0] + .11, 1.35, c[1] + .11, wood)); soft(-.75, 1.3, -.72, .78, 1.68, .72, seatCol); soft(-.86, 1.5, -.68, -.62, 3.2, .68, seatCol); if (arms) [-1, 1].forEach((s) => { box(-.7, 2.1, s * .7 - .06, .55, 2.2, s * .7 + .06, wood); box(.4, 1.4, s * .7 - .05, .5, 2.1, s * .7 + .05, wood); }); }
  function furnish() {
    const H = P.H, fx = (k, t) => P.fixtures.filter((x) => x.kind === k && (!t || t.test(x.label || ''))), WHITE = '#f1f0ec', DARK = '#231713', DARKTOP = '#3a251c', LEA2 = '#5a2f20';
    /* living room */
    box(H(19.7), 0, 17.6, H(26.1), .035, 25.4, '#a39f98', CARPET); box(H(20.1), .035, 18, H(25.7), .045, 25, '#8f8e8c', PATTERN);
    { const x0 = H(21.2), x1 = H(23.8), z0 = 19.6, z1 = 23.4; box(x0, 1.3, z0, x1, 1.5, z1, DARK, LEATHER, { top: DARKTOP }); box(x0 + .1, .35, z0 + .1, x1 - .1, .45, z1 - .1, DARKTOP); [[x0 + .05, z0 + .05], [x1 - .3, z0 + .05], [x0 + .05, z1 - .3], [x1 - .3, z1 - .3]].forEach((c) => box(c[0], 0, c[1], c[0] + .25, 1.3, c[1] + .25, DARK)); box(x0 + .35, .45, z0 + .4, x1 - .35, .95, z0 + 1.7, '#9a7a4c', CARPET); plant(H(22.5), 21.2, 1.5, .75, '#c9c4b6'); }
    set(H(17.9), 25, 0, () => seat(6.4, 3.1, 2, LEA2)); set(H(24.6), 27.1, -Math.PI / 2, () => seat(3.5, 3, 1, '#3d241b')); soft(H(23.4), .25, 23.4, H(25.9), 1.35, 25.2, '#3d241b');
    rbox([H(27), 26.9, 1.3, 1.3], 1.9, 2.02, DARK, PLAIN, { top: DARKTOP }); [[27.05, 26.95], [28.13, 26.95], [27.05, 28.03], [28.13, 28.03]].forEach((c) => box(H(c[0]), 0, c[1], H(c[0]) + .12, 1.9, c[1] + .12, DARK)); lamp(H(27.65), 27.5, 2.02, 1.5, false);
    cone(H(28.7), 15.25, .35, .3, 0, 1.5, '#1d1a19'); plant(H(28.7), 15.25, 1.5, .95, '#3a2a22'); [[0, 0], [.09, .12], [-.08, .14]].forEach((d) => box(H(28.3) + d[0], .4, 16.0 + d[1], H(28.3) + d[0] + .04, 1.9, 16.04 + d[1], '#17181a'));
    [[22, 2.9, .3], [22.5, 3.4, .36], [22.1, 3.85, .28], [22.75, 2.75, .26], [22.9, 3.9, .3]].forEach((c) => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, b = (i + 1) / 14 * 6.2832, q = (m, r) => [H(29.42) - .25, c[1] + r * Math.sin(m), c[0] + r * Math.cos(m)]; quad(q(a, c[2]), q(b, c[2]), q(b, c[2] - .07), q(a, c[2] - .07), [-1, 0, 0], rgb('#2a2320'), STEEL); } });
    flat([[H(18.6), 26.7], [H(21.8), 26.7], [H(21.8), 29.1], [H(18.6), 29.1]], .012, '#a5622f', WOOD); rbox([H(19), 27.6, 2.3, 1.3], .012, .06, '#4d4a45', CARPET);
    picture(false, 11, 1, H(25.5), H(26.5), 2.5, 4.3, '#1c1311', '#7d5a3c', PATTERN); picture(false, 11, 1, H(29), H(30.1), 2.3, 4.2, '#1c1311', '#7b4a34', PATTERN); onWall(false, 11, 1, H(26.9), H(28.4), .4, 2.2, .05, '#f5f5f2'); for (let y = .55; y < 2.1; y += .14) onWall(false, 11, 1, H(27), H(28.3), y, y + .05, .07, '#b9bab6'); onWall(false, 11, 1, H(27.4), H(27.8), 3.1, 3.4, .1, '#f7f7f5');
    wins.forEach((w) => { if (!w.v && w.c > 29 && w.c < 30) blind(w, -1); });
    /* foyer: a dark table with a mirror over it, and a runner */
    rbox([H(23.8), 5.6, 1.1, 2.6], 2.3, 2.42, DARK, PLAIN, { top: DARKTOP }); [[23.85, 5.65], [24.75, 5.65], [23.85, 8.05], [24.75, 8.05]].forEach((c) => box(H(c[0]), 0, c[1], H(c[0]) + .1, 2.3, c[1] + .1, DARK)); picture(true, H(25.17), -1, 6, 7.8, 2.9, 4.4, '#2a1b14', '#aebfc6', STEEL); plant(H(24.3), 6.1, 2.42, .5, '#2a2c2e'); lamp(H(24.35), 7.5, 2.42, 1.4, false); rbox([H(20.6), 4.7, 2.4, 5], .006, .04, '#93a7b3', CARPET);
    P.fixtures.forEach((x) => { const r = x.rect, a = x.at, name = x.label || '';
      if (x.kind === 'bed') x.head === 'w' ? masterBed(r) : guestBed(r);
      if (x.kind === 'tub') { soft(r[0], 0, r[1], r[0] + r[2], 1.6, r[1] + r[3], '#f5f7f8', PLAIN, .12); box(r[0] + .3, 1.6, r[1] + .3, r[0] + r[2] - .3, 1.61, r[1] + r[3] - .3, '#b4c4cb', STEEL); }
      if (x.kind === 'toilet') { ringOf([[.45, .4, 0, 0], [.5, .42, .7, 0], [.62, .52, 1.25, 0], [.62, .52, 1.3, 1], [0, 0, 1.31, 1]], a[0], a[1], 16, rgb('#f7f8f8'), PLAIN); }
      if (x.kind === 'sink' && placeAt(a[0], a[1]) === 'gbath') { box(a[0] - .8, 0, a[1] - .8, a[0] + .8, 2.7, a[1] + .8, '#e9e4d8', PLAIN, { top: '#f4f5f5' }); tube(a[0], a[1], .5, 2.7, 2.72, '#cfd9de', STEEL); }
      if (x.kind === 'hearth') hearth(r);
      if (x.kind === 'wh') { cone(a[0], a[1], .95, .95, .1, 4.1, '#b9bdbd', STEEL); cone(a[0], a[1], .95, .3, 4.1, 4.3, '#8d9393', STEEL); } });
    /* master bedroom: near black furniture with a shine */
    fx('rect', /nightstand/).forEach((x) => cabinet(x.rect, 0, 2.1, 'e', 1, 2, DARK, '#2e1e18', { top: DARKTOP, topMat: LEATHER })); fx('rect', /tall chest/).forEach((x) => { const r = x.rect; cabinet(r, 0, 4, 's', 1, 5, DARK, '#2e1e18', { top: DARKTOP, topMat: LEATHER, knob: '#8c8578' }); [.5, 2.3].forEach((d) => { cone(r[0] + d, r[1] + .9, .14, .08, 4, 4.6, '#3a2418'); cone(r[0] + d, r[1] + .9, .12, .12, 4.6, 4.85, '#e8dcc0'); }); });
    fx('rect', /dresser/).forEach((x) => { const r = x.rect; cabinet(r, 0, 2.6, 'w', 2, 3, DARK, '#2e1e18', { top: DARKTOP, topMat: LEATHER, knob: '#8c8578' }); plant(r[0] + .8, r[1] + 1.6, 2.6, .5, '#4c3a2c'); });
    /* kitchen: white cabinets, gray marbled counters, dark stone behind them, steel range */
    const top = (r) => box(r[0] - .06, 2.95, r[1] - .06, r[0] + r[2] + .06, 3.12, r[1] + r[3] + .06, '#77716a', MARBLE), sink = fx('sink').find((q) => q.at[1] > 30), C = fx('counter').find((q) => q.rect[1] > 30), bar = fx('rect', /bar/)[0].rect, range = fx('appliance', /range/)[0].rect, fridge = fx('appliance', /fridge/)[0].rect;
    if (C) { const c = C.rect, side = [range[0], range[1] + range[3], 2.1, c[1] - range[1] - range[3]]; cabinet(c, 0, 2.95, 'n', 4, 1, WHITE, '#fbfaf6', { panel: true }); top(c); cabinet(side, 0, 2.95, 'e', 1, 1, WHITE, '#fbfaf6', { panel: true }); top(side); const z = P.ED + P.KJ;
      [[H(.2), H(1.3)], [H(3.7), H(7.4)]].forEach((q) => onWall(false, z, -1, q[0], q[1], 3.12, TOP - .02, .05, '#5b5149', STONE)); onWall(true, H(0), 1, range[1], z - .2, 3.12, TOP - .02, .05, '#5b5149', STONE); [0, 1, 2, 3].forEach((i) => plant(H(1.62) + i * .56, z - .28, 3.14, .42, '#20242a')); }
    if (sink) { const a = sink.at; [-1, 1].forEach((d) => { box(a[0] + d * .52 - .48, 3.12, a[1] - .55, a[0] + d * .52 + .48, 3.15, a[1] + .5, '#c3c8ca', STEEL); box(a[0] + d * .52 - .38, 3.15, a[1] - .45, a[0] + d * .52 + .38, 3.155, a[1] + .4, '#6d7478', STEEL); }); cone(a[0], a[1] + .62, .07, .05, 3.12, 3.7, '#4a3526', STEEL); box(a[0] - .04, 3.64, a[1] + .1, a[0] + .04, 3.72, a[1] + .66, '#4a3526', STEEL); }
    { const r = range; rbox(r, 0, 3.05, '#a9adaf', STEEL, { top: '#131517', topMat: LEATHER }); const e = r[0] + r[2]; box(e, .9, r[1] + .2, e + .05, 2.3, r[1] + r[3] - .2, '#15181a', LEATHER); box(e + .05, 2.42, r[1] + .2, e + .16, 2.5, r[1] + r[3] - .2, '#d5d8d9', STEEL); [.3, .7, 1.9, 2.3].forEach((d) => box(e, 2.7, r[1] + d - .06, e + .1, 2.84, r[1] + d + .08, '#d5d8d9', STEEL)); [[.28, .28], [.72, .28], [.28, .72], [.72, .72]].forEach((c) => tube(r[0] + r[2] * c[0], r[1] + r[3] * c[1], .34, 3.05, 3.06, '#3d4247')); }
    { const r = fridge, e = r[0] + r[2]; rbox(r, 0, 4.4, '#dfe2e3', PLAIN, { top: '#eceeee' }); [[r[1] + .04, r[1] + r[3] / 2 - .03], [r[1] + r[3] / 2 + .03, r[1] + r[3] - .04]].forEach((q, i) => { box(e, .15, q[0], e + .07, 4.35, q[1], '#eef0f0'); const h = i ? q[0] + .08 : q[1] - .16; box(e + .07, 1.6, h, e + .16, 3.6, h + .08, '#aeb3b5', STEEL); }); }
    cabinet(bar, 0, 2.95, 'w', 3, 1, WHITE, '#fbfaf6', { panel: true }); box(bar[0] - .1, 2.95, bar[1] - .1, bar[0] + bar[2] + .7, 3.12, bar[1] + bar[3] + .1, '#77716a', MARBLE);
    [1.2, 3.5].forEach((d) => set(bar[0] + bar[2] + 1.05, bar[1] + d, Math.PI, () => { [[-.6, -.55], [.45, -.55], [-.6, .45], [.45, .45]].forEach((c) => box(c[0], 0, c[1], c[0] + .12, 2.1, c[1] + .12, DARK)); soft(-.62, 2.05, -.6, .62, 2.3, .6, '#2b1c17'); box(-.62, 3.3, -.55, -.5, 3.5, .57, DARK); [-.55, -.2, .12, .45].forEach((z) => box(-.6, 2.3, z, -.52, 3.3, z + .1, DARK)); }));
    rbox([range[0] + range[2] + .35, range[1] - .4, 1.5, 4.1], .006, .035, '#a3a5a6', PATTERN);
    /* dining */
    fx('table').forEach((x) => { const r = x.rect, cx = r[0] + r[2] / 2, cz = r[1] + r[3] / 2; tube(cx, cz, 2.75, .006, .02, '#d8d3c4', CARPET); tube(cx, cz, 2.6, .02, .03, '#4d6076', PATTERN); [0, 1.5708].forEach((t) => set(cx, cz, t + .5, () => box(-1.1, .04, -.14, 1.1, .3, .14, '#171413'))); cone(cx, cz, .42, .26, .1, 2.35, '#171413'); ringOf([[1.75, 1.75, 2.35, 0], [1.92, 1.92, 2.45, 0], [1.92, 1.92, 2.52, .7], [1.85, 1.85, 2.56, 1], [0, 0, 2.56, 1]], cx, cz, 32, rgb('#6d2f1e'), WOOD); tube(cx, cz, .55, 2.56, 2.64, '#2a1d18'); plant(cx, cz, 2.64, .4, '#1d2023');
      for (let i = 0; i < 4; i++) { const t = .8 + i * 1.571; set(cx + 2.35 * Math.cos(t), cz + 2.35 * Math.sin(t), t + Math.PI, () => chair('#1f1f21', '#3a2119', true)); } });
    picture(false, 22, 1, H(11.4), H(15.2), 2, 4.35, '#f4f3ee', '#8f9aa8'); [[11.7, 2.3, 1.3, 1.2, '#5a6f9c'], [13.1, 2.2, 1.7, .9, '#c9b07a'], [12.4, 3.2, 1.4, .8, '#a9705f'], [13.9, 3.1, .9, .95, '#6f8d86'], [11.8, 3.6, .5, .5, '#d9d2bd']].forEach((q, i) => onWall(false, 22, 1, H(q[0]), H(q[0] + q[2]), q[1], q[1] + q[3], .11 + i * .004, q[4], CARPET)); onWall(false, 22, 1, H(10.2), H(10.9), 2.9, 3.4, .1, '#141618');
    const hw = seg(P.halfWalls[0].seg); [22.9, 27.8].forEach((z) => plant(hw.c, z, HALF + .1, .55, '#e9e6de'));
    /* pantry and laundry */
    fx('appliance', /washer|dryer/).forEach((x) => { const r = x.rect; soft(r[0], .05, r[1], r[0] + r[2], 3, r[1] + r[3], '#f3f4f5', PLAIN, .1); box(r[0] + .1, 3, r[1], r[0] + r[2] - .1, 3.5, r[1] + .35, '#e4e7e9'); box(r[0] + .35, 3.0, r[1] + .55, r[0] + r[2] - .35, 3.03, r[1] + r[3] - .25, '#d5dadd'); tube(r[0] + 1.9, r[1] + .2, .1, 3.5, 3.53, '#8d959b'); });
    [1.3, 2.4, 3.5].forEach((y, k) => { box(H(6.5), y, 19.2, H(8.7), y + .07, 20.1, '#fbfaf6'); for (let i = 0; i < 6; i++) k === 1 && i > 2 ? i === 4 && soft(H(7.6), y + .07, 19.3, H(8.6), y + .6, 20, '#a98455', CARPET) : cone(H(6.72) + i * .34, 19.55 + (i % 2) * .22, .13, .13, y + .07, y + .5, ['#a33b30', '#d9c48a', '#5c7f56', '#c8772f', '#e4e1d8', '#4a6a94'][(i + k * 2) % 6]); }); cone(H(7.6), 20.9, .42, .46, 0, 1.9, '#b7bcbe', STEEL);
    /* master bath */
    fx('counter').filter((q) => q.rect[1] < 20).forEach((x) => { const r = x.rect; cabinet(r, 0, 2.75, 's', 5, 1, WHITE, '#fbfaf6', { panel: true }); box(r[0] - .05, 2.75, r[1] - .05, r[0] + r[2] + .05, 2.92, r[1] + r[3] + .08, '#3b311a', MARBLE); picture(false, 11, 1, r[0] + .35, r[0] + r[2] - .35, 3.05, TOP - .06, '#fbfaf6', '#a9bbc2', STEEL);
      fx('sink').forEach((q) => { const a = q.at; if (!within(a[0], a[1], polyOf(x))) return; ringOf([[.62, .52, 2.92, 0], [.62, .52, 2.98, .7], [.5, .42, 3, 1]], a[0], a[1] + .05, 20, rgb('#ffffff'), PLAIN); ringOf([[.5, .42, 2.99, 1], [0, 0, 2.96, 1]], a[0], a[1] + .05, 20, rgb('#d3d8da'), PLAIN); box(a[0] - .07, 2.92, a[1] - .68, a[0] + .07, 3.4, a[1] - .54, '#121314', STEEL); box(a[0] - .07, 3.32, a[1] - .6, a[0] + .07, 3.4, a[1] - .2, '#121314', STEEL); }); });
    fx('tub').filter((q) => q.rect[1] > 10).forEach((x) => { const r = x.rect; for (let i = 0; i < 9; i++) box(r[0] + i * .24, .35, r[1] - .1 + (i % 2) * .08, r[0] + i * .24 + .24, TOP - .1, r[1] + (i % 2) * .08, i % 2 ? '#1b1d20' : '#15171a'); box(r[0], TOP - .1, r[1] - .06, r[0] + r[2], TOP - .04, r[1], '#3a3a3a', STEEL); });
    cabinet([H(10.2), 17.1, 1, 1.7], 0, 3.9, 'w', 1, 6, DARK, '#2e1e18', { top: DARKTOP, knob: '#8c8578' });
    /* office: slate walls, a desk under a dark cloth with four screens, a red-brown sideboard, dark shelves in the corner */
    fx('rect', /Angela/).forEach((x) => { const r = x.rect, cx = r[0] + r[2] / 2, cz = r[1] + r[3] / 2; rbox([r[0] - .08, r[1] - .08, r[2] + .16, r[3] + .16], .12, 2.42, '#33241c', CARPET, { top: '#3f2d23' }); box(cx - .07, 2.42, cz + .1, cx + .07, 4.3, cz + .24, '#141618'); [[-1.75, 2.62], [.05, 2.62], [-1.75, 3.62], [.05, 3.62]].forEach((q) => { box(cx + q[0], q[1], cz - .05, cx + q[0] + 1.7, q[1] + .92, cz + .06, '#15181b'); box(cx + q[0] + .06, q[1] + .06, cz + .06, cx + q[0] + 1.64, q[1] + .86, cz + .07, '#2b3238', LEATHER); }); box(cx - .9, 2.42, cz + .55, cx + .6, 2.48, cz + 1.05, '#1b1e21'); });
    fx('rect', /^desk$/).forEach((x) => { const r = x.rect; cabinet([r[0] + .6, r[1], r[2] - .6, r[3]], .7, 2.7, 'w', 3, 1, '#6a2c1a', '#7d3823', { top: '#7f3b25', topMat: LEATHER }); [[0, 0], [1, 0], [0, 1], [1, 1]].forEach((c) => box(r[0] + .6 + c[0] * (r[2] - .8), 0, r[1] + c[1] * (r[3] - .2), r[0] + .8 + c[0] * (r[2] - .8), .7, r[1] + .2 + c[1] * (r[3] - .2), '#55220f')); soft(r[0] + .8, 2.7, r[1] + 2.2, r[0] + 2.2, 3.4, r[1] + 3.9, '#24272b', PLAIN, .1); plant(r[0] + 1.5, r[1] + 4.7, 2.7, .7, '#e4e0d6'); });
    [.6, 1.6, 2.6, 3.6].forEach((y) => { box(H(38.2), y, 24.9, H(39.2), y + .08, 28.9, '#2c1e17'); for (let i = 0; i < 5; i++) box(H(38.5), y + .08, 25.2 + i * .74, H(38.9), y + .35 + ((i * 3 + y * 5) % 4) * .1, 25.55 + i * .74, ['#b89a52', '#7e2f2a', '#d6cfbd', '#3f5b78', '#8c6a43'][(i + Math.round(y)) % 5]); }); [24.85, 28.85].forEach((z) => box(H(38.2), 0, z, H(39.2), TOP - .1, z + .1, '#2c1e17'));
    [[31.1, 3.35], [32, 3.35], [31.1, 2.35], [32, 2.35], [36.2, 3.3], [37.1, 3.3], [36.2, 2.3]].forEach((q) => picture(false, 29.25, -1, H(q[0]), H(q[0] + .78), q[1], q[1] + .85, '#2a1c15', '#eee8d8')); set(H(32.7), 23.4, 1.2, () => { seat(2.4, 2.2, 1, '#2c4660', .35); }); box(H(36.7), 0, 25.6, H(37.5), 1.6, 26.7, '#17191b', PLAIN, { top: '#2b2e31' });
    /* garage */
    fx('bench').forEach((x) => { const r = x.rect, saw = /saw/.test(x.label), e = r[0] + r[2]; if (saw) { box(r[0], 2.8, r[1], e, 3, r[1] + r[3], '#b98a55', WOOD); [[r[0] + .05, r[1] + .1], [e - .3, r[1] + .1], [r[0] + .05, r[1] + r[3] - .35], [e - .3, r[1] + r[3] - .35]].forEach((c) => box(c[0], 0, c[1], c[0] + .25, 2.8, c[1] + .25, '#94703f', WOOD)); soft(r[0] + .3, 3, r[1] + 2, r[0] + 1.7, 3.7, r[1] + 3.7, '#a5a9ab', STEEL, .1); box(r[0] + .95, 3.7, r[1] + 2.4, r[0] + 1, 4, r[1] + 3.3, '#dfe3e5', STEEL); return; }
      box(r[0], 2.85, r[1], e, 3, r[1] + r[3], '#26282a', PLAIN, { top: '#a8292c', topMat: CARPET }); box(r[0], .4, r[1] + .3, e, .5, r[1] + r[3], '#1b1d1f'); for (let u = r[0]; u < e; u += 3.3) box(u, 0, r[1] + .1, u + .25, 2.85, r[1] + .35, '#1b1d1f'); const z = 34.05; box(r[0], 3, z - .12, e, 3.62, z, '#c9b48e', CARPET); for (let i = 0; i < 24; i++) box(r[0] + .3 + i * .4, 3.08, z - .2, r[0] + .42 + i * .4, 3.36 + (i * 7 % 5) * .04, z - .12, ['#2b2e31', '#b3262b', '#c9ccce', '#d9a21f'][i % 4], STEEL);
      cabinet([r[0] + .4, z - 1, r[2] - 1.2, 1], 3.64, TOP - .02, 'n', 6, 1, '#9c1f24', '#b3262b', { knob: '#e3e5e6' }); [1.4, 4.7].forEach((d, i) => cone(r[0] + d, r[1] + 1.1, .62, .7, 0, 2, i ? '#e9e9e6' : '#17191b')); soft(r[0] + 7, 3, r[1] + .4, r[0] + 7.8, 3.4, r[1] + 1.2, '#2f5d92', STEEL, .1); });
    cabinet([11.05, 31.9, 1.9, 1.9], .2, 3.6, 'n', 1, 7, '#8f1b20', '#b3262b', { knob: '#d5d8d9' });
    set(5.6, 30.2, -1.2, () => { cone(0, 0, .75, .7, 0, .12, '#2a2d30', STEEL); cone(0, 0, .09, .09, .12, 2.1, '#8c9194', STEEL); soft(-.75, 2.05, -.75, .75, 2.4, .75, '#17191b'); soft(-.9, 2.2, -.7, -.62, 3.7, .7, '#17191b'); });
    { const c = .8; for (let i = 0; i < 26; i++) { const z = 9.6 + (i * .37) % 4.8, y = 1.7 + (i * 5 % 9) * .24; box(c, y, z, c + .16 + (i % 3) * .06, y + .5 + (i % 4) * .2, z + .16, ['#c4252b', '#1c1e20', '#d9a21f', '#8c9194', '#2f5d92'][i % 5]); } [10.2, 10.75].forEach((z) => box(c + .3, 0, z, c + .4, 4.4, z + .1, '#c3c8ca', STEEL)); for (let y = .6; y < 4.2; y += .7) box(c + .32, y, 10.2, c + .38, y + .08, 10.85, '#c3c8ca', STEEL); }
    [[1.6, 12.2], [1.6, 13.1], [2.5, 12.6], [1.6, 14]].forEach((q) => { soft(q[0], 0, q[1], q[0] + .7, .95, q[1] + .72, '#b3201f', PLAIN, .12); box(q[0] + .25, .95, q[1] + .2, q[0] + .45, 1.1, q[1] + .5, '#17191b'); }); cone(2.4, 10.1, .7, 1, .5, 1.1, '#a8292c'); plant(2.4, 10.1, .9, 1.7, '#d9d7d0');
    onWall(true, .8, 1, 18.6, 19.9, 2.3, 4.2, .02, '#dfe3e6');
    // The mower and the clock are devices on the plan, so they stand where the plan has them.
    const at = (n) => devs().find((d) => d.n === n), m = at(80), c = at(79);
    if (m) set(m.x, m.y, 0, () => { soft(-1, .4, -1.35, 1, 1.05, 1, '#c01f28', PLAIN, .25); soft(-.6, 1.05, -.95, .6, 1.6, .15, '#1e2124', LEATHER, .2); cone(0, -.4, .36, .3, 1.6, 1.85, '#34383c', STEEL); [[-1.12, -1.05, .38], [.92, -1.05, .38], [-1.12, .7, .5], [.92, .7, .5]].forEach((w) => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832, q = (t, x) => [w[0] + x, w[2] + w[2] * Math.sin(t), w[1] + w[2] * Math.cos(t)]; quad(q(a, 0), q(b, 0), q(b, .2), q(a, .2), [0, Math.sin(a), Math.cos(a)], rgb('#17191b'), PLAIN); [0, .2].forEach((x) => quad([w[0] + x, w[2], w[1]], q(a, x), q(b, x), [w[0] + x, w[2], w[1]], [x ? 1 : -1, 0, 0], rgb('#c9cccd'), STEEL)); } }); [-.8, .7].forEach((d) => { for (let i = 0; i < 6; i++) box(d, 1 + i * .37, .95 + i * .3, d + .1, 1.42 + i * .37, 1.1 + i * .3, '#23262a'); }); box(-.8, 3.1, 2.55, .8, 3.2, 2.65, '#23262a'); soft(-.55, 1, 1, .55, 1.9, 2.3, '#17191b', CARPET); });
    if (c) { const x = c.x, z = c.y, W = '#4a160d', B = '#571c11'; box(x - .55, 0, z - .8, x + .35, .8, z + .8, W, LEATHER); box(x - .42, .8, z - .6, x + .35, 3, z + .6, W, LEATHER); box(x - .55, 3, z - .8, x + .35, 4.3, z + .8, B, LEATHER); box(x - .6, 4.3, z - .9, x + .35, 4.42, z + .9, W); box(x - .5, 4.42, z - .45, x + .3, 4.7, z + .45, B); box(x - .44, 1, z - .4, x - .42, 2.85, z + .4, '#1f1512', LEATHER); box(x - .46, 1.35, z - .14, x - .44, 1.65, z + .14, '#d9b04a', STEEL); [-.2, 0, .2].forEach((d) => box(x - .46, 1.8, z + d - .05, x - .44, 2.6, z + d + .05, '#d9b04a', STEEL)); box(x - .57, 3.12, z - .55, x - .55, 4.2, z + .55, '#c9a24a', STEEL); box(x - .59, 3.22, z - .42, x - .57, 4.08, z + .42, '#f3ead2'); box(x - .6, 3.64, z - .02, x - .59, 3.98, z + .02, '#1c1512'); box(x - .6, 3.62, z, x - .59, 3.66, z + .26, '#1c1512'); }
  }
  function masterBed(r) {
    const W = '#241611', x = r[0], z = r[1], X = x + r[2], Z = z + r[3], m = (z + Z) / 2; box(x, 0, z - .1, x + .3, 3.9, Z + .1, W, LEATHER, { top: '#3a251c' }); box(x - .05, 3.9, z - .2, x + .4, 4.05, Z + .2, W, LEATHER); [0, 1].forEach((i) => box(x + .3, 2.4, z + .3 + i * 3, x + .34, 3.6, z + 3 + i * 3, '#33211a', LEATHER));
    box(x + .3, .5, z, X - .3, 1, Z, W, LEATHER); box(X - .35, 0, z - .1, X, 1.95, Z + .1, W, LEATHER, { top: '#3a251c' }); box(X, .35, z + .3, X + .04, 1.65, m - .15, '#33211a', LEATHER); box(X, .35, m + .15, X + .04, 1.65, Z - .3, '#33211a', LEATHER);
    soft(x + .3, 1, z + .05, X - .37, 2.05, Z - .05, '#9a7340', PATTERN, .3); [0, 1].forEach((i) => soft(x + .4, 1.9, z + .4 + i * 2.9, x + 1.9, 2.55, z + 3.1 + i * 2.9, '#8a6a3c', PATTERN, .3)); [-.75, .75].forEach((d) => set(x + 2.1, m + d, .78 + d * .3, () => soft(-.65, 2.05, -.65, .65, 2.75, .65, '#dd5716', CARPET, .3))); soft(X - 2, 1.95, z + .1, X - .7, 2.16, Z - .1, '#dd5716', CARPET, .1);
  }
  function guestBed(r) {   // head to the east: a wall of dark planks with two small lamps, a striped cover
    const x = r[0], X = r[0] + r[2], z = r[1], Z = z + r[3], m = (z + Z) / 2; box(X - .25, 0, z - 1.1, X - .02, 3.1, Z + 1.1, '#3a2b24', WOOD, { top: '#4c392f' }); box(x + .1, .3, z + .1, X - .3, .9, Z - .1, '#23345a', CARPET);
    [[0, .3, '#e4dcc6'], [.3, .62, '#2b3f63'], [.62, .8, '#c2322a']].forEach((q) => soft(x + r[2] * q[0], .5, z - .04, x + r[2] * q[1] + .12, 1.98, Z + .04, q[2], CARPET, .2)); soft(X - 1.5, .6, z, X - .28, 1.9, Z, '#ece7da', CARPET, .2); [0, 1].forEach((i) => soft(X - 1.55, 1.85, z + .2 + i * 2.2, X - .4, 2.45, z + 2.2 + i * 2.2, i ? '#c9ae84' : '#e8dfcb', CARPET, .3));
    [z - .75, Z + .75].forEach((q) => { cone(X - .55, q, .5, .5, 1.75, 1.85, '#4c392f', WOOD); box(X - .4, 2.5, q - .03, X - .25, 2.56, q + .03, '#b08a3c', STEEL); cone(X - .5, q, .26, .1, 2.3, 2.55, '#1b1c1e'); }); picture(true, H2(35.17), -1, m - 2.1, m + 2.1, 3.25, TOP - .05, '#7a3317', '#241c18'); for (let i = 0; i < 9; i++) onWall(true, H2(35.17), -1, m - 1.8 + i * .42, m - 1.55 + i * .42, 3.45, 4.2 - (i % 3) * .2, .13, i % 2 ? '#b8893a' : '#8c4a22', STEEL);
  }
  const H2 = P.H;
  // Drawn only: nothing in the house reports whether it burns, so it never shows a flame.
  function hearth(r) { const w = r[0] + r[2], m = r[1] + r[3] / 2, f = w - .42, W = '#f7f5f0', T = '#fffdf8';   // w: the wall behind it, f: the face of the surround
    rbox(r, 0, .4, '#a85a3c', BRICK, { top: '#b0644a' }); box(f, .4, m - 2.2, w, 2.2, m + 2.2, W, PLAIN, { top: T });
    box(f - .05, .4, m - 1.45, f, 1.8, m + 1.45, '#15171a', LEATHER); box(f - .07, .72, m - 1.15, f - .05, 1.5, m + 1.15, '#3a2a22'); [-.6, .05, .5].forEach((d, i) => box(f - .1, .74 + i * .1, m + d - .5, f - .07, .86 + i * .1, m + d + .45, '#8a6a4d', WOOD));
    [.48, .58, 1.6, 1.7].forEach((y) => box(f - .08, y, m - 1.3, f - .05, y + .04, m + 1.3, '#5b6066', STEEL));
    for (let i = 0; i < 15; i++) box(f - .14, 2.06, m - 2.17 + i * .3, f, 2.2, m - 2.03 + i * .3, W); box(f - .32, 2.2, m - 2.5, w, 2.38, m + 2.5, W, PLAIN, { top: T }); }
  /* The back deck and the bed below it. The torches, the rope light and the television out there report nothing, so they are never shown lit. */
  function deck() {
    const H = P.H, D = P.yard.find((y) => y.kind === 'deck'), st2 = P.yard.find((y) => y.kind === 'steps' && y.rect[1] > 20); if (!D) return; const xs = D.poly.map((q) => q[0]), zs = D.poly.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), T = '#b89a72', s0 = st2 ? st2.rect[0] : x0, s1 = st2 ? st2.rect[0] + st2.rect[2] : x0;
    const rail = (a, b, v, c) => { if (b - a < .3) return; const put = (u0, u1, y0, y1, t, col) => (v ? box(c - t, y0, u0, c + t, y1, u1, col, PLAIN) : box(u0, y0, c - t, u1, y1, c + t, col, PLAIN)); put(a, b, 2.45, 2.6, .2, T); put(a, b, .25, .36, .06, T); for (let u = a + .3; u < b; u += .5) put(u, u + .11, .3, 2.45, .05, '#a98c66'); const n = Math.ceil((b - a) / 5); for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; put(u - .15, u + .15, -.6, 2.7, .15, '#a98c66'); } };
    rail(x0, s0, false, z1 - .15); rail(s1, x1, false, z1 - .15); rail(z0 + .3, z1, true, x1 - .15); rail(P.ED + P.KJ + .3, z1, true, x0 + .15);
    [H(14), H(20), H(26), H(32)].forEach((x) => { cone(x, z1 - .15, .05, .05, 2.6, 4.4, '#5b4630'); cone(x, z1 - .15, .12, .2, 4.4, 4.8, '#8c6a3c'); }); [[H(17), '#f2f1ec'], [H(23), '#f2f1ec'], [H(29), '#e7e4da']].forEach((q) => plant(q[0], z1 - .2, 2.6, .8, q[1])); plant(x1 - 1, z1 - 1.2, 0, 1.6, '#1d2023');
    const tx = H(25), tz = 34.6; cone(tx, tz, .12, .12, 0, 2.3, '#4b443c'); ringOf([[2.1, 1.7, 2.3, 0], [2.1, 1.7, 2.4, 1], [0, 0, 2.4, 1]], tx, tz, 24, rgb('#6b6258'), STONE); [.5, 2.1, 3.7, 5.3].forEach((t) => set(tx + 2.9 * Math.cos(t), tz + 2.6 * Math.sin(t), t + Math.PI, () => { cone(0, 0, .6, .5, 0, .15, '#57493a'); cone(0, 0, .1, .1, .1, 1.3, '#57493a'); soft(-.8, 1.25, -.8, .8, 1.6, .8, '#c3a77c', CARPET); soft(-.95, 1.4, -.75, -.68, 3.3, .75, '#c3a77c', CARPET); }));
    const shadeOf = (x, z, r, y, col) => { cone(x, z, .07, .07, 0, y + 1.1, '#4b443c'); const c = rgb(col), p = (i) => [x + r * Math.cos(i / 8 * 6.2832), y, z + r * Math.sin(i / 8 * 6.2832)]; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.2832; quad([x, y + 1.1, z], p(i), p(i + 1), [x, y + 1.1, z], [Math.cos(a) * .35, .93, Math.sin(a) * .35], i % 2 ? c : c.map((v) => v * .9), PLAIN); } }; shadeOf(tx, tz, 3.4, 6, '#c9ad80');
    set(H(12.6), 35.4, 0, () => { box(-1.9, .35, -.6, 1.9, 3, .6, '#b9a688'); box(-2.1, 3, -.8, 2.1, 3.12, .8, '#cbb99c'); [[-1.8, -.5], [1.6, -.5], [-1.8, .4], [1.6, .4]].forEach((c) => cone(c[0] + .1, c[1] + .05, .13, .13, 0, .35, '#1d2023')); }); [H(10.4), H(15.2)].forEach((x, i) => set(x, 36.6, i ? 2.6 : .5, () => { box(-.7, 1.2, -.7, .7, 1.28, .7, '#2558b8', CARPET); box(-.78, 1.2, -.7, -.7, 3, .7, '#2558b8', CARPET); [[-.7, -.7], [.6, -.7], [-.7, .62], [.6, .62]].forEach((c) => box(c[0], 0, c[1], c[0] + .08, 1.8, c[1] + .08, '#202327')); }));
    box(H(29.7), 2.3, P.ED + .27, H(32.7), 4.1, P.ED + .42, '#101316', LEATHER);
    flat([[H(12.2), z1], [x1, z1], [x1, z1 + 1.9], [H(12.2), z1 + 1.9]], GROUND + .05, '#6b6156', STONE); for (let x = H(13.4), i = 0; x < x1 - .5; x += 2.7, i++) ball(x, GROUND + .55, z1 + .95 + (i % 2) * .25, .62 + (i % 3) * .1, .6, i % 3 ? '#3f7038' : '#4d7f3c');
    [[8.8, 43.4], [10.6, 45], [12.8, 46.1], [15.2, 46.8], [17.8, 47.2], [20.4, 47.2], [23, 46.9], [25.6, 46.2], [28, 45.2], [30.2, 43.9], [32, 42.4]].forEach((q, i) => ringOf([[.85, .6, GROUND + .02, 0], [.82, .57, GROUND + .1, 1], [0, 0, GROUND + .1, 1]], H(q[0]), q[1], 9, rgb(i % 2 ? '#b8b0a0' : '#a8a194'), CONCRETE));
  }

  /* ---------- 4. What changes: doors, the garage door, screens, water ---------- */
  const live = () => window.hccLive || {}, S = () => (live().states && live().states()) || null, st = (id) => { const s = S(); return s && s[id]; };
  const isOn = (id) => { const e = st(id); return !!e && e.state === 'on'; }, res = (n) => (live().get && live().get(n)) || null;
  const CANS = { 16: 'light.bedroom_cans', 17: 'light.kitchen_dining_room_cans', 18: 'light.livingroom_cans', 19: 'switch.masterbath_cans' }, LAMPS = { 21: 'switch.bed_lamp_socket_1', 22: 'switch.smart_socket_2_socket_1' };
  const SENSOR = { front: 'binary_sensor.front_door_contact', deck: 'binary_sensor.back_deck_door_contact', man: 'binary_sensor.garage_man_door_contact' };
  const TV = ['media_player.bedroom_apple_tv', 'media_player.fire_tv_viewing_room'], tvs = P.fixtures.filter((x) => x.kind === 'tv');
  const doorNow = (id) => { const e = st(SENSOR[id]); return !e || !/^(on|off)$/.test(e.state) ? null : e.state === 'on' ? 1 : 0; };
  const garageNow = () => { const e = st('cover.garage_door'); return !e || /unavailable|unknown/.test(e.state) ? null : e.state === 'closed' ? 0 : /ing$/.test(e.state) ? .5 : 1; };
  const wet = () => devs().filter((d) => { const r = res(d.n); return d.cat === 'LEA' && r && r.lvl === 'alarm'; });
  const target = () => ({ front: doorNow('front') || 0, deck: doorNow('deck') || 0, man: doorNow('man') || 0, garage: garageNow() || 0, pantry: pick === 'laundry' ? 1 : 0 });
  const swing = { front: 0, deck: 0, man: 0, garage: 0, pantry: 0 };   // where each door stands in the drawing: 0 shut, 1 open
  function moving() {
    buf = [];
    P.doors.forEach((d) => { if (!SENSOR[d.id]) return;
      const g = seg(d.gap), c = ext.find((e) => e.v === g.v && Math.abs(e.c - g.c) <= .9).c, a = d.a.slice(), b = d.b.slice(); a[g.v ? 0 : 1] = b[g.v ? 0 : 1] = c;
      const x = b[0] - a[0], z = b[1] - a[1], into = g.v ? [1, 0] : [0, d.id === 'deck' ? -1 : 1], way = Math.sign(x * into[1] - z * into[0]) || 1, tx = g.v ? .09 : 0, tz = g.v ? 0 : .09;
      box(Math.min(a[0], b[0]) - tx, 0, Math.min(a[1], b[1]) - tz, Math.max(a[0], b[0]) + tx, TOP - .1, Math.max(a[1], b[1]) + tz, doorNow(d.id) === null ? '#8b9096' : d.id === 'front' ? '#7c2f24' : '#dfe3e6', PLAIN, { turn: way * swing[d.id] * 1.35, at: a, top: '#f1ece2' });
      if (swing[d.id] > .02) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; quad([m[0] - 1.6, .04, m[1] - 1.6], [m[0] + 1.6, .04, m[1] - 1.6], [m[0] + 1.6, .04, m[1] + 1.6], [m[0] - 1.6, .04, m[1] + 1.6], [0, 1, 0], rgb('#ffa51f'), GLOW); } });
    // The pantry doors have no sensor: they stand shut and open while the pantry is the room you look at.
    P.doors.forEach((d) => { if (!/^laundry/.test(d.id)) return; const l = d.a[0] < d.b[0], x0 = Math.min(d.a[0], d.b[0]) + (l ? .14 : .02), x1 = Math.max(d.a[0], d.b[0]) - (l ? .02 : .14), z = d.a[1], o = { turn: (l ? 1 : -1) * swing.pantry * 1.7, at: [d.a[0], z] }, m = (x0 + x1) / 2;
      box(x0, .04, z - .07, x1, TOP - .1, z + .07, '#4a3524', PLAIN, o); [[x0 + .16, m - .07], [m + .07, x1 - .16]].forEach((q) => [[.4, 1.7], [1.95, 3.25], [3.5, 4.2]].forEach((y) => box(q[0], y[0], z - .1, q[1], y[1], z + .1, '#5b4330', PLAIN, o))); box(l ? x1 - .16 : x0 + .06, 2.05, z - .16, l ? x1 - .06 : x0 + .16, 2.17, z + .16, '#d8cba6', STEEL, o); });
    const g = seg(P.bigDoors.find((d) => d.id === 'garage-door').seg), s = swing.garage, y0 = GROUND + s * (TOP - GROUND - .5), h = (TOP - y0) / 4;
    if (s < .98) for (let i = 0; i < 4; i++) box(g.a, y0 + i * h, g.c - .12, g.b, y0 + (i + 1) * h - .06, g.c + .12, garageNow() === null ? '#8b9096' : '#f0f1ef', PLAIN, { top: '#dcdedb' });
    if (s < .98) for (let i = 0; i < 4; i++) { const a = y0 + i * h, e = a + h - .06; box(g.a + .02, a + .02, g.c + .12, g.b - .02, e, g.c + .15, '#26282b'); if (i === 2) for (let k = 0; k < 4; k++) { const x = g.a + .5 + k * 2.15, q = Math.min(h - .25, .7); box(x, a + .12, g.c + .15, x + 1.6, a + .12 + q, g.c + .18, '#b3262b'); box(x + .12, a + .22, g.c + .18, x + 1.48, a + .02 + q, g.c + .2, '#9fb4bd'); } }   // inside: black, with red window frames
    if (s > .3) { box(g.a, TOP - .2, g.c, g.b, TOP - .05, g.c + 5 * s, '#e3e5e3'); quad([g.a, GROUND + .1, g.c - 3], [g.b, GROUND + .1, g.c - 3], [g.b, GROUND + .1, g.c], [g.a, GROUND + .1, g.c], [0, 1, 0], rgb('#ffa51f'), GLOW); }
    tvs.forEach((x, i) => { const e = st(TV[i]), r = x.rect, y = x.over ? 2.6 : 2; box(r[0], y, r[1], r[0] + r[2], TOP - .1, r[1] + r[3], '#101316'); if (e && /^(playing|paused|on|idle)$/.test(e.state)) box(r[0] - .06, y + .15, r[1] + .15, r[0], TOP - .25, r[1] + r[3] - .15, e.state === 'playing' ? '#9fd0ff' : '#4f7fb0', GLOW); });
    // The lamps themselves: two bedside lamps, and the ceiling lights where the ceiling would be. A lit one glows, in the color of its brightness.
    Object.keys(LAMPS).forEach((n) => { const d = devs().find((x) => x.n === +n), on = isOn(LAMPS[n]); if (!d) return; lamp(d.x, d.y, 2.1, 1.6, on); });
    Object.keys(CANS).forEach((n) => { const at = devs().find((x) => x.n === +n); if (!isOn(CANS[n]) || !P.cans[n] || !at || (look !== 'lamps' && !(pick && placeAt(at.x, at.y) === pick))) return;   // the ceiling is cut away: from above they would hang in the air, so only in their own room or the lamp view
      const a = st(CANS[n]).attributes || {}, b = a.brightness != null ? .8 + .2 * a.brightness / 255 : 1, c = '#' + [255, 236, 190].map((v) => Math.round(v * b).toString(16).padStart(2, '0')).join(''); P.cans[n].forEach((p) => tube(p[0], p[1], .3, TOP - .06, TOP, c, GLOW)); });
    wet().forEach((d) => { const r = room(placeAt(d.x, d.y)); if (r) flat(polyOf(r), .03, '#2f8dff', GLOW); });
    // One thing at a time: the floor of every room that has it takes the color of its answer.
    if (look) ORDER.forEach((id) => { const r = room(id), q = r && !wet().some((d) => placeAt(d.x, d.y) === id) && seen(id); if (q && TINTS[q.cls]) flat(polyOf(r), id === 'garage' || id === 'porch' ? .02 : .03, TINTS[q.cls], TINT); });
    // The room that is open in the list gets a line on top of its walls.
    if (pick && room(pick)) polyOf(room(pick)).forEach((p, i, a) => slab(edge(p, a[(i + 1) % a.length]), .16, TOP + .02, TOP + .16, '#ffc14d', GLOW));
    // Glass last: it lets the rest through.
    const pane = (w) => slab(w, .05, w.y || 0, TOP - .1, '#bfe0ef', GLASS), fd = P.doors.find((d) => d.id === 'front'), fg = seg(fd.gap), leaf = Math.max(fd.a[0], fd.b[0]), sl = P.bigDoors.find((d) => d.id === 'kitchen-deck');
    wins.forEach((w) => pane(Object.assign({ y: 2.22 }, w))); if (fg.b - leaf > .3) pane({ v: false, c: fg.c, a: leaf + .1, b: fg.b }); if (sl) pane(seg(sl.seg));
  }

  /* ---------- 4b. Air: waves run down every duct to its register and rise from it while the heat or the A/C blows ----------
     Only when the thermostat reports that it heats or cools, not when it is merely set to. The ducts lie under the floor, so they are drawn on it. */
  const AIRS = { heat: '#ff8a3a', cool: '#5fd0ff', fan: '#e6edf2' }, blowing = () => (S() && live().air && live().air()) || '';
  function airs(t) {
    buf = []; const a = !look || look === 'heat' ? blowing() : '', runs = [trunk()].concat(vents()); if (!a && look !== 'heat') return;
    runs.forEach((r) => { const w = r.size / 24; for (let i = 0; i < r.path.length - 1; i++) { const p = r.path[i], q = r.path[i + 1]; box(Math.min(p[0], q[0]) - w, .04, Math.min(p[1], q[1]) - w, Math.max(p[0], q[0]) + w, .045, Math.max(p[1], q[1]) + w, '#4d6475', GLASS); } });
    if (!a) return;
    const col = rgb(AIRS[a]);
    runs.forEach((r, k) => {   // k 0 is the trunk: two waves side by side
      let done = 0; const D = .2;
      for (let i = 0; i < r.path.length - 1; i++) { const p = r.path[i], q = r.path[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len;
        const at = (s, o) => { const v = o + .2 * Math.sin((done + s) * 2.4 - t * 3); return [p[0] + ux * s - uz * v, .07, p[1] + uz * s + ux * v]; };
        for (let s = 0; s < len; s += D) { const e = Math.min(len, s + D), g = (((done + s - t * 3.2) % 3) + 3) % 3; if (g > 1.9) continue; const w = .11 * Math.sin((g + .15) / 2.1 * Math.PI) + .02; (k ? [0] : [-.32, .32]).forEach((o) => quad(at(s, o - w), at(e, o - w), at(e, o + w), at(s, o + w), [0, 1, 0], col, GLOW)); }
        done += len; }
      if (k) { const v = r.path[r.path.length - 1];   // out of the register and up
        for (let i = -1; i < 2; i++) for (let y = 0; y < 2.4; y += .2) { const g = (((y - t * 1.5 + i * .5) % 1.6) + 1.6) % 1.6; if (g > 1.05) continue; const x = (h) => v[0] + i * .36 + .13 * Math.sin(h * 3.4 - t * 3 + i), w = .07 * (1 - y / 3), z = v[1];
          quad([x(y) - w, y + .08, z], [x(y) + w, y + .08, z], [x(y + .2) + w, y + .28, z], [x(y + .2) - w, y + .28, z], [0, 1, 0], col, GLOW); quad([x(y), y + .08, z - w], [x(y), y + .08, z + w], [x(y + .2), y + .28, z + w], [x(y + .2), y + .28, z - w], [0, 1, 0], col, GLOW); } }
    });
  }

  /* ---------- 5. Light: how far each lamp reaches, worked out once per lamp on the floor plan ----------
     A lamp lights what it can see. Walls stop it, doorways and the half wall let it through, so the kitchen lamps
     fall into the living room and a bedroom lamp makes a wedge in the hallway. */
  const LX = -8, LZ = -12, LW = 71, LH = 58, Q = 4, GW = LW * Q, GH = LH * Q, reach = {}, shade = new Uint8Array(GW * GH), light = new Uint8Array(GW * GH * 4);
  function spread(key, spots, R) {
    if (reach[key]) return reach[key];
    const m = new Float32Array(GW * GH);
    spots.forEach((s) => {
      const near = solid.filter((w) => (w.v ? Math.abs(w.c - s[0]) < R && w.b > s[1] - R && w.a < s[1] + R : Math.abs(w.c - s[1]) < R && w.b > s[0] - R && w.a < s[0] + R));
      const sees = (u, v) => { for (let i = 0; i < near.length; i++) { const w = near[i], p = w.v ? s[0] : s[1], q = w.v ? u : v; if ((p - w.c) * (q - w.c) >= 0) continue; const r = w.v ? s[1] : s[0], t = r + ((w.v ? v : u) - r) * (w.c - p) / (q - p); if (t > w.a && t < w.b) return false; } return true; };
      const x0 = Math.max(0, Math.floor((s[0] - R - LX) * Q)), x1 = Math.min(GW - 1, (s[0] + R - LX) * Q), z0 = Math.max(0, Math.floor((s[1] - R - LZ) * Q)), z1 = Math.min(GH - 1, (s[1] + R - LZ) * Q);
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const u = LX + (i + .5) / Q, v = LZ + (j + .5) / Q, d = Math.hypot(u - s[0], v - s[1]); if (d < R && sees(u, v)) { const e = 1 - d / R; m[j * GW + i] += e * e / (1 + d * d * .045); } }
    });
    return (reach[key] = m);
  }
  // Soft shade where a floor meets a wall.
  function corners() { for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = LX + (i + .5) / Q, z = LZ + (j + .5) / Q; let d = 9; for (let n = 0; n < all.length; n++) { const w = all[n], a = w.v ? z : x, c = w.v ? x : z; d = Math.min(d, Math.hypot(Math.max(0, w.a - a, a - w.b), c - w.c)); } shade[j * GW + i] = 255 * Math.min(1, .45 + .55 * Math.sqrt(Math.min(1, d / 2.2))); }
    const R = 1.3, soft2 = new Float32Array(GW * GH).fill(1); feet.forEach((q) => { const dx = q[2] - q[0], dz = q[3] - q[1], l = dx * dx + dz * dz || 1e-6; for (let j = Math.max(0, Math.floor((Math.min(q[1], q[3]) - R - LZ) * Q)); j < GH && LZ + j / Q < Math.max(q[1], q[3]) + R; j++) for (let i = Math.max(0, Math.floor((Math.min(q[0], q[2]) - R - LX) * Q)); i < GW && LX + i / Q < Math.max(q[0], q[2]) + R; i++) { const x = LX + (i + .5) / Q, z = LZ + (j + .5) / Q, k = Math.max(0, Math.min(1, ((x - q[0]) * dx + (z - q[1]) * dz) / l)), d = Math.hypot(x - q[0] - k * dx, z - q[1] - k * dz), v = .5 + .5 * Math.min(1, d / R), n = j * GW + i; if (v < soft2[n]) soft2[n] = v; } }); for (let n = 0; n < GW * GH; n++) shade[n] *= soft2[n]; }
  let lit = null;
  function lampsOn() {
    const L = [], b = (id) => { const e = st(id), a = e && e.attributes; return a && a.brightness != null ? .25 + .75 * a.brightness / 255 : 1; };
    Object.keys(CANS).forEach((n) => { if (P.cans[n] && isOn(CANS[n])) L.push([n, P.cans[n], 13, [1, .72, .38], (n === '19' ? 1 : .62) * b(CANS[n])]); });
    Object.keys(LAMPS).forEach((n) => { const d = devs().find((x) => x.n === +n); if (d && isOn(LAMPS[n])) L.push([n + '@' + d.x + '/' + d.y, [[d.x + .1, d.y]], 15, [1, .62, .28], 2.6]); });
    tvs.forEach((x, i) => { const e = st(TV[i]), r = x.rect; if (e && e.state === 'playing') L.push(['tv' + i, [[r[0] - .3, r[1] + r[3] / 2]], 11, [.3, .55, 1], .9]); });
    return L;
  }
  const lampKey = (L) => L.map((l) => l[0] + ':' + l[4].toFixed(2)).join();
  function shine() {   // the light on the floor plan; true when it changed
    const L = lampsOn(), key = lampKey(L); if (key === lit) return false; lit = key;
    const sum = new Float32Array(GW * GH * 3); L.forEach((l) => { const m = spread(l[0], l[1], l[2]); for (let i = 0; i < m.length; i++) if (m[i]) for (let c = 0; c < 3; c++) sum[i * 3 + c] += m[i] * l[3][c] * l[4]; });
    for (let i = 0; i < GW * GH; i++) { for (let c = 0; c < 3; c++) light[i * 4 + c] = 255 * Math.sqrt(Math.min(1, sum[i * 3 + c] / 2.5)); light[i * 4 + 3] = shade[i]; }
    return true;
  }

  /* ---------- 6. Drawing ---------- */
  const VS = 'attribute vec3 p,n,c;attribute float m;uniform mat4 M;varying vec3 P,N0,C;varying float K;void main(){P=p;N0=n;C=c;K=m;gl_Position=M*vec4(p,1.);}';
  const FS = 'precision highp float;uniform sampler2D T;uniform vec4 G,B;uniform vec3 amb,sun,dir,eye;uniform float px;varying vec3 P,N0,C;varying float K;'
    + 'float h(vec2 v){return fract(sin(dot(v,vec2(12.99,78.23)))*43758.55);}float ns(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}'
    + 'float ln(float v,float s,float w){float d=(.5-abs(fract(v/s)-.5))*s;return (1.-smoothstep(w,w+px*1.3,d))*clamp(w*2.6/px,0.,1.);}'
    + 'void main(){vec3 c=C,N=normalize(N0);float gl=.05;vec2 u=abs(N.y)>.5?P.xz:abs(N.x)>.5?P.zy:P.xy;float a=1.,far=1.-smoothstep(33.,47.,length((P.xz-vec2(27.,17.))*vec2(.9,1.)));'
    + 'if(K>7.5&&K<8.5){gl_FragColor=vec4(pow(c,vec3(.4545)),1.);return;}'
    + 'if(K>9.5&&K<10.5){gl_FragColor=vec4(pow(c,vec3(.4545))*.58,.58);return;}'
    + 'if(K>8.5&&K<9.5){a=.26;gl=1.;}'
    + 'else if(K>.5&&K<1.5){float r=floor(u.y/.45),s=floor((u.x+h(vec2(r,3.))*7.)/4.5);c*=.72+.5*h(vec2(r,s))+.12*ns(vec2(u.x*2.,u.y*22.));c*=1.-.45*ln(u.y,.45,.012);gl=.3;}'
    + 'else if(K<2.5&&K>1.5){c*=.95+.08*h(floor(u));float v=ns(u*1.6+3.*ns(u*1.1));c*=1.-.22*smoothstep(.06,0.,abs(v-.5));c*=1.-.3*max(ln(u.x,1.,.02),ln(u.y,1.,.02));gl=.35;}'
    + 'else if(K<3.5&&K>2.5){c*=.9+.12*ns(u*9.)+.06*ns(u*1.3);}'
    + 'else if(K<4.5&&K>3.5){c*=.86+.16*ns(u*1.1)+.08*ns(u*7.);if(P.z<-8.3)a=far;}'
    + 'else if(K<5.5&&K>4.5){float r=floor(u.y/.27),o=mod(r,2.)*.4;c*=.78+.4*h(vec2(r,floor((u.x+o)/.8)));c=mix(c,vec3(.55,.5,.44),.7*max(ln(u.y,.27,.02),ln(u.x+o,.8,.02)));}'
    + 'else if(K<6.5&&K>5.5){c*=.66+.4*ns(u*.55)+.28*ns(u*3.1);a=far;}'
    + 'else if(K>10.5&&K<11.5){float v=ns(u*4.5+3.*ns(u*2.6)),q=ns(u*16.);c*=.62+.42*smoothstep(.2,.8,v)*(.7+.6*q);c=mix(c,vec3(.85,.8,.7),.35*smoothstep(.05,0.,abs(v-.5)));gl=.8;}'
    + 'else if(K>11.5&&K<12.5){c*=.8+.25*ns(P.xz*2.+P.y)+.12*ns(u*14.);gl=.4;}'
    + 'else if(K>12.5&&K<13.5){c*=.72+.3*ns(u*1.2)+.5*step(.86,h(floor(u*11.)));gl=.3;}'
    + 'else if(K>13.5&&K<14.5){vec2 q=fract(u/1.7)-.5;float r=length(q),g=atan(q.y,q.x),w=smoothstep(-.5,.5,sin(r*22.+1.2*sin(g*6.))+.8*(ns(u*7.)-.5));c*=mix(.62,1.08,w)*(.9+.2*ns(u*12.));}'
    + 'else if(K>14.5&&K<15.5){c*=.86+.22*ns(vec2(u.x*1.5,u.y*30.));gl=.9;}'
    + 'else if(K>15.5&&K<16.5){float r=floor(u.y/.13);c*=.45+1.*h(vec2(r,floor(u.x/.5+h(vec2(r,2.))*3.)))*(.6+.6*ns(u*12.));}'
    + 'else if(K>16.5){c*=.6+.75*ns(P.xz*8.+P.y*5.);}'
    + 'else if(K>6.5&&K<7.5){c*=.8+.3*h(vec2(floor(u.x/.5),1.));c*=1.-.5*ln(u.x,.5,.03);}'
    + 'vec4 t=texture2D(T,(P.xz+N.xz*.42-G.xy)*G.zw);vec3 l=t.rgb*t.rgb*2.5;float up=step(.5,N.y),in_=step(-.5,P.y),cap=up*step(4.3,P.y);'
    + 'float o=mix(mix(t.a,1.,.55),t.a,up);o=mix(o,1.,cap);o=mix(o,1.,up*smoothstep(.3,1.1,P.y)*.75);if(up<.5)o*=mix(.72,1.,smoothstep(0.,2.6,P.y));'
    + 'vec3 w=amb*(.62+.38*N.y+.12*N.x)*o+sun*max(dot(N,dir),0.)*mix(1.,o,.6)+l*mix(1.15,.42,cap)*mix(.7,1.,up)*in_;vec2 bi=smoothstep(B.xy-.4,B.xy,P.xz)*(1.-smoothstep(B.zw,B.zw+.4,P.xz));w+=vec3(.46,.45,.43)*bi.x*bi.y*in_*(1.-amb.x*1.6)*o*(.75+.25*N.y+.1*N.x);'
    + 'vec3 V=normalize(eye-P);float fr=pow(1.-max(dot(N,V),0.),3.);c*=w;c+=gl*(sun*pow(max(dot(N,normalize(dir+V)),0.),36.)*.5+amb*(.05+.3*fr)*o+l*.07*in_*up);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.4545));c+=(h(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(c*a,a);}';
  let U = {}, vb1, vb2, vb3, n1 = 0, n2 = 0, tex, lost = false;
  function setup() {
    const prog = gl.createProgram(), sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); };
    sh(gl.VERTEX_SHADER, VS); sh(gl.FRAGMENT_SHADER, FS); ['p', 'n', 'c', 'm'].forEach((a, i) => gl.bindAttribLocation(prog, i, a)); gl.linkProgram(prog); gl.useProgram(prog);
    ['M', 'T', 'G', 'B', 'amb', 'sun', 'dir', 'eye', 'px'].forEach((x) => { U[x] = gl.getUniformLocation(prog, x); });
    vb1 = gl.createBuffer(); vb2 = gl.createBuffer(); vb3 = gl.createBuffer(); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]));
    house(); n1 = buf.length / 10; gl.bindBuffer(gl.ARRAY_BUFFER, vb1); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(buf), gl.STATIC_DRAW); lit = null;
  }
  // Day and night from the sun over the house (Home Assistant's sun.sun): height and direction.
  function sky() {
    const e = st('sun.sun'), a = (e && e.attributes) || {}, el = a.elevation == null ? (e && e.state === 'above_horizon' ? 30 : -20) : +a.elevation, az = (+a.azimuth || 180) * Math.PI / 180, h = Math.max(.35, el * Math.PI / 180);
    return { d: Math.max(0, Math.min(1, (el + 6) / 16)), dir: [Math.sin(az) * Math.cos(h), Math.sin(h), -Math.cos(az) * Math.cos(h)] };
  }
  let view = null, mat = null, W = 0, H = 0, yaw = null, pitch = .92, zoom = 1, pick = null, anim = 0, waiting = false, drawn = '';
  function matrix(v) {   // the viewpoint: turned around the house, looking down at it
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), F = [-sy * cp, -sp, -cy * cp], R = [cy, 0, -sy], Up = [-sy * sp, cp, -cy * sp], E = [v.x - F[0] * v.dist, 1 - F[1] * v.dist, v.z - F[2] * v.dist];
    const row = (a) => [a[0], a[1], a[2], -(a[0] * E[0] + a[1] * E[1] + a[2] * E[2])], rx = row(R), ry = row(Up), rz = row(F), z = 1 / Math.tan(.24), as = W / H, n = Math.max(1, v.dist - 70), r = v.dist + 90, sx = as > 1 ? z / as : z, sY = as > 1 ? z : z * as, m = [];
    for (let i = 0; i < 4; i++) { const w = rz[i]; m.push(rx[i] * sx + w * v.ox, ry[i] * sY + w * v.oy, w * (r + n) / (r - n) - (i === 3 ? 2 * r * n / (r - n) : 0), w); }
    return m;
  }
  const spot = (m, x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w]; };
  // Fill the free part of the screen (what the words and the list leave) with the house, or with one room.
  function fit(v, id) {
    const r = id && room(id), pts = [], ext2 = (a) => [Math.min(...a), Math.max(...a)], span = (m) => { const q = pts.map((p) => spot(m, p[0], p[1], p[2])); return ext2(q.map((a) => a[0])).concat(ext2(q.map((a) => a[1]))); };
    (r ? polyOf(r) : id === 'out' ? [[-4, -8], [62, -8], [62, 45], [-4, 45]] : P.outline.concat([[54, 38.5], [22.5, 38.5]])).forEach((p) => { pts.push([p[0], 0, p[1]], [p[0], TOP, p[1]]); });
    const xs = ext2(pts.map((p) => p[0])), zs = ext2(pts.map((p) => p[2])); v.x = (xs[0] + xs[1]) / 2; v.z = (zs[0] + zs[1]) / 2; v.ox = v.oy = 0;
    const free = { l: 14, r: 14, t: Math.min(H * .35, head.offsetHeight + 22), b: foot() + 16 }; if (!list.hidden) { if (wide()) free.r = list.offsetWidth + 24; else free.b = list.offsetHeight + 10; }
    const fw = Math.max(80, W - free.l - free.r) / W * 2, fh = Math.max(80, H - free.t - free.b) / H * 2; let lo = 8, hi = 400;
    for (let i = 0; i < 22; i++) { v.dist = (lo + hi) / 2; const b = span(matrix(v)); if (b[1] - b[0] > fw || b[3] - b[2] > fh) lo = v.dist; else hi = v.dist; }
    v.dist = Math.max(r ? 40 : 0, hi * (r ? 1.25 : 1)) / zoom; const b = span(matrix(v)); v.ox = (free.l - free.r) / W - (b[0] + b[1]) / 2; v.oy = (free.b - free.t) / H - (b[2] + b[3]) / 2; return v;
  }
  const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches, wide = () => W >= 700;
  function draw() {
    waiting = false; if (lost || !showing() || !W || !view) return;
    if (shine()) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, light); }
    moving(); n2 = buf.length / 10; gl.bindBuffer(gl.ARRAY_BUFFER, vb2); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(buf), gl.DYNAMIC_DRAW);
    mat = matrix(view); paint(); tags(); window.hccHouse.frames++; blow();
  }
  function paint() {
    airs(still() ? .4 : performance.now() / 1000); const n3 = buf.length / 10; if (n3) { gl.bindBuffer(gl.ARRAY_BUFFER, vb3); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(buf), gl.DYNAMIC_DRAW); }
    const s = sky(), mix = (a, b) => a.map((v, i) => v + (b[i] - v) * s.d); if (body.classList.contains('h3-day') !== s.d > .5) body.classList.toggle('h3-day');
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(U.M, false, mat); gl.uniform1i(U.T, 0); gl.uniform4f(U.G, LX, LZ, 1 / LW, 1 / LH); { const p = pick && room(pick) ? polyOf(room(pick)) : null, a = p ? p.map((q) => q[0]) : [0], b = p ? p.map((q) => q[1]) : [0]; gl.uniform4f(U.B, p ? Math.min(...a) : 900, p ? Math.min(...b) : 900, p ? Math.max(...a) : 901, p ? Math.max(...b) : 901); }   // the picked room is bright enough to look into, whatever is lit
    gl.uniform3fv(U.amb, mix([.13, .17, .3], [.5, .53, .6])); gl.uniform3fv(U.sun, mix([.05, .07, .13], [.8, .7, .54])); gl.uniform3fv(U.dir, s.d > .05 ? s.dir : [-.4, .8, -.45]); gl.uniform3f(U.eye, view.x + Math.sin(view.yaw) * Math.cos(view.pitch) * view.dist, 1 + Math.sin(view.pitch) * view.dist, view.z + Math.cos(view.yaw) * Math.cos(view.pitch) * view.dist); gl.uniform1f(U.px, view.dist * .49 / Math.min(cv.width, cv.height));
    [[vb1, n1], [vb3, n3], [vb2, n2]].forEach((v) => { if (!v[1]) return; gl.bindBuffer(gl.ARRAY_BUFFER, v[0]); [3, 3, 3, 1].reduce((o, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); return o + n * 4; }, 0); gl.drawArrays(gl.TRIANGLES, 0, v[1]); });
  }
  // The waves move about 20 times a second, and only while air really blows and somebody can see it. After a minute without
  // a touch the page rests (plan-app.js) and they stand still, as on the blueprint.
  // An older tablet: if eight pictures in a row come too slowly (the air is drawn every 60 thousandths anyway), draw fewer dots, never fewer than one to a point.
  let sharp = 2, slow = [], last = 0;
  function pace(limit) { const t = performance.now(), gap = t - last; last = t; if (gap > 1500) { slow = []; return; } slow.push(gap); if (slow.length < 8) return; const mid = slow.sort((a, b) => a - b)[4]; slow = []; if (mid > limit && Math.min(window.devicePixelRatio || 1, sharp) > 1) { sharp = Math.max(1, Math.min(window.devicePixelRatio || 1, sharp) * .75); if (measure()) later(); } }
  let gust = 0, puffs = 0;
  const windy = () => showing() && W && view && !lost && !document.hidden && !still() && !body.classList.contains('still') && (!look || look === 'heat') && !!blowing();
  function blow() { if (gust || !windy()) return; gust = setTimeout(() => { requestAnimationFrame(() => { gust = 0; if (!windy()) return; if (!waiting) { paint(); puffs++; pace(95); } blow(); }); }, 50); }
  document.addEventListener('visibilitychange', () => blow()); new MutationObserver(() => blow()).observe(body, { attributes: true, attributeFilter: ['class'] });
  const later = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
  function go(ms) {   // move the viewpoint and the doors to where they belong
    if (!showing() || !W) return;
    if (yaw == null) yaw = Math.PI + (W < H * .8 ? 1.02 : .5);
    const to = fit({ yaw, pitch }, pick), from = view || to, want = target(), was = Object.assign({}, swing), t0 = performance.now(), len = still() || !view ? 0 : ms, me = ++anim;
    (function step() { if (me !== anim) return; const t = len ? Math.min(1, (performance.now() - t0) / len) : 1, e = t * t * (3 - 2 * t); view = {}; Object.keys(to).forEach((q) => { view[q] = from[q] + (to[q] - from[q]) * e; }); Object.keys(want).forEach((q) => { swing[q] = was[q] + (want[q] - was[q]) * e; }); draw(); if (len) pace(45); if (t < 1) requestAnimationFrame(step); })();
  }

  /* ---------- 6b. One thing at a time: lamps, doors, water, heat or batteries, room by room ----------
     Each says what the devices in the room answer. A room without such a device stays plain and carries no name. */
  const LOOKS = [['', 'All'], ['lamps', 'Lamps'], ['doors', 'Doors'], ['water', 'Water'], ['heat', 'Heat'], ['batteries', 'Batteries']], TINTS = { fine: '#2fae66', lit: '#ffb84d', open: '#ffc21a', warn: '#ff9d1c', mute: '#8b9096', heat: '#ff7a3c', cool: '#3aa0ff' };
  let look = '';
  const level = (id) => { const e = st(id), a = e && e.attributes; return a && a.brightness != null ? ' ' + Math.round(a.brightness / 2.55) + '%' : ''; }, dead = (e) => !e || /^(unavailable|unknown|)$/.test(e.state);
  const cell = (id) => inPlace(id).map((d) => live().battery && live().battery(d.n)).filter(Boolean);
  function seen(id) {
    const d = inPlace(id), gone = { cls: 'mute', rank: 3, say: 'not answering' }; if (!S()) return null;
    if (look === 'lamps') { const L = d.map((q) => CANS[q.n] || LAMPS[q.n]).filter(Boolean), on = L.filter(isOn); return !L.length ? null : on.length ? { cls: 'lit', rank: 4, say: on.length > 1 ? on.length + ' on' : 'on' + level(on[0]) } : L.some((e) => dead(st(e))) ? gone : { cls: 'off', rank: 1, say: 'off' }; }
    if (look === 'doors') { const k = { foyer: 'front', living: 'deck', garage: 'man' }[id]; if (!k) return null; const v = [doorNow(k)].concat(id === 'garage' ? [garageNow()] : []); return v.some((x) => x) ? { cls: 'open', rank: 4, say: v.indexOf(.5) >= 0 ? 'moving' : 'open' } : v.indexOf(null) >= 0 ? gone : { cls: 'fine', rank: 1, say: 'closed' }; }
    if (look === 'water') { const L = d.filter((q) => q.cat === 'LEA').map((q) => res(q.n)), pump = st('switch.hot_water_heater_socket_1'); if (id === 'garage') return dead(pump) ? gone : { cls: pump.state === 'on' ? 'heat' : 'off', rank: 1, say: 'hot water pump ' + pump.state };
      return !L.length ? null : L.some((r) => r && r.lvl === 'alarm') ? { cls: 'alarm', rank: 5, say: 'water' } : L.some((r) => !r || !r.lvl || r.lvl === 'down') ? gone : { cls: 'fine', rank: 1, say: 'dry' }; }
    if (look === 'heat') { const c = st('climate.hcc_thermostat'), a = (c && c.attributes) || {}, run = c && { heating: 'heat', cooling: 'cool' }[a.hvac_action], t = id === 'master' && temp('sensor.my_weather_station_inside_temperature'), o = id === 'out' && temp('sensor.my_weather_station_temperature');
      if (id === 'garage' || id === 'porch') return null; if (id === 'out') return o ? { cls: '', rank: 1, say: o } : gone; if (t) return { cls: run || 'fine', rank: 4, say: t };
      if (id === 'hall') return dead(c) ? gone : { cls: run || 'fine', rank: 4, say: c.state === 'off' ? 'thermostat off' : 'set to ' + Math.round(a.temperature) + '°' }; return id === 'master' ? gone : run ? { cls: run, rank: 0, say: '' } : null; }
    const B = cell(id); if (!B.length) return null; const low = B.reduce((p, q) => (q.pct != null && (p == null || q.pct < p) ? q.pct : p), null);
    return B.some((q) => q.low) ? { cls: 'warn', rank: 4, say: 'change one' + (B.some((q) => q.low && q.fell != null) ? ', fell to ' + Math.min(...B.filter((q) => q.low && q.fell != null).map((q) => q.fell)) + '%' : low == null ? '' : ', ' + low + '%') } : low == null || B.some((q) => q.gone) ? gone : { cls: 'fine', rank: 1, say: low + '%' };
  }
  function sayLook() {   // the same in one sentence for the whole house
    const ids = ORDER.map((id) => [id, seen(id)]).filter((x) => x[1]), of = (c) => ids.filter((x) => x[1].cls === c).map((x) => NAMES[x[0]]), and = (l) => l.join(', ').replace(/, ([^,]*)$/, ' and $1'), mute = of('mute'), tail = mute.length ? ' No answer from: ' + and(mute) + '.' : '';
    if (look === 'lamps') return (of('lit').length ? 'Lamps on: ' + and(of('lit')) + '.' : 'No lamp is on.') + tail;
    if (look === 'doors') return (of('open').length ? 'Open: ' + and(of('open')) + '.' : mute.length ? 'No door seen open.' : 'Every door is closed.') + tail;
    if (look === 'water') { const f = st('sensor.water_flow'), g = f ? parseFloat(f.state) : NaN; return (of('alarm').length ? 'Water on the floor: ' + and(of('alarm')) + '. ' : of('fine').length ? 'Nothing leaking where we have a sensor. ' : '') + (isFinite(g) ? 'The water meter reports once an hour.' : 'The water meter does not answer.') + tail; }
    if (look === 'heat') { const c = st('climate.hcc_thermostat'), a = (c && c.attributes) || {}; return dead(c) ? 'The thermostat is not answering.' : (c.state === 'off' ? 'Heating and cooling off.' : (c.state === 'cool' ? 'Cooling' : 'Heat') + ' set to ' + Math.round(a.temperature) + '°, ' + (/^(heating|cooling)$/.test(a.hvac_action) ? 'running now.' : 'resting.')); }
    const all = ORDER.reduce((l, id) => l.concat(cell(id)), []).filter((q) => q.pct != null).sort((a, b) => (a.fell == null ? a.pct : a.fell) - (b.fell == null ? b.pct : b.fell)); return (all.length ? 'Lowest battery: ' + short(P.devices.find((d) => d.n === all[0].n)) + ', ' + all[0].pct + '%' + (all[0].fell == null ? '' : ' now, but it fell to ' + all[0].fell + '% this week') + '.' : 'No battery answers.') + (of('warn').length ? ' Change one in: ' + and(of('warn')) + '.' : '') + tail;
  }

  /* ---------- 7. Words: the headline, the names on the rooms, the list ---------- */
  const head = make('div', 'h3-head', stage), tagBox = make('div', 'h3-tags', stage), strip = make('nav', 'h3-strip', stage), lookBox = make('div', 'h3-look', stage), list = make('section', 'h3-list', stage);
  head.setAttribute('role', 'status'); strip.setAttribute('aria-label', 'Rooms'); list.hidden = true; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Model of the house. The rooms are listed below it.');
  lookBox.setAttribute('role', 'group'); lookBox.setAttribute('aria-label', 'What to show');
  const lookBtn = LOOKS.map((l) => { const b = make('button', '', lookBox, l[1]); b.type = 'button'; b.dataset.look = l[0]; b.onclick = () => showOnly(l[0]); return b; }), foot = () => strip.offsetHeight + lookBox.offsetHeight;
  function showOnly(l) { look = LOOKS.some((q) => q[0] === l) ? l : ''; lookBtn.forEach((b) => b.setAttribute('aria-pressed', b.dataset.look === look ? 'true' : 'false')); drawn = ''; if (W) update(); }
  const BAD = { warn: 1, down: 1, alarm: 1 }, COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const short = (d) => d.name.replace(/\s*[·(+].*$/, '').replace(/ (leak sensor|contact)$/i, '');
  const why = (r) => (BAD[r.lvl] && r.lines.find((l) => /LOW|unavailable|not found|WATER|SMOKE|MONOXIDE|No new|Last meter|DISCONNECTED|NOT ANSWERING|down|never|unknown|FAULT|FAIL|offline/i.test(l))) || r.lines[0] || '';
  function plain(d, r) {   // the plan's own line about a device, in everyday words
    let w = why(r).replace(/\s*\([^)]*\)/g, '').replace(/^.* - (unavailable|not found)/, '$1'); const a = (st(CANS[d.n]) || {}).attributes;
    if (/unavailable|not found|state unknown/.test(w)) w = 'not answering' + (/since .*ago/.test(w) ? ' for ' + w.replace(/.*since (.*) ago.*/, '$1') : '');
    if (/Battery LOW/.test(w)) { const q = live().battery && live().battery(d.n); w = q && q.fell != null ? 'battery fell to ' + q.fell + '% this week, ' + q.pct + '% now, change it' : 'battery low, change it'; }
    if (w === 'On' && a && a.brightness != null) w = 'on, ' + Math.round(a.brightness / 2.55) + '%';
    return /^[A-Z]{2}/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1);
  }
  const failing = () => devs().filter((d) => { const r = res(d.n); return r && BAD[r.lvl]; });
  const temp = (id) => { const e = st(id), v = e ? parseFloat(e.state) : NaN; return isFinite(v) ? Math.round(v) + '°' : null; };
  function running() {   // what the house is doing right now, in one line: only what it reports itself
    const out = [], c = st('climate.hcc_thermostat'), a = (c && c.attributes) || {}, on = c && /^(heat|cool)$/.test(c.state), hot = st('switch.hot_water_heater_socket_1');
    if (on && isFinite(parseFloat(a.temperature))) out.push((c.state === 'heat' ? 'Heat' : 'Cooling') + ' set to ' + Math.round(a.temperature) + '°' + (/^(heating|cooling)$/.test(a.hvac_action) ? ', running now' : ''));
    else if (c && c.state === 'off') out.push('Heating and cooling off');
    if (hot && hot.state === 'on') out.push('Hot water pump on');
    return out.join(' · ');
  }
  function sayHead() {
    const L = live(), have = !!S(), down = L.err && L.err(), i = temp('sensor.my_weather_station_inside_temperature'), o = temp('sensor.my_weather_station_temperature'); head.textContent = '';
    make('p', 'h3-now', head, have ? [i && i + ' inside', o && o + ' outside'].filter(Boolean).join(', ') || 'The house' : down ? 'The house is not answering.' : 'Asking the house…');
    const n = failing(), sub = make('p', 'h3-need', head);
    if (!have) { sub.textContent = down ? 'The drawing is right, but nothing on it is live.' : ''; return; }
    if (!L.active || !L.active()) { sub.textContent = 'An example, not live readings.'; return; }
    const run = look ? sayLook() : running(); if (run) head.insertBefore(make('p', 'h3-run', head, run), sub);
    if (!n.length) { sub.textContent = 'Everything that reports is answering.'; return; }
    const loud = n.filter((d) => res(d.n).lvl === 'alarm');   // one thing at a time: only an alarm keeps its line, the rest is one tap away
    sub.textContent = (COUNT[n.length] || n.length) + (n.length === 1 ? ' thing to look at' : ' things to look at') + (look ? '.' : ':');
    if (look && loud.length < n.length) { const b = make('button', 'h3-back', sub, 'Show'); b.type = 'button'; b.onclick = () => showOnly(''); }
    (look ? loud : n).sort((a, b) => (res(b.n).lvl === 'alarm') - (res(a.n).lvl === 'alarm')).slice(0, 4).forEach((d) => { const b = make('button', 'h3-go lv-' + res(d.n).lvl, head, short(d) + ', ' + plain(d, res(d.n))); b.type = 'button'; b.onclick = () => openRoom(PUT[d.n] || placeAt(d.x, d.y)); });
    if (!look && n.length > 4) make('span', 'h3-more', head, (n.length - 4) + ' more');
  }
  function stateOf(id) {   // the most important thing about a room, in two or three words
    const r = inPlace(id).map((x) => [x, res(x.n)]).filter((x) => x[1]), alarm = r.find((x) => x[1].lvl === 'alarm'), door = { foyer: 'front', living: 'deck', garage: 'man' }[id], big = id === 'garage' ? garageNow() : 0;
    if (alarm) return { rank: 5, cls: 'alarm', say: alarm[0].cat === 'LEA' ? 'water' : 'alarm' };
    if (look) return seen(id) || { rank: -1, cls: 'none', say: '' };
    if (r.some((x) => BAD[x[1].lvl])) return { rank: 4, cls: 'warn', say: 'look here' };
    if (big || (door && doorNow(door))) return { rank: 3, cls: 'open', say: big === .5 ? 'door moving' : 'door open' };
    if (r.some((x) => isOn(CANS[x[0].n]) || isOn(LAMPS[x[0].n]))) return { rank: 2, cls: 'lit', say: 'lamp on' };
    return r.some((x) => x[0].cat === 'LEA' && x[1].lvl === 'ok') ? { rank: 1, cls: '', say: 'dry' } : { rank: 0, cls: '', say: '' };
  }
  const tagOf = {}, chips = {};
  ORDER.forEach((id) => { const b = (chips[id] = make('button', 'h3-chip', strip)); b.type = 'button'; b.dataset.room = id; make('i', '', b); make('span', '', b, NAMES[id]); make('em', '', b); b.onclick = () => openRoom(pick === id ? null : id);
    if (id !== 'out') { const t = (tagOf[id] = make('button', 'h3-tag', tagBox)); t.type = 'button'; t.tabIndex = -1; t.dataset.room = id; make('b', '', t, NAMES[id].replace(' bedroom', '')); make('span', '', t); t.onclick = () => openRoom(id); } });
  function names() { ORDER.forEach((id) => { const s = stateOf(id), c = chips[id], t = tagOf[id]; c.className = 'h3-chip ' + s.cls + (pick === id ? ' on' : ''); c.setAttribute('aria-pressed', pick === id ? 'true' : 'false'); c.setAttribute('aria-label', NAMES[id] + (s.say ? ', ' + s.say : '')); c.lastChild.textContent = look ? s.say : ''; if (t) { t.className = 'h3-tag ' + s.cls; t.lastChild.textContent = s.say; t.rank = s.rank; t.size = null; } }); }
  const area = (id) => { const r = room(id); return r.rect ? r.rect[2] * r.rect[3] : 200; };
  function tags() {   // the names stand on their rooms; where two would touch, the more important one stays
    const taken = [], first = head.offsetHeight + 14, last = H - (!list.hidden && !wide() ? list.offsetHeight : foot()) - 8, right = W - (!list.hidden && wide() ? list.offsetWidth + 14 : 0);
    Object.keys(tagOf).sort((a, b) => (b === pick) - (a === pick) || tagOf[b].rank - tagOf[a].rank || area(b) - area(a)).forEach((id) => {
      const t = tagOf[id], r = room(id), l = r.label || [r.rect[0] + r.rect[2] / 2, r.rect[1] + r.rect[3] / 2], p = spot(mat, l[0], 1.2, l[1]), x = (p[0] + 1) / 2 * W, y = (1 - p[1]) / 2 * H;
      if (!t.size) { t.hidden = false; t.size = [t.offsetWidth / 2 + 3, t.offsetHeight / 2 + 2]; }
      const b = [x - t.size[0], y - t.size[1], x + t.size[0], y + t.size[1]]; t.hidden = (look && !t.lastChild.textContent && pick !== id) || b[0] < 0 || b[2] > right || b[1] < first || b[3] > last || (pick && pick !== id) || taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
      if (!t.hidden) { taken.push(b); t.style.transform = 'translate(' + (b[0] + 3).toFixed(1) + 'px,' + (b[1] + 2).toFixed(1) + 'px)'; } });
  }
  function sayList() {
    document.body.classList.toggle('h3-in', !!pick);
    if (!pick) { list.hidden = true; list.textContent = ''; return; }
    const at = list.contains(document.activeElement) && document.activeElement.dataset.lamp || held; held = null;
    const was = list.dataset.room === pick ? list.scrollTop : 0, openRows = [].map.call(list.querySelectorAll('details[open]'), (d) => d.dataset.n), L = live(), C = L.colors || {}, words = L.words || {}; list.textContent = ''; list.hidden = false; list.dataset.room = pick; list.setAttribute('aria-label', NAMES[pick]);
    let app = null; try { app = window.parent !== window && window.parent.homeJump ? window.parent : null; } catch (_) {}
    const bar = make('div', 'h3-bar', list); make('h2', '', bar, NAMES[pick]); const x = make('button', 'h3-x', bar, 'Whole house'); x.type = 'button'; x.onclick = () => openRoom(null);
    const d = inPlace(pick), told = d.map((q) => [q, res(q.n)]).filter((q) => q[1] && q[1].lvl), rank = (r) => ({ alarm: 0, down: 1, warn: 2 }[r.lvl] || 3), cat = (q) => P.cats.findIndex((c) => c.id === q.cat);
    told.sort((a, b) => rank(a[1]) - rank(b[1]) || cat(a[0]) - cat(b[0])).forEach((q) => { const r = q[1], row = make('details', 'h3-row lv-' + r.lvl, list), s = make('summary', '', row), i = make('i', '', s); row.dataset.n = q[0].n; i.style.background = C[r.lvl]; i.title = words[r.lvl] || ''; make('span', '', s, short(q[0])); const bt = live().battery && live().battery(q[0].n); make('b', '', s, plain(q[0], r) + (bt && bt.pct != null && !/battery/i.test(plain(q[0], r)) ? ', battery ' + bt.pct + '%' : ''));
      r.lines.forEach((l) => make('p', '', row, l)); const b = make('button', 'h3-show', row, 'Show it on the blueprint'); b.type = 'button'; b.onclick = () => { setView('blueprint'); if (window.hccPlan && window.hccPlan.select) window.hccPlan.select(q[0].n); }; if (openRows.indexOf(String(q[0].n)) >= 0) row.open = true; lampButton(app, row, q[0]); });
    const flow = st('sensor.water_flow'), taps = P.fixtures.some((q) => { const at = q.at || [q.rect[0] + .1, q.rect[1] + .1]; return /sink|tub|toilet/.test(q.kind) && placeAt(at[0], at[1]) === pick; }) || pick === 'laundry';
    if (taps && flow && isFinite(parseFloat(flow.state))) { const w = make('div', 'h3-row', list); make('i', 'none', w); make('span', '', w, 'Water, whole house'); make('b', '', w, 'counted once an hour'); }
    // Everything but a lamp is worked on the app's own cards: this only goes there.
    const to = []; if (d.some((q) => CANS[q.n] || LAMPS[q.n])) to.push(['Lamp switches', 'lightsCard']); if (pick === 'hall' || pick === 'master') to.push(['Thermostat', 'tstatCard']); if (pick === 'garage') to.push(['Garage door', 'garageCard']); if (taps) to.push(['Water use', 'utilWater']);
    if (app && to.length) { const g = make('div', 'h3-to', list); to.forEach((t) => { const b = make('button', 'h3-show', g, t[0]); b.type = 'button'; b.onclick = () => { app.hccSection('home', app.document.getElementById('snav-home')); app.setTimeout(() => app.homeJump(t[1]), 250); }; }); }
    const mute = d.filter((q) => { const r = res(q.n); return !r || !r.lvl; }).map(short); if (mute.length) make('p', 'h3-mute', list, 'On the plan, but not reporting to the house: ' + mute.join(', ') + '.'); if (pick === 'laundry') make('p', 'h3-mute', list, 'The pantry doors have no sensor. They open here only so you can look in.'); if (!d.length) make('p', 'h3-mute', list, 'Nothing in this room reports to the house.');
    list.scrollTop = was; if (at) { const b = list.querySelector('[data-lamp="' + at + '"]'); if (b && b.disabled) held = at; else if (b) b.focus({ preventScroll: true }); }   // a waiting button cannot hold the focus: give it back after
  }
  /* A lamp is switched where it stands, by the app's own sender (its login, its time limit, its warning). The button never
     guesses: it says "Switching" until the house itself reports the lamp the other way, and says so when it does not. */
  const asked = {}; let held = null;
  async function flip(app, n, id) {
    const want = !isOn(id); asked[n] = { want }; sayList(); const sent = await app.haSend('/api/services/homeassistant/' + (want ? 'turn_on' : 'turn_off'), { entity_id: id }, short(P.devices.find((d) => d.n === +n)));
    for (let i = 0; sent && i < 6 && isOn(id) !== want; i++) { await new Promise((r) => setTimeout(r, i ? 1500 : 600)); await live().again(); }
    asked[n] = isOn(id) === want ? null : { no: want }; sayList(); if (asked[n]) setTimeout(() => { asked[n] = null; sayList(); }, 12000);
  }
  function lampButton(app, row, d) {
    const id = CANS[d.n] || LAMPS[d.n]; if (!id || !app || !app.haSend || dead(st(id))) return;
    const wrap = make('div', 'h3-lamp'); row.replaceWith(wrap); wrap.appendChild(row); const q = asked[d.n], on = isOn(id), b = make('button', 'h3-flip', wrap, q && q.want != null ? 'Switching…' : on ? 'Turn off' : 'Turn on');
    b.type = 'button'; b.dataset.lamp = d.n; b.disabled = !!(q && q.want != null); b.setAttribute('aria-label', b.textContent + ', ' + short(d)); b.onclick = () => flip(app, d.n, id);
    if (q && q.no != null) make('p', 'h3-no', wrap, 'The house did not confirm it. Look before you press again.').setAttribute('role', 'alert');
  }
  function openRoom(id) { pick = id && NAMES[id] ? id : null; zoom = 1; names(); sayList(); const c = chips[pick]; if (c) strip.scrollLeft = c.offsetLeft - strip.clientWidth / 2 + c.offsetWidth / 2; go(550); }

  /* ---------- 8. Hands: turn, tilt, zoom, tap ---------- */
  const ptr = new Map(); let start = null, apart = 0;
  const turn = () => { anim++; Object.assign(swing, target()); view = fit({ yaw, pitch }, pick); later(); }, zoomTo = (z) => { zoom = Math.max(.6, Math.min(5, z)); turn(); };
  function floorAt(sx, sy) {   // the spot on the floor under a finger
    const x = sx / W * 2 - 1, y = 1 - sy / H * 2, m = mat, a = m[0] - x * m[3], b = m[8] - x * m[11], c = m[12] - x * m[15], d = m[1] - y * m[3], e = m[9] - y * m[11], g = m[13] - y * m[15], q = a * e - b * d; return q ? [(b * g - c * e) / q, (c * d - a * g) / q] : null; }
  cv.addEventListener('pointerdown', (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) start = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false }; else start.moved = true; apart = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
  cv.addEventListener('pointermove', (e) => { if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); const p = [...ptr.values()];
    if (p.length > 1) { const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (apart) zoomTo(zoom * d / apart); apart = d; return; }
    const dx = e.clientX - start.x, dy = e.clientY - start.y; if (!start.moved && Math.hypot(dx, dy) < 7) return; start.moved = true; yaw = start.yaw - dx / Math.max(300, W) * 3.4; if (e.pointerType === 'mouse') pitch = Math.max(.5, Math.min(1.45, start.pitch + dy / H * 1.6)); turn(); });
  const up = (e) => { const was = ptr.size; ptr.delete(e.pointerId); if (e.type !== 'pointerup' || was !== 1 || !start || start.moved || !mat) return; const r = cv.getBoundingClientRect(), p = floorAt(e.clientX - r.left, e.clientY - r.top), id = p && placeAt(p[0], p[1]); if (p) openRoom(id === 'out' || id === pick ? null : id); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomTo(zoom * Math.exp(-e.deltaY / 900)); }, { passive: false });

  /* ---------- 9. The switch between the model and the blueprint ---------- */
  const sw = make('div', 'h3-switch'), btn = {}, hdr = document.querySelector('header'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'How to draw the house');
  [['house', 'House'], ['blueprint', 'Blueprint']].forEach((v) => { const b = (btn[v[0]] = make('button', '', sw, v[1])); b.type = 'button'; b.onclick = () => { setView(v[0]); try { localStorage.setItem(KEY, v[0]); } catch (_) {} }; });
  hdr.insertBefore(sw, hdr.querySelector('.tools'));
  const showing = () => body.classList.contains('house3d');
  function measure() { const r = stage.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, sharp); W = Math.round(r.width); H = Math.round(r.height); if (!W || !H) { W = 0; return false; } const w = Math.round(W * d), h = Math.round(H * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return true; }
  function setView(v) {
    const svg = document.getElementById('plan'); if (svg && svg.pauseAnimations) v === 'house' ? svg.pauseAnimations() : svg.unpauseAnimations();   // what moves on the blueprint costs time even while it is hidden
    body.classList.toggle('house3d', v === 'house'); Object.keys(btn).forEach((q) => btn[q].setAttribute('aria-pressed', q === v ? 'true' : 'false'));
    if (v === 'house') { measure(); view = null; drawn = ''; update(); } else { const z = document.getElementById('z-fit'), L = live(); if (z) z.click(); if (L.life) L.life(); }   // the drawing missed the readings while it was hidden
  }
  // New readings came in. Draw only if the drawing would look different.
  function update() {
    if (!showing() || (!W && !measure())) return;
    sayHead(); names(); sayList(); const t = target(), now = JSON.stringify([lampKey(lampsOn()), blowing(), t, doorNow('front'), doorNow('deck'), doorNow('man'), garageNow(), TV.map((e) => (st(e) || {}).state), wet().map((d) => d.n), Math.round(sky().d * 20), Math.round(sky().dir[0] * 10), look, ORDER.map((id) => { const q = stateOf(id); return q.cls + q.say; }), head.offsetHeight, list.offsetHeight, pick]);
    if (now !== drawn || !view) { drawn = now; go(700); }
  }
  if (window.ResizeObserver) new ResizeObserver(() => { const w = W, h = H; if (showing() && measure() && (w !== W || h !== H)) { view = null; drawn = ''; update(); } }).observe(stage); else window.addEventListener('resize', () => { if (showing() && measure()) { view = null; go(0); } });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { lost = false; setup(); later(); });
  window.hccHouse = { update, open: openRoom, view: setView, look: showOnly, frames: 0, place: placeAt, inPlace: (id) => inPlace(id).map((d) => d.n), rooms: () => ORDER.slice(), at: (x, y, z) => { const p = spot(mat, x, y, z); return [(p[0] + 1) / 2 * W, (1 - p[1]) / 2 * H]; },
    state: () => ({ pick, look, swing: Object.assign({}, swing), lit, wet: wet().map((d) => d.n), day: sky().d, yaw, zoom, air: blowing(), puffs, sharp }), light: (x, z) => { const i = (Math.floor((z - LZ) * Q) * GW + Math.floor((x - LX) * Q)) * 4; return [light[i], light[i + 1], light[i + 2]]; } };
  try { setup(); corners(); } catch (e) { console.warn('house model', e); [cv, head, tagBox, strip, lookBox, list, sw].forEach((x) => x.remove()); delete window.hccHouse; return; }
  showOnly('');
  // In the app the model comes first. The page on its own is where the plan is edited and printed: that stays the blueprint.
  let first = body.classList.contains('embedded') ? 'house' : 'blueprint'; try { first = localStorage.getItem(KEY) || first; } catch (_) {}
  if (first === 'house') setView('house'); else { btn.house.setAttribute('aria-pressed', 'false'); btn.blueprint.setAttribute('aria-pressed', 'true'); }
})();
