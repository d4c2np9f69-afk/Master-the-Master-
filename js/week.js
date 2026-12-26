// THIS WEEK AT 301 (2026-12-25). Seven whole days, told one idea at a time, beside the seven days before them.
// Read by index.html (weekGo) only when somebody who is signed in touches the button. Nothing is asked for before that.
//
// WHERE THE NUMBERS COME FROM: Home Assistant only. Its hourly statistics for the weather station, the meters and the
// lightning counter (haStatsFetch), its history for the thermostat and the door contacts (haFetch).
// WHAT IS NOT KNOWN IS NOT SHOWN: an hour without a record adds nothing, and neither does the jump a meter makes after
// it was away. How much of the week was read stands under the number, and a week is only compared when both were read.
// WHAT MAY NEVER BE HERE: anything that tells when people were in or out of the house. So electric, water, the doors
// and the temperature inside have no day by day picture, only the week. The weather, the furnace and the gas do.
'use strict';
var WEEK = { at: 0, i: 0, d: null, open: false, play: 0, TURN: 11000, STAT: {
  out: ['sensor.my_weather_station_temperature', -20, 115], ins: ['sensor.my_weather_station_inside_temperature', 30, 110],
  gust: ['sensor.my_weather_station_wind_gust', 0, 120],
  // the most one hour can really add; zero = an hour the power company has not sent yet; a number = more than this in one hour after a whole day without a change is a jump the meter made after it was away, not what an hour used
  rain: ['sensor.my_weather_station_daily_rain', 6], power: ['smarthub:smarthub_energy_sensor_4501007001_16290', 48, 'zero'],
  water: ['sensor.water_gallons', 1500, 60, 'sensor.water_meter_last_seen'], gas: ['sensor.gas_ccf', 5, .8, 'sensor.gas_meter_last_seen'], ltg: ['sensor.home_lightning_counter', 50000] } };

// ── the sums ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Fifteen midnights at the house: [0..7] the week before, [7..14] this week. The last one is this morning's.
function weekDays(now){ var p = houseParts(now), b = []; for (var i = 14; i >= 0; i--) b.push(+houseAt(p.y, p.m, p.d - i, 0, 0, 0)); return b; }
function weekDayOf(b, t){ if (t < b[0] || t >= b[14]) return -1; var i = 13; while (b[i] > t) i--; return i; }
function weekSort(rows){ return (rows || []).map(function(r){ return { t: +new Date(r.start), r: r }; }).filter(function(x){ return isFinite(x.t); }).sort(function(p, q){ return p.t - q.t; }); }
function weekHours(b, w){ return Math.round((b[w * 7 + 7] - b[w * 7]) / 3600000); }
function weekPart(u, b, w){ var h = u.length, all = weekHours(b, w); return { hours: h, all: all, share: h / all, full: h / all > .93, days: Math.round(h / all * 70) / 10 }; }

// A meter that counts up. An hour is the difference to the hour before, and only when that hour is there.
function weekMeter(rows, b, max, rule, away){
  if (!rows) return null;
  var L = weekSort(rows), u = [], i, j;
  for (i = 1; i < L.length; i++) {
    var a = L[i - 1].r.sum, z = L[i].r.sum, v = z - a;
    if (a == null || z == null || !isFinite(v)) continue;
    if (L[i].t - L[i - 1].t !== 3600000) { u.push({ t: L[i].t, gap: 1 }); continue; }
    u.push({ t: L[i].t, v: Math.abs(v) < 1e-6 ? 0 : v });
  }
  if (typeof rule === 'number') for (i = 0; i < u.length; i++) {   // nothing used is a real zero: the radio of the meter is heard about every minute. But a day of nothing and then a big jump, or a meter not heard to this minute, is a meter that was away
    if (u[i].v !== 0) continue;
    for (j = i; j < u.length && u[j].v === 0; j++);
    if (j - i >= 24 && (j < u.length ? u[j].v > rule : away)) for (var k = i; k <= j && k < u.length; k++) u[k].gap = 1;
    i = j - 1;
  }
  u = u.filter(function(x){ return !x.gap && x.v >= 0 && x.v <= max && !(rule === 'zero' && x.v === 0); });
  var out = [0, 1].map(function(w){ var l = u.filter(function(x){ return x.t >= b[w * 7] && x.t < b[w * 7 + 7]; }), o = weekPart(l, b, w); o.sum = l.reduce(function(s, x){ return s + x.v; }, 0); o.top = l.reduce(function(m, x){ return x.v > (m ? m.v : 0) ? x : m; }, null); return o; });
  var day = b.slice(0, 14).map(function(a, i){ var l = u.filter(function(x){ return x.t >= a && x.t < b[i + 1]; }); return { v: l.reduce(function(s, x){ return s + x.v; }, 0), h: l.length }; });
  var hod = []; for (i = 0; i < 24; i++) hod.push({ v: 0, n: 0 });
  u.forEach(function(x){ if (x.t >= b[7] && x.t < b[14]) { var h = hod[houseParts(x.t).h]; h.v += x.v; h.n++; } });
  return { was: out[0], now: out[1], day: day, hod: hod.map(function(h){ return h.n ? h.v / h.n : null; }) };
}
// Something that is read, not counted: temperature, wind. Impossible values are left out.
function weekRead(rows, b, lo, hi){
  if (!rows) return null;
  var ok = function(v){ return v != null && isFinite(v) && +v >= lo && +v <= hi; };
  var l = weekSort(rows).filter(function(x){ return ok(x.r.min) && ok(x.r.max) && ok(x.r.mean); }).map(function(x){ return { t: x.t, lo: +x.r.min, hi: +x.r.max, v: +x.r.mean }; });
  var out = [0, 1].map(function(w){
    var h = l.filter(function(x){ return x.t >= b[w * 7] && x.t < b[w * 7 + 7]; }), o = weekPart(h, b, w); o.list = h;
    if (h.length) { o.mean = h.reduce(function(s, x){ return s + x.v; }, 0) / h.length; o.min = h.reduce(function(m, x){ return x.lo < m.lo ? x : m; }); o.max = h.reduce(function(m, x){ return x.hi > m.hi ? x : m; }); }
    return o; });
  var day = b.slice(0, 14).map(function(a, i){ var h = l.filter(function(x){ return x.t >= a && x.t < b[i + 1]; }), t = h.reduce(function(m, x){ return !m || x.hi > m.hi ? x : m; }, null); return { h: h.length, hi: t && t.hi, at: t && t.t, mean: h.length ? h.reduce(function(s, x){ return s + x.v; }, 0) / h.length : null }; });
  return { was: out[0], now: out[1], day: day };
}
// One day of the thermostat's own words. It speaks every few minutes; after three hours of silence nothing is known.
function weekHeatDay(rows, a, z){
  if (!rows || !rows.length) return null;
  var o = { heat: 0, known: 0, runs: [] }, L = rows.map(function(x){ return { t: Math.max(a, +new Date(x.last_updated || x.last_changed)), s: x.state, act: (x.attributes || {}).hvac_action }; }).filter(function(x){ return x.t < z; }).sort(function(p, q){ return p.t - q.t; });
  L.forEach(function(x, i){
    if (x.s === 'unavailable' || x.s === 'unknown') return;
    var end = Math.min(i + 1 < L.length ? L[i + 1].t : z, x.t + 10800000); if (end <= x.t) return;
    o.known += end - x.t;
    if (x.act !== 'heating') return;
    o.heat += end - x.t; var r = o.runs[o.runs.length - 1];
    if (r && x.t - r[1] < 1000) r[1] = end; else o.runs.push([x.t, end]);
  });
  return o;
}
function weekHeat(days, b){   // days = 14 lists, null = nothing was kept for that day, false = the house did not answer for it
  var d = days.map(function(r, i){ return weekHeatDay(r, b[i], b[i + 1]); });
  if (days.every(function(r){ return r === false; })) return null;
  var out = [0, 1].map(function(w){
    var o = { heat: 0, known: 0, runs: [], mute: days.slice(w * 7, w * 7 + 7).filter(function(r){ return r === false; }).length }; d.slice(w * 7, w * 7 + 7).forEach(function(x){ if (!x) return; o.heat += x.heat; o.known += x.known; x.runs.forEach(function(r){ var l = o.runs[o.runs.length - 1]; if (l && r[0] - l[1] < 1000) l[1] = r[1]; else o.runs.push(r.slice()); }); });
    o.sum = o.heat / 3600000; o.all = weekHours(b, w); o.hours = o.known / 3600000; o.share = o.hours / o.all; o.full = o.share > .93; o.days = Math.round(o.share * 70) / 10;
    o.long = o.runs.reduce(function(m, r){ return !m || r[1] - r[0] > m[1] - m[0] ? r : m; }, null); return o; });
  return { was: out[0], now: out[1], day: d.map(function(x, i){ return { v: x ? x.heat / 3600000 : 0, h: x ? x.known / 3600000 : 0 }; }) };
}
// How often a door was opened. From closed to open is one; open again within a minute and a half is the same one, as on "The day at 301".
function weekDoor(rows, a, z){
  if (!rows || !rows.length) return { n: 0, dark: z - a };
  var n = 0, dark = 0, last = null, shut = 0, L = rows.map(function(x){ return { t: +new Date(x.last_updated || x.last_changed), s: x.state }; }).sort(function(p, q){ return p.t - q.t; });
  if (L[0].t > a) dark += L[0].t - a;
  L.forEach(function(x, i){
    if (x.s !== 'on' && x.s !== 'off') { dark += Math.max(0, Math.min(z, i + 1 < L.length ? L[i + 1].t : z) - Math.max(a, x.t)); last = null; return; }
    if (x.s === 'on' && last === 'off' && x.t >= a && x.t < z && !(shut && x.t - shut < 90000)) n++;
    if (x.s === 'off' && last === 'on') shut = x.t;
    last = x.s;
  });
  return { n: n, dark: dark };
}

