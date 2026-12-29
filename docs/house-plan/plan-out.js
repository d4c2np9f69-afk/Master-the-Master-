/* SINCE YOU LAST LOOKED (2026-12-25). When the house opens after a while, the model flies to what really changed since
   then: a door that was opened, the heat that ran, rain in our own gauge, a device that stopped answering. It uses the
   records and the drawing of "Play the day" (plan-3d.js, section 9): at every stop the model stands as it was recorded.

   Rules it keeps:
   - Only what Home Assistant stored, or what the plan itself judged then and now. Nothing changed: nothing is shown.
   - One tap ends it: "Skip", the model itself, or Escape. With reduced motion, or on a slow machine, it never starts.
   - It only reads. When somebody last looked stays on this device (localStorage) and is sent nowhere. */
(function () {
  'use strict';
  const H = window.hccHouse, P = window.PLAN, A = H && H.past, KEY = 'hccHouseSeen', AWAY = 30 * 6e4, WEEK = 7 * 864e5, MOST = 4, STAY = 3000;
  if (!A || !P) return;
  const DOORS = [['binary_sensor.front_door_contact', 'foyer', 'Front door', 'front'], ['cover.garage_door', 'garage', 'Garage door'], ['binary_sensor.back_deck_door_contact', 'living', 'Deck door', 'deck'], ['binary_sensor.garage_man_door_contact', 'garage', 'Garage side door', 'man']];
  const AIR = 'climate.hcc_thermostat', RAIN = 'sensor.my_weather_station_precipitation_intensity', OUT = 'sensor.my_weather_station_temperature';
  const ASK = A.KEEP.filter((id) => !/^media_player\.|inside_temperature$|^switch\.(hot_water|mini_smart)/.test(id));   // a week of these is about 120 KB on the way
  let here = false, tour = null, trip = 0;
  const live = () => window.hccLive || {}, body = document.body, stage = document.querySelector('.stage');
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.t > 0 && Array.isArray(v.bad) ? v : null; } catch (_) { return null; } };
  const save = (bad) => { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), bad })); } catch (_) {} };
  const trouble = () => live().problems().filter((n) => { const d = P.devices.find((x) => x.n === n); return d && d.cat !== 'CAM' && (live().item(n) || {}).say !== 'open'; });   // a door that is open now is told below, with its time
  const day = (t) => A.local(t, { year: 'numeric', month: 'numeric', day: 'numeric' });
  const when = (t) => (day(t) === day(Date.now()) ? '' : day(t) === day(Date.now() - 864e5) ? 'yesterday ' : A.local(t, { weekday: 'long' }) + ' ') + A.hour(t);
  const long = (ms) => { const m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min'; };
  const spotOf = (id) => { const d = P.doors.find((x) => id && x.id === id); return d ? [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2] : null; };
  const times = (n) => (n === 2 ? 'twice' : n + ' times');

  // What changed between a and z, from the stored rows and from what the plan judged at the last visit (was) and now (is).
  function changes(rows, a, z, was, is) {
    const out = [], of = (id) => rows[id] || [];
    is.filter((n) => was.indexOf(n) < 0).slice(0, 2).forEach((n) => { const w = A.about(n); if (w) out.push({ room: w.room, title: w.name, more: w.say, now: true }); });
    DOORS.forEach((d) => {
      let up = null, n = 0, at = 0;
      of(d[0]).forEach((x) => { if (A.gone(x)) return; const u = A.isUp(x) || x.state === 'opening', t = A.stamp(x); if (u && up === false && t > a) { n++; at = t; } up = u; });
      if (n) out.push({ room: d[1], title: d[2] + ' opened', more: n > 1 ? times(n) + ', last ' + when(at) : when(at), at, id: d[0], near: spotOf(d[3]) });
    });
    ['heating', 'cooling'].forEach((k) => {
      let from = 0, sum = 0, n = 0, at = 0; const stop = (t) => { if (from) { sum += t - from; from = 0; } };
      of(AIR).forEach((x) => { const t = Math.max(a, A.stamp(x)), on = !A.gone(x) && (x.attributes || {}).hvac_action === k; if (on && !from) { from = at = t; n++; } else if (!on) stop(t); });
      const on = from; stop(z);
      if (sum >= 6e4) out.push({ room: null, title: k === 'heating' ? 'The heat ran' : 'The air conditioning ran', more: long(sum) + (n > 1 ? ' in all, ' + times(n) : '') + (on ? ', still running' : ', last at ' + when(at)), at: at + 1000 });
    });
    let top = 0, wet = 0; of(RAIN).forEach((x) => { const v = parseFloat(x.state), t = A.stamp(x); if (v > top && t > a) { top = v; wet = t; } });
    if (top) out.push({ room: null, title: 'It rained', more: 'by our own gauge, hardest ' + when(wet), at: wet });
    was.filter((n) => is.indexOf(n) < 0).slice(0, 1).forEach((n) => { const w = A.about(n); if (w && w.fine) out.push({ room: w.room, title: w.name, more: 'fine again', now: true }); });
    return out;
  }

  const free = () => A.ready() && !H.replay() && !H.state().pick && !H.state().look && !document.hidden && body.classList.contains('house3d');
  function start(prev, is) {
    const me = ++trip, z = Date.now(), a = Math.max(prev.t, z - WEEK), home = (live().states() || {})['zone.home']; if (!home) return;
    A.ask('/api/history/period/' + new Date(a).toISOString() + '?end_time=' + encodeURIComponent(new Date(z).toISOString()) + '&filter_entity_id=' + ASK.join(',')).catch(() => []).then((h) => {
      const rows = {}; (h || []).forEach((l) => { if (l.length) rows[l[0].entity_id] = l.map((x) => { x.attributes = x.attributes || {}; return x; }); });
      const all = changes(rows, a, z, prev.bad, is); if (!all.length) return;
      const lanes = {}, R = {}; Object.keys(rows).forEach((id) => { lanes[id] = rows[id].map((x) => [Math.max(a, A.stamp(x)), x]).sort((p, q) => p[0] - q[0]); });
      const deg = (e) => { const v = e ? parseFloat(e.state) : NaN; return isFinite(v) ? Math.round(v) + '°' : ''; }, then = deg((rows[OUT] || [])[0]), nowE = (live().states() || {})[OUT], now = nowE && z - Date.parse(nowE.last_reported || nowE.last_updated) > 36e5 ? '' : deg(nowE);
      const t = { stops: all.slice(0, MOST), more: all.length - Math.min(MOST, all.length), i: -1, R, lanes, home, back: 0, a, z, t: a, gaps: [], ev: [], air: [], head,
        since: (a > prev.t ? 'In the last seven days' : 'Since you last looked, ' + when(a)) + (then && now && then !== now ? ' · outside ' + then + ' then, ' + now + ' now' : '') };
      const is2 = () => t.stop && t.stop.now;   // a device that is in trouble now: the readings of now, not a record
      t.L = { states: () => (is2() ? live().states() : R), active: () => true, get: (n) => (is2() ? live().get(n) : null), ask: live().ask, air: () => (is2() ? live().air() : live().air.call({ states: () => R })) };
      setTimeout(() => { if (me === trip && here && free()) begin(t); }, Math.max(0, 2300 - (Date.now() - z)));   // the house flies in first
    }).catch((e) => console.warn('since you last looked', e));
  }

  function head(box) {
    const s = tour && tour.stop, p = (c, w) => { const e = document.createElement('p'); e.className = c; e.textContent = w; box.appendChild(e); }; box.textContent = ''; if (!s) return;
    p('h3-now', s.title); p('h3-run', s.more.replace(/^[a-z]/, (q) => q.toUpperCase())); p('h3-run', tour.since);
  }
  function begin(t) {
    tour = t; t.stop = t.stops[0]; const bar = A.begin(t), make = (tag, cls, to) => { const e = document.createElement(tag); e.className = cls; to.appendChild(e); return e; };
    bar.setAttribute('aria-label', 'Since you last looked'); bar.textContent = ''; const row = make('div', 'h3-dlow', bar); t.count = make('b', '', row); t.skip = make('button', 'go', row); t.skip.type = 'button'; t.skip.textContent = 'Skip'; t.skip.onclick = end;
    next();
  }
  function next() {
    const t = tour; clearTimeout(t.timer); if (!A.ready() || document.hidden || !body.classList.contains('house3d')) return end();
    const s = t.stop = t.stops[++t.i]; if (!s) return end(); const last = t.i === t.stops.length - 1;
    t.count.textContent = (t.i + 1) + ' of ' + t.stops.length + (last && t.more ? ', and ' + t.more + ' more' : ''); if (last) t.skip.textContent = 'Done';
    const door = (open) => { t.R[s.id] = Object.assign({}, t.R[s.id], { state: s.id[0] === 'c' ? (open ? 'open' : 'closed') : open ? 'on' : 'off' }); };
    t.sky = s.now ? 'Now' : (day(s.at) === day(Date.now()) ? 'At ' : '') + when(s.at).replace(/^y/, 'Y');
    if (!s.now) { t.t = s.at; A.fill(t); if (s.id) door(false); }   // the moment before it opened
    A.aim(s.room, 1100, s.near);
    t.timer = setTimeout(() => { if (tour !== t) return; if (s.id) { door(true); A.aim(s.room, 700, s.near); } t.timer = setTimeout(() => { if (tour === t) next(); }, STAY - 1150); }, 1150);
  }
  function end() { if (!tour) return; clearTimeout(tour.timer); tour = null; A.end(); }

  stage.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('.h3-past')) return; trip++; end(); }, true);   // a hand on the model: it is theirs
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') end(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { here = false; end(); } });
  // Every round of readings: is somebody looking at the house right now, and for how long was nobody?
  function look() {
    const L = live(), shown = body.classList.contains('house3d') && !document.hidden && stage.getBoundingClientRect().width > 0;
    if (!shown) { here = false; end(); return; } if (!L.active || !L.active() || !L.states() || (L.err && L.err())) return;
    const is = trouble(), prev = here ? null : load(); here = true; save(is);
    if (prev && Date.now() - prev.t >= AWAY && free()) start(prev, is);
  }
  const up = H.update; H.update = () => { up(); try { look(); } catch (e) { console.warn('since you last looked', e); } };
  window.hccOut = { state: () => ({ on: !!tour, here, at: tour ? tour.i : -1, stops: tour ? tour.stops.map((s) => s.title + ', ' + s.more) : [], since: tour ? tour.since : '' }), changes, skip: end };
})();
