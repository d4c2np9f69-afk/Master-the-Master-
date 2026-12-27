/* TOUCH THE HOUSE (2026-12-26). Every lamp, door, meter and machine that the app knows live carries a round mark in the 3D house.
   Tap it, click it, or Tab to it and press Enter: it glows and its card is there at once, with the state in one big word or number,
   its history (the app's own fpStory, or a strip of 24 hours for what is only on or off) and the one switch the app has for it.
   Every switch runs the app's own function (lightToggle, garageToggle, vacDo, clockToggle, tstatBump). The thermostat's mode is not
   here. The mower has a mark only while the yard is looked at and its meter has a reading.
   Cameras and watering have no mark, on purpose. Only inside the app, and only when somebody is logged in. */
(function () {
  const app = () => { try { return window.parent !== window && window.parent.sheetOpen && window.parent.fpStory ? window.parent : null; } catch (e) { return null; } };
  if (!app() || !window.PLAN) return;
  const P = window.PLAN, DOC = window.parent.document, LAMP = ['bulb', 3.4], DOOR = ['door', 3];
  // n: number on the plan. k: icon and height. on: the entity behind the state. now, load: what fills the app's own card, for its switch: from the states the house has, or by asking.
  // fs: the app's history chart. line: no number to draw, so a strip of the last 24 hours; its bright part is the state named here.
  // Their order counts: where two marks are too close for a finger the first one stays. So first what moves and what has a switch, then the doors, then what is only read.
  const T = [
    { n: 'mower', k: ['mower', 13], name: 'Mower' },
    { n: 39, k: ['dial', 4.4], on: 'climate.hcc_thermostat', load: 'loadThermostat', fs: 'inside', name: 'Thermostat' },
    { n: 41, k: ['garage', 3], at: [7.3, 8], on: 'cover.garage_door', now: 'loadGarage', line: /^(open|opening|closing)$/, was: 'Open', name: 'Garage door' },
    { n: 23, k: ['fan', 3], on: 'switch.mini_smart_socket11_2_socket_1', now: 'loadGarage', line: /^on$/, was: 'On', name: 'Garage fan and ionizer' },
    { n: 18, k: LAMP, on: 'light.livingroom_cans', name: 'Living room lights' }, { n: 17, k: LAMP, on: 'light.kitchen_dining_room_cans', name: 'Kitchen lights' },
    { n: 16, k: LAMP, on: 'light.bedroom_cans', name: 'Bedroom lights' }, { n: 19, k: LAMP, on: 'switch.masterbath_cans', name: 'Master bath lights' },
    { n: 21, k: LAMP, on: 'switch.bed_lamp_socket_1', name: 'Bed lamp, left' }, { n: 22, k: LAMP, on: 'switch.smart_socket_2_socket_1', name: 'Bed lamp, right' },
    { n: 62, k: ['robot', .8], on: 'vacuum.sharky', now: 'loadVacuum', line: /^(cleaning|returning)$/, was: 'Out cleaning', name: 'Sharky' },
    { n: 79, k: ['clock', 5], on: 'input_boolean.grandfather_clock', line: /^on$/, was: 'On', name: 'Grandfather clock' },
    { n: 'car', k: ['car', 1.5], at: [7.4, -3], fs: 'range', r: 'week', name: 'Car, miles left in the tank' },
    { n: 25, k: DOOR, on: 'binary_sensor.front_door_contact', name: 'Front door' }, { n: 26, k: DOOR, on: 'binary_sensor.back_deck_door_contact', name: 'Deck door' }, { n: 27, k: DOOR, on: 'binary_sensor.garage_man_door_contact', name: 'Garage side door' },
    { n: 66, k: ['bolt', 4], fs: 'electric', name: 'Electricity used' }, { n: 65, k: ['flame', 1.5], fs: 'gas', name: 'Gas used' }, { n: 64, k: ['drop', .3], fs: 'water', name: 'Water used' },
    { n: 67, k: ['dial', 6], fs: 'temp', name: 'Outside' }
  ];
  T.forEach((t) => { if (t.k === LAMP || t.k === DOOR) { t.line = /^on$/; t.was = t.k === LAMP ? 'On' : 'Open'; } });
  // While only one kind of thing is shown, only its marks stand there.
  const VIEW = { lamps: (t) => t.k === LAMP, doors: (t) => t.k === DOOR || t.n === 41, water: (t) => t.n === 64, heat: (t) => t.n === 39 || t.n === 65 || t.n === 67, batteries: () => false };
  const ICON = { bulb: 'M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.6.6-.8 1.3-.8 2h-5.4c0-.7-.2-1.4-.8-2z', door: 'M6 21V3h12v18M4 21h16M14.5 12h.1', garage: 'M3 21V9l9-5 9 5v12M7 21v-9h10v9M7 15h10M7 18h10', dial: 'M10 14.5V5a2 2 0 1 1 4 0v9.500a4 4 0 1 1-4 0z',
    drop: 'M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z', flame: 'M12 3c1 4 5 5.500 5 11a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500 0 2 1 2.500 1.500 2.500C12 9 10.500 6 12 3z', bolt: 'M13 2 5 14h6l-1 8 8-12h-6z',
    fan: 'M10.2 12a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M12 10.2c-2-2.5-1.5-6.700 1.5-7 2.5 0 2.5 4-.3 7.200M13.6 12.900c3.200-.5 6.600 2 5.300 4.700-1.300 2.200-4.700.2-6-3.900M10.400 12.900c-1.200 3-5.100 4.700-6.800 2.200-1.200-2.200 2.300-4 6.600-3.200',
    car: 'M3 17v-4l2.500-6h13L21 13v4zM3 13h18M7 17v2M17 17v2', robot: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM8 9h8M12 14h.1', mower: 'M4 5h3l5 9M10 14h9a2 2 0 0 1 2 2v1H8M6.500 15.500a2.500 2.500 0 1 0 .01 0M18 17.500a1.700 1.700 0 1 0 .01 0', clock: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8v4l3 2' };
  const make = (tag, cls, to, text, d) => { const e = (d || document).createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (to) to.appendChild(e); return e; };
  const S = () => (window.hccLive && window.hccLive.states && window.hccLive.states()) || null, st = (id) => (S() || {})[id], dead = (e) => !e || /^(unavailable|unknown)$/.test(e.state);
  const plan = (n) => { const d = window.hccPlan && window.hccPlan.devices && window.hccPlan.devices[n]; return d && !d.removed && d.x != null ? d : d ? null : P.devices.find((x) => x.n === n); };
  const about = (t) => { const a = typeof t.n === 'number' && window.hccHouse.past.about(t.n); return { name: t.name, say: (a && a.say) || '' }; };
  const hide = (e, v) => { e.style.display = v ? 'none' : ''; };

  /* ---------- the marks ---------- */
  let box = null, names = null, told = 0, may = false, car = null, bw = 0, bh = 0; const pins = [];
  function build() {
    names = document.querySelector('.h3-tags'); const stage = names.parentNode; box = make('div', 'h3-pins'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Things in the house you can open');
    stage.insertBefore(box, stage.querySelector('.h3-tags').nextSibling);
    T.forEach((t) => { const b = make('button', 'h3-pin', box); b.type = 'button'; b.dataset.pin = t.n;
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[t.k[0]]); s.appendChild(p); b.appendChild(s);
      b.onclick = () => open(t, b); pins.push({ t, b }); });
    // The names of the rooms are moved with every new picture: when they move, the marks move too. So nothing runs while the house stands still.
    new MutationObserver(place).observe(document.querySelector('.h3-tags'), { subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    // The size comes from the browser when it changes, so no picture waits for the page to be measured. Out of view it is 0, and nothing is placed.
    const size = () => { bw = box.clientWidth; bh = box.clientHeight; place(); };
    if (window.ResizeObserver) new ResizeObserver((l) => { const r = l[l.length - 1].contentRect; bw = r.width; bh = r.height; place(); }).observe(box); else window.addEventListener('resize', () => setTimeout(size, 50));
    size();
  }
  let want = null;   // a mark that is not in the picture and is asked for all the same: it gets the first pick
  function place() {
    const h = window.hccHouse; if (!h || !box) return;
    const read = Date.now() - told > 1000; if (read) { told = Date.now(); const A = app(); may = !!(A && A.getHaToken()); car = h.car(); }   // where they are: with every picture; what they say, and whether somebody is logged in: once a second is plenty
    const none = !may || !S(); if (box.hidden !== none) box.hidden = none; if (none || !bw || !bh) return;
    const w = bw, H = bh, F = h.free() || { first: 60, last: H - 40, right: w, over: [], look: '', plain: true }, used = [], says = [], lot = document.body.classList.contains('h3-lot'), mower = h.mower();   // looking at the whole lot: only what stands outside, the names are not there
    // A name that stays because it has something to say keeps its place; the mark stands beside it. plan-3d.js has measured the names already.
    if (!lot) for (const q of [...names.children, ...document.querySelectorAll('.h3-forshow')]) { const m = !q.hidden && q.size && (!F.plain || /\b(warn|open|alarm|h3-forshow)\b/.test(q.className)) && /\(([-\d.]+)px, ?([-\d.]+)px/.exec(q.style.transform); if (m) says.push([m[1] - 18, m[2] - 18, +m[1] + 2 * q.size[0] + 12, +m[2] + 2 * q.size[1] + 14]); }
    F.over.forEach((q) => says.push([q[0] - 10, q[1] - 14, q[2] + 18, q[3] + 14]));   // nor on a button
    // The mark that was touched last keeps its place too: it has the focus, and a card goes back to it.
    const mine = now ? now.b : want || document.activeElement, first = pins.find((p) => p.b === mine); (first ? [first].concat(pins.filter((p) => p !== first)) : pins).forEach((p) => {
      const t = p.t, onDrive = t.n === 'car' && car, out = t.n === 'mower' ? mower : onDrive || t.n === 67, d = t.at || (typeof t.n === 'number' && plan(t.n)), xy = t.n === 'mower' ? mower && [mower.x, mower.z] : onDrive || (d && (t.at || [d.x, d.y])), at = xy && (!lot || out) && h.at(xy[0], onDrive ? 7 : t.k[1], xy[1]);
      const own = at && at.slice(), keep = own && now && p.b === now.b && p.own && Math.hypot(own[0] - p.own[0], own[1] - p.own[1]) < 2; const fits = (x, y) => x > 16 && x < Math.min(w, F.right) - 16 && y > (w >= 700 && x > w * .6 ? 60 : F.first + 6) && y < F.last - 6; if (keep) { at[0] = p.at[0]; at[1] = p.at[1]; } else if (at) { const on = (x, y) => says.find((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3]); if (on(at[0], at[1])) { const to = says.flatMap((q) => [[q[0], at[1]], [q[2], at[1]], [at[0], q[1]], [at[0], q[3]], [q[0], q[1]], [q[2], q[1]], [q[0], q[3]], [q[2], q[3]]]).map((c) => [c[0], c[1], Math.hypot(c[0] - at[0], c[1] - at[1])]).filter((c) => c[2] < 70 && fits(c[0], c[1]) && !on(c[0], c[1]) && !used.some((u) => Math.hypot(u[0] - c[0], u[1] - c[1]) < 34)).sort((a, b) => a[2] - b[2])[0]; if (to) { at[0] = to[0]; at[1] = to[1]; } else at[1] = -99; } }   // beside every name, at the nearest free place; where there is none, it waits until the house is turned or brought nearer
      let ok = !!at && fits(at[0], at[1]) && (lot || !VIEW[F.look] || VIEW[F.look](t));
      // Two marks a finger could not tell apart: the first one stays, the other shows when the house is turned or brought nearer.
      if (ok && used.some((u) => Math.hypot(u[0] - at[0], u[1] - at[1]) < 34)) ok = false; if (ok && now && now.box && p.b !== now.b && at[0] > now.box[0] - 24 && at[0] < now.box[2] + 24 && at[1] > now.box[1] - 24 && at[1] < now.box[3] + 24) ok = false;   // nor one half under the open card
      if (ok && now && p.b === now.b && now.under && now.under.some((z) => at[0] > z[0] - 17 && at[0] < z[2] + 17 && at[1] > z[1] - 17 && at[1] < z[3] + 17)) ok = false;   // nor its own, under the headline that gave way to the card
      if (ok) { used.push(at); p.own = own; p.at = at; }
      if (p.b.hidden === ok) p.b.hidden = !ok; if (!ok) return;
      const to = 'translate(' + (at[0] - 22).toFixed(1) + 'px,' + (at[1] - 22).toFixed(1) + 'px)'; if (p.to !== to) p.b.style.transform = p.to = to; if (!read && p.say) return;
      const e = t.on ? st(t.on) : null, look = t.on ? (dead(e) ? 'mute' : t.line && t.line.test(e.state) ? 'lit' : '') : '', name = about(t); if (p.look !== look) { p.look = look; ['lit', 'mute'].forEach((q) => p.b.classList.toggle(q, q === look)); }
      const say = name.name + (name.say ? ': ' + name.say : '') + ', open its card'; if (p.say !== say) p.b.setAttribute('aria-label', p.b.title = p.say = say);
    });
  }

  /* ---------- the card ----------
     First the frame, in the same moment as the touch; the numbers come after it. It lies in the app's page, over the map: on a phone it
     slides up from the bottom, on a wide screen it stands beside the thing. One big number, one chart, one switch. */
  const NOT = 'The house did not confirm it. Look before you press again.'; let now = null; const wide = () => window.parent.innerWidth >= 700, cap = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), stage = () => document.querySelector('.stage');
  // The switch the app has for it: what the button says, the app's own function, and how the house shows that it did it.
  function act(A, t, e) {
    if (t.n === 23) { const q = DOC.querySelector('#gfanCard .gfan-off'); return A.gfanDraw.sw && fan(A)[3] ? { say: q.textContent, run: () => A.gfanRun(-1), did: () => fanNow(A)[0] === 'Off' } : null; }
    const on = e.state === 'on', other = (x) => (x.state === 'on') !== on;
    if (t.k === LAMP) return { say: on ? 'Turn off' : 'Turn on', run: () => A.lightToggle(t.on, !on), did: other };
    if (t.n === 79) return { say: on ? 'Turn off' : 'Turn on', run: () => A.clockToggle(t.on), did: other };
    if (t.n === 41 && A._garageEntity === t.on) { const c = e.state === 'closed'; return /^(open|closed)$/.test(e.state) ? { say: c ? 'Open the door' : 'Close the door', run: () => A.garageToggle(c ? 'open' : 'close'), did: (x) => /^clos/.test(x.state) !== c } : { say: cap(e.state) + '…', wait: 1 }; }
    if (t.n === 62 && !A._vacEntity && Date.now() - now.t0 < 9000) return { say: 'One moment…', wait: 1 };
    if (t.n === 62 && A._vacEntity === t.on) { const out = /^(cleaning|paused|idle|error)$/.test(e.state); return { say: out ? 'Send it to its dock' : 'Start cleaning', run: () => A.vacDo(out ? 'return_to_base' : 'start'), did: (x) => (out ? /^(returning|docked)$/ : /^cleaning$/).test(x.state) }; }
    return null;
  }
  // The garage fan has its minutes in the app (gfanSay, gfanRun and the four buttons of its card): the card here says and does exactly the same.
  const fan = (A) => A.gfanSay(A.gfanDraw.sw, A.gfanDraw.tm, Date.now()), fanNow = (A) => A.gfanSay(st(A.GFAN), st(A.GFAN_T), Date.now());
  function words(A, t, e) {   // [big, small beside it, under it]
    if (t.n === 23) { const q = fan(A); return A.gfanRun.busy ? [DOC.querySelector('#gfanCard .gfan-now b').textContent, '', ''] : [q[0], '', q[1]]; }
    if (t.n === 'mower') { const m = window.hccHouse.mower(); if (!m) return ['', '', 'The house has no reading of it right now.']; return [(Math.round(m.meter * 10) / 10).toFixed(1), 'hours', 'on its engine.' + (A.MOWER_OUT_OF_SERVICE ? ' Out of service.' : '') + (m.heard ? ' The box on it last reported ' + A.hccWhen(m.heard) + '.' : '') + ' ' + m.say.replace(/ About here\.$/, '')]; }
    if (!t.on) return ['', '', '']; if (dead(e)) return ['Not answering', '', 'The house has no reading of it right now.'];
    const at = e.attributes || {}, at0 = t.line && now && now.rows ? window.hccLive.changed(now.rows[e.by || t.on] || []) : 0, word = t.line && now && now.rows && now.sig ? window.hccLive.talked(now.rows[now.sig] || []) : 0, since = [at0 ? 'since ' + A.hccWhen(at0) : '', word ? 'heard ' + A.hccWhen(word) : ''].filter(Boolean).join(', ');   // the real change, from the recorder; not known: only the state
    if (t.n === 39) return ['', '', { heating: 'Heating now', cooling: 'Cooling now', fan: 'Only the fan runs' }[at.hvac_action] || (e.state === 'off' ? 'Switched off' : 'Resting')];
    if (/^(on|off)$/.test(e.state)) return [t.k === DOOR ? (e.state === 'on' ? 'Open' : 'Closed') : cap(e.state), e.state === 'on' && at.brightness ? Math.round(at.brightness / 2.55) + '%' : '', since];
    return [cap(e.state), '', since];
  }
  function open(t, b) {
    const A = app(); if (!A) return; if (now) { const same = now.t === t; shut(!same); if (same) return; }  if (b.hidden) { want = b; place(); want = null; }
    const mk = (tag, cls, to, text) => make(tag, cls, to, text, DOC), side = wide(), card = mk('section', 'tc' + (side ? ' beside' : '')), top = mk('div', 'tc-top', card), disc = mk('span', 'tc-i', top); mk('b', '', top, t.name);
    const x = mk('button', 'tc-x', top), big = mk('div', 'tc-big', card), chart = mk('div', 'tc-chart' + (t.fs ? ' num' : ''), card), step = t.n === 39 && mk('div', 'tc-step', card), pick = t.n === 23 && mk('div', 'gfan-b tc-pick', card), sw = mk('button', 'tc-go', card), no = mk('p', 'tc-no', card), sub = mk('div', 'tc-sub', card); if (!t.fs) card.insertBefore(sub, chart);
    card.id = 'touchCard'; card.tabIndex = -1; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', t.name); disc.appendChild(DOC.importNode(b.firstChild, true)); x.type = sw.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => shut(); no.setAttribute('role', 'alert'); sub.setAttribute('aria-live', 'polite');
    let set = null; if (step) [['−', -1], ['', 0], ['+', 1]].forEach((q) => { const e = mk(q[1] ? 'button' : 'span', '', step, q[0]); if (!q[1]) { set = e; return; } e.type = 'button'; e.setAttribute('aria-label', q[1] < 0 ? 'One degree lower' : 'One degree higher'); e.onclick = () => { A.tstatBump(q[1]); me.no = ''; me.paint(); clearTimeout(me.ask); me.ask = setTimeout(check, 4000, parseFloat(DOC.getElementById('tsSet').getAttribute('data-sp')), 0); }; });
    const mins = () => DOC.querySelector('#gfanCard .gfan-b'); if (pick && !mins()) A.loadGarage(Object.values(S() || {}));   // the app writes these buttons with its first reading
    const own = pick && mins() ? [...mins().children] : []; own.forEach((q) => { const e = DOC.importNode(q, true), min = +/-?\d+/.exec(q.getAttribute('onclick'))[0]; e.removeAttribute('onclick'); pick.appendChild(e); e.onclick = () => press(me, { run: () => A.gfanRun(min), did: () => fanNow(A)[2] === min }); });
    const me = now = { t, b, card, busy: false, no: '', t0: Date.now() }, f = window.frameElement.getBoundingClientRect(), r = b.getBoundingClientRect(), px = f.left + r.left + r.width / 2, py = f.top + r.top + r.height / 2; b.classList.add('held'); document.body.classList.add('h3-held'); hide(chart, !t.fs && !t.line);
    const check = async (v, tries) => { try { await window.hccLive.again(); } catch (e) {} if (now !== me) return; const e = st(t.on), ok = !dead(e) && Math.round(e.attributes.temperature) === Math.round(v); if (!ok && tries < 3) { me.ask = setTimeout(check, 4000, v, tries + 1); return; } me.no = ok ? '' : NOT; me.paint(); };
    me.paint = () => {
      if (now !== me) return; if (!window.frameElement.getClientRects().length) { shut(true); return; }   // the map is no longer on the screen
      if (pick && !me.busy && !A.gfanRun.busy && me.st !== S()) { me.st = S(); if (me.st) A.loadGarage(Object.values(me.st)); }   // each new answer of the house goes through the app's own card
      const e = t.on ? st(t.on) : null; if (me.rows) Object.keys(me.rows).forEach((id) => { const q = window.hccLive.raw(id), l = me.rows[id]; if (q && (!l.length || l[l.length - 1][1] !== q.state)) l.push([Date.parse(q.last_changed), q.state]); });   // it changes while the card is open
      const w = words(A, t, e), a = t.on && !dead(e) ? act(A, t, e) : null, live = own.map((q) => [q.className, q.disabled || me.busy]), q = step && DOC.getElementById('tsSet'), v = q ? parseFloat(q.getAttribute('data-sp')) : NaN;
      const is = JSON.stringify([w, a, live, e && e.state, v, me.no, me.busy, Date.now() - me.t0 > 9000]); if (me.is === is) return; me.is = is;   // looked at once a second, written only when it changed
      live.forEach((l, i) => { const e = pick.children[i]; e.className = l[0]; e.disabled = l[1]; e.setAttribute('aria-pressed', l[0] === 'on'); });
      if (step) { hide(step, dead(e) || (!isFinite(v) && Date.now() - me.t0 > 9000)); set.textContent = isFinite(v) ? 'Set to ' + Math.round(v) + '°' : '…'; if (w[2]) mk('small', '', set, w[2]); }
      big.textContent = w[0]; if (w[1]) mk('small', '', big, w[1]); hide(big, !w[0]); big.classList.toggle('long', w[0].length > 9); if (sub.textContent !== w[2]) sub.textContent = w[2]; hide(sub, !w[2] || (step && step.style.display !== 'none')); card.classList.toggle('lit', !!(e && t.line && t.line.test(e.state))); no.textContent = me.no; hide(no, !me.no);
      hide(sw, !a); if (a) { sw.disabled = me.busy || !!a.wait; sw.textContent = me.busy ? 'One moment…' : a.say; sw.onclick = () => press(me, a); }
    };
    if (t.now && A[t.now]) try { me.st = S(); A[t.now](Object.values(me.st || {})); } catch (e) { console.warn('touch', e); }   // the app's own card reads the states the house already has: its switch is known at once
    me.paint(); DOC.body.appendChild(card);
    if (t.fs) { A.fpStory.host = chart; A.fpStory.now = st; A.fpStory(t.fs, t.r || 'day'); } else if (t.line) strip(A, me, chart);
    const low = () => { const l = [...document.querySelectorAll('.h3-look,.h3-strip')].map((q) => q.getBoundingClientRect()).filter((q) => q.height); return l.length ? f.top + Math.min(...l.map((q) => q.top)) - 10 : A.innerHeight; };   // where the rows of buttons begin
    if (side) me.fit = () => { const y = beside(A, me, f, px, py, low()), x = me.x, s = stage().getBoundingClientRect(); card.style.left = x + 'px'; card.style.top = y + 'px'; card.style.setProperty('--from', x > px ? '-20px' : '20px'); me.box = [x - f.left - s.left, y - f.top - s.top, x - f.left - s.left + 360, y - f.top - s.top + card.offsetHeight]; place(); };
    else { const top0 = stage().getBoundingClientRect().top; me.fit = () => { const over = py + 44 - (A.innerHeight - card.offsetHeight); const up = over > 0 ? Math.round(Math.min(over, Math.max(0, r.top - top0 - 12))) : 0; const q = document.querySelector('.h3-head'), red = up > 0 && q.querySelector('.lv-alarm'); document.body.classList.toggle('h3-up', up > 0 && !red); document.body.classList.toggle('h3-red', !!red); q.style.transform = red ? 'translateY(' + (up + 12 - red.offsetTop) + 'px)' : '';   /* the headline goes up with the picture; an alarm stays, at the top */ stage().style.transform = up ? 'translateY(-' + up + 'px)' : ''; const y = A.innerHeight - card.offsetHeight - f.top - top0 + up; me.box = [0, y, A.innerWidth, y + 2000]; place(); }; drag(card, top); }
    me.fit(); card.classList.add('in'); card.focus({ preventScroll: true });
    // What the app must read for its numbers and switches comes after the first picture.
    if (t.load) setTimeout(() => { try { if (now === me && A[t.load]) A[t.load](); } catch (e) { console.warn('touch', e); } }, 80);
    me.timer = setInterval(me.paint, 1000); me.far = (e) => { if (now === me && !card.contains(e.target) && !(e.target.closest && e.target.closest('.h3-pin'))) shut(); };
    me.key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } }; [DOC, document].forEach((d) => { d.addEventListener('pointerdown', me.far, true); d.addEventListener('keydown', me.key, true); });
    if (window.ResizeObserver) (me.ro = new ResizeObserver(() => { if (now === me) me.fit(); })).observe(card); (me.mo = new MutationObserver(() => { if (now === me) me.fit(); })).observe(document.querySelector('.h3-head'), { childList: true, subtree: true });   // a new line in the headline: look again
  }
  // The app's own switch, then wait for the house to say that it did it.
  async function press(me, a) {
    if (me.busy) return; me.busy = true; me.no = ''; me.paint(); a.run(); me.paint(); let ok = false;
    for (const ms of [700, 900, 1400, 2500, 4000, 5000, 6000]) { await new Promise((r) => setTimeout(r, ms)); try { await window.hccLive.again(); } catch (e) {} const e = st(me.t.on); if (!dead(e) && a.did(e)) { ok = true; break; } }
    me.busy = false; me.no = ok ? '' : NOT; me.paint(); told = 0; place();
  }
  // The last 24 hours of something that is on or off, open or closed. What nobody recorded stays hatched. The same answer reaches ten days
  // back: it also tells when the thing really changed last (me.rows, see changed() in plan-live.js).
  async function strip(A, me, to) {
    const L = window.hccLive, t = me.t, by = (st(t.on) || {}).by, sig = L.signalOf([t.on, by]), ids = [t.on, by, sig].filter(Boolean), z = Date.now(), a = z - 864e5, h = (v) => new Date(v).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric' }), bar = make('div', 'tc-bar wait', to, '', DOC), ax = make('div', 'tc-ax', to, '', DOC), say = make('div', 'tc-hours', to, 'Reading the last 24 hours…', DOC); [h(a), h(a + 432e5), 'now'].forEach((q) => make('span', '', ax, q, DOC));
    let l = null; try { const r = await A.haFetch(L.pastPath(ids)); if (r.ok) { const p = L.pastRows(await r.json(), ids); l = p[t.on]; if (now === me) { me.rows = p; me.sig = sig; } } } catch (e) {}
    if (now !== me) return; me.paint(); if (now !== me) return; bar.classList.remove('wait'); if (!l || !l.length) { bar.classList.add('none'); say.textContent = l ? 'Nothing is stored for the last 24 hours.' : 'The house did not answer.'; return; }
    const k = l.filter((q) => q[0] <= a).length, at = l.slice(Math.max(0, k - 1)).map((q) => [Math.max(a, q[0]), q[1]]); if (at[0][0] - a > 6e4) at.unshift([a, 'unknown']); let on = 0, times = 0, blind = 0, was = false;
    at.forEach((p, i) => { const end = i + 1 < at.length ? at[i + 1][0] : z, gone = /^(unavailable|unknown|)$/.test(p[1]), hot = !gone && t.line.test(p[1]); if (hot) { on += end - p[0]; if (!was) times++; } if (gone) blind += end - p[0]; was = hot; if (!hot && !gone) return; const s = make('i', gone ? 'gap' : '', bar, '', DOC); s.style.left = ((p[0] - a) / 864e3).toFixed(2) + '%'; s.style.width = 'max(2px,' + ((end - p[0]) / 864e3).toFixed(2) + '%)'; });
    const m = Math.round(on / 6e4), hold = m < 1 ? 'less than a minute' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); say.textContent = (times ? t.was + ' ' + hold + (times > 1 ? ', ' + times + ' times' : '') + ' in the last 24 hours' : 'Not ' + t.was.toLowerCase() + ' in the last 24 hours') + (blind > 6e5 ? ', as far as it was recorded' : '');
  }
  function drag(card, grip) {   // the card goes down with the finger
    let y0 = 0, y = 0; grip.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; y = 0; card.style.transition = 'none'; }, { passive: true }); grip.addEventListener('touchmove', (e) => { y = Math.max(0, e.touches[0].clientY - y0); if (e.cancelable) e.preventDefault(); card.style.transform = 'translateY(' + y + 'px)'; }, { passive: false });
    const end = () => { card.style.transition = ''; card.style.transform = ''; if (y > 70) shut(); }; grip.addEventListener('touchend', end); grip.addEventListener('touchcancel', end);
  }
  // A wide screen: the card stands beside the mark, where no line of the headline lies under it. What needs somebody is never hidden and never
  // under the card: when no place is free, the headline gives way to the side. Without such a line it goes while the card lies on it.
  function beside(A, me, f, px, py, low) {
    const q = document.querySelector('.h3-head'), hh = me.card.offsetHeight, max = Math.min(A.innerHeight - hh - 16, low - hh), y0 = Math.max(f.top + 12, Math.min(max, py - 70)), xs = [px + 40, px - 400].filter((x) => x >= 12 && x + 372 < A.innerWidth), give = (l, w) => { q.style.paddingLeft = l; q.style.paddingRight = w; };
    const lines = () => [...q.children].map((e) => { const o = document.createRange(); o.selectNodeContents(e); const z = (e.matches('button') ? e : o).getBoundingClientRect(); return { l: z.left + f.left, r: z.right + f.left, t: z.top + f.top, b: z.bottom + f.top, need: e.matches('.lv-alarm,.lv-needs,.h3-need:not(.h3-also)') }; }).filter((z) => z.b > z.t);
    me.under = null; const on = (x, y, l) => l.filter((z) => x < z.r + 6 && x + 360 > z.l - 6 && y < z.b + 6 && y + hh > z.t - 6), put = (x, y, up) => { document.body.classList.toggle('h3-up', !!up); me.x = x; return y; };
    if (!xs.length) xs.push(12); if (me.x && xs.includes(me.x)) xs.sort((a, b) => (b === me.x) - (a === me.x)); give('', ''); const L = lines(), under = Math.max(0, ...L.map((z) => z.b)) + 10;
    for (const x of xs) for (const y of [y0, under]) if (y <= Math.max(max, y0) && !on(x, y, L).length) return put(x, y);
    if (!L.some((z) => z.need)) return put(xs[0], y0, true);
    for (const x of xs) { const left = x - f.left >= 400; give(left ? '' : x - f.left + 374 + 'px', left ? q.offsetWidth - (x - f.left) + 14 + 'px' : ''); const N = lines(); if (!on(x, y0, N).some((z) => z.need)) { const s = document.querySelector('.h3-head').parentNode.getBoundingClientRect(); me.under = N.map((z) => [z.l - f.left - s.left, z.t - f.top - s.top, z.r - f.left - s.left, z.b - f.top - s.top]); return put(x, y0); } }
    give('', ''); return put(xs[0], y0);
  }
  function shut(quick) {
    const x = now; now = null; if (!x) return; clearInterval(x.timer); if (x.ro) x.ro.disconnect(); if (x.mo) x.mo.disconnect(); { const q = document.querySelector('.h3-head'); q.style.paddingLeft = q.style.paddingRight = q.style.transform = ''; } [DOC, document].forEach((d) => { d.removeEventListener('pointerdown', x.far, true); d.removeEventListener('keydown', x.key, true); });
    const A = app(), had = x.card.contains(DOC.activeElement); if (A) A.fpStory.host = null; x.b.classList.remove('held'); document.body.classList.remove('h3-held', 'h3-up', 'h3-red'); stage().style.transform = ''; if (quick) return x.card.remove(); window.hccHouse.measure(); place();   // the headline has its full width again; what stood under the card is back at once
    x.card.removeAttribute('id'); x.card.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id')); x.card.classList.remove('in'); setTimeout(() => x.card.remove(), 320); if (had) { window.focus(); x.b.focus({ preventScroll: true }); }
  }
  window.hccTouch = { open: (n) => { const p = pins.find((q) => q.t.n === n); if (p) open(p.t, p.b); }, shut: () => shut(), place, now: () => now && now.t.n };
  const t0 = Date.now(), wait = setInterval(() => { if (window.hccHouse && document.querySelector('.h3-tags') && S()) { clearInterval(wait); build(); } else if (Date.now() - t0 > 600000) clearInterval(wait); }, 400);
})();