// ── the words ────────────────────────────────────────────────────────────────────────────────────────────────────
function wkNum(v, d){ return v.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
function wkDate(t, o){ return new Date(t).toLocaleDateString('en-US', Object.assign({ timeZone: 'America/Chicago' }, o)); }
function wkWhen(t){ return wkDate(t, { weekday: 'long' }) + ', ' + fpHour(new Date(t)); }
function wkSpan(b, w){ var a = b[w * 7], z = b[w * 7 + 7] - 43200000, m = { month: 'long', day: 'numeric' }; return wkDate(a, m) + ' to ' + (houseParts(a).m === houseParts(z).m ? wkDate(z, { day: 'numeric' }) : wkDate(z, m)); }
// "10 PM" and "17.3 hours" stay on one line.
function wkTie(s){ return String(s || '').replace(/(\d) (?=(AM|PM|kWh|ccf|hours?|gallons?|inches|mph|min|in|days|\/ \d)(?![a-z]))/g, '$1\u00a0'); }
// Beside the week before: only when both weeks were read. Otherwise it says why not.
function wkBeside(m, unit, d, get){
  get = get || function(o){ return o.sum; };
  if (!m || !m.was || !(m.was.hours > 0)) return 'The week before: no record.';
  var a = +get(m.now).toFixed(d), z = +get(m.was).toFixed(d), diff = +(a - z).toFixed(d);
  if (!m.was.full) return 'The week before has ' + wkMiss(m.was) + ', so the two are not compared.';
  if (!m.now.full) return 'The week before, all seven days: ' + wkNum(z, d) + unit + '.';
  return diff === 0 ? 'The same as the week before.' : wkNum(Math.abs(diff), d) + unit + (diff > 0 ? ' more' : ' less') + ' than the week before (' + wkNum(z, d) + unit.replace(/ of .*/, '') + ').';
}
function wkMiss(o){ return +(7 - o.days).toFixed(1) + ' of 7 days missing'; }
function wkRead(o, who){ return !o || o.full ? '' : wkMiss(o) + ': ' + who + ' was not read then.'; }
// A day that was read only in part is not a day's total: said in words, and drawn with a dashed line, as an unfinished one.
function wkPart(d, b, i){ var all = Math.round((b[i + 1] - b[i]) / 3600000); return d.h && d.h / all <= .93 ? ', read for ' + Math.max(1, Math.round(d.h)) + ' of ' + all + ' hours' : ''; }
function wkGone(name, state){ return { k: name, n: '\u2014', s: state === 'wait' ? 'Reading the record\u2026' : state === 'bad' ? 'The house did not answer for this one just now.' : 'Nothing was recorded this week.', c: '', none: 1 }; }

// One card = { k: its name, n: the big number, s: the one thing to say, c: beside the week before, m: what is missing, col: its color, draw }
function weekCards(D){
  var b = D.b, C = [], span = wkSpan(b, 1), st = function(k){ return D[k] === undefined ? 'wait' : D[k] === null ? 'bad' : D[k].now.hours > 0 ? '' : 'none'; };
  var out = D.out, T = st('out') ? null : out.now, warm = 'var(--ch-warm)', cool = 'var(--ch-cool)', gold = 'var(--gold)', x;
  C.push({ id: 'cover', k: span, n: 'This week at 301', s: T ? 'From ' + Math.round(T.max.hi) + '\u00b0 down to ' + Math.round(T.min.lo) + '\u00b0 outside, and everything the house wrote down on the way.' : st('out') === 'wait' ? 'Reading the week\u2026' : 'Seven days, as the house wrote them down.', col: gold, cover: 1, draw: T && function(v){ wkTemp(v, T.list, b, 1); } });

  if (st('out')) x = wkGone('Outside', st('out')); else x = { k: 'Outside', n: Math.round(T.min.lo) + '\u00b0 <small>to</small> ' + Math.round(T.max.hi) + '\u00b0',
    s: 'Coldest ' + wkWhen(T.min.t) + '. Warmest ' + wkWhen(T.max.t) + '.', m: wkRead(T, 'the station'),
    c: out.was.hours ? 'The week before: ' + Math.round(out.was.min.lo) + '\u00b0 to ' + Math.round(out.was.max.hi) + '\u00b0' + (out.was.full ? '.' : ', with ' + wkMiss(out.was) + '.') : 'The week before: no record.', draw: function(v){ wkTemp(v, T.list, b); } };
  x.id = 'out'; x.col = cool; C.push(x);

  var I = D.ins, bad = st('ins') || st('out'); if (bad) x = wkGone('Inside', bad); else { var gap = Math.round(I.now.mean) - Math.round(T.mean);
    x = { k: 'Inside', n: Math.abs(gap) + '\u00b0 <small>' + (gap < 0 ? 'cooler' : 'warmer') + '</small>', s: 'On average it was ' + Math.round(I.now.mean) + '\u00b0 in the house and ' + Math.round(T.mean) + '\u00b0 outside.', m: wkRead(I.now, 'the room'),
      c: I.was.hours && out.was.hours ? 'The week before: ' + Math.round(I.was.mean) + '\u00b0 in, ' + Math.round(out.was.mean) + '\u00b0 out.' : 'The week before: no record.', draw: function(v){ wkHouse(v, Math.round(I.now.mean), Math.round(T.mean)); } }; }
  x.id = 'ins'; x.col = warm; C.push(x);

  var H = D.heat; if (st('heat')) x = wkGone('Furnace', st('heat')); else { var hd = H.day.slice(7), hot = hd.reduce(function(m, d, i){ return d.v > hd[m].v ? i : m; }, 0);
    x = { k: 'Furnace', n: wkNum(H.now.sum, 1) + ' <small>hours</small>', s: H.now.sum < .05 ? 'It did not have to run.' : 'It came on ' + wkNum(H.now.runs.length) + ' times. ' + wkDate(b[7 + hot], { weekday: 'long' }) + ' was its hardest day, with ' + wkNum(hd[hot].v, 1) + ' hours.', m: H.now.mute ? wkMiss(H.now) + ': the house did not answer for ' + (H.now.mute === 1 ? 'one' : H.now.mute) + ' of them just now.' : wkRead(H.now, 'the thermostat'), c: wkBeside(H, ' hours', 1),
      draw: function(v){ wkBars(v, hd.map(function(d, i){ var o = out && out.day[7 + i]; var part = wkPart(d, b, 7 + i); return { v: d.h ? d.v : null, part: part, a: wkDate(b[7 + i], { weekday: 'short' }), b: o && o.mean != null ? Math.round(o.mean) + '\u00b0' : '', say: wkDate(b[7 + i], { weekday: 'long' }) + ': ' + (d.h ? wkNum(d.v, 1) + ' hours of heat' + part : 'not read') + (o && o.mean != null ? ', ' + Math.round(o.mean) + '\u00b0 outside on average' : '') }; }), warm, 1, out ? 'The degrees are the average outside that day.' : ''); } }; }
  x.id = 'heat'; x.col = warm; C.push(x);

  var G = D.gas; if (st('gas')) x = wkGone('Gas', st('gas')); else x = { k: 'Gas', n: wkNum(G.now.sum, 1) + ' <small>ccf</small>', s: 'The furnace and the hot water, day by day.', m: wkRead(G.now, 'the meter'), c: wkBeside(G, ' ccf', 1),
      draw: function(v){ wkBars(v, G.day.slice(7).map(function(d, i){ var w = G.day[i], part = wkPart(d, b, 7 + i), wp = wkPart(w, b, i); return { v: d.h ? d.v : null, w: w.h ? w.v : null, part: part, wp: wp, a: wkDate(b[7 + i], { weekday: 'short' }), say: wkDate(b[7 + i], { weekday: 'long' }) + ': ' + (d.h ? wkNum(d.v, 1) + ' ccf' + part : 'not read') + (w.h ? ', ' + wkNum(w.v, 1) + ' the week before' + wp : '') }; }), warm, 1, '', ['This week', 'The week before']); } };
  x.id = 'gas'; x.col = warm; C.push(x);

  var P = D.power; if (st('power')) x = wkGone('Electric', st('power')); else { var ph = P.hod.reduce(function(m, v, i){ return v != null && (m < 0 || v > P.hod[m]) ? i : m; }, -1), hr = function(h){ return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); };
    x = { k: 'Electric', n: wkNum(P.now.sum) + ' <small>kWh</small>', s: 'On a usual day the hour from ' + hr(ph) + ' took the most, ' + wkNum(P.hod[ph], 1) + ' kWh.', m: wkRead(P.now, 'the meter'), c: wkBeside(P, ' kWh', 0),
      draw: function(v){ wkBars(v, P.hod.map(function(k, i){ return { v: k, a: i % 6 === 0 ? (i === 0 ? '12 AM' : i === 12 ? 'noon' : hr(i)) : '', dim: i !== ph, tag: i === ph, say: hr(i) + ' to ' + hr((i + 1) % 24) + ': ' + (k == null ? 'not read' : wkNum(k, 2) + ' kWh on average') }; }), gold, 1, 'One bar is one hour of the day, the average of the week.'); } }; }
  x.id = 'power'; x.col = gold; C.push(x);

  var W = D.water; if (st('water')) x = wkGone('Water', st('water')); else x = { k: 'Water', n: wkNum(W.now.sum) + ' <small>gallons</small>', s: W.now.full ? 'All the water that came through the meter in seven days. That is about ' + wkNum(W.now.sum / 7) + ' gallons a day.' : 'All the water the meter counted while it was read.', m: wkRead(W.now, 'the meter'), c: wkBeside(W, ' gallons', 0),
      draw: function(v){ wkTanks(v, [[W.now.sum, 'This week'], [W.was.full ? W.was.sum : null, 'The week before']]); } };
  x.id = 'water'; x.col = cool; C.push(x);

  var R = D.rain; if (st('rain')) x = wkGone('Rain', st('rain')); else { var rd = R.day.slice(7), wet = rd.reduce(function(m, d, i){ return d.v > rd[m].v ? i : m; }, 0), wn = rd.filter(function(d){ return d.v >= .005; }).length;
    x = { k: 'Rain', n: R.now.sum < .005 ? 'Dry' : wkNum(R.now.sum, 2) + ' <small>inches</small>', s: R.now.sum < .005 ? 'Our gauge caught nothing' + (R.now.full ? ' all week.' : ' in the hours it was read.') : wn === 1 ? 'All of it on ' + wkDate(b[7 + wet], { weekday: 'long' }) + '.' : 'It rained on ' + wn + ' days. ' + wkDate(b[7 + wet], { weekday: 'long' }) + ' was the wettest, with ' + wkNum(rd[wet].v, 2) + '.', m: wkRead(R.now, 'the gauge'), c: wkBeside(R, ' inches', 2),
      draw: function(v){ wkBars(v, rd.map(function(d, i){ var part = wkPart(d, b, 7 + i); return { v: d.h ? d.v : null, part: part, a: wkDate(b[7 + i], { weekday: 'short' }), say: wkDate(b[7 + i], { weekday: 'long' }) + ': ' + (d.h ? wkNum(d.v, 2) + ' inches' + part : 'not read') }; }), cool, 2, '', null, 1); } }; }
  x.id = 'rain'; x.col = cool; C.push(x);

  var Y = D.gust, stuck = typeof WIND_STUCK !== 'undefined' && WIND_STUCK; if (st('gust')) x = wkGone('Wind', st('gust')); else x = { k: 'Wind', n: Math.round(Y.now.max.hi) + ' <small>mph</small>', s: 'The strongest gust came ' + wkWhen(Y.now.max.t) + '.', m: stuck ? 'Our wind sensor has hardly turned since ' + wkDate(stuck, { month: 'long', day: 'numeric' }) + ', so it may have blown harder.' : wkRead(Y.now, 'the station'),
      c: Y.was.hours ? 'The week before: ' + Math.round(Y.was.max.hi) + ' mph' + (Y.was.full ? '.' : ', with ' + wkMiss(Y.was) + '.') : 'The week before: no record.', draw: function(v){ wkWind(v, Y.day.slice(7).map(function(d, i){ var part = wkPart(d, b, 7 + i); return { v: d.hi, part: part, a: wkDate(b[7 + i], { weekday: 'short' }), say: wkDate(b[7 + i], { weekday: 'long' }) + ': ' + (d.hi == null ? 'not read' : 'up to ' + wkNum(d.hi) + ' mph, at ' + fpHour(new Date(d.at)) + part) }; })); } };
  x.id = 'gust'; x.col = cool; C.push(x);

  // Doors: how often, for the week, and nothing else. No days, no hours, no week before.
  var dr = D.doors; if (dr === undefined || dr === null) { x = wkGone('Doors', dr === null ? 'bad' : 'wait'); x.id = 'doors'; x.col = gold; C.push(x); }
  else { var dl = dr.filter(function(d){ return d.n; }).sort(function(p, q){ return q.n - p.n; }), dn = dl.reduce(function(s, d){ return s + d.n; }, 0), dk = dr.filter(function(d){ return d.dark > 3600000 * 6; });
    if (dn) C.push({ id: 'doors', col: gold, k: 'Doors', n: wkNum(dn) + ' <small>' + (dn === 1 ? 'time' : 'times') + '</small>', s: 'That is how often a door was opened. Most used: ' + escHtml(dl[0].name) + '.', c: '', m: dk.length ? 'Not read all week: ' + escHtml(dk.map(function(d){ return d.name.toLowerCase(); }).join(', ')) + '.' : '', draw: function(v){ wkRows(v, dl); } }); }

  C.push({ id: 'best', k: 'Moments', n: 'Worth remembering', word: 1, s: '', col: gold, html: function(){ return weekBest(D); } });
  C.push({ id: 'all', k: 'All of it', n: 'Week beside week', word: 1, s: '', col: gold, html: function(){ return weekTable(D); } });
  return C;
}
// The moments. Weather, furnace and rain only: nothing about people.
function weekMoments(D){
  var b = D.b, m = [], T = D.out && D.out.now, G = D.gust && D.gust.now, R = D.rain && D.rain.now, H = D.heat && D.heat.now, L = D.ltg && D.ltg.now;
  if (T && T.hours) {
    m.push([T.max.t, Math.round(T.max.hi) + '\u00b0', 'The warmest hour']); m.push([T.min.t, Math.round(T.min.lo) + '\u00b0', 'The coldest hour']);
    var drop = null; T.list.forEach(function(p){ T.list.forEach(function(q){ if (q.t > p.t && q.t - p.t <= 43200000 && (!drop || p.v - q.v > drop[0])) drop = [p.v - q.v, p, q]; }); });
    if (drop && drop[0] >= 20) m.push([drop[1].t, Math.round(drop[0]) + '\u00b0', 'How far it fell in the next ' + Math.round((drop[2].t - drop[1].t) / 3600000) + ' hours']);
  }
  if (G && G.hours && G.max.hi >= 10) m.push([G.max.t, Math.round(G.max.hi) + ' mph', 'The strongest gust']);
  if (R && R.top && R.top.v >= .05) m.push([R.top.t, wkNum(R.top.v, 2) + ' in', 'The hardest hour of rain']);
  if (H && H.long && H.long[1] - H.long[0] > 600000) m.push([H.long[0], Math.round((H.long[1] - H.long[0]) / 60000) + ' min', 'The furnace\u2019s longest run']);
  if (L && L.top && L.top.v > 0) m.push([L.top.t, wkNum(L.sum) + (L.sum === 1 ? ' strike' : ' strikes'), 'Lightning around us, most of it now']);
  return m.sort(function(p, q){ return p[0] - q[0]; });
}
function weekBest(D){
  var m = weekMoments(D); if (!m.length) return '<p class="wk-s">Nothing was recorded this week.</p>';
  return '<ol class="wk-best">' + m.map(function(x, i){ return '<li style="animation-delay:' + (i * 140 + 150) + 'ms"><time>' + wkWhen(x[0]) + '</time><b>' + x[1] + '</b><span>' + x[2] + '</span></li>'; }).join('') + '</ol>';
}
function weekTable(D){
  var out = [], no = 'no record', v = function(o, f){ return o && o.hours > 0 ? f(o) + (o.full ? '' : '<i> ' + wkMiss(o) + '</i>') : no; }, row = function(n, m, f){ out.push([n, m === undefined ? '\u2026' : m === null ? 'no answer' : v(m.now, f), m ? v(m.was, f) : m === null ? 'no answer' : '\u2026']); }, sum = function(d, u){ return function(o){ return wkNum(o.sum, d) + u; }; };
  row('Outside', D.out, function(o){ return Math.round(o.min.lo) + '\u00b0 to ' + Math.round(o.max.hi) + '\u00b0'; }); row('Inside, average', D.ins, function(o){ return Math.round(o.mean) + '\u00b0'; });
  row('Furnace', D.heat, sum(1, ' h')); row('Gas', D.gas, sum(1, ' ccf')); row('Electric', D.power, sum(0, ' kWh'));
  row('Water', D.water, sum(0, ' gal')); row('Rain', D.rain, sum(2, ' in')); row('Strongest gust', D.gust, function(o){ return Math.round(o.max.hi) + ' mph'; });
  return '<table class="wk-tab"><thead><tr><th scope="col"><span class="wk-hid">What</span></th><th scope="col">This week</th><th scope="col">Before</th></tr></thead><tbody>' + out.map(function(r){ return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('') + '</tbody></table>'
    + '<p class="wk-m">' + wkSpan(D.b, 1) + ', beside ' + wkSpan(D.b, 0) + '. All of it from the house\u2019s own sensors and meters.</p>'
    + '<button type="button" class="wk-bills" onclick="weekClose();billsGo()">What will the bills be?</button>';
}

// ── the pictures ─────────────────────────────────────────────────────────────────────────────────────────────────
// Every picture is drawn at the size it has on this screen. Reading one: point at it, or touch it.
function wkBox(v){ var w = v.clientWidth || 340, h = v.clientHeight || 260, f = w > 720 ? 24 : w > 480 ? 18 : 13; v.setAttribute('viewBox', '0 0 ' + w + ' ' + h); v.style.fontSize = f + 'px'; return { w: w, h: h, f: f }; }
function wkT(x, y, s, a, c){ return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (a ? ' text-anchor="' + a + '"' : '') + (c ? ' class="' + c + '"' : '') + '>' + s + '</text>'; }
function wkTop(x, y, w, h, r){ r = Math.min(r, w / 2, h); return 'M' + x.toFixed(1) + ' ' + (y + h).toFixed(1) + 'v' + (-(h - r)).toFixed(1) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (w - 2 * r).toFixed(1) + 'q' + r + ' 0 ' + r + ' ' + r + 'v' + (h - r).toFixed(1) + 'z'; }
function wkTap(v, n, at, say, mark){   // the reading under the picture
  var rd = v.parentNode.querySelector('.wk-read'), rest = rd ? rd.textContent : '';
  var f = function(e){ var q = v.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, at(e.clientX - q.left, e.clientY - q.top))); if (rd) rd.textContent = wkTie(say(i)); if (mark) mark(i); };
  v.onpointermove = function(e){ if (e.pointerType === 'mouse') f(e); }; v.onclick = f; v.onpointerleave = function(e){ if (e.pointerType === 'mouse') { if (rd) rd.textContent = rest; if (mark) mark(-1); } };
}
function wkTemp(v, L, b, cover){
  var z = wkBox(v), f = z.f, top = cover ? 6 : f * 2.4, base = z.h - (cover ? 0 : f * 2.2), a = b[7], e = b[14], lo = Math.min.apply(null, L.map(function(p){ return p.lo; })), hi = Math.max.apply(null, L.map(function(p){ return p.hi; }));
  var X = function(t){ return (t - a) / (e - a) * z.w; }, Y = function(k){ return top + (hi - k) / ((hi - lo) || 1) * (base - top - (cover ? z.h * .35 : f * 1.6)); }, seg = [], h = '';
  L.forEach(function(p, i){ if (!i || p.t - L[i - 1].t > 7200000) seg.push([]); seg[seg.length - 1].push(p); });   // a gap stays a gap
  h += '<defs><linearGradient id="wkG" gradientUnits="userSpaceOnUse" x1="0" y1="' + Y(hi) + '" x2="0" y2="' + Y(lo) + '"><stop offset="0" stop-color="var(--ch-warm)"/><stop offset="1" stop-color="var(--ch-cool)"/></linearGradient></defs>';
  if (!cover) for (var i = 0; i < 7; i++) h += (i ? '<path d="M' + X(b[7 + i]).toFixed(1) + ' ' + top + 'V' + base + '" stroke="var(--border)"/>' : '') + wkT((X(b[7 + i]) + X(b[8 + i])) / 2, z.h - f * .5, wkDate(b[7 + i], { weekday: 'short' }), 'middle');
  seg.forEach(function(s){ var d = 'M' + s.map(function(p){ return X(p.t + 1800000).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join('L');
    h += '<path class="wk-fade" d="' + d + 'L' + X(s[s.length - 1].t + 1800000).toFixed(1) + ' ' + base + 'L' + X(s[0].t + 1800000).toFixed(1) + ' ' + base + 'Z" fill="url(#wkG)" opacity="' + (cover ? .16 : .12) + '"/><path class="wk-line" pathLength="1" d="' + d + '" fill="none" stroke="url(#wkG)" stroke-width="' + (z.w > 620 ? 4 : 3) + '" stroke-linejoin="round" stroke-linecap="round"/>'; });
  if (!cover) {
    var mk = function(p, k, up, c){ var x = X(p.t + 1800000), y = Y(k), tx = Math.max(f * 1.4, Math.min(z.w - f * 1.4, x)); return '<g class="wk-late"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6" fill="' + c + '" stroke="var(--bg)" stroke-width="2"/>' + wkT(tx, y + (up ? -f * .8 : f * 1.6), Math.round(k) + '\u00b0', 'middle', 'wk-b') + '</g>'; };
    h += mk(L.reduce(function(m, p){ return p.hi > m.hi ? p : m; }), hi, 1, 'var(--ch-warm)') + mk(L.reduce(function(m, p){ return p.lo < m.lo ? p : m; }), lo, 0, 'var(--ch-cool)') + '<g class="wk-cur"></g>';
  }
  v.innerHTML = h;
  if (!cover) wkTap(v, L.length, function(x){ var t = a + x / z.w * (e - a) - 1800000, k = 0; L.forEach(function(p, i){ if (Math.abs(p.t - t) < Math.abs(L[k].t - t)) k = i; }); return k; }, function(i){ return wkWhen(L[i].t) + ': ' + Math.round(L[i].v) + '\u00b0'; },
    function(i){ v.querySelector('.wk-cur').innerHTML = i < 0 ? '' : '<path d="M' + X(L[i].t + 1800000).toFixed(1) + ' ' + top + 'V' + base + '" stroke="var(--text)"/><circle cx="' + X(L[i].t + 1800000).toFixed(1) + '" cy="' + Y(L[i].v).toFixed(1) + '" r="5" fill="var(--text)" stroke="var(--bg)" stroke-width="2"/>'; });
}
// l = [{ v, w: the week before, a: under the bar, b: a second line, say, dim, tag, part and wp: this one (the week before) was read only in part }]. down = they hang from the top, like rain.
var WK_DASH = 'Dashed: a day that was read only in part.';
function wkBars(v, l, col, d, note, key, down){
  var rd = v.parentNode.querySelector('.wk-read'); if (rd) rd.textContent = [l.some(function(p){ return p.part || p.wp; }) ? WK_DASH : '', note].filter(Boolean).join(' ');
  var z = wkBox(v), f = z.f, two = l.some(function(p){ return p.b; }), foot = f * (two ? 3.4 : 2), head = f * (key ? 3.6 : 1.8), max = Math.max.apply(null, l.map(function(p){ return Math.max(p.v || 0, p.w || 0); })) || 1, step = z.w / l.length, day = l.length < 10;
  var bw = Math.min(day ? (key ? 30 : 64) : 24, (step - (key ? 10 : 4)) / (key ? 2 : 1) - 1), H = z.h - foot - head, base = down ? f * .6 : z.h - foot, h = '<path d="M0 ' + base + 'H' + z.w + '" stroke="var(--border)"/>';
  if (key) h += '<rect x="0" y="' + f * .3 + '" width="' + f * .8 + '" height="' + f * .8 + '" rx="3" fill="' + col + '"/>' + wkT(f * 1.3, f * 1.05, key[0]) + '<rect x="' + f * 8 + '" y="' + f * .3 + '" width="' + f * .8 + '" height="' + f * .8 + '" rx="3" fill="var(--muted)" opacity=".7"/>' + wkT(f * 9.3, f * 1.05, key[1]);
  l.forEach(function(p, i){
    var x = (i + .5) * step, one = function(val, bx, c, delay, dim, part){ var bh = val / max * H; if (bh < 1) return ''; var dd = 'style="animation-delay:' + delay + 'ms"' + (dim ? ' opacity="' + dim + '"' : '') + (part ? ' fill-opacity=".18" stroke="' + c + '" stroke-width="2" stroke-dasharray="6 5"' : ''); return down ? '<g transform="translate(0 ' + 2 * base + ') scale(1 -1)"><path class="wk-bar" ' + dd + ' d="' + wkTop(bx, base - bh, bw, bh, 8) + '" fill="' + c + '"/></g>' : '<path class="wk-bar" ' + dd + ' d="' + wkTop(bx, base - bh, bw, bh, day ? 8 : 4) + '" fill="' + c + '"/>'; };
    var dl = Math.round(i * 420 / l.length);
    if (p.v != null) h += one(p.v, key ? x - bw - 1 : x - bw / 2, col, dl, p.dim ? .5 : 0, p.part);
    if (p.w != null && key) h += one(p.w, x + 1, 'var(--muted)', dl + 160, .7, p.wp);
    if (p.v == null || p.part && p.v / max * H < 1) h += wkT(x, down ? base + f * 1.4 : base - f * .5, day ? '\u2014' : '', 'middle');
    else if ((day || p.tag) && p.v > 0 && !(p.v < .05 && d === 1)) { var bh = p.v / max * H, lx = p.tag ? Math.max(f * 1.2, Math.min(z.w - f * 1.2, x)) : key ? x - bw / 2 - 1 : x; h += wkT(lx, down ? base + bh + f * 1.4 : base - bh - f * .5, wkNum(p.v, d), 'middle', 'wk-b wk-late'); }
    var ay = down ? z.h - f * .5 : z.h - foot + f * 1.45; if (p.a) h += wkT(day ? x : x - bw / 2, ay, p.a, day ? 'middle' : 'start'); if (p.b) h += wkT(x, ay + f * 1.35, p.b, 'middle');
  });
  v.innerHTML = h; wkTap(v, l.length, function(x){ return Math.floor(x / step); }, function(i){ return l[i].say; });
}
// The house, with what it was inside, and beside it what it was outside.
function wkHouse(v, i, o){
  var z = wkBox(v), s = Math.min(z.w / 400, z.h / 300), x = (z.w - 400 * s) / 2, y = (z.h - 300 * s) / 2;
  v.innerHTML = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path class="wk-fade" d="M40 150L145 62L250 150V280H40Z" fill="var(--ch-warm)" opacity=".14"/>'
    + '<path class="wk-line" pathLength="1" d="M8 280H392M40 280V150M22 165L145 62L268 165M250 150V280M196 104V70H218V123" fill="none" stroke="var(--text)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<g class="wk-late"><text x="145" y="222" text-anchor="middle" class="wk-h">' + i + '\u00b0</text><text x="145" y="250" text-anchor="middle" class="wk-l">inside</text><text x="330" y="222" text-anchor="middle" class="wk-h">' + o + '\u00b0</text><text x="330" y="250" text-anchor="middle" class="wk-l">outside</text></g></g>';
}
function wkTanks(v, l){
  var z = wkBox(v), f = z.f, tw = Math.min(200, z.w * .38), H = z.h - f * 2.6, gap = Math.min(70, z.w * .1), x0 = (z.w - tw * 2 - gap) / 2, max = Math.max(l[0][0], l[1][0] || 0) * 1.25 || 1, h = '<defs>';
  l.forEach(function(p, i){ h += '<clipPath id="wkC' + i + '"><rect x="' + (x0 + i * (tw + gap)) + '" y="2" width="' + tw + '" height="' + (H - 4) + '" rx="22"/></clipPath>'; }); h += '</defs>';
  l.forEach(function(p, i){
    var x = x0 + i * (tw + gap), y = H - (p[0] || 0) / max * H, w = tw / 2, wave = 'M' + (x - tw) + ' ' + y; for (var k = 0; k < 6; k++) wave += 'q' + w / 2 + ' ' + (k % 2 ? 7 : -7) + ' ' + w + ' 0';
    if (p[0] != null) h += '<g clip-path="url(#wkC' + i + ')"><g class="wk-rise" style="animation-delay:' + i * 200 + 'ms"><path class="wk-wave" style="--w:' + tw + 'px" d="' + wave + 'V' + (H + 10) + 'H' + (x - tw) + 'Z" fill="' + (i ? 'var(--muted)' : 'var(--ch-cool)') + '" opacity="' + (i ? .7 : .85) + '"/></g></g>';
    h += '<rect x="' + x + '" y="2" width="' + tw + '" height="' + (H - 4) + '" rx="22" fill="none" stroke="var(--border)" stroke-width="2"/>' + wkT(x + tw / 2, p[0] == null ? H / 2 : y - f * .9, p[0] == null ? 'no record' : wkNum(p[0]), 'middle', p[0] == null ? '' : 'wk-b wk-late') + wkT(x + tw / 2, z.h - f * .5, p[1], 'middle');
  });
  v.innerHTML = h;
}
// One streak a day: the longer, the harder it blew.
function wkWind(v, l){
  var rd = v.parentNode.querySelector('.wk-read'); if (rd && l.some(function(p){ return p.part; })) rd.textContent = WK_DASH;
  var z = wkBox(v), f = z.f, row = z.h / l.length, left = f * 3.2, right = f * 3.4, max = Math.max.apply(null, l.map(function(p){ return p.v || 0; })) || 1, h = '';
  l.forEach(function(p, i){ var y = (i + .5) * row, w = (p.v || 0) / max * (z.w - left - right), a = Math.min(7, row * .16);
    h += wkT(0, y + f * .35, p.a);
    if (p.v == null) { h += wkT(left, y + f * .35, 'not read'); return; }
    var d = 'M' + left + ' ' + y; for (var k = 0, n = Math.max(1, Math.round(w / 60)); k < n; k++) d += 'q' + w / n / 2 + ' ' + (k % 2 ? a : -a) * 2 + ' ' + w / n + ' 0';
    h += '<path ' + (p.part ? 'class="wk-late" stroke-dasharray="4 12"' : 'class="wk-line" pathLength="1" style="animation-delay:' + i * 90 + 'ms"') + ' d="' + d + '" fill="none" stroke="var(--ch-cool)" stroke-width="' + (z.w > 620 ? 6 : 4) + '" stroke-linecap="round"' + (p.v === max ? '' : ' opacity=".55"') + '/>' + wkT(left + w + f * .8, y + f * .35, Math.round(p.v), '', 'wk-b wk-late'); });
  v.innerHTML = h; wkTap(v, l.length, function(x, y){ return Math.floor(y / row); }, function(i){ return l[i].say; });
}
function wkRows(v, l){
  var z = wkBox(v), f = z.f, row = Math.min(z.h / l.length, f * 5.2), max = l[0].n, y0 = (z.h - row * l.length) / 2, h = '';
  l.forEach(function(p, i){ var y = y0 + i * row, w = Math.max(6, p.n / max * (z.w - f * 3.5)), t = Math.min(18, row * .26); h += wkT(0, y + f * 1.2, escHtml(p.name), '', 'wk-b') + '<rect class="wk-wide" style="animation-delay:' + i * 110 + 'ms" x="0" y="' + (y + f * 1.9) + '" width="' + w.toFixed(1) + '" height="' + t + '" rx="' + Math.min(6, t / 2) + '" fill="var(--gold)"/>' + wkT(w + f * .7, y + f * 1.9 + t / 2 + f * .36, wkNum(p.n), '', 'wk-late'); });
  v.innerHTML = h;
}

// ── reading the house ────────────────────────────────────────────────────────────────────────────────────────────
function weekLoad(){
  var b = weekDays(Date.now()), D = WEEK.d;
  if (!D || D.b[14] !== b[14]) D = WEEK.d = { b: b };
  var from = new Date(b[0] - 3600000).toISOString(), to = new Date().toISOString(), S = WEEK.STAT;
  var set = function(k, v){ if (WEEK.d !== D) return; D[k] = v; if (WEEK.open) weekShow(true); }, want = function(k){ if (D[k] != null || (WEEK.busy || {})[k]) return false; (WEEK.busy = WEEK.busy || {})[k] = 1; D[k] = undefined; return true; }, done = function(k){ delete WEEK.busy[k]; };
  var states = function(){ return states.p = states.p || haFetch('/api/states', { signal: AbortSignal.timeout(25000) }).then(function(r){ return r.ok ? r.json() : null; }).then(function(l){ return Array.isArray(l) ? l : null; }).catch(function(){ return null; }); };
  var isAway = function(id){ return !id ? Promise.resolve(false) : states().then(function(l){ var s = l && l.filter(function(x){ return x.entity_id === id; })[0]; return !s || !(Date.now() - Date.parse(s.state) < 10800000); }); };   // three hours without a word
  var jobs = Object.keys(S).filter(want).map(function(k){ return function(){
    return Promise.resolve(haStatsFetch(S[k][0], from, to, 'hour')).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ return j && Array.isArray(j.statistics) ? j.statistics : null; }, function(){ return null; })
      
      .then(function(l){ return k in { out: 1, ins: 1, gust: 1 } ? weekRead(l, b, S[k][1], S[k][2]) : isAway(S[k][3]).then(function(away){ return weekMeter(l, b, S[k][1], S[k][2], away); }); }).then(function(v){ done(k); set(k, v); }); }; });
  var hist = function(a, z, ids, more){ return haFetch('/api/history/period/' + new Date(a).toISOString() + '?end_time=' + encodeURIComponent(new Date(z).toISOString()) + '&filter_entity_id=' + ids + (more || ''), { signal: AbortSignal.timeout(25000) }).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); };
  if (want('doors')) jobs.push(function(){
    return states().then(function(all){
      if (!all) return null;
      var d = hccDoorSensors(all).filter(function(s){ return !/mailbox|leak|fridge/.test(s.entity_id); }).map(function(s){ return [s.entity_id, String(s.attributes.friendly_name || s.entity_id).replace(/ Contact$/i, '').replace(/ Door Door$/i, ' door').replace(/^Garage man/i, 'Garage side').replace(/^Back deck/i, 'Deck')]; });   // the same doors as on "The day at 301"
      if (all.some(function(s){ return s.entity_id === 'binary_sensor.garage_door_down_contact'; })) d.push(['binary_sensor.garage_door_down_contact', 'Garage door']);
      if (!d.length) return [];
      return hist(b[7], b[14], d.map(function(x){ return x[0]; }).join(','), '&minimal_response&no_attributes').then(function(h){ if (!Array.isArray(h)) return null; return d.map(function(x){ var o = weekDoor(h.filter(function(l){ return l.length && l[0].entity_id === x[0]; })[0], b[7], b[14]); o.name = x[1]; return o; }); });
    }).catch(function(){ return null; }).then(function(d){ done('doors'); set('doors', d); }); });
  // Fourteen questions, one a day. A day the house did not answer for is asked again when the page is opened again, the others are kept.
  var again = D.heat && D.heat.was.mute + D.heat.now.mute > 0 && !(WEEK.busy || {}).heat; if (again) (WEEK.busy = WEEK.busy || {}).heat = 1;
  if (want('heat') || again) { var H = D.heatDays = D.heatDays || [], left = 0; for (var i = 13; i >= 0; i--) if (!H[i] && H[i] !== null) { left++; (function(n){ jobs.push(function(){ return hist(b[n], b[n + 1], 'climate.hcc_thermostat').then(function(h){
    H[n] = !Array.isArray(h) ? false : !h[0] ? null : h[0].map(function(x){ return { last_updated: x.last_updated || x.last_changed, state: x.state, attributes: { hvac_action: (x.attributes || {}).hvac_action } }; });
    if (!--left) { done('heat'); set('heat', weekHeat(H, b)); } }); }); })(i); } if (!left) { done('heat'); D.heat = weekHeat(H, b); } }
  WEEK.at = Date.now(); var next = function(){ var j = jobs.shift(); return j && WEEK.open && getHaToken() ? j().then(next) : 0; };   // four questions at a time
  if (!jobs.length) return Promise.resolve();
  return Promise.all([next(), next(), next(), next()]).then(function(){ if (!jobs.length) return; WEEK.busy = {}; if (WEEK.open && getHaToken()) return weekLoad(); });   // closed before all was read: the rest is asked when it is opened again
}

