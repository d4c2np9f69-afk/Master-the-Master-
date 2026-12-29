// WHAT WILL THE BILLS BE? (2026-12-25) For electric, gas and water: the billing cycle so far, where it is heading, and the
// last cycle. Opened from the utilities on Home and from "This week at 301", only by somebody who is signed in.
// The forecast is the pace so far, carried to the end of the cycle. How far off that can be is not an opinion: on every
// opening the same sum is done again for every past cycle on record, from the same day on, and the range is the widest miss,
// made wider the fewer cycles there are (by 1 part in as many).
// Fewer than three past cycles like this one, or a miss of more than half: no forecast, and the page says why.
// Weather is not used: tried on the past cycles, it did not come closer than the pace alone.
// Cycle days and rates are the ones in index.html (loadUtilities); scripts/bills-page-test.js fails if they part.
'use strict';
var BILLS = { open: false, d: {}, NEED: 3, WIDE: .5, LIKE: 3, rows: [
  // day = the day the meter is read. off 1: the reading day still belongs to the old cycle. most = more than this in a day cannot be.
  // sent: the company sends the hours later, so a day of nothing is a day not sent yet.
  { k: 'power', n: 'Electric', id: 'smarthub:smarthub_energy_sensor_4501007001_16290', day: 23, off: 1, most: 200, sent: 1, u: 'kWh', d: 0, c: 'var(--gold)', cost: function(v){ return 39.00 + v * 0.11504; }, note: 'With the monthly charge, at the rate on the last bill checked. The fuel part of it changes.' },
  { k: 'gas', n: 'Gas', id: 'sensor.gas_ccf', day: 5, off: 0, most: 60, seen: 'sensor.gas_meter_last_seen', u: 'ccf', d: 1, c: 'var(--ch-warm)', cost: function(v){ return (13.44 + Math.round(v * 1.068) * 1.235) * 1.05; }, note: 'With the monthly charge, at the rate on the last bills checked.' },
  { k: 'water', n: 'Water', id: 'sensor.water_gallons', day: 22, off: 0, most: 5000, seen: 'sensor.water_meter_last_seen', u: 'gallons', d: 0, c: 'var(--ch-cool)', cost: function(v){ return 10.32 + v * 0.00908; }, note: 'Water only, with its monthly charge. Sewer and the rest of that bill are not in it.' }] };

