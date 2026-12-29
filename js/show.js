/* js/show.js - THE SHOW (2026-12-26). The house by itself on a big screen: the 3D house, the weather, the year and Jeff's own
   pictures, one after the other. Loaded by showGo() on first use.
   One message on a screen, in letters that read across a room, over a picture that moves slowly.
   Every number is one the app already shows, read from the same place: a scene without a fresh reading is left out, so
   nothing here can say more than the page behind it. A reading comes with the hour it was read; when it can no longer be
   read, its words go at once, also while the show is paused. Only transform and opacity move, so an old iPad keeps up. */
var SHOW = { open: false, on: false, i: -1, list: [], T: 13000, FADE: 1500, pics: ['front-low', 'studio', 'front-eve', 'yard', 'front', 'inventory'], p: 0 };
var SHOW_CSS = '.sh{position:fixed;top:0;right:0;bottom:0;left:0;z-index:9500;overflow:hidden;background:#05070a;color:#fff;font-family:var(--font);-webkit-user-select:none;user-select:none;cursor:none}.sh.ctl{cursor:default}.sh[hidden]{display:none}.sh:focus{outline:none}.sh p,.sh h2{margin:0}'
  + '.sh-s{position:absolute;top:0;right:0;bottom:0;left:0;opacity:0;transition:opacity 1.5s ease}.sh-s.on{opacity:1}'
  + '.sh-bg{position:absolute;top:0;right:0;bottom:0;left:0;background-position:center;background-size:cover;will-change:transform;animation:sh-in 17s linear both}.sh-s:nth-child(even) .sh-bg{animation-name:sh-out}@keyframes sh-in{from{transform:scale(1)}to{transform:scale(1.09)}}@keyframes sh-out{from{transform:scale(1.09)}to{transform:scale(1)}}'
  + '.sh-blur{position:absolute;top:-8%;right:-8%;bottom:-8%;left:-8%;background-position:center;background-size:cover;filter:blur(38px) brightness(.55)}.sh-card{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;align-items:center;justify-content:flex-end;padding:9vh 7vw}.sh-card img{max-width:100%;max-height:100%;height:82vh;border-radius:22px;box-shadow:0 30px 90px rgba(0,0,0,.55);object-fit:contain;animation:sh-in 17s linear both}'
  + '.sh-s::after{content:"";position:absolute;right:0;bottom:0;left:0;height:62%;background:linear-gradient(to top,rgba(3,6,10,.86),rgba(3,6,10,.5) 42%,rgba(3,6,10,0));pointer-events:none}.sh-num::after{display:none}.sh-s::before{content:"";position:absolute;z-index:1;top:0;right:0;left:0;height:26%;background:linear-gradient(to bottom,rgba(3,6,10,.62),rgba(3,6,10,0));pointer-events:none}.sh-num::before{display:none}'
  + '.sh-w{position:absolute;z-index:2;left:6vw;right:6vw;bottom:calc(8vh + env(safe-area-inset-bottom));text-shadow:0 2px 24px rgba(0,0,0,.45);opacity:0;transform:translateY(22px);transition:opacity .9s ease .5s,transform 1.1s cubic-bezier(.2,.7,.2,1) .5s}.sh-s.on .sh-w{opacity:1;transform:none}'
  + '.sh-k{font-size:clamp(17px,2.9vh,34px);font-weight:600;opacity:.86}.sh-n{font-size:clamp(64px,19vh,230px);font-weight:700;line-height:.98;letter-spacing:-.05em;font-variant-numeric:tabular-nums}.sh-n.t{font-size:clamp(40px,9.6vh,120px);letter-spacing:-.035em;line-height:1.04;max-width:17em}.sh-l{margin-top:1.4vh!important;font-size:clamp(18px,3.5vh,42px);font-weight:500;line-height:1.3;opacity:.94}'
  + '.sh-num{background:radial-gradient(120% 120% at 12% 0,#17222f,#070b10 62%)}.sh-num .sh-w{top:calc(8vh + env(safe-area-inset-top));bottom:auto}.sh-num .sh-n{font-size:clamp(56px,14.5vh,180px)}.sh-g{position:absolute;left:6vw;right:6vw;bottom:calc(8vh + env(safe-area-inset-bottom));height:42vh}.sh-g svg{display:block;width:100%;height:100%;overflow:visible}.sh-g rect{transform-box:fill-box;transform-origin:50% 100%;transform:scaleY(0);transition:transform 1.1s cubic-bezier(.2,.8,.2,1)}.sh-s.on .sh-g rect{transform:none}.sh-g text{fill:rgba(255,255,255,.72);font-size:clamp(14px,2.2vh,26px);font-weight:600}'
  + '.sh-top{position:absolute;z-index:5;top:calc(5vh + env(safe-area-inset-top));right:6vw;text-align:right;text-shadow:0 2px 20px rgba(0,0,0,.5)}.sh-top b{display:block;font-size:clamp(26px,5.4vh,68px);font-weight:600;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}.sh-top span{font-size:clamp(14px,2.3vh,27px);font-weight:500;opacity:.88}'
  + '.sh-st{position:absolute;top:0;right:0;bottom:0;left:0}.sh-f{position:absolute;top:0;left:0;width:100%;height:100%;border:0;background:#05070a}'
  + '.sh-c{position:absolute;z-index:6;left:6vw;top:calc(5vh + env(safe-area-inset-top));display:flex;gap:12px;opacity:0;pointer-events:none;transition:opacity .35s}.sh.ctl .sh-c,.sh-c:focus-within{opacity:1;pointer-events:auto}.sh-c button{width:56px;height:56px;border:1px solid rgba(255,255,255,.28);border-radius:28px;background:rgba(8,12,17,.62);color:#fff;cursor:pointer}.sh-c svg{width:24px;height:24px;display:block;margin:auto;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}.sh-c button:focus-visible{outline:3px solid var(--gold);outline-offset:3px}'
  + '@media(max-width:700px){.sh-n{font-size:clamp(64px,24vw,120px)}.sh-n.t{font-size:clamp(34px,10.5vw,56px)}.sh-card{align-items:flex-start;justify-content:center;padding:18vh 6vw}.sh-card img{height:auto;max-height:52vh}.sh-num .sh-w{top:19vh}.sh-num .sh-n{font-size:clamp(48px,15vw,90px)}.sh-g{height:34vh}}'
  + '@media(prefers-reduced-motion:reduce){.sh-bg,.sh-card img{animation:none!important}.sh-w,.sh-g rect,.sh-s{transition-duration:.01s;transition-delay:0s}}';