// ── the page ─────────────────────────────────────────────────────────────────────────────────────────────────────
var WEEK_CSS = '.wk{position:fixed;top:0;right:0;bottom:0;left:0;z-index:9000;display:flex;flex-direction:column;background:var(--bg);color:var(--text);font-family:var(--font);overflow:hidden;-webkit-user-select:none;user-select:none}.wk[hidden]{display:none}'
  + '.wk-top{position:relative;z-index:2;display:flex;align-items:center;gap:14px;padding:calc(12px + env(safe-area-inset-top)) 18px 0}.wk-seg{flex:1;display:flex;gap:5px}.wk-seg i{flex:1;height:4px;border-radius:2px;background:var(--dim);overflow:hidden}.wk-seg i:after{content:"";display:block;height:100%;width:0;background:var(--text);border-radius:2px}.wk-seg i.on:after{width:100%}.wk.play .wk-seg i.now:after{animation:wkFill var(--turn) linear both}'
  + '.wk button{min-width:52px;min-height:52px;border:1px solid var(--border);border-radius:26px;background:var(--card);color:var(--text);font:600 17px/1 var(--font);cursor:pointer;touch-action:manipulation}.wk button:focus-visible{outline:3px solid var(--gold);outline-offset:3px}.wk button:disabled{opacity:.35;cursor:default}.wk svg.wk-i{width:22px;height:22px;vertical-align:-5px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}'
  + '.wk-stage{position:relative;flex:1;min-height:0;touch-action:pan-y}.wk-p{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;gap:14px;padding:22px 22px 8px;overflow-x:hidden;overflow-y:auto}.wk:before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:radial-gradient(ellipse 75% 80% at 88% 8%,var(--c),transparent);opacity:.14;pointer-events:none}.wk:focus{outline:none}.wk-stage{z-index:0}'
  + '.wk-w{flex:none}.wk-w p{margin:0}.wk-k{font-size:17px;font-weight:700;color:var(--muted)}.wk-n{margin:6px 0 10px!important;font-size:clamp(58px,19vw,120px);font-weight:700;line-height:.98;letter-spacing:-.045em}.wk-n small{font-size:.38em;font-weight:600;letter-spacing:-.01em;color:var(--muted)}.wk-n.word{font-size:clamp(40px,11.5vw,96px);letter-spacing:-.035em}.wk-s{font-size:21px;line-height:1.35;font-weight:500}.wk-c{margin-top:10px!important;font-size:17px;line-height:1.4;color:var(--muted)}.wk-m{margin-top:8px!important;font-size:15px;line-height:1.4;color:var(--muted)}.wk-w p:empty{display:none}'
  + '.wk-g{flex:1;min-height:230px;display:flex;flex-direction:column}.wk-g svg{display:block;flex:1;width:100%;min-height:0;height:0;overflow:visible}.wk-g text{font:600 1em var(--font);fill:var(--muted)}.wk-g text.wk-b{fill:var(--text);font-weight:700}.wk-g text.wk-h{font-size:58px;font-weight:700;letter-spacing:-2px;fill:var(--text)}.wk-g text.wk-l{font-size:19px}.wk-read{min-height:24px;margin-top:6px;font-size:15px;line-height:24px;color:var(--muted);text-align:center}'
  + '.wk-p.cover{justify-content:flex-end;padding-bottom:0}.wk-p.cover .wk-w{margin:auto 0}.wk-p.cover .wk-n{font-size:clamp(56px,17vw,150px)}.wk-p.cover .wk-g{flex:none;height:38%;min-height:120px;margin:0 -22px}.wk-p.cover .wk-read{display:none}.wk-p.cover .wk-go{margin-top:22px;padding:0 28px;font-size:19px;min-height:60px;border-radius:30px;background:var(--text);color:var(--bg);border-color:var(--text)}'
  + '.wk-best{flex:1;list-style:none;margin:0;padding:0 0 0 22px;border-left:3px solid var(--border);display:flex;flex-direction:column;justify-content:space-around;gap:12px}.wk-best li{position:relative;display:grid;grid-template-columns:minmax(96px,auto) 1fr;column-gap:16px;align-items:baseline;animation:wkIn .6s ease both}.wk-best li:before{content:"";position:absolute;left:-32px;top:50%;margin-top:-8px;box-sizing:content-box;width:11px;height:11px;border-radius:50%;background:var(--gold);border:3px solid var(--bg)}.wk-best time{grid-column:1/-1;font-size:14px;color:var(--muted)}.wk-best b{font-size:30px;line-height:1.1;letter-spacing:-.02em}.wk-best span{font-size:17px;line-height:1.3}'
  + '.wk-tab{width:100%;border-collapse:collapse;font-size:16px}.wk-tab th,.wk-tab td{padding:11px 0;border-bottom:1px solid var(--border);text-align:right;font-weight:500;font-variant-numeric:tabular-nums}.wk-tab th[scope=row]{text-align:left;font-weight:600}.wk-tab td:nth-child(2){font-weight:700}.wk-tab td:nth-child(3),.wk-tab thead th{color:var(--muted)}.wk-tab i{display:block;font-size:12px;font-style:normal;font-weight:500;color:var(--muted)}.wk .wk-bills{margin-top:12px;padding:0 24px}.wk-hid{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
  + '.wk-bot{position:relative;z-index:2;display:flex;align-items:center;justify-content:center;gap:12px;padding:10px 18px calc(12px + env(safe-area-inset-bottom))}.wk-bot span{position:absolute;right:16px;font-size:14px;color:var(--muted)}.wk-bot .wk-pl{min-width:120px;padding:0 20px}'
  + '@media(min-width:760px){.wk-p{padding:30px 48px 10px}.wk-p.cover .wk-g{margin:0 -48px}.wk-k{font-size:22px}.wk-s{font-size:27px}.wk-c{font-size:21px}.wk-m{font-size:18px}.wk-read{font-size:18px}.wk-g text.wk-h{font-size:58px}.wk-best time{font-size:17px}.wk-best b{font-size:42px}.wk-best li{grid-template-columns:190px 1fr}.wk-best span{font-size:23px}.wk-tab{font-size:21px}.wk-tab i{display:inline;font-size:15px}.wk-top{padding-left:48px;padding-right:48px}.wk-bot span{right:48px;font-size:17px}}'
  + '@media(min-width:1000px) and (orientation:landscape){.wk-p{flex-direction:row;align-items:stretch;gap:56px;padding:20px 64px 10px}.wk-p:not(.cover) .wk-w{width:37%;align-self:center}.wk-g{min-height:0;padding:12px 0}.wk-n{font-size:clamp(72px,8vw,150px)}.wk-p.cover .wk-n.word{font-size:clamp(56px,11vw,150px)}.wk-p .wk-n.word{font-size:clamp(44px,5vw,110px)}.wk-p.cover{flex-direction:column;gap:0}.wk-p.cover .wk-w{width:auto}.wk-p.cover .wk-g{margin:0 -64px;height:42%;padding:0}.wk-x{flex:1;display:flex;flex-direction:column;justify-content:center}.wk-s{font-size:clamp(24px,1.9vw,38px)}.wk-top{padding-left:64px;padding-right:64px}.wk-bot span{right:64px}.wk-tab th,.wk-tab td{padding:clamp(7px,1.1vh,16px) 0}.wk-best{flex:none;height:100%}}'
  + '@media(min-width:1300px){.wk-n{font-size:clamp(84px,9vw,170px)}.wk-top{gap:20px}.wk-seg i{height:6px;border-radius:3px}.wk button{min-width:64px;min-height:64px;border-radius:32px;font-size:22px}.wk-bot .wk-pl{min-width:150px}.wk-p.cover .wk-go{font-size:24px;min-height:68px;border-radius:34px;padding:0 34px}.wk-bot span{font-size:24px}.wk-best time{font-size:22px}.wk-best span{font-size:26px}.wk-tab i{font-size:20px}.wk-read,.wk-m{line-height:30px}.wk-read,.wk-m{font-size:20px}.wk-c{font-size:24px}.wk-tab{font-size:25px}.wk-k{font-size:26px}}'
  + '@media(min-width:1000px) and (max-height:800px){.wk-best{gap:4px}.wk-best b{font-size:32px}.wk-best time{font-size:15px}.wk-best span{font-size:21px}}html.kiosk .wk-top{padding-right:400px}html.kiosk .wk-close{display:none}'
  + '@media(max-height:560px){.wk-p.cover .wk-g{height:30%;min-height:70px}.wk-g{min-height:200px}}'
  + '@keyframes wkFill{from{width:0}to{width:100%}}@keyframes wkIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}@keyframes wkNext{from{opacity:0;transform:translateX(36px)}to{opacity:1;transform:none}}@keyframes wkPrev{from{opacity:0;transform:translateX(-36px)}to{opacity:1;transform:none}}@keyframes wkOut{to{opacity:0}}@keyframes wkGrow{from{transform:scaleY(0)}to{transform:none}}@keyframes wkWide{from{transform:scaleX(0)}to{transform:none}}@keyframes wkDraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes wkRise{from{transform:translateY(100%)}to{transform:none}}@keyframes wkWave{to{transform:translateX(var(--w))}}@keyframes wkFade{from{opacity:0}}'
  + '@media(prefers-reduced-motion:no-preference){.wk-p.next{animation:wkNext .55s cubic-bezier(.2,.7,.2,1) both}.wk-p.prev{animation:wkPrev .55s cubic-bezier(.2,.7,.2,1) both}.wk-p.out{animation:wkOut .25s ease both;pointer-events:none}.wk-bar{transform-box:fill-box;transform-origin:50% 100%;animation:wkGrow .9s cubic-bezier(.2,.7,.2,1) both}.wk-wide{transform-box:fill-box;transform-origin:0 50%;animation:wkWide .9s cubic-bezier(.2,.7,.2,1) both}.wk-line{stroke-dasharray:1;animation:wkDraw 1.8s cubic-bezier(.4,.1,.2,1) both}.wk-fade{animation:wkFade 1.6s ease .5s both}.wk-late{animation:wkFade .7s ease .9s both}.wk-rise{transform-box:fill-box;animation:wkRise 1.4s cubic-bezier(.2,.7,.2,1) both}.wk-wave{animation:wkWave 6s linear infinite}}'
  + '@media(prefers-reduced-motion:reduce){.wk-p.out{display:none}.wk-best li,.wk.play .wk-seg i.now:after{animation:none}.wk.play .wk-seg i.now:after{width:100%}}';