// ── the sums. A day is a number (days since 1970, by the house's calendar), so no clock change is in it.
function billDay(t){ var p = localDay(new Date(t)).split('-'); return Date.UTC(+p[0], p[1] - 1, +p[2]) / 86400000; }
function billName(n){ return new Date(n * 86400000).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).replace(' ', '\u00a0'); }
// One reading a day -> what the counter said at the end of each day; bad = days on which it started again or jumped. null: could not be read.
function billRead(list, C){
  if (!list) return null;
  var m = { v: {}, bad: [], last: null }, was = null;
  list.filter(function(r){ return r && r.sum != null && isFinite(r.sum); }).map(function(r){ return { d: billDay(r.start), s: +r.sum }; }).sort(function(a, b){ return a.d - b.d; }).forEach(function(r){
    if (was) { var up = r.s - was.s; if (C.sent && up === 0) return; if (up < 0 || up > C.most * (r.d - was.d)) m.bad.push(r.d); }
    m.v[r.d] = r.s; m.last = r.d; was = r;
  });
  return m;
}
// What n days from day f on used. null: not known. gone = days without a reading in between.
function billUse(m, C, f, n){
  var a = m.v[f - 1], z = m.v[f + n - 1], gone = 0; if (a == null || z == null) return null;
  if (m.bad.some(function(d){ return d >= f && d < f + n; })) return null;
  for (var i = f; i < f + n; i++) if (m.v[i] == null) gone++;
  return C.sent && gone ? null : z - a;   // the water and gas meters count on by themselves, so a day not heard is in the next one; electric hours not sent are in none
}
function billSum(m, C, today){
  var t = new Date(today * 86400000), at = function(i){ return Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + i, C.day) / 86400000; }, i = 1, past = [];
  while (at(i) + C.off > today) i--;
  var from = at(i), f = from + C.off, N = at(i + 1) - from, r = { from: from, to: at(i + 1), N: N, day: today - f + 1, last: null, was: null };
  if (!m) { r.why = 'mute'; return r; }
  for (var j = 1; j < 25; j++) { var pf = at(i - j) + C.off, pN = at(i - j + 1) - at(i - j), all = m.last >= pf + pN ? billUse(m, C, pf, pN) : null; if (j === 1) r.wait = m.last === pf + pN - 1; if (all == null) continue; past.push({ f: pf, N: pN, use: all }); if (j === 1) r.was = all; }
  r.past = past.length;
  if (m.last == null || m.last < f) { r.why = m.last == null ? 'none' : 'new'; if (m.last === f - 1 && !C.sent && today === f) r.so = 0; return r; }
  if (m.bad.some(function(d){ return d >= f; })) { r.why = 'reset'; return r; }
  if (m.v[f - 1] == null) { r.why = 'start'; return r; }
  r.so = m.v[m.last] - m.v[f - 1]; r.through = m.last;
  // Whole days only: the last day with a reading may still be going on.
  var n = m.last - f; r.n = n;
  while (n > 0 && m.v[f + n - 1] == null) n--;
  var use = n && billUse(m, C, f, n); if (use == null || !n) { r.why = n ? 'gap' : 'new'; return r; }
  var rate = use / n, like = past.filter(function(p){ var a = p.use / p.N; return rate > 0 && a < rate * BILLS.LIKE && a > rate / BILLS.LIKE; }), miss = 0, seen = 0;
  like.forEach(function(p){ var had = 0; for (var k = n; k < p.N; k++) { var s = billUse(m, C, p.f, k); if (s == null) continue; had = 1; miss = Math.max(miss, s > 0 ? Math.abs(p.use / (s / k * p.N) - 1) : 1); } seen += had; });
  r.like = seen; r.miss = miss;
  if (seen < BILLS.NEED) { r.why = 'few'; return r; }
  var q = miss * (1 + 1 / seen); r.half = q;
  if (q > BILLS.WIDE) { r.why = 'wide'; return r; }
  r.end = Math.max(r.so, rate * N); r.lo = Math.max(r.so, r.end * (1 - q)); r.hi = r.end * (1 + q);
  return r;
}

