/* WALK INSIDE (2026-12-25). The model of plan-3d.js, seen from inside at eye height: swipe to look around, tap a doorway to
   go through it, tap a lamp, a door or the thermostat for what it reports. "Show me around" walks through every room.

   Rules it keeps, the same as the model's:
   - Only what is known. The lights, the televisions, the warm air, the doors and the weather at the windows come from the
     same live readings. The ceiling fans are wired apart and report nothing, so they stand still.
   - No calls of its own and nothing is switched by walking or looking. A lamp has the switch it already had in the list.
   - The model is cut off 4.5 ft above the floor. In here the upper part of the walls, the ceilings and the
     kitchen cabinets are added, from Jeff's photos; the 8 ft ceiling is the house plan's own figure, the raised parts are by eye.
   - It moves only while somebody walks or looks, and while something in the house moves. */
window.hccWalk = function (K) {
  'use strict';
  const P = K.P, make = K.make, EYE = 5.3, UP = 8, H = P.H;

  /* ---------- 1. The parts of the house you only see from inside ---------- */
  // Raised ceilings: the tray in the living room (two steps) and the sloped one in the master bedroom.
  const TRAY = [33.4, 18.4, 40.8, 26], IN = .85, HIP = [17, .3, 32.6, 10.7], FLAT = [20.6, 3, 29.2, 8];
  function ceiling(x, z) {
    if (x > TRAY[0] && x < TRAY[2] && z > TRAY[1] && z < TRAY[3]) return x > TRAY[0] + IN && x < TRAY[2] - IN && z > TRAY[1] + IN && z < TRAY[3] - IN ? 9.1 : 8.55;
    if (x > HIP[0] && x < HIP[2] && z > HIP[1] && z < HIP[3]) return UP + 1.6 * Math.min(1, (x - HIP[0]) / (FLAT[0] - HIP[0]), (HIP[2] - x) / (HIP[2] - FLAT[2]), (z - HIP[1]) / (FLAT[1] - HIP[1]), (HIP[3] - z) / (HIP[3] - FLAT[3]));
    return UP;
  }
  // Drawn before the walls are raised to their real height: whatever ends at the cut goes on up to the ceiling.
  function upper(T) {
    const top = T + 1.2; K.walls().forEach((w) => K.wall(w, T - .03, top)); K.outer().forEach((w) => K.wall(w, T - .03, top, { t: .25, out: K.outward(w) }));
    K.gaps.concat(K.big).forEach((g) => { K.wall(g, T, top, { t: .3 }); const e = [g.a - .1, g.b + .1]; g.v ? K.box(g.c - .33, T - .07, e[0], g.c + .33, T + .1, e[1], '#f6f3ec') : K.box(e[0], T - .07, g.c - .33, e[1], T + .1, g.c + .33, '#f6f3ec'); });
    P.windows.map((q) => K.seg(q.seg)).forEach((w) => (w.v ? K.box(w.c - .27, T - .07, w.a - .02, w.c + .27, T + .04, w.b + .02, '#f6f3ec') : K.box(w.a - .02, T - .07, w.c - .27, w.b + .02, T + .04, w.c + .27, '#f6f3ec')));   // the head of a window: the brick behind it showed as a red line
    const F = K.room('fp').rect; K.rbox(F, T, top, '#bdb498');
  }
  // The eaves stand out past the walls. The plain attic above them is never seen: it keeps the sun from creeping in where a wall meets the ceiling.
  const eaves = () => K.outer().forEach((w) => { const out = (d) => K.outward(w)(w.v ? [d, 0] : [0, d]), d = out(1) ? 1 : out(-1) ? -1 : 0, a = d > 0 ? w.c : w.c - 1.4, b = d > 0 ? w.c + 1.4 : w.c, on = (u) => (w.v ? K.within(w.c - d * .3, u, P.outline) : K.within(u, w.c - d * .3, P.outline)), A = w.a - (on(w.a - .3) ? 0 : .3), B = w.b + (on(w.b + .3) ? 0 : .3); if (d) w.v ? K.box(a, 7.9, A, b, 8.3, B, '#e9e6de') : K.box(A, 7.9, a, B, 8.3, b, '#e9e6de'); if (d) w.v ? K.box(w.c - .2, 8.3, w.a - .2, w.c + .2, 10.2, w.b + .2, '#e9e6de') : K.box(w.a - .2, 8.3, w.c - .2, w.b + .2, 10.2, w.c + .2, '#e9e6de'); });
  // Drawn after it, in real feet.
  function over() {
    eaves(); const C = K.rgb('#f3efe6'), side = K.rgb('#e6dfcf'), q = K.quad, D = [0, -1, 0], xs = [], zs = [], put = (a, v) => { if (a.indexOf(v) < 0) a.push(v); };
    P.outline.forEach((p) => { put(xs, p[0]); put(zs, p[1]); }); [TRAY, HIP].forEach((r) => { put(xs, r[0]); put(xs, r[2]); put(zs, r[1]); put(zs, r[3]); }); [xs, zs].forEach((a) => a.sort((m, n) => m - n));
    const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2; if (K.within(x, z, P.outline)) q([xs[i], 10.2, zs[j]], [xs[i + 1], 10.2, zs[j]], [xs[i + 1], 10.2, zs[j + 1]], [xs[i], 10.2, zs[j + 1]], [0, 1, 0], C, 0); if (K.within(x, z, P.outline) && !inR(TRAY, x, z) && !inR(HIP, x, z)) q([xs[i], UP, zs[j]], [xs[i + 1], UP, zs[j]], [xs[i + 1], UP, zs[j + 1]], [xs[i], UP, zs[j + 1]], D, C, 0); }
    const rise = (r, a, b) => { q([r[0], a, r[1]], [r[2], a, r[1]], [r[2], b, r[1]], [r[0], b, r[1]], [0, 0, 1], side, 0); q([r[0], a, r[3]], [r[2], a, r[3]], [r[2], b, r[3]], [r[0], b, r[3]], [0, 0, -1], side, 0); q([r[0], a, r[1]], [r[0], a, r[3]], [r[0], b, r[3]], [r[0], b, r[1]], [1, 0, 0], side, 0); q([r[2], a, r[1]], [r[2], a, r[3]], [r[2], b, r[3]], [r[2], b, r[1]], [-1, 0, 0], side, 0); };
    const n = [TRAY[0] + IN, TRAY[1] + IN, TRAY[2] - IN, TRAY[3] - IN], lid = (r, y) => q([r[0], y, r[1]], [r[2], y, r[1]], [r[2], y, r[3]], [r[0], y, r[3]], D, C, 0);
    rise(TRAY, UP, 8.55); rise(n, 8.55, 9.1); lid(n, 9.1); lid([TRAY[0], TRAY[1], TRAY[2], n[1]], 8.55); lid([TRAY[0], n[3], TRAY[2], TRAY[3]], 8.55); lid([TRAY[0], n[1], n[0], n[3]], 8.55); lid([n[2], n[1], TRAY[2], n[3]], 8.55);
    { const a = HIP, b = FLAT, y = UP + 1.6, col = K.rgb('#cdb98f'); q([a[0], UP, a[1]], [a[2], UP, a[1]], [b[2], y, b[1]], [b[0], y, b[1]], [0, -.8, .6], col, 0); q([a[0], UP, a[3]], [a[2], UP, a[3]], [b[2], y, b[3]], [b[0], y, b[3]], [0, -.8, -.6], col, 0); q([a[0], UP, a[1]], [a[0], UP, a[3]], [b[0], y, b[3]], [b[0], y, b[1]], [.4, -.92, 0], col, 0); q([a[2], UP, a[1]], [a[2], UP, a[3]], [b[2], y, b[3]], [b[2], y, b[1]], [-.4, -.92, 0], col, 0); lid(b, y); }
    // The ceiling fans, five dark blades and a glass bowl. The garage has none.
    P.fixtures.filter((f) => f.kind === 'fan' && K.placeAt(f.at[0], f.at[1]) !== 'garage').forEach((f) => { const x = f.at[0], z = f.at[1], t = ceiling(x, z), W = '#2b1c14'; K.cone(x, z, .28, .34, t - .16, t, W); K.cone(x, z, .06, .06, t - .8, t - .1, W); K.cone(x, z, .42, .3, t - 1.12, t - .74, W, 15);
      for (let i = 0; i < 5; i++) K.set(x, z, i * 1.2566 + .3, () => { K.box(.35, t - .98, -.06, .75, t - .94, .06, '#1c1512'); K.box(.7, t - .99, -.27, 2.5, t - .94, .27, '#4a2e1c', 1); }); K.ringOf([[.08, .08, t - 1.5, -.9], [.34, .34, t - 1.36, -.5], [.42, .42, t - 1.14, 0]], x, z, 16, K.rgb('#d9bf86'), 0); });
    // The kitchen above the counter: white cabinets beside the window and the microwave over the range.
    { const by = (k, t) => P.fixtures.find((f) => f.kind === k && t.test(f.label || '')), r = by('appliance', /range/).rect, f = by('appliance', /fridge/).rect, zb = P.ED + P.KJ - .25, A = '#f1f0ec', B = '#fbfaf6', w = P.windows.map((q) => K.seg(q.seg)).find((s) => !s.v && s.c > 33);
      K.cabinet([r[0], r[1] - .1, 1.15, r[3] + .1], 6.1, 7.4, 'e', 2, 1, A, B, { panel: true }); K.box(r[0], 4.7, r[1], r[0] + 1.3, 6.05, r[1] + r[3], '#a9adaf', 15); K.box(r[0] + 1.3, 4.8, r[1] + .1, r[0] + 1.34, 5.95, r[1] + r[3] - .7, '#14181b', 12); K.box(r[0] + 1.34, 4.85, r[1] + r[3] - .66, r[0] + 1.42, 5.9, r[1] + r[3] - .58, '#d5d8d9', 15);
      K.cabinet([f[0], f[1], 1.15, f[3]], 6.6, 7.4, 'e', 2, 1, A, B, { panel: true });   // over the refrigerator
      if (w) { K.cabinet([r[0], r[1] + r[3] + .05, 1.15, zb - r[1] - r[3] - .1], 4.7, 7.4, 'e', 2, 1, A, B, { panel: true }); K.cabinet([w.b + .35, zb - 1.15, H(7.5) - w.b - .35, 1.15], 4.7, 7.4, 'n', 2, 1, A, B, { panel: true }); } }
  }
  // The recessed lamps, lit as the house reports them. The office cans have no smart switch, so they are only drawn.
  const cans = () => K.once(Object.keys(P.cans).map((n) => { const e = K.CANS[n] && K.st(K.CANS[n]); return e ? e.state + (e.attributes || {}).brightness : ''; }).join(), hang);   // worked out again only when a lamp changes, not for every picture
  function hang() {
    Object.keys(P.cans).forEach((n) => { const id = K.CANS[n], on = id && K.isOn(id), e = on && K.st(id), a = (e && e.attributes) || {}, b = a.brightness != null ? .8 + .2 * a.brightness / 255 : 1, c = on ? '#' + [255, 240, 205].map((v) => Math.round(v * b).toString(16).padStart(2, '0')).join('') : '#d9d5ca';
      P.cans[n].forEach((p) => { const y = ceiling(p[0], p[1]), col = K.rgb(c), rim = K.rgb('#fbfaf6'); [[.36, .012, rim, 0], [.27, .024, col, on ? 8 : 0]].forEach((r) => { for (let i = 0; i < 14; i++) { const s = i / 14 * 6.2832, t = (i + 1) / 14 * 6.2832, at = (m) => [p[0] + r[0] * Math.cos(m), y - r[1], p[1] + r[0] * Math.sin(m)]; K.quad([p[0], y - r[1], p[1]], at(s), at(t), [p[0], y - r[1], p[1]], [0, -1, 0], r[2], r[3]); } }); }); });
  }

  /* ---------- 2. The rooms as places to stand, and the ways between them ----------
     at: where you stand. see: what you look at, one after the other (x, z, and how high). */
  const SPOT = {
    foyer: { at: [37.1, 8.2], see: [[37.1, 14, 4.6], [39.3, 7, 4]] },
    hall: { at: [38.4, 13], see: [[41.5, 11.2, 4.8], [48, 13, 4.8]] },
    living: { at: [32.6, 16.9], see: [[42.8, 18.8, 4.6], [41, 28.5, 4.8]] },
    kitchen: { at: [22.7, 25.4], see: [[17.6, 33.2, 4.4], [28.6, 26.4, 3.6]] },
    laundry: { at: [22.55, 25.1], see: [[22.5, 19.4, 3.9]] },
    garage: { at: [9.6, 18.6], see: [[4.6, 26.2, 3.2], [6.4, 8.6, 4]] },
    office: { at: [47.9, 17.9], see: [[48.9, 27, 4], [53, 21.5, 3.6]] },
    gbath: { at: [50.9, 11.3], see: [[52.2, 5, 2.9], [53.7, 13, 3.4]] },
    guest: { at: [42.2, 9.1], see: [[47.6, 4.6, 3.2], [44.8, .4, 4.8]] },
    master: { at: [28.6, 8.6], see: [[18, 5, 3.4], [33.9, 5, 4.4]] },
    mbath: { at: [27.9, 11.7], see: [[27.4, 15.8, 3.9], [24.6, 17, 3.6], [23.2, 11.2, 3.5]] }
  };
  // from, to, the points between, and which of them is the doorway you tap
  const WAYS = [
    ['foyer', 'hall', [[37.1, 11]], 0], ['hall', 'living', [[36.8, 13.4], [35.4, 15]], 1],
    ['living', 'kitchen', [[34.9, 18.6], [35, 26.2], [33.6, 27.9], [29.83, 28.05], [26.6, 28.1], [24.6, 27.9], [23.3, 26.8]], 3],
    ['kitchen', 'laundry', [[22.6, 24.9]], -1], ['kitchen', 'garage', [[21, 24.2], [18, 23.6], [14.83, 23.6], [13.2, 23.2]], 2],
    ['hall', 'office', [[45.6, 13], [47.1, 13.4], [47.13, 15], [47.13, 17]], 2], ['hall', 'gbath', [[47, 13.2], [50, 13.4], [51.3, 12.8]], 1], ['hall', 'guest', [[47.4, 13.1], [48.9, 12.4], [48.9, 11], [48.4, 9.8]], 2],
    ['foyer', 'master', [[36.2, 9.8], [34.5, 9.8], [32.4, 9.7]], 1], ['master', 'mbath', [[28.1, 11], [28, 12]], 0]
  ];
  const TOUR = ['foyer', 'hall', 'living', 'kitchen', 'laundry', 'garage', 'office', 'gbath', 'guest', 'master', 'mbath'], WHERE = { laundry: 'Pantry and laundry' };
  const link = (a, b) => { const w = WAYS.find((q) => (q[0] === a && q[1] === b) || (q[1] === a && q[0] === b)); return w && { pts: w[0] === a ? w[2] : w[2].slice().reverse(), door: w[3] < 0 ? SPOT.laundry.see[0].slice(0, 2).map((v, i) => (i ? 22 : v)) : w[2][w[3]] }; };
  const next = (a) => WAYS.filter((w) => w[0] === a || w[1] === a).map((w) => (w[0] === a ? w[1] : w[0]));
  function route(a, b) { const from = { [a]: null }, q = [a]; while (q.length) { const c = q.shift(); if (c === b) break; next(c).forEach((n) => { if (!(n in from)) { from[n] = c; q.push(n); } }); } const out = [b]; while (from[out[0]]) out.unshift(from[out[0]]); return out; }
  // The way from one place to another as a line without corners.
  function line(rooms, start) {
    let p = [start || SPOT[rooms[0]].at]; for (let i = 1; i < rooms.length; i++) { p = p.concat(link(rooms[i - 1], rooms[i]).pts); if (i === rooms.length - 1) p.push(SPOT[rooms[i]].at); else if (rooms[i] === 'hall' || rooms[i] === 'foyer') p.push(rooms[i] === 'hall' ? [p[p.length - 1][0] > 42 ? 41 : 38.4, 13] : [37, 9.6]); }
    for (let k = 0; k < 3; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (i) o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25]); if (i < p.length - 2) o.push([a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); p = o; }
    const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, at, len: at[at.length - 1] };
  }
  const along = (l, s) => { s = Math.max(0, Math.min(l.len, s)); let i = 1; while (i < l.at.length - 1 && l.at[i] < s) i++; const k = (s - l.at[i - 1]) / ((l.at[i] - l.at[i - 1]) || 1), a = l.p[i - 1], b = l.p[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };

  /* ---------- 3. Standing, looking, walking ---------- */
  const me = { x: 0, z: 0, yaw: 0, pitch: 0, room: null }; let way = null, look = null, tour = null, pantry = 0, raf = 0, was = 0, want = null, card = null, hand = null, glide = null, sum = 0, n = 0;
  const angle = (x, z) => Math.atan2(-(x - me.x), -(z - me.z)), turnTo = (a, b) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return d; };
  const aim = (s) => ({ yaw: angle(s[0], s[1]), pitch: Math.atan2(EYE - s[2], Math.hypot(s[0] - me.x, s[1] - me.z)) }), calm = K.still;
  const view = () => { const W = K.size()[0], h = K.size()[1], f = W < h * .8 ? .5 : W > h * 1.3 ? .47 : .53; return { eye: [me.x, EYE, me.z], yaw: me.yaw, pitch: me.pitch, f, x: me.x, z: me.z, dist: 14, ox: 0, oy: 0 }; };
  function go(id) {   // walk to a room, through whatever lies between
    if (!SPOT[id] || way) { want = SPOT[id] ? id : want; return; } if (id === me.room) return; shut();
    if (calm()) { put(id); return; }   // no movement wanted: you are there at once
    const rooms = route(me.room, id), l = line(rooms, [me.x, me.z]); way = { l, s: 0, v: 0, id, t: 0 }; look = null; glide = null; say(); run();
  }
  function put(id) { me.room = id; me.x = SPOT[id].at[0]; me.z = SPOT[id].at[1]; Object.assign(me, aim(SPOT[id].see[0])); pantry = id === 'laundry' ? 1 : 0; say(); K.draw(); }
  function run() { if (!raf) { was = performance.now(); raf = requestAnimationFrame(tick); } }   // from standing still; while it moves, tick() keeps the clock itself, or the time a picture takes to draw would be lost
  const moving = () => !!(way || look || tour || glide || (pantry > 0 && pantry < 1));
  function tick(ms) {
    raf = 0; if (!me.room || !K.showing()) return; const gap = ms - was, dt = Math.min(.3, gap / 1000); was = ms; if (gap < 500) { sum += gap; n++; }
    const steer = (a, k) => { const e = 1 - Math.exp(-dt * k); me.yaw += turnTo(me.yaw, a.yaw) * e; me.pitch += (a.pitch - me.pitch) * e; };
    if (way) {
      const w = way, V = tour ? 8 : 7; w.t += dt; const h = along(w.l, w.s + 4.5), off = Math.abs(turnTo(me.yaw, angle(h[0], h[1]))); w.v = Math.min(V * Math.max(.18, 1 - off * .9), w.v + dt * 9, .5 + (w.l.len - w.s) * 2.2); w.s = Math.min(w.l.len, w.s + w.v * dt); const p = along(w.l, w.s), f = along(w.l, w.s + 4.5); me.x = p[0]; me.z = p[1];
      const end = SPOT[w.id].see[0], left = w.l.len - w.s; steer(left < 3 ? aim(end) : { yaw: angle(f[0], f[1]), pitch: .06 }, 5.5); const r = left < 3 ? w.id : K.placeAt(me.x, me.z); if (SPOT[r] && r !== me.room && (left > 2 || r === w.id)) { me.room = r; say(); }
      if (left < .04) { me.room = w.id; way = null; look = { i: 0, t: 0 }; say(); }
    } else if (look) {   // arrived: a slow look around
      const see = SPOT[me.room].see, hold = tour ? (see.length > 1 ? 1.35 : 1.3) : 1.2; look.t += dt; steer(aim(see[look.i]), tour ? 2.4 : 3.4);
      if (look.t > hold) { look.t = 0; if (tour && look.i < see.length - 1) look.i++; else { look = null; if (tour) { const id = TOUR[++tour.i]; if (id) go(id); else endTour(true); } else if (want) { const id = want; want = null; go(id); } } }
    } else if (glide) { me.yaw += glide.v * dt; glide.v *= Math.exp(-dt * 4); if (Math.abs(glide.v) < .03) glide = null; }
    const pt = me.room === 'laundry' || (way && way.id === 'laundry') ? 1 : 0; if (pantry !== pt) pantry = pt > pantry ? Math.min(1, pantry + dt * 1.6) : Math.max(0, pantry - dt * 1.6);
    K.draw(); if (moving()) { if (!raf) raf = requestAnimationFrame(tick); } else if (K.beat) K.beat();
  }
  function start(id) { if (!me.room) { put(SPOT[id] ? id : 'foyer'); K.on(true); } else if (id) go(id); say(); K.draw(); run(); }
  function leave(up) { const at = up === true ? [me.x, me.z] : null; tour = way = look = glide = want = null; shut(); me.room = null; box.hidden = true; K.on(false, at); }   // up: the end of the tour, the view rises out of the last room to the whole house
  function around() {   // "Show me around": every room by itself, about a minute
    if (tour) return endTour(false); shut(); want = null; if (!me.room) start('foyer'); if (calm()) { steps(); return; }
    tour = { i: 0, t0: performance.now() }; if (me.room !== TOUR[0] || way) { way = null; put(TOUR[0]); } look = { i: 0, t: -.6 }; say(); run();
  }
  function steps() { tour = { i: 0, slow: true }; (function one() { if (!tour || !tour.slow) return; put(TOUR[tour.i]); setTimeout(() => { if (!tour || !tour.slow) return; if (++tour.i < TOUR.length) one(); else endTour(true); }, 5000); })(); }   // reduced motion: from room to room without the walk
  function endTour(done) { const t = tour; tour = null; if (done && t && t.t0) me.took = Math.round((performance.now() - t.t0) / 1000); if (done && !calm()) return leave(true); say(); run(); }

  /* ---------- 4. Hands ---------- */
  const down = (e) => { if (tour) endTour(false); look = null; glide = null; hand = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: me.yaw, pitch: me.pitch, t: performance.now(), v: 0, lx: e.clientX, moved: false }; };
  const drag = (e) => { if (!hand || hand.id !== e.pointerId || way) return; const s = K.size(), f = view().f, m = Math.min(s[0], s[1]), k = 2 * Math.tan(f) / m, dx = e.clientX - hand.x, dy = e.clientY - hand.y; if (!hand.moved && Math.hypot(dx, dy) < 6) return; hand.moved = true; const now = performance.now(); hand.v = .6 * hand.v + .4 * (e.clientX - hand.lx) * k * 1.25 / Math.max(.008, (now - hand.t) / 1000); hand.lx = e.clientX; hand.t = now;
    me.yaw = hand.yaw + dx * k * 1.25; me.pitch = Math.max(-1, Math.min(1.1, hand.pitch - dy * k)); K.later(); };
  const lift = (e) => { const h = hand; hand = null; if (!h) return; if (!h.moved) { if (card) shut(); return; } if (!calm() && performance.now() - h.t < 60 && Math.abs(h.v) > .3) { glide = { v: Math.max(-3, Math.min(3, h.v)) }; run(); } };
  document.addEventListener('keydown', (e) => { if (!me.room || !K.showing() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const d = { ArrowLeft: .35, ArrowRight: -.35 }[e.key]; if (d) { if (tour) endTour(false); look = null; me.yaw += d; K.later(); e.preventDefault(); } else if (e.key === 'Escape') { if (card) shut(); else leave(); } });

  /* ---------- 5. Words: the room, the doorways, the things that report ---------- */
  const box = make('div', 'h3-walk', K.stage), signs = make('div', 'h3-signs', box), info = make('section', 'h3-info', box), bar = make('div', 'h3-wbar', box), show = make('button', 'h3-tour', bar, 'Show me around'), out = make('button', 'h3-out', bar, 'Whole house'); box.hidden = info.hidden = true; show.type = out.type = 'button'; show.onclick = around; out.onclick = leave; info.setAttribute('role', 'status');
  const HIGH = { LEA: .5, CON: 6.3, LIT: 4.2, PLG: 3.4, HVA: 4.9, MED: 5, OTH: 3, APP: 3.3 }, AT = { 23: 5.9, 54: 4, 83: 5.1, 24: 4.6, 79: 7.1, 80: 2.4, 93: 7.4, 41: 7 }, name = (id) => WHERE[id] || K.NAMES[id];
  let doors = [], things = [], key = '';
  const lampOf = (d) => K.CANS[d.n] || K.LAMPS[d.n];
  function facts(id) {   // what this room reports, in a few words
    const d = K.inPlace(id), o = [], L = d.map(lampOf).filter(Boolean), on = L.filter(K.isOn), mute = L.filter((e) => K.dead(K.st(e)));
    if (!K.S()) return ''; if (id === 'hall' || id === 'living' || id === 'foyer') { const r = K.running(); if (r && id !== 'foyer') o.push(r.split(' · ')[0]); } if (id === 'master') { const t = K.bedTemp(); if (t) o.push(t); }
    if (L.length) o.push(on.length ? (L.length > 1 ? on.length + ' of ' + L.length + ' lights on' : 'Lights on') : mute.length ? 'Lights not answering' : 'Lights off');
    [['foyer', 'front', 'Front door'], ['living', 'deck', 'Deck door'], ['garage', 'man', 'Side door']].forEach((q) => { if (q[0] === id) { const v = K.doorNow(q[1]); o.push(q[2] + (v === null ? ' not answering' : v ? ' open' : ' closed')); } }); if (id === 'garage') { const g = K.garageNow(); o.push('Garage door ' + (g === null ? 'not answering' : g === .5 ? 'moving' : g ? 'open' : 'closed')); }
    const W = d.filter((q) => q.cat === 'LEA').map((q) => K.res(q.n)); if (W.length) o.push(W.some((r) => r && r.lvl === 'alarm') ? 'Water on the floor' : W.some((r) => !r || !/^(ok|warn)$/.test(r.lvl)) ? 'Leak sensor not answering' : 'No water on the floor');
    return o.join(' · ');
  }
  function sayHead(head) { head.textContent = ''; make('p', 'h3-now', head, name(me.room)); const f = facts(me.room); if (f) make('p', 'h3-run', head, f); const L = window.hccLive; if (L && L.active && !L.active()) make('p', 'h3-need', head, 'An example, not live readings. Log in to see your house.'); }
  function say() {   // new room or new readings: the doorways and the things of this room
    if (!me.room) return; box.hidden = false; show.textContent = tour ? 'Stop' : 'Show me around'; box.classList.toggle('tour', !!tour); K.head(); const id = way ? null : me.room, k = JSON.stringify([id, tour ? 1 : 0, id && K.inPlace(id).map((d) => { const r = K.res(d.n); return r && r.lvl; })]); if (card) fill(); if (k === key) return; key = k; signs.textContent = ''; doors = []; things = []; if (!id || tour) return;
    next(id).forEach((to) => { const l = link(id, to), b = make('button', 'h3-door', signs, name(to)); b.type = 'button'; b.dataset.to = to; b.onclick = () => go(to); doors.push({ b, at: [l.door[0], 6.3, l.door[1]] }); });
    K.inPlace(id).forEach((d) => { const r = K.res(d.n); if (d.cat === 'CAM' || !r || !r.lvl) return; const b = make('button', 'h3-dot lv-' + r.lvl + (lampOf(d) && K.isOn(lampOf(d)) ? ' lit' : ''), signs); b.type = 'button'; b.setAttribute('aria-label', K.short(d) + ', ' + K.plain(d, r)); b.onclick = () => { card = d; fill(); }; b.dataset.n = d.n; things.push({ b, d, at: [d.x, AT[d.n] || HIGH[d.cat] || 3.5, d.y], bad: K.BAD[r.lvl] }); });
  }
  function shut() { card = null; info.hidden = true; }
  function fill() {   // one thing: its name, what it says, and the switch it already has
    const d = card, r = K.res(d.n) || { lvl: 'down', lines: [] }, id = lampOf(d), app = K.app(); info.textContent = ''; info.hidden = false; info.className = 'h3-info lv-' + r.lvl; make('b', '', info, K.full(d)); make('p', '', info, K.plain(d, r).replace(/^[a-z]/, (c) => c.toUpperCase()));
    const g = make('div', 'h3-iact', info), q = K.asked()[d.n]; if (id && app && app.haSend && !K.dead(K.st(id))) { const b = make('button', 'h3-flip', g, q && q.want != null ? 'Switching…' : K.isOn(id) ? 'Turn off' : 'Turn on'); b.type = 'button'; b.disabled = !!(q && q.want != null); b.onclick = () => K.flip(app, d.n, id); } if (q && q.no != null) make('p', 'h3-no', info, 'The house did not confirm it. Look before you press again.');
    const x = make('button', 'h3-ix', g, 'Close'); x.type = 'button'; x.onclick = shut;
  }
  // Is there a wall between you and the thing?
  const seen = (a) => !K.walls().concat(K.outer()).some((w) => { const p = w.v ? me.x : me.z, q = w.v ? a[0] : a[2], u = w.v ? me.z : me.x, v = w.v ? a[2] : a[0], t = (w.c - p) / ((q - p) || 1e-6); if (t <= 0 || t >= 1 || Math.abs(q - w.c) < .45) return false; const m = u + (v - u) * t; return m > w.a && m < w.b; });
  function tags() {   // every sign stands on its thing; behind you or behind another sign, it is not shown
    if (!me.room) return; const s = K.size(), edge = [0, 0], taken = [], top = K.headH() + 6, low = s[1] - bar.offsetHeight - (info.hidden ? 0 : info.offsetHeight + 8) - 10;
    doors.concat(things.slice().sort((a, b) => (b.bad ? 1 : 0) - (a.bad ? 1 : 0))).forEach((q) => { if (!q.w) { q.b.hidden = false; q.w = q.b.offsetWidth / 2; q.h = q.b.offsetHeight / 2; } const p = K.project(q.at), door = !q.d; let x = p && (p[0] + 1) / 2 * s[0], y = p && (1 - p[1]) / 2 * s[1];
      let ok = !!p && x > -30 && x < s[0] + 30 && (door || seen(q.at)); if (!ok && door) { const l = turnTo(me.yaw, angle(q.at[0], q.at[2])) > 0 ? 0 : 1; x = l ? s[0] : 0; y = s[1] * .62 + edge[l]++ * 50; ok = true; } if (door) q.b.dataset.side = p && x > 0 && x < s[0] ? '' : x ? 'r' : 'l'; if (ok) { x = Math.max(q.w + 6, Math.min(s[0] - q.w - 6, x)); y = Math.max(top + q.h, Math.min(low - q.h, y)); const b = [x - q.w, y - q.h, x + q.w, y + q.h], hit = (o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; if (door) { let i = 0; while (taken.some(hit) && i++ < 4) { b[1] -= q.h * 2 + 4; b[3] -= q.h * 2 + 4; y -= q.h * 2 + 4; } } ok = !taken.some(hit); if (ok) taken.push(b); }
      q.b.hidden = !ok; if (ok) q.b.style.transform = 'translate(' + (x - q.w).toFixed(1) + 'px,' + (y - q.h).toFixed(1) + 'px)'; });
  }
  return { again: run, upper, over, cans, on: () => !!me.room, view, start, leave, around, go, down, drag, lift, say, sayHead, tags, moving, pantry: () => pantry, touring: () => !!tour, TOUR, line, route, solid: () => K.walls().concat(K.outer()),
    state: () => ({ room: me.room, x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch, moving: moving(), tour: tour ? tour.i : -1, took: me.took || 0, card: card && card.n, doors: doors.filter((q) => !q.b.hidden).map((q) => q.b.dataset.to), things: things.filter((q) => !q.b.hidden).map((q) => q.d.n), rate: n ? Math.round(1000 * n / sum) : 0 }) };
};