var WEEK_ICO = { x: 'M5 5L19 19M19 5L5 19', l: 'M15 5L8 12L15 19', r: 'M9 5L16 12L9 19', p: 'M8 5V19L19 12Z', s: 'M8 5V19M16 5V19' };
function wkIco(k){ return '<svg class="wk-i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + WEEK_ICO[k] + '"/></svg>'; }

function weekOpen(){
  if (!getHaToken()) { WEEK.d = null; return; }   // signed out: no page, no question to the house
  var box = fpEl('week');
  if (!box) {
    var css = document.createElement('style'); css.textContent = WEEK_CSS; document.head.appendChild(css);
    box = document.createElement('div'); box.id = 'week'; box.tabIndex = -1; box.className = 'wk'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'This week at 301');
    box.style.setProperty('--turn', WEEK.TURN + 'ms');
    box.innerHTML = '<div class="wk-top"><div class="wk-seg" aria-hidden="true"></div><button type="button" class="wk-close" aria-label="Close the week">' + wkIco('x') + '</button></div><div class="wk-stage" aria-live="polite"></div>'
      + '<div class="wk-bot"><button type="button" class="wk-back" aria-label="The page before">' + wkIco('l') + '</button><button type="button" class="wk-pl"></button><button type="button" class="wk-fwd" aria-label="The next page">' + wkIco('r') + '</button><span></span></div>';
    document.body.appendChild(box); weekWire(box);
  }
  WEEK.back = document.activeElement; WEEK.open = true; WEEK.i = 0; WEEK.sig = ''; box.hidden = false; WEEK.roll = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
  var done = weekLoad(); weekShow(false); box.focus({ preventScroll: true }); return done;
}
function weekClose(){ var box = fpEl('week'); if (!box || !WEEK.open) return; weekPlay(false); WEEK.open = false; box.hidden = true; box.querySelector('.wk-stage').innerHTML = ''; document.documentElement.style.overflow = WEEK.roll || ''; if (WEEK.back && WEEK.back.focus) WEEK.back.focus({ preventScroll: true }); }
function weekWire(box){
  var q = function(s){ return box.querySelector(s); }, stage = q('.wk-stage'), down = null;
  q('.wk-close').onclick = weekClose; q('.wk-back').onclick = function(){ weekPlay(false); weekTurn(-1); }; q('.wk-fwd').onclick = function(){ weekPlay(false); weekTurn(1); }; q('.wk-pl').onclick = function(){ weekPlay(!WEEK.play); };
  // A finger: swipe to turn, or touch the right or the left of the page. The app under this page has its own swipes, they must not hear it.
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(n){ box.addEventListener(n, function(e){ e.stopPropagation(); }, { passive: true }); });
  stage.addEventListener('pointerdown', function(e){ down = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, t: Date.now() } : null; });
  stage.addEventListener('pointercancel', function(){ down = null; });
  stage.addEventListener('pointerup', function(e){
    var d = down; down = null; if (!d) return; var dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) { weekPlay(false); weekTurn(dx < 0 ? 1 : -1); return; }
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10 || Date.now() - d.t > 600 || e.target.closest('.wk-g svg,button,table')) return;
    weekPlay(false); weekTurn(e.clientX < innerWidth * .3 ? -1 : 1);
  });
  document.addEventListener('keydown', function(e){
    if (!WEEK.open) return; var k = e.key, b;
    if (k === 'Escape') weekClose(); else if (k === 'ArrowRight' || k === 'PageDown') { weekPlay(false); weekTurn(1); } else if (k === 'ArrowLeft' || k === 'PageUp') { weekPlay(false); weekTurn(-1); }
    else if (k === 'Tab') { b = Array.prototype.filter.call(box.querySelectorAll('button'), function(x){ return !x.disabled; }); var n = b.indexOf(document.activeElement); b[(n + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus(); }
    else if ((k === 'Enter' || k === ' ') && !e.target.closest('button')) { if (!WEEK.play && WEEK.cards[WEEK.i].cover) weekTurn(1); weekPlay(!WEEK.play); }
    else return;
    e.preventDefault();
  }, true);
  document.addEventListener('visibilitychange', function(){ if (!WEEK.open || !WEEK.play) return; if (document.hidden) { clearTimeout(WEEK.play); WEEK.play = -1; } else weekPlay(true); });   // nobody is looking: it waits, and goes on when the screen is back
  var t; window.addEventListener('resize', function(){ if (!WEEK.open) return; clearTimeout(t); t = setTimeout(weekDrawNow, 150); });
}
function weekPlay(on){
  clearTimeout(WEEK.play); WEEK.play = 0; var box = fpEl('week'); if (!box) return;
  if (on) WEEK.play = setTimeout(function(){ if (!WEEK.open) return; if (weekKiosk() && WEEK.i === WEEK.cards.length - 1) { weekClose(); return; } weekTurn(1, true); weekPlay(true); }, WEEK.TURN);
  box.classList.toggle('play', !!on); var b = box.querySelector('.wk-pl'); if (b.getAttribute('data-on') !== String(!!on)) { b.setAttribute('data-on', !!on); b.innerHTML = wkIco(on ? 's' : 'p') + (on ? ' Pause' : ' Play'); b.setAttribute('aria-label', on ? 'Pause' : 'Play: the pages turn by themselves'); }
  box.querySelector('.wk-stage').setAttribute('aria-live', on ? 'off' : 'polite');
}
// The wall screen turns through the app by itself and stops while somebody uses it: turning a page here counts as that.
// After the last page the week closes there, and the wall screen goes on with its round.
function weekKiosk(){ return document.documentElement.classList.contains('kiosk'); }
function weekTurn(s, round){ if (weekKiosk()) document.dispatchEvent(new Event('mousemove')); var n = WEEK.cards.length, i = WEEK.i + s; if (round) i = (i + n) % n; if (i < 0 || i >= n) return; WEEK.i = i; weekShow(false, s < 0 ? 'prev' : 'next'); }
function weekDrawNow(){ var c = WEEK.cards[WEEK.i], v = fpEl('week').querySelector('.wk-p:not(.out) .wk-g svg'); if (c && c.draw && v) { if (v.clientHeight < 40) return; c.draw(v); } }
// later = a reading came in: the page that is up is only made again when its own words change.
function weekShow(later, way){
  var box = fpEl('week'), stage = box.querySelector('.wk-stage'), id = WEEK.cards && WEEK.cards[WEEK.i] && WEEK.cards[WEEK.i].id;
  WEEK.cards = weekCards(WEEK.d); if (later && id) { var at = WEEK.cards.map(function(c){ return c.id; }).indexOf(id); WEEK.i = at < 0 ? Math.min(WEEK.i, WEEK.cards.length - 1) : at; }
  var n = WEEK.cards.length, c = WEEK.cards[WEEK.i], body = c.html ? c.html() : '', sig = [c.id, c.n, c.s, c.c, c.m, body, !!c.draw].join('|');
  box.querySelector('.wk-seg').innerHTML = WEEK.cards.map(function(x, i){ return '<i class="' + (i < WEEK.i ? 'on' : i === WEEK.i ? 'on now' : '') + '"></i>'; }).join('');
  box.querySelector('.wk-bot span').textContent = (WEEK.i + 1) + ' / ' + n; box.querySelector('.wk-back').disabled = !WEEK.i; box.querySelector('.wk-fwd').disabled = WEEK.i === n - 1; if (!box.querySelector('.wk-pl').innerHTML) weekPlay(false);
  if (later && sig === WEEK.sig) return; WEEK.sig = sig;
  Array.prototype.slice.call(stage.children).forEach(function(o){ if (o.classList.contains('out') || later) o.remove(); else { o.className += ' out'; setTimeout(function(){ o.remove(); }, 260); } });
  var p = document.createElement('section'); p.className = 'wk-p ' + (c.cover ? 'cover ' : '') + (way || ''); p.setAttribute('data-id', c.id); box.style.setProperty('--c', c.col);
  p.innerHTML = '<div class="wk-w"><p class="wk-k">' + c.k + '</p><p class="wk-n' + (c.cover || c.word ? ' word' : '') + '" role="heading" aria-level="2">' + c.n + '</p><p class="wk-s">' + wkTie(c.s) + '</p><p class="wk-c">' + wkTie(c.c) + '</p><p class="wk-m">' + wkTie(c.m) + '</p>' + (c.cover ? '<button type="button" class="wk-go">' + wkIco('p') + ' Play the week</button>' : '') + '</div>'
    + (body ? '<div class="wk-x">' + wkTie(body) + '</div>' : c.draw ? '<div class="wk-g"><svg role="img" aria-label="' + (c.k + '. ' + c.s).replace(/<[^>]+>/g, '').replace(/"/g, '') + '"></svg><div class="wk-read"></div></div>' : '');
  stage.appendChild(p); if (c.cover) p.querySelector('.wk-go').onclick = function(){ weekTurn(1); weekPlay(true); fpEl('week').querySelector('.wk-pl').focus(); };
  weekDrawNow();
}