// ── the words
function billNum(C, v){ return v.toLocaleString('en-US', { minimumFractionDigits: C.d, maximumFractionDigits: C.d }) + '\u00a0' + C.u; }
function billUsd(C, v){ return '$' + Math.round(C.cost(v)).toLocaleString('en-US'); }
function billWhy(r, C){
  var c = r.past === 1 ? '1 past cycle is' : (r.past || 0) + ' past cycles are';
  return { mute: 'The house did not answer just now.', none: 'Nothing recorded.', 'new': 'The cycle has just begun. A forecast needs one whole day.',
    reset: 'The meter started again or jumped in this cycle, so it cannot be added up.', start: 'The reading at the start of this cycle is missing, so it cannot be added up.',
    gap: 'Days are missing in this cycle, so there is no forecast.',
    few: r.so === 0 ? 'Nothing used so far, so there is no pace to go by.' : c + ' on record, and ' + (r.like ? 'only ' + r.like + ' used' : 'none used') + ' anything like as much a day as this one. It takes ' + BILLS.NEED + ' to know how far off a forecast can be.',
    wide: 'On this day of a cycle a forecast can be wrong by more than half, so there is none yet.' }[r.why] || '';
}
function billHow(r){ return 'The pace so far, carried to the end. On ' + r.like + ' past cycles like this one, the same sum from this day on was never more than ' + Math.max(1, Math.ceil(r.miss * 100)) + '% off. The range is a little wider than that.'; }
// The bar: used so far, the likely range, and a mark for the last cycle. Money, from nothing to the most of them.
function billBar(r, C){
  var c = C.cost, top = Math.max(c(r.so), r.hi != null ? c(r.hi) : 0, r.was != null ? c(r.was) : 0) * 1.04, p = function(v){ return (c(v) / top * 100).toFixed(1); };
  return '<div class="bl-bar" aria-hidden="true">' + (r.hi != null ? '<i class="bl-r" style="left:' + p(r.lo) + '%;width:' + (p(r.hi) - p(r.lo)).toFixed(1) + '%"></i><i class="bl-e" style="left:' + p(r.end) + '%"></i>' : '')
    + '<i class="bl-s" style="width:' + p(r.so) + '%"></i>' + (r.was != null ? '<i class="bl-w" style="left:' + p(r.was) + '%"></i>' : '') + '</div>';
}
function billCard(C, D){
  var r = D && D.r, h = '<section class="bl-c" data-k="' + C.k + '" style="--c:' + C.c + '"><figure class="own-pic bl-pic" data-pic="bill-' + C.k + '" hidden></figure><h3>' + C.n;
  if (!r) return h + '</h3><p class="bl-t">Reading\u2026</p></section>';
  h += '<small>' + billName(r.from) + ' to ' + billName(r.to) + ', day ' + r.day + ' of ' + r.N + '</small></h3>';
  if (r.end != null) h += '<p class="bl-t">Heading for about</p><p class="bl-n">' + billUsd(C, r.end) + '</p><p class="bl-l">Likely between ' + billUsd(C, r.lo) + ' and ' + billUsd(C, r.hi) + '</p>';
  else h += '<p class="bl-t">' + (r.so != null ? 'So far' : 'This cycle') + '</p><p class="bl-n">' + (r.so != null ? billUsd(C, r.so) : '\u2014') + '</p><p class="bl-l">' + (r.so != null ? 'No forecast yet' : billWhy(r, C)) + '</p>';
  if (r.so != null) h += billBar(r, C) + '<dl><div><dt><i class="bl-ks"></i>So far</dt><dd>' + billUsd(C, r.so) + '<small>' + billNum(C, r.so) + '</small></dd></div>'
    + (r.end != null ? '<div><dt><i class="bl-kr"></i>By ' + billName(r.to) + '</dt><dd>' + billUsd(C, r.end) + '<small>' + billNum(C, r.end) + '</small></dd></div>' : '');
  else h += '<dl>';
  if (r.why !== 'mute') h += '<div><dt><i class="bl-kw"></i>Last cycle</dt><dd>' + (r.was != null ? billUsd(C, r.was) + '<small>' + billNum(C, r.was) + '</small>' : '<small>' + (r.wait ? 'Its last day is still coming in' : 'Not all of it was recorded') + '</small>') + '</dd></div>';
  h += '</dl><p class="bl-h">' + (r.end != null ? billHow(r) : r.so != null ? billWhy(r, C) : '');
  if (D.quiet) h += ' <b>' + D.quiet + '</b>'; else if (C.sent && r.through != null) h += ' The company has sent the hours up to ' + billName(r.through) + '.';
  return h + ' ' + C.note + '</p></section>';
}

