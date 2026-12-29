#!/usr/bin/env node
// show-test.js - "The show" (js/show.js): only with the login, only readings the page itself shows, fits every screen, and ends
// cleanly. All readings and pictures here are made up. Usage: node scripts/show-test.js [--root <dir>] [--shots <dir>]
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const REPO = path.resolve(arg('--root') || path.join(__dirname, '..')), SHOTS = arg('--shots');
const { ORIGIN, fromDisk, watchLoads } = require('./lib/disk-origin'), { chromium } = require('playwright');
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (got === undefined ? '' : '  -> ' + JSON.stringify(got).slice(0, 500))); } };
const JPG = fs.readFileSync(path.join(REPO, 'images/zones/zone-1.jpg')), read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8').replace(/\r\n/g, '\n');

(async () => {
  const src = read('js/show.js'), html = read('index.html');
  check('the page asks for the show as it is now', html.includes('./js/show.js?v=' + crypto.createHash('sha256').update(src).digest('hex').slice(0, 10)));
  check('the site hands the file out', /^\/js\/show\.js \/js\/show\.js 200$/m.test(read('_redirects')));
  check('no reading is asked for by itself: only what the page has', !/haFetch|haStatsFetch|\/api\/ha/.test(src));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  async function open(width, height, { login = true, calm = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', hasTouch: true, reducedMotion: calm ? 'reduce' : 'no-preference' }), page = await ctx.newPage(), errors = [], hits = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (login) await page.addInitScript(() => { if (window === window.top) { localStorage.setItem('ctrl_token', 'test-family-token-0123456789'); localStorage.setItem('ha_token', 'x'.repeat(40)); } });
    await page.route('**/*', async (rt) => {
      const u = new URL(rt.request().url());
      if (u.origin !== ORIGIN) return rt.abort();
      if (/^\/docs\/house-plan/.test(u.pathname)) return rt.fulfill({ status: 200, contentType: 'text/html', body: '<body><header>x</header><div class="stage"><canvas></canvas><button>y</button></div><script>if(window.top.HOUSE_OK){document.body.classList.add("house3d");window.hccHouseSaw="house"}window.hccLive={err:function(){return window.top.HOUSE_ERR||""},states:function(){return window.top.HOUSE_ERR?null:{"sun.sun":{}}}}</script></body>' });
      if (!u.pathname.startsWith('/api/')) return rt.fulfill(fromDisk(REPO, u.pathname));
      if (u.pathname !== '/api/photos') return rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      hits.push(u.search);
      if (u.search) return rt.fulfill({ status: 200, contentType: 'image/jpeg', body: JPG });
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, photos: { 'front-low': { v: 1, w: 1376, h: 950, alt: 'A' }, 'front-eve': { v: 1, w: 592, h: 540, alt: 'B' } } }) });
    });
    await watchLoads(page, errors); await page.goto(ORIGIN + '/'); await page.waitForTimeout(700);
    await page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
    return { page, ctx, errors, hits };
  }
  // a made-up day: long words on purpose
  const day = (page, house) => page.evaluate((house) => {
    window.HOUSE_OK = house; if (house && window.SHOW && SHOW.frame) try { SHOW.frame.contentWindow.hccHouseSaw = 'house'; } catch (e) {} const put = (id, t) => { document.getElementById(id).textContent = t; };
    put('fdSay', '3 things need you.'); put('fdSub', 'Back deck door open, garage door open, water softener salt is low.'); put('fdTemp', '-12°'); put('fdSkyWord', 'Thunderstorms and heavy rain');
    document.getElementById('fpGrid').classList.remove('fp-old'); document.getElementById('fpWxV').innerHTML = '-12°<small>0.00 in of rain today, gust 41 mph</small>';
    window.fdDraw = window.fpTiles = window.fdNums = window.fdSay = window.fdLost = window.loadGuardian = () => {}; window.HOUSE_ERR = ''; const said = new Date().toISOString(), W = { entity_id: 'sensor.my_weather_station_temperature', state: '-12', attributes: {}, last_reported: said, last_updated: said }; fdHouse = { states: [W] }; window._grdStates = [W]; window._grdReadAt = Date.now();   // the page's own late "nobody answers" must not write over the made-up day
    window.yearLoad = () => Promise.resolve(); const T = YEAR.today = yearDay(localDay(new Date())), first = yearFirst(T);
    YEAR.rows.forEach((m) => { const y = { w: [], days: [], bad: false, today: T, by: 9, at: Date.now() }; for (let i = 0; i < 53; i++) y.w.push(m.k === 'rain' && i < 40 ? { n: 0, v: 0, lo: 0, hi: 0 } : { n: 7, v: 100 + i, lo: 20 + i % 9, hi: 60 + i % 30 });
      for (let i = 0; i < 40; i++) y.days.push({ day: T - 60 + i, v: 10 + i, lo: 20, hi: 90 }); YEAR.d[m.k] = y; });
  }, house);
  const scene = (page) => page.evaluate(() => { const s = SHOW.now, r = [...s.querySelectorAll('.sh-w p,.sh-card img,.sh-m span')].map((e) => e.getBoundingClientRect()); return { key: SHOW.key, text: s.textContent, n: (s.querySelector('.sh-n') || {}).textContent, out: r.filter((q) => q.left < -1 || q.right > innerWidth + 1 || q.top < -1 || q.bottom > innerHeight + 1).length, wide: document.documentElement.scrollWidth > innerWidth + 1 }; });
  const step = async (page, ms) => { await page.evaluate(() => { showNext(); clearTimeout(SHOW.t); }); await page.waitForTimeout(ms || 1750); return scene(page); };
  const start = async (page) => { await page.evaluate(() => showGo()); await page.waitForFunction(() => typeof SHOW === 'object' && SHOW.now, null, { timeout: 15000 }); await page.evaluate(() => clearTimeout(SHOW.t)); await page.waitForTimeout(1500); };

  const off = await open(390, 664, { login: false }); await off.page.evaluate(() => showGo()); await off.page.waitForTimeout(500);
  check('signed out there is no show, and nothing is asked for', await off.page.evaluate(() => !document.getElementById('show') && typeof showOpen === 'undefined') && !off.hits.length, off.hits); await off.ctx.close();

  for (const [dev, w, h] of [['phone', 390, 664], ['iPad', 820, 1180], ['kitchen iPad', 1024, 768], ['TV', 1536, 864]]) {
    const o = await open(w, h), p = o.page; await day(p, true); await start(p); const seen = {}, bad = [];
    for (let i = 0; i < 12; i++) { const s = await step(p); seen[s.key] = s; if (s.out || s.wide) bad.push(s); if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(SHOTS, `show-${dev.replace(' ', '-')}-${i}.png`) }); } }
    check(`${dev}: every kind of scene has its turn`, ['house', 'weather', 'picture', 'power', 'out', 'rain', 'mow', 'car'].every((k) => seen[k]), Object.keys(seen));
    check(`${dev}: all words and pictures are inside the screen`, !bad.length, bad);
    if (dev === 'phone') {
      const same = await p.evaluate(() => ['power', 'rain', 'out', 'car', 'mow'].map((k) => yearSay(YEAR.rows.find((r) => r.k === k), YEAR.d[k], null)[0]));
      check('the numbers are the ones on the Year page', same.join() === ['power', 'rain', 'out', 'car', 'mow'].map((k) => seen[k].n).join(), [same, seen]);
      check('the house and the weather say what the front page says, and every reading its hour', /3 things need you\./.test(seen.house.text) && seen.weather.n === '-12°' && /41 mph/.test(seen.weather.text) && /301 at \d+:\d\d/.test(seen.house.text) && ['weather', 'power', 'rain', 'out', 'car', 'mow'].every((k) => /Read at \d+:\d\d/.test(seen[k].text)), [seen.house, seen.weather]);
      check('each picture is fetched once', o.hits.filter(Boolean).length === new Set(o.hits.filter(Boolean)).size, o.hits);
      check('in the house only the house is left', await p.evaluate(() => { const d = SHOW.frame.contentDocument; return d.defaultView.getComputedStyle(d.querySelector('header')).display === 'none' && d.defaultView.getComputedStyle(d.querySelector('button')).display === 'none'; }));
      // what is not known is left out
      const keys = async (n) => { const l = []; for (let i = 0; i < n; i++) l.push((await step(p, 60)).key); return l; };
      await p.evaluate(() => { document.getElementById('fpGrid').classList.add('fp-old'); YEAR.d.power.stale = true; YEAR.d.rain = { bad: true, w: [], days: [] }; YEAR.d.car.days = []; SHOW.frame.contentWindow.hccHouseSaw = 'lost'; });
      const less = await keys(14); check('an old, failed or empty reading has no scene', less.length === 14 && !less.some((k) => /weather|power|rain|car|house/.test(k)) && less.includes('out'), less);
      await p.evaluate(() => { YEAR.d = {}; SHOW.got = {}; }); check('nothing known at all: no scene is made up', await p.evaluate(() => { const was = SHOW.now; SHOW.key = ''; showNext(); clearTimeout(SHOW.t); return SHOW.now === was && SHOW.i === -1; }));
      await day(p, true); await step(p);
      // the house stops answering (27 Dec 2026): the 3D house has no reading of its own, or the page behind has none that is new
      await p.evaluate(() => { HOUSE_ERR = 'HTTP 502'; }); let gone = await keys(14); check('the 3D house gets no answer: no scene of it', !gone.includes('house') && gone.includes('weather'), gone);
      await day(p, true); await p.evaluate(() => { window._grdReadAt = Date.now() - 6e5; }); gone = await keys(14); check('the page last read the house ten minutes ago: no house and no weather', !gone.some((k) => /house|weather/.test(k)) && gone.includes('out'), gone);
      await day(p, true); await p.evaluate(() => { window._grdStates = [Object.assign({}, window._grdStates[0], { last_reported: new Date(Date.now() - 2 * 36e5).toISOString() })]; }); gone = await keys(14); check('the weather station is silent for two hours: no weather, the house stays', !gone.includes('weather') && gone.includes('house'), gone);
      await day(p, true); for (const k of ['house', 'weather']) { for (let i = 0; i < 14 && (await scene(p)).key !== k; i++) await step(p, 60); await p.evaluate(() => showPause(false)); const s = await scene(p); await p.evaluate(() => { HOUSE_ERR = 'HTTP 502'; fdHouse = { lost: 'x', states: [] }; }); await p.waitForTimeout(2300); const t = await scene(p); check(`paused on the ${k} and the house stops answering: its old words go`, s.key === k && !!s.n && !(t.key === k && t.n), [s, t]); await day(p, true); }
      // going on by itself, pausing, ending
      await p.evaluate(() => { SHOW.T = 500; SHOW.on = true; showNext(); }); const a = await p.evaluate(() => SHOW.i); await p.waitForTimeout(1500); const b = await p.evaluate(() => SHOW.i); check('it goes on by itself', a !== b, [a, b]);
      await p.evaluate(() => showPause(false)); const c = await p.evaluate(() => SHOW.i); await p.waitForTimeout(1300); check('paused it stays', c === await p.evaluate(() => SHOW.i) && await p.evaluate(() => document.querySelector('.sh-pl').getAttribute('aria-label')) === 'Go on');
      const tab = await p.evaluate(() => document.querySelector('.hcc-section.active').id); await p.evaluate(() => { let up = 0; document.body.addEventListener('touchstart', () => up++); SHOW.up = () => up; const t = new Touch({ identifier: 1, target: document.getElementById('show'), clientX: 300, clientY: 300 }); document.getElementById('show').dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t], changedTouches: [t] })); });
      check('a swipe on it does not turn the page behind it', await p.evaluate(() => SHOW.up()) === 0 && tab === await p.evaluate(() => document.querySelector('.hcc-section.active').id));
      await p.keyboard.press('Escape'); check('Escape ends it: the house and the clock stop, the page scrolls again', await p.evaluate(() => document.getElementById('show').hidden && !document.querySelector('#show iframe') && !document.querySelector('.sh-s') && document.documentElement.style.overflow === '' && !SHOW.open));
      await day(p, true); await p.evaluate(() => { SHOW.T = 13000; }); await start(p); const again = await p.evaluate(() => [document.querySelectorAll('#show').length, document.querySelectorAll('#show iframe').length, SHOW.open]); check('and it starts again, once', again.join() === '1,1,true', again);
      await p.evaluate(() => { localStorage.removeItem('ctrl_token'); showNext(); }); check('logged out in the middle: it ends', await p.evaluate(() => document.getElementById('show').hidden));
    }
    check(`${dev}: no page errors`, !o.errors.length, o.errors); await o.ctx.close();
  }
  const calm = await open(820, 1180, { calm: true }); await day(calm.page, false); await start(calm.page); await step(calm.page, 300);
  check('less motion asked for: nothing moves', await calm.page.evaluate(() => [...document.querySelectorAll('.sh-bg,.sh-card img')].every((e) => getComputedStyle(e).animationName === 'none'))); await calm.ctx.close();
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail || !pass ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