function showEl(cls, html){ var d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; return d; }
function showText(id){ var e = fpEl(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
function showWords(k, n, l, t){ return '<div class="sh-w">' + (k ? '<p class="sh-k">' + escHtml(k) + '</p>' : '') + '<p class="sh-n' + (t ? ' t' : '') + '">' + escHtml(n) + '</p>' + (l ? '<p class="sh-l">' + escHtml(l) + '</p>' : '') + '</div>'; }
// The words over the house and over the weather, or null when they are not true now.
var SHOW_SAY = {
  house: function(){
    var w = null, L = null, at = window._grdReadAt || 0; try { w = SHOW.frame.contentWindow; L = w.hccLive; } catch (e) { return null; }
    if (!L || w.hccHouseSaw !== 'house' || L.err() || !Object.keys(L.states() || {}).length) return null;   // the 3D house has no readings of its own
    if (!fdHouse || fdHouse.lost || !fdHouse.states.length || !(Date.now() - at < 300000)) return null;         // the page behind has none
    var v = showText('fdSay'); return v ? showWords('301 at ' + hccWhen(at), v, showText('fdSub'), 1) : null;
  },
  weather: function(){
    var t = showText('fdTemp'), g = fpEl('fpGrid'), s = fpEl('fpWxV'), more = s && s.querySelector('small') ? s.querySelector('small').textContent.trim() : '', e = (window._grdStates || []).filter(function(x){ return x.entity_id === 'sensor.my_weather_station_temperature'; })[0], at = e && !hccNoData(e) ? Date.parse(e.last_reported || e.last_updated) : NaN;
    if (!/\d/.test(t) || (g && g.classList.contains('fp-old')) || /quiet/.test(more) || !fdHouse || fdHouse.lost || !(Date.now() - (window._grdReadAt || 0) < 300000) || !(Date.now() - at < 3600000)) return null;
    return showWords(showText('fdSkyWord') || 'Outside', t, (more ? more + '. ' : '') + 'Read at ' + hccWhen(at));
  }
};
function showTrue(){   // each second: new words when the reading is new, none when it is gone
  var now = SHOW.now, say = now && SHOW_SAY[SHOW.key]; if (!say || SHOW.said == null) return; var h = say(); if (h === SHOW.said) return;
  var old = now.querySelector('.sh-w'); if (h == null) { SHOW.said = null; if (old) old.parentNode.removeChild(old); showNext(); return; }
  SHOW.said = h; if (old) old.outerHTML = h;
}
function showPhoto(src, w, words, alt){   // a small picture stays sharp: on a big screen it stands in a frame before its own soft copy
  var small = w && w * 1.7 < innerWidth * Math.min(devicePixelRatio || 1, 1.5), u = 'url(&quot;' + src + '&quot;)';
  return showEl('sh-s', (small ? '<div class="sh-blur" style="background-image:' + u + '"></div><div class="sh-card"><img src="' + src + '" alt="' + escHtml(alt || '') + '"></div>' : '<div class="sh-bg" role="img" aria-label="' + escHtml(alt || '') + '" style="background-image:' + u + '"></div>') + words);
}
// The scenes, made when their turn comes. null = nothing to show right now, the next one takes its place.
var SHOW_SCENES = {
  house: function(){
    var f = SHOW.frame, d = null, w = null; try { w = f.contentWindow; d = f.contentDocument; } catch (e) { return null; }
    if (!d || !d.body || !d.body.classList.contains('house3d') || w.hccHouseSaw !== 'house') return null;
    if (!d.getElementById('showCss')) { var s = d.createElement('style'); s.id = 'showCss'; s.textContent = 'header,.stage>*:not(canvas){display:none!important}'; d.head.appendChild(s); }
    var h = SHOW_SAY.house(); if (h == null) return null; SHOW.said = h; f.style.display = 'block'; return showEl('sh-s sh-house', h);   // the house itself stays where it is, under the scenes: a frame that is moved loads again
  },
  weather: function(){
    var h = SHOW_SAY.weather(); if (h == null) return null; SHOW.said = h; return showPhoto('images/hero-weather.webp', 1320, h, 'The weather station');
  },
  picture: function(){
    for (var k = 0; k < SHOW.pics.length; k++) { var n = SHOW.pics[SHOW.p++ % SHOW.pics.length], c = SHOW.got[n]; if (c) return showPhoto(c.u, c.w, '', c.alt); }
    return null;
  },
  power: function(){ return showYear('power', 'Electric, week by week'); }, rain: function(){ return showYear('rain', 'Rain, week by week'); }, out: function(){ return showYear('out', 'Outside, lowest to highest'); }, car: function(){ return showYear('car', 'Miles on the GLE, week by week'); }, mow: function(){ return showYear('mow', 'Mowing, week by week'); }
};
function showYear(k, title){
  var m = YEAR.rows.filter(function(r){ return r.k === k; })[0], y = YEAR.d[k]; if (!m || !y || y.bad || y.stale || !y.at || !y.days.length) return null;   // not read, or read again without an answer
  var say = yearSay(m, y, null), first = yearFirst(YEAR.today), from = 0, H = 300, lo = 0, hi = 0, bars = '', names = '', last = -1;
  y.w.forEach(function(w){ if (!w.n) return; if (m.band) { lo = Math.min(lo, w.lo); hi = Math.max(hi, w.hi); } else hi = Math.max(hi, w.v); }); if (!(hi > lo)) return null;
  while (!y.w[from].n) from++; from = Math.max(0, Math.min(from, 53 - 12)); var many = 53 - from, W = many * 20;   // a record that began in autumn fills the picture, not its last corner
  var at = function(v){ return H - (v - lo) / (hi - lo) * H; }, col = { 'var(--gold)': '#ffc857', 'var(--ch-cool)': '#58b7ff', 'var(--ch-warm)': '#ff9a5c', 'var(--ok)': '#5fe0a4' }[m.c] || '#ffc857';
  y.w.slice(from).forEach(function(w, j){
    var i = from + j, mo = new Date((first + i * 7) * 86400000).getUTCMonth(); if (mo !== last) { if (j < many - 2 && (many < 30 || mo % 2 === 0)) names += '<span style="left:' + (j / many * 100).toFixed(2) + '%">' + yearName(first + i * 7, { day: undefined }) + '</span>'; last = mo; }
    if (!w.n) return; var a = m.band ? at(w.hi) : at(w.v), b = m.band ? at(w.lo) : H, h = Math.max(2, b - a);
    bars += '<rect x="' + (j * 20 + 2) + '" y="' + a.toFixed(1) + '" width="16" height="' + h.toFixed(1) + '" rx="4" fill="' + col + '" opacity="' + (w.n < 7 ? .5 : 1) + '" style="transition-delay:' + (500 + j * Math.round(900 / many)) + 'ms"/>';
  });
  return showEl('sh-s sh-num', showWords(title, say[0], [say[1], say[2], 'Read at ' + hccWhen(y.at)].filter(Boolean).join('. '))
    + '<div class="sh-g"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + bars + '</svg><div class="sh-m">' + names + '</div></div>');
}
SHOW_CSS += '.sh-m{position:relative;height:0}.sh-m span{position:absolute;top:10px;font-size:clamp(13px,2.1vh,25px);font-weight:600;opacity:.72}';
var SHOW_ORDER = ['house', 'weather', 'picture', 'power', 'picture', 'house', 'out', 'picture', 'rain', 'picture', 'mow', 'car'];
function showOpen(){
  if (!getHaToken()) return;
  var box = fpEl('show');
  if (!box) {
    var css = document.createElement('style'); css.textContent = SHOW_CSS; document.head.appendChild(css);
    var ico = function(p){ return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + p + '"/></svg>'; };
    box = showEl('sh', '<div class="sh-st"></div><div class="sh-top" aria-hidden="true"><b></b><span></span></div><div class="sh-c"><button type="button" aria-label="Close the show">' + ico('M5 5L19 19M19 5L5 19') + '</button><button type="button" class="sh-pl" aria-label="Pause">' + ico('M8 5V19M16 5V19') + '</button><button type="button" aria-label="Next">' + ico('M7 5L15 12L7 19M18 5V19') + '</button></div>');
    box.id = 'show'; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'The show'); document.body.appendChild(box); showWire(box);
  }
  SHOW.back = document.activeElement; SHOW.roll = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
  SHOW.open = true; SHOW.on = true; SHOW.i = -1; SHOW.p = 0; SHOW.said = null; SHOW.got = {}; SHOW.wait = 0; box.hidden = false; box.focus({ preventScroll: true });
  var f = SHOW.frame = document.createElement('iframe'); f.className = 'sh-f'; f.title = 'The house'; f.setAttribute('src', '/docs/house-plan/?embed=1'); f.setAttribute('tabindex', '-1'); box.insertBefore(f, box.firstChild);   // drawn behind the first scene until it is ready
  try { localStorage.setItem('hccPlanView', 'house'); } catch (e) { /* it starts there anyway */ }
  if (SHOW.leaving) SHOW.leaving.then(showFull); else showFull();   // opened again at once: the full screen of before is still going away, and must not take this show with it
  showLit(); showClock(); SHOW.tick = setInterval(function(){ showClock(); showTrue(); }, 1000); showPics(); yearLoad(); showNext(); showCtl();
}
function showFull(){
  if (!SHOW.open) return; try { var full = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (full && full.then) full.then(function(){ if (SHOW.open) SHOW.full = true; else showLeave(); }, function(){}); } catch (e) { /* an iPhone has no full screen: the page fills it anyway */ }
}
function showLeave(){ if (!document.fullscreenElement) return; var gone = function(){ SHOW.leaving = null; }; SHOW.leaving = document.exitFullscreen().then(gone, gone); }
function showLit(){ try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function(l){ if (SHOW.open) SHOW.lit = l; else l.release(); }, function(){}); } catch (e) { /* older: the screen may go dark */ } }
function showClock(){ var d = new Date(), q = function(s){ return fpEl('show').querySelector(s); }, o = { timeZone: 'America/Chicago' }; q('.sh-top b').textContent = d.toLocaleTimeString('en-US', Object.assign({ hour: 'numeric', minute: '2-digit' }, o)); q('.sh-top span').textContent = d.toLocaleDateString('en-US', Object.assign({ weekday: 'long', month: 'long', day: 'numeric' }, o)); }
function showPics(){   // Jeff's own pictures, with the login, two at a time and never before they are needed on screen
  if (!getCtrlToken()) return; var go = function(list){ var names = SHOW.pics.filter(function(n){ return list && list[n]; }), next = function(){
    var n = names.shift(); if (!n || !SHOW.open) return; var put = function(u){ SHOW.got[n] = { u: u, w: list[n].w || 0, alt: list[n].alt || '' }; next(); };
    if (PICS_URL[n]) { put(PICS_URL[n]); return; }
    fetch('/api/photos?n=' + n, { headers: ctrlHeaders(), cache: 'no-store' }).then(function(r){ if (!r.ok || !/^image\/jpeg/.test(r.headers.get('Content-Type') || '')) throw 0; return r.blob(); }).then(function(b){ if (!getCtrlToken()) return; PICS_URL[n] = PICS_URL[n] || URL.createObjectURL(b); put(PICS_URL[n]); }).catch(next);
  }; next(); };
  if (PICS) go(PICS); else fetch('/api/photos', { headers: ctrlHeaders(), cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(d){ if (d && d.ok) go(d.photos || {}); }).catch(function(){});
}
function showNext(){
  clearTimeout(SHOW.t); if (!SHOW.open) return; if (!getHaToken() || !getCtrlToken()) { showClose(); return; }   // logged out meanwhile
  if (SHOW.i === SHOW_ORDER.length - 1) yearLoad();   // once a round; it asks the house again only after three hours or at a new day
  var st = fpEl('show').querySelector('.sh-st'), s = null, n = 0, key = '';
  var was = SHOW.said; SHOW.said = null;
  while (!s && n++ < SHOW_ORDER.length) { SHOW.i = (SHOW.i + 1) % SHOW_ORDER.length; key = SHOW_ORDER[SHOW.i]; if (key === SHOW.key && n < SHOW_ORDER.length) continue; try { s = SHOW_SCENES[key](); } catch (e) { s = null; } }
  if (!s) { SHOW.said = was; SHOW.i = -1; SHOW.t = setTimeout(showNext, 1500); return; }   // the readings are still coming
  SHOW.key = key; var old = SHOW.now; st.appendChild(s); void s.offsetWidth; s.classList.add('on'); SHOW.now = s;
  var house = key === 'house'; if (house && old) old.classList.remove('on');   // the scene before opens up on it, every other one comes over the one before
  if (old) setTimeout(function(){ if (old.parentNode) old.parentNode.removeChild(old); if (SHOW.frame && !house && SHOW.now === s) SHOW.frame.style.display = 'none'; }, SHOW.FADE + 100);   // out of sight it draws nothing
  if (SHOW.on) SHOW.t = setTimeout(showNext, SHOW.T);
}
function showPause(on){ SHOW.on = on; clearTimeout(SHOW.t); var b = fpEl('show').querySelector('.sh-pl'); b.setAttribute('aria-label', on ? 'Pause' : 'Go on'); b.querySelector('path').setAttribute('d', on ? 'M8 5V19M16 5V19' : 'M8 5L19 12L8 19Z'); if (on) SHOW.t = setTimeout(showNext, 1200); }
function showCtl(){ var box = fpEl('show'); box.classList.add('ctl'); clearTimeout(SHOW.c); SHOW.c = setTimeout(function(){ box.classList.remove('ctl'); }, 3500); }
function showClose(){
  if (!SHOW.open) return; var box = fpEl('show'); SHOW.open = false; clearTimeout(SHOW.t); clearInterval(SHOW.tick); box.hidden = true; box.querySelector('.sh-st').innerHTML = ''; if (SHOW.frame.parentNode) SHOW.frame.parentNode.removeChild(SHOW.frame); SHOW.now = SHOW.frame = null; SHOW.key = '';
  if (SHOW.lit) { try { SHOW.lit.release(); } catch (e) { /* gone already */ } SHOW.lit = null; } if (SHOW.full) showLeave(); SHOW.full = false;
  document.documentElement.style.overflow = SHOW.roll || ''; if (SHOW.back && SHOW.back.focus) SHOW.back.focus({ preventScroll: true });
}
function showWire(box){
  var b = box.querySelectorAll('.sh-c button'); b[0].onclick = showClose; b[1].onclick = function(){ showPause(!SHOW.on); }; b[2].onclick = showNext;
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(n){ box.addEventListener(n, function(e){ e.stopPropagation(); }, { passive: true }); });   // the app under this page has its own swipes
  box.addEventListener('pointermove', showCtl); box.addEventListener('pointerdown', showCtl);
  document.addEventListener('keydown', function(e){
    if (!SHOW.open) return; var k = e.key; showCtl();
    if (k === 'Escape') showClose(); else if (k === 'ArrowRight') showNext(); else if (k === ' ' && !e.target.closest('button')) showPause(!SHOW.on);
    else if (k === 'Tab') { var n = Array.prototype.indexOf.call(b, document.activeElement); b[(n + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus(); } else return;
    e.preventDefault();
  }, true);
  document.addEventListener('visibilitychange', function(){ if (!SHOW.open) return; if (document.hidden) clearTimeout(SHOW.t); else { showLit(); if (SHOW.on) SHOW.t = setTimeout(showNext, 4000); } });
  document.addEventListener('fullscreenchange', function(){ if (SHOW.open && SHOW.full && !document.fullscreenElement) showClose(); });   // Escape in full screen only leaves the full screen
}