// ── the page
var BILL_CSS = '.bl{position:fixed;top:0;right:0;bottom:0;left:0;z-index:9000;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;background:var(--bg);color:var(--text);font-family:var(--font)}.bl[hidden]{display:none}.bl:focus{outline:none}.bl p,.bl h2,.bl h3,.bl dl,.bl dd{margin:0}'
  + '.bl-top{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:calc(14px + env(safe-area-inset-top)) 18px 12px}.bl-top h2{font-size:clamp(26px,3.4vw,46px);line-height:1.1;letter-spacing:-.03em}.bl-x{flex:none;width:52px;height:52px;border:1px solid var(--border);border-radius:26px;background:var(--card);color:var(--text);cursor:pointer}.bl-x svg{width:22px;height:22px;display:block;margin:auto;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}.bl-x:focus-visible{outline:3px solid var(--gold);outline-offset:3px}'
  + '.bl-g{display:grid;gap:16px;padding:0 18px calc(22px + env(safe-area-inset-bottom))}.bl-c{min-width:0;padding:18px;border:1px solid var(--border);border-top:5px solid var(--c);border-radius:18px;background:var(--card)}'
  + '.bl-pic{margin:-18px -18px 16px;aspect-ratio:3/2;border-radius:12px 12px 0 0}.bl-c h3{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 12px;font-size:20px}.bl-c h3 small{font-size:14px;font-weight:500;color:var(--muted)}'
  + '.bl .bl-t{margin-top:14px;font-size:16px;color:var(--muted)}.bl-n{font-size:clamp(54px,6.4vw,104px);font-weight:700;line-height:1;letter-spacing:-.045em}.bl .bl-l{margin-top:6px;font-size:18px;font-weight:600;line-height:1.3}'
  + '.bl-bar{position:relative;height:26px;margin:22px 0 18px;border-radius:8px;background:var(--border)}.bl-bar i{position:absolute;top:0;bottom:0}.bl-s{left:0;border-radius:8px;background:var(--c)}.bl-r{background:var(--c);opacity:.38;border-radius:4px}.bl-e{width:4px;margin-left:-2px;background:var(--text)}.bl-bar .bl-w{top:-7px;bottom:-7px;width:0;margin-left:-1px;border-left:3px dashed var(--muted)}'
  + '.bl-c dl>div{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:9px 0;border-bottom:1px solid var(--border)}.bl-c dt{font-size:16px;white-space:nowrap}.bl-c dt i{display:inline-block;width:14px;height:14px;margin-right:9px;border-radius:4px;vertical-align:-1px}.bl-ks{background:var(--c)}.bl-kr{background:var(--c);opacity:.38}.bl-c dt .bl-kw{width:0;margin:0 15px 0 5px;border-left:3px dashed var(--muted);border-radius:0}.bl-c dd{font-size:20px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums}.bl-c dd small{display:inline-block;min-width:92px;margin-left:8px;font-size:14px;font-weight:500;color:var(--muted)}'
  + '.bl .bl-h{margin-top:14px;font-size:15px;line-height:1.45;color:var(--muted)}.bl-h b{color:var(--text)}'
  + '@media(min-width:760px){.bl-top{padding:calc(20px + env(safe-area-inset-top)) 32px 16px}.bl-g{padding:0 32px 28px;gap:20px}.bl-c h3{font-size:26px}.bl-c h3 small{font-size:18px}.bl .bl-t{font-size:20px}.bl .bl-l{font-size:22px}.bl-c dt{font-size:19px}.bl-c dd{font-size:24px}.bl-c dd small{font-size:18px;min-width:120px}.bl .bl-h{font-size:18px}}'
  + '@media(min-width:1000px) and (orientation:landscape){.bl-g{grid-template-columns:repeat(3,minmax(0,1fr));padding:0 24px 16px}.bl-c{padding:14px 18px}.bl-bar{margin:18px 0 12px}.bl-top{padding-left:24px;padding-right:24px}.bl-c h3{display:block}.bl-c h3 small{display:block;margin-top:2px;font-size:16px}.bl .bl-t,.bl .bl-l{font-size:18px}.bl-n{font-size:64px}.bl-c dt{font-size:17px}.bl-c dd{font-size:21px}.bl-c dd small{display:block;min-width:0;margin:0;font-size:15px}.bl .bl-h{margin-top:10px;font-size:15px;line-height:1.35}.bl-c dl>div{padding:6px 0}}'
  + '@media(min-width:1300px){.bl-g{gap:24px;padding:0 40px 24px}.bl-top{padding-left:40px;padding-right:40px}.bl-x{width:64px;height:64px;border-radius:32px}.bl-c{padding:20px 26px}.bl-c h3{font-size:32px}.bl-c h3 small{font-size:20px}.bl .bl-t{font-size:22px}.bl .bl-l{font-size:24px}.bl-n{font-size:clamp(84px,6.6vw,130px)}.bl-c dt{font-size:22px}.bl-c dd{font-size:27px}.bl-c dd small{display:inline-block;margin-left:10px;font-size:20px}.bl .bl-h{font-size:19px;line-height:1.35}.bl-c dl>div{padding:9px 0}}html.kiosk .bl-top{padding-right:400px}html.kiosk .bl-x{display:none}';

