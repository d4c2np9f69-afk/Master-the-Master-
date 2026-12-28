/* THE HOUSE AS A MODEL (2026-12-23). The same plan (plan-data.js) and the same live readings (plan-live.js), drawn
   as a small model you can turn: a room glows when its lamp is on, a door that opens, opens, a wet sensor turns its
   room blue, and tapping a room lists everything in it. The blueprint stays, one tap away (the switch in the header).

   Rules it keeps:
   - It only draws what is known. A door has a leaf only if it has a sensor; a room glows only if Home Assistant says
     its lamp is on. What does not answer is drawn gray and says "not answering", never "closed" or "off".
   - Read-only, and no calls of its own: hccLive polls, this draws.
   - It moves while somebody is likely to look: a slow turn, and what the house really does (section 4c). A minute after
     the last touch it stands still (the wall screens are slow machines, see "HOLD STILL" in index.html); phones, tablets
     and machines with a real graphics card go on for ten minutes, if they were measured to be quick enough.
     While it shows, the blueprint is not drawn at all.
   - No WebGL on the device, the picture lost on the way back from another app, or an error: it says so in one line, with TRY AGAIN and the
     blueprint. Never an empty sky. window.hccHouseSaw says what became of it: 'house', 'nogl', 'lost' or 'error'. */
(function () {
  'use strict';
  const P = window.PLAN, stage = document.querySelector('.stage'), body = document.body, KEY = 'hccPlanView';
  if (!P || !stage) return;
  const make = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
  /* What the house needs on a phone, in the frame the app leaves it (390 by about 600): the house fills it, one line above, one row of buttons
     and one of rooms below, everything else behind "More". */
  make('style', '', document.head, `
  .h3-row1,.h3-sheet,.h3-build,.h3-sorry{display:none}
  body.house3d.h3-wait .h3-build{display:block;position:absolute;left:0;right:0;top:42%;margin:0;text-align:center;font:500 16px var(--body);color:#dbe5ee;z-index:2;pointer-events:none} body.house3d.h3-day.h3-wait .h3-build{color:#14202b}
  body.h3-wait .h3-tags,body.h3-wait .h3-beat{visibility:hidden}
  .h3-sorry{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;position:absolute;inset:0;z-index:20;padding:20px;text-align:center;background:#16202b;color:#eef3f8} .h3-sorry p{margin:0;max-width:24em;font:600 18px/1.4 var(--body)}
  .h3-sorry button{min-height:48px;min-width:200px;padding:0 22px;border:0;border-radius:24px;background:#6ff2cf;color:#06281f;font:700 16px var(--body);cursor:pointer} .h3-sorry button+button{background:none;border:1px solid #6c7a88;color:#eef3f8;font-weight:600} .h3-sorry button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
  @media screen and (max-width:699px){
    body.house3d .h3-head{padding:7px 14px 0} .h3-head.h3-rest .h3-now{font-size:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .h3-head.h3-rest:not(.all) .h3-run,.h3-head.h3-rest:not(.all) .h3-need,.h3-head.h3-rest:not(.all) .h3-more{display:none}
    .h3-head.h3-rest .h3-go,.h3-head.h3-rest .h3-fold{display:block;max-width:100%;margin:0 0 0 -6px;padding:0 12px;border:6px solid transparent;background-clip:padding-box;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .h3-head.h3-rest .h3-fold~.h3-go:not(.lv-alarm){display:none} .h3-head.h3-rest.all .h3-go{display:block!important}
    .h3-head.h3-rest .h3-fold.lk{background-color:#dce4ec;color:#17212b} .h3-head.h3-rest.over .h3-go:not(.lv-alarm),.h3-head.h3-rest.over .h3-fold{display:none}
    body.house3d .h3-row1:not([hidden]){display:flex;position:absolute;left:0;right:0;bottom:calc(50px + env(safe-area-inset-bottom));justify-content:center;gap:2px;padding:0 8px;z-index:3;pointer-events:none} .h3-row1>*{pointer-events:auto}
    body.house3d .h3-row1 .h3-play{position:static;padding:0 16px;border:4px solid transparent;background-clip:padding-box} body.house3d .h3-row1 .h3-dim{background-color:rgba(11,17,24,.84);color:#f2f6fb} body.house3d .h3-row1 .h3-look{position:static;max-width:100%}
    body.house3d .h3-strip{gap:0;padding:0 8px calc(4px + env(safe-area-inset-bottom))} body.house3d .h3-chip{border:4px solid transparent;background-clip:padding-box;padding:0 12px}
    body.house3d .h3-sheet:not([hidden]){display:block;position:absolute;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));max-height:calc(100% - 16px);overflow-y:auto;box-sizing:border-box;padding:12px 14px 14px;border-radius:18px;background:#0b1118;color:#e8edf2;z-index:6}
    .h3-sheet p.h3-sum{margin:0 54px 10px 0;font:500 14px/1.4 var(--body);color:#c3ced9} .h3-sheet h3{margin:10px 0 6px;font:600 13px var(--body);color:#c3ced9} .h3-shut{position:absolute;right:8px;top:4px;width:44px;height:44px;border:0;background:none;color:#e8edf2;font:400 24px var(--body);cursor:pointer}
    body.house3d .h3-sheet .h3-look{position:static;display:flex;flex-wrap:wrap;gap:6px;max-width:none;padding:0;border-radius:0;background:none} .h3-sheet .h3-look button{flex:1 0 22%;font-size:14px;background:#25303b} .h3-look button{padding:0 6px;font-size:13px} .h3-sheet .h3-look button[aria-pressed="true"]{background:#ffd166}
    .h3-two{display:flex;gap:8px} body.house3d .h3-sheet .h3-play:not([hidden]){position:static;flex:1;padding:0 8px;text-transform:none} .h3-sheet .h3-go2 span{display:inline}
    body.house3d .h3-sheet .h3-deco:not([hidden]){position:static;width:100%;margin-top:10px;background:#25303b} body.house3d .h3-sheet .h3-dbox:not([hidden]){position:static;width:auto;padding:8px 2px 0;background:none}
    body.house3d:not(.h3-replay) .h3-beat{display:block;left:10px;padding:0 10px;border-radius:10px;background:rgba(11,17,24,.66);color:#cfeee4;max-width:calc(100% - 20px);box-sizing:border-box;font-size:13px;line-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} body.house3d .h3-beat::before{display:inline-block;margin-right:7px;background:#6ff2cf}
    body.h3-replay .h3-row1,body.h3-walking .h3-row1,body.h3-replay .h3-sheet,body.h3-walking .h3-sheet{display:none!important}
    body.house3d.h3-lot .h3-head.h3-by .h3-run{white-space:normal}
  }
  .h3-head.h3-onlawn::before{content:'';position:absolute;inset:0 0 -34px;z-index:-1;pointer-events:none;background:linear-gradient(rgba(11,17,24,.74) 45%,rgba(11,17,24,0))} body.house3d.h3-day .h3-head.h3-onlawn{color:#f2f6fb;text-shadow:none}
  body.h3-lot .h3-tags{visibility:hidden} .h3-sky .h3-bolt{position:absolute;inset:0;background:#dfe9ff;opacity:var(--bolt,0)}`);
  const saw = (w) => { window.hccHouseSaw = w; }, wish = () => { let v = null; try { v = localStorage.getItem(KEY); } catch (_) {} return v || (body.classList.contains('embedded') ? 'house' : 'blueprint'); };
  /* A small computer whose browser draws without a graphics chip (the kitchen PC, 27 Dec 2026: 20 seconds for one picture). It gets its own way of
     drawing, see "The patient picture" in section 7. Known by its name for the drawing and by its few cores, before the first picture. */
  let patient = false; const software = (g) => { try { const e = g.getExtension('WEBGL_debug_renderer_info'); return (navigator.hardwareConcurrency || 8) <= 4 && /SwiftShader|llvmpipe|softpipe|Basic Render/i.test(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''); } catch (_) { return false; } };
  const context = (c) => { try { return c.getContext('webgl', { antialias: !patient, alpha: true, premultipliedAlpha: true }); } catch (_) { return null; } };
  let card = null; function sorry(say) {   // the house cannot be drawn: one line, try again, or the blueprint
    unsorry(); card = make('section', 'h3-sorry', stage); card.setAttribute('role', 'alert'); make('p', '', card, say); const a = make('button', '', card, 'TRY AGAIN'), b = make('button', '', card, 'Show the blueprint'); a.type = b.type = 'button';
    a.onclick = () => location.reload(); b.onclick = () => { unsorry(); if (window.hccHouse) window.hccHouse.view('blueprint'); };
  }
  function unsorry() { if (card) card.remove(); card = null; }
  let cv = make('canvas', 'h3-cv', stage), gl = context(cv);
  if (gl && software(gl)) { patient = true; cv.remove(); cv = make('canvas', 'h3-cv', stage); gl = context(cv); body.classList.add('h3-soft'); }   // the edges are smoothed another way there
  if (!gl) { cv.remove(); saw('nogl'); if (wish() === 'house') sorry('This device cannot draw the house right now.'); return; }

  /* ---------- 1. Rooms: which part of the plan belongs to which place ---------- */
  // Strips and closets belong to the room they open into. Two devices stand on a line between two rooms.
  const PART_OF = { mwc: 'mbath', egap1: 'gbath', egap2: 'office', fclo: 'office', fp: 'living' }, PUT = { 94: 'master', 35: 'office' };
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
  const seg = (s) => edge([s[0], s[1]], [s[2], s[3]]), leans = (a, b) => !same(a[0], b[0]) && !same(a[1], b[1]), slants = [];   // slants: walls at an angle, drawn by themselves (section 3a)
  const cut = (list, o) => list.reduce((out, w) => {
    if (w.v !== o.v || Math.abs(w.c - o.c) > (o.near || 0.12) || o.b <= w.a || o.a >= w.b) return out.concat([w]);
    if (o.a > w.a + 0.05) out.push(Object.assign({}, w, { b: o.a }));
    if (o.b < w.b - 0.05) out.push(Object.assign({}, w, { a: o.b }));
    return out; }, []);
  P.outline.forEach((p, i) => ext.push(edge(p, P.outline[(i + 1) % P.outline.length])));
  P.rooms.forEach((r) => { if (/^(garage|porch|egap1|egap2|fp)$/.test(r.id)) return;
    polyOf(r).forEach((p, i, a) => { const e = a[(i + 1) % a.length]; if (leans(p, e)) { if (!slants.some((s) => same(s[0] + s[2], p[0] + e[0]) && same(s[1] + s[3], p[1] + e[1]))) slants.push([p[0], p[1], e[0], e[1]]); return; } let w = [edge(p, e)]; ext.concat(inn).forEach((o) => { w = cut(w, o); }); w.forEach((x) => { if (x.b - x.a > 0.3) inn.push(x); }); }); });
  (P.stubWalls || []).forEach((s) => inn.push(seg(s.seg)));
  // Open edges of the plan: foyer to hallway, hallway to living room, and kitchen to living room, where the half wall stands.
  const f = room('foyer').rect, k = P.halfWalls[0].seg, lv = room('living').rect, gb = room('gbath').rect, od = P.doors.find((d) => d.id === 'office').gap;   // the guest bath opens onto its tub, the office door onto the office
  const openEdges = P.dashedWalls.map((d) => seg(d.seg)).concat([{ v: false, c: f[1] + f[3], a: f[0], b: f[0] + f[2] }, { v: true, c: k[0], a: k[1], b: P.ED }, { v: true, c: lv[0], a: k[1], b: P.ED }, { v: false, c: k[1], a: lv[0], b: k[0] }, { v: false, c: gb[1], a: gb[0], b: gb[0] + gb[2] }, { v: false, c: room('office').rect[1], a: od[0], b: od[2] }]);
  const gaps = P.doors.filter((d) => !leans(d.gap, d.gap.slice(2))).map((d) => Object.assign(seg(d.gap), { near: 0.9, id: d.id })), big = P.bigDoors.map((d) => Object.assign(seg(d.seg), { id: d.id })), wins = P.windows.map((w) => seg(w.seg));
  let walls = inn; openEdges.concat(gaps).forEach((o) => { walls = cut(walls, o); });
  const blinded = (w) => !w.low && !w.v && w.c > 29 && w.c < 30;   // the windows with a blind
  let outer = ext; gaps.concat(big, wins).forEach((o) => { outer = cut(outer, o); });
  const all = walls.concat(outer, wins), onOutline = (g) => ext.some((e) => e.v === g.v && Math.abs(e.c - g.c) <= 0.9);
  const steps = [].concat(...slants.map((s) => [0, 1, 2, 3, 4, 5].map((i) => { const x = (k) => s[0] + (s[2] - s[0]) * k / 6, z = (k) => s[1] + (s[3] - s[1]) * k / 6; return [{ v: true, c: x(i + .5), a: Math.min(z(i), z(i + 1)), b: Math.max(z(i), z(i + 1)) }, { v: false, c: z(i + .5), a: Math.min(x(i), x(i + 1)), b: Math.max(x(i), x(i + 1)) }]; })).reduce((a, b) => a.concat(b), []));
  const solid = all.concat(gaps.filter(onOutline), big, steps);   // what lamp light does not pass

  /* ---------- 3. The model: boxes with a color and a surface ---------- */
  const PLAIN = 0, WOOD = 1, TILE = 2, CARPET = 3, CONCRETE = 4, BRICK = 5, GRASS = 6, BOARDS = 7, GLOW = 8, GLASS = 9, TINT = 10, MARBLE = 11, LEATHER = 12, SPECK = 13, PATTERN = 14, STEEL = 15, STONE = 16, LEAF = 17, SHINE = 18, MIST = 19;
  const rgb = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));
  let buf = [], feet = [], asis = [], inside = false;   // inside: the walls at their real height, for the walk (plan-walk.js)
  // The model is cut at 4.5 ft. For the walk what stands above 3.6 ft is drawn out to its real height; a picture or a screen moves up as it is.
  const as = (dy, fn) => { const a = buf.length; fn(); if (inside) asis.push([a, buf.length, dy]); }, tall = (y) => (y <= 3.6 ? y : y <= TOP ? 3.6 + (y - 3.6) * 3.556 : y + 2.3);
  const clockY = (y) => (!inside || y <= .8 ? y : y <= 3 ? .8 + (y - .8) * 1.86 : y + 1.9);   // seen from inside the grandfather clock is 6.6 ft tall: the case is stretched, the dial stays round
  function raise() { let k = 0; const near = (x, z) => within(x, z, P.outline) || within(x + .7, z, P.outline) || within(x - .7, z, P.outline) || within(x, z + .7, P.outline) || within(x, z - .7, P.outline);
    for (let i = 0; i < buf.length; i += 10) { while (k < asis.length && i >= asis[k][1]) k++; const s = asis[k]; if (s && i >= s[0]) buf[i + 1] += s[2]; else if (buf[i + 1] > 3.6 && near(buf[i], buf[i + 2])) buf[i + 1] = tall(buf[i + 1]); } asis = []; }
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
  function flat(p, y, color, mat) {   // a floor: the plan's shapes are made of right angles, so cut them into rectangles; an edge at an angle leaves one triangle over
    p = [].concat(...p.map((a, i) => { const b = p[(i + 1) % p.length]; if (!leans(a, b)) return [a]; const c = [[a[0], b[1]], [b[0], a[1]]].find((q) => within((a[0] + b[0] + 2 * q[0]) / 4, (a[1] + b[1] + 2 * q[1]) / 4, p)); quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [a[0], y, a[1]], [0, 1, 0], rgb(color), mat); return [a, c]; }));
    const line = (i) => p.map((q) => q[i]).filter((v, n, a) => a.indexOf(v) === n).sort((a, b) => a - b), xs = line(0), zs = line(1), col = rgb(color);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) if (within((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2, p)) quad([xs[i], y, zs[j]], [xs[i + 1], y, zs[j]], [xs[i + 1], y, zs[j + 1]], [xs[i], y, zs[j + 1]], [0, 1, 0], col, mat);
  }
  function tube(x, z, r, y0, y1, color, mat) {
    const col = rgb(color), n = 20, at = (i, y) => [x + r * Math.cos(i / n * 6.2832), y, z + r * Math.sin(i / n * 6.2832)];
    for (let i = 0; i < n; i++) { const m = (i + .5) / n * 6.2832; quad(at(i, y0), at(i + 1, y0), at(i + 1, y1), at(i, y1), [Math.cos(m), 0, Math.sin(m)], col, mat || PLAIN); quad([x, y1, z], at(i, y1), at(i + 1, y1), [x, y1, z], [0, 1, 0], col, mat || PLAIN); }
  }
  const slab = (w, t, y0, y1, col, mat, o) => (w.v ? box(w.c - t, y0, w.a - t, w.c + t, y1, w.b + t, col, mat, o) : box(w.a - t, y0, w.c - t, w.b + t, y1, w.c + t, col, mat, o));
  // The colors of the rooms, from Jeff's photos of 24 Dec 2026. A room without a photo keeps the plain cream.
  const CREAM = '#e9e2d6', PAINT = { master: '#c2ab80', living: '#bdb498', hall: '#bdb498', foyer: '#bdb498', kitchen: '#c9ccc8', mbath: '#c4c4c0', laundry: '#e4e0d4', office: '#55666f', guest: '#7b7062' };
  // The garage: black below, white above, one red stripe. In the walk the stripe runs at its real height, behind the vent box (photo 27 Dec 2026).
  const garagePaint = () => { const a = inside ? 4.05 : 3.2, b = inside ? 4.28 : 3.75; return [[-9, 2.3, '#1f2022'], [2.3, a, '#d6d4cd'], [a, b, '#a81f24'], [b, 9, '#d6d4cd']]; };
  const bands = (place, w, side) => (place === 'garage' ? garagePaint() : [[-9, 9, place === 'mbath' && !w.v && side > 0 && same(w.c, 11) ? '#43372c' : PAINT[place] || CREAM]]);
  // A wall: each long face in the color of the room it looks into, cut where the room behind it changes, with a white baseboard.
  // An end that lies in a wall that goes on past it on both sides stays a little inside, or its other color shows as a line in the next room.
  const corner = (w, e) => ([-.4, .4].every((d) => walls.concat(outer).some((q) => q.v !== w.v && Math.abs(q.c - e) < .15 && q.a <= w.c + d && q.b >= w.c + d)) ? .07 : 0);
  function wall(w, y0, y1, o) {
    o = o || {}; const t = o.t || .2, out = o.out || (() => false), look2 = (u, d) => (w.v ? placeAt(w.c + d * .65, u) : placeAt(u, w.c + d * .65)), n = Math.max(1, Math.round((w.b - w.a) / .25)), at = (i) => w.a + (w.b - w.a) * i / n, white = rgb('#f6f3ec');
    const p3 = (u, y, c) => (w.v ? [c, y, u] : [u, y, c]), face = (a, b, lo, hi, d, off, col, mat) => { if (hi > lo) quad(p3(a, lo, w.c + d * off), p3(b, lo, w.c + d * off), p3(b, hi, w.c + d * off), p3(a, hi, w.c + d * off), w.v ? [d, 0, 0] : [0, 0, d], col, mat); };
    [-1, 1].forEach((d) => { if (out(w.v ? [d, 0] : [0, d])) return face(w.a - t + .015, w.b + t - .015, y0, y1, d, t, rgb('#a5634c'), BRICK);
      let from = 0, was = null; for (let i = 0; i <= n; i++) { const r = i < n ? look2((at(i) + at(i + 1)) / 2, d) : null; if (i && r !== was) { const a = from ? at(from) : w.a - t + corner(w, w.a), b = i === n ? w.b + t - corner(w, w.b) : at(i), low = Math.max(0, y0);
        (o.paint ? [[-9, 9, o.paint]] : bands(was, w, d)).forEach((k) => face(a, b, Math.max(y0, k[0]), Math.min(y1, k[1]), d, t, rgb(k[2]), PLAIN)); if (low < .2 && !/^(garage|out|porch)$/.test(was)) { face(a, b, 0, .36, d, t + .05, white, PLAIN); quad(p3(a, .36, w.c + d * t), p3(b, .36, w.c + d * t), p3(b, .36, w.c + d * (t + .05)), p3(a, .36, w.c + d * (t + .05)), [0, 1, 0], white, PLAIN); } from = i; } was = r; } });
    // The end of a wall: brick outside, white where it stands free, and the color of the room where the next wall goes on (a thin white line showed there).
    [[w.a - t + .015, -1, w.a], [w.b + t - .015, 1, w.b]].forEach((e) => { const atBay = !!bayAt && !w.v && [bayAt[0], bayAt[5]].some((q) => Math.abs(q[0] - e[2]) < .4 && Math.abs(q[1] - w.c) < .4), brick = out(w.v ? [0, e[1]] : [e[1], 0]) && !atBay, on = !o.paint && walls.concat(outer).some((q) => q !== w && q.v === w.v && Math.abs(q.c - w.c) < .15 && Math.abs((e[1] < 0 ? q.b : q.a) - e[2]) < .1), n = w.v ? [0, 0, e[1]] : [e[1], 0, 0];
      // At the bay the bricks of the outside showed past the end of the wall as a red line.
      if (atBay) e[0] += e[1] * .02; else if (!brick) e[0] -= e[1] * corner(w, e[2]); const cap = (c0, c1, col, lo, hi) => { if (hi > lo) quad(p3(e[0], lo, c0), p3(e[0], lo, c1), p3(e[0], hi, c1), p3(e[0], hi, c0), n, col, brick ? BRICK : PLAIN); };
      if (brick || !on) cap(w.c - t, w.c + t, brick ? rgb('#a5634c') : white, y0, y1); else [-1, 1].forEach((d) => bands(look2(e[2] + e[1] * .3, d), w, d).forEach((k) => cap(w.c + Math.min(0, d * t), w.c + Math.max(0, d * t), rgb(k[2]), Math.max(y0, k[0]), Math.min(y1, k[1])))); });
    if (!inside || y1 !== TOP) quad(p3(w.a - t, y1, w.c - t), p3(w.b + t, y1, w.c - t), p3(w.b + t, y1, w.c + t), p3(w.a - t, y1, w.c + t), [0, 1, 0], rgb('#fbf7ef'), PLAIN);   // inside the wall goes on: its cut edge showed as a dotted line
  }
  // Which faces of an outside wall are brick: the long face toward the yard, and an end that stands on a corner of the house.
  const outward = (w) => { const away = (u, c) => !(w.v ? within(c, u, P.outline) : within(u, c, P.outline)), m = (w.a + w.b) / 2;
    return (n) => { const over = w.v ? n[0] : n[1], on = w.v ? n[1] : n[0], u = on > 0 ? w.b + .6 : w.a - .6; return over ? away(m, w.c + over) : away(u, w.c - .5) && away(u, w.c + .5); }; };

  // The package unit in the yard: a dark opening with slats on two sides, behind it the burners, and a slot cut into the lid so they are seen from above, over the wall.
  function burnerDoor(r) { const x = r[0] + .6, z = r[1] + .3; box(x + .06, 2.6, z + .3, x + .46, 2.63, z + 3.1, '#1d2124'); box(x + .35, .45, z - .02, x + 2.85, 1.75, z, '#1d2124'); box(x - .02, .45, z + .35, x, 1.75, z + 2.95, '#1d2124'); [.8, 1.12, 1.44].forEach((y) => { box(x + .35, y, z - .05, x + 2.85, y + .06, z - .02, '#aab0ae', STEEL); box(x - .05, y, z + .35, x - .02, y + .06, z + 2.95, '#aab0ae', STEEL); }); }
  /* The lot (26 Dec 2026): a piece of ground with a clean cut edge, like a model on a table. The street, the drive and the trees stand about where
     the picture from above shows them, by eye, in feet from the house. It is no survey. */
  const LOT = [-56, -84, 118, 144], KERB = -46, OVER = -68;   // west, north, east and south edge; the near and the far side of the street
  const TREES = [[56, -37, 8, 22], [79, -36, 9, 25], [-24, -35, 8, 21], [-29, -14, 7, 19], [-25, 35, 7.5, 20], [-26, 59, 8, 22], [99, 50, 7, 20], [104, -20, 8, 23], [27, 79, 6.5, 18], [36, 97, 7.5, 21], [-22, 85, 7, 20], [-2, 119, 8, 23], [-42, 104, 5.5, 25, 1], [-40, 128, 6, 29, 1], [24, 135, 5.5, 26, 1], [48, 133, 8, 22], [74, 136, 6, 29, 1], [101, 124, 6, 27, 1], [106, 98, 5, 23, 1], [-46, -76, 5, 21, 1], [100, -77, 5, 22, 1]];
  function yardTree(x, z, r, h, pine, i) {
    const y = 0, w = (n) => .5 + .5 * Math.sin(i * 7.3 + n * 2.4), greens = pine ? ['#2c5a35', '#336640', '#27512f'] : ['#5b8f3c', '#4c8036', '#6a9c45'];
    ringOf([[r * .13, r * .13, y, 0], [r * .08, r * .08, y + h * .55, 0]], x, z, 8, rgb('#6b4f39'), PLAIN);
    if (pine) { for (let n = 0; n < 5; n++) { const k = n / 5, q = r * (1 - k * .8), b = y + h * (.1 + k * .72); ringOf([[q * .3, q * .3, b + .4, -.6], [q, q, b, .1], [q * .52, q * .52, b + h * .13, .5], [.05, .05, b + h * .27, .6]], x, z, 9, rgb(greens[n % 3]), LEAF); } return; }
    const blob = (a, up, out, q, c) => ringOf([-.92, -.55, 0, .5, .85, 1].map((v) => [q * Math.sqrt(1 - v * v), q * Math.sqrt(1 - v * v), y + up + q * .82 * v, v]), x + out * Math.cos(a), z + out * Math.sin(a), 9, rgb(greens[c]), LEAF);
    blob(0, h * .74, 0, r * .72, 0); for (let n = 0; n < 5; n++) blob(n * 1.257 + i, h * (.5 + .14 * w(n)), r * .5, r * (.44 + .12 * w(n + 5)), 1 + n % 2 * (n > 2 ? 1 : 0));
  }
  /* None of this is in the first picture (26 Dec 2026: with it the first picture came a quarter later). That one shows the house on its lawn; the rest is
     built afterwards in small pieces (see lotStep) and fades in, or at once when somebody wants the yard. The trees are three shapes, each drawn many times. */
  const LAWN = [-30, -36, 85, 72], SHAPES = [[8, 22, 0, 0], [8, 22, 0, 3], [6, 27, 1, 1]], kindOf = (t, i) => (t[4] ? 2 : i % 2);
  function lotGround() {
    const a = LOT, rim = [], R0 = 9, y = GROUND; [[a[2] - R0, a[3] - R0, 0], [a[0] + R0, a[3] - R0, 1], [a[0] + R0, a[1] + R0, 2], [a[2] - R0, a[1] + R0, 3]].forEach((c) => { for (let i = 0; i <= 6; i++) { const q = (c[2] + i / 6) * 1.5708; rim.push([c[0] + R0 * Math.cos(q), c[1] + R0 * Math.sin(q), Math.cos(q), Math.sin(q)]); } });
    { const c = ink('#0a1016'), p = (u, v) => buf.push(31 + u * 128, y - 7, 34 + v * 158, .85, u, v, c[0], c[1], c[2], MIST); p(-1, -1); p(1, -1); p(1, 1); p(-1, -1); p(1, 1); p(-1, 1); }   // its soft shadow on the table
    rim.forEach((p, i) => { const q = rim[(i + 1) % rim.length], mid = [31, y, 30], n = [p[2] + q[2], 0, p[3] + q[3]], l = Math.hypot(n[0], n[2]); n[0] /= l; n[2] /= l; quad(mid, [p[0], y, p[1]], [q[0], y, q[1]], mid, [0, 1, 0], rgb('#548a3e'), GRASS);
      [[0, -.7, '#456f35'], [-.7, -2.6, '#6e5238'], [-2.6, -6, '#574230']].forEach((b) => quad([p[0], y + b[1], p[1]], [q[0], y + b[1], q[1]], [q[0], y + b[0], q[1]], [p[0], y + b[0], p[1]], n, rgb(b[2]), SPECK)); });
    quad([a[0], y + .04, OVER], [a[2], y + .04, OVER], [a[2], y + .04, KERB], [a[0], y + .04, KERB], [0, 1, 0], rgb('#565b61'), CONCRETE);
    [[a[0], .6 - 2.5], [14.2 + 2.5, a[2]]].forEach((q) => box(q[0], y, KERB, q[1], y + .28, KERB + .7, '#c9c6bd', CONCRETE)); box(a[0], y, OVER - .7, a[2], y + .28, OVER, '#c9c6bd', CONCRETE);
    quad([.6 - 2.5, y + .055, KERB], [14.2 + 2.5, y + .055, KERB], [14.2, y + .055, KERB + 5], [.6, y + .055, KERB + 5], [0, 1, 0], rgb('#c6c3ba'), CONCRETE); quad([.6, y + .06, KERB], [14.2, y + .06, KERB], [14.2, y + .06, LAWN[1]], [.6, y + .06, LAWN[1]], [0, 1, 0], rgb('#c6c3ba'), CONCRETE); for (let z = KERB + 10; z < LAWN[1]; z += 10) joint(z);
  }
  const joint = (z) => box(.6, GROUND, z, 14.2, GROUND + .07, z + .16, '#8f8c84');
  function house() {
    buf = [];
    quad([LAWN[0], GROUND, LAWN[1]], [LAWN[2], GROUND, LAWN[1]], [LAWN[2], GROUND, LAWN[3]], [LAWN[0], GROUND, LAWN[3]], [0, 1, 0], rgb('#548a3e'), GRASS); for (let z = LAWN[1]; z < 0; z += 10) joint(z);
    P.yard.forEach((y) => { const r = y.rect;
      if (y.kind === 'drive') flat(y.poly.map((q) => [q[0], q[1] < 0 ? LAWN[1] : q[1]]), GROUND + .06, '#c6c3ba', CONCRETE);
      if (y.kind === 'walk') flat(y.poly, GROUND + .05, '#c4c1b8', CONCRETE);
      if (y.kind === 'deck') { const xs = y.poly.map((q) => q[0]), zs = y.poly.map((q) => q[1]); box(Math.min(...xs), GROUND, Math.min(...zs), Math.max(...xs), -.06, Math.max(...zs), '#8a5f3f', PLAIN, { top: '#a87850', topMat: BOARDS }); }
      if (y.kind === 'steps') { const back = r[1] > 20; for (let i = 0; i < 3; i++) box(r[0], GROUND, r[1] + r[3] * i / 3, r[0] + r[2], back ? -.2 - i * .16 : -.5 + i * .16, r[1] + r[3] * (i + 1) / 3, back ? '#94683f' : '#bdb9b0', back ? BOARDS : CONCRETE); }
      if (y.kind === 'firepit') { tube(y.at[0], y.at[1], y.r, GROUND, GROUND + 1.1, '#8d8478', CONCRETE); tube(y.at[0], y.at[1], y.r * .7, GROUND + 1.1, GROUND + 1.12, '#2a2521'); }
      if (y.kind === 'box') { const ac = /A\/C/.test(y.label); rbox(ac ? [r[0] + .6, r[1] + .3, 3.2, 3.4] : [r[0], r[1], r[2] * .45, r[3] * .6], GROUND, ac ? 2.6 : .5, ac ? '#c9ccca' : '#4d6b58', PLAIN, { top: ac ? '#8f9694' : '#5d7d69' }); if (ac) { tube(r[0] + 2.2, r[1] + 2, 1.2, 2.6, 2.72, '#4a5150'); burnerDoor(r); } }
    });
    const FLOOR = { hardwood: ['#a9713f', WOOD], tile: ['#ded5c8', TILE], carpet: ['#cbb996', CARPET], concrete: ['#a9aaa8', CONCRETE] };
    flat(P.outline, -.02, '#54575a', SPECK);   // the garage floor; every other room lies on top of it
    P.rooms.forEach((r) => { if (r.id === 'garage' || r.id === 'fp') return; const q = FLOOR[r.floor || (room(PART_OF[r.id]) || {}).floor || 'carpet']; flat(polyOf(r), r.small ? .015 : r.id === 'living' ? -.005 : .005, q[0], q[1]); });   // the kitchen floor reaches under the half wall
    { const v = room('living').rect; flat([[v[0], v[1] - .3], [v[0] + v[2], v[1] - .3], [v[0] + v[2], v[1] + .3], [v[0], v[1] + .3]], -.012, FLOOR.carpet[0], CARPET); }   // under the joint of hallway and living room, a hair apart: the dark garage floor showed through as a line
    outer.forEach((w) => wall(w, GROUND, TOP, { t: .25, out: outward(w) }));
    walls.forEach((w) => wall(w, 0, TOP));
    P.halfWalls.forEach((h) => { const w = seg(h.seg); wall(w, 0, HALF); [[.27, HALF - .44, HALF - .34, 1], [.33, HALF - .34, HALF - .2, 1], [.41, HALF - .2, HALF - .1, 1], [.36, HALF - .1, HALF, 1], [.58, HALF, HALF + .12]].forEach((q) => { const c = q[3] ? '#e4e0d6' : '#fbfaf6'; box(w.c - q[0], q[1], w.a + .2, w.c + q[0], q[2], w.b, c); cone(w.c, w.b, q[0], q[0], q[1], q[2], c); }); });   // a wide white cap on a moulding, round at the free end
    ventBox(); slants.forEach(slanted); (P.shutDoors || []).forEach((d) => { const s = d.seg; set(s[0] + d.face * .2, s[1], Math.PI / 2, () => panelDoor(s[3] - s[1], .05, d.face < 0 ? 1 : -1)); }); { const g = P.doors.find((d) => d.id === 'jclo').gap; set(g[0], g[1], Math.PI / 2, () => panelDoor(g[3] - g[1], .08)); }
    bay(); birdcage();
    wins.forEach((w) => { wall(w, GROUND, 2.1, { t: .25, out: outward(w) }); slab(w, .32, 2.1, 2.22, '#f6f3ec'); });
    gaps.concat(big.filter((d) => !/garage-door|bay/.test(d.id))).forEach((g) => [g.a, g.b].forEach((u) => (g.v ? box(g.c - .27, 0, u - .12, g.c + .27, TOP + .01, u + .12, '#f6f3ec') : box(u - .12, 0, g.c - .27, u + .12, TOP + .01, g.c + .27, '#f6f3ec'))));   // white trim at the doorways
    if (inside) WK.upper(TOP);
    const F = room('fp').rect; rbox(F, 0, TOP, PAINT.office, PLAIN, { top: '#fbf7ef' });
    vents().forEach((v) => { const e = v.path[v.path.length - 1]; box(e[0] - .5, 0, e[1] - .25, e[0] + .5, .06, e[1] + .25, '#6b4a34'); });
    const from = buf.length; furnish(); deck(); feet = []; for (let i = from; i < buf.length; i += 30) { const y = [buf[i + 1], buf[i + 11], buf[i + 21]]; if (Math.min(...y) < .15 && Math.min(...y) > -.1 && Math.max(...y) > .5) { let a = [i, i + 10], far = -1; [[i, i + 10], [i + 10, i + 20], [i, i + 20]].forEach((q) => { const l = Math.hypot(buf[q[0]] - buf[q[1]], buf[q[0] + 2] - buf[q[1] + 2]); if (l > far) { far = l; a = q; } }); feet.push([buf[a[0]], buf[a[0] + 2], buf[a[1]], buf[a[1] + 2]]); } }   // where furniture meets the floor, for its soft shadow
    if (inside) { raise(); WK.over(); }
  }
  // Every run of the ductwork, in the direction the air goes: the trunk, then each branch to its register in the floor.
  const vents = () => P.duct.branches.map((b) => ({ size: b.size, path: window.hccPlan && window.hccPlan.branchGeom ? window.hccPlan.branchGeom(b).path : b.side ? [[b.tapX, P.duct.supplyY], [b.tapX, b.reg[1]], b.reg] : [[b.reg[0], P.duct.supplyY], b.reg] }));
  const trunk = () => { const t = P.duct.trunk; return { size: 14, path: [[t[0].from + .8, P.duct.supplyY], [t[t.length - 1].to, P.duct.supplyY]] }; };
  /* ---------- 3a. Walls at an angle, and the bay (27 Dec 2026) ---------- */
  // A dark panel door with white trim, drawn from (0,0) along x. side: seen from one side only (+1: toward +z), or from both.
  function panelDoor(w, t, side) { const W = '#f6f3ec', D = '#2b2522'; box(0, .03, -t, w, TOP - .1, t, D); (side ? [side] : [-1, 1]).forEach((d) => { const f = (x0, x1, y0, y1, a, col, mt) => box(x0, y0, Math.min(0, d * (t + a)), x1, y1, Math.max(0, d * (t + a)), col, mt), m = w / 2; [[.2, m - .08], [m + .08, w - .2]].forEach((q) => [[.35, 1.55], [1.85, 3.35], [3.6, 4.2]].forEach((y) => { f(q[0], q[1], y[0], y[1], .02, '#3b3330'); f(q[0] + .08, q[1] - .08, y[0] + .08, y[1] - (y[1] > 4 ? .04 : .08), .035, D); })); f(w - .22, w - .1, 2.95, 3.07, .16, '#c3c6c6', STEEL);
      f(-.22, 0, 0, TOP + .02, .09, W); f(w, w + .22, 0, TOP + .02, .09, W); f(-.22, w + .22, TOP - .1, TOP + .06, .1, W); }); }
  function slanted(s) {
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]), g = (P.doors.find((d) => leans(d.gap, d.gap.slice(2))) || {}).gap, at = (x, z) => ((x - s[0]) * (s[2] - s[0]) + (z - s[1]) * (s[3] - s[1])) / L, e = g ? [at(g[0], g[1]), at(g[2], g[3])].sort((a, b) => a - b) : [L, L], hi = inside ? TOP + 1.2 : TOP, col = PAINT.mbath, o = { top: '#fbf7ef' };
    set(s[0], s[1], Math.atan2(s[3] - s[1], s[2] - s[0]), () => { [[0, e[0]], [e[1], L]].forEach((q) => { if (q[1] - q[0] < .02) return; box(q[0], 0, -.15, q[1], hi, .15, col, PLAIN, o); box(q[0], 0, -.2, q[1], .36, .2, '#f6f3ec'); }); if (g) box(e[0], TOP - .1, -.15, e[1], hi, .15, col, PLAIN, o); });
    if (g) { const u = [(s[2] - s[0]) / L, (s[3] - s[1]) / L]; set(s[0] + u[0] * e[0], s[1] + u[1] * e[0], Math.atan2(u[1], u[0]), () => panelDoor(e[1] - e[0], .16)); }
  }
  // The bay beside the deck door: three double hung windows on a low wall, two of them at an angle. Its size is read off Jeff's photo.
  const BAY = P.bigDoors.find((d) => d.kind === 'bay'), bayAt = BAY && (() => { const s = BAY.seg, L = s[2] - s[0]; return [[0, 0], [0, BAY.back], [BAY.side, BAY.out], [L - BAY.side, BAY.out], [L, BAY.back], [L, 0]].map((q) => [s[0] + q[0], s[1] + q[1]]); })(), baySides = (fn) => bayAt && bayAt.slice(1).forEach((b, i) => { const a = bayAt[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); set(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), () => fn(l, i > 0 && i < 4)); });
  const bayTop = () => (inside ? 6.9 : TOP - .12);
  function bay() {
    if (!bayAt) return; const W = '#f6f3ec', q = bayAt, up = [0, 1, 0], sheet = (y, n, col, mt) => { [[0, 1, 2, 3], [0, 3, 4, 5]].forEach((k) => { const p = k.map((i) => [q[i][0], y, q[i][1]]); quad(p[0], p[1], p[2], p[3], n, col, mt); }); };
    sheet(.004, up, rgb('#a9713f'), WOOD); as(0, () => { const t = bayTop(), hi = inside ? 8.05 : TOP, o = { out: (n) => n[1] > 0, top: '#fbf7ef' };
      baySides((l, win) => { if (!win) { box(.12, GROUND, -.2, l - .12, hi, .2, PAINT.kitchen, PLAIN, o); return; } box(-.14, GROUND, -.2, l + .14, 2.1, .2, PAINT.kitchen, PLAIN, o); box(-.08, 0, -.25, l + .08, .36, -.2, W); box(-.12, 2.1, -.4, l + .12, 2.22, .3, W);
        [[-.16, .2], [l - .2, l + .16]].forEach((u) => box(u[0], 2.22, -.24, u[1], t, .24, W)); box(.2, 2.22, -.1, l - .2, 2.4, .1, W); box(.2, (2.22 + t) / 2 - .07, -.1, l - .2, (2.22 + t) / 2 + .07, .1, W); box(-.16, t, -.26, l + .16, hi > t + .3 ? t + .28 : hi, .26, W); if (hi > t + .3) box(-.08, t + .28, -.2, l + .08, hi, .2, PAINT.kitchen, PLAIN, o); });
      if (inside) { sheet(8, [0, -1, 0], rgb('#f3efe6'), PLAIN); sheet(8.4, up, rgb('#6b6156'), PLAIN); } });
  }
  // The birdcage in the bay (Jeff's photo): black, a gable roof, two shelves, two birds, a cordyline on each side. No sensor knows anything about it.
  const CAGE = bayAt && [BAY.seg[0] + 3.35, P.ED + .95], cageY = (y) => (inside ? y : y * .8);
  function birdcage() {
    if (!CAGE) return; const B = '#1b1d21', b = rgb(B), hy = cageY, w = .92, d = .78, thin = .013;
    const cordy = (x, z, r, hp, pot, top) => { cone(x, z, r * .82, r, 0, hp, pot); cone(x, z, r * .9, r * .9, hp, hp + .02, '#3a2a20', CARPET); cone(x, z, .04, .03, hp, top, '#6a5640'); [[hp + (top - hp) * .35, .62], [top, .8]].forEach((q, k) => { for (let i = 0; i < 9; i++) { const a = i * 2.4 + k, l = q[1] * (.75 + (i % 3) * .18), c = Math.cos(a), s = Math.sin(a), up = .5 - (i % 4) * .24, y = q[0] + (i % 3) * .06, g = .1, at = (u, v, e) => [x + c * u * l - s * v, y + up * l * u * (1.6 - u * .9) + e, z + s * u * l + c * v]; quad(at(.05, 0, 0), at(.5, g * 1.25, 0), at(1, 0, 0), at(.5, -g * 1.25, 0), [0, 1, 0], rgb('#a8486a'), LEAF); quad(at(.05, 0, .012), at(.5, g * .8, .012), at(.93, 0, .012), at(.5, -g * .8, .012), [0, 1, 0], rgb(i % 3 ? '#38403a' : '#4d6b41'), LEAF); } }); };
    as(0, () => { cordy(CAGE[0] + 1.75, CAGE[1] - .1, .42, .85, '#17181b', hy(3.1)); cordy(CAGE[0] - 1.85, CAGE[1] - .1, .62, 1.25, '#8b8985', hy(3.4));
      set(CAGE[0], CAGE[1], 0, () => { [[-w, -d], [w, -d], [-w, d], [w, d]].forEach((c) => { cone(c[0], c[1], .09, .09, 0, .16, '#0d0e10'); box(c[0] - .035, .12, c[1] - .035, c[0] + .035, hy(4.35), c[1] + .035, B); }); box(-w, hy(.55), -d, w, hy(.68), d, B, PLAIN, { top: '#b9ac98', topMat: CARPET });
        [1.75, 2.75].forEach((y) => box(-w, hy(y), -d, w, hy(y) + .06, d, B, PLAIN, { top: '#4a4c50' })); [4.3].forEach((y) => { [[-w, -d, w, -d], [-w, d, w, d], [-w, -d, -w, d], [w, -d, w, d]].forEach((q) => box(q[0] - .025, hy(y), q[1] - .025, q[2] + .025, hy(y) + .05, q[3] + .025, B)); });
        const n = 13, y0 = hy(.68), y1 = hy(4.3); for (let i = 1; i < n; i++) { const u = -w + 2 * w * i / n, v = -d + 2 * d * i / n; [-d, d].forEach((z) => quad([u - thin, y0, z], [u + thin, y0, z], [u + thin, y1, z], [u - thin, y1, z], [0, 0, Math.sign(z)], b, PLAIN)); [-w, w].forEach((x) => quad([x, y0, v - thin], [x, y0, v + thin], [x, y1, v + thin], [x, y1, v - thin], [Math.sign(x), 0, 0], b, PLAIN)); }
        const e = hy(4.3), r = hy(5.15), o = w + .14, f = d + .16, q = (a, m, col) => quad(a[0], a[1], a[2], a[3], m, rgb(col), PLAIN); q([[-o, e, -f], [o, e, -f], [o, r, 0], [-o, r, 0]], [0, .7, -.7], '#34373d'); q([[-o, e, f], [o, e, f], [o, r, 0], [-o, r, 0]], [0, .7, .7], '#34373d'); [-w, w].forEach((x) => q([[x, e, -d], [x, e, d], [x, r - .05, 0], [x, e, -d]], [Math.sign(x), 0, 0], B));
        [[-.35, -.1, '#a9c63f', '#e6d64a'], [.32, .15, '#8c9096', '#e8d874']].forEach((p) => { const y = hy(2.75) + .3; box(p[0] - .35, y - .03, p[1] - .02, p[0] + .35, y, p[1] + .02, '#8a6a45', WOOD); ball(p[0], y + .13, p[1], .1, .15, p[2]); ball(p[0], y + .32, p[1] - .03, .075, .085, p[3]); box(p[0] - .03, y - .2, p[1] + .05, p[0] + .03, y + .08, p[1] + .1, p[2]); }); }); });
  }
  // Notes rise from the cage by day: a decoration like the flowers, never a reading, so nothing is said about it anywhere. They stand still with everything else.
  let sung = 0;
  function notes(t) {
    sung = 0; if (!CAGE || look || replay || sky().d < .5) return; const calm2 = still() || crawl, k = inside ? .5 : 1, y0 = cageY(5.2);
    for (let i = 0; i < 3; i++) { const u = calm2 ? [.2, .5, .8][i] : (t * .06 + i / 3) % 1, s = k * .5 * Math.min(1, u * 6, (1 - u) * 5), c = [CAGE[0] + (i - 1) * .55 + .22 * Math.sin(u * 7 + i * 2), y0 + .15 + u * (inside ? 1.5 : 3.4), CAGE[1] - .1]; if (s < .03) continue; sung++;
      const p = (a, b) => [c[0] + (eyeR[0] * a + eyeU[0] * b) * s, c[1] + (eyeR[1] * a + eyeU[1] * b) * s, c[2] + (eyeR[2] * a + eyeU[2] * b) * s], col = ink('#ffd45c'), Q = (a, b, e, f) => quad(p(...a), p(...b), p(...e), p(...f), [0, 1, 0], col, GLOW), head = (x) => { for (let j = 0; j < 4; j++) { const a = j * Math.PI / 4, at = (r) => [x + .3 * Math.cos(r) - .05 * Math.sin(r), .21 * Math.sin(r) + .07 * Math.cos(r)]; Q(at(a * 2), at(a * 2 + .785), at(a * 2 + 1.571), [x, 0]); } }, stem = (x) => Q([x + .2, 0], [x + .3, 0], [x + .3, 1.5], [x + .2, 1.5]);
      head(0); stem(0); if (i === 1) { head(.95); stem(.95); Q([.2, 1.5], [1.25, 1.62], [1.25, 1.38], [.2, 1.26]); } else Q([.3, 1.5], [.72, 1.02], [.66, .8], [.3, 1.22]); }
  }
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
    quad([x0 + r, y1, z0 + r], [x1 - r, y1, z0 + r], [x1 - r, y1, z1 - r], [x0 + r, y1, z1 - r], [0, 1, 0], col, m);
  }
  // Something drawn around (0,0), turned, and set down at (x,z).
  function set(x, z, a, fn) { let i = buf.length; const c = Math.cos(a), s = Math.sin(a); fn(); for (; i < buf.length; i += 10) { const p = buf[i], q = buf[i + 2], n = buf[i + 3], m = buf[i + 5]; buf[i] = x + p * c - q * s; buf[i + 2] = z + p * s + q * c; buf[i + 3] = n * c - m * s; buf[i + 5] = n * s + m * c; } }
  function lamp(x, z, y, h, on, base, shade2) { cone(x, z, .28, .2, y, y + .1, base || '#231712'); cone(x, z, .15, .1, y + .1, y + h * .55, base || '#231712'); cone(x, z, .52, .36, y + h * .5, y + h, on ? '#ffd58a' : shade2 || '#c8b78e', on ? GLOW : PLAIN); }
  function plant(x, z, y, size, pot) { as(tall(y) - y, () => plant2(x, z, y, size, pot)); }
  function plant2(x, z, y, size, pot) {
    cone(x, z, size * .3, size * .4, y, y + size * .55, pot || '#2a2c2e', PLAIN); const g = ['#2f6b2c', '#3f8238', '#265a28'].map(rgb);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = size * (.35 + .5 * ((i * 7) % 5) / 5), up = y + size * (.8 + .9 * ((i * 5) % 7) / 7), c = Math.cos(a), s = Math.sin(a), w = size * .16; quad([x, y + size * .5, z], [x + c * r * .6 - s * w, up - size * .15, z + s * r * .6 + c * w], [x + c * r, up, z + s * r], [x + c * r * .6 + s * w, up - size * .15, z + s * r * .6 - c * w], [c * .5, .8, s * .5], g[i % 3], LEAF); }
  }
  // A thing flat against a wall that runs along x (or z): facing d, from u0 to u1, y0 to y1.
  const onWall = (v, c, d, u0, u1, y0, y1, thick, color, mat) => { const a = c + d * .2, b = a + d * thick; v ? box(Math.min(a, b), y0, u0, Math.max(a, b), y1, u1, color, mat) : box(u0, y0, Math.min(a, b), u1, y1, Math.max(a, b), color, mat); };
  const picture = (v, c, d, u0, u1, y0, y1, frame, art, mat) => as(y1 > 4.4 ? 1.9 : 1.6, () => { onWall(v, c, d, u0, u1, y0, y1, .08, frame); onWall(v, c, d, u0 + .12, u1 - .12, y0 + .12, y1 - .12, .1, art, mat); });
  // A cabinet with drawer or door fronts on one side (n, s, e or w).
  function cabinet(r, y0, y1, face, cols, rows, color, front, o) {
    o = o || {}; rbox(r, y0, y1, color, o.mat || PLAIN, { top: o.top || color, topMat: o.topMat == null ? PLAIN : o.topMat }); const along = /[ns]/.test(face) ? 0 : 1, d = /[se]/.test(face) ? 1 : -1, c = along ? r[0] + (d > 0 ? r[2] : 0) : r[1] + (d > 0 ? r[3] : 0), L = r[2 + along], h = (y1 - y0 - .2) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const u0 = r[along] + L * i / cols + .06, u1 = r[along] + L * (i + 1) / cols - .06, lo = y0 + .12 + j * h, hi = lo + h - .08, m = (u0 + u1) / 2;
      onWall(!!along, c - d * .2, d, u0, u1, lo, hi, .05, front); if (o.panel) onWall(!!along, c - d * .2, d, u0 + .14, u1 - .14, lo + .14, hi - .14, .075, front); const k = o.panel ? hi - .2 : (lo + hi) / 2; onWall(!!along, c - d * .2, d, m - .08, m + .08, k - .04, k + .04, .13, o.knob || '#17181a', STEEL); }
  }
  const blind = (w, d) => { for (let y = 2.35; y < TOP - .15; y += .17) w.v ? box(w.c + d * .16 - .02, y, w.a + .1, w.c + d * .16 + .02, y + .07, w.b - .1, '#f4f3ee') : box(w.a + .1, y, w.c + d * .16 - .02, w.b - .1, y + .07, w.c + d * .16 + .02, '#f4f3ee'); };
  // Leather seats: n cushions wide, back toward -x before it is turned.
  function seat(w, depth, n, color, arm, nails) { const a = arm || .6, h = w / 2, d = depth / 2; soft(-d, .15, -h, d, 1.05, h, color); for (let i = 0; i < n; i++) { const z0 = -h + a + i * (w - 2 * a) / n, z1 = z0 + (w - 2 * a) / n; soft(-d + .6, 1.02, z0 + .02, d + .06, 1.55, z1 - .02, color); soft(-d + .25, 1.45, z0 + .04, -d + .95, 2.75, z1 - .04, color); } soft(-d, .3, -h, -d + .55, 2.6, h, color); [-1, 1].forEach((s) => soft(-d, .3, s > 0 ? h - a : -h, d, 1.95, s > 0 ? h : -h + a, color));
    if (nails) [-h + .1, -h + a - .1, h - a + .1, h - .1].forEach((z) => { for (let y = .5; y < 1.75; y += .14) quad([d + .012, y, z - .025], [d + .012, y, z + .025], [d + .012, y + .05, z + .025], [d + .012, y + .05, z - .025], [1, .3, 0], rgb('#a58a63'), STEEL); }); }   // nail heads along the arms
  function chair(seatCol, wood, arms) {   // a dining chair, back toward -x
    [[-.72, -.68], [.62, -.68], [-.72, .58], [.62, .58]].forEach((c) => box(c[0], 0, c[1], c[0] + .11, 1.35, c[1] + .11, wood)); soft(-.75, 1.3, -.72, .78, 1.68, .72, seatCol); soft(-.86, 1.5, -.68, -.62, 3.2, .68, seatCol); if (arms) [-1, 1].forEach((s) => { box(-.7, 2.1, s * .7 - .06, .55, 2.2, s * .7 + .06, wood); box(.4, 1.4, s * .7 - .05, .5, 2.1, s * .7 + .05, wood); }); }
  function furnish() {
    const H = P.H, fx = (k, t) => P.fixtures.filter((x) => x.kind === k && (!t || t.test(x.label || ''))), WHITE = '#f1f0ec', DARK = '#231713', DARKTOP = '#3a251c', LEA2 = '#2f1d18';
    /* living room */
    box(H(19.7), 0, 17.6, H(26.1), .035, 25.4, '#a39f98', CARPET); box(H(20.1), .035, 18, H(25.7), .045, 25, '#8f8e8c', PATTERN);
    { const x0 = H(21.2), x1 = H(23.8), z0 = 19.6, z1 = 23.4; box(x0, 1.3, z0, x1, 1.5, z1, DARK, LEATHER, { top: DARKTOP }); box(x0 + .1, .35, z0 + .1, x1 - .1, .45, z1 - .1, DARKTOP); [[x0 + .05, z0 + .05], [x1 - .3, z0 + .05], [x0 + .05, z1 - .3], [x1 - .3, z1 - .3]].forEach((c) => box(c[0], 0, c[1], c[0] + .25, 1.3, c[1] + .25, DARK)); box(x0 + .35, .45, z0 + .4, x1 - .35, .95, z0 + 1.7, '#9a7a4c', CARPET); plant(H(22.5), 21.2, 1.5, .75, '#c9c4b6'); }
    // The sofa and the end table stand along the half wall and end with it: the way into the dining room is open (Jeff, 27 Dec 2026). Their places are in plan-data.js.
    fx('sofa').forEach((x) => { const r = x.rect; set(r[0] + r[2] / 2, r[1] + r[3] / 2, 0, () => seat(r[3], r[2], 2, LEA2, 0, true)); });
    P.fixtures.filter((x) => x.kind === 'rect' && x.rect[0] === H(15.35)).forEach((x) => { const r = x.rect, B = '#2a1a14', a = r[0] + r[2] / 2, b = r[1] + r[3] / 2; [[.1, .1], [r[2] - .22, .1], [.1, r[3] - .22], [r[2] - .22, r[3] - .22]].forEach((c) => box(r[0] + c[0], 0, r[1] + c[1], r[0] + c[0] + .12, 1.9, r[1] + c[1] + .12, B)); rbox([r[0] + .1, r[1] + .1, r[2] - .2, r[3] - .2], .5, .58, B, LEATHER); rbox(r, 1.86, 1.94, '#6d8288', STEEL, { top: '#a9bcc1' }); if (b > 22) { const U = '#3a2f26'; ringOf([[.2, .2, 1.94, 0], [.26, .26, 2, .3], [.42, .42, 2.4, .1], [.4, .4, 2.58, .8], [.16, .16, 2.78, 1]], a, b, 16, rgb(U), STEEL); cone(a, b, .74, .34, 2.72, 3.56, '#eadcb8'); for (let i = 0; i < 14; i++) { const t = i * .4488, c = Math.cos(t), s = Math.sin(t); [[2.36, .425], [2.62, .4]].forEach((q) => quad([a + c * q[1] + s * .02, q[0], b + s * q[1] - c * .02], [a + c * q[1] - s * .02, q[0], b + s * q[1] + c * .02], [a + c * q[1] - s * .02, q[0] + .04, b + s * q[1] + c * .02], [a + c * q[1] + s * .02, q[0] + .04, b + s * q[1] - c * .02], [c, .3, s], rgb('#8d7657'), STEEL)); } } else lamp(a, b, 1.94, 1.55, false, '#3a2f26', '#eadcb8'); }); picture(true, H(15), 1, 17.6, 18.6, 2.55, 3.75, '#17181a', '#d5d0c4', CARPET);   // two lamps with bronze feet: no reading says which one is lit, so neither is
    set(H(24.6), 27.1, -Math.PI / 2, () => seat(3.5, 3, 1, LEA2, 0, true)); soft(H(23.4), .25, 23.4, H(25.9), 1.35, 25.2, LEA2);
    rbox([H(27), 26.9, 1.3, 1.3], 1.9, 2.02, DARK, PLAIN, { top: DARKTOP }); [[27.05, 26.95], [28.13, 26.95], [27.05, 28.03], [28.13, 28.03]].forEach((c) => box(H(c[0]), 0, c[1], H(c[0]) + .12, 1.9, c[1] + .12, DARK)); lamp(H(27.65), 27.5, 2.02, 1.5, false);
    cone(H(28.7), 15.25, .35, .3, 0, 1.5, '#1d1a19'); plant(H(28.7), 15.25, 1.5, .95, '#3a2a22'); [[0, 0], [.09, .12], [-.08, .14]].forEach((d) => box(H(28.3) + d[0], .4, 16.0 + d[1], H(28.3) + d[0] + .04, 1.9, 16.04 + d[1], '#17181a'));
    [[22, 2.9, .3], [22.5, 3.4, .36], [22.1, 3.85, .28], [22.75, 2.75, .26], [22.9, 3.9, .3]].forEach((c) => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, b = (i + 1) / 14 * 6.2832, q = (m, r) => [H(29.42) - .25, c[1] + r * Math.sin(m), c[0] + r * Math.cos(m)]; quad(q(a, c[2]), q(b, c[2]), q(b, c[2] - .07), q(a, c[2] - .07), [-1, 0, 0], rgb('#2a2320'), STEEL); } });
    flat([[H(14.9), 26.6], [H(21.8), 26.6], [H(21.8), 29.1], [H(14.9), 29.1]], .012, '#a9713f', WOOD); rbox([H(19.15), 27.5, 2.1, 1.35], .012, .06, '#8f3029', PATTERN); picture(false, 29.25, -1, H(17.05), H(18.15), 2.3, 3.7, '#17181a', '#d9d6cc', PLAIN); as(1.6, () => onWall(false, 29.25, -1, H(17.35), H(17.85), 2.65, 3.35, .11, '#8b9196', CARPET));   // the planks go on from the dining room to the deck door
    picture(false, 11, 1, H(25.5), H(26.5), 2.5, 4.3, '#1c1311', '#7d5a3c', PATTERN); picture(false, 11, 1, H(29), H(30.1), 2.3, 4.2, '#1c1311', '#7b4a34', PATTERN); onWall(false, 11, 1, H(26.9), H(28.4), .4, 2.2, .05, '#f5f5f2'); for (let y = .55; y < 2.1; y += .14) onWall(false, 11, 1, H(27), H(28.3), y, y + .05, .07, '#b9bab6'); onWall(false, 11, 1, H(27.4), H(27.8), 3.1, 3.4, .1, '#f7f7f5');
    wins.forEach((w) => { if (blinded(w)) blind(w, -1); });
    /* foyer: a dark table with a mirror over it, and a runner */
    rbox([H(23.8), 5.6, 1.1, 2.6], 2.3, 2.42, DARK, PLAIN, { top: DARKTOP }); [[23.85, 5.65], [24.75, 5.65], [23.85, 8.05], [24.75, 8.05]].forEach((c) => box(H(c[0]), 0, c[1], H(c[0]) + .1, 2.3, c[1] + .1, DARK)); picture(true, H(25.17), -1, 6, 7.8, 2.9, 4.4, '#2a1b14', '#aebfc6', STEEL); plant(H(24.3), 6.1, 2.42, .5, '#2a2c2e'); lamp(H(24.35), 7.5, 2.42, 1.4, false); rbox([H(20.6), 4.7, 2.4, 5], .006, .04, '#93a7b3', CARPET);
    P.fixtures.forEach((x) => { const r = x.rect, a = x.at, name = x.label || '';
      if (x.kind === 'bed') x.head === 'w' ? as(0, () => masterBed(r)) : guestBed(r);
      if (x.kind === 'tub') { soft(r[0], 0, r[1], r[0] + r[2], 1.6, r[1] + r[3], '#f5f7f8', PLAIN, .12); box(r[0] + .3, 1.6, r[1] + .3, r[0] + r[2] - .3, 1.61, r[1] + r[3] - .3, '#b4c4cb', STEEL); }
      if (x.kind === 'toilet') { ringOf([[.45, .4, 0, 0], [.5, .42, .7, 0], [.62, .52, 1.25, 0], [.62, .52, 1.3, 1], [0, 0, 1.31, 1]], a[0], a[1], 16, rgb('#f7f8f8'), PLAIN); ringOf([[.4, .32, 1.315, 1], [0, 0, 1.316, 1]], a[0], a[1], 16, rgb('#b9c6cc'), PLAIN); box(a[0] - 1.05, .9, a[1] - .7, a[0] - .5, 2.35, a[1] + .7, '#f7f8f8'); box(a[0] - 1.08, 2.35, a[1] - .74, a[0] - .46, 2.45, a[1] + .74, '#ffffff'); }
      if (x.kind === 'sink' && placeAt(a[0], a[1]) === 'gbath') { cabinet([a[0] - .8, a[1] - 1.1, 1.6, 2.2], 0, 2.6, 'w', 2, 1, '#e9e4d8', '#f1ede3', { panel: true }); box(a[0] - .86, 2.6, a[1] - 1.16, a[0] + .8, 2.7, a[1] + 1.16, '#f4f5f5'); tube(a[0], a[1], .5, 2.7, 2.72, '#cfd9de', STEEL); }
      if (x.kind === 'hearth') hearth(r);
      if (x.kind === 'wh') { cone(a[0], a[1], .95, .95, .1, 4.1, '#b9bdbd', STEEL); cone(a[0], a[1], .95, .3, 4.1, 4.3, '#8d9393', STEEL); } });
    /* master bedroom: near black furniture with a shine */
    fx('rect', /nightstand/).forEach((x) => cabinet(x.rect, 0, 2.1, 'e', 1, 2, DARK, '#2e1e18', { top: DARKTOP, topMat: LEATHER })); fx('rect', /tall chest/).forEach((x) => { const r = x.rect; cabinet(r, 0, 4, 's', 1, 5, DARK, '#2e1e18', { top: DARKTOP, topMat: LEATHER, knob: '#8c8578' }); [.5, 2.3].forEach((d) => as(1.02, () => { cone(r[0] + d, r[1] + .9, .14, .08, 4, 4.6, '#3a2418'); cone(r[0] + d, r[1] + .9, .12, .12, 4.6, 4.85, '#e8dcc0'); })); });
    fx('rect', /dresser/).forEach((x) => { const r = x.rect; cabinet(r, 0, 2.6, 'w', 2, 3, DARK, '#2e1e18', { top: DARKTOP, topMat: LEATHER, knob: '#8c8578' }); plant(r[0] + .8, r[1] + 1.6, 2.6, .5, '#4c3a2c'); });
    /* kitchen: white cabinets, gray marbled counters, dark stone behind them, steel range */
    const top = (r) => box(r[0] - .06, 2.95, r[1] - .06, r[0] + r[2] + .06, 3.12, r[1] + r[3] + .06, '#77716a', MARBLE), sink = fx('sink').find((q) => q.at[1] > 30), C = fx('counter').find((q) => q.rect[1] > 30), bar = fx('rect', /bar/)[0].rect, range = fx('appliance', /range/)[0].rect, fridge = fx('appliance', /fridge/)[0].rect;
    if (C) { const c = C.rect, side = [range[0], range[1] + range[3], 2.1, c[1] - range[1] - range[3]]; cabinet(c, 0, 2.95, 'n', 4, 1, WHITE, '#fbfaf6', { panel: true }); top(c); cabinet(side, 0, 2.95, 'e', 1, 1, WHITE, '#fbfaf6', { panel: true }); top(side); const z = P.ED + P.KJ;
      [[H(.2), H(1.3)], [H(3.7), H(7.4)]].forEach((q) => onWall(false, z, -1, q[0], q[1], 3.12, TOP - .02, .27, '#5b5149', STONE)); onWall(true, H(0), 1, range[1], z - .2, 3.12, TOP - .02, .27, '#5b5149', STONE); [0, 1, 2, 3].forEach((i) => plant(H(1.62) + i * .56, z - .28, 3.14, .42, '#20242a')); }
    if (sink) { const a = sink.at; [-1, 1].forEach((d) => { box(a[0] + d * .52 - .48, 3.12, a[1] - .55, a[0] + d * .52 + .48, 3.15, a[1] + .5, '#c3c8ca', STEEL); box(a[0] + d * .52 - .38, 3.15, a[1] - .45, a[0] + d * .52 + .38, 3.155, a[1] + .4, '#6d7478', STEEL); }); cone(a[0], a[1] + .62, .07, .05, 3.12, 3.7, '#4a3526', STEEL); box(a[0] - .04, 3.64, a[1] + .1, a[0] + .04, 3.72, a[1] + .66, '#4a3526', STEEL); }
    { const r = range; rbox(r, 0, 3.05, '#a9adaf', STEEL, { top: '#131517', topMat: LEATHER }); const e = r[0] + r[2]; box(e, .9, r[1] + .2, e + .05, 2.3, r[1] + r[3] - .2, '#15181a', LEATHER); box(e + .05, 2.42, r[1] + .2, e + .16, 2.5, r[1] + r[3] - .2, '#d5d8d9', STEEL); [.3, .7, 1.9, 2.3].forEach((d) => box(e, 2.7, r[1] + d - .06, e + .1, 2.84, r[1] + d + .08, '#d5d8d9', STEEL)); [[.28, .28], [.72, .28], [.28, .72], [.72, .72]].forEach((c) => tube(r[0] + r[2] * c[0], r[1] + r[3] * c[1], .34, 3.05, 3.06, '#3d4247')); }
    { const r = fridge, e = r[0] + r[2]; rbox(r, 0, 4.4, '#17181a', LEATHER, { top: '#232427' }); [[r[1] + .04, r[1] + r[3] / 2 - .03], [r[1] + r[3] / 2 + .03, r[1] + r[3] - .04]].forEach((q, i) => { box(e, .15, q[0], e + .07, 4.35, q[1], '#1c1d20', LEATHER); const h = i ? q[0] + .08 : q[1] - .16; box(e + .07, 1.6, h, e + .16, 3.6, h + .08, '#aeb3b5', STEEL); }); }
    cabinet(bar, 0, 2.95, 'w', 3, 1, WHITE, '#fbfaf6', { panel: true }); box(bar[0] - .1, 2.95, bar[1] - .1, bar[0] + bar[2] + .7, 3.12, bar[1] + bar[3] + .1, '#77716a', MARBLE);
    [1.2, 3.5].forEach((d) => set(bar[0] + bar[2] + 1.05, bar[1] + d, Math.PI, () => { [[-.6, -.55], [.45, -.55], [-.6, .45], [.45, .45]].forEach((c) => box(c[0], 0, c[1], c[0] + .12, 2.1, c[1] + .12, DARK)); soft(-.62, 2.05, -.6, .62, 2.3, .6, '#2b1c17'); box(-.62, 3.3, -.55, -.5, 3.5, .57, DARK); [-.55, -.2, .12, .45].forEach((z) => box(-.6, 2.3, z, -.52, 3.3, z + .1, DARK)); }));
    rbox([range[0] + range[2] + .35, range[1] - .4, 1.5, 4.1], .006, .035, '#a3a5a6', PATTERN);
    /* dining */
    fx('table').forEach((x) => { const r = x.rect, cx = r[0] + r[2] / 2, cz = r[1] + r[3] / 2; tube(cx, cz, 2.75, .006, .02, '#d8d3c4', CARPET); tube(cx, cz, 2.6, .02, .03, '#4d6076', PATTERN); [0, 1.5708].forEach((t) => set(cx, cz, t + .5, () => box(-1.1, .04, -.14, 1.1, .3, .14, '#171413'))); cone(cx, cz, .42, .26, .1, 2.35, '#171413'); ringOf([[1.75, 1.75, 2.35, 0], [1.92, 1.92, 2.45, 0], [1.92, 1.92, 2.52, .7], [1.85, 1.85, 2.56, 1], [0, 0, 2.56, 1]], cx, cz, 32, rgb('#6d2f1e'), WOOD); tube(cx, cz, .55, 2.56, 2.64, '#2a1d18'); plant(cx, cz, 2.64, .4, '#1d2023');
      for (let i = 0; i < 4; i++) { const t = .8 + i * 1.571; set(cx + 2.05 * Math.cos(t), cz + 2.05 * Math.sin(t), t + Math.PI, () => chair('#1f1f21', '#3a2119', true)); } });
    { const Q = (u) => H(12.32 + (u - 11.4) * .66); picture(false, 20, 1, Q(11.4), Q(15.2), 2, 4.35, '#f4f3ee', '#8f9aa8'); [[11.7, 2.3, 1.3, 1.2, '#5a6f9c'], [13.1, 2.2, 1.7, .9, '#c9b07a'], [12.4, 3.2, 1.4, .8, '#a9705f'], [13.9, 3.1, .9, .95, '#6f8d86'], [11.8, 3.6, .5, .5, '#d9d2bd']].forEach((q, i) => as(1.6, () => onWall(false, 20, 1, Q(q[0]), Q(q[0] + q[2]), q[1], q[1] + q[3], .11 + i * .004, q[4], CARPET))); } picture(true, H(12.1), 1, 20.5, 21.5, 2.7, 3.4, '#141618', '#6d6a63');
    // Beside the pantry doors, under the computer on its arm: the switches, and a white panel to its right.
    onWall(false, 22, 1, H(10.6), H(11.1), 3, 3.4, .04, '#f7f7f5'); [.14, .34].forEach((d) => onWall(false, 22, 1, H(10.6) + d - .03, H(10.6) + d + .03, 3.12, 3.28, .07, '#dcdcd6')); as(1.5, () => onWall(false, 22, 1, H(11.82), H(12.08), 3.35, 3.95, .06, '#f7f7f5'));
    const hw = seg(P.halfWalls[0].seg); const pot = 23.6, echo = devs().find((d) => d.n === 54); as(0, () => { const y = HALF + .12, x = hw.c; cone(x, pot, .48, .5, y, y + .06, '#1b1c1e'); cone(x, pot, .33, .52, y + .06, y + .5, '#cfc09c', PLAIN, false); cone(x, pot, .5, .5, y + .44, y + .46, '#3a2a20', CARPET);   // one big pothos: heart-shaped leaves, some hang over the bowl
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .12 + (i % 5) * .13, up = i % 4 === 3 ? -.05 : .3 + (i % 3) * .14, c = Math.cos(a), s = Math.sin(a), l = .34, w = .13, p = (u, v, h) => [x + c * u - s * v, y + .46 + h, pot + s * u + c * v], g = rgb(['#3f7d38', '#5c9a4a', '#4b8a3f'][i % 3]), n = [c * .4, .9, s * .4]; quad(p(r * .3, .01, 0), p(r, .01, up), p(r, -.01, up), p(r * .3, -.01, 0), n, g, LEAF); quad(p(r, 0, up), p(r + l * .35, w, up + .03), p(r + l, 0, up - .13), p(r + l * .35, -w, up + .03), n, g, LEAF); }
      if (echo) cone(x, echo.y, .17, .16, y, y + .13, '#17181a'); });
    if (inside) as(0, () => [29.4, 31.4].forEach((z) => { const x = 14.83 + 5.6; tube(x, z, .02, 6.5, 7.98, '#33363a', STEEL); cone(x, z, .2, .2, 7.94, 8, '#8d9196', STEEL); cone(x, z, .09, .09, 6.35, 6.52, '#8d9196', STEEL); ringOf([[.12, .12, 5.3, 0], [.2, .2, 5.5, .2], [.25, .25, 5.8, .4], [.2, .2, 6.15, .3], [.09, .09, 6.42, .8]], x, z, 12, rgb('#b4bac0'), LEATHER); }));   // two gray glass pendants over the bar: only in the walk, the model from outside has no ceiling to hang them on; no reading of their own, so never lit   // the small round speaker, at the end where the full wall begins
    /* pantry and laundry */
    fx('appliance', /washer|dryer/).forEach((x) => { const r = x.rect, x0 = r[0], x1 = r[0] + r[2], z0 = r[1], z1 = r[1] + r[3], m = (x0 + x1) / 2, SEAM = '#8f989d'; box(x0 + .1, 0, z0 + .1, x1 - .1, .16, z1 - .1, '#3b4044'); soft(x0, .14, z0, x1, 3, z1, '#f3f4f5', PLAIN, .1);
      box(x0 + .08, 3, z0, x1 - .08, 3.55, z0 + .34, '#dfe3e6'); box(x0 + .16, 3.08, z0 + .34, x1 - .16, 3.47, z0 + .37, '#2b3136', LEATHER); [.42, .8].forEach((d) => { box(x0 + d, 3.17, z0 + .37, x0 + d + .22, 3.39, z0 + .43, '#c9cfd3', STEEL); }); box(x1 - .95, 3.2, z0 + .37, x1 - .35, 3.36, z0 + .38, '#11151a', LEATHER);   // the display reports nothing: dark
      if (/washer/.test(x.label)) { box(x0 + .26, 3, z0 + .52, x1 - .26, 3.012, z1 - .16, SEAM); box(x0 + .3, 3.012, z0 + .56, x1 - .3, 3.06, z1 - .2, '#fbfcfc'); box(m - .3, 3.06, z1 - .42, m + .3, 3.075, z1 - .3, '#b4bcc1', STEEL); }
      else { box(x0 + .3, 3, z0 + .5, x1 - .3, 3.012, z1 - .3, '#e3e7e9'); box(x0 + .36, .8, z1, x1 - .36, 2.45, z1 + .02, SEAM); box(x0 + .4, .84, z1 + .02, x1 - .4, 2.41, z1 + .07, '#fbfcfc'); box(x1 - .62, 1.4, z1 + .07, x1 - .5, 1.9, z1 + .12, '#b4bcc1', STEEL); } });
    as(0, () => [1.3, 2.4, 3.5].forEach((y, k) => { box(H(6.5), y, 19.2, H(8.7), y + .07, 20.1, '#fbfaf6'); for (let i = 0; i < 6; i++) k === 1 && i > 2 ? i === 4 && soft(H(7.6), y + .07, 19.3, H(8.6), y + .6, 20, '#a98455', CARPET) : cone(H(6.72) + i * .34, 19.55 + (i % 2) * .22, .13, .13, y + .07, y + .5, ['#a33b30', '#d9c48a', '#5c7f56', '#c8772f', '#e4e1d8', '#4a6a94'][(i + k * 2) % 6]); })); { const x = H(7.6), z = 20.9; cone(x, z, .47, .47, 0, .12, '#1b1e21'); cone(x, z, .44, .46, .12, 1.72, '#b7bcbe', STEEL); cone(x, z, .49, .49, 1.72, 1.8, '#1b1e21'); ringOf([[.47, .47, 1.8, .3], [.36, .36, 1.95, .7], [0, 0, 2, 1]], x, z, 16, rgb('#c9ced0'), STEEL); box(x - .1, .04, z + .44, x + .1, .1, z + .66, '#1b1e21'); }   // a step-on can
    /* master bath */
    fx('counter').filter((q) => q.rect[1] < 20).forEach((x) => { const r = x.rect; cabinet(r, 0, 2.75, 's', 5, 1, WHITE, '#fbfaf6', { panel: true }); box(r[0] - .05, 2.75, r[1] - .05, r[0] + r[2] + .05, 2.92, r[1] + r[3] + .08, '#3b311a', MARBLE); picture(false, 11, 1, r[0] + .35, r[0] + r[2] - .35, 3.05, TOP - .06, '#fbfaf6', '#a9bbc2', STEEL);
      fx('sink').forEach((q) => { const a = q.at; if (!within(a[0], a[1], polyOf(x))) return; ringOf([[.62, .52, 2.92, 0], [.62, .52, 2.98, .7], [.5, .42, 3, 1]], a[0], a[1] + .05, 20, rgb('#ffffff'), PLAIN); ringOf([[.5, .42, 2.99, 1], [0, 0, 2.96, 1]], a[0], a[1] + .05, 20, rgb('#d3d8da'), PLAIN); box(a[0] - .07, 2.92, a[1] - .68, a[0] + .07, 3.4, a[1] - .54, '#121314', STEEL); box(a[0] - .07, 3.32, a[1] - .6, a[0] + .07, 3.4, a[1] - .2, '#121314', STEEL); }); });
    fx('tub').filter((q) => q.rect[1] > 10).forEach((x) => { const r = x.rect; const X = r[0] + r[2] - 2.75; for (let i = 0; i < 11; i++) box(X + i * .25, .35, r[1] - .1 + (i % 2) * .07, X + i * .25 + .25, TOP - .1, r[1] + (i % 2) * .07, i % 2 ? '#d5cfc0' : '#cbc5b5'); octopus(X, r[1] - .115); box(r[0], TOP - .1, r[1] - .06, r[0] + r[2], TOP - .04, r[1], '#3a3a3a', STEEL); });
    P.fixtures.filter((x) => x.kind === 'rect' && x.rect[0] === H(10.95)).forEach((x) => { const r = x.rect, R = '#3c1114'; [[0, 0], [r[2] - .14, 0], [0, r[3] - .14], [r[2] - .14, r[3] - .14]].forEach((c) => box(r[0] + c[0], 0, r[1] + c[1], r[0] + c[0] + .14, .5, r[1] + c[1] + .14, R)); cabinet(r, .45, 3.35, 'n', 1, 6, R, '#4d171a', { mat: LEATHER, knob: '#b9b5ac' }); box(r[0] - .06, 3.35, r[1] - .06, r[0] + r[2] + .06, 3.44, r[1] + r[3] + .02, '#2a0d0f', LEATHER); });   // jewelry cabinet
    onWall(true, H(15), -1, 13.72, 13.92, 3.3, 3.62, .04, '#6e6a62');   // the switch between the two doors
    /* office: slate walls, a desk under a dark cloth with four screens, a red-brown sideboard, dark shelves in the corner */
    fx('rect', /Angela/).forEach((x) => as(0, () => { const r = x.rect, cx = r[0] + r[2] / 2, cz = r[1] + r[3] / 2; rbox([r[0] - .08, r[1] - .08, r[2] + .16, r[3] + .16], .12, 2.42, '#33241c', CARPET, { top: '#3f2d23' }); box(cx - .07, 2.42, cz + .1, cx + .07, 4.3, cz + .24, '#141618'); [[-1.75, 2.62], [.05, 2.62], [-1.75, 3.62], [.05, 3.62]].forEach((q) => { box(cx + q[0], q[1], cz - .05, cx + q[0] + 1.7, q[1] + .92, cz + .06, '#15181b'); box(cx + q[0] + .06, q[1] + .06, cz + .06, cx + q[0] + 1.64, q[1] + .86, cz + .07, '#2b3238', LEATHER); }); box(cx - .9, 2.42, cz + .55, cx + .6, 2.48, cz + 1.05, '#1b1e21'); }));
    fx('rect', /^desk$/).forEach((x) => { const r = x.rect; cabinet([r[0] + .6, r[1], r[2] - .6, r[3]], .7, 2.7, 'w', 3, 1, '#6a2c1a', '#7d3823', { top: '#7f3b25', topMat: LEATHER }); [[0, 0], [1, 0], [0, 1], [1, 1]].forEach((c) => box(r[0] + .6 + c[0] * (r[2] - .8), 0, r[1] + c[1] * (r[3] - .2), r[0] + .8 + c[0] * (r[2] - .8), .7, r[1] + .2 + c[1] * (r[3] - .2), '#55220f')); soft(r[0] + .8, 2.7, r[1] + 2.2, r[0] + 2.2, 3.4, r[1] + 3.9, '#24272b', PLAIN, .1); plant(r[0] + 1.5, r[1] + 4.7, 2.7, .7, '#e4e0d6'); });
    [.6, 1.6, 2.6, 3.6].forEach((y) => { box(H(38.2), y, 24.9, H(39.2), y + .08, 28.9, '#2c1e17'); for (let i = 0; i < 5; i++) box(H(38.5), y + .08, 25.2 + i * .74, H(38.9), y + .35 + ((i * 3 + y * 5) % 4) * .1, 25.55 + i * .74, ['#b89a52', '#7e2f2a', '#d6cfbd', '#3f5b78', '#8c6a43'][(i + Math.round(y)) % 5]); }); [24.85, 28.85].forEach((z) => box(H(38.2), 0, z, H(39.2), TOP - .1, z + .1, '#2c1e17'));
    [[31.1, 3.35], [32, 3.35], [31.1, 2.35], [32, 2.35], [36.2, 3.3], [37.1, 3.3], [36.2, 2.3]].forEach((q) => picture(false, 29.25, -1, H(q[0]), H(q[0] + .78), q[1], q[1] + .85, '#2a1c15', '#eee8d8')); set(H(32.7), 23.4, 1.2, () => { seat(2.4, 2.2, 1, '#2c4660', .35); }); box(H(36.7), 0, 25.6, H(37.5), 1.6, 26.7, '#17191b', PLAIN, { top: '#2b2e31' });
    /* garage */
    fx('bench').forEach((x) => { const r = x.rect, saw = /saw/.test(x.label), e = r[0] + r[2]; if (saw) { box(r[0], 2.8, r[1], e, 3, r[1] + r[3], '#b98a55', WOOD); [[r[0] + .05, r[1] + .1], [e - .3, r[1] + .1], [r[0] + .05, r[1] + r[3] - .35], [e - .3, r[1] + r[3] - .35]].forEach((c) => box(c[0], 0, c[1], c[0] + .25, 2.8, c[1] + .25, '#94703f', WOOD)); soft(r[0] + .3, 3, r[1] + 2, r[0] + 1.7, 3.7, r[1] + 3.7, '#a5a9ab', STEEL, .1); box(r[0] + .95, 3.7, r[1] + 2.4, r[0] + 1, 4, r[1] + 3.3, '#dfe3e5', STEEL); return; }
      box(r[0], 2.85, r[1], e, 3, r[1] + r[3], '#26282a', PLAIN, { top: '#a8292c', topMat: CARPET }); box(r[0], .4, r[1] + .3, e, .5, r[1] + r[3], '#1b1d1f'); for (let u = r[0]; u < e; u += 3.3) box(u, 0, r[1] + .1, u + .25, 2.85, r[1] + .35, '#1b1d1f'); const z = 34.05; box(r[0], 3, z - .12, e, 3.62, z, '#c9b48e', CARPET); for (let i = 0; i < 24; i++) box(r[0] + .3 + i * .4, 3.08, z - .2, r[0] + .42 + i * .4, 3.36 + (i * 7 % 5) * .04, z - .12, ['#2b2e31', '#b3262b', '#c9ccce', '#d9a21f'][i % 4], STEEL);
      cabinet([r[0] + .4, z - 1, r[2] - 1.2, 1], 3.64, TOP - .02, 'n', 6, 1, '#9c1f24', '#b3262b', { knob: '#e3e5e6' }); [1.4, 4.7].forEach((d, i) => cone(r[0] + d, r[1] + 1.1, .62, .7, 0, 2, i ? '#e9e9e6' : '#17191b')); soft(r[0] + 4.6, 3, r[1] + .4, r[0] + 5.4, 3.4, r[1] + 1.2, '#2f5d92', STEEL, .1); });
    cabinet([11.05, 31.9, 1.9, 1.9], .2, 3.6, 'n', 1, 7, '#8f1b20', '#b3262b', { knob: '#d5d8d9' });
    set(5.6, 30.2, -1.2, () => { cone(0, 0, .75, .7, 0, .12, '#2a2d30', STEEL); cone(0, 0, .09, .09, .12, 2.1, '#8c9194', STEEL); soft(-.75, 2.05, -.75, .75, 2.4, .75, '#17191b'); soft(-.9, 2.2, -.7, -.62, 3.7, .7, '#17191b'); });
    { const c = .8; for (let i = 0; i < 26; i++) { const z = 9.6 + (i * .37) % 4.8, y = 1.7 + (i * 5 % 9) * .24; box(c, y, z, c + .16 + (i % 3) * .06, y + .5 + (i % 4) * .2, z + .16, ['#c4252b', '#1c1e20', '#d9a21f', '#8c9194', '#2f5d92'][i % 5]); } [10.2, 10.75].forEach((z) => box(c + .3, 0, z, c + .4, 4.4, z + .1, '#c3c8ca', STEEL)); for (let y = .6; y < 4.2; y += .7) box(c + .32, y, 10.2, c + .38, y + .08, 10.85, '#c3c8ca', STEEL); }
    [[1.6, 12.2], [1.6, 13.1], [2.5, 12.6], [1.6, 14]].forEach((q) => { soft(q[0], 0, q[1], q[0] + .7, .95, q[1] + .72, '#b3201f', PLAIN, .12); box(q[0] + .25, .95, q[1] + .2, q[0] + .45, 1.1, q[1] + .5, '#17191b'); }); cone(2.4, 10.1, .7, 1, .5, 1.1, '#a8292c'); plant(2.4, 10.1, .9, 1.7, '#d9d7d0');
    onWall(true, .8, 1, 18.6, 19.9, 2.3, 4.2, .02, '#dfe3e6');
    // The mower and the clock are devices on the plan, so they stand where the plan has them.
    const at = (n) => devs().find((d) => d.n === n), m = at(80), c = at(79);
    if (m) set(m.x, m.y, 0, () => { soft(-1, .4, -1.35, 1, 1.05, 1, '#c01f28', PLAIN, .25); soft(-.6, 1.05, -.95, .6, 1.6, .15, '#1e2124', LEATHER, .2); cone(0, -.4, .36, .3, 1.6, 1.85, '#34383c', STEEL); [[-1.12, -1.05, .38], [.92, -1.05, .38], [-1.12, .7, .5], [.92, .7, .5]].forEach((w) => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832, q = (t, x) => [w[0] + x, w[2] + w[2] * Math.sin(t), w[1] + w[2] * Math.cos(t)]; quad(q(a, 0), q(b, 0), q(b, .2), q(a, .2), [0, Math.sin(a), Math.cos(a)], rgb('#17191b'), PLAIN); [0, .2].forEach((x) => quad([w[0] + x, w[2], w[1]], q(a, x), q(b, x), [w[0] + x, w[2], w[1]], [x ? 1 : -1, 0, 0], rgb('#c9cccd'), STEEL)); } }); [-.8, .7].forEach((d) => { for (let i = 0; i < 6; i++) box(d, 1 + i * .37, .95 + i * .3, d + .1, 1.42 + i * .37, 1.1 + i * .3, '#23262a'); }); box(-.8, 3.1, 2.55, .8, 3.2, 2.65, '#23262a'); soft(-.55, 1, 1, .55, 1.9, 2.3, '#17191b', CARPET); });
    { const k = at(62); if (k) { box(k.x - .5, 0, k.y + .3, k.x + .5, .75, k.y + .62, '#23272b', LEATHER, { top: '#3a4046' }); box(k.x - .5, 0, k.y - .5, k.x + .5, .05, k.y + .3, '#2f343a'); [-.22, .14].forEach((q) => box(k.x + q, .1, k.y + .27, k.x + q + .08, .2, k.y + .3, '#c9a24a', STEEL)); } }   // Sharky's dock
    if (c) as(0, () => { const from = buf.length, x = c.x, z = c.y, W = '#4a160d', B = '#571c11'; box(x - .55, 0, z - .8, x + .35, .8, z + .8, W, LEATHER); box(x - .42, .8, z - .6, x + .35, 3, z + .6, W, LEATHER); box(x - .55, 3, z - .8, x + .35, 4.3, z + .8, B, LEATHER); box(x - .6, 4.3, z - .9, x + .35, 4.42, z + .9, W); box(x - .5, 4.42, z - .45, x + .3, 4.7, z + .45, B); box(x - .44, 1, z - .4, x - .42, 2.85, z + .4, '#1f1512', LEATHER); [-.2, 0, .2].forEach((d) => box(x - .46, 1.8, z + d - .05, x - .44, 2.6, z + d + .05, '#d9b04a', STEEL)); box(x - .57, 3.12, z - .55, x - .55, 4.2, z + .55, '#c9a24a', STEEL); box(x - .59, 3.22, z - .42, x - .57, 4.08, z + .42, '#f3ead2'); for (let i = 0; i < 12; i++) { const q = i * .5236, y = 3.65 + .365 * Math.cos(q), w = z + .355 * Math.sin(q), h = i % 3 ? .014 : .03; box(x - .595, y - h, w - h, x - .59, y + h, w + h, '#1c1512'); } for (let i = from; i < buf.length; i += 10) buf[i + 1] = clockY(buf[i + 1]); });   // its hands and its pendulum: clockwork()
  }
  function octopus(x, z) {   // the arms on the light curtain: bands that get thinner and curl in at the end
    const col = rgb('#4b463d'), arm = (p, w) => { const n = 22, at = (u) => { const v = 1 - u, b = (i) => v * v * v * p[0][i] + 3 * v * v * u * p[1][i] + 3 * v * u * u * p[2][i] + u * u * u * p[3][i]; return [b(0), b(1)]; }; let a = null; for (let i = 0; i <= n; i++) { const u = i / n, c = at(u), d = at(Math.min(1, u + .02)), e = at(Math.max(0, u - .02)), l = Math.hypot(d[0] - e[0], d[1] - e[1]) || 1, h = w * (1 - u * .85) / 2, q = [[x + c[0] - (d[1] - e[1]) / l * h, c[1] + (d[0] - e[0]) / l * h, z], [x + c[0] + (d[1] - e[1]) / l * h, c[1] - (d[0] - e[0]) / l * h, z]]; if (a) quad(a[0], a[1], q[1], q[0], [0, 0, -1], col, CARPET); a = q; } };
    arm([[2.7, 1.2], [1.2, .4], [.3, 1.9], [1.2, 2.2]], .3); arm([[2.75, 2.2], [1.7, 1.4], [1.1, 3.6], [2, 3.5]], .26); arm([[2.7, 3], [2.4, 4.2], [.9, 4.4], [.35, 3.4]], .24); arm([[.1, .7], [1, .4], [.9, 1.5], [.35, 1.3]], .16);
  }
  function masterBed(r) {
    const W = '#241611', x = r[0], z = r[1], X = x + r[2], Z = z + r[3], m = (z + Z) / 2; box(x, 0, z - .1, x + .3, 3.9, Z + .1, W, LEATHER, { top: '#3a251c' }); box(x - .05, 3.9, z - .2, x + .4, 4.05, Z + .2, W, LEATHER); [0, 1].forEach((i) => box(x + .3, 2.4, z + .3 + i * 3, x + .34, 3.6, z + 3 + i * 3, '#33211a', LEATHER));
    box(x + .3, .5, z, X - .3, 1, Z, W, LEATHER); box(X - .35, 0, z - .1, X, 1.95, Z + .1, W, LEATHER, { top: '#3a251c' }); box(X, .35, z + .3, X + .04, 1.65, m - .15, '#33211a', LEATHER); box(X, .35, m + .15, X + .04, 1.65, Z - .3, '#33211a', LEATHER);
    soft(x + .3, 1, z + .05, X - .37, 2.05, Z - .05, '#9a7340', PATTERN, .3); [0, 1].forEach((i) => soft(x + .4, 1.9, z + .4 + i * 2.9, x + 1.9, 2.55, z + 3.1 + i * 2.9, '#8a6a3c', PATTERN, .3)); [-.75, .75].forEach((d) => set(x + 2.1, m + d, .78 + d * .3, () => soft(-.65, 2.05, -.65, .65, 2.75, .65, '#dd5716', CARPET, .3))); soft(X - 2, 1.95, z + .1, X - .7, 2.16, Z - .1, '#dd5716', CARPET, .1);
  }
  function guestBed(r) {   // head to the east: a wall of dark planks with two small lamps, a striped cover
    const x = r[0], X = r[0] + r[2], z = r[1], Z = z + r[3], m = (z + Z) / 2; box(X - .25, 0, z - 1.1, X - .02, 3.1, Z + 1.1, '#3a2b24', WOOD, { top: '#4c392f' }); box(x + .1, .3, z + .1, X - .3, .9, Z - .1, '#23345a', CARPET);
    [[0, .3, '#e4dcc6'], [.3, .62, '#2b3f63'], [.62, .8, '#c2322a']].forEach((q) => soft(x + r[2] * q[0], .5, z - .04, x + r[2] * q[1] + .12, 1.98, Z + .04, q[2], CARPET, .2)); soft(X - 1.5, .6, z, X - .28, 1.9, Z, '#ece7da', CARPET, .2); [0, 1].forEach((i) => soft(X - 1.55, 1.85, z + .2 + i * 2.2, X - .4, 2.45, z + 2.2 + i * 2.2, i ? '#c9ae84' : '#e8dfcb', CARPET, .3));
    [z - .75, Z + .75].forEach((q) => { cone(X - .55, q, .5, .5, 1.75, 1.85, '#4c392f', WOOD); box(X - .4, 2.5, q - .03, X - .25, 2.56, q + .03, '#b08a3c', STEEL); cone(X - .5, q, .26, .1, 2.3, 2.55, '#1b1c1e'); }); picture(true, H2(35.17), -1, m - 2.1, m + 2.1, 3.25, TOP - .05, '#7a3317', '#241c18'); as(1.9, () => { for (let i = 0; i < 9; i++) onWall(true, H2(35.17), -1, m - 1.8 + i * .42, m - 1.55 + i * .42, 3.45, 4.2 - (i % 3) * .2, .13, i % 2 ? '#b8893a' : '#8c4a22', STEEL); });
  }
  const H2 = P.H;
  // Drawn only: nothing in the house reports whether it burns, so it never shows a flame.
  function hearth(r) { const w = r[0] + r[2], m = r[1] + r[3] / 2, f = w - .42, W = '#f7f5f0', T = '#fffdf8';   // w: the wall behind it, f: the face of the surround
    rbox(r, 0, .4, '#a85a3c', BRICK, { top: '#b0644a' }); box(f, .4, m - 2.2, w, 2.2, m + 2.2, W, PLAIN, { top: T });
    box(f - .05, .4, m - 1.45, f, 1.8, m + 1.45, '#15171a', LEATHER); box(f - .07, .72, m - 1.15, f - .05, 1.5, m + 1.15, '#3a2a22'); [-.6, .05, .5].forEach((d, i) => box(f - .1, .74 + i * .1, m + d - .5, f - .07, .86 + i * .1, m + d + .45, '#8a6a4d', WOOD));
    [.48, .58, 1.6, 1.7].forEach((y) => box(f - .08, y, m - 1.3, f - .05, y + .04, m + 1.3, '#5b6066', STEEL));
    for (let i = 0; i < 15; i++) box(f - .14, 2.06, m - 2.17 + i * .3, f, 2.2, m - 2.03 + i * .3, W); box(f - .32, 2.2, m - 2.5, w, 2.38, m + 2.5, W, PLAIN, { top: T }); }
  /* The back deck and the bed below it. The torches, the rope light and the television out there report nothing, so they are never shown lit. */
  // The hutch at the railing (Jeff's photo): the little house on the right as you look out, the wire run on its left.
  // PLACE FOR THE HEATING PAD'S PLUG: there is none yet. When it is in Home Assistant, give it a D(...) line in plan-data.js at (x0 + 1, z0 + .9); until then nothing here says or shows anything.
  function hutch(x0, z0) {
    const W = '#e9e6df', T = '#c8a468', m = x0 + 1.9, x1 = x0 + 4.2, z1 = z0 + 1.75, y = 1.75, post = (x, z, h) => box(x - .06, 0, z - .06, x + .06, h, z + .06, W), bar = (a, b, c, d, h) => box(Math.min(a, c) - .05, h - .05, Math.min(b, d) - .05, Math.max(a, c) + .05, h + .05, Math.max(b, d) + .05, W), wire = rgb('#4a4d50'), t = .012;
    as(0, () => { box(x0, .25, z0, m, 2.1, z1, T, BOARDS); [[x0, z0], [m, z0], [x0, z1], [m, z1]].forEach((q) => post(q[0], q[1], 2.1)); [.3, 1.35, 2.1].forEach((h) => bar(x0, z0 - .02, m, z0 - .02, h)); box(x0 + .1, 1.38, z0 - .28, m - .1, 1.44, z0, '#d8b67c', WOOD); box(x0 + .15, .5, z0 - .03, x0 + .95, 1.2, z0, '#3c3f42', LEATHER);
      const r = 3.25, zm = (z0 + z1) / 2, a = x0 - .16, b = m + .16, roof = rgb('#3a3e46'), q = (z, s) => quad([a, 2, z], [b, 2, z], [b, r, zm], [a, r, zm], [0, .75, s * .66], roof, SPECK); q(z0 - .2, -1); q(z1 + .2, 1); [[x0, -1], [m, 1]].forEach((g) => { quad([g[0], 2.05, z0], [g[0], 2.05, z1], [g[0], r - .06, zm], [g[0], 2.05, z0], [g[1], 0, 0], rgb(T), BOARDS); }); box(a, r - .04, zm - .12, b, r + .05, zm + .12, '#2f333a', SPECK);
      [[x1, z0], [x1, z1]].forEach((p) => post(p[0], p[1], y)); [.1, y].forEach((h) => { bar(m, z0, x1, z0, h); bar(m, z1, x1, z1, h); bar(x1, z0, x1, z1, h); });
      for (let i = 1; i < 14; i++) { const u = m + (x1 - m) * i / 14; [z0, z1].forEach((z) => quad([u - t, .1, z], [u + t, .1, z], [u + t, y, z], [u - t, y, z], [0, 0, -1], wire, PLAIN)); quad([u - t, y, z0], [u + t, y, z0], [u + t, y, z1], [u - t, y, z1], [0, 1, 0], wire, PLAIN); }
      for (let i = 1; i < 9; i++) { const h = .1 + (y - .1) * i / 9, v = z0 + (z1 - z0) * i / 9; [z0, z1].forEach((z) => quad([m, h - t, z], [x1, h - t, z], [x1, h + t, z], [m, h + t, z], [0, 0, -1], wire, PLAIN)); quad([x1, .1, v - t], [x1, .1, v + t], [x1, y, v + t], [x1, y, v - t], [1, 0, 0], wire, PLAIN); quad([x1, h - t, z0], [x1, h - t, z1], [x1, h + t, z1], [x1, h + t, z0], [1, 0, 0], wire, PLAIN); } });
  }
  function heater(x, z) { as(0, () => { const C = '#9a5f42'; cone(x, z, .75, .72, 0, .25, C, STEEL); cone(x, z, .55, .5, .25, 2.4, C, STEEL); cone(x, z, .14, .14, 2.4, 5.6, C, STEEL); cone(x, z, .24, .42, 5.6, 5.9, C, STEEL); cone(x, z, .42, .42, 5.9, 6.5, '#4a423e', STEEL); cone(x, z, 1.45, .3, 6.55, 6.85, '#d5d8da', STEEL); }); }   // the copper patio heater: nothing reads it, so it never glows
  function deck() {
    const H = P.H, D = P.yard.find((y) => y.kind === 'deck'), st2 = P.yard.find((y) => y.kind === 'steps' && y.rect[1] > 20); if (!D) return; const xs = D.poly.map((q) => q[0]), zs = D.poly.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), T = '#b89a72', s0 = st2 ? st2.rect[0] : x0, s1 = st2 ? st2.rect[0] + st2.rect[2] : x0;
    const rail = (a, b, v, c) => { if (b - a < .3) return; const put = (u0, u1, y0, y1, t, col) => (v ? box(c - t, y0, u0, c + t, y1, u1, col, PLAIN) : box(u0, y0, c - t, u1, y1, c + t, col, PLAIN)); put(a, b, 2.45, 2.6, .2, T); put(a, b, .25, .36, .06, T); for (let u = a + .3; u < b; u += .5) put(u, u + .11, .3, 2.45, .05, '#a98c66'); const n = Math.ceil((b - a) / 5); for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; put(u - .15, u + .15, -.6, 2.7, .15, '#a98c66'); } };
    rail(x0, s0, false, z1 - .15); rail(s1, x1, false, z1 - .15); rail(z0 + .3, z1, true, x1 - .15); rail(P.ED + P.KJ + .3, z1, true, x0 + .15);
    [H(14), H(20), H(26), H(32)].forEach((x) => { cone(x, z1 - .15, .05, .05, 2.6, 4.4, '#5b4630'); cone(x, z1 - .15, .12, .2, 4.4, 4.8, '#8c6a3c'); }); [[H(12.7), '#f2f1ec'], [H(23), '#f2f1ec'], [H(29), '#e7e4da']].forEach((q) => plant(q[0], z1 - .2, 2.6, .8, q[1])); plant(x1 - 1, z1 - 1.2, 0, 1.6, '#1d2023');
    const tx = H(25), tz = 34.6; cone(tx, tz, .12, .12, 0, 2.3, '#4b443c'); ringOf([[2.1, 1.7, 2.3, 0], [2.1, 1.7, 2.4, 1], [0, 0, 2.4, 1]], tx, tz, 24, rgb('#6b6258'), STONE); [.5, 2.1, 3.7, 5.3].forEach((t) => set(tx + 2.9 * Math.cos(t), tz + 2.6 * Math.sin(t), t + Math.PI, () => { cone(0, 0, .6, .5, 0, .15, '#57493a'); cone(0, 0, .1, .1, .1, 1.3, '#57493a'); soft(-.8, 1.25, -.8, .8, 1.6, .8, '#c3a77c', CARPET); soft(-.95, 1.4, -.75, -.68, 3.3, .75, '#c3a77c', CARPET); }));
    const shadeOf = (x, z, r, y, col) => { cone(x, z, .07, .07, 0, y + 1.1, '#4b443c'); const c = rgb(col), p = (i) => [x + r * Math.cos(i / 8 * 6.2832), y, z + r * Math.sin(i / 8 * 6.2832)]; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.2832; quad([x, y + 1.1, z], p(i), p(i + 1), [x, y + 1.1, z], [Math.cos(a) * .35, .93, Math.sin(a) * .35], i % 2 ? c : c.map((v) => v * .9), PLAIN); } }; shadeOf(tx, tz, 3.4, 6, '#c9ad80');
    set(H(12.6), 35.4, 0, () => { box(-1.9, .35, -.6, 1.9, 3, .6, '#b9a688'); box(-2.1, 3, -.8, 2.1, 3.12, .8, '#cbb99c'); [[-1.8, -.5], [1.6, -.5], [-1.8, .4], [1.6, .4]].forEach((c) => cone(c[0] + .1, c[1] + .05, .13, .13, 0, .35, '#1d2023')); }); [H(10.4), H(15.2)].forEach((x, i) => set(x, 36.6, i ? 2.6 : .5, () => { box(-.7, 1.2, -.7, .7, 1.28, .7, '#2558b8', CARPET); box(-.78, 1.2, -.7, -.7, 3, .7, '#2558b8', CARPET); [[-.7, -.7], [.6, -.7], [-.7, .62], [.6, .62]].forEach((c) => box(c[0], 0, c[1], c[0] + .08, 1.8, c[1] + .08, '#202327')); }));
    hutch(H(16.7), z1 - 2.15); heater(H(15.4), 33.4); cone(H(12.6), 37.4, .06, .06, 0, 6.9, '#23262a'); cone(H(12.6), 37.4, .34, .12, 3.2, 6.6, '#b3202e', CARPET); cone(H(12.6), 37.4, .75, .75, 0, .2, '#3a3d42');   // the red umbrella is closed
    box(H(29.7), 2.3, P.ED + .27, H(32.7), 4.1, P.ED + .42, '#101316', LEATHER);
    flat([[H(12.2), z1], [x1, z1], [x1, z1 + 1.9], [H(12.2), z1 + 1.9]], GROUND + .05, '#6b6156', STONE); for (let x = H(13.4), i = 0; x < x1 - .5; x += 2.7, i++) ball(x, GROUND + .55, z1 + .95 + (i % 2) * .25, .62 + (i % 3) * .1, .6, i % 3 ? '#3f7038' : '#4d7f3c');
    [[8.8, 43.4], [10.6, 45], [12.8, 46.1], [15.2, 46.8], [17.8, 47.2], [20.4, 47.2], [23, 46.9], [25.6, 46.2], [28, 45.2], [30.2, 43.9], [32, 42.4]].forEach((q, i) => ringOf([[.85, .6, GROUND + .02, 0], [.82, .57, GROUND + .1, 1], [0, 0, GROUND + .1, 1]], H(q[0]), q[1], 9, rgb(i % 2 ? '#b8b0a0' : '#a8a194'), CONCRETE));
  }

  /* ---------- 4. What changes: doors, the garage door, screens, water ---------- */
  let replay = null; const nowMs = () => replay ? replay.t : Date.now();   // a past day being played instead of the readings of now
  const live = () => replay ? replay.L : window.hccLive || {}, S = () => (live().states && live().states()) || null, st = (id) => { const s = S(); return s && s[id]; };
  let grayed = [];
  const isOn = (id) => { const e = st(id); return !!e && e.state === 'on'; }, GRAY = '#8b9096', silent = (id) => { if (!S() || !dead(st(id))) return false; grayed.push(id); return true; },   // asked, and no answer: gray like a silent door, so it is not taken for off
     res = (n) => (live().get && live().get(n)) || null;
  const CANS = { 16: 'light.bedroom_cans', 17: 'light.kitchen_dining_room_cans', 18: 'light.livingroom_cans', 19: 'switch.masterbath_cans' }, LAMPS = { 21: 'switch.bed_lamp_socket_1', 22: 'switch.smart_socket_2_socket_1' };
  const PUMP = 'switch.hot_water_heater_socket_1', FAN = 'switch.mini_smart_socket11_2_socket_1', SENSOR = { front: 'binary_sensor.front_door_contact', deck: 'binary_sensor.back_deck_door_contact', man: 'binary_sensor.garage_man_door_contact' };
  const TV = ['media_player.bedroom_apple_tv', 'media_player.fire_tv_viewing_room'], tvs = P.fixtures.filter((x) => x.kind === 'tv');
  // A screen glows only while a reading says so: a television that is on, a computer that answers. No reading, an unknown one, or a silent one: dark.
  const PCS = { 2: 'binary_sensor.hcc_machines_beast_online', 81: 'binary_sensor.hcc_machines_acer_laptop_online', 82: 'binary_sensor.hcc_machines_garage_laptop_online', 83: 'binary_sensor.hcc_machines_kitchenpc_online', 7: 'media_player.garagepc' }, VAC = 'vacuum.sharky', AWAKE = /^(playing|paused|buffering|on|idle)$/;
  // "Paused" is what a television goes on saying for days after it was left: it counts for one hour, by the clock of the moment shown. When the
  // pause began must be known: no time, one still to come, or a day's first record (dated at midnight, whatever its age): dark.
  const PAUSED = 36e5, awakeTv = (i) => { const e = st(TV[i]) || {}; if (e.state !== 'paused') return AWAKE.test(e.state || ''); const t = replay ? Date.parse(e.last_changed) : live().since ? live().since(TV[i]) : 0, age = nowMs() - t; return !!t && age > -3e5 && age <= PAUSED && (!replay || t > replay.a + 1000); };
  const answers = (n) => { const e = st(PCS[n]); return !!e && (/^media/.test(PCS[n]) ? AWAKE.test(e.state) : e.state === 'on'); };
  const vac = () => { const e = st(VAC), s = e ? e.state : ''; return s === 'cleaning' ? 'ride' : s === 'docked' ? 'dock' : /^(returning|paused|idle|error)$/.test(s) ? 'wait' : ''; };   // '': it does not answer
  const doorNow = (id) => { const e = st(SENSOR[id]); return !e || !/^(on|off)$/.test(e.state) ? null : e.state === 'on' ? 1 : 0; };
  const garageNow = () => { const e = st('cover.garage_door'); return !e || /unavailable|unknown/.test(e.state) ? null : e.state === 'closed' ? 0 : /ing$/.test(e.state) ? .5 : 1; };
  const wet = () => devs().filter((d) => { const r = res(d.n); return d.cat === 'LEA' && r && r.lvl === 'alarm'; });
  const target = () => ({ front: doorNow('front') || 0, deck: doorNow('deck') || 0, man: doorNow('man') || 0, garage: garageNow() || 0, pantry: inside ? WK.pantry() : pick === 'laundry' ? 1 : 0 });
  const swing = { front: 0, deck: 0, man: 0, garage: 0, pantry: 0 };   // where each door stands in the drawing: 0 shut, 1 open
  /* Decoration. Off unless somebody turns it on, on this device only; marked as "for show"; never in a past day, never while one kind of
     thing is looked at. Nothing here is a reading: the fireplace, the tree and the lights report nothing. */
  const decor = (() => { try { return Object.assign({ tree: false, fire: false }, JSON.parse(localStorage.getItem('hcc_house_decor') || '{}')); } catch (_) { return { tree: false, fire: false }; } })();
  const dressed = (k) => decor[k] === true && !replay && !look, TREE = [P.H(27.3), 23.1], BULBS = ['#ff5a4a', '#ffd36a', '#5aff8a', '#5ab4ff', '#ff8ad8'];
  function tree() { const x = TREE[0], z = TREE[1]; cone(x, z, .75, .85, 0, .06, '#a3262a', CARPET); cone(x, z, .16, .14, .05, .8, '#5a3d28'); [[1.55, .5, 2.3], [1.25, 1.6, 3.3], [.95, 2.6, 4.2], [.6, 3.5, 5.1]].forEach((q, i) => cone(x, z, q[0], .06, q[1], q[2], ['#1f5a2c', '#246633', '#2a7039', '#2f7a40'][i], LEAF));
    [[.9, .7, '#b3262b'], [-.8, .95, '#2b5fa8'], [.2, 1.25, '#d9c26a']].forEach((g) => { box(x + g[0] - .28, .06, z + g[1] - .24, x + g[0] + .28, .5, z + g[1] + .24, g[2]); box(x + g[0] - .05, .5, z + g[1] - .25, x + g[0] + .05, .53, z + g[1] + .25, '#f4efe2'); }); }
  function sparkle(t) {
    if (dressed('tree')) { const x = TREE[0], z = TREE[1], on = (i) => .55 + .45 * Math.sin(t * (1.1 + i % 3 * .5) + i * 2.4);
      for (let i = 0; i < 34; i++) { const u = i / 34, r = 1.5 * (1 - u) + .12, a = i * 2.4; puff(x + r * Math.cos(a), .75 + u * 4.1, z + r * Math.sin(a), .5, BULBS[i % 5], .5 + on(i)); } puff(x, 5.25, z, .75, '#ffe9a8', .8 + .2 * Math.sin(t * 1.7)); pool(x, .05, z, 4.6, '#ffc46a', .3);
      const o = P.outline; let k = 0; o.forEach((a, i) => { const b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = .6; s < l; s += 1.5) { k++; puff(a[0] + (b[0] - a[0]) * s / l, TOP + .12, a[1] + (b[1] - a[1]) * s / l, .85, BULBS[k % 5], .6 + .8 * on(k)); } }); }
    if (dressed('fire')) { const h = P.fixtures.find((x) => x.kind === 'hearth'); if (h) { const r = h.rect, x = r[0] + r[2] - .62, m = r[1] + r[3] / 2, g = .7 + .3 * wobble(t, 5);
      for (let i = 0; i < 16; i++) { const u = (t * (.9 + i % 3 * .22) + i * .618) % 1, s = (i * .382 % 1 - .5) * 1.9; puff(x - .06 * u, .82 + u * 1.05, m + s * (1 - .45 * u) + .08 * Math.sin(t * 6 + i), .8 * (1 - u * .6), u < .35 ? '#ffd76a' : u < .7 ? '#ff9a3c' : '#ff5a2a', 1.3 * (1 - u)); }
      puff(x - .3, 1.15, m, 2.1, '#ff8a3a', .7 * g); pool(x - 1.9, .06, m, 5, '#ff8a3a', .6 * g); } }
  }
  let deckPane = null;
  function moving() {
    grayed = []; buf = []; asis = []; if (inside) WK.cans(); if (dressed('tree')) as(0, tree); if (inside && asis.length === 0) as(0, () => 0); if (inside) asis[0] = [0, asis[0][1], 0];
    P.doors.forEach((d) => { if (!SENSOR[d.id]) return;
      const g = seg(d.gap), c = ext.find((e) => e.v === g.v && Math.abs(e.c - g.c) <= .9).c, a = d.a.slice(), b = d.b.slice(); a[g.v ? 0 : 1] = b[g.v ? 0 : 1] = c;
      const x = b[0] - a[0], z = b[1] - a[1], into = g.v ? [1, 0] : [0, d.id === 'deck' ? -1 : 1], way = Math.sign(x * into[1] - z * into[0]) || 1, tx = g.v ? .09 : 0, tz = g.v ? 0 : .09;
      const turn = { turn: way * swing[d.id] * 1.35, at: a, top: '#f1ece2' }; if (d.id === 'deck') { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), c2 = doorNow(d.id) === null ? '#8b9096' : '#2c2624', y1 = TOP - .1, put = (u0, y0, u1, y2) => box(u0, y0, a[1] - .09, u1, y2, a[1] + .09, c2, PLAIN, turn); put(x0, 0, x0 + .36, y1); put(x1 - .36, 0, x1, y1); put(x0 + .36, 0, x1 - .36, .7); put(x0 + .36, y1 - .22, x1 - .36, y1); box(x1 - .3, 2.9, a[1] - .2, x1 - .14, 3.04, a[1] + .2, '#c3a35a', STEEL, turn); deckPane = [x0 + .36, .7, a[1] - .03, x1 - .36, y1 - .22, a[1] + .03, turn]; }   // a dark frame round one pane
      else box(Math.min(a[0], b[0]) - tx, 0, Math.min(a[1], b[1]) - tz, Math.max(a[0], b[0]) + tx, TOP - .1, Math.max(a[1], b[1]) + tz, doorNow(d.id) === null ? '#8b9096' : d.id === 'front' ? '#7c2f24' : '#dfe3e6', PLAIN, turn);
      if (swing[d.id] > .02) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; quad([m[0] - 1.6, .04, m[1] - 1.6], [m[0] + 1.6, .04, m[1] - 1.6], [m[0] + 1.6, .04, m[1] + 1.6], [m[0] - 1.6, .04, m[1] + 1.6], [0, 1, 0], rgb('#ffa51f'), GLOW); } });
    // The pantry doors have no sensor: they stand shut and open while the pantry is the room you look at.
    P.doors.forEach((d) => { if (!/^laundry/.test(d.id)) return; const l = d.a[0] < d.b[0], x0 = Math.min(d.a[0], d.b[0]) + (l ? .14 : .02), x1 = Math.max(d.a[0], d.b[0]) - (l ? .02 : .14), z = d.a[1], o = { turn: (l ? 1 : -1) * swing.pantry * 1.7, at: [d.a[0], z] }, m = (x0 + x1) / 2;
      box(x0, .04, z - .07, x1, TOP - .1, z + .07, '#2f2620', PLAIN, o); [[x0 + .16, m - .07], [m + .07, x1 - .16]].forEach((q) => [[.4, 1.7], [1.95, 3.25], [3.5, 4.2]].forEach((y) => box(q[0], y[0], z - .1, q[1], y[1], z + .1, '#40342c', PLAIN, o))); box(l ? x1 - .16 : x0 + .06, 2.05, z - .16, l ? x1 - .06 : x0 + .16, 2.17, z + .16, '#d8cba6', STEEL, o); });
    const g = seg(P.bigDoors.find((d) => d.id === 'garage-door').seg), s = swing.garage, y0 = GROUND + s * (TOP - GROUND - .5), h = (TOP - y0) / 4;
    if (s < .98) for (let i = 0; i < 4; i++) box(g.a, y0 + i * h, g.c - .12, g.b, y0 + (i + 1) * h - .06, g.c + .12, garageNow() === null ? '#8b9096' : '#f0f1ef', PLAIN, { top: '#dcdedb' });
    if (s < .98) for (let i = 0; i < 4; i++) { const a = y0 + i * h, e = a + h - .06; box(g.a + .02, a + .02, g.c + .12, g.b - .02, e, g.c + .15, '#26282b'); if (i === 2) for (let k = 0; k < 4; k++) { const x = g.a + .5 + k * 2.15, q = Math.min(h - .25, .7); box(x, a + .12, g.c + .15, x + 1.6, a + .12 + q, g.c + .18, '#b3262b'); box(x + .12, a + .22, g.c + .18, x + 1.48, a + .02 + q, g.c + .2, '#9fb4bd'); } }   // inside: black, with red window frames
    if (s > .3) { box(g.a, TOP - .2, g.c, g.b, TOP - .05, g.c + 5 * s, '#e3e5e3'); quad([g.a, GROUND + .1, g.c - 3], [g.b, GROUND + .1, g.c - 3], [g.b, GROUND + .1, g.c], [g.a, GROUND + .1, g.c], [0, 1, 0], rgb('#ffa51f'), GLOW); }
    mast(); if (carHere()) car();
    tvs.forEach((x, i) => { const e = st(TV[i]), r = x.rect, y = x.over ? 2.6 : 2; as(x.over ? .5 : 1.4, () => { box(r[0], y, r[1], r[0] + r[2], TOP - .1, r[1] + r[3], silent(TV[i]) ? GRAY : '#101316'); if (awakeTv(i)) box(r[0] - .06, y + .15, r[1] + .15, r[0], TOP - .25, r[1] + r[3] - .15, e.state === 'playing' ? '#9fd0ff' : '#4f7fb0', GLOW); }); });
    computers(); if (vac() !== 'ride') robot(vac());
    // The lamps themselves: two bedside lamps, and the ceiling lights where the ceiling would be. A lit one glows, in the color of its brightness.
    Object.keys(LAMPS).forEach((n) => { const d = devs().find((x) => x.n === +n), on = isOn(LAMPS[n]); if (!d) return; const q = silent(LAMPS[n]) ? GRAY : ''; lamp(d.x, d.y, 2.1, 1.6, on, q, q); });
    Object.keys(CANS).forEach((n) => { const at = devs().find((x) => x.n === +n); const q = !isOn(CANS[n]); if (inside || (q && !silent(CANS[n])) || !P.cans[n] || !at || (look !== 'lamps' && !(pick && placeAt(at.x, at.y) === pick))) return;   // the ceiling is cut away: from above they would hang in the air, so only in their own room or the lamp view
      const a = (st(CANS[n]) || {}).attributes || {}, b = a.brightness != null ? .8 + .2 * a.brightness / 255 : 1, c = '#' + [255, 236, 190].map((v) => Math.round(v * b).toString(16).padStart(2, '0')).join(''); P.cans[n].forEach((p) => tube(p[0], p[1], .3, TOP - .06, TOP, q ? GRAY : c, q ? PLAIN : GLOW)); });
    if (!inside && (!look || look === 'water')) { const h = P.fixtures.find((x) => x.kind === 'wh'); if (h && silent(PUMP)) tube(h.at[0], h.at[1], 1.02, 2.7, 3.1, GRAY, PLAIN); }   // the pump: a gray band round the heater, where its turning light would be
    if (!look && silent(FAN)) as(0, () => blades(0, GRAY, PLAIN));
    wet().forEach((d) => { const r = room(placeAt(d.x, d.y)); if (r) flat(polyOf(r), .03, '#2f8dff', GLOW); });
    // One thing at a time: the floor of every room that has it takes the color of its answer.
    if (look) ORDER.forEach((id) => { const r = room(id), q = r && !wet().some((d) => placeAt(d.x, d.y) === id) && seen(id); if (q && TINTS[q.cls]) flat(polyOf(r), id === 'garage' || id === 'porch' ? .02 : .03, TINTS[q.cls], TINT); });
    // The room that is open in the list gets a line on top of its walls.
    if (pick && room(pick)) polyOf(room(pick)).forEach((p, i, a) => { const b = a[(i + 1) % a.length]; if (leans(p, b)) set(p[0], p[1], Math.atan2(b[1] - p[1], b[0] - p[0]), () => box(-.05, TOP + .02, -.16, Math.hypot(b[0] - p[0], b[1] - p[1]) + .05, TOP + .16, .16, '#ffc14d', GLOW)); else slab(edge(p, b), .16, TOP + .02, TOP + .16, '#ffc14d', GLOW); });
    // Glass last: it lets the rest through.
    const pane = (w) => slab(w, .05, w.y || 0, TOP - .1, '#bfe0ef', GLASS), fd = P.doors.find((d) => d.id === 'front'), fg = seg(fd.gap), leaf = Math.max(fd.a[0], fd.b[0]);
    wins.forEach((w) => pane(Object.assign({ y: 2.22 }, w))); if (fg.b - leaf > .3) pane({ v: false, c: fg.c, a: leaf + .1, b: fg.b }); as(0, () => baySides((l, win) => { if (win) box(.2, 2.4, -.03, l - .2, bayTop(), .03, '#bfe0ef', GLASS); })); if (deckPane) { const q = deckPane; box(q[0], q[1], q[2], q[3], q[4], q[5], '#bfe0ef', GLASS, q[6]); } if (inside) raise();
  }

  /* ---------- 4b. Air: waves run down every duct to its register and rise from it while the heat or the A/C blows ----------
     Only when the thermostat reports that it heats or cools, not when it is merely set to. The ducts lie under the floor, so they are drawn on it. */
  const AIRS = { heat: '#ff8a3a', cool: '#5fd0ff', fan: '#e6edf2' }, blowing = () => (S() && live().air && live().air()) || '';
  function airs(t) {
    buf = []; station(t); mowing(); const a = !look || look === 'heat' ? blowing() : '', runs = [trunk()].concat(vents()); if (!a && look !== 'heat') return;
    if (!inside) runs.forEach((r) => { const w = r.size / 24; for (let i = 0; i < r.path.length - 1; i++) { const p = r.path[i], q = r.path[i + 1]; box(Math.min(p[0], q[0]) - w, .04, Math.min(p[1], q[1]) - w, Math.max(p[0], q[0]) + w, .045, Math.max(p[1], q[1]) + w, '#4d6475', GLASS); } });
    if (!a) return;
    const col = rgb(AIRS[a]);
    runs.forEach((r, k) => {   // k 0 is the trunk: two waves side by side
      let done = 0; const D = .2;
      for (let i = 0; !inside && i < r.path.length - 1; i++) { const p = r.path[i], q = r.path[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len;
        const at = (s, o) => { const v = o + .2 * Math.sin((done + s) * 2.4 - t * 3); return [p[0] + ux * s - uz * v, .07, p[1] + uz * s + ux * v]; };
        for (let s = 0; s < len; s += D) { const e = Math.min(len, s + D), g = (((done + s - t * 3.2) % 3) + 3) % 3; if (g > 1.9) continue; const w = .11 * Math.sin((g + .15) / 2.1 * Math.PI) + .02; (k ? [0] : [-.32, .32]).forEach((o) => quad(at(s, o - w), at(e, o - w), at(e, o + w), at(s, o + w), [0, 1, 0], col, GLOW)); }
        done += len; }
      if (k) { const v = r.path[r.path.length - 1];   // out of the register and up
        for (let i = -1; i < 2; i++) for (let y = 0; y < 2.4; y += .2) { const g = (((y - t * 1.5 + i * .5) % 1.6) + 1.6) % 1.6; if (g > 1.05) continue; const x = (h) => v[0] + i * .36 + .13 * Math.sin(h * 3.4 - t * 3 + i), w = .07 * (1 - y / 3), z = v[1];
          quad([x(y) - w, y + .08, z], [x(y) + w, y + .08, z], [x(y + .2) + w, y + .28, z], [x(y + .2) - w, y + .28, z], [0, 1, 0], col, GLOW); quad([x(y), y + .08, z - w], [x(y), y + .08, z + w], [x(y + .2), y + .28, z + w], [x(y + .2), y + .28, z - w], [0, 1, 0], col, GLOW); } }
    });
  }

  /* ---------- 4c. Life: small soft lights and mist, each for something the house itself reports ----------
     A device that sends word to Home Assistant sends a light to its hub, at the pace the words really came (one round of
     asking later). The unit in the yard steams while the heat runs and its fan turns while the A/C runs. A television that
     plays flickers. The pump circles while it is on. The cameras are left out. Nothing here is drawn without a reading.
     Since 25 Dec 2026 also: the weather station on its mast turns with the wind and points into it, gusts run over the grass, the
     shade of the clouds drifts over house and lawn, the moon lights the yard from where it stands, and a lit room or a playing
     television shines out of its windows after dark. */
  const TINT_OF = {}, ink = (h) => TINT_OF[h] || (TINT_OF[h] = rgb(h)), BEAT = 3800, CAMERA = { 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1 };
  let pulses = [], known = null, eyeR = [1, 0, 0], eyeU = [0, 1, 0];
  const puff = (x, y, z, r, col, a, mat) => { const c = ink(col), p = (u, v) => buf.push(x + (eyeR[0] * u + eyeU[0] * v) * r, y + (eyeR[1] * u + eyeU[1] * v) * r, z + (eyeR[2] * u + eyeU[2] * v) * r, a, u, v, c[0], c[1], c[2], mat || SHINE); p(-1, -1); p(1, -1); p(1, 1); p(-1, -1); p(1, 1); p(-1, 1); };
  const pool = (x, y, z, r, col, a) => { const c = ink(col), p = (u, v) => buf.push(x + u * r, y, z + v * r, a, u, v, c[0], c[1], c[2], SHINE); p(-1, -1); p(1, -1); p(1, 1); p(-1, -1); p(1, 1); p(-1, 1); };   // a < 0 draws a ring
  const byNo = (n) => devs().find((d) => d.n === n), wobble = (t, k) => .5 + .5 * Math.sin(t * 7.3 + k) * Math.sin(t * 3.1 + k * 2) + .25 * Math.sin(t * 17.7 + k);
  // Who sent word since the last round? Shown one round later, so that each comes at its own moment instead of all at once.
  // Between two fresh ones: the last check-ins once more, one at a time, newest first, and the words say how long ago it was.
  let turnNo = 0, rest = 0; const turnOf = {};
  function again(ms) {
    if (still()) return;   // nothing moves here, so nothing would take the words away again: "checked in 30 min ago" stood there for good
    if (pulses.some((p) => p.t < ms + 1500 && ms < p.t + BEAT * .6)) { rest = ms; return; } if (ms - rest < (crawl ? 12000 : 300) || pick || look || peek) return;   // a slow machine: now and then instead of all the time
    const L = live(), now = Date.now(), old = !L.heard || !L.active || !L.active() ? [] : devs().filter((d) => !CAMERA[d.n] && hubOf(d)).map((d) => [d, L.heard(d.n)]).filter((q) => q[1] && now - q[1] < 7.2e6).sort((a, b) => (turnOf[a[0].n] || 0) - (turnOf[b[0].n] || 0) || b[1] - a[1]); rest = ms; if (!old.length) return;
    const q = old[0]; turnOf[q[0].n] = ++turnNo; pulses.push({ n: q[0].n, name: short(q[0]), t: ms, at: q[1] }); rest = ms;
  }
  const since = (at) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? ' checked in under a minute ago' : m < 60 ? ' checked in ' + m + ' min ago' : ' checked in ' + (m < 90 ? 'an hour' : 'two hours') + ' ago'; };
  function listen() {
    const L = live(), s = S(); if (!s || !L.heard || !L.active || !L.active()) { known = null; pulses = []; return; }
    if (known && known.of === s) return; const now = Date.now(), t0 = performance.now(), first = !known, was = known || {}, fresh = []; known = { of: s, at: now };
    devs().forEach((d) => { if (CAMERA[d.n]) return; const h = L.heard(d.n); known['n' + d.n] = h; if (h && h > now - 60000 && (first || (was['n' + d.n] && h > was['n' + d.n]))) fresh.push([d, h]); });
    if (!still()) fresh.sort((a, b) => b[1] - a[1]).slice(0, 12).forEach((f) => pulses.push({ n: f[0].n, name: short(f[0]), t: t0 + (first ? 1500 + Math.random() * 9000 : Math.max(0, 20000 - (now - f[1]))) }));
  }
  const hubOf = (d) => byNo(/^(CON|LEA|ZIG)$/.test(d.cat) ? 8 : 3) || byNo(1);
  const unit = P.yard.find((y) => y.kind === 'box' && /A\/C/.test(y.label));
  function lively(ms) {
    buf = []; const t = ms / 1000, a = blowing(); lanes();
    if (!look && !inside) {
      pulses = pulses.filter((p) => ms < p.t + BEAT); let said = null; again(ms);
      pulses.forEach((p) => { const k = (ms - p.t) / BEAT, d = byNo(p.n), h = d && hubOf(d); if (k < 0 || !d || !h) return; if (!said || said.at || !p.at) said = p;
        const len = Math.hypot(h.x - d.x, h.y - d.y), y0 = d.cat === 'YAR' ? .5 : 2.6, top2 = 3.5 + len * .16, at = (u) => [d.x + (h.x - d.x) * u, y0 + (TOP - y0) * u + Math.sin(u * Math.PI) * top2, d.y + (h.y - d.y) * u], run = Math.max(0, Math.min(1, (k - .12) / .68)), e = run * run * (3 - 2 * run), C2 = '#6ff2cf';
        const Z = Math.max(1, Math.min(2.1, view.dist / 95)), on = Math.min(1, k * 9), gone = Math.min(1, (1 - k) / .22), r = Math.min(1, k / .4), n = Math.max(10, Math.round(len / 1.1));
        pool(d.x, .12, d.y, 6 * Z, C2, .6 * on * gone); pool(d.x, .14, d.y, 3.4 * Z, C2, .8 * on * gone); pool(d.x, TOP + .06, d.y, 4 * Z, C2, .3 * on * gone); puff(d.x, y0, d.y, 1.3 * Z, '#eafff8', on * gone); puff(d.x, y0, d.y, 3 * Z, C2, on * gone * (.75 + .25 * Math.sin(ms / 90))); if (r < 1) pool(d.x, y0 + .1, d.y, (1 + r * 6) * Z, C2, r - 1);
        if (len > 1) { for (let i = 0; i <= n; i++) { const u = i / n; if (u > e) break; const q = at(u), near = Math.max(0, 1 - (e - u) * 3.2); puff(q[0], q[1], q[2], (.62 + .6 * near) * Z, C2, (.5 + .5 * near) * gone); } if (run > 0 && run < 1) { const q = at(e); puff(q[0], q[1], q[2], 1.9 * Z, '#d8fff2', 1); } }
        if (k > .74) { const z = (k - .74) / .26; pool(h.x, TOP + .1, h.y, (1 + z * 5) * Z, C2, z - 1); puff(h.x, TOP + .1, h.y, 2.2 * Z, C2, 1 - z); } });
      tell(said);
    } else tell(null);
    clockwork(t); if (vac() === 'ride') robot('ride', t);
    if (!look || look === 'heat') {
      if (unit && burning()) flames(t);
      if (a && a !== 'fan') vents().forEach((v, k) => { const e = v.path[v.path.length - 1]; for (let i = 0; i < 4; i++) { const u = ((t * .33 + i / 4 + k * .13) % 1); const s = P.duct.branches[k].side; puff(e[0] + .22 * Math.sin(u * 7 + k + i) - (s ? .5 + u * 1.6 : 0), s ? ventY(5) + u * .7 : .2 + u * 3.6, e[1], .5 + u * .85, AIRS[a], .5 * Math.sin(u * Math.PI)); } });
      if (a && unit) { const r = unit.rect, x = r[0] + 2.2, z = r[1] + 2;
        if (burning()) { const g = .8 + .2 * wobble(t, 1); puff(x, .5, z - 1.8, 1.5, '#ff7a2a', .75 * g); puff(x - 1.7, .5, z, 1.3, '#ff7a2a', .6 * g); pool(x, GROUND + .12, z, 4.2, '#ff7a2a', .4 * g);
          for (let i = 0; i < 9; i++) { const u = ((t * .16 + i / 9) % 1); puff(x + 1 + u * 1.8 + .4 * Math.sin(u * 5 + i * 2), 2.8 + u * 7, z + .5 * Math.sin(u * 4 + i), .45 + u * 1.7, '#ffffff', .8 * Math.sin(Math.min(1, u * 3) * 1.57) * (1 - u), MIST); } }
        else if (a === 'cool') for (let i = 0; i < 4; i++) { const q = t * 9 + i * 1.571, c = Math.cos(q), n = Math.sin(q); quad([x, 2.76, z], [x + 1.1 * c - .22 * n, 2.76, z + 1.1 * n + .22 * c], [x + 1.1 * c + .22 * n, 2.76, z + 1.1 * n - .22 * c], [x, 2.76, z], [0, 1, 0], ink('#dfe6ea'), GLOW); } }
    }
    if (!look || look === 'lamps') {
      tvs.forEach((x, i) => { const e = st(TV[i]), r = x.rect; if (!e || e.state !== 'playing') return; const w = wobble(t, i * 3), z = r[1] + r[3] / 2, c = ['#6fa8ff', '#9fc4ff', '#7fe0ff', '#c8b4ff'][Math.floor(t * 1.3 + i) % 4]; puff(r[0] - .4, 3.3, z, r[3] * .75, c, .35 + .3 * w); pool(r[0] - 3, .1, z, 5.5, c, .16 + .2 * w); });
      Object.keys(LAMPS).forEach((n) => { const d = byNo(+n); if (d && isOn(LAMPS[n])) puff(d.x, 3.2, d.y, 1.9, '#ffb45e', .5); });
    }
    if (!look || look === 'water') { const h = P.fixtures.find((x) => x.kind === 'wh'); if (h && !inside && isOn(PUMP)) for (let i = 0; i < 22; i++) { const q = t * 2.2 - i * .16; puff(h.at[0] + 1.35 * Math.cos(q), .5 + ((i * .13 + t * .5) % 3), h.at[1] + 1.35 * Math.sin(q), .32, '#ff8a5c', .75 * (1 - i / 22)); } }
    shineOut(t, 1 - sky().d); sunFalls(t);
    if (!look || look === 'yard') falling(t); if (inside) { const a0 = buf.length; sparkle(t); for (let i = a0; i < buf.length; i += 10) if (buf[i + 1] > TOP + .05 && !within(buf[i], buf[i + 2], P.outline)) buf[i + 1] = 8.2; } else sparkle(t);
    if (!look && isOn(FAN)) blades(t * 8, '#d9e4ea', GLOW); notes(t);
  }
  /* The computers that report whether they answer (Machine Health). They stand on the table or bench nearest to their spot on the plan;
     the Beast is a case on the floor with one light, its screen is the bedroom television. The four screens on the office desk, the
     garage and deck televisions and the tablets report nothing: they stay dark. A lit screen stands still, so it is no reason in busy(). */
  const DESKS = P.fixtures.filter((x) => x.kind === 'bench').map((x) => ({ r: x.rect, tall: x.rect[3] > x.rect[2], face: x.rect[3] > x.rect[2] ? 0 : -Math.PI / 2, y: 3 }));
  function deskOf(d) {
    const far = (q) => Math.hypot(Math.max(q.r[0] - d.x, 0, d.x - q.r[0] - q.r[2]), Math.max(q.r[1] - d.y, 0, d.y - q.r[1] - q.r[3])), q = DESKS.slice().sort((a, b) => far(a) - far(b))[0], fit2 = (v, a, l) => Math.max(a + Math.min(.95, l / 2), Math.min(a + l - Math.min(.95, l / 2), v)); if (!q || far(q) > 3) return null;
    return { x: q.tall ? q.r[0] + q.r[2] * .55 : fit2(d.x, q.r[0], q.r[2]), z: q.tall ? fit2(d.y, q.r[1], q.r[3]) : q.r[1] + .75, y: q.y, face: q.face };
  }
  const leaf2 = (x0, y0, x1, y1, h, d, col, mt) => { const l = Math.hypot(x1 - x0, y1 - y0), n = [(y1 - y0) / l, (x0 - x1) / l, 0], o = (x, y, z) => [x + n[0] * d, y + n[1] * d, z]; quad(o(x0, y0, -h), o(x0, y0, h), o(x1, y1, h), o(x1, y1, -h), n, rgb(col), mt || PLAIN); };   // a flat sheet that leans back
  // The vent beside the water heater (Jeff's photo, 27 Dec 2026): a black duct up the wall, the black box with its grille, and on it the ionizer (left) and the round fan (right).
  const ventY = (y) => (inside ? y : y * .62), WALL_E = () => P.H(0) - .2;
  function ventBox() {
    const d = byNo(23); if (!d) return; const x = WALL_E(), z = d.y, B = '#1a1b1e', y = ventY; as(0, () => { box(x - .012, 0, z - 1.6, x, 2.31, z + 1.15, '#d6d4cd'); box(x - .014, 0, z + 1.15, x, inside ? 8 : TOP - .01, room('garage').rect[1] + room('garage').rect[3] - .3, '#1f2022'); for (let i = 0; i < 14; i++) cone(x - .55, z, i % 2 ? .5 : .43, i % 2 ? .43 : .5, y(i * .325), y((i + 1) * .325), i % 2 ? '#1b1d20' : '#33363b', LEATHER, false);
      box(x - 1.05, y(4.5), z - .95, x, y(5.7), z + .95, B, LEATHER, { top: '#26282c' }); box(x - 1.08, y(4.65), z - .68, x - 1.05, y(5.55), z + .62, '#2a2c30', LEATHER); for (let i = 0; i < 11; i++) if (i !== 5) box(x - 1.12, y(4.75), z - .56 + i * .1, x - 1.08, y(5.42), z - .52 + i * .1, i % 2 ? '#4a4d52' : '#3b3e43', LEATHER);
      box(x - .85, y(5.7), z - .92, x - .1, y(6.4), z - .12, '#141518', LEATHER, { top: '#222428' }); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) box(x - .87, y(5.82 + r * .13), z - .84 + c * .11, x - .85, y(5.9 + r * .13), z - .77 + c * .11, '#3f4247'); box(x - .88, y(6.05), z - .32, x - .85, y(6.2), z - .2, '#8d9298', STEEL);
      const f = fanSpot(); [[-.5, -.44], [.44, .5]].forEach((q) => box(f[0] + .02, y(5.7), f[2] + q[0], f[0] + .1, f[1] + .1, f[2] + q[1], B)); const n = 18, R = rgb('#17181b'), at = (i, r, dx) => [f[0] + dx, f[1] + r * Math.sin(i / n * 6.2832), f[2] + r * Math.cos(i / n * 6.2832)]; for (let i = 0; i < n; i++) { quad(at(i, .38, -.06), at(i + 1, .38, -.06), at(i + 1, .46, -.06), at(i, .46, -.06), [-1, 0, 0], R, LEATHER); quad(at(i, .46, -.06), at(i + 1, .46, -.06), at(i + 1, .46, .16), at(i, .46, .16), [0, Math.sin(i / n * 6.2832), Math.cos(i / n * 6.2832)], R, LEATHER); quad(at(i, 0, .14), at(i + 1, .46, .14), at(i, .46, .14), at(i, 0, .14), [-1, 0, 0], rgb('#3a3d42'), PLAIN); } });
  }
  function fanSpot() { const d = byNo(23); return [WALL_E() - .6, ventY(5.7) + .5, d.y + .42]; }
  function blades(a, col, mat) { if (!byNo(23)) return; const f = fanSpot(), c3 = ink(col), p = (r, q) => [f[0] + .02, f[1] + r * Math.sin(q), f[2] + r * Math.cos(q)]; for (let i = 0; i < 3; i++) { const q = a + i * 2.094; quad(p(.05, q), p(.33, q - .35), p(.36, q + .3), p(.1, q + .5), [-1, 0, 0], c3, mat); } }
  // The kitchen computer hangs on an arm on the wall beside the pantry doors (Jeff, 27 Dec 2026), its middle about 5 ft up.
  function wallPc() { const d = byNo(83); if (!d) return; const on = answers(83), mute = silent(PCS[83]); as(1.4, () => set(d.x, 22.2, Math.PI / 2, () => { box(0, 3.5, -.2, .05, 3.95, .2, '#2b2e31'); box(.05, 3.68, -.05, .3, 3.78, .05, '#2b2e31', STEEL); box(.3, 3.15, -.92, .38, 4.3, .92, '#101214', LEATHER); box(.38, 3.23, -.84, .39, 4.22, .84, on ? '#8fc4f2' : mute ? GRAY : '#1a1f24', on ? GLOW : LEATHER); if (on) box(.39, 4.08, -.84, .395, 4.16, .84, '#2f5f8f', GLOW); })); }
  function computers() {
    wallPc(); as(0, () => Object.keys(PCS).forEach((n) => { if (+n === 83) return; const d = byNo(+n), on = d && answers(n), mute = d && silent(PCS[n]), at = d && (+n === 2 ? { x: d.x, z: d.y, y: 0, face: Math.PI / 2 } : deskOf(d)); if (!at) return;
      set(at.x, at.z, at.face, () => { const y = at.y, glass = on ? '#8fc4f2' : mute ? GRAY : '#1a1f24', mt = on ? GLOW : LEATHER;
        if (+n === 2) { box(-.75, 0, -.36, .75, 1.6, .36, '#1b1e22', LEATHER, { top: '#2a2e33' }); box(.75, .2, -.28, .77, 1.45, .28, '#101316'); box(.77, 1.3, -.2, .785, 1.38, .2, on ? '#7fe3b4' : mute ? GRAY : '#2a2f34', on ? GLOW : PLAIN); return; }
        const lap = /^8[12]$/.test(n), w = lap ? .62 : .85, x0 = lap ? -.28 : 0, y0 = y + (lap ? .07 : .22), x1 = x0 - (lap ? .3 : .2), y1 = y0 + (lap ? .82 : 1.1);
        if (lap) { box(-.3, y + .01, -w, .5, y + .07, w, '#3a3e43', PLAIN, { top: '#24272b' }); box(-.2, y + .07, -w + .1, .18, y + .08, w - .1, '#4a4f55'); } else { box(-.45, y + .01, -.45, .2, y + .06, .45, '#3a3e43', STEEL); box(-.3, y + .06, -.16, -.2, y0 + .45, .16, '#3a3e43', STEEL); }
        leaf2(x0, y0 - .05, x1, y1, w, -.05, '#3a3e43'); leaf2(x0, y0 - .05, x1, y1, w, 0, '#15181b'); const k = .08; leaf2(x0 - .3 * k, y0 + k, x1 + .3 * k, y1 - k, w - k, .012, glass, mt); if (on) { const q = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u]; leaf2(...q(.1), ...q(.17), w - k, .03, '#2f5f8f', GLOW); } }); }));
  }
  /* Sharky, the vacuum (device 62). It rides only while it reports "cleaning". Where it is, nobody knows: it rides one round through kitchen
     and living room, always clear of walls and furniture. Docked it stands on its dock with a small light; on its way home, paused or in
     trouble it stands a step before it. It does not answer: gray on the dock, no light. Drawn a little larger than it is. */
  const ROUND = [[24.9, 28.1], [23.5, 27], [23.4, 24.4], [23.4, 23.1], [20.6, 23.2], [18.9, 24.2], [18.5, 26.6], [18.4, 31.4], [18.5, 27.2], [20.6, 26.4], [23.2, 26.8], [24.2, 28.2], [27, 28.45], [31, 28.1], [34.4, 28], [35.2, 26], [35.2, 19], [35.6, 16.4], [40.6, 16.9], [41.5, 20], [41.6, 24.2], [40.6, 21], [40.6, 17.6], [36.4, 16.6], [35.1, 18.4], [35.2, 25.6], [34, 28], [31, 28.4], [27, 28.3]];
  let way2 = null, rideFrom = null, sharky = null; function onWay(s) {
    if (!way2) { let p = ROUND; for (let k = 0; k < 3; k++) p = [].concat(...p.map((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; })); const at = [0]; p = p.concat([p[0]]); for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); way2 = { p, at, len: at[at.length - 1] }; }
    s = ((s % way2.len) + way2.len) % way2.len; let i = 1; while (way2.at[i] < s) i++; const a = way2.p[i - 1], b = way2.p[i], k = (s - way2.at[i - 1]) / ((way2.at[i] - way2.at[i - 1]) || 1); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  function robot(mode, t) {
    const d = byNo(62); if (!d) { sharky = null; return; } if (mode !== 'ride') rideFrom = null; else if (rideFrom === null) rideFrom = t;
    const at = mode === 'ride' ? onWay(still() ? 7 : (t - rideFrom) * 1.3) : { x: d.x, z: d.y - (mode === 'wait' ? 1.3 : .1), a: -Math.PI / 2 }, r = inside ? .56 : .72, C3 = mode ? '#2b3036' : '#8b9096'; sharky = { mode, x: at.x, z: at.z, light: !!mode };
    set(at.x, at.z, at.a, () => { cone(0, 0, r * .96, r, .06, .26, C3, PLAIN); cone(0, 0, r * .93, r * .86, .26, .31, mode ? '#4a525a' : '#9a9fa4', mode ? STEEL : PLAIN); cone(-r * .2, 0, r * .3, r * .28, .31, .41, mode ? '#15181b' : '#7e8388'); box(r * .8, .1, -r * .5, r * 1.02, .2, r * .5, mode ? '#15181b' : '#7e8388'); if (mode) box(r * .35, .31, -r * .16, r * .6, .33, r * .16, mode === 'wait' ? '#ffc14d' : '#7fe3b4', GLOW); });
    if (mode === 'ride') { pool(at.x, .36, at.z, r * 2.3, '#6ff2cf', .32); pool(at.x + Math.cos(at.a) * r * 1.5, .06, at.z + Math.sin(at.a) * r * 1.5, r * 1.3, '#d8fff2', .35); }
  }
  /* The grandfather clock (device 79). Its hands show the time of the house, whatever zone the phone is in, and while a past day plays
     the time of that day. The pendulum swings only in pictures that are drawn anyway: it asks for none, so it is no reason in busy(). */
  const DIAL = 3.65; let hands = null, ticks = 0, zone = null;
  function houseMinute() {   // minutes since midnight in the house; the zone is asked once per quarter of an hour, since asking is slow
    const ms = nowMs(), q = Math.floor(ms / 9e5); if (!zone || zone.q !== q) { const p = local(q * 9e5, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(':').map(Number); zone = { q, m: p[0] % 24 * 60 + p[1] }; }
    return (zone.m + Math.floor((ms - q * 9e5) / 6e4)) % 1440;
  }
  function clockwork(t) {
    const d = byNo(79); if (!d) { hands = null; return; } const m = houseMinute(), sw = alive() && !(res(79) && res(79).lvl !== 'ok') ? (inside ? .09 : .15) * Math.sin(t * Math.PI) : 0, x = d.x - .6;
    const hand = (y, a, r0, r1, w, back, col, mt) => { const c = Math.cos(a), n = Math.sin(a), p = (r, s) => [x - back, y + r * c - s * n, d.y + r * n + s * c]; quad(p(r0, -w), p(r0, w), p(r1, w * .6), p(r1, -w * .6), [-1, 0, 0], rgb(col), mt); };
    const dial = clockY(DIAL), top = clockY(2.8), low = top - clockY(1.5);
    hand(dial, m % 720 / 720 * 6.2832, -.05, .23, .03, .004, '#1c1512', PLAIN); hand(dial, m % 60 / 60 * 6.2832, -.07, .35, .02, .008, '#1c1512', PLAIN);
    hand(top, Math.PI + sw, 0, low, .018, -.135, '#d9b04a', STEEL); { const y = top - low * Math.cos(sw), z = d.y - low * Math.sin(sw); for (let i = 0; i < 12; i++) { const p = (k) => [x + .13, y + .14 * Math.cos(k * .5236), z + .14 * Math.sin(k * .5236)]; quad([x + .13, y, z], p(i), p(i + 1), [x + .13, y, z], [-1, 0, 0], rgb('#e6bd55'), STEEL); } }
    hands = { h: Math.floor(m / 60), m: m % 60, swing: sw };
  }
  // The hands stay right on a picture that stands: one picture when the minute changes, and only if none was drawn since and the clock can be seen.
  function tock() {
    clearTimeout(tock.t); if (hands && showing() && W && view && mat && !lost && !document.hidden && !replay && !waiting && !gliding && (inside || !pick || pick === 'living') && houseMinute() !== hands.h * 60 + hands.m) { paint(); ticks++; }
    tock.t = setTimeout(tock, 60050 - Date.now() % 6e4);
  }
  /* The furnace is the gas part of the package unit in the yard; there is none indoors. It burns only while the thermostat itself
     says "heating": not for the fan, not for a set temperature, not when it does not answer. In a replay the moment itself
     must be recorded as heating: the air is held longer to be seen, the flames are not. */
  const burning = () => { if (replay && replay.air && replay.a) return replay.t < replay.z && !replay.gaps.some((g) => replay.t > g[0] && replay.t < g[1]) && replay.air.some((x) => x[2] === 'Heat' && x[0] <= replay.t && (!x[1] || replay.t < x[1])); const c = st('climate.hcc_thermostat'); return !!c && !dead(c) && (c.attributes || {}).hvac_action === 'heating'; };
  function flames(t) {
    const r = unit.rect, x0 = r[0] + .55, z0 = r[1] + .25, tongue = (x, y, z, k, f) => [[0, .34, '#3f8cff', 1], [.24, .34, '#ff8a2a', 1.2], [.5 + .2 * f, .28, '#ffc24a', 1.3 * f], [.74 + .4 * f, .18, '#ffe9a0', 1.1 * f]].forEach((l) => puff(x, y + l[0] * k, z, l[1] * (.55 + .45 * k), l[2], l[3]));
    [[0, 1.1], [1, .9]].forEach((q) => { for (let i = 0; i < 6; i++) { const u = q[1] + i * .34, f = .75 + .25 * wobble(t * 1.6, i * 2.3 + q[0] * 9), p = q[0] ? [x0, z0 + u] : [x0 + u, z0]; tongue(p[0], .62, p[1], 1, f); } });
    for (let i = 0; i < 8; i++) tongue(r[0] + .86, 2.72, r[1] + .85 + i * .35, .8, .7 + .3 * wobble(t * 1.6, i * 1.9)); puff(r[0] + .9, 2.9, r[1] + 2, 2.4, '#ff7a2a', .35 + .08 * wobble(t, 4));
  }
  // The weather over the house. Rain falls only while the station's own gauge counts it. The gauge cannot count snow, so snow and
  // clouds come from the forecast for this hour. The wind in the picture is our own station's, heard in the last 20 minutes, while its
  // cups turn: under 1.5 mph they may be stuck (index.html, "IS THE WIND SENSOR STILL TURNING?"). The forecast's wind is only told in
  // words (`said`), never drawn: nobody measured it here.
  const WIND_CREEP = 1.5, heardOf = (e) => (e ? nowMs() - Date.parse(e.last_reported || e.last_updated) : NaN);
  // The station sends its temperature every minute or so, its rain only when that changes: the silence of the first tells the age of both.
  const mutePws = (min) => !replay && heardOf(st('sensor.my_weather_station_temperature')) > min * 6e4;
  function ownWind() {
    const id = 'sensor.my_weather_station_wind_', e = st(id + 'speed'), v = num(id + 'speed'), b = num(id + 'direction'), g = num(id + 'gust'); if (replay || v === null || b === null || v < WIND_CREEP || !(heardOf(e) < 12e5)) return null;
    const u = (e.attributes || {}).unit_of_measurement || 'mph', k = /km/.test(u) ? .621 : /m\/s/.test(u) ? 2.237 : 1; return { wind: v * k, from: b, gust: Math.max(v, g || 0) * k };
  }
  // Without a forecast nobody knows the sky (`known`): no sun, star or cloud is drawn, the light is even, as under cloud, and the words say it.
  const num = (id) => { const e = st(id), v = e ? parseFloat(e.state) : NaN; return isNaN(v) ? null : v; };
  function weather() {
    const f = st('weather.forecast_home'), a = (f && f.attributes) || {}, w = f && !/^(unavailable|unknown)$/.test(f.state) ? f.state : '', out = num('sensor.my_weather_station_temperature'), rain = mutePws(20) ? 0 : num('sensor.my_weather_station_precipitation_intensity') || 0;
    const own = ownWind(), known = !!w || rain > 0, kmh = /km/.test(a.wind_speed_unit || '') ? .621 : 1, CLOUD = { cloudy: 1, partlycloudy: .45, rainy: 1, pouring: 1, snowy: 1, 'snowy-rainy': 1, fog: 1, 'lightning-rainy': 1, lightning: .9 };
    return { word: w, rain: rain > 0 ? Math.min(1, .35 + rain) : 0, snow: !rain && /^snowy/.test(w) && out !== null && out <= 36 ? .7 : 0, own: !!own, gust: own ? own.gust : null, wind: own ? own.wind : null, from: own ? own.from : null, said: w && a.wind_speed != null ? a.wind_speed * kmh : null, known, cloud: !w ? 1 : a.cloud_coverage != null ? a.cloud_coverage / 100 : CLOUD[w] || 0 };
  }
  const SKYWORD = { cloudy: 'Cloudy', partlycloudy: 'Partly cloudy', sunny: 'Sunny', 'clear-night': 'Clear', rainy: 'Rain near', pouring: 'Heavy rain near', snowy: 'Snow', 'snowy-rainy': 'Sleet', fog: 'Fog', lightning: 'Lightning near', 'lightning-rainy': 'Storms near', windy: 'Windy', 'windy-variant': 'Windy', hail: 'Hail', exceptional: 'Unusual weather' };
  const skyWords = () => { const w = weather(); const at = replay && replay.sky ? replay.sky + ': ' : ''; return !live().active || !live().active() ? '' : w.rain ? at + (replay ? 'Rain' : 'Raining now') + ', by our own gauge' : w.own ? 'Wind ' + Math.round(w.wind) + ' mph, ' + (phone ? 'our station' : 'by our own station') + (w.word ? '. ' + (SKYWORD[w.word] || w.word) + ', by the forecast' : '. No forecast right now') : w.word ? at + (SKYWORD[w.word] || w.word) + (w.said == null ? '' : ', wind ' + Math.round(w.said) + ' mph') + ', by the forecast' : replay ? '' : 'No forecast right now'; };
  /* Wind you can see, only from the speed and the direction our own station measured, from 4 mph on: long, soft, bent veils lying flat on
     the lawn. Rain falls steeply, so a veil never may: one that would stand steeper than 40 degrees on the screen is not drawn. When the
     wind blows towards the eye or away from it, veils lying across it drift with it instead. */
  const blows = (w) => w.own && w.wind >= 4;
  let streaks = 0; function gusts(t, w) {
    streaks = 0; if (inside || !blows(w)) return; const b = w.from * Math.PI / 180, dx = -Math.sin(b), dz = Math.cos(b), n = Math.min(14, Math.round(4 + w.wind * .6)), v = 3 + w.wind * .5, Z = Math.max(1, Math.min(2, view.dist / 95)), c = ink('#eaf4ff'), y = GROUND + .3, len = 30, K = 8;
    for (let i = 0; i < n * 2; i++) { const across = i >= n, span = 96, u = (t * v / span + i * .618) % 1, s = (i * .382 % 1 - .5) * 84, m = (u - .5) * span, p = [];
      for (let k = 0; k <= K; k++) { const l = len * (k / K - .5), bend = 1.5 * Math.sin(l * .13 + i * 2 + t * .3), f = across ? m + bend : m + l, g = across ? s + l : s + bend; p.push([27 + dx * f - dz * g, 17 + dz * f + dx * g]); }
      let steep = 0; const q = p.map((o) => spot(mat, o[0], y, o[1])); for (let k = 1; k <= K; k++) steep = Math.max(steep, Math.atan2(Math.abs(q[k][1] - q[k - 1][1]) * H, Math.abs(q[k][0] - q[k - 1][0]) * W) * 57.3);
      const e = Math.max(0, Math.min(1, (40 - steep) / 12)) * .5 * Math.sin(u * Math.PI); if (e < .02) continue; streaks++; const h = .55 * Z, ox = (across ? dx : -dz) * h, oz = (across ? dz : dx) * h;
      for (let k = 1; k <= K; k++) { const A = p[k - 1], B = p[k], va = 2 * (k - 1) / K - 1, vb = 2 * k / K - 1; [[A, -1, va], [B, -1, vb], [B, 1, vb], [A, -1, va], [B, 1, vb], [A, 1, va]].forEach((o) => buf.push(o[0][0] + ox * o[1], y, o[0][1] + oz * o[1], e, o[1], o[2], c[0], c[1], c[2], SHINE)); } }
  }
  // The weather station on its mast, drawn larger than it is: the cups turn as fast as the wind it measures, the arrow points into the
  // wind. Silent for 20 minutes: gray and still. Calm, or cups that may be stuck: it stands still in its own color.
  let spin = 0, spinAt = 0, turns = 0; const PWS = 67, MAST = 6.4, heardStation = () => { const e = st('sensor.my_weather_station_wind_speed'); return !!replay || (!!e && num(e.entity_id) !== null && heardOf(e) < 12e5); };
  function mast() { const d = byNo(PWS); if (!d || inside) return; const ok = heardStation(), c = ok ? '#e9edf0' : '#8b9096'; cone(d.x, d.y, .16, .12, GROUND, MAST + 2.1, c, STEEL); box(d.x - .32, MAST - 1.5, d.y - .32, d.x + .32, MAST - .5, d.y + .32, c); }
  /* The edge of the umbrella on the deck hangs down all around, and flutters as hard as the wind our own station measures. Calm, a silent
     station or only a forecast: it hangs still. */
  let flutter = 0; function fringe(t, w) {
    flutter = 0; if (look) return; const x = P.H(25), z = 34.6, r = 3.4, y = 6, own = heardStation() && w.own && blows(w) && !still(); flutter = own ? Math.min(.6, .035 * w.wind) : 0; const b = (w.from || 0) * Math.PI / 180, dx = -Math.sin(b), dz = Math.cos(b), c = rgb('#c9ad80'), N = 32;
    const p = (i, low) => { const a = i / N * 6.2832, k = r * .9239 / Math.cos(((i % 4) / 4 - .5) * .7854), s = flutter * (.55 + .45 * Math.sin(t * (4 + w.wind * .12) - i * 1.1) + .2 * Math.sin(t * 9.1 + i * 2.3)) * low, up = Math.abs(s) * .5; return [x + k * Math.cos(a) + dx * s, y + .01 - .75 * low + up, z + k * Math.sin(a) + dz * s]; };
    for (let i = 0; i < N; i++) { const a = (i + .5) / N * 6.2832, n = [Math.cos(a) * .8, .6, Math.sin(a) * .8], e = Math.floor(i / 4) % 2 ? c : c.map((v) => v * .9); quad(p(i, 0), p(i + 1, 0), p(i + 1, .5), p(i, .5), n, e, PLAIN); quad(p(i, .5), p(i + 1, .5), p(i + 1, 1), p(i, 1), n, e.map((v) => v * .82), PLAIN); }
  }
  function station(t) {
    fringe(t, weather());
    const d = byNo(PWS), w = weather(); turns = 0; if (!d || inside || look) return; const ok = heardStation(), own = ok && w.own, dt = Math.max(0, Math.min(.1, t - spinAt)); spinAt = t; if (own && !still()) { turns = Math.min(11, .8 * w.wind + 1); spin = (spin + dt * turns) % 6.2832; }
    const c = rgb(ok ? '#f4f7f9' : '#8b9096'), red = rgb(ok ? '#d8452f' : '#8b9096'), up = [0, 1, 0], y = MAST + .7;
    for (let i = 0; i < 3; i++) { const q = spin + i * 2.0944, a = Math.cos(q), n = Math.sin(q), X = d.x + 1.75 * a, Z = d.y + 1.75 * n; quad([d.x - .1 * n, y, d.y + .1 * a], [X - .1 * n, y, Z + .1 * a], [X + .1 * n, y, Z - .1 * a], [d.x + .1 * n, y, d.y - .1 * a], up, c, PLAIN); ball(X, y, Z, .62, .5, i ? (ok ? '#f4f7f9' : '#8b9096') : ok ? '#d8452f' : '#8b9096'); }
    if (!own) return; const b = w.from * Math.PI / 180 + (still() ? 0 : .1 * Math.sin(t * 1.9) + .06 * Math.sin(t * 4.3)), fx = Math.sin(b), fz = -Math.cos(b), h = MAST + 2.1, at = (s, o) => [d.x + fx * s - fz * o, h, d.y + fz * s + fx * o];
    quad(at(-1.9, -.12), at(1.3, -.12), at(1.3, .12), at(-1.9, .12), up, red, PLAIN); quad(at(1.2, -.55), at(2.5, 0), at(2.5, 0), at(1.2, .55), up, red, PLAIN); quad(at(-2.5, -.6), at(-1.5, -.12), at(-1.5, .12), at(-2.5, .6), up, red, PLAIN);
  }
  // After dark the light of a room falls out of its windows: warm for a lamp that is on, blue and restless for a television that plays.
  let panes = null, shining = 0; const DECK = P.yard.find((y) => y.kind === 'deck');
  function windows() {
    return wins.concat(BAY ? [Object.assign({ low: 2.3, far: BAY.out }, seg(BAY.seg))] : []).map((w) => { const m = (w.a + w.b) / 2, side = (d) => (w.v ? [w.c + d, m] : [m, w.c + d]), d = within(...side(1.2), P.outline) ? -1 : 1, i = side(-d * 1.2), o = side(d * 2); return { w, d, room: placeAt(i[0], i[1]), y: (DECK && within(o[0], o[1], DECK.poly) ? 0 : GROUND) + .14 }; });
  }
  function shineOut(t, dark) {
    shining = 0; if (inside || dark < .25 || (look && look !== 'lamps')) return; panes = panes || windows();
    const on = {}, tv = {}; [CANS, LAMPS].forEach((m) => Object.keys(m).forEach((n) => { const d = byNo(+n), e = st(m[n]), a = (e && e.attributes) || {}; if (!d || !isOn(m[n])) return; const id = PUT[+n] || placeAt(d.x, d.y); on[id] = Math.max(on[id] || 0, a.brightness != null ? .35 + .65 * a.brightness / 255 : m === LAMPS ? .75 : 1); }));
    tvs.forEach((x, i) => { const e = st(TV[i]); if (e && e.state === 'playing') tv[placeAt(x.rect[0] - 1, x.rect[1] + x.rect[3] / 2)] = i + 1; });
    panes.forEach((p) => { const lampOn = on[p.room], k = tv[p.room]; if (!lampOn && !k) return; shining++;
      const w = p.w, m = (w.a + w.b) / 2, half = (w.b - w.a) / 2, lay = (col, a, far) => { const c = ink(col), P2 = (u, v, y) => (w.v ? [w.c + p.d * (.3 + v), y, m + u] : [m + u, y, w.c + p.d * (.3 + v + (w.far || 0))]), put = (q, n) => buf.push(q[0], q[1], q[2], n[0], n[1], n[2], c[0], c[1], c[2], SHINE);
        [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]].forEach((q) => put(P2(q[0] * (half + 1.2 + q[1] * far * .45), q[1] * far, p.y), [a, q[0] * (q[1] ? 1 : .8), q[1]]));   // on the ground, wider with the distance
        const y0 = w.low || 2.3; [[-1, y0], [1, y0], [1, TOP - .15], [-1, y0], [1, TOP - .15], [-1, TOP - .15]].forEach((q) => put(P2(q[0] * half, 0, q[1]), [a * .55, 0, 0])); };
      if (lampOn) lay('#ffb765', 1.15 * lampOn * dark, 11); if (k) lay(['#6fa8ff', '#9fc4ff', '#7fe0ff', '#c8b4ff'][Math.floor(t * 1.3 + k - 1) % 4], (.45 + .4 * wobble(t, (k - 1) * 3)) * dark, 9); });
  }
  /* The sun through the windows (26 Dec 2026). Only while our own station measures real sunshine, within the last 20 minutes: at least a
     third of what a clear sky gives at this height of the sun. The light falls in from where the sun stands, down to the floor or to the first
     wall, with the dust in it. Not in a past day (the sunshine is not among its records), not without the station, not under cloud. */
  let rays = null, sunIn = []; function sunshine() {
    const e = st('sensor.my_weather_station_irradiance'), v = num('sensor.my_weather_station_irradiance'), a = (st('sun.sun') || {}).attributes || {}, el = +a.elevation; if (replay || v === null || !(heardOf(e) < 12e5) || !(el > 4) || a.azimuth == null || !isFinite(+a.azimuth)) return null;
    const k = step2(.3, .65, v / (1000 * Math.sin(el * Math.PI / 180))); return k > .03 ? { k, el, az: +a.azimuth } : null;
  }
  function sunRays(s) {   // where each window lets it in; worked out again only when the sun has moved
    const key = Math.round(s.el * 2) + '/' + Math.round(s.az * 2); if (rays && rays.key === key) return rays.l; const R = Math.PI / 180, h = Math.min(3.5, 1 / Math.tan(s.el * R)), sx = -Math.sin(s.az * R) * h, sz = Math.cos(s.az * R) * h, l = []; panes = panes || windows();
    panes.forEach((p) => { const w = p.w, m = (w.a + w.b) / 2, c = w.c - p.d * .3, o = w.v ? [w.c + p.d * 2, m] : [m, w.c + p.d * 2]; if (-(w.v ? sx : sz) * p.d < .25 * h || !NAMES[p.room] || p.room === 'out' || within(o[0], o[1], P.outline) || blinded(w)) return;   // it must stand before this window, no room on the other side, no blind
      let far = 0; while (far < TOP) { const x = (w.v ? c : m) + sx * (far + .2), z = (w.v ? m : c) + sz * (far + .2); if (placeAt(x, z) !== p.room) break; far += .2; } if (far > .8) l.push({ w, c, room: p.room, far, sx, sz, y0: 2.3, y1: TOP - .2, half: (w.b - w.a) / 2, m }); });
    rays = { key, l }; return l;
  }
  function sunFalls(t) {
    const s = look ? null : sunshine(); sunIn = s ? sunRays(s) : []; if (!sunIn.length) return; const warm = ink('#ffd98a'), Z = inside ? .3 : Math.max(1, Math.min(1.8, view.dist / 95));
    sunIn.forEach((r, n) => { const at = (u, y, f) => { const a = r.m + u * r.half; return [(r.w.v ? r.c : a) + r.sx * f, y - f, (r.w.v ? a : r.c) + r.sz * f]; }, put = (q, a, u, v) => buf.push(q[0], q[1], q[2], a, u, v, warm[0], warm[1], warm[2], SHINE), face = (A, a) => [0, 1, 2, 0, 2, 3].forEach((i) => put(A[i][0], a, A[i][1], A[i][2])), g = inside ? .5 : 1;
      for (let i = 0; i < 4; i++) { const y = r.y0 + (r.y1 - r.y0) * i / 3, f = Math.min(y - .08, r.far); face([[at(-1, y, 0), -.8, 0], [at(1, y, 0), .8, 0], [at(1, y, f), .8, .75], [at(-1, y, f), -.8, .75]], .5 * s.k * g); }
      const b = Math.min(r.y1, r.far); if (b > r.y0 + .3) { const P2 = (u, y) => { const q = at(u, y, y); q[1] = .07; return q; }; face([[P2(-1.15, r.y0 - .4), -1, -1], [P2(1.15, r.y0 - .4), 1, -1], [P2(1.15, b), 1, 1], [P2(-1.15, b), -1, 1]], 1.1 * s.k * g); }
      for (let i = 0; i < 9; i++) { const q = (t * .035 + i * .271 + n * .13) % 1, y = r.y0 + (r.y1 - r.y0) * (i * .382 % 1), f = Math.min(y - .2, r.far) * q, p = at((i * .618 % 1) * 1.7 - .85 + .06 * Math.sin(t * .5 + i * 2), y, f); puff(p[0], p[1] + .12 * Math.sin(t * .7 + i * 1.7), p[2], .17 * Z, '#fff3cf', .95 * s.k * Math.sin(q * Math.PI)); } });
  }
  let drops = null; const under = (x, z) => within(x, z, P.outline) || (z > 28 && z < 39 && x > 22 && x < 52);
  function falling(t) {
    const w = weather(), n = Math.round(w.rain ? 180 + w.rain * 520 : w.snow * 420); gusts(t, w); if (!n) return;
    if (!drops) { drops = []; for (let i = 0; drops.length < 700 && i < 4000; i++) { const a = i * 2.39996, r = 47 * Math.sqrt((i % 997) / 997), x = 27 + r * Math.cos(a), z = 17 + r * Math.sin(a) * .95; if (!within(x, z, P.outline)) drops.push([x, z, (i * .7549 + .37 * Math.sin(i * 12.9)) % 1 + 1]); } }
    const lean = Math.min(1, (w.wind || 0) / 25), b = (w.from || 0) * Math.PI / 180, lx = -Math.sin(b) * lean, lz = Math.cos(b) * lean;
    const far = lotOn(); for (let i = 0; i < Math.min(n, drops.length); i++) { const d = far ? [31 + (drops[i][0] - 27) * 1.75, 30 + (drops[i][1] - 17) * 2.3, drops[i][2]] : drops[i]; if (far && within(d[0], d[1], P.outline)) continue; const u = (t * (w.rain ? 1.5 : .16) + d[2]) % 1, y = GROUND + 17 * (1 - u), x = d[0] + lx * 7 * u + (w.rain ? 0 : .7 * Math.sin(t * 1.3 + i)), z = d[1] + lz * 7 * u; if (w.rain) { const h = far ? .12 : .05, c = ink('#c3dcf5'), lg = far ? 4 : 2.2; quad([x - h * eyeR[0], y, z - h * eyeR[2]], [x + h * eyeR[0], y, z + h * eyeR[2]], [x + h * eyeR[0] - lx * .9, y + lg, z + h * eyeR[2] - lz * .9], [x - h * eyeR[0] - lx * .9, y + lg, z - h * eyeR[2] - lz * .9], [.32, 0, 0], c, SHINE); if (u > .86) { const q = (u - .86) / .14; pool(x, GROUND + .1, z, .3 + q * 1.1, '#c3dcf5', -.7 * (1 - q)); } } else puff(x, y, z, .24, '#ffffff', .95, MIST); }
  }
  // Where the moon stands over this house right now, from the date and the house's own place in Home Assistant (never written here).
  // Its age (0 new, .5 full) is how far it stands from the sun: a mean month counted from one new moon was up to ten points of light
  // off (28 Dec 2026). scripts/moon-sun-test.js holds it, and the sun, against the US Naval Observatory.
  function age(d, l, M) { const R = Math.PI / 180, sin = Math.sin, D = R * (297.85 + 12.190749 * d), sun = R * (280.46 + .9856474 * d + 1.915 * sin(R * (357.529 + .98560028 * d))); return (((l + R * (1.274 * sin(2 * D - M) + .658 * sin(2 * D)) - sun) / (2 * Math.PI)) % 1 + 1) % 1; }
  function moon() {
    const h = st('zone.home'), a = h && h.attributes; if (!a || a.latitude == null) return null; const R = Math.PI / 180, d = nowMs() / 864e5 - 10957.5, sin = Math.sin, cos = Math.cos, ob = R * 23.4397;
    const M = R * (134.963 + 13.064993 * d), F = R * (93.272 + 13.22935 * d), l = R * (218.316 + 13.176396 * d) + R * 6.289 * sin(M), b = R * 5.128 * sin(F), dec = Math.asin(sin(b) * cos(ob) + cos(b) * sin(ob) * sin(l)), ra = Math.atan2(sin(l) * cos(ob) - Math.tan(b) * sin(ob), cos(l)), ph = R * a.latitude, H1 = R * (280.16 + 360.9856235 * d) + R * a.longitude - ra;
    return { el: Math.asin(sin(ph) * sin(dec) + cos(ph) * cos(dec) * cos(H1)), az: Math.PI + Math.atan2(sin(H1), cos(H1) * sin(ph) - Math.tan(dec) * cos(ph)), age: age(d, l, M) };
  }
  // The light of the moon on the yard: how much of it is lit, how dark the sky is, how much cloud. Low, new or hidden: none.
  function moonlight(dark, w) {
    const m = moon(); if (!m || m.el < .1 || dark <= 0) return null; const k = dark * (1 - w.cloud * .9) * (1 - Math.cos(m.age * 6.2832)) / 2, h = Math.max(.35, m.el); return k < .08 ? null : { k, dir: [Math.sin(m.az) * Math.cos(h), Math.sin(h), -Math.cos(m.az) * Math.cos(h)] };
  }
  // The shade of the clouds: only between "a few" and "closed", by the forecast's cover, and only where sun or moon really shine. It
  // drifts the way the wind blows. No cover, no wind direction, no light: no shade.
  const step2 = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const cloudShade = (w, bright) => (inside || look || still() || w.from == null || w.rain ? 0 : step2(.12, .35, w.cloud) * (1 - step2(.82, .97, w.cloud)) * bright);
  // The clouds in the sky go the way the wind goes over the screen, and only while our own station measures one.
  const skyMoves = () => { const w = weather(); clouds.classList.toggle('go', alive() && w.known && w.cloud > .05 && w.own); if (w.own && view) { const b = w.from * Math.PI / 180, x = -Math.sin(b) * Math.cos(view.yaw) - Math.cos(b) * Math.sin(view.yaw); if (Math.abs(x) > .3) clouds.classList.toggle('back', x < 0); } };
  function sunAt(ms, home) {   // the sun over the house at any moment, the same sums as for the moon
    const R = Math.PI / 180, d = ms / 864e5 - 10957.5, sin = Math.sin, cos = Math.cos, ob = R * 23.4397, M = R * (357.5291 + .98560028 * d), L = M + R * (1.9148 * sin(M) + .02 * sin(2 * M)) + R * 282.9372, dec = Math.asin(sin(ob) * sin(L)), ra = Math.atan2(sin(L) * cos(ob), cos(L)), ph = R * home.latitude, H1 = R * (280.16 + 360.9856235 * d) + R * home.longitude - ra;
    return { elevation: Math.asin(sin(ph) * sin(dec) + cos(ph) * cos(dec) * cos(H1)) / R, azimuth: 180 + Math.atan2(sin(H1), cos(H1) * sin(ph) - Math.tan(dec) * cos(ph)) / R };
  }
  function paintSky() {
    skyMoves();
    const k = sky(), w = weather(), m = moon(), up2 = m && m.el > .03, night = 1 - k.d, key = JSON.stringify([Math.round(k.d * 20), Math.round(w.cloud * 10), up2, m && Math.round(m.age * 40), replay && Math.round(replay.t / 3e5), Math.round((w.wind || 0) / 3), w.known, k.none, lotOn(), head.offsetHeight, S() ? 1 : 0]); if (key === paintSky.was) return; paintSky.was = key;
    stars.style.opacity = (k.none || !w.known ? 0 : night * Math.max(0, 1 - w.cloud * 1.02)).toFixed(2); clouds.style.opacity = (!w.known ? 0 : w.cloud * (k.d > .4 ? .95 : .8)).toFixed(2); clouds.style.setProperty('--go', Math.round(190 - Math.min(150, (w.wind || 0) * 5)) + 's'); 
    const day2 = k.d > .5; orb.className = 'h3-orb' + (day2 ? ' sun' : ''); { const el = day2 ? k.el : m ? m.el * 57.3 : 0, az = day2 ? k.az : m ? m.az * 57.3 : 180; orb.style.right = replay ? (W >= 1200 ? Math.max(79, Math.min(94, 95 - ((az % 360) - 60) / 240 * 16)) : wide() ? Math.max(4, Math.min(48, 50 - ((az % 360) - 60) / 240 * 46)) : Math.max(4, Math.min(86, 88 - ((az % 360) - 60) / 240 * 84))).toFixed(1) + '%' : ''; orb.style.top = replay ? Math.round((W >= 1200 ? head.offsetTop + head.offsetHeight + 40 : wide() ? 18 : head.offsetTop + Math.max(82, head.offsetHeight) + 2) + (wide() ? 34 : 8) * (1 - Math.min(1, Math.max(0, el) / 40))) + 'px' : phone && lotOn() ? head.offsetHeight + 12 + 'px' : ''; } orb.style.opacity = !S() || k.none || !w.known ? 0 : day2 ? Math.max(.12, 1 - w.cloud) : up2 ? Math.max(.2, 1 - w.cloud * .85) : 0; { const g = (k.d > .5 ? 2 - 2 * k.d : 2 * k.d) * (1 - .55 * w.cloud); skyBox.style.setProperty('--glow', g.toFixed(2)); skyBox.style.setProperty('--dusk', (k.d > .5 ? 0 : g * .9).toFixed(2)); }   // the light left after sunset and before sunrise
    skyBox.style.setProperty('--grey', (k.d > .5 ? (w.known ? Math.min(1, w.cloud * 1.05 + (w.rain ? .1 : 0)) : .5) : 0).toFixed(2));
    if (!day2 && m) { const f = m.age, lit2 = f < .5, x = 20 * Math.cos(f * 2 * Math.PI); orb.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="#2b3a4c"/><path fill="#f6f0da" d="M22 2A20 20 0 0 ' + (lit2 ? 1 : 0) + ' 22 42A' + Math.abs(x).toFixed(1) + ' 20 0 0 ' + (lit2 ? (x > 0 ? 0 : 1) : (x > 0 ? 1 : 0)) + ' 22 2Z"/><g fill="#8d8a7c" opacity=".3"><circle cx="16" cy="15" r="5"/><circle cx="27" cy="19" r="4"/><circle cx="19" cy="28" r="6"/><circle cx="30" cy="30" r="2.5"/></g></svg>'; } else orb.innerHTML = '';
  }
  // The words for the light that is on its way; between two of them, the weather.
  let told = '';
  function tell(p) { if (peek) p = null; const w = peek ? peek.say : p ? p.name + (p.at ? since(p.at) : ' just checked in') : pick || (look && look !== 'yard') || round || (replay && replay.done) ? '' : stormSay() || skyWords(); beatBox.classList.toggle('sky', !p); if (w === told) return; told = w; if (w) { beatBox.textContent = w; beatBox.style.bottom = foot() + (wide() || replay ? 8 : 4) + (wide() && W < 1000 && !replay ? 50 : 0) + 'px'; } beatBox.classList.toggle('on', !!w); makeWay(); }

  /* ---------- 4d. The yard: the ground that was mown, and the last mow that has a path ----------
     The box on the mower writes down where it was. Those places come from the server only for a family login (plan-live.js, yard()); without one
     nothing of it is drawn and nothing is said. Nothing about them is written in this file: the place of the house comes from Home Assistant, and
     the few feet and the turn below lay the plan over the picture from above, by eye. So the words say "about here".
     The mower drives only from one recorded point to the next. Where two lie far apart, or the house is between them, it is lifted. */
  const LAID = { east: 45, south: 21, turn: -27 }, FAR2 = 60, SPEED = 21, HOP = .9, STOPS = 3, FEWEST = 40;
  let yard = null, yardAsk = 0, storm = null, stormAsk = 0, mowFrom = 0, homeView = null, mownPix = null, mownTex = null;
  const lotOn = () => !inside && !replay && !pick && (look === 'yard' || aim === 'lot'), whereTo = () => (look === 'yard' && !pick ? 'lot' : aim || pick);
  function onPlan(home) { const r = LAID.turn * Math.PI / 180, c = Math.cos(r), n = Math.sin(r), k = Math.cos(home.latitude * Math.PI / 180) * 365220; return (la, lo) => { const X = (lo - home.longitude) * k - LAID.east, Y = (home.latitude - la) * 364000 - LAID.south; return [27 + X * c + Y * n, 17 - X * n + Y * c]; }; }
  const onLot = (p) => p[0] > LOT[0] && p[0] < LOT[2] && p[1] > LOT[1] && p[1] < LOT[3], built2 = (x, z) => within(x, z, P.outline) || (DECK && within(x, z, DECK.poly));
  function routeOf(track) {   // the drive as pieces that were really driven: from, to, seconds
    const runs = [[]]; track.forEach((p) => { let run = runs[runs.length - 1], l = run[run.length - 1]; if (!isFinite(p[0]) || !isFinite(p[1]) || !onLot(p) || built2(p[0], p[1])) { if (run.length) runs.push([]); return; }
      if (l) { const d = Math.hypot(p[0] - l[0], p[1] - l[1]); let free = d <= FAR2; for (let i = 1; free && i < d / 2; i++) free = !built2(l[0] + (p[0] - l[0]) * i * 2 / d, l[1] + (p[1] - l[1]) * i * 2 / d); if (d < .5) return; if (!free) { runs.push([]); run = runs[runs.length - 1]; } } run.push(p); });
    const legs = []; let t = 0; runs.filter((r) => r.length > 1).forEach((r) => { for (let i = 1; i < r.length; i++) { const d = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); legs.push({ a: r[i - 1], b: r[i], t0: t, t1: t += d / SPEED, first: i === 1, last: i === r.length - 1, way: Math.atan2(r[i][1] - r[i - 1][1], r[i][0] - r[i - 1][0]) }); } t += HOP; });
    return legs.length ? { legs, end: t - HOP } : null;
  }
  function learnYard(a) {   // a: what the server gave { mows, cells }, or nothing
    const h = (st('zone.home') || {}).attributes; if (!a || !h || h.latitude == null) return null; const at = onPlan(h), ok = (a.mows || []).filter((m) => Array.isArray(m.track) && m.track.length >= FEWEST && isFinite(Date.parse(m.date))).sort((p, q) => Date.parse(q.date) - Date.parse(p.date))[0];
    const cells = Object.keys(a.cells || {}).map((k) => k.split(',').map((v) => v / 1e5)).filter((q) => isFinite(q[0]) && isFinite(q[1])).map((q) => at(q[0], q[1])).filter(onLot), route = ok ? routeOf(ok.track.map((p) => at(p[0], p[1]))) : null, day = ok && new Date(ok.date), Y = (d) => d.toLocaleDateString('en-US', { year: 'numeric', timeZone: 'America/Chicago' });
    const min = ok && +ok.hours_mow > 0 ? Math.round(ok.hours_mow * 60) : 0; return { cells, route, meter: a.meter == null ? null : a.meter, heard: a.heard || null, say: !route ? '' : 'Last mow with its path recorded: ' + day.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'America/Chicago' }) + (Y(day) === Y(new Date(nowMs())) ? '' : ', ' + Y(day)) + (min ? ', ' + (min >= 60 ? Math.floor(min / 60) + '\u00a0h' + (min % 60 ? '\u00a0' + min % 60 + '\u00a0min' : '') : min + '\u00a0min') : '') + '. About here.' };
  }
  function askYard() {   // once an hour; after a failure again in five minutes
    const L = live(), now = Date.now(); if (replay || !L.active || !L.active() || !S() || document.hidden) return;
    if (L.yard && now > yardAsk) { yardAsk = now + 3e5; Promise.resolve(L.yard()).then((a) => { yardAsk = Date.now() + 36e5; yard = learnYard(a); mownPix = mownMap(yard ? yard.cells : []); if (built && !lost) { mownUp(); shadeKey = ''; drawn = ''; update(); } }).catch(() => {}); }
    if (L.storm && now > stormAsk) { stormAsk = now + 18e4; Promise.resolve(L.storm()).then((d) => { const was = stormSay(); storm = d ? { d, at: Date.now() } : null; if (was !== stormSay()) { drawn = ''; if (built && !lost) update(); } }).catch(() => { storm = null; }); }
  }
  // One soft map of the ground: red = mown (the recorded cells; the grass shader lays the stripes into them), green = the dark where a tree or the house meets the ground.
  // The trees' own dark is kept apart in blue: it comes with the trees.
  const MOWN = 256; let bare = null; function mownMap(cells) {
    if (!bare) bare = ground0(); const m = bare.slice(), w = (LOT[2] - LOT[0]) / MOWN, h = (LOT[3] - LOT[1]) / MOWN, R0 = 6; cells.forEach((p) => { const i0 = Math.max(0, Math.floor((p[0] - R0 - LOT[0]) / w)), j0 = Math.max(0, Math.floor((p[1] - R0 - LOT[1]) / h)); for (let j = j0; j < MOWN && LOT[1] + j * h < p[1] + R0; j++) for (let i = i0; i < MOWN && LOT[0] + i * w < p[0] + R0; i++) { const d = Math.hypot(LOT[0] + (i + .5) * w - p[0], LOT[1] + (j + .5) * h - p[1]) / R0, v = 255 * Math.max(0, Math.min(1, (1 - d) * 2.2)), n = (j * MOWN + i) * 4; if (v > m[n]) m[n] = v; } });
    return m;
  }
  function ground0() {
    const m = new Uint8Array(MOWN * MOWN * 4), w = (LOT[2] - LOT[0]) / MOWN, h = (LOT[3] - LOT[1]) / MOWN, O = P.outline.concat([P.outline[0]]), off2 = (x, z) => { let d = 1e9; for (let i = 1; i < O.length; i++) { const p = O[i - 1], q = O[i], ux = q[0] - p[0], uz = q[1] - p[1], u = Math.max(0, Math.min(1, ((x - p[0]) * ux + (z - p[1]) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(x - p[0] - ux * u, z - p[1] - uz * u)); } return d; };
    for (let j = 0; j < MOWN; j++) for (let i = 0; i < MOWN; i++) { const x = LOT[0] + (i + .5) * w, z = LOT[1] + (j + .5) * h; let a = 0; if (x > -16 && x < 70 && z > -16 && z < 52) a = within(x, z, P.outline) ? 1 : Math.pow(Math.max(0, 1 - off2(x, z) / 14), 1.35);
      m[(j * MOWN + i) * 4 + 1] = 255 * a; }
    return m;
  }
  function treeDark() {
    const w = (LOT[2] - LOT[0]) / MOWN, h = (LOT[3] - LOT[1]) / MOWN; bare = bare || ground0(); mownPix = mownPix || mownMap([]);
    TREES.forEach((t) => { const X = t[0] + 1, Z = t[1] - 1.5, R = t[2] * 1.6, i1 = Math.min(MOWN - 1, (X + R - LOT[0]) / w), j1 = Math.min(MOWN - 1, (Z + R - LOT[1]) / h); for (let j = Math.max(0, Math.floor((Z - R - LOT[1]) / h)); j <= j1; j++) for (let i = Math.max(0, Math.floor((X - R - LOT[0]) / w)); i <= i1; i++) { const d = Math.hypot(LOT[0] + (i + .5) * w - X, LOT[1] + (j + .5) * h - Z) / R, n = (j * MOWN + i) * 4 + 2; if (d < 1) bare[n] = mownPix[n] = Math.max(bare[n], 255 * Math.pow(1 - d * d, .9)); } });
  }
  // The stripes are only drawn while the date of the last recorded mow stands on the screen: in the yard, and where the round stops at it.
  const dated = () => !!(lotOn() && yard && yard.say && (look === 'yard' || (peek && peek.k === 'mow'))); let striped = false;
  function mownUp() { striped = dated(); if (!mownTex) return; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, mownTex); mownPix = mownPix || mownMap([]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MOWN, MOWN, 0, gl.RGBA, gl.UNSIGNED_BYTE, striped ? mownPix : bare); gl.activeTexture(gl.TEXTURE0); }
  let heldAt = 0; const mowRest = (on) => { const t = performance.now(); if (on && !heldAt) heldAt = t; else if (!on && heldAt) { mowFrom += t - heldAt; heldAt = 0; } };   // a card is open over the house: the mower waits where it is and goes on from there
  const mowClock = () => (!yard || !yard.route ? 0 : still() ? yard.route.end : (Math.max(0, (heldAt || performance.now()) - mowFrom) / 1000) % (yard.route.end + STOPS));
  function mowerAt(s) {   // where it is, which way it looks, and how far it is set down (1) or lifted (0)
    const L = yard.route.legs; s = Math.min(s, yard.route.end); let lo = 0, hi = L.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m].t0 <= s) lo = m; else hi = m - 1; } let g = L[lo], k = 1;
    if (s > g.t1 && L[lo + 1]) { const u = (s - g.t1) / HOP; if (u < .5) k = 1 - u * 2; else { g = L[lo + 1]; k = u * 2 - 1; } s = u < .5 ? g.t1 : g.t0; }
    const u = Math.max(0, Math.min(1, (s - g.t0) / (g.t1 - g.t0))), d = u * (g.t1 - g.t0) * SPEED, rest2 = (1 - u) * (g.t1 - g.t0) * SPEED, n = L.indexOf(g), bend = (o, f) => { let q = o.way - g.way; q = Math.atan2(Math.sin(q), Math.cos(q)); return q * f; };   // it turns within the last and the first feet of a line
    let way = g.way; if (rest2 < 5 && !g.last) way += bend(L[n + 1], .5 * (1 - rest2 / 5)); else if (d < 5 && !g.first) way += bend(L[n - 1], .5 * (1 - d / 5)); return { x: g.a[0] + (g.b[0] - g.a[0]) * u, z: g.a[1] + (g.b[1] - g.a[1]) * u, way, k, n };
  }
  function wheel(x, y, z, r, w, col) { const c = rgb(col || '#1d1f21'), hub = rgb('#c9cdd0'), N = 12, p = (i, o, q) => [x + q * Math.cos(i / N * 6.2832), y + q * Math.sin(i / N * 6.2832), z + o]; for (let i = 0; i < N; i++) { const a = (i + .5) / N * 6.2832; quad(p(i, -w, r), p(i + 1, -w, r), p(i + 1, w, r), p(i, w, r), [Math.cos(a), Math.sin(a), 0], c, PLAIN); [-1, 1].forEach((d) => { quad([x, y, z + d * w], p(i, d * w, r), p(i + 1, d * w, r), [x, y, z + d * w], [0, 0, d], c, PLAIN); quad([x, y, z + d * (w + .02)], p(i, d * (w + .02), r * .55), p(i + 1, d * (w + .02), r * .55), [x, y, z + d * (w + .02)], [0, 0, d], hub, PLAIN); }); } }
  function mowing() {   // the mower itself, drawn larger than it is so you find it
    if (!lotOn() || !yard || !yard.route) return; const m = mowerAt(mowClock()), Z = 2.3 * (.25 + .75 * m.k), up = (1 - m.k) * 5;
    set(m.x, m.z, m.way, () => { const i0 = buf.length, bar = (z) => [[-.05, 0], [0, .05]].forEach((o) => { quad([-1.3 - o[0], .95 - o[1], z - .05], [-1.3 + o[0], .95 + o[1], z + .05], [-3.4 + o[0], 3.1 + o[1], z + .05], [-3.4 - o[0], 3.1 - o[1], z - .05], [.7, .7, 0], rgb('#23262a'), PLAIN); });
      soft(-1.5, .32, -1.3, 1.45, 1, 1.3, '#d01424', LEATHER, .4); soft(-.75, .95, -.7, .8, 1.75, .7, '#25282c', LEATHER, .3); cone(0, 0, .42, .36, 1.7, 1.95, '#e9ebec', STEEL); soft(-3, .65, -.85, -1.45, 1.75, .85, '#2f3338', CARPET, .35); [[1.15, .42], [-1.2, .5]].forEach((q) => [-1.42, 1.42].forEach((z) => wheel(q[0], q[1], z, q[1], .16))); bar(-.8); bar(.8); box(-3.5, 3.02, -.85, -3.32, 3.2, .85, '#17191b');
      for (let i = i0; i < buf.length; i += 10) { buf[i] *= Z; buf[i + 1] = GROUND + .08 + up + buf[i + 1] * Z; buf[i + 2] *= Z; } });
  }
  function lanes() {   // the lines it has driven so far: the whole way pale, the last of it bright, and what the blade throws out
    if (!lotOn() || !yard || !yard.route) return; const s = mowClock(), m = mowerAt(s), y = GROUND + .16, line = (a, b, w, k0, k1, col) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * w, z = (b[0] - a[0]) / l * w, c = ink(col), p = (q, d, k) => buf.push(q[0] + x * d, y, q[1] + z * d, k, d, 0, c[0], c[1], c[2], MIST); p(a, -1, k0); p(b, -1, k1); p(b, 1, k1); p(a, -1, k0); p(b, 1, k1); p(a, 1, k0); };
    yard.route.legs.forEach((g) => { if (g.t0 >= s) return; const u = Math.min(1, (s - g.t0) / (g.t1 - g.t0)), e = [g.a[0] + (g.b[0] - g.a[0]) * u, g.a[1] + (g.b[1] - g.a[1]) * u], age = (q) => (still() ? 0 : Math.max(0, 1 - (s - q) / 9)); line(g.a, e, 3.4, .5 + .4 * age(g.t0), .5 + .4 * age(Math.min(s, g.t1)), '#e6f5b8'); });
    { const c = ink('#0a120a'), p = (u, v) => buf.push(m.x + u * 6.5, y + .02, m.z + v * 6.5, .55 * m.k, u, v, c[0], c[1], c[2], MIST); p(-1, -1); p(1, -1); p(1, 1); p(-1, -1); p(1, 1); p(-1, 1); }
    if (still() || m.k < 1) return; for (let i = 0; i < 7; i++) { const u = (s * 1.9 + i / 7) % 1, q = m.way + 1.57 + .5 * Math.sin(i * 5); puff(m.x + Math.cos(q) * (3 + u * 5), GROUND + .5 + Math.sin(u * 3.14) * 1.8, m.z + Math.sin(q) * (3 + u * 5), .5 + u * .6, '#8fbf56', .8 * (1 - u), MIST); }
  }
  /* The car stands on the drive only while its own word says it is at the house and that word is less than an hour old by the car's own clock (Home
     Assistant gives every entity a new time at each restart, so that one does not count). Otherwise it is not drawn, and nothing says why. */
  const CARS = 'device_tracker.gle_350_device_tracker'; function carHere() {
    const e = st(CARS), a = (e && e.attributes) || {}; if (replay || !e || e.state !== 'home' || !a.timestamp || (a.retrievalstatus && a.retrievalstatus !== 'VALID')) return false; let t = String(a.timestamp).replace(' ', 'T');
    if (/(Z|[+-]\d\d:?\d\d)$/.test(t)) t = Date.parse(t); else { const u = Date.parse(t.slice(0, 19) + 'Z'); if (isNaN(u)) return false; t = u + u - Date.parse(new Date(u).toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).replace(' ', 'T') + 'Z'); } const old = Date.now() - t; return old > -3e5 && old < 36e5;
  }
  function car() {   // a large car of no certain color, nose to the garage
    const y = GROUND, B = '#aab2ba', glass = rgb('#1b242c'), roof = rgb(B), X = 3.1; set(7.4, -20, Math.PI / 2, () => {
      soft(-8.1, y + .9, -X, 8.1, y + 3.4, X, B, LEATHER, .8); box(-7.6, y + .6, -X + .1, 7.6, y + 1.3, X - .1, '#22262a');
      const lo = [[-7.4, -X + .15], [4.2, -X + .15], [4.2, X - .15], [-7.4, X - .15]], hi = [[-6.3, -X + .7], [1.9, -X + .7], [1.9, X - .7], [-6.3, X - .7]], n = [[0, .4, -.9], [.7, .7, 0], [0, .4, .9], [-.8, .5, 0]], y0 = y + 3.3, y1 = y + 5.4; lo.forEach((p, i) => { const j = (i + 1) % 4; quad([p[0], y0, p[1]], [lo[j][0], y0, lo[j][1]], [hi[j][0], y1, hi[j][1]], [hi[i][0], y1, hi[i][1]], n[i], glass, LEATHER); });
      soft(-6.5, y1 - .08, -X + .6, 2.1, y1 + .22, X - .6, B, LEATHER, .3); [[5.1, X - .15], [-5, X - .15]].forEach((q) => [-1, 1].forEach((d) => wheel(q[0], y + 1.2, d * q[1], 1.2, .3)));
      [-1, 1].forEach((d) => { box(7.7, y + 2.2, d * 2.2 - .6, 8.14, y + 2.7, d * 2.2 + .6, '#eef3f6'); box(-8.14, y + 2.3, d * 2.4 - .5, -7.8, y + 2.9, d * 2.4 + .5, '#a3171f'); }); });
  }
  /* Thunder and lightning as the airports around here report them (/api/lightning). It flashes only for lightning that was reported within 30 miles
     and the last half hour; the words say how far and how long ago. */
  function stormNow() { const d = storm && !replay && storm.d; if (!d || !d.ok || d.stale) return null; const old = (Date.now() - storm.at) / 6e4, l = (d.observedBy || []).filter((h) => (h.ltg || h.ts) && isFinite(h.mi) && isFinite(h.ageMin) && h.ageMin + old <= 60)[0]; return l ? { ltg: !!l.ltg, mi: l.mi, min: Math.round(l.ageMin + old) } : null; }
  const stormSay = () => { const w = stormNow(); return w ? (w.ltg ? 'Lightning' : 'Thunder') + ' reported ' + (w.mi < 1 ? 'less than a mile' : w.mi + (w.mi === 1 ? ' mile' : ' miles')) + ' away, ' + (w.min < 1 ? 'just now' : w.min + ' min ago') : ''; };
  const flash = (ms) => { const w = !look || look === 'yard' ? stormNow() : null; if (!w || !w.ltg || w.mi > 30 || w.min > 30 || still() || inside || heldAt) return 0; const u = ms % 11000; return u < 90 ? u / 90 : u < 700 ? (1 - (u - 90) / 610) * .9 : 0; };
  let bolt = 0;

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
  // Soft shade where a floor meets a wall. It reaches 2.2 feet: each wall looks only at the squares that near to it.
  function corners() { const far = new Float64Array(GW * GH).fill(9), F = 2.2, cell = (v, o, n) => Math.max(0, Math.min(n, Math.floor((v - o) * Q)));
    all.forEach((w) => { const u0 = w.v ? w.c - F : w.a - F, u1 = w.v ? w.c + F : w.b + F, v0 = w.v ? w.a - F : w.c - F, v1 = w.v ? w.b + F : w.c + F; for (let j = cell(v0, LZ, GH), je = cell(v1 + 1, LZ, GH); j < je; j++) for (let i = cell(u0, LX, GW), ie = cell(u1 + 1, LX, GW); i < ie; i++) { const x = LX + (i + .5) / Q, z = LZ + (j + .5) / Q, a = w.v ? z : x, c = w.v ? x : z, d = Math.hypot(Math.max(0, w.a - a, a - w.b), c - w.c), n = j * GW + i; if (d < far[n]) far[n] = d; } });
    for (let n = 0; n < GW * GH; n++) shade[n] = 255 * Math.min(1, .45 + .55 * Math.sqrt(Math.min(1, far[n] / F)));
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
  // put: a shape that is drawn in many places (a tree) is sized, turned and set down here; for everything else it changes nothing.
  const PUT3 = 'uniform vec3 to,ts;uniform vec2 tc;vec3 put(vec3 p){vec3 b=p*ts;return vec3(b.x*tc.x-b.z*tc.y,b.y,b.x*tc.y+b.z*tc.x)+to;}';
  const VS = 'attribute vec3 p,n,c;attribute float m;uniform mat4 M;uniform highp vec2 wd;uniform mat4 L;' + PUT3 + 'varying vec3 P,N0,C,Q;varying float K;void main(){P=put(p);vec3 q=P;Q=(L*vec4(P,1.)).xyz*.5+.5;if(m>16.5&&m<17.5&&(P.z>34.||P.x>56.||P.z<-12.||P.x<-15.)){float up=min(3.4,max(0.,P.y+.7));q.x+=sin(wd.x*2.3+P.x*.4+P.z*.4)*wd.y*.35*up;q.z+=cos(wd.x*1.7+P.x*.4)*wd.y*.2*up;}N0=vec3(n.x*tc.x-n.z*tc.y,n.y,n.x*tc.y+n.z*tc.x);C=c;K=m;gl_Position=M*vec4(q,1.);}';
  // The shadow of the house: how far the sun sees, drawn only when the sun or a door has moved, and then looked up.
  const VD = 'attribute vec3 p,n,c;attribute float m;uniform mat4 L;' + PUT3 + 'varying float K;void main(){K=m;gl_Position=L*vec4(put(p),1.);}';
  const FD = 'precision highp float;varying float K;void main(){if((K>7.5&&K<10.5)||K>17.5)discard;vec4 e=fract(gl_FragCoord.z*vec4(1.,255.,65025.,16581375.));gl_FragColor=e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}';
  const FS = 'precision highp float;uniform sampler2D T,D,Y;uniform vec4 G,B,cl,yb;uniform vec3 amb,sun,dir,eye,wv;uniform float pq,sh,bz,ld;float px;uniform highp vec2 wd;varying vec3 P,N0,C,Q;varying float K;'
    + 'float dp(vec2 v,float z){return step(z,dot(texture2D(D,v),vec4(1.,1./255.,1./65025.,1./16581375.)));}'
    + 'float h(vec2 v){return fract(sin(dot(v,vec2(12.99,78.23)))*43758.55);}float ns(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}'
    + 'float ln(float v,float s,float w){float d=(.5-abs(fract(v/s)-.5))*s;return (1.-smoothstep(w,w+px*1.3,d))*clamp(w*2.6/px,0.,1.);}'
    + 'void main(){px=pq>0.?pq:-pq*distance(eye,P);vec3 c=C,N=normalize(N0);float gl=.05;vec2 u=abs(N.y)>.5?P.xz:abs(N.x)>.5?P.zy:P.xy;float a=1.;vec4 yd=texture2D(Y,(P.xz-yb.xy)*yb.zw);'
    + 'if(K>7.5&&K<8.5){gl_FragColor=vec4(pow(c,vec3(.4545)),1.);return;}'
    + 'if(K>17.5){float r=length(N0.yz),q=abs(N0.x)*(N0.x<0.?smoothstep(.6,.84,r)*smoothstep(1.,.88,r):pow(max(0.,1.-r),1.7));gl_FragColor=vec4(pow(c,vec3(.4545))*q,K>18.5?q:q*.18);return;}'
    + 'if(K>9.5&&K<10.5){gl_FragColor=vec4(pow(c,vec3(.4545))*.58,.58);return;}'
    + 'if(K>8.5&&K<9.5){a=.26;gl=1.;}'
    + 'else if(K>.5&&K<1.5){float r=floor(u.y/.45),s=floor((u.x+h(vec2(r,3.))*7.)/4.5);c*=.72+.5*h(vec2(r,s))+.12*ns(vec2(u.x*2.,u.y*22.));c*=1.-.45*ln(u.y,.45,.012);gl=.3;}'
    + 'else if(K<2.5&&K>1.5){c*=.95+.08*h(floor(u));float v=ns(u*1.6+3.*ns(u*1.1));c*=1.-.22*smoothstep(.06,0.,abs(v-.5));c*=1.-.3*max(ln(u.x,1.,.02),ln(u.y,1.,.02));gl=.35;}'
    + 'else if(K<3.5&&K>2.5){c*=.9+.12*ns(u*9.)+.06*ns(u*1.3);}'
    + 'else if(K<4.5&&K>3.5){c*=.86+.16*ns(u*1.1)+.08*ns(u*7.);}'
    + 'else if(K<5.5&&K>4.5){float r=floor(u.y/.27),o=mod(r,2.)*.4;c*=.78+.4*h(vec2(r,floor((u.x+o)/.8)));c=mix(c,vec3(.55,.5,.44),.7*max(ln(u.y,.27,.02),ln(u.x+o,.8,.02)));}'
    + 'else if(K<6.5&&K>5.5){c*=.66+.4*ns(u*.55)+.28*ns(u*3.1);c*=1.+wd.y*1.1*1.5*(ns(u*.16-wv.xy*wd.x*.55)-.45)*(.7+.6*ns(u*vec2(2.6,.9)-wv.xy*wd.x));vec2 q=vec2(dot(u,wv.xy),dot(u,vec2(-wv.y,wv.x)));float g=ns(vec2(q.x*.13-wd.x*(.5+wd.y),q.y*.04+3.*ns(q*.05)));float fa=.55+.45*smoothstep(105.,190.,distance(eye,P));c*=1.+min(1.,wd.y*2.2)*(.95*smoothstep(.56,.86,g)-.16)*(1.-.75*fa);c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.98,1.04,.8),.22*fa);float mw=smoothstep(.25,.6,yd.r+.14*(ns(u*.5)-.5)),sw=sin(P.x*.5236);c=mix(c*.8,c*mix(vec3(.98,1.03,.86),vec3(1.5,1.44,1.22),smoothstep(-.1-px*.4,.1+px*.4,sw)),mw);}'
    + 'else if(K>10.5&&K<11.5){float v=ns(u*4.5+3.*ns(u*2.6)),q=ns(u*16.);c*=.62+.42*smoothstep(.2,.8,v)*(.7+.6*q);c=mix(c,vec3(.85,.8,.7),.35*smoothstep(.05,0.,abs(v-.5)));gl=.8;}'
    + 'else if(K>11.5&&K<12.5){c*=.8+.25*ns(P.xz*2.+P.y)+.12*ns(u*14.);gl=.4;}'
    + 'else if(K>12.5&&K<13.5){c*=.72+.3*ns(u*1.2)+.5*step(.86,h(floor(u*11.)));gl=.3;}'
    + 'else if(K>13.5&&K<14.5){vec2 q=fract(u/1.7)-.5;float r=length(q),g=atan(q.y,q.x),w=smoothstep(-.5,.5,sin(r*22.+1.2*sin(g*6.))+.8*(ns(u*7.)-.5));c*=mix(.62,1.08,w)*(.9+.2*ns(u*12.));}'
    + 'else if(K>14.5&&K<15.5){c*=.86+.22*ns(vec2(u.x*1.5,u.y*30.));gl=.9;}'
    + 'else if(K>15.5&&K<16.5){float r=floor(u.y/.13);c*=.45+1.*h(vec2(r,floor(u.x/.5+h(vec2(r,2.))*3.)))*(.6+.6*ns(u*12.));}'
    + 'else if(K>16.5){c*=.6+.75*ns(P.xz*8.+P.y*5.);}'
    + 'else if(K>6.5&&K<7.5){c*=.8+.3*h(vec2(floor(u.x/.5),1.));c*=1.-.5*ln(u.x,.5,.03);}'
    + 'vec4 t=texture2D(T,(P.xz+N.xz*.42-G.xy)*G.zw);vec3 l=t.rgb*t.rgb*2.5;float up=step(.5,N.y),in_=step(-.5,P.y),cap=up*step(4.3,P.y);'
    + 'c*=1.-.86*max(yd.g,yd.b*ld)*step(P.y,-.25)*step(3.5,K)*step(K,6.5)*step(.5,N.y);'
    + 'float o=mix(mix(t.a,1.,.55),t.a,up);o=mix(o,1.,cap);o=mix(o,1.,up*smoothstep(.3,1.1,P.y)*.75);if(up<.5)o*=mix(.72,1.,smoothstep(0.,2.6,P.y));if(pq<=0.)o=mix(o,1.,N.y<-.5?step(7.5,P.y):up<.5?.8*smoothstep(2.2,5.5,P.y):0.);'
    + 'float wet=wv.z*up*step(P.y,-.3);c*=1.-.34*wet;gl+=wet*(K<4.5?1.3:.35);'
    + 'float s=1.;if(sh>0.&&Q.x>.01&&Q.x<.99&&Q.y>.01&&Q.y<.99){float z=Q.z-(.0022+.004*(1.-max(dot(N,dir),0.)))*bz,e=.0009;s=.25*(dp(Q.xy+vec2(-e,-e),z)+dp(Q.xy+vec2(e,-e),z)+dp(Q.xy+vec2(-e,e),z)+dp(Q.xy+vec2(e,e),z));s=max(0.,1.-(1.-s)*sh*mix(1.,.6,in_));}'
    + 'if(cl.z>0.){vec2 q=(P.xz-cl.xy)*.042;float d=cl.z*smoothstep(cl.w-.1,cl.w+.1,ns(q)*.72+ns(q*2.7)*.28);s*=1.-.85*d;o*=1.-.22*d;}'
    + 'float ins=step(pq,0.);vec3 w=amb*(mix(.62,1.02,ins)+mix(.38,.16,ins)*N.y+.12*N.x)*mix(o,1.,ins*.3)+sun*s*max(dot(N,dir),0.)*mix(1.,o,.6)+l*mix(1.15,.42,cap)*mix(.7,1.,up)*in_;vec2 bi=smoothstep(B.xy-.4,B.xy,P.xz)*(1.-smoothstep(B.zw,B.zw+.4,P.xz));w+=vec3(.46,.45,.43)*bi.x*bi.y*in_*(1.-amb.x*1.6)*o*(.75+.25*N.y+.1*N.x);'
    + 'vec3 V=normalize(eye-P);float fr=pow(1.-max(dot(N,V),0.),3.);c*=w;c+=gl*(sun*s*pow(max(dot(N,normalize(dir+V)),0.),36.)*.5+amb*(.05+.3*fr)*o+l*.07*in_*up);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.4545));c+=(h(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(c*a,a);}';
  /* One program for each material. Without a graphics chip a program runs through all its ifs for every dot, so the one program that knows wood, tile,
     brick and grass costs them all everywhere. Here the triangles are sorted by material and each sort gets a program that knows only itself; the
     grain comes from a small picture instead of being worked out. The values set for the one program are kept and handed to each of them. */
  let stuff = null; function perStuff(sh2) {
    const vals = {}, own = {}, n = 256, d = new Uint8Array(n * n), t = gl.createTexture(), a = FS.indexOf('float h(vec2 v)'), z = FS.indexOf('float ln('); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = Math.sin(x * 12.99 + y * 78.23) * 43758.55; d[y * n + x] = (v - Math.floor(v)) * 255; }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, n, n, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, d); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR)); gl.activeTexture(gl.TEXTURE0);
    const FS2 = FS.slice(0, a) + 'uniform sampler2D Z;float h(vec2 v){return texture2D(Z,(floor(v)+.5)/256.).r;}float ns(vec2 v){vec2 i=floor(v),f=fract(v);return texture2D(Z,(i+f*f*(3.-2.*f)+.5)/256.).r;}' + FS.slice(z);
    if (!gl.own2) { gl.own2 = 1; ['uniform1f', 'uniform1i', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform3fv', 'uniform4fv', 'uniformMatrix4fv'].forEach((m) => { const o = gl[m]; gl[m] = (l, ...q) => { if (l && l.n) stuff.vals[l.n] = [o, q]; else o.call(gl, l, ...q); }; }); }
    const get = (k) => own[k] || (own[k] = (() => { const p = gl.createProgram(), at = {}; sh2(p, gl.VERTEX_SHADER, VS); sh2(p, gl.FRAGMENT_SHADER, FS2.replace('varying float K;', 'const float K=' + k + '.;')); ['p', 'n', 'c', 'm'].forEach((q, i) => gl.bindAttribLocation(p, i, q)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('stuff ' + k + ': ' + gl.getProgramInfoLog(p)); Object.keys(U).concat('Z').forEach((x) => { at[x] = gl.getUniformLocation(p, x); }); return { p, at, had: {} }; })());
    Object.keys(U).forEach((x) => { U[x] = { n: x }; }); vals.Z = [gl.uniform1i, [3]];
    stuff = { vals, tri(first, n, parts) { (parts || []).forEach(([k, a, c]) => { const x = Math.max(a, first), y = Math.min(a + c, first + n); if (y <= x) return; const g = get(k); gl.useProgram(g.p); Object.keys(vals).forEach((q) => { if (g.had[q] !== vals[q] && g.at[q]) vals[q][0].call(gl, g.at[q], ...vals[q][1]); g.had[q] = vals[q]; }); gl.drawArrays(gl.TRIANGLES, x, y - x); }); } };
  }
  const CLEAR = [8, 9, 10, 18, 19];   // what light comes through is drawn last
  function sorted(a, base, keep) {   // [the triangles by material, where each material begins]
    if (!patient) return [a instanceof Float32Array ? a : new Float32Array(a), null]; const n = a.length / 30, by = {}, out = new Float32Array(a.length), parts = []; let at = 0; const put2 = (k, l) => { parts.push([+k, base + at * 3, l.length * 3]); l.forEach((i) => { for (let j = 0; j < 30; j++) out[at * 30 + j] = a[i * 30 + j]; at++; }); };
    for (let i = 0; i < n; i++) { const k = Math.round(a[i * 30 + 9]); if (i < (keep || 0)) put2(k, [i]); else (by[k] = by[k] || []).push(i); } const ks = Object.keys(by).map(Number); ks.filter((k) => !CLEAR.includes(k)).concat(ks.filter((k) => CLEAR.includes(k))).forEach((k) => put2(k, by[k])); return [out, parts];
  }
  const load = (b, how) => { const s = sorted(buf, 0); gl.bufferData(gl.ARRAY_BUFFER, s[0], how); b.parts = s[1]; }, tri = (b, first, n) => (patient ? stuff.tri(first, n, b.parts) : gl.drawArrays(gl.TRIANGLES, first, n));
  let main, sunMap = null, shadeKey = '', shades = 0, U = {}, vb1, vb2, vb3, vb4, n1 = 0, n2 = 0, tex, lost = false;
  function setup() {
    const sh2 = (p, t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); };
    const prog = gl.createProgram(), made = [], sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(prog, x); made.push(x); };
    sh(gl.VERTEX_SHADER, VS); sh(gl.FRAGMENT_SHADER, FS); ['p', 'n', 'c', 'm'].forEach((a, i) => gl.bindAttribLocation(prog, i, a)); gl.linkProgram(prog);
    // The graphics chip works on the two programs by itself, and asking it anything waits for it. So the house is built first, then it is asked.
    const p2 = gl.createProgram(); sh2(p2, gl.VERTEX_SHADER, VD); sh2(p2, gl.FRAGMENT_SHADER, FD); ['p', 'n', 'c', 'm'].forEach((a, i) => gl.bindAttribLocation(p2, i, a)); gl.linkProgram(p2);
    inside = false; walkBuf = null; lotBuf = null; lotTodo = null; lotAt = 0; house();
    made.forEach((x) => { if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); });
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('link: ' + gl.getProgramInfoLog(prog)); gl.useProgram(prog);
    ['M', 'T', 'G', 'B', 'amb', 'sun', 'dir', 'eye', 'pq', 'wd', 'L', 'D', 'sh', 'wv', 'cl', 'Y', 'yb', 'bz', 'ld', 'to', 'ts', 'tc'].forEach((x) => { U[x] = gl.getUniformLocation(prog, x); });
    main = prog; if (patient) perStuff(sh2); sunMap = null; shadeKey = ''; { const t = gl.createTexture(), f = gl.createFramebuffer(), d = gl.createRenderbuffer(), n = window.innerWidth >= 700 ? 2048 : 1024; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE));
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, n, n); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      if (gl.getProgramParameter(p2, gl.LINK_STATUS) && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) sunMap = { prog: p2, t, f, n, L: gl.getUniformLocation(p2, 'L'), to: gl.getUniformLocation(p2, 'to'), ts: gl.getUniformLocation(p2, 'ts'), tc: gl.getUniformLocation(p2, 'tc') }; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.activeTexture(gl.TEXTURE0); }
    vb1 = gl.createBuffer(); vb2 = gl.createBuffer(); vb3 = gl.createBuffer(); vb4 = gl.createBuffer(); tex = gl.createTexture(); mownTex = gl.createTexture();
    [mownTex, tex].forEach((x) => { gl.bindTexture(gl.TEXTURE_2D, x);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1])); }); mownUp();
    n1 = buf.length / 10; gl.bindBuffer(gl.ARRAY_BUFFER, vb1); load(vb1, gl.STATIC_DRAW); lit = null;
    if (WK.on()) enter(true);
  }
  /* The lot around the lawn, after the first picture: one small piece at a time, so a finger is never held up. lotNow finishes it at once (the Yard,
     the walk). lotK: how far it has come in, 0 to 1. */
  let lotBuf = null, lotTodo = null, lotAt = 0; const lotK = () => (!lotAt ? 0 : still() ? 1 : Math.min(1, (performance.now() - lotAt) / 900)), ease = (t) => t * t * (3 - 2 * t);
  function lotStep() {   // true: there is more to do
    if (lost) return false; if (!lotTodo) { const v = [], cuts = [], parts = [], part = (fn) => () => { const keep = buf; buf = []; fn(); const from = cuts[cuts.length - 1] || 0, so = sorted(buf, from, v.length ? 0 : 2); if (so[1]) parts.push(...so[1]); cuts.push(v.length ? cuts[cuts.length - 1] + buf.length / 10 : buf.length / 10); v.push(so[0]); buf = keep; };
      lotTodo = [part(lotGround)].concat(SHAPES.map((k) => part(() => yardTree(0, 0, k[0], k[1], k[2], k[3]))), [treeDark, () => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v.reduce((n, a) => n + a.byteLength, 0), gl.STATIC_DRAW); v.reduce((n, a) => { gl.bufferSubData(gl.ARRAY_BUFFER, n, a); return n + a.byteLength; }, 0); mownUp(); b.parts = parts; lotBuf = { b, cuts }; lotAt = performance.now(); }]); }
    if (lotTodo.length) lotTodo.shift()(); return lotTodo.length > 0;
  }
  const lotNow = () => { if (!lotAt) { while (lotStep()); lotIn(); } };
  let lotT = 0; const lotLater = () => { if (!lotAt && !lotT) lotT = setTimeout(function go2() { lotT = 0; if (lotAt || lost || !built || !showing()) return; if (lotStep()) lotT = setTimeout(go2, 30); else lotIn(); }, 250); };
  function lotIn() { (function step() { if (lost || !lotAt) return; if (!showing()) { slowed = false; slow = []; return; } const k = lotK(); if (view && showing() && !gliding && !waiting) paint(); if (k < 1) requestAnimationFrame(step); else { slowed = false; slow = []; } })(); }   // building it was no sign of a slow machine: the count begins anew
  const bindAt = () => [3, 3, 3, 1].reduce((o, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); return o + n * 4; }, 0), noPut = (u) => { gl.uniform3f(u.to, 0, 0, 0); gl.uniform3f(u.ts, 1, 1, 1); gl.uniform2f(u.tc, 1, 0); };
  function drawLot(u, tall2) {   // the ground (its first two triangles are the soft shadow on the table, not seen from inside), then every tree
    if (!lotBuf) return; const c = lotBuf.cuts, skip = inside ? 6 : 0; gl.bindBuffer(gl.ARRAY_BUFFER, lotBuf.b); bindAt(); const go3 = u === U ? tri : (b, f, n) => gl.drawArrays(gl.TRIANGLES, f, n); go3(lotBuf.b, skip, c[0] - skip);
    TREES.forEach((t, i) => { const n = kindOf(t, i), k = SHAPES[n]; gl.uniform3f(u.to, t[0], GROUND, t[1]); gl.uniform3f(u.ts, t[2] / k[0], t[3] / k[1] * tall2, t[2] / k[0]); gl.uniform2f(u.tc, Math.cos(i), Math.sin(i)); go3(lotBuf.b, c[n], c[n + 1] - c[n]); }); noPut(u);
  }
  // The house from inside is built once, the first time somebody walks in.
  let walkBuf = null, outBuf = null, hung = null; function enter(on) {
    if (on) { lotNow(); if (!walkBuf) { const keep = feet; inside = true; asis = []; house(); feet = keep; walkBuf = [gl.createBuffer(), buf.length / 10]; gl.bindBuffer(gl.ARRAY_BUFFER, walkBuf[0]); load(walkBuf[0], gl.STATIC_DRAW); } if (vb1 !== walkBuf[0]) outBuf = [vb1, n1]; vb1 = walkBuf[0]; n1 = walkBuf[1]; inside = true; }
    else { if (outBuf) { vb1 = outBuf[0]; n1 = outBuf[1]; } inside = false; } shadeKey = '';
  }
  const feed = (v) => { gl.bindBuffer(gl.ARRAY_BUFFER, v[0]); bindAt(); gl.drawArrays(gl.TRIANGLES, 0, v[1]); };
  // The sun's own picture of the house, at night the moon's. `strong` is 0 without either and under full cloud: no light, no shadow.
  let shadeNow = 0, sunL = null; function shadow(s, strong) {
    if (!sunMap || strong <= .02) return 0; const step = replay ? 50 : 200, dir = s.dir.map((v) => Math.round(v * step) / step), len = Math.hypot(dir[0], dir[1], dir[2]), d = dir.map((v) => v / len), lot2 = lotOn(), grown = Math.ceil(ease(lotK()) * 6) / 6, key = d.concat(n1, lot2, grown, Object.keys(swing).map((q) => Math.round(swing[q] * 8)), n2).join();
    if (key !== shadeKey) { shadeKey = key; shades++; const rl = Math.hypot(d[2], d[0]) || 1, R = [d[2] / rl, 0, -d[0] / rl], Up = [d[1] * R[2] - d[2] * R[1], d[2] * R[0] - d[0] * R[2], d[0] * R[1] - d[1] * R[0]], c = lot2 ? [31, 0, 30] : [29, 0, 19], k = 1 / (lot2 ? 118 : sunMap.n > 1024 ? 92 : 50), f = 1 / (lot2 || sunMap.n > 1024 ? 170 : 90), dot = (a) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
      sunL = new Float32Array([R[0] * k, Up[0] * k, -d[0] * f, 0, R[1] * k, Up[1] * k, -d[1] * f, 0, R[2] * k, Up[2] * k, -d[2] * f, 0, -dot(R) * k, -dot(Up) * k, dot(d) * f, 1]);
      gl.useProgram(sunMap.prog); gl.bindFramebuffer(gl.FRAMEBUFFER, sunMap.f); gl.viewport(0, 0, sunMap.n, sunMap.n); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(sunMap.L, false, sunL); noPut(sunMap); if (grown) drawLot(sunMap, grown); feed([vb1, n1]); if (n2) feed([vb2, n2]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(main); }
    gl.uniformMatrix4fv(U.L, false, sunL); gl.uniform1f(U.bz, 80 / (lot2 || sunMap.n > 1024 ? 170 : 90)); return strong;
  }
  // Day and night from the sun over the house (Home Assistant's sun.sun): height and direction. When it does not say, they are worked out from
  // the clock and the place of the house; without that either (`none`) the picture is dark and shows no stars, no moon and no sun.
  function sky() {
    const e = st('sun.sun'), z = (st('zone.home') || {}).attributes, own = (e && e.attributes) || {}, a = own.elevation == null && z && z.latitude != null ? sunAt(nowMs(), z) : own, none = a.elevation == null && !(e && /_horizon$/.test(e.state)), el = a.elevation == null ? (e && e.state === 'above_horizon' ? 30 : -20) : +a.elevation, az = (+a.azimuth || 180) * Math.PI / 180, h = Math.max(.35, el * Math.PI / 180);
    return { none, el, az: az * 180 / Math.PI, d: Math.max(0, Math.min(1, (el + 6) / 10)), dir: [Math.sin(az) * Math.cos(h), Math.sin(h), -Math.cos(az) * Math.cos(h)] };
  }
  let view = null, mat = null, W = 0, H = 0, yaw = null, pitch = .92, zoom = 1, pick = null, anim = 0, waiting = false, drawn = '';
  function matrix(v) {   // the viewpoint: turned around the house, looking down at it
    const eye = v.eye, cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), F = [-sy * cp, -sp, -cy * cp], R = [cy, 0, -sy], Up = [-sy * sp, cp, -cy * sp], E = eye || [v.x - F[0] * v.dist, 1 - F[1] * v.dist, v.z - F[2] * v.dist];
    const row = (a) => [a[0], a[1], a[2], -(a[0] * E[0] + a[1] * E[1] + a[2] * E[2])], rx = row(R), ry = row(Up), rz = row(F), z = 1 / Math.tan(v.f || .24), wh = W / H, n = eye ? .25 : Math.max(2, v.dist - 170), r = eye ? 180 : v.dist + 230, sx = wh > 1 ? z / wh : z, sY = wh > 1 ? z : z * wh, m = [];
    for (let i = 0; i < 4; i++) { const w = rz[i]; m.push(rx[i] * sx + w * v.ox, ry[i] * sY + w * v.oy, w * (r + n) / (r - n) - (i === 3 ? 2 * r * n / (r - n) : 0), w); }
    return m;
  }
  const spot = (m, x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w]; };
  // Fill the free part of the screen (what the words and the list leave) with the house, or with one room.
  // On a phone the words above grow or shrink: the house makes room. Asked again with the first picture, for words that came while it was being built.
  function headFit() { const h = head.offsetHeight; if (!built || !seen1 || !view || Math.abs(h - headH) < 3) return; headH = h; if (!wide() && !replay && !inside && !pick) go(300); }
  function fit(v, id) {
    headH = head.offsetHeight;
    const r = id && room(id), pts = [], ext2 = (a) => [Math.min(...a), Math.max(...a)], span = (m) => { const q = pts.map((p) => spot(m, p[0], p[1], p[2])); return ext2(q.map((a) => a[0])).concat(ext2(q.map((a) => a[1]))); };
    (near && (r || round || peek) ? [[near[0] - 6, near[1] - 6], [near[0] + 6, near[1] + 6]] : r ? polyOf(r) : id === 'lot' ? [[LOT[0] + 3, LOT[1] + 3], [LOT[2] - 3, LOT[1] + 3], [LOT[2] - 3, LOT[3] - 3], [LOT[0] + 3, LOT[3] - 3]] : id === 'out' ? [[-4, -8], [62, -8], [62, 45], [-4, 45]] : P.outline.concat([[54, 38.5], [22.5, 38.5]])).forEach((p) => { pts.push([p[0], id === 'lot' ? GROUND - 6 : 0, p[1]], [p[0], TOP, p[1]]); });
    const xs = ext2(pts.map((p) => p[0])), zs = ext2(pts.map((p) => p[2])); v.x = (xs[0] + xs[1]) / 2; v.z = (zs[0] + zs[1]) / 2; v.ox = v.oy = 0;
    const free = wide() || replay ? { l: 14, r: 14, t: Math.min(H * .35, head.offsetHeight + 22) + (replay && !wide() ? 54 : 0), b: foot() + 34 } : { l: 6, r: 6, t: Math.min(H * .35, head.offsetHeight + 6), b: foot() + 28 }; if (W >= 1200) { free.t = 64; free.b = foot() + 12; if (!pick) free.l = Math.min(W * .24, 380); } if (id === 'lot') { free.b += W >= 1200 ? 24 : wide() ? 44 : 14; if (W < 1200) { free.l += W * .05; free.r += W * .05; } } if (!list.hidden) { if (wide()) free.r = list.offsetWidth + 24; else free.b = list.offsetHeight + 10; }
    const fw = Math.max(80, W - free.l - free.r) / W * 2, fh = Math.max(80, H - free.t - free.b) / H * 2; let lo = 8, hi = id === 'lot' ? 900 : 400;
    for (let i = 0; i < 22; i++) { v.dist = (lo + hi) / 2; const b = span(matrix(v)); if (b[1] - b[0] > fw || b[3] - b[2] > fh) lo = v.dist; else hi = v.dist; }
    v.dist = Math.max(r ? (near ? 26 : 40) : near && (round || peek) ? 48 : 0, hi * (r ? 1.25 : 1)) / zoom; const b = span(matrix(v)); v.ox = (free.l - free.r) / W - (b[0] + b[1]) / 2; v.oy = (free.b - free.t) / H - (b[2] + b[3]) / 2; return v;
  }
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)'), still = () => patient || (!!calm && calm.matches), wide = () => W >= 700;
  /* The first picture: until it is really on the glass there is one line, "Building the house…", and no names hang in an empty sky. Reading one
     dot back waits for the graphics chip, which on a phone is still busy when the drawing calls are long done. */
  let built = false, seen1 = false, late = 0;
  function firstSeen() { seen1 = true; setTimeout(() => { if (lost) { seen1 = false; return; } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); clearTimeout(late); unsorry(); body.classList.remove('h3-wait'); saw('house'); speak(); lotLater(); headFit(); }, 0); }
  function hold() { seen1 = false; body.classList.add('h3-wait'); clearTimeout(late); late = setTimeout(() => { if (!seen1 && showing() && !document.hidden) { saw(lost ? 'lost' : 'error'); sorry('The house is not drawn yet. It takes too long.'); } }, 20000); }
  function draw() { if (seen1) return draw1(); try { draw1(); } catch (e) { broke(e); } }
  function draw1() {
    waiting = false; if (lost || !built || !showing() || !W || !(view || inside)) return;
    if (inside || lotOn()) lotNow(); else if (seen1) lotLater();
    if (shine()) { dimFrom = shown && alive() ? shown.slice() : null; dimAt = performance.now(); if (!dimFrom) { shown = light.slice(); onto(shown); } }
    moving(); n2 = buf.length / 10; gl.bindBuffer(gl.ARRAY_BUFFER, vb2); load(vb2, gl.DYNAMIC_DRAW);
    if (inside) view = WK.view(); mat = matrix(view); paint(); tags(); window.hccHouse.frames++; beat(); if (!seen1) firstSeen();
  }
  // A lamp that goes on or off comes and goes within a second, as the eye expects of a lamp.
  let shadeOf = 0, moonK = 0, shown = null, dimFrom = null, dimAt = 0;
  const onto = (b) => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); };
  function dim(ms) { if (!dimFrom) return; const k = alive() ? Math.min(1, (ms - dimAt) / 900) : 1, e = k * k * (3 - 2 * k); for (let i = 0; i < shown.length; i++) shown[i] = dimFrom[i] + (light[i] - dimFrom[i]) * e; onto(shown); if (k === 1) dimFrom = null; }
  /* The patient picture. Without a graphics chip every dot is expensive. So while a finger moves the house there is a coarse
     picture at once, and as soon as it rests the fine one is made in strips, so that the page never waits, and fades in when it is whole. Nothing runs in between: it draws again when a reading changes. */
  let glass = null, fineNo = 0, fineT = 0, strip2 = 60, hand = 0, fines = 0, coarse = 0, quicks = 0; const FINE = 1.5;
  document.addEventListener('pointerdown', () => { hand = performance.now(); }, true); document.addEventListener('pointermove', (e) => { if (e.buttons) hand = performance.now(); }, true); document.addEventListener('keydown', () => { hand = performance.now(); }, true);
  function pane() {   // two sheets over the canvas: one is seen, the next one is made ready
    if (!glass) { const box = make('div', 'h3-glass'); cv.after(box); glass = [make('canvas', 'h3-pane', box), make('canvas', 'h3-pane', box)]; }
    const d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(W * d), h = Math.round(H * d); if (glass[0].width !== w || glass[0].height !== h) glass.forEach((g) => { g.width = w; g.height = h; }); return glass;
  }
  function turnPane(ms) { const [a, b] = glass; b.style.transition = 'none'; b.style.opacity = 0; a.style.zIndex = 0; b.style.zIndex = 1; void b.offsetWidth; b.style.transition = ms ? 'opacity ' + ms + 'ms ease' : 'none'; b.style.opacity = 1; glass = [b, a]; tagBox.classList.remove('h3-late'); }
  function paint() {
    if (!patient) return paint1(); const t = performance.now(), quick = !seen1 || !fines || ptr.size || t - hand < 4000; clearTimeout(fineT); fineNo++;
    if (quick) { paint1(); const b = pane()[1], x = b.getContext('2d'); x.clearRect(0, 0, b.width, b.height); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, b.width, b.height); turnPane(0); quicks++; coarse = performance.now() - t; } else tagBox.classList.add('h3-late');
    fineT = setTimeout(fine, quick ? (ptr.size ? 700 : 350) : 30);
  }
  function fine() {
    if (ptr.size) { fineT = setTimeout(fine, 400); return; } const me = ++fineNo, ms = performance.now(), w = Math.round(glass[0].width * FINE), h = Math.round(glass[0].height * FINE), big = document.createElement('canvas'), x = big.getContext('2d'); big.width = w; big.height = h; let at = 0, left = 0;
    (function step() {
      if (me !== fineNo || lost || !showing() || !view) return; if (document.hidden) { fineT = setTimeout(fine, 1000); return; } const t = performance.now(), n = Math.min(strip2, h - at, cv.height), m = Math.min(cv.width, w - left);
      paint1({ ms, w, h, x: left, y: h - at - n, m, n }); x.drawImage(cv, 0, cv.height - n, m, n, left, at, m, n); left += m; if (left >= w) { left = 0; at += n; const took = (performance.now() - t); strip2 = Math.max(16, Math.min(cv.height, Math.round(strip2 * Math.max(.5, Math.min(2, 110 / took))))); }
      if (at < h) { fineT = setTimeout(step, 25); return; } const b = pane()[1], y = b.getContext('2d'); y.clearRect(0, 0, b.width, b.height); y.imageSmoothingQuality = 'high'; y.drawImage(big, 0, 0, b.width, b.height); big.width = big.height = 0; turnPane(fines ? 1200 : 300); fines++;
    })();
  }
  function paint1(part) {
    const ms = part ? part.ms : performance.now(), across = part ? Math.min(part.w, part.h) : Math.min(cv.width, cv.height); dim(ms); { const b = flash(ms); if (b !== bolt) skyBox.style.setProperty('--bolt', (b * .7).toFixed(2)); bolt = b; } eyeR = [Math.cos(view.yaw), 0, -Math.sin(view.yaw)]; eyeU = [-Math.sin(view.yaw) * Math.sin(view.pitch), Math.cos(view.pitch), -Math.cos(view.yaw) * Math.sin(view.pitch)];
    lively(still() ? 400 : ms); const n4 = buf.length / 10; if (n4) { gl.bindBuffer(gl.ARRAY_BUFFER, vb4); load(vb4, gl.DYNAMIC_DRAW); }
    airs(still() ? .4 : ms / 1000); const n3 = buf.length / 10; if (n3) { gl.bindBuffer(gl.ARRAY_BUFFER, vb3); load(vb3, gl.DYNAMIC_DRAW); }
    const s = sky(), mix = (a, b) => a.map((v, i) => v + (b[i] - v) * s.d), w0 = weather(), mn = inside ? null : moonlight(1 - Math.min(1, s.d / .05), w0), sh = shadeNow = inside ? shadow(s.d > .05 ? s : { dir: [-.4, .8, -.45] }, 1.667) : mn ? shadow(mn, Math.min(.9, mn.k)) : shadow(s, Math.max(0, s.d * 2 - 1) * (1 - w0.cloud * .85)), cs = shadeOf = cloudShade(w0, mn ? mn.k : Math.max(0, s.d * 2 - 1)), br = (w0.from == null ? 250 : w0.from) * Math.PI / 180; if (body.classList.contains('h3-day') !== s.d > .5) body.classList.toggle('h3-day');
    if (part) { gl.viewport(-part.x, -part.y, part.w, part.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, part.m, part.n); } else gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(U.M, false, mat); gl.uniform1i(U.T, 0); gl.uniform1i(U.Y, 2); gl.uniform4f(U.yb, LOT[0], LOT[1], 1 / (LOT[2] - LOT[0]), 1 / (LOT[3] - LOT[1])); gl.uniform4f(U.G, LX, LZ, 1 / LW, 1 / LH); if (inside) gl.uniform4f(U.B, 0, 0, 54.25, 34.83); else { const q0 = aim || pick, p = q0 && room(q0) ? polyOf(room(q0)) : null, a = p ? p.map((q) => q[0]) : [0], b = p ? p.map((q) => q[1]) : [0]; gl.uniform4f(U.B, p ? Math.min(...a) : 900, p ? Math.min(...b) : 900, p ? Math.max(...a) : 901, p ? Math.max(...b) : 901); }   // the picked room is bright enough to look into, whatever is lit
    gl.uniform1i(U.D, 1); gl.uniform1f(U.sh, sh); moonK = mn ? mn.k : 0; { const v = (3 + (w0.wind || 0) * .45) * ((ms / 1000) % 3600); gl.uniform4f(U.cl, -Math.sin(br) * v, Math.cos(br) * v, cs, .66 - .3 * w0.cloud); } gl.uniform3f(U.wv, -Math.sin(br), Math.cos(br), w0.rain ? 1 : 0); gl.uniform2f(U.wd, still() ? 0 : (ms / 1000) % 3600, Math.min(1, (w0.wind || 0) / (w0.own ? 16 : 25))); paintSky();
    gl.uniform3fv(U.amb, inside ? mix([.24, .28, .39], [.66, .67, .7]) : mix([.21, .26, .4], [.5, .53, .6]).map((v) => v * (1 - .22 * moonK) + bolt * .55)); { const g = inside ? (sh && s.d > .05 ? 1 - w0.cloud * .85 : 0) : 1 - w0.cloud * .35 * s.d, a = mix([.2, .25, .38], [.92, .8, .6]); gl.uniform3fv(U.sun, a.map((v, i) => v * g + [.42, .5, .68][i] * moonK)); } gl.uniform3fv(U.dir, mn ? mn.dir : s.d > .05 ? s.dir : [-.4, .8, -.45]); if (inside) gl.uniform3fv(U.eye, view.eye); else gl.uniform3f(U.eye, view.x + Math.sin(view.yaw) * Math.cos(view.pitch) * view.dist, 1 + Math.sin(view.pitch) * view.dist, view.z + Math.cos(view.yaw) * Math.cos(view.pitch) * view.dist); gl.uniform1f(U.pq, inside ? -2 * Math.tan(view.f) / across : view.dist * .49 / across);
    // Finished, the lot is drawn first. While it comes in it is drawn over the house's own lawn, or the sky would shine through where both lie.
    const come = ease(lotK()), whole = come === 1 || inside; gl.uniform1f(U.ld, come); noPut(U); if (whole) drawLot(U, 1);
    [[vb1, n1], [vb3, n3], [vb2, n2], [vb4, n4]].forEach((v) => { if (v[0] === vb3 && come && !whole) { gl.blendColor(0, 0, 0, come); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); drawLot(U, 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } if (!v[1]) return; gl.depthMask(v[0] !== vb4); gl.bindBuffer(gl.ARRAY_BUFFER, v[0]); bindAt(); tri(v[0], 0, v[1]); }); gl.depthMask(true); if (part) gl.disable(gl.SCISSOR_TEST);
  }
  // How long it moves: "still" comes from plan-app.js, a minute after the last touch. A device that is held in the hand, or has
  // a real graphics card, goes on until ten minutes, but only if its pictures came quickly enough all along.
  const strong = (() => { if (window.matchMedia && matchMedia('(pointer:coarse)').matches) return true; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return /NVIDIA|GeForce|Radeon RX|Apple M\d/.test(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''); } catch (_) { return false; } })();
  // An older tablet: if eight pictures in a row come too slowly (the air is drawn every 60 thousandths anyway), draw fewer dots, never fewer than one to a point.
  let sharp = patient ? .5 : 2, slow = [], last = 0, slowed = false, crawl = false, long = 0;
  function pace(limit) { const t = performance.now(), gap = t - last; last = t; if (gap > 1500) { if (++long > 2) { long = 0; slowed = crawl = true; if (sharp > 1) { sharp = 1; if (measure()) paint(); } } return; } long = 0; /* a pause (the view was on its way) is no picture; the ones before it still count. Three in a row are no pause: each picture takes that long */ slow.push(gap); if (slow.length < 8) return; const mid = slow.sort((a, b) => a - b)[4]; slow = []; if (mid > limit) slowed = true; if (mid > 250) crawl = true; if (mid > limit && Math.min(window.devicePixelRatio || 1, sharp) > 1) { sharp = Math.max(1, Math.min(window.devicePixelRatio || 1, sharp) * .75); if (measure()) paint(); } }   // painted at once: the canvas with its new size is empty
  let gust = 0, puffs = 0, beats = 0, resting = body.classList.contains('still') ? -1e9 : 0, touched = 0, phase = 0, off = 0, gliding = false, lastBeat = 0;
  const awake = () => !resting || (replay && replay.on !== false) || (strong && !slowed && performance.now() - resting < 540000);
  const alive = () => showing() && W && view && !lost && built && !document.hidden && !still() && awake();
  let shownAt = 0; const speak = () => { shownAt = performance.now(); tagBox.classList.remove('quiet'); clearTimeout(speak.t); speak.t = setTimeout(() => { if (!pick && !look) tagBox.classList.add('quiet'); }, 7000); };
  const drifts = () => !stand && !round && !heldAt && !inside && !crawl && !pick && !ptr.size && performance.now() - touched > 5000;
  const busy = () => replay || (lotOn() && yard && yard.route) || (!still() && !crawl && !inside && (stormNow() || {}).ltg) || drifts() || (crawl && !inside && !pick && !look && performance.now() - rest > 12000) || dimFrom || (inside && !crawl && sunIn.length) || weather().rain || weather().snow || ((blows(weather()) || weather().own || (weather().cloud > .12 && weather().from != null)) && !look && !crawl) || (!crawl && (dressed('tree') || dressed('fire'))) || pulses.length || ((!look || look === 'heat') && blowing()) || (!crawl && !look && vac() === 'ride') || TV.some((e) => (st(e) || {}).state === 'playing') || isOn('switch.hot_water_heater_socket_1') || isOn('switch.mini_smart_socket11_2_socket_1');
  /* It goes and looks by itself (26 Dec 2026). While nobody touches it, in the first minute, the view goes close to what is really going on, one
     thing at a time, with one sentence, and back to the whole house: at most three. The things come from "What is on now" (section 10),
     so nothing is visited that no reading reports. A finger holds the view where it is; a tapped room opens as ever. Never on a slow machine,
     with reduced motion, in a past day, inside, or when the page rests. */
  let stand = null, peek = null, visits = 0, homeAt = 0; const VISIT = 6500, visited = {};
  function comeBack() { if (!peek) return; peek = null; aim = near = null; homeAt = performance.now(); }
  function wander(ms) {   // true: the view is on its way, so this picture is not needed
    if (!drifts() || look || replay || !S() || !live().active || !live().active()) return false; const now = performance.now();
    if (peek) { if (now - peek.at < (peek.k === 'mow' ? 17000 : VISIT) && (peek.k === 'mow' || happenings().some((x) => x.k === peek.k))) return false; comeBack(); tell(null); go(1500); return true; }
    if (resting || slowed || visits > 2 || now - homeAt < 7000 || (touched && now - touched < 15000)) return false;
    const s = visits && !visited.mow && yard && yard.route ? { k: 'mow', room: 'lot', say: yard.say } : happenings().map((x) => (x.k === 'air' && unit ? Object.assign(x, { room: 'out', spot: [unit.rect[0] + 2.2, unit.rect[1] + 2] }) : x)).filter((x) => !/^(need |calm|sky)/.test(x.k) && (x.room || x.spot)).sort((a, b) => (visited[a.k] || 0) - (visited[b.k] || 0) || (a.k === 'clock') - (b.k === 'clock'))[0] || (!visited.mow && yard && yard.route ? { k: 'mow', room: 'lot', say: yard.say } : null); homeAt = now; if (!s) return false;
    visits++; visited[s.k] = now; peek = { k: s.k, say: s.say, at: now }; aim = s.room; near = s.spot || null; tell(null); go(1600); return true;
  }
  const underCard = () => body.classList.contains('h3-held') && !dimFrom;   // a card is open on something in the house (plan-touch.js): the house stands still under it, and the card has the machine for itself. Only a lamp that was just switched may finish going on or off.
  function beat() {
    if (gust || underCard() || !alive()) return;
    // In the Yard the mower drives: every picture the screen can show (60 a second at most). A pause on top of the drawing itself would let every second one go by. Around the house that pause is wanted, for the battery.
    const quick = lotOn() && busy() && strong && !slowed && !resting; gust = 1; const next = () => { requestAnimationFrame((ms) => { if (quick && ms - lastBeat < 12) return next(); gust = 0; if (underCard()) return; if (!alive()) { skyMoves(); return; } const dt = Math.min(100, ms - lastBeat); lastBeat = ms;
      if (!waiting && !gliding && !(inside && WK.moving()) && busy()) {
        if (drifts()) { phase += dt / 1000; off = .24 * Math.sin(phase * .14); view = Object.assign({}, view, { yaw: yaw + off }); mat = matrix(view); tags(); }   // a slow turn to and fro, about 45 seconds
        if (wander(ms)) { beat(); return; } paint(); beats++; if (lotOn() && window.hccTouch) window.hccTouch.place(); if (blowing()) puffs++; pace(95); } else last = performance.now();   // a finger turns the house, those pictures are drawn elsewhere: no gap of a slow machine
      beat(); }); }; if (quick) next(); else gust = setTimeout(next, busy() ? (strong && !slowed && (!resting || replay) ? (replay && replay.week && !wide() ? 26 : 16) : 45) : 400);
  }
  document.addEventListener('visibilitychange', () => { beat(); if (!document.hidden) { tock(); if (lost || gl.isContextLost()) gone1(); } });
  new MutationObserver(() => { const had = heldAt; mowRest(body.classList.contains('h3-held')); if (heldAt && !had && gliding) go(300); else if (!heldAt && owed) { owed = false; go(900); } if (heldAt && bolt && view && !lost && showing()) paint(); const r = body.classList.contains('still'); if (r === !!resting) { beat(); return; } resting = r ? performance.now() : 0; skyMoves(); if (r && peek) { comeBack(); go(1200); return; } if (!r) visits = 0; if (alive()) beat(); else if (r && view && showing() && !lost) { pulses = []; paint(); } }).observe(body, { attributes: true, attributeFilter: ['class'] });
  const later = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
  function doors2(ms) { const want = target(), was = Object.assign({}, swing), t0 = performance.now(), me = ++anim, len = still() ? 0 : ms; delete want.pantry; gliding = false; (function step() { if (me !== anim || !inside) return; const t = len ? Math.min(1, (performance.now() - t0) / len) : 1; Object.keys(want).forEach((q) => { swing[q] = was[q] + (want[q] - was[q]) * t; }); draw(); if (t < 1) requestAnimationFrame(step); })(); }
  let round = null;   // "What is on now" (section 10)
  let aim = null, near = null;   // a room plan-out.js looks at without opening its list, and the spot in it to come close to
  let flown = 0, moved = 0, rise = null;   // the first time it opens, the view flies in from above; after the tour it rises from the last room (rise = where)
  function toLot() {   // the yard has its own viewpoint, from above the street; the one of the house is kept and comes back
    const on = lotOn(); if (on === !!homeView) return false; if (off) { yaw += off; off = phase = 0; } if (on) { homeView = { yaw, pitch, zoom }; yaw = Math.PI + (W >= 1200 ? .55 : wide() ? .42 : .34) + 6.2832 * Math.round((yaw - Math.PI - .4) / 6.2832); pitch = W >= 1200 ? .62 : wide() ? .78 : .9; zoom = 1; mowFrom = performance.now() + 1300; } else { yaw = homeView.yaw; pitch = homeView.pitch; zoom = homeView.zoom; homeView = null; } return true;
  }
  let owed = false;   // under an open card the view stays where it is, or the mark would leave the card; a door or a lamp still moves. The way it owes, it goes when the card is closed.
  function go(ms) {   // move the viewpoint and the doors to where they belong
    { const o = !!(pick || near || round || peek) || inside; head.classList.toggle('over', o && !lotOn()); head.classList.toggle('h3-onlawn', !o && !lotOn()); } head.classList.toggle('h3-by', !!peek);
    if (!showing() || !W) return;
    if (inside) return doors2(ms);
    if (yaw == null) { yaw = Math.PI + (W < 700 ? 1.47 : W < H * .8 ? 1.34 : W >= 1200 ? .3 : .5); if (W < 700) pitch = 1.16; else if (W < H * .8) pitch = .98; else if (W >= 1200) pitch = .8; }
    if (toLot()) ms = Math.max(ms, 1700); if (built && dated() !== striped) mownUp(); body.classList.toggle('h3-lot', lotOn());
    const lift = !view && !still() ? rise : null, fly = !view && !lift && !flown && !still() && S(), stay = view && body.classList.contains('h3-held'), to = stay ? Object.assign({}, view) : fit({ yaw: yaw + off, pitch }, whereTo()), want = target(), was = Object.assign({}, swing), t0 = performance.now(), me = ++anim; if (fly) flown = t0 + 1900; if (stay) owed = true; if (!view || pick || look) speak();
    rise = null; const from = view || (lift ? Object.assign({}, to, { x: lift[0], z: lift[1], dist: 11, pitch: 1.35 }) : fly ? Object.assign({}, to, { dist: to.dist * 1.75, pitch: Math.min(1.45, to.pitch + .4), yaw: to.yaw - .75 }) : to), len = still() || (!view && !fly && !lift) ? 0 : lift ? 2400 : Math.max(ms, (flown || 0) - t0); if (!gliding) moved = t0; gliding = len > 0;
    // In a replay the next change often comes before this one is through. So a door goes on at one speed; starting each time anew it would hang half open for hours.
    let drew = 0; const rare = replay && replay.week && !wide() ? 30 : 0;   // a phone in the week: something moves almost all the time, so not every picture the screen could show
    (function step() { if (me !== anim) return; const now = performance.now(), t = len ? Math.min(1, (now - t0) / len) : 1, e = t * t * (3 - 2 * t); if (t < 1 && now - drew < rare) { requestAnimationFrame(step); return; } const far = (now - moved) / (len || 1); drew = moved = now; view = {}; Object.keys(to).forEach((q) => { view[q] = from[q] + (to[q] - from[q]) * e; }); Object.keys(want).forEach((q) => { swing[q] = !replay || t === 1 ? was[q] + (want[q] - was[q]) * e : swing[q] + Math.max(-far, Math.min(far, want[q] - swing[q])); }); draw(); if (len) pace(70); if (t < 1) requestAnimationFrame(step); else gliding = false; })();
  }

  /* ---------- 6b. One thing at a time: lamps, doors, water, heat or batteries, room by room ----------
     Each says what the devices in the room answer. A room without such a device stays plain and carries no name. */
  const LOOKS = [['', 'All'], ['lamps', 'Lamps'], ['doors', 'Doors'], ['water', 'Water'], ['heat', 'Heat'], ['batteries', 'Batteries'], ['yard', 'Yard']], TINTS = { fine: '#2fae66', lit: '#ffb84d', open: '#ffc21a', warn: '#ff9d1c', mute: '#8b9096', heat: '#ff7a3c', cool: '#3aa0ff' };
  let look = '';
  const level = (id) => { const e = st(id), a = e && e.attributes; return a && a.brightness != null ? ' ' + Math.round(a.brightness / 2.55) + '%' : ''; }, dead = (e) => !e || /^(unavailable|unknown|)$/.test(e.state);
  const cell = (id) => inPlace(id).map((d) => live().battery && live().battery(d.n)).filter(Boolean);
  function seen(id) {
    const d = inPlace(id), gone = { cls: 'mute', rank: 3, say: 'not answering' }; if (!S() || look === 'yard') return null;
    if (look === 'lamps') { const L = d.map((q) => CANS[q.n] || LAMPS[q.n]).filter(Boolean), on = L.filter(isOn); return !L.length ? null : on.length ? { cls: 'lit', rank: 4, say: on.length > 1 ? on.length + ' on' : 'on' + level(on[0]) } : L.some((e) => dead(st(e))) ? gone : { cls: 'off', rank: 1, say: 'off' }; }
    if (look === 'doors') { const k = { foyer: 'front', living: 'deck', garage: 'man' }[id]; if (!k) return null; const v = [doorNow(k)].concat(id === 'garage' ? [garageNow()] : []); return v.some((x) => x) ? { cls: 'open', rank: 4, say: v.indexOf(.5) >= 0 ? 'moving' : 'open' } : v.indexOf(null) >= 0 ? gone : { cls: 'fine', rank: 1, say: 'closed' }; }
    if (look === 'water') { const L = d.filter((q) => q.cat === 'LEA').map((q) => res(q.n)), pump = st('switch.hot_water_heater_socket_1'); if (id === 'garage') return dead(pump) ? gone : { cls: pump.state === 'on' ? 'heat' : 'off', rank: 1, say: 'hot water pump ' + pump.state };
      return !L.length ? null : L.some((r) => r && r.lvl === 'alarm') ? { cls: 'alarm', rank: 5, say: 'water' } : L.some((r) => !r || !/^(ok|warn)$/.test(r.lvl)) ? gone : { cls: 'fine', rank: 1, say: 'dry' }; }
    if (look === 'heat') { const c = st('climate.hcc_thermostat'), a = (c && c.attributes) || {}, run = c && { heating: 'heat', cooling: 'cool' }[a.hvac_action], t = id === 'master' && bedTemp(), o = id === 'out' && temp('sensor.my_weather_station_temperature');
      if (id === 'garage' || id === 'porch') return null; if (id === 'out') return o ? { cls: '', rank: 1, say: o } : gone; if (t) return { cls: run || 'fine', rank: 4, say: t };
      if (id === 'hall') return dead(c) ? gone : { cls: run || 'fine', rank: 4, say: c.state === 'off' ? 'thermostat off' : 'set to ' + Math.round(a.temperature) + '°' }; return id === 'master' ? gone : run ? { cls: run, rank: 0, say: '' } : null; }
    const B = cell(id); if (!B.length) return null; const low = B.reduce((p, q) => (q.pct != null && (p == null || q.pct < p) ? q.pct : p), null);
    return B.some((q) => q.low) ? { cls: 'warn', rank: 4, say: 'change one' + (B.some((q) => q.low && q.fell != null) ? ', fell to ' + Math.min(...B.filter((q) => q.low && q.fell != null).map((q) => q.fell)) + '%' : low == null ? '' : ', ' + low + '%') } : low == null || B.some((q) => q.gone) ? gone : { cls: 'fine', rank: 1, say: low + '%' };
  }
  // When the water meter last sent word, by its own clock. It comes about once an hour: after three without, it is called silent.
  const meterSaid = () => { const L = live(), t = L.heard ? L.heard(64) : 0, day = t && local(t, { month: 'short', day: 'numeric' }), at = t && (day === local(nowMs(), { month: 'short', day: 'numeric' }) ? '' : day + ', ') + hour(t); return !t ? 'does not say when it last reported' : nowMs() - t > 108e5 ? 'has been silent since ' + at : 'last reported at ' + at; };
  function sayLook() {   // the same in one sentence for the whole house
    if (look === 'yard') return (yard && yard.say && yard.say + (yard.cells.length && lotOn() ? ' Striped: all the ground it is recorded on so far.' : '')) || 'The lot around the house.';
    const ids = ORDER.map((id) => [id, seen(id)]).filter((x) => x[1]), of = (c) => ids.filter((x) => x[1].cls === c).map((x) => NAMES[x[0]]), and = (l) => l.join(', ').replace(/, ([^,]*)$/, ' and $1'), mute = of('mute'), tail = mute.length ? ' No answer from: ' + and(mute) + '.' : '';
    if (look === 'lamps') return (of('lit').length ? 'Lamps on: ' + and(of('lit')) + '.' : 'No lamp is on.') + tail;
    if (look === 'doors') return (of('open').length ? 'Open: ' + and(of('open')) + '.' : mute.length ? 'No door seen open.' : 'Every door is closed.') + tail;
    if (look === 'water') { const f = st('sensor.water_flow'), g = f ? parseFloat(f.state) : NaN; return (of('alarm').length ? 'Water on the floor: ' + and(of('alarm')) + '. ' : of('fine').length ? 'Nothing leaking where we have a sensor. ' : '') + (isFinite(g) ? 'The water meter ' + meterSaid() + '.' : 'The water meter does not answer.') + tail; }
    if (look === 'heat') { const c = st('climate.hcc_thermostat'), a = (c && c.attributes) || {}; return dead(c) ? 'The thermostat is not answering.' : (c.state === 'off' ? 'Heating and cooling off.' : (c.state === 'cool' ? 'Cooling' : 'Heat') + ' set to ' + Math.round(a.temperature) + '°, ' + (/^(heating|cooling)$/.test(a.hvac_action) ? 'running now.' : 'resting.')); }
    const all = ORDER.reduce((l, id) => l.concat(cell(id)), []).filter((q) => q.pct != null).sort((a, b) => (a.fell == null ? a.pct : a.fell) - (b.fell == null ? b.pct : b.fell)); return (all.length ? 'Lowest battery: ' + full(P.devices.find((d) => d.n === all[0].n)) + ', ' + all[0].pct + '%' + (all[0].fell == null ? '' : ' now, but it fell to ' + all[0].fell + '% this week') + '.' : 'No battery answers.') + (of('warn').length ? ' Change one in: ' + and(of('warn')) + '.' : '') + tail;
  }

  /* ---------- 7. Words: the headline, the names on the rooms, the list ---------- */
  const skyBox = make('div', 'h3-sky', stage), stars = make('div', 'h3-stars', skyBox), orb = make('div', 'h3-orb', skyBox), clouds = make('div', 'h3-clouds', skyBox); for (let i = 0; i < 4; i++) make('i', '', clouds); make('div', 'h3-bolt', skyBox); skyBox.setAttribute('aria-hidden', 'true');
  const head = make('div', 'h3-head', stage), tagBox = make('div', 'h3-tags', stage), strip = make('nav', 'h3-strip', stage), lookBox = make('div', 'h3-look', stage), list = make('section', 'h3-list', stage), beatBox = make('div', 'h3-beat', stage), dayBar = make('section', 'h3-past', stage), playBtn = make('button', 'h3-play', stage, 'Play the day'); dayBar.hidden = true; playBtn.type = 'button'; playBtn.hidden = true;
  const weekBtn = make('button', 'h3-play', stage); weekBtn.type = 'button'; weekBtn.hidden = true; [[playBtn, 'day'], [weekBtn, 'week']].forEach((x) => { x[0].textContent = ''; x[0].classList.add('h3-go2'); make('span', '', x[0], 'Play the '); x[0].append(x[1]); x[0].setAttribute('aria-label', 'Play the ' + x[1]); });
  const walkBtn = make('button', 'h3-play h3-in2', stage, 'Walk inside'); walkBtn.type = 'button'; walkBtn.hidden = true;
  const WK = window.hccWalk({ once: (k, fn) => { if (!hung || hung.k !== k) { const a = buf.length; fn(); hung = { k, v: buf.slice(a) }; } else for (let i = 0; i < hung.v.length; i++) buf.push(hung.v[i]); }, P, make, stage, NAMES, CANS, LAMPS, gaps, big: big.filter((d) => d.id !== 'bay'), seg, room, within, placeAt, rgb, still, running: () => running(), wall, slab, box, rbox, cone, set, ringOf, cabinet, quad, outward, isOn, st, res, S, dead, inPlace, doorNow, garageNow, short: (d) => short(d), full: (d) => full(d), plain: (d, r) => plain(d, r), temp: (id) => temp(id), bedTemp: () => bedTemp(), BAD: { warn: 1, down: 1, alarm: 1 }, asked: () => asked, flip: (a, n, id) => flip(a, n, id),
    walls: () => walls, outer: () => outer.concat(wins), size: () => [W, H], showing: () => showing(), later: () => later(), draw: () => { if (inside) { swing.pantry = WK.pantry(); view = WK.view(); draw(); } }, beat: () => beat(), head: () => sayHead(), headH: () => head.offsetHeight,
    app: () => { try { return window.parent !== window && window.parent.haSend ? window.parent : null; } catch (_) { return null; } },
    project: (a) => { const w = mat[3] * a[0] + mat[7] * a[1] + mat[11] * a[2] + mat[15]; return w > .3 ? spot(mat, a[0], a[1], a[2]) : null; },
    on: (on, from) => { comeBack(); rise = !on && from || null; if (on) { if (look) showOnly(''); pick = null; if (off) { yaw += off; off = phase = 0; } pulses = []; tell(null); enter(true); } else enter(false); anim++; gliding = false; Object.assign(swing, target()); body.classList.toggle('h3-walking', on); touched = performance.now(); view = null; drawn = ''; update(); if (!on) speak(); } });
  const nowBtn = make('button', 'h3-play h3-nw', stage); nowBtn.type = 'button'; nowBtn.hidden = true;
  const decorBtn = make('button', 'h3-deco', stage), decorBox = make('section', 'h3-dbox', stage); decorBtn.type = 'button'; decorBox.hidden = true; decorBox.setAttribute('aria-label', 'Decoration');
  const decorSay = () => { decorBtn.textContent = decor.tree || decor.fire ? 'Decoration on, for show' : 'Decorate'; decorBtn.setAttribute('aria-expanded', String(!decorBox.hidden)); };
  make('p', '', decorBox, 'For show only. These are not readings, and nothing in the house is switched.');
  [['tree', 'Christmas tree and lights'], ['fire', 'Fire in the fireplace']].forEach((q) => { const b = make('button', '', decorBox, q[1]); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(decor[q[0]] === true)); b.onclick = () => { decor[q[0]] = decor[q[0]] !== true; b.setAttribute('aria-checked', String(decor[q[0]])); try { localStorage.setItem('hcc_house_decor', JSON.stringify(decor)); } catch (_) {} decorSay(); later(); if (alive()) beat(); if (W < 700) { clearTimeout(decorBox.shut); decorBox.shut = setTimeout(() => { decorBox.hidden = true; decorSay(); }, 2500); } }; });
  decorBtn.onclick = () => { decorBox.hidden = !decorBox.hidden; decorSay(); makeWay(); }; decorSay();
  dayBar.setAttribute('aria-label', 'Play the day');
  head.setAttribute('role', 'status'); strip.setAttribute('aria-label', 'Rooms'); list.hidden = true;
  lookBox.setAttribute('role', 'group'); lookBox.setAttribute('aria-label', 'What to show');
  const lookBtn = LOOKS.map((l) => { const b = make('button', '', lookBox, l[1]); b.type = 'button'; b.dataset.look = l[0]; b.onclick = () => showOnly(l[0]); return b; }), foot = () => replay ? dayBar.offsetHeight + 8 : strip.offsetHeight + (phone ? 46 : lookBox.offsetHeight);
  // A phone: one row (Walk inside, Now, More); the rest waits in a sheet behind More. A wide screen keeps everything in sight.
  let phone = false; const sheet = make('section', 'h3-sheet', stage), sum = make('p', 'h3-sum', sheet), two = (make('h3', '', sheet, 'Show only'), make('div', 'h3-two')), row1 = make('div', 'h3-row1', stage), moreBtn = make('button', 'h3-play h3-dim', row1, 'More'), shut = make('button', 'h3-shut', sheet, '×'), buildBox = make('p', 'h3-build', stage, 'Building the house…');
  buildBox.setAttribute('role', 'status'); sheet.hidden = row1.hidden = true; sheet.setAttribute('aria-label', 'More'); shut.type = moreBtn.type = 'button'; shut.setAttribute('aria-label', 'Close'); moreBtn.setAttribute('aria-expanded', 'false');
  const sumSay = () => { const L = live(), A = L.active && L.active() && L.needs && L.needs(), s = [running(), A && A.say, A && A.lookSay && A.lookSay + '.'].filter(Boolean).join(running() ? '. ' : ' ').replace(/\.\. /g, '. '); if (sum.textContent !== s) sum.textContent = s; };
  function more(open) { if (sheet.hidden === !open) return; sheet.hidden = !open; body.classList.toggle('h3-sheeton', open); moreBtn.setAttribute('aria-expanded', String(open)); if (open) { sumSay(); shut.focus({ preventScroll: true }); } else { decorBox.hidden = true; decorSay(); } }
  moreBtn.onclick = () => more(true); shut.onclick = () => { more(false); moreBtn.focus({ preventScroll: true }); };
  sheet.addEventListener('click', (e) => { if (e.target.closest('.h3-look button,.h3-play')) more(false); });
  stage.addEventListener('pointerdown', (e) => { if (sheet.hidden || sheet.contains(e.target)) return; if (e.target === cv) e.stopPropagation(); more(false); }, true); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') more(false); });
  function arrange() {   // which of the two it is, and where the buttons stand
    const p = !wide(); if (p !== phone) { phone = p; if (p) { sheet.insertBefore(two, null); make('h3', '', sheet, 'Look back'); sheet.append(two, decorBtn, decorBox); two.append(playBtn, weekBtn); row1.prepend(walkBtn, nowBtn); nowBtn.classList.add('h3-dim'); } else { more(false); const h = sheet.querySelectorAll('h3')[1]; if (h) h.remove(); stage.append(lookBox, playBtn, weekBtn, walkBtn, nowBtn, decorBtn, decorBox); nowBtn.classList.remove('h3-dim'); } }
    if (p) { const home = look ? row1 : sheet, had = lookBox.contains(document.activeElement) && document.activeElement; if (lookBox.parentNode !== home) { if (look) row1.append(lookBox); else sheet.insertBefore(lookBox, sheet.querySelectorAll('h3')[1]); if (had && look) had.focus({ preventScroll: true }); } moreBtn.hidden = !!look || !!round; if (pick || round || replay || inside) more(false); }
    row1.hidden = !p || !!pick || !!replay || inside;
  }
  function showOnly(l) { endRound(true); look = LOOKS.some((q) => q[0] === l) ? l : ''; lookBtn.forEach((b) => b.setAttribute('aria-pressed', b.dataset.look === look ? 'true' : 'false')); drawn = ''; if (!W) return; /* the start: nothing to scroll yet, and asking where a button stands would lay out the whole blueprint before the first picture */ update(); const b = lookBtn.find((x) => x.dataset.look === look), r = b.getBoundingClientRect(); [lookBox, row1].forEach((x) => { if (x.scrollWidth > x.clientWidth) { const q = x.getBoundingClientRect(); x.scrollLeft += r.left - q.left - (q.width - r.width) / 2; } }); }
  const BAD = { warn: 1, down: 1, alarm: 1 };
  const short = (d) => d.name.replace(/\s*[·(+].*$/, '').replace(/ (leak sensor|contact)$/i, '');
  const full = (d) => d.name.replace(/\s*[·(+].*$/, '');   // where the room alone could be read as the trouble: "Kitchen sink leak sensor, battery low"
  const why = (r) => (BAD[r.lvl] && r.lines.find((l) => /LOW|unavailable|not found|WATER|SMOKE|MONOXIDE|No new|Last meter|DISCONNECTED|NOT ANSWERING|down|never|unknown|FAULT|FAIL|offline/i.test(l))) || r.lines[0] || '';
  function plain(d, r) {   // the plan's own line about a device, in everyday words
    let w = why(r).replace(/\s*\([^)]*\)/g, '').replace(/^.* - (unavailable|not found)/, '$1'); const a = (st(CANS[d.n]) || {}).attributes;
    if (/unavailable|not found|state unknown/.test(w)) w = 'not answering' + (/since .*ago/.test(w) ? ' for ' + w.replace(/.*since (.*) ago.*/, '$1') : '');
    if (/Battery LOW/.test(w)) { const q = live().battery && live().battery(d.n); w = q && q.fell != null ? 'battery low, change it, fell to ' + q.fell + '% this week' : 'battery low, change it'; }
    if (w === 'On' && a && a.brightness != null) w = 'on, ' + Math.round(a.brightness / 2.55) + '%';
    return /^([A-Z]{2}|Home Assistant)/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1);
  }
  const item = (n) => (live().item ? live().item(n) : null);   // what needs you or is worth a look: the app's own list, through plan-live.js
  const temp = (id) => { const e = st(id), v = e && !(/my_weather_station/.test(id) && !replay && heardOf(e) > 36e5) ? parseFloat(e.state) : NaN; return isFinite(v) ? Math.round(v) + '°' : null; };
  function running() {   // what the house is doing right now, in one line: only what it reports itself
    const out = [], c = st('climate.hcc_thermostat'), a = (c && c.attributes) || {}, on = c && /^(heat|cool)$/.test(c.state), hot = st('switch.hot_water_heater_socket_1');
    if (on && isFinite(parseFloat(a.temperature))) out.push((c.state === 'heat' ? 'Heat' : 'Cooling') + ' set to ' + Math.round(a.temperature) + '°' + (/^(heating|cooling)$/.test(a.hvac_action) ? ', running now' : ''));
    else if (c && c.state === 'off') out.push('Heating and cooling off');
    if (hot && hot.state === 'on') out.push('Hot water pump on');
    return out.join(' · ');
  }
  const toApp = (id) => { let a = null; try { a = window.parent !== window && window.parent.homeJump ? window.parent : null; } catch (_) {} if (!a) return; a.hccSection('home', a.document.getElementById('snav-home')); a.setTimeout(() => (id === 'devices' ? a.guardianDetails() : a.homeJump(id || 'guardianCard')), 250); };
  let unfolded = false;
  function sayHead() {
    head.classList.remove('h3-rest'); if (replay) return dayHead(); if (inside) return WK.sayHead(head); if (round) return roundHead();
    const L = live(), have = !!S(), down = L.err && L.err(), i = warmth(), o = temp('sensor.my_weather_station_temperature'); head.textContent = '';
    make('p', 'h3-now', head, have ? [i, o && o + ' outside'].filter(Boolean).join(', ') || 'The house' : down ? 'The house is not answering.' : 'Asking the house…');
    const sub = make('p', 'h3-need', head); head.classList.toggle('all', unfolded);
    if (!have) { sub.textContent = down ? 'The drawing is right, but nothing on it is live.' : ''; if (stand) stand.heard.forEach((x) => make('p', 'h3-go lv-alarm', head, 'Last heard: ' + x)); return; }
    head.classList.toggle('h3-ex', !signedIn()); if (!L.active || !L.active()) { sub.textContent = 'An example, not live readings. Log in to see your house.'; return; }
    if (!look) head.classList.add('h3-rest'); const run = look ? sayLook() : running(); if (run) head.insertBefore(make('p', 'h3-run', head, run), sub);
    const A = L.needs() || { red: [], needs: [], look: [], say: '' }, loud = A.red, n = loud.concat(A.needs, A.look);
    sub.textContent = A.say; if (!n.length) return;
    if (look && loud.length < n.length) { const b = make('button', 'h3-back', sub, 'Show'); b.type = 'button'; b.onclick = () => showOnly(''); }
    const line = (x) => { const d = P.devices.find((q) => q.n === x.n), b = make('button', 'h3-go lv-' + (x.k === 'red' ? 'alarm' : x.k), head, x.text); b.type = 'button'; b.onclick = () => (d ? openRoom(PUT[d.n] || placeAt(d.x, d.y)) : toApp(x.go)); };
    (look ? loud : loud.concat(A.needs)).slice(0, 4).forEach(line);   // one thing at a time: only an alarm keeps its line, the rest is one tap away
    if (!look && A.look.length) { make('p', 'h3-need h3-also', head, A.lookSay + ':'); A.look.slice(0, Math.max(1, 4 - loud.length - A.needs.length)).forEach(line); }
    const left = n.length - head.querySelectorAll('.h3-go').length; if (!look && left > 0) make('span', 'h3-more', head, left + ' more');
    if (!look && n.length > 1) { const b = make('button', 'h3-fold', head, unfolded ? 'Hide them' : !wide() && !loud.length ? (A.needs.length ? A.say : A.lookSay + '.') : A.say + (A.lookSay ? ' ' + A.lookSay + '.' : '')); if (!A.needs.length && !loud.length) b.classList.add('lk'); if (!unfolded) b.setAttribute('aria-label', A.say + (A.lookSay ? ' ' + A.lookSay + '.' : '')); b.type = 'button'; b.setAttribute('aria-expanded', String(unfolded)); b.onclick = () => { unfolded = !unfolded; sayHead(); drawn = ''; if (W) update(); }; head.insertBefore(b, sub); }   // a phone: one line, so the house keeps its room
  }
  // How warm it is inside, now: the app's own rule (houseInside), with its words. A replay reads its own records instead.
  function inside1() { const L = live(); return window.hccNeeds.inside(Object.values(S() || {}), !(L.active && L.active())); }
  function warmth() { const r = inside1(); return r && r.v + (r.station ? '° inside' : '° at the thermostat'); }
  function bedTemp() { const r = inside1(); return r && r.station ? r.v + '°' : null; }   // the station stands in this room, the thermostat does not
  function stateOf(id) {   // the most important thing about a room, in two or three words
    const r = inPlace(id).map((x) => [x, res(x.n)]).filter((x) => x[1]), alarm = r.find((x) => x[1].lvl === 'alarm'), door = { foyer: 'front', living: 'deck', garage: 'man' }[id], big = id === 'garage' ? garageNow() : 0;
    if (alarm) return { rank: 5, cls: 'alarm', say: alarm[0].cat === 'LEA' ? 'water' : 'alarm' };
    if (look) return seen(id) || { rank: -1, cls: 'none', say: '' };
    const it = inPlace(id).map((x) => item(x.n)).filter(Boolean); if (it.some((x) => x.k === 'needs' && !/open$/.test(x.text))) return { rank: 4, cls: 'warn', say: 'needs you' };
    if (big || (door && doorNow(door))) return { rank: 3, cls: 'open', say: big === .5 ? 'door moving' : 'door open' };
    if (it.length) return { rank: 2.5, cls: 'warn', say: 'look here' };
    if (r.some((x) => isOn(CANS[x[0].n]) || isOn(LAMPS[x[0].n]))) return { rank: 2, cls: 'lit', say: 'lamp on' };
    return r.some((x) => x[0].cat === 'LEA' && x[1].lvl === 'ok') ? { rank: 1, cls: '', say: 'dry' } : { rank: 0, cls: '', say: '' };
  }
  const tagOf = {}, chips = {};
  ORDER.forEach((id) => { const b = (chips[id] = make('button', 'h3-chip', strip)); b.type = 'button'; b.dataset.room = id; make('i', '', b); make('span', '', b, NAMES[id]); make('em', '', b); b.onclick = () => openRoom(pick === id ? null : id);
    if (id !== 'out') { const t = (tagOf[id] = make('button', 'h3-tag', tagBox)); t.type = 'button'; t.tabIndex = -1; t.dataset.room = id; make('b', '', t, NAMES[id].replace(' bedroom', '')); make('span', '', t); t.onclick = () => openRoom(id); } });
  // A row that goes on to the side fades there, so nothing looks cut off; wholly in sight it does not.
  const ends = (e) => { const x = e.scrollLeft, d = e.scrollWidth - e.clientWidth; e.classList.toggle('h3-goes-l', d > 1 && x > 2); e.classList.toggle('h3-goes-r', d > 1 && x < d - 2); };
  [strip, lookBox].forEach((e) => { e.addEventListener('scroll', () => ends(e), { passive: true }); if (window.ResizeObserver) { const o = new ResizeObserver(() => ends(e)); o.observe(e); [].forEach.call(e.children, (c) => o.observe(c)); } });
  function names() { ORDER.forEach((id) => { const s = stateOf(id), c = chips[id], t = tagOf[id]; c.className = 'h3-chip ' + s.cls + (pick === id ? ' on' : ''); c.setAttribute('aria-pressed', pick === id ? 'true' : 'false'); c.setAttribute('aria-label', NAMES[id] + (s.say ? ', ' + s.say : '')); c.lastChild.textContent = look ? s.say : ''; if (t) { const cl = 'h3-tag ' + s.cls; t.rank = s.rank; if (t.className !== cl || t.lastChild.textContent !== s.say) { t.className = cl; t.lastChild.textContent = s.say; t.size = null; } /* the same words keep their measure: the marks stand beside it also when nothing is drawn */ } }); }
  /* What is only decoration says so in the picture, on every screen: a small word at the tree and one at the fire, above the thing itself.
     Inside, only while the thing can be seen from where you stand. */
  const forShow = ['tree', 'fire'].map((k) => { const e = make('p', 'h3-forshow', stage); e.hidden = true; return { k, e }; });
  function markShow(first, last, right, btns, taken) {
    const h = P.fixtures.find((x) => x.kind === 'hearth'), eye = inside && view && view.eye; forShow.forEach((q) => {
      const at = q.k === 'tree' ? [TREE[0], 5.9, TREE[1]] : h && [h.rect[0] + h.rect[2], 2.9, h.rect[1] + h.rect[3] / 2], w = at && dressed(q.k) && mat[3] * at[0] + mat[7] * at[1] + mat[11] * at[2] + mat[15]; q.box = null;
      const p = w > .3 && !(eye && walls.concat(outer, wins).some((o) => { const a = o.v ? eye[0] : eye[2], b = o.v ? at[0] : at[2], u = o.v ? eye[2] : eye[0], v = o.v ? at[2] : at[0], t = (o.c - a) / ((b - a) || 1e-6), m = u + (v - u) * t; return t > 0 && t < 1 && Math.abs(b - o.c) >= .45 && m > o.a && m < o.b; })) && spot(mat, at[0], at[1], at[2]);
      let x = p && (p[0] + 1) / 2 * W, y = p && (1 - p[1]) / 2 * H; const ok = p && x > 0 && x < right && y > (eye ? -H * .5 : 0) && y < last + 20; if (q.e.hidden === !!ok) q.e.hidden = !ok; if (!ok) return;
      const say = q.k === 'tree' ? (phone && !inside ? 'Decoration' : 'Tree and lights: decoration') : phone && !inside ? 'Decoration' : 'Fire: decoration'; if (q.say !== say) { q.e.textContent = q.say = say; q.w = 0; } if (!q.w) { q.w = q.e.offsetWidth; q.h = q.e.offsetHeight; q.e.size = [q.w / 2, q.h / 2]; } x = Math.max(8, Math.min(right - q.w - 8, x - q.w / 2)); y = Math.max(first, Math.min(last - q.h, y - q.h)); const on = (dx, dy) => { const b = [x + dx - 3, y + dy - 2, x + dx + q.w + 3, y + dy + q.h + 2]; return b[0] >= 2 && b[2] <= right && b[1] >= first - 3 && b[3] <= last + 3 && !btns.concat(taken).some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) && b; };
      const s = [0, -1, 1, -2, 2, 3, -3, 4].flatMap((j) => [0, -.5, .5, -1, 1].map((i) => [i * q.w, j * (q.h + 4)])).find((d) => on(d[0], d[1])) || [0, 0]; q.box = on(s[0], s[1]) || [x, y, x + q.w, y + q.h]; taken.push(q.box); const to = 'translate(' + (x + s[0]).toFixed(1) + 'px,' + (y + s[1]).toFixed(1) + 'px)'; if (q.to !== to) q.e.style.transform = q.to = to;
    });
  }
  let sizes = 0, free = null;   // where names and marks may stand: under the headline, above the rows of buttons or the open list, left of the list on a wide screen
  const area = (id) => { const r = room(id); return r.rect ? r.rect[2] * r.rect[3] : 200; };
  function tags() {   // the names stand on their rooms; where two would touch, the more important one stays
    if (inside) { WK.tags(); const s = stage.getBoundingClientRect(), l = [].map.call(stage.querySelectorAll('.h3-walk button,.h3-info:not([hidden])'), (b) => b.getClientRects()[0]).filter(Boolean).map((r) => [r.left - s.left, r.top - s.top, r.right - s.left, r.bottom - s.top]); return markShow(head.offsetHeight + 8, H - 70, W, l, []); }
    const btns = phone ? [] : [walkBtn, decorBtn, playBtn, weekBtn, nowBtn, decorBox].filter((o) => !o.hidden && o.offsetWidth).map((o) => [o.offsetLeft - 6, o.offsetTop - 4, o.offsetLeft + o.offsetWidth, o.offsetTop + o.offsetHeight + 4]);
    const taken = [], first = head.offsetHeight + 14, last = H - (!list.hidden && !wide() ? list.offsetHeight : foot()) - 8, right = W - (!list.hidden && wide() ? list.offsetWidth + 14 : 0); if (beatBox.offsetWidth && beatBox.classList.contains('on')) taken.push([beatBox.offsetLeft - 4, beatBox.offsetTop - 4, beatBox.offsetLeft + beatBox.offsetWidth + 4, beatBox.offsetTop + beatBox.offsetHeight + 4]); /* the line about the sky */ free = [first, last, right, btns.concat(taken)]; markShow(first, last, right, btns, taken);
    Object.keys(tagOf).sort((a, b) => (b === pick) - (a === pick) || tagOf[b].rank - tagOf[a].rank || area(b) - area(a)).forEach((id) => {
      const t = tagOf[id], r = room(id), l = r.label || [r.rect[0] + r.rect[2] / 2, r.rect[1] + r.rect[3] / 2], p = spot(mat, l[0], 1.2, l[1]), x = (p[0] + 1) / 2 * W, y = (1 - p[1]) / 2 * H;
      if (!t.size) { t.hidden = false; t.size = [t.offsetWidth / 2 + 3, t.offsetHeight / 2 + 2]; t.style.setProperty('--n', sizes = (sizes + 1) % 1e6); /* new words, measured now: the marks look again, also when the name itself stays where it is */ }
      const at = [x - t.size[0], y - t.size[1], x + t.size[0], y + t.size[1]], on = (b, o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1], bad = (b) => b[0] < 0 || b[2] > right || b[1] < first || b[3] > last || btns.some((o) => on(b, o)) || taken.some((o) => on(b, o));
      let b = at; if ((btns.some((o) => on(at, o)) || t.rank > 0) && bad(at)) { const l = Math.min.apply(0, btns.map((o) => o[0])) - at[2], u = Math.min.apply(0, btns.map((o) => o[1])) - at[3], e = right - 8 - at[2], w = t.size[0], h = t.size[1];
        const way = (btns.some((o) => on(at, o)) ? [[0, u], [e, u], [l, 0], [l, u]] : []).concat(t.rank > 0 ? [-3, -2, -1, 0, 1, 2, 3].flatMap((q) => [-2, -1, 0, 1, 2].map((k) => [k * w, q * h])) : []).sort((a, c) => Math.hypot(a[0], a[1]) - Math.hypot(c[0], c[1]));
        b = way.map((m) => [at[0] + m[0], at[1] + m[1], at[2] + m[0], at[3] + m[1]]).find((q) => !bad(q)) || at; }   // to the nearest free place, never under a button; a name with something to say also makes way for another name
      t.hidden = (look && !t.lastChild.textContent && pick !== id) || (pick && pick !== id) || bad(b);
      if (!t.hidden) { taken.push(b); t.style.transform = 'translate(' + (b[0] + 3).toFixed(1) + 'px,' + (b[1] + 2).toFixed(1) + 'px)'; } });
  }
  function makeWay() { if (!mat || !free || inside) return; tags(); tagBox.style.setProperty('--n', sizes = (sizes + 1) % 1e6); }   // a line or a box came, went or grew: names and marks look for their places again
  function sayList() {
    if (inside) { list.hidden = true; WK.say(); return; }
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
    if (taps && flow && isFinite(parseFloat(flow.state))) { const w = make('div', 'h3-row', list); make('i', 'none', w); make('span', '', w, 'Water, whole house'); make('b', '', w, 'meter ' + meterSaid()); }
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
  function openRoom(id) { endRound(true); if (inside) { if (id && WK.go) WK.go(id); return; } pick = id && NAMES[id] ? id : null; zoom = 1; names(); sayList(); const c = chips[pick]; if (c) strip.scrollLeft = c.offsetLeft - strip.clientWidth / 2 + c.offsetWidth / 2; if (!replay) update(); tell(null); /* the buttons and the line that belong to the whole house go or come back at once */ go(550); }

  /* ---------- 8. Hands: turn, tilt, zoom, tap ---------- */
  const ptr = new Map(); let start = null, apart = 0;
  const turn = () => { speak(); anim++; gliding = false; touched = performance.now(); if (off) { yaw += off; off = phase = 0; } Object.assign(swing, target()); view = fit({ yaw, pitch }, whereTo()); later(); }, zoomTo = (z) => { zoom = Math.max(.6, Math.min(5, z)); turn(); };
  function floorAt(sx, sy) {   // the spot on the floor under a finger
    const x = sx / W * 2 - 1, y = 1 - sy / H * 2, m = mat, a = m[0] - x * m[3], b = m[8] - x * m[11], c = m[12] - x * m[15], d = m[1] - y * m[3], e = m[9] - y * m[11], g = m[13] - y * m[15], q = a * e - b * d; return q ? [(b * g - c * e) / q, (c * d - a * g) / q] : null; }
  const onHand = () => { cv.addEventListener('pointerdown', (e) => { if (inside) { touched = performance.now(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} return WK.down(e); } speak(); touched = performance.now(); if (off) { yaw += off; off = phase = 0; } ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) start = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false }; else start.moved = true; apart = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
  cv.addEventListener('pointermove', (e) => { if (inside) return WK.drag(e); if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); const p = [...ptr.values()];
    if (p.length > 1) { const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (apart) zoomTo(zoom * d / apart); apart = d; return; }
    const dx = e.clientX - start.x, dy = e.clientY - start.y; if (!start.moved && Math.hypot(dx, dy) < 7) return; start.moved = true; yaw = start.yaw - dx / Math.max(300, W) * 3.4; if (e.pointerType === 'mouse') pitch = Math.max(.5, Math.min(1.45, start.pitch + dy / H * 1.6)); turn(); });
  stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && performance.now() - shownAt > 1000) speak(); });
  const up = (e) => { if (inside) return WK.lift(e); const was = ptr.size; touched = performance.now(); ptr.delete(e.pointerId); if (e.type !== 'pointerup' || was !== 1 || !start || start.moved || !mat) return; const r = cv.getBoundingClientRect(), p = floorAt(e.clientX - r.left, e.clientY - r.top), id = p && placeAt(p[0], p[1]); if (p) openRoom(id === 'out' || id === pick ? null : id); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); if (inside) return; zoomTo(zoom * Math.exp(-e.deltaY / 900)); }, { passive: false });
  cv.addEventListener('webglcontextlost', (e) => { if (e.target !== cv) return; e.preventDefault(); gone1(); }); cv.addEventListener('webglcontextrestored', (e) => { if (e.target === cv) anew(); });
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Model of the house. The rooms are listed below it.'); }; onHand();

  /* ---------- 9. The switch between the model and the blueprint ---------- */
  const sw = make('div', 'h3-switch'), btn = {}, hdr = document.querySelector('header'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'How to draw the house');
  [['house', 'House'], ['blueprint', 'Blueprint']].forEach((v) => { const b = (btn[v[0]] = make('button', '', sw, v[1])); b.type = 'button'; b.onclick = () => { setView(v[0]); try { localStorage.setItem(KEY, v[0]); } catch (_) {} }; });
  hdr.insertBefore(sw, hdr.querySelector('.tools'));
  /* Is the house on the screen? In the app the map stays in the page behind another tab, and there the browser goes on asking for pictures, with
     nothing on the glass to hold them back: the lot coming in queued 55 of them at 60 a second, and a TV without a graphics chip was then busy for
     half a minute (26 Dec 2026). So behind another tab nothing is drawn, nothing is built and no day plays; back in sight it goes on from there. */
  const onGlass = () => { try { const f = window.frameElement; return !f || f.getClientRects().length > 0; } catch (_) { return true; } };
  const showing = () => body.classList.contains('house3d') && onGlass();
  let behind = !onGlass(), paused = false;
  function sight() {
    const g = !onGlass(); if (g === behind) return; behind = g; if (!body.classList.contains('house3d')) return;
    if (g) { skyMoves(); clearTimeout(lotT); lotT = 0; endRound(); if (replay && replay.on && replay.btn) { run(false); paused = true; } return; }
    if (lost || gl.isContextLost()) { gone1(); return; } if (!seen1) hold(); if (!built) return;
    const w = W, h = H; if (measure() && (w !== W || h !== H)) view = null; if (!view) drawn = ''; update(); if (view) later(); if (WK.on()) WK.again(); if (paused && replay && replay.btn) run(true); paused = false;
  }
  try { const f = window.frameElement, R = f && f.ownerDocument.defaultView.ResizeObserver; if (R) new R(sight).observe(f); } catch (_) { /* on its own page it is always in sight */ }
  function measure() { const r = stage.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, sharp); W = Math.round(r.width); H = Math.round(r.height); if (!W || !H) { W = 0; return false; } const w = Math.round(W * d), h = Math.round(H * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return true; }
  function setView(v) {
    const svg = document.getElementById('plan'); if (svg && svg.pauseAnimations) v === 'house' ? svg.pauseAnimations() : svg.unpauseAnimations();   // what moves on the blueprint costs time even while it is hidden
    comeBack(); homeAt = performance.now(); if (inside && v !== 'house') WK.leave(); body.classList.toggle('house3d', v === 'house'); Object.keys(btn).forEach((q) => btn[q].setAttribute('aria-pressed', q === v ? 'true' : 'false'));
    if (v === 'house') { measure(); view = null; drawn = ''; update(); } else { const z = document.getElementById('z-fit'), L = live(); if (z) z.click(); if (L.life) L.life(); }   // the drawing missed the readings while it was hidden
  }
  // New readings came in. Draw only if the drawing would look different.
  function update() {
    if (!showing() || (!W && !measure())) return;
    askYard(); arrange(); { const L = live(); if (round) { if (inside || replay || !S()) endRound(true); else if (!onNow()) nextStop(); } playBtn.hidden = inside || !!replay || !!pick || !!round || !L.ask || !L.active || !L.active() || !S(); weekBtn.hidden = playBtn.hidden; two.previousSibling && (two.previousSibling.hidden = playBtn.hidden); weekBtn.style.bottom = playBtn.style.bottom = foot() + 4 + 'px'; playBtn.style.right = weekBtn.offsetWidth + 22 + 'px'; nowBtn.style.bottom = foot() + 4 + 'px'; nowBtn.style.right = (round ? 14 : weekBtn.offsetWidth + playBtn.offsetWidth + 30) + 'px'; walkBtn.hidden = inside || !!replay || !!pick || !!round || (phone && !!look); decorBtn.hidden = inside || !!replay || !!pick || !!look || !!round; nowBtn.hidden = (playBtn.hidden && !round) || (phone && !!look); nowSay(); if (decorBtn.hidden && !decorBox.hidden) { decorBox.hidden = true; decorSay(); } decorBtn.style.bottom = foot() + (playBtn.hidden ? 4 : 54) + 'px'; decorBox.style.bottom = foot() + (playBtn.hidden ? 54 : 104) + 'px'; walkBtn.style.bottom = foot() + 4 + (playBtn.hidden ? 0 : 50) + (decorBtn.hidden ? 0 : 50) + 'px'; }
    standNow(); listen(); if (pulses.length) beat(); sayHead(); if (!sheet.hidden) sumSay(); names(); sayList(); const t = target(), now = JSON.stringify([lampKey(lampsOn()), blowing(), t, doorNow('front'), doorNow('deck'), doorNow('man'), garageNow(), TV.map((e, i) => [(st(e) || {}).state, awakeTv(i)]), Object.keys(PCS).map(answers), S() && [PUMP, FAN].concat(TV, Object.values(PCS), Object.values(LAMPS), Object.values(CANS)).filter((id) => dead(st(id))), vac(), wet().map((d) => d.n), heardStation(), Math.round(sky().d * 20), Math.round(sky().dir[0] * 10), Math.round(weather().cloud * 10), weather().rain > 0, weather().snow > 0, look, stormSay(), carHere(), ORDER.map((id) => { const q = stateOf(id); return q.cls + q.say; }), head.offsetHeight, list.offsetHeight, pick]);
    if (now !== drawn || !view) { drawn = now; go(700); }
  }
  if (window.ResizeObserver) new ResizeObserver(() => { const w = W, h = H; if (showing() && measure() && (w !== W || h !== H)) { view = null; drawn = ''; update(); } }).observe(stage); else window.addEventListener('resize', () => { if (showing() && measure()) { view = null; go(0); } });
  /* A phone takes the graphics away while another app is in front. It often gives them back by itself; when it has not three seconds after the
     page is in sight again, the house is built anew on a fresh canvas. When that fails too, it says so. */
  let lostT = 0; function gone1() { if (!lost) { lost = true; saw('lost'); hold(); } clearTimeout(lostT); if (!document.hidden) lostT = setTimeout(rebuild, 3000); }
  function anew() { clearTimeout(lostT); try { lost = false; setup(); built = true; view = null; drawn = ''; if (!seen1) hold(); if (showing()) update(); } catch (e) { if (gl.isContextLost()) gone1(); else broke(e); } }
  function rebuild() {
    if (!lost || document.hidden) return; const c = make('canvas', 'h3-cv'), g = context(c); if (!g || g.isContextLost()) { clearTimeout(late); sorry('The picture of the house was lost.'); return; }
    const old = cv; old.replaceWith(c); old.width = old.height = 1; cv = c; gl = g; onHand(); if (W) { W = 0; measure(); } anew();
  }
  function broke(e) { console.warn('house model', e); clearTimeout(late); clearTimeout(lostT); saw('error'); built = false; lost = true; const was = body.classList.contains('house3d'); body.classList.remove('house3d', 'h3-wait'); [nowBtn, walkBtn, skyBox, cv, head, beatBox, dayBar, playBtn, weekBtn, decorBtn, decorBox, tagBox, strip, lookBox, list, sw, row1, sheet, buildBox].concat(forShow.map((q) => q.e)).forEach((x) => x.remove()); delete window.hccHouse; if (was || wish() === 'house') sorry('Something went wrong while drawing the house.'); }
  /* ---------- 9. Play the day ----------
     Jeff: "more life to it with more action in it". A whole day in half a minute, from what Home Assistant stored and nothing else:
     a stretch without records goes dark and says so. The sun and the moon are worked out for the moment shown. Cameras are not asked. */
  const DAY = 864e5, RUN = 30000, HOLD = .7 * DAY / RUN * 1000, T_IN = 'sensor.my_weather_station_inside_temperature', T_OUT = 'sensor.my_weather_station_temperature';
  const SAY = { 'light.bedroom_cans': 'Bedroom lights on', 'light.kitchen_dining_room_cans': 'Kitchen lights on', 'light.livingroom_cans': 'Living room lights on', 'switch.masterbath_cans': 'Master bath lights on', 'switch.bed_lamp_socket_1': 'Bedside lamp on', 'switch.smart_socket_2_socket_1': 'Other bedside lamp on', 'binary_sensor.front_door_contact': 'Front door opened', 'binary_sensor.back_deck_door_contact': 'Deck door opened', 'binary_sensor.garage_man_door_contact': 'Garage side door opened', 'cover.garage_door': 'Garage door opened', 'switch.hot_water_heater_socket_1': 'Hot water pump on', 'switch.mini_smart_socket11_2_socket_1': 'Garage fan on' };
  const PCV = Object.keys(PCS).map((n) => PCS[n]).concat(VAC), KEEP = Object.keys(SAY).concat(TV, PCV, 'climate.hcc_thermostat', 'weather.forecast_home', T_IN, T_OUT, 'sensor.my_weather_station_precipitation_intensity');
  const local = (ms, o) => new Date(ms).toLocaleString('en-US', Object.assign({ timeZone: 'America/Chicago' }, o)), hour = (ms) => local(ms, { hour: 'numeric', minute: '2-digit' });
  function midnight(back) { const p = local(Date.now(), { year: 'numeric', month: 'numeric', day: 'numeric' }).split('/').map(Number), u = Date.UTC(p[2], p[0] - 1, p[1] - back); return [5, 6].map((h) => u + h * 36e5).find((t) => +local(t, { hour: 'numeric', hourCycle: 'h23' }) === 0) || u + 6 * 36e5; }
  const isUp = (x) => x.state === 'on' || x.state === 'playing' || x.state === 'open', gone = (x) => /^(unavailable|unknown)$/.test(x.state), stamp = (x) => Date.parse(x.last_updated || x.last_changed);
  const ask = (path, ms) => Promise.race([live().ask(path).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }), new Promise((_, no) => setTimeout(() => no(new Error('no answer')), ms || 25000))]);   // an answer that never comes is no answer
  const records = (a, z, more) => '/api/history/period/' + new Date(a).toISOString() + '?end_time=' + encodeURIComponent(new Date(z).toISOString()) + '&filter_entity_id=' + KEEP.concat(more || []).join(',');
  // One entity's day as [from, row]; what lasted only a moment is held long enough to see. Its true start time goes in the words.
  function lane(rows, a, z, hold) {
    const hot = (x) => isUp(x) || /^(heating|cooling)$/.test((x.attributes || {}).hvac_action || ''), out = rows.map((x) => [Math.max(a, stamp(x)), x]).sort((p, q) => p[0] - q[0]);
    for (let i = 1, until = 0, on = hot(out[0][1]) ? out[0][0] : 0; i < out.length; i++) {   // a furnace run ends in two rows, fan and then idle: both wait
      if (hot(out[i][1])) { if (!on) on = out[i][0]; continue; } if (on) until = Math.min(z, on + hold); on = 0;
      if (gone(out[i][1])) until = 0; else if (out[i][0] < until) out[i][0] = until; }
    const kept = []; for (let i = out.length - 1, t = Infinity; i >= 0; i--) if (out[i][0] < t) { kept.unshift(out[i]); t = out[i][0]; } else if (hot(out[i][1]) && kept.length && !hot(kept[0][1])) { kept[0][0] = Math.min(z, Math.max(kept[0][0], out[i][0] + hold)); kept.unshift(out[i]); t = out[i][0]; }
    return kept;
  }
  let dayNo = 0;
  function openDay(back, week) {
    endRound(true);
    const no = ++dayNo, home = (window.hccLive.states() || {})['zone.home'], a = midnight(back), z = Math.min(midnight(back - 1) - 1, Date.now()); if (!home) return;
    if (inside) WK.leave(); if (pick) openRoom(null); if (look) showOnly(''); pulses = []; anim++; gliding = false; flown = flown || 1; clearTimeout(speak.t); tagBox.classList.add('quiet');
    const R = {}, L = { states: () => R, active: () => true, get: () => null, ask: window.hccLive.ask, air: () => window.hccLive.air.call({ states: () => R }) };
    replay = { back, week2: week, a, z, t: a, L, R, home, lanes: {}, gaps: [], ev: [], air: [], on: false, words: 'Reading the day…', last: '' }; body.classList.add('h3-replay'); nowBtn.hidden = weekBtn.hidden = playBtn.hidden = true; dayBar.hidden = false; bar(); seek(a); drawn = ''; view = null; update();
    ask(records(a, z)).then((h) => {
      if (no !== dayNo || !replay) return; if (!read(replay, h)) { replay.words = 'Home Assistant kept nothing for this day.'; replay.none = true; seek(a); return; }
      const pc = (t) => ((t - a) / DAY * 100).toFixed(2) + '%'; replay.track.style.backgroundImage = 'linear-gradient(90deg,transparent ' + replay.gaps.map((g) => pc(g[0]) + ',#8b97a3 ' + pc(g[0]) + ',#8b97a3 ' + pc(g[1]) + ',transparent ' + pc(g[1])).concat([pc(z), '#3a4652 ' + pc(z)]).join(',') + ')';
      replay.words = ''; run(true);
    }).catch(() => { if (no === dayNo && replay) { replay.words = 'The house did not answer. Try again.'; replay.none = true; seek(a); } });
  }
  // The stored rows of one day into d: lanes, stretches without records, what happened, when the air ran. False: nothing was kept.
  function read(d, h, holds) {
      const a = d.a, z = d.z, all = []; d.rows = {};
      (h || []).forEach((l) => { if (!l.length) return; const id = l[0].entity_id; l.forEach((x) => { x.attributes = x.attributes || {}; const t = stamp(x); if (t > a + 1000) all.push(t); }); d.lanes[id] = lane(l, a, z, holds ? holds(id) : HOLD); d.rows[id] = l; let was = isUp(l[0]); l.slice(1).forEach((x) => { const u = isUp(x); if (u && !was && SAY[id]) d.ev.push([stamp(x), SAY[id], id]); if (!gone(x)) was = u; });
        if (id === 'climate.hcc_thermostat') l.forEach((x) => { const act = x.attributes.hvac_action, w = act === 'heating' ? 'Heat' : act === 'cooling' ? 'Air conditioning' : '', p = d.air[d.air.length - 1]; if (p && !p[1] && p[2] !== w) p[1] = stamp(x); if (w && (!p || p[1])) d.air.push([Math.max(a, stamp(x)), 0, w]); }); });
      if (all.length < 3) { d.lanes = {}; d.rows = {}; d.ev = []; d.air = []; return false; }
      all.push(z); all.sort((p, q) => p - q); all.reduce((p, t) => { if (t - p > 75 * 6e4) d.gaps.push([p, t]); return t; }, a); d.ev.sort((p, q) => p[0] - q[0]); return true;
  }
  function bar() {   // play and pause, the slider, the day before and after, the busiest day, close
    dayBar.className = 'h3-past'; dayBar.setAttribute('aria-label', 'Play the day'); dayBar.textContent = ''; const top = make('div', 'h3-dtop', dayBar), low = make('div', 'h3-dlow', dayBar), b = (p, t, f, l) => { const x = make('button', '', p, t); x.type = 'button'; if (l) x.setAttribute('aria-label', l); x.onclick = f; return x; };
    replay.btn = b(top, 'Play', () => run(!replay.on)); replay.btn.className = 'go'; replay.track = make('div', 'h3-track', top); const s = (replay.slide = make('input', '', replay.track)); s.type = 'range'; s.min = 0; s.max = 1440; s.step = 1; s.setAttribute('aria-label', 'Time of day'); s.oninput = () => { run(false); seek(replay.a + s.value * 6e4); };
    b(low, '‹', () => openDay(replay.back + 1, replay.week2), 'The day before').disabled = replay.back >= 14; make('b', '', low, replay.back ? local(replay.a + 432e5, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Today'); b(low, '›', () => openDay(replay.back - 1, replay.week2), 'The day after').disabled = !replay.back; if (replay.week2) b(low, 'The week', () => openWeek(replay.back), 'Back to the week'); else replay.busy = b(low, 'Busiest day', busiest); b(low, 'Close', shutDay);
  }
  function busiest() {   // the day of the last two weeks with the most doors opened and lamps lit
    const me = replay, ids = Object.keys(SAY); me.busy.textContent = 'Looking…'; run(false);
    ask('/api/history/period/' + new Date(midnight(14)).toISOString() + '?end_time=' + encodeURIComponent(new Date(midnight(0)).toISOString()) + '&minimal_response&no_attributes&filter_entity_id=' + ids.join(',')).then((h) => {
      if (replay !== me) return; const n = Array(15).fill(0), starts = n.map((_, i) => midnight(i)); (h || []).forEach((l) => { let was = l[0] && isUp(l[0]); l.slice(1).forEach((x) => { const u = isUp(x), t = stamp(x); if (u && !was) n[starts.findIndex((s) => t >= s)]++; if (!gone(x)) was = u; }); });
      const best = n.reduce((p, v, i) => i && v > n[p] ? i : p, 1); if (n[best]) openDay(best); else me.busy.textContent = 'No busy day kept';
    }).catch(() => { if (replay === me) me.busy.textContent = 'No answer'; });
  }
  function shutDay() { dayNo++; replay = null; known = null; body.classList.remove('h3-replay'); dayBar.hidden = true; dayBar.className = 'h3-past'; orb.style.right = orb.style.top = ''; paintSky.was = ''; touched = performance.now(); view = null; drawn = ''; speak(); update(); }
  function dayHead() {
    if (replay.head) return replay.head(head);
    head.textContent = ''; const r = replay, i = temp(T_IN), o = temp(T_OUT), blow = /^(heat|cool)$/.test(blowing()) && r.air.filter((x) => x[0] <= r.t).pop(),
      e = r.ev.filter((x) => x[0] <= r.t && x[0] > r.t - 1.6 * HOLD && isUp(r.R[x[2]] || {})).pop();   // said only while it is still so in the picture
    make('p', 'h3-now', head, hour(r.t)); make('p', 'h3-run', head, [local(r.t, { weekday: 'long', month: 'short', day: 'numeric' }), i && i + ' inside', o && o + ' outside'].filter(Boolean).join(' · ')); const g = r.gaps.find((q) => r.t > q[0] && r.t < q[1]);
    const said = r.words || (g ? 'Nothing was recorded from ' + hour(g[0]) + ' to ' + hour(g[1]) + '.' : e ? hour(e[0]) + ', ' + e[1].replace(/^[A-Z]/, (q) => q.toLowerCase()) : '');
    const air = !blow ? '' : blow[1] && blow[1] < r.t ? blow[2] + ' ran ' + hour(blow[0]) + ' to ' + hour(blow[1]) : blow[2] + ' running since ' + hour(blow[0]);
    [said && ['h3-need', said], air && ['h3-need h3-air', air], ['h3-need', '\u00a0'], ['h3-need', '\u00a0']].filter(Boolean).slice(0, 2).forEach((x) => make('p', x[0], head, x[1]));   // always two lines, so nothing jumps
  }
  function fill(r, dark) {   // every recorded state as it was at r.t
    Object.keys(r.R).forEach((k) => delete r.R[k]); r.R['zone.home'] = r.home; r.R['sun.sun'] = { entity_id: 'sun.sun', state: '', attributes: sunAt(r.t, r.home.attributes) };
    if (!dark) Object.keys(r.lanes).forEach((id) => { const l = r.lanes[id]; let i = 0, j = l.length - 1; if (l[0][0] > r.t) return; while (i < j) { const m = (i + j + 1) >> 1; if (l[m][0] <= r.t) i = m; else j = m - 1; } r.R[id] = l[i][1]; });
  }
  function seek(t) {   // put the house at this moment
    const r = replay; r.t = Math.max(r.a, Math.min(r.z, t)); const dark = r.gaps.some((q) => r.t > q[0] && r.t < q[1]);
    fill(r, dark);
    if (r.week) weekMarks(); else { r.slide.value = Math.round((r.t - r.a) / 6e4); r.slide.setAttribute('aria-valuetext', hour(r.t)); } dayHead(); const key = KEEP.slice(0, 14 + PCV.length).map((id) => (r.R[id] || {}).state).concat(blowing(), TV.map((e, i) => awakeTv(i))).join(); if (key !== r.last) { r.last = key; names(); if (view) go(r.week ? 240 : 320); } else if (!alive() && view) later();
  }
  function run(on) {
    const r = replay; if (r && r.week) return runWeek(on); if (!r || (on && r.none)) return; r.on = on; r.btn.textContent = on ? 'Pause' : 'Play'; if (!on) return; if (r.t >= r.z - 6e4) seek(r.a); if (alive()) beat(); let was = performance.now(), told2 = 0;
    (function tick() { if (replay !== r || !r.on) return; const n = performance.now(); if (n - told2 >= (still() ? 250 : 60)) { told2 = n; seek(r.t + Math.min(400, n - was) * DAY / RUN); was = n; } if (r.t >= r.z) { run(false); return; } requestAnimationFrame(tick); })();
  }
  /* ---------- 9b. Play the week ----------
     The last seven days one after the other in about a minute: the same records and the same drawing as "Play the day". Each day is
     asked for on its own (about 25 KB on the way), two at a time and only after a tap; the first one that is there plays while the
     rest come. A day without records, or one the house does not answer for, says so and is passed by. With reduced motion a day
     is three still pictures. Nothing is added: what a day counts up is counted from its own rows. */
  const WRUN = 8500, WAIT = 15000, PASS = 1600, STILLS = [7, 13, 20], isDoor = (id) => /_door_contact$|^cover\./.test(id), weekday = (d, o) => (d.back ? local(d.a + 432e5, { weekday: o || 'long' }) : 'Today');
  const holds = (id) => (/^climate/.test(id) ? .3 : .42) * DAY / WRUN * 1000;
  const KINDS = [['the doors', /_door_contact$|^cover\./], ['the lights', /^light\.|cans$|lamp_socket|smart_socket_2/], ['the heat', /^climate/], ['the weather', /^weather|station_temperature$/]];
  let week = null;   // the days already read, for the way back from one of them
  function openWeek(back) {
    endRound(true);
    const no = ++dayNo, home = (window.hccLive.states() || {})['zone.home']; if (!home) return;
    if (inside) WK.leave(); if (pick) openRoom(null); if (look) showOnly(''); pulses = []; anim++; gliding = false; flown = flown || 1; clearTimeout(speak.t); tagBox.classList.add('quiet');
    const fresh = (b) => { const a = midnight(b), k = week && week.find((d) => d.a === a && d.state === 'ok' && (b || Date.now() - d.z < 3e5)); return k || { back: b, a, z: Math.min(midnight(b - 1) - 1, Date.now()), state: 'wait', lanes: {}, rows: {}, gaps: [], ev: [], air: [] }; };
    week = [6, 5, 4, 3, 2, 1, 0].map((b) => Object.assign(fresh(b), { back: b }));
    const R = {}, L = { states: () => R, active: () => true, get: () => null, ask: window.hccLive.ask, air: () => window.hccLive.air.call({ states: () => R }) }, r = { week, i: 0, L, R, home, on: false, last: '', head: weekHead, got: (d) => { if (replay !== r) return; weekMarks(); if (r.week[r.i] === d && !r.on) toDay(r.i, r.t); } };
    replay = r; body.classList.add('h3-replay'); nowBtn.hidden = weekBtn.hidden = playBtn.hidden = true; dayBar.hidden = false; weekBar(); const from = typeof back === 'number' && back < 7;
    toDay(from ? 6 - back : 0, from || still() ? noon : null); drawn = ''; view = null; update(); counts(); fetchWeek(no); fetchWeek(no); if (!from && !still()) runWeek(true);
  }
  const noon = (d) => Math.min(d.z, d.a + 13 * 36e5);
  function fetchWeek(no) {   // one lane of the loading; two run side by side
    const r = replay, d = no === dayNo && r && r.week && r.week.find((q) => q.state === 'wait'); if (!d) return; d.state = 'asked';
    ask(records(d.a, d.z, [RAIN, DOORS[3][0]]), WAIT).then((h) => { d.state = read(d, h, holds) ? 'ok' : 'none'; d.miss = KINDS.filter((k) => !Object.keys(d.lanes).some((id) => k[1].test(id) && d.lanes[id].some((x) => !gone(x[1])))).map((k) => k[0]); }).catch(() => { d.state = 'no'; Object.assign(d, { lanes: {}, rows: {}, gaps: [], ev: [], air: [] }); })
      .then(() => { if (no !== dayNo) { if (d.state === 'no') d.state = 'wait'; return; } r.got(d); fetchWeek(no); });
  }
  function toDay(i, t) {   // the house on this day, at t (a moment, or a rule for one)
    const r = replay, d = r.week[i]; r.i = i; r.shown = r.pass = null; ['back', 'a', 'z', 'lanes', 'gaps', 'ev', 'air'].forEach((k) => { r[k] = d[k]; }); if (r.done) { r.done = false; ending(); go(500); }
    r.words = { ok: '', none: d.back ? 'Home Assistant kept nothing for this day.' : 'Nothing is recorded yet today.', no: 'The house did not answer for this day.' }[d.state]; if (r.words == null) r.words = 'Reading ' + (d.back ? weekday(d) : 'today') + '…';
    seek(d.state !== 'ok' ? noon(d) : typeof t === 'function' ? t(d) : t || d.a);
  }
  function weekBar() {   // seven days to tap; play and pause, this day on its own, close
    const r = replay, b = (p, t, f, c) => { const x = make('button', c || '', p, t); x.type = 'button'; x.onclick = f; return x; }; dayBar.className = 'h3-past h3-wk'; dayBar.setAttribute('aria-label', 'Play the week'); dayBar.textContent = '';
    const row = make('div', 'h3-7', dayBar), low = make('div', 'h3-dlow', dayBar); r.marks = r.week.map((d, i) => { const m = b(row, d.back ? weekday(d, 'short') : 'Today', () => stopAt(i)); m.bar = make('i', '', m); return m; });
    r.btn = b(low, 'Play', () => run(!r.on), 'go'); r.one = b(low, 'Play this day', () => openDay(r.back, true)); make('b', '', low); b(low, 'Close', shutDay);
  }
  function stopAt(i) {   // a tapped day stands still; one the house did not answer for is asked for again
    const r = replay, d = r.week[i], here = i === r.i && !r.done && d.state === 'ok'; run(false); if (d.state === 'no') { d.state = 'wait'; fetchWeek(dayNo); } if (here) seek(r.t); else toDay(i, noon);
  }
  function weekMarks() {
    const r = replay; r.week.forEach((d, i) => { const m = r.marks[i], now = i === r.i, key = [d.state, now, now ? Math.round((r.t - d.a) / DAY * 60) : i < r.i].join(); if (m.key === key) return; m.key = key;
      m.className = 'd-' + d.state; m.setAttribute('aria-label', weekday(d) + (d.back ? local(d.a + 432e5, { month: 'long', day: 'numeric' }).replace(/^/, ', ') : '') + ({ none: ', nothing recorded', no: ', no answer', ok: '' }[d.state] == null ? ', still reading' : { none: ', nothing recorded', no: ', no answer', ok: '' }[d.state])); if (now) m.setAttribute('aria-current', 'date'); else m.removeAttribute('aria-current');
      m.bar.style.setProperty('--p', d.state !== 'ok' ? 0 : now ? ((r.t - d.a) / DAY).toFixed(3) : i < r.i ? 1 : 0); });
    r.one.disabled = r.week[r.i].state !== 'ok';
  }
  /* What was counted. The page "This week at 301" (js/week.js) counts the same things, so its own functions do it here too: one way to
     count a door or the time of the heat, and the same words for it. The file is read after the tap; without it the week plays without sums. */
  const RAIN = 'sensor.my_weather_station_daily_rain', AIR = 'climate.hcc_thermostat', DOORS = [['binary_sensor.front_door_contact', 'Front door'], ['binary_sensor.back_deck_door_contact', 'Deck door'], ['binary_sensor.garage_man_door_contact', 'Garage side door'], ['binary_sensor.garage_door_down_contact', 'Garage door']];
  const counts = () => { if (window.weekCards || counts.on) return; const e = (counts.on = document.createElement('script')); e.src = '/js/week.js?v=c86e64c7f7'; e.onload = () => { const r = replay; if (r && r.week && !r.on) { dayHead(); if (r.done) ending(); } }; e.onerror = () => { counts.on = null; e.remove(); }; document.head.appendChild(e); };
  const cooled = (l) => l && l.map((x) => ({ last_updated: x.last_updated, last_changed: x.last_changed, state: x.state, attributes: { hvac_action: x.attributes.hvac_action === 'cooling' ? 'heating' : '' } }));   // the same count for the air conditioning
  // A day until t. Null: that was not recorded.
  function sums(d, t) {
    const no = (k) => !window.weekCards || d.miss.indexOf(k) >= 0, ran = (k, l) => (d[k] = d[k] || (window.weekHeatDay(l, d.a, d.z) || { runs: [] }).runs).reduce((s, x) => s + Math.max(0, Math.min(x[1], t) - x[0]), 0), T = d.rows[AIR], doors = no('the doors') ? null : DOORS.map((q) => d.rows[q[0]] || []), part = !!doors && doors.some((l) => !l.some((x) => !gone(x)));   // one door without a record: the count is no longer about all of them
    if (doors) { const n = doors.reduce((s, l) => s + l.filter((x) => stamp(x) < t).length, 0); if (d.upTo !== n) { d.upTo = n; d.count = doors.reduce((s, l) => s + window.weekDoor(l, d.a, t).n, 0); } }
    return { gap: !window.weekCards || d.gaps.some((g) => g[0] < t), part, doors: doors && d.count, heat: no('the heat') ? null : ran('hot', T), cool: no('the heat') ? null : ran('cold', cooled(T)) };
  }
  // The rows of the week as that page gets them, one line an hour: the lowest, the highest, and how far a counter had come.
  function lines(id) {
    const out = [{ start: new Date(replay.week[0].a - 36e5).toISOString(), sum: 0 }]; let sum = 0, was = null;
    replay.week.forEach((d) => { const l = (d.rows[id] || []).map((x) => [stamp(x), gone(x) || x.state === '' ? NaN : +x.state]).sort((p, q) => p[0] - q[0]); let i = 0, now = NaN; if (!l.length) was = null;
      for (let h = d.a; l.length && h < d.z; h += 36e5) {
        const z = Math.min(h + 36e5, d.z + 1); let lo = now, hi = now;
        for (; i < l.length && l[i][0] < z; i++) { now = l[i][1]; if (!isFinite(now)) continue; lo = isFinite(lo) ? Math.min(lo, now) : now; hi = isFinite(hi) ? Math.max(hi, now) : now; if (was != null) sum += now < was * .9 ? now : now - was; was = now; }   // the gauge starts at zero every midnight
        if (isFinite(lo) && !d.gaps.some((g) => g[0] <= h && g[1] >= z)) out.push({ start: new Date(h).toISOString(), min: lo, max: hi, mean: (lo + hi) / 2, sum });
      } });
    return out;
  }
  function weekSaid() {   // [name, number, words] for the closing card, in the words of that page
    const W = replay.week, z = W[6].z, b = [13, 12, 11, 10, 9, 8, 7].map(midnight).concat(W.map((d) => d.a), z), S = window.WEEK.STAT, T = W.map((d) => d.rows[AIR] || null), heat = (l) => window.weekHeat(Array(7).fill(null).concat(l), b) || undefined;
    const doors = DOORS.map((q) => Object.assign({ name: q[1] }, window.weekDoor([].concat(...W.map((d) => d.rows[q[0]] || [{ last_updated: new Date(d.a).toISOString(), state: 'unknown' }])), b[7], z)));
    const LESS = 'Some hours are missing.', H = heat(T), C = heat(T.map(cooled)), all = window.weekCards({ b, out: window.weekRead(lines(T_OUT), b, S.out[1], S.out[2]), heat: H, rain: window.weekMeter(lines(RAIN), b, S.rain[1]), doors }), card = (id) => all.find((c) => c.id === id);
    const say = (n, id) => { const c = card(id); return !c || c.none ? [n, '\u2014', 'Nothing was recorded this week.'] : [n, c.n, [c.s, c.m && LESS].filter(Boolean).join(' ')]; }, d = card('doors'), dark = doors.filter((q) => q.dark > 6 * 36e5).map((q) => q.name.toLowerCase()), cool = C && C.now.sum >= .05;
    return [say('Outside', 'out'), cool && H.now.sum < .05 ? 0 : say('Furnace', 'heat'), cool && ['Cooling', window.wkNum(C.now.sum, 1) + ' <small>hours</small>', 'That is how long the air conditioning ran.'],
      doors.every((q) => q.dark >= z - b[7]) ? say('Doors') : ['Doors', d ? d.n : 'None', [d ? 'All the doors together.' : 'No door was opened.', dark.length === 4 ? LESS : dark.length ? 'Not read all week: ' + dark.join(', ') + '.' : ''].filter(Boolean).join(' ')], say('Rain', 'rain')].filter(Boolean);
  }
  function ending() {   // the closing card: what the week was, above the seven days
    const r = replay; if (r.card) r.card.remove(); r.card = null; tell(); if (!r.done) return; r.btn.textContent = 'Play again';
    const box = (r.card = make('dl', 'h3-end')); dayBar.prepend(box); let l = null; try { l = window.weekCards && weekSaid(); } catch (e) { console.warn('house model: the week', e); }
    (l || [['The week', '', 'The sums could not be read just now.']]).forEach((x) => { const q = make('div', '', box); make('dt', '', q, x[0]); if (x[1]) make('dd', 'n', q).innerHTML = l ? window.wkTie(x[1]) : ''; make('dd', '', q, l ? window.wkTie(x[2]) : x[2]); });
  }
  const span = (ms) => { const m = Math.round(ms / 6e4), h = Math.floor(m / 60); return (h ? h + ' h ' : '') + (m % 60 || !h ? m % 60 + ' min' : ''); };
  const tally = (s) => [s.doors == null ? '' : s.doors ? 'Doors opened ' + (s.doors === 1 ? 'once' : s.doors === 2 ? 'twice' : s.doors + ' times') + (s.part ? ', as far as recorded' : '') : s.gap ? '' : 'No door opened' + (s.part ? ', as far as recorded' : ''), s.heat ? 'heat ' + span(s.heat).trim() : '', s.cool ? 'cooling ' + span(s.cool).trim() : ''].filter(Boolean).join(' · ').replace(/^[a-z]/, (q) => q.toUpperCase());
  const line = (e) => hour(e[0]) + ', ' + e[1].replace(/^[A-Z]/, (q) => q.toLowerCase());
  function weekHead(head) {
    const r = replay, d = r.week[r.i], n = performance.now(), i = temp(T_IN), o = temp(T_OUT), g = r.gaps.find((q) => r.t > q[0] && r.t < q[1]), ok = d.state === 'ok'; head.textContent = '';
    const e = r.ev.filter((x) => x[0] <= r.t && x[0] > r.t - 1.6 * holds('') && isUp(r.R[x[2]] || {})).pop(); if (!r.on) r.shown = e && { e, n }; else if (!r.shown || n - r.shown.n > (e && e !== r.shown.e ? 800 : 1300)) r.shown = e && !(r.shown && r.shown.e === e) ? { e, n } : null;   // long enough to read, also when the next one follows at once
    let said = r.words || (g ? 'Nothing was recorded from ' + hour(g[0]) + ' to ' + hour(g[1]) + '.' : r.shown ? line(r.shown.e) : d.miss.length ? 'No record of ' + d.miss.join(', ').replace(/, ([^,]*)$/, ' and $1') + ' this day.' : (!r.on || still()) && r.ev.length && r.ev[0][0] <= r.t ? 'Last: ' + line(r.ev.filter((x) => x[0] <= r.t).pop()) : ''), sum = ok ? tally(sums(d, r.t)) : '';
    if (r.done) { const n = r.week.filter((q) => q.state === 'ok').length; [['h3-now', 'The week'], ['h3-run', local(r.week[0].a + 432e5, { month: 'long', day: 'numeric' }) + ' until now'], ['h3-need', n < 7 ? n + ' of 7 days could be read.' : '\u00a0'], ['h3-need', '\u00a0']].forEach((x) => make('p', x[0], head, x[1])); return; }   // the sums stand on the card
    make('p', 'h3-now', head, weekday(d)); make('p', 'h3-run', head, [local(d.a + 432e5, { month: 'short', day: 'numeric' }) + (ok ? ', ' + (r.on ? local(r.t, { hour: 'numeric' }) : hour(r.t)) : ''), i && i + ' inside', o && o + ' outside'].filter(Boolean).join(' · '));
    make('p', 'h3-need', head, said || '\u00a0'); make('p', 'h3-need', head, sum || '\u00a0');   // always the same four lines, so nothing jumps
  }
  function runWeek(on) {
    const r = replay; if (r.done && on) toDay(0); r.on = on; r.btn.textContent = on ? 'Pause' : 'Play'; seek(r.t); if (!on) return; if (alive()) beat(); let was = performance.now(), told2 = 0, next = 0;
    const on2 = () => { if (r.i < 6) return toDay(r.i + 1); r.done = true; runWeek(false); ending(); go(700); };
    (function tick() { if (replay !== r || !r.on) return; const n = performance.now(), d = r.week[r.i], calm = still(); if (n - told2 >= (wide() ? 60 : 125)) { told2 = n;   /* a phone: every step is a new picture here, so fewer steps than in one day */
     
      if (d.state === 'ok') { if (r.words) toDay(r.i); if (!calm) { if (r.t >= r.z) on2(); else seek(r.t + Math.min(400, n - was) * DAY / WRUN); } else if (n >= next) { next = n + WRUN / 3; const h = STILLS.map((q) => r.a + q * 36e5).find((q) => q > r.t && q <= r.z); if (h) seek(h); else { on2(); next = r.on ? 0 : next; } } }
      else if (/^(none|no)$/.test(d.state)) { if (!r.pass) { toDay(r.i); r.pass = n; } else if (n - r.pass > PASS) on2(); } was = n; }
      requestAnimationFrame(tick); })();
  }
  weekBtn.onclick = () => openWeek(); playBtn.onclick = () => openDay(0); walkBtn.onclick = () => WK.start();
  /* ---------- 10. What is on now ----------
     A round past what is really going on this minute: what needs you, then what moves, the sky, and the clock as a calm ending. One
     sentence each, from the same readings the model draws. What does not answer is not in it. A thing that stops while the round is
     on is passed over. No cameras, no watering, nothing about people. It only reads. A touch, the button or Escape ends it. */
  const STOP = 5000, NOT_HERE = /camera|blink|irrigat|sprinkl|watering|\b(away|nobody|anyone|at home)\b/i;
  function happenings() {
    const out = [], need = [], L = live(), A = (L.needs && L.needs()) || { red: [], needs: [] }, the = (id) => (/’/.test(NAMES[id]) ? '' : 'the ') + NAMES[id].replace(/^./, (c) => c.toLowerCase()).replace(/^jeff|^angela/, (c) => c[0].toUpperCase() + c.slice(1));
    const and = (l) => l.join(', ').replace(/, ([^,]*)$/, ' and $1'), add = (k, room, say, spot) => out.push({ k, room, say, spot });
    A.red.concat(A.needs).forEach((x) => { const d = P.devices.find((q) => q.n === x.n); if ((d && d.cat === 'CAM') || NOT_HERE.test([x.text].concat(x.ids || []).join(' '))) return; need.push({ k: 'need ' + x.text, room: d ? PUT[d.n] || placeAt(d.x, d.y) : null, say: x.text.replace(/[.\s]*$/, '.') }); });
    const air = blowing(), n = vents().length, c = st('climate.hcc_thermostat'), act = !dead(c) && (c.attributes || {}).hvac_action, i = warmth(), o = temp('sensor.my_weather_station_temperature'), w = weather();
    if (air) add('air', null, air === 'heat' ? 'The furnace is running. Warm air comes out of ' + n + ' vents.' : air === 'cool' ? 'The air conditioning is running. Cool air comes out of ' + n + ' vents.' : 'The house fan is moving the air.');
    const lit = []; [CANS, LAMPS].forEach((M) => Object.keys(M).forEach((q) => { const d = isOn(M[q]) && devs().find((x) => x.n === +q), id = d && (PUT[d.n] || placeAt(d.x, d.y)); if (id && NAMES[id] && lit.indexOf(id) < 0) lit.push(id); }));
    const tvOn = tvs.map((x, j) => ((st(TV[j]) || {}).state === 'playing' ? placeAt(x.rect[0] - 1, x.rect[1] + x.rect[3] / 2) : '')); if (lit.length) add('lamps', lit.find((id) => tvOn.indexOf(id) < 0) || lit[0], 'The lights are on in ' + (lit.length > 4 ? lit.length + ' rooms' : and(lit.map(the))) + '.');
    tvs.forEach((x, j) => { const e = st(TV[j]), id = placeAt(x.rect[0] - 1, x.rect[1] + x.rect[3] / 2); if (e && e.state === 'playing' && NAMES[id]) add('tv' + j, id, 'The TV in ' + the(id) + ' is playing.'); });
    { const s = sunshine(), l = s ? sunRays(s).slice().sort((a, b) => b.half - a.half) : [], ids = l.map((r) => r.room).filter((id, i, a) => a.indexOf(id) === i); if (l.length) add('sunin', l[0].room, 'The sun shines on the windows of ' + (ids.length > 3 ? ids.length + ' rooms' : and(ids.map(the))) + ', by our own station.'); }
    if (vac() === 'ride') add('vac', 'kitchen', 'Sharky is cleaning the floor. The path shown is drawn, not reported.');
    const pws = byNo(PWS), mast = pws ? [pws.x, pws.y] : null; if (w.rain && heardStation()) add('rain', 'out', 'It is raining, by our own gauge.', mast); if (w.own && Math.round(w.wind) > 0) add('wind', 'out', 'The wind blows ' + Math.round(w.wind) + ' mph, by our own station.', mast);
    if (isOn('switch.mini_smart_socket11_2_socket_1')) add('fan', 'garage', 'The garage fan is on.'); if (isOn('switch.hot_water_heater_socket_1')) add('pump', 'garage', 'The hot water pump is on.');
    const list = need.slice(0, 2); if (!out.length && (act === 'idle' || (c && c.state === 'off'))) add('calm', null, (c.state === 'off' ? 'Heating and cooling are off.' : c.state === 'cool' ? 'The air conditioning is resting.' : 'The heat is resting.') + (i ? ' ' + i + '.' : ''));
    const sun = !dead(st('sun.sun')) && (st('sun.sun').attributes || {}).elevation, m = moon(), full2 = m && Math.round((1 - Math.cos(m.age * 6.2832)) * 50), t = o ? ' ' + o + ' outside.' : '';
    if (sun !== false && sun > 0) add('sky', null, 'The sun is up.' + t); else if (sun !== false && sun < -4 && m && m.el > .03 && full2 > 2) add('sky', null, 'The moon is up, ' + full2 + '% lit.' + t);
    { const d = byNo(79), h = houseMinute(); if (d) add('clock', 'living', 'It is ' + ((Math.floor(h / 60) + 11) % 12 + 1) + ':' + String(h % 60).padStart(2, '0') + (h < 720 ? ' AM.' : ' PM.'), [d.x, d.y]); }
    return list.concat(out);
  }
  const nowSay = () => { const w = round ? 'Stop' : wide() ? 'What is on now' : 'Now'; if (nowBtn.textContent !== w) { nowBtn.textContent = w; nowBtn.setAttribute('aria-label', round ? 'Stop' : 'What is on now'); } nowBtn.classList.toggle('h3-go2', !round); };
  const onNow = () => round && happenings().find((x) => x.k === round.k);
  function roundHead() { const s = onNow(); head.textContent = ''; make('p', 'h3-run', head, 'On now'); if (s) make('p', 'h3-now h3-say', head, s.say); }
  function startRound() {
    showOnly(''); const all = happenings(), end = all.filter((x) => x.k === 'clock'), sky2 = all.filter((x) => x.k === 'sky'), rest2 = all.filter((x) => x.k !== 'clock' && x.k !== 'sky').slice(0, 5), l = (rest2.length < 5 ? rest2.concat(sky2) : rest2).concat(end); if (!l.length) return;
    pulses = []; if (off) { yaw += off; off = phase = 0; } zoom = 1; round = { keys: l.map((x) => x.k), at: -1, k: '' }; tell(null); clearTimeout(speak.t); tagBox.classList.add('quiet'); nextStop();
  }
  function nextStop() {
    clearTimeout(round.t); const L = happenings(); let s = null; while (!s && ++round.at < round.keys.length) s = L.find((x) => x.k === round.keys[round.at]); if (!s || !showing() || document.hidden) return endRound();
    const r = round; r.k = s.k; aim = s.room; near = s.spot || null; r.t = setTimeout(() => { if (round === r) nextStop(); }, STOP); drawn = ''; update(); go(1100);
  }
  function endRound(quiet) { comeBack(); if (!round) return; clearTimeout(round.t); round = null; aim = near = null; touched = performance.now(); drawn = ''; if (quiet) { setTimeout(update); return; } speak(); update(); }
  nowBtn.onclick = () => (round ? endRound() : startRound());
  stage.addEventListener('pointerdown', (e) => { if (!round || nowBtn.contains(e.target)) return; if (e.target === cv) e.stopPropagation(); endRound(); }, true);   // this touch only stops it: it opens no room
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') endRound(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) endRound(); });

  /* The standing screen (27 Dec 2026, for the computer in the kitchen: ?screen=1, "I want to have the 3d map the permanent screen on that computer").
     Nobody touches it, so there are no buttons. Every minute it shows another side of the house, and in between one thing that is
     really going on, with its sentence: the same list as "What is on now", so nothing comes up that no reading reports. No picture stands long enough
     to burn in. A touch gives the whole map with all its buttons; a minute and a half without one, and it goes on. */
  const EACH = Math.max(2, +(/[?&]each=(\d+)/.exec(location.search) || [0, 60])[1]) * 1000;
  const own = () => window.hccLive, heard = () => { const L = own(); return L && L.states(); }, signedIn = () => !!(heard() && own().active()), reds = () => (signedIn() && (own().needs() || {}).red) || [];   // always the house itself, also while a day is played back; without the login the drawing holds an example: nothing of it is told
  const redRoom = (x) => { const d = P.devices.find((q) => q.n === x.n); return d ? PUT[d.n] || placeAt(d.x, d.y) : null; };
  function standNow() {   // each new reading: an alarm is not kept waiting for the next turn, and a sentence never outlives its reading
    if (!stand) return; if (!heard()) { if (peek && !stand.held) { comeBack(); tell(null); } return; }   // no answer is not the end of an alarm: it stays, as "last heard" (sayHead)
    const all = reds().map((x) => x.text); stand.heard = all; const fresh = all.some((x) => stand.reds.indexOf(x) < 0); if (stand.held) { stand.reds = stand.reds.filter((x) => all.indexOf(x) >= 0); if (fresh && (replay || round || inside)) { stand.reds = all; clearTimeout(stand.back); stand.back = setTimeout(startStand, 0, true); } return; }   // a day, a round or a walk names no alarm: it ends for one
    if (all.join('|') !== stand.reds.join('|')) { clearTimeout(stand.t); stand.t = setTimeout(turnStand); return; }
    if (!peek) return; const x = signedIn() && happenings().find((q) => q.k === peek.k); if (!x) { comeBack(); tell(null); } else if (x.say !== peek.say) { peek.say = x.say; tell(null); }
  }
  function turnStand() {
    if (!stand || stand.held) return; clearTimeout(stand.t); stand.t = setTimeout(turnStand, EACH); if (!showing() || document.hidden || !built || !view || lost) return;
    if (!heard() && aim && stand.reds.length) return; const R = reds(), here = R.filter(redRoom), fresh = R.filter((x) => stand.reds.indexOf(x.text) < 0); stand.reds = R.map((x) => x.text);
    if (here.length || fresh.length) { const x = fresh.find(redRoom) || here[(here.findIndex((q) => q.text === stand.last) + 1) % (here.length || 1)]; stand.last = x && x.text; peek = near = null; aim = x ? redRoom(x) : null; drawn = ''; update(); tell(null); go(1200); return; }   // an alarm: no tour, only the rooms with one. A weather warning has no room: seen at once, and the tour goes on under its line
    const s = ++stand.i % 2 && signedIn() ? happenings().filter((x) => (x.room || x.spot) && !/^(need |calm|sky)/.test(x.k)).sort((a, b) => (stand.seen[a.k] || 0) - (stand.seen[b.k] || 0))[0] : null;
    if (s) { stand.seen[s.k] = stand.i; peek = { k: s.k, say: s.say, at: performance.now() }; aim = s.room; near = s.spot || null; } else { peek = null; aim = near = null; yaw += Math.PI / 2 + .35; }
    drawn = ''; update(); tell(null); go(2200);
  }
  function hold2() { if (!stand) return; if (!stand.held) { stand.held = true; clearTimeout(stand.t); peek = null; aim = near = null; body.classList.remove('h3-stand'); drawn = ''; update(); } clearTimeout(stand.back); stand.back = setTimeout(startStand, EACH * 1.5); }
  function startStand(now) {
    if (!stand) { stand = { i: -1, seen: {}, reds: [], heard: [] }; const how = { capture: true, passive: true }; ['pointerdown', 'wheel', 'keydown'].forEach((k) => { document.addEventListener(k, hold2, how); try { if (parent !== window) { const D = parent.document, f = () => { if (window.hccTouch && window.hccTouch.now()) hold2(); }; D.addEventListener(k, f, how); window.addEventListener('pagehide', () => D.removeEventListener(k, f, how)); } } catch (e) {} }); }   // an open card lies in the app's page: a finger on it holds too
    if (now !== true && replay && replay.on !== false) { stand.back = setTimeout(startStand, EACH); return; }   // a day somebody started plays to its end
    if (WK.on()) WK.leave(); endRound(true); if (window.hccTouch) window.hccTouch.shut(); if (replay) { const x = [...dayBar.querySelectorAll('button')].find((b) => b.textContent === 'Close'); if (x) x.click(); }
    setView('house'); showOnly(''); openRoom(null); body.classList.add('h3-stand'); stand.held = false; stand.reds = []; clearTimeout(stand.t); stand.t = setTimeout(turnStand, EACH); drawn = ''; update();
  }

  // For plan-out.js: the same records and the same drawing, stop by stop.
  const past = { KEEP: KEEP.filter((id) => PCV.indexOf(id) < 0), ask, local, hour, stamp, isUp, gone, fill, ready: () => !round && !inside && alive() && !resting && !crawl && !slowed && !!S(),
    about: (n) => { const d = devs().find((x) => x.n === n), r = d && res(n), x = item(n); return r ? { name: x ? x.name : full(d), say: x ? x.say : plain(d, r), room: PUT[n] || placeAt(d.x, d.y), fine: !x && /^(ok|off)$/.test(r.lvl) } : null; },
    begin: (r) => { comeBack(); dayNo++; pulses = []; replay = r; body.classList.add('h3-replay'); clearTimeout(speak.t); tagBox.classList.add('quiet'); nowBtn.hidden = weekBtn.hidden = playBtn.hidden = decorBtn.hidden = walkBtn.hidden = true; dayBar.hidden = false; return dayBar; },
    aim: (id, ms, spot) => { aim = id; near = spot || null; sayHead(); names(); go(ms); },
    end: () => { aim = near = null; replay = null; known = null; body.classList.remove('h3-replay'); dayBar.hidden = true; dayBar.setAttribute('aria-label', 'Play the day'); orb.style.right = orb.style.top = ''; paintSky.was = ''; touched = performance.now(); drawn = ''; speak(); update(); } };
  window.hccHouse = { now: () => round && { k: round.k, at: round.at, aim }, past, update, walk: WK, day: openDay, week: openWeek, dayAt: (m) => { run(false); seek(replay.a + m * 6e4); }, replay: () => replay && { back: replay.back, t: replay.t, on: replay.on, none: !!replay.none, words: replay.words, ev: (replay.ev || []).length, gaps: (replay.gaps || []).length, day: hour(replay.t), week: replay.week && replay.week.map((d) => d.state), done: !!replay.done }, open: openRoom, view: setView, look: showOnly, car: () => (carHere() ? [7.4, -20] : null), mower: () => (lotOn() && yard && yard.route && yard.meter != null ? Object.assign({ meter: yard.meter, heard: yard.heard, say: yard.say }, mowerAt(mowClock())) : null),   // both for plan-touch.js: there only with a real reading behind them
    frames: 0, place: placeAt, inPlace: (id) => inPlace(id).map((d) => d.n), rooms: () => ORDER.slice(), at: (x, y, z) => { const p = spot(mat, x, y, z); return [(p[0] + 1) / 2 * W, (1 - p[1]) / 2 * H]; },
    rideAt: (s) => onWay(s), feet: () => feet.map((q) => q.slice()), cage: () => CAGE && CAGE.slice(),
    slowly: (v, s) => { crawl = !!v; if (s !== undefined) slowed = !!s; slow = []; },   // for the tests: behave as on a slow machine, or as on a fast one
    measure: () => { if (free && W) tags(); },
    free: () => free && { first: free[0], last: free[1], right: free[2], over: free[3], look, plain: tagBox.classList.contains('quiet') },
    state: () => ({ stand: stand && { i: stand.i, held: !!stand.held, aim }, key: drawn, gray: grayed.slice(), soft: patient, fines, quicks, coarse, pick, look, swing: Object.assign({}, swing), lit, beats, crawl, slowed, lot: lotK(), pulses: pulses.map((p) => p.n), strong, off, dots: tagBox.classList.contains('quiet'), weather: weather(), moving: gliding, wet: wet().map((d) => d.n), day: sky().d, yaw, zoom, air: blowing(), notes: sung, puffs, sharp, shade: { drawn: shades, now: shadeNow }, gusts: streaks, clock: hands && Object.assign({ ticks }, hands), screens: tvs.map((x, i) => awakeTv(i)).concat(Object.keys(PCS).filter((n) => byNo(+n) && answers(n)).map(Number)), sharky, burner: burning() && (!look || look === 'heat'), peek: peek && { k: peek.k, say: peek.say }, visits, yard: { on: lotOn(), striped, cells: yard ? yard.cells.length : 0, legs: yard && yard.route ? yard.route.legs.length : 0, say: yard ? yard.say : '', at: yard && yard.route ? mowerAt(mowClock()) : null, car: carHere(), storm: stormSay(), flash: bolt }, sunIn: sunIn.map((r) => r.room), life: { flutter, turns, shade: shadeOf, moon: moonK, windows: shining, station: heardStation() }, show: { tree: dressed('tree'), fire: dressed('fire') } }), light: (x, z) => { const i = (Math.floor((z - LZ) * Q) * GW + Math.floor((x - LX) * Q)) * 4; return [light[i], light[i + 1], light[i + 2]]; } };
  /* The words above the house can come after the house itself (a notice, a font). Then it is placed once more, once per new height: placing it never
     changes that height, so this cannot go round in circles. */
  let headH = 0;
  if (window.ResizeObserver) new ResizeObserver(() => headFit()).observe(head);
  hold(); setTimeout(() => { try { setup(); corners(); built = true; if (showing()) { view = null; drawn = ''; update(); } } catch (e) { if (gl.isContextLost()) gone1(); else broke(e); } }, 20);   // one moment later, so the line is on the screen first
  showOnly(''); tock();
  // In the app the model comes first. The page on its own is where the plan is edited and printed: that stays the blueprint.
  let first = body.classList.contains('embedded') ? 'house' : 'blueprint'; try { first = localStorage.getItem(KEY) || first; } catch (_) {}
  if (/[?&]screen=1/.test(location.search)) setTimeout(startStand, 60);
  if (first === 'house' || /[?&]screen=1/.test(location.search)) setView('house'); else { btn.house.setAttribute('aria-pressed', 'false'); btn.blueprint.setAttribute('aria-pressed', 'true'); }
})();