function billsShow(){ var g = BILLS.open && fpEl('bills').querySelector('.bl-g'); if (g) g.innerHTML = BILLS.rows.map(function(C){ return billCard(C, BILLS.d[C.k]); }).join(''); if (g && window.picsIn) picsIn(fpEl('bills')); }
function billsOpen(){
  if (!getHaToken()) { BILLS.d = {}; return; }   // signed out: no page, no question to the house
  var box = fpEl('bills');
  if (!box) {
    var css = document.createElement('style'); css.textContent = BILL_CSS; document.head.appendChild(css);
    box = document.createElement('div'); box.id = 'bills'; box.className = 'bl'; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'What will the bills be?');
    box.innerHTML = '<div class="bl-top"><h2>What will the bills be?</h2><button type="button" class="bl-x" aria-label="Close the bills"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19"/></svg></button></div><div class="bl-g" aria-live="polite"></div>';
    document.body.appendChild(box); box.querySelector('.bl-x').onclick = billsClose;
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(n){ box.addEventListener(n, function(e){ e.stopPropagation(); }, { passive: true }); });   // the app under this page has its own swipes
    document.addEventListener('keydown', function(e){ if (!BILLS.open) return; if (e.key === 'Escape') { billsClose(); e.preventDefault(); } else if (e.key === 'Tab') { box.querySelector('.bl-x').focus(); e.preventDefault(); } }, true);
  }
  if (!BILLS.open) { BILLS.back = document.activeElement; BILLS.roll = document.documentElement.style.overflow; }
  BILLS.open = true; box.hidden = false; box.scrollTop = 0; document.documentElement.style.overflow = 'hidden';
  var done = billsLoad(); billsShow(); box.focus({ preventScroll: true }); return done;
}
function billsClose(){ var box = fpEl('bills'); if (!box || !BILLS.open) return; BILLS.open = false; box.hidden = true; document.documentElement.style.overflow = BILLS.roll || ''; if (BILLS.back && BILLS.back.focus) BILLS.back.focus({ preventScroll: true }); }
function billsLoad(){
  var now = Date.now(), run = BILLS.run = {}, today = billDay(now), from = new Date(now - 420 * 86400000).toISOString();
  return Promise.all(BILLS.rows.map(function(C){
    var list = Promise.resolve(haStatsFetch(C.id, from, new Date(now).toISOString(), 'day')).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ return j && Array.isArray(j.statistics) ? j.statistics : null; }).catch(function(){ return null; });
    var seen = !C.seen ? null : Promise.resolve(haFetch('/api/states/' + C.seen, { signal: AbortSignal.timeout(20000) })).then(function(r){ return r.ok ? r.json() : null; }).then(function(s){ return s && Date.parse(s.state) || null; }).catch(function(){ return null; });
    return Promise.all([list, seen]).then(function(a){
      if (BILLS.run !== run) return;
      var q = !C.seen ? '' : a[1] == null ? 'When the meter was last heard could not be read.' : now - a[1] > 10800000 ? 'The meter was last heard ' + billName(billDay(a[1])) + ', ' + new Date(a[1]).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }) + '.' : '';
      BILLS.d[C.k] = { r: billSum(billRead(a[0], C), C, today), quiet: a[0] ? q : '' }; billsShow();
    });
  }));
}
