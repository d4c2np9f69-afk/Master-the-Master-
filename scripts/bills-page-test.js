#!/usr/bin/env node
// bills-page-test.js - "What will the bills be?" (js/bills.js): right sums, a range that comes from past cycles, nothing
// made up when readings are missing, signed out it does not exist, and it fits every screen. ALL readings are made up.
// Usage: node scripts/bills-page-test.js [--root <dir>] [--sums]      --sums = without the browser
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), crypto = require('crypto');
const { readPage, openPage } = require('./lib/page-functions');
const at = process.argv.indexOf('--root'), ROOT = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
let bad = 0, n = 0; const check = (name, ok, saw) => { n++; if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : '  -> ' + String(JSON.stringify(saw)).slice(0, 500))); };
const DAY = 86400000, near = (a, b, e) => Math.abs(a - b) < (e || 1e-6), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n'), SRC = read('js/bills.js'), PAGE = read('index.html'), WEEK = read('js/week.js');

const NOW = '2031-06-15T17:00:00Z', { w } = openPage(readPage(ROOT, []), { clock: NOW }); vm.runInContext(SRC.replace("'use strict';", ''), w);
const B = vm.runInContext('BILLS', w), C = {}; B.rows.forEach((r) => { C[r.k] = r; });
const D = (s) => Date.parse(s + 'T00:00:00Z') / DAY, name = (d) => new Date(d * DAY).toISOString().slice(0, 10), T = D('2031-06-15');
// a counter with one reading a day: use(day) = what that day used, null = no reading that day (the counter goes on)
const count = (from, to, use, o) => { const l = []; let s = 500; for (let d = from; d <= to; d++) { const u = use(d); s += u && u.lost != null ? u.lost : u || 0; if (u == null || (u && u.lost != null)) continue; l.push({ start: new Date(d * DAY + 7 * 3600000).toISOString(), sum: s }); } return l; };
const sum = (k, l, t) => w.billSum(w.billRead(l, C[k]), C[k], t || T);

// ── the cycles and the counter
let r = sum('water', count(D('2030-12-01'), T, () => 10));
check('water: the cycle by the reading day, and the day of it', name(r.from) === '2031-05-22' && name(r.to) === '2031-06-22' && r.N === 31 && r.day === 25, r);
check('water: so far holds today, the last cycle is whole', near(r.so, 250) && near(r.was, 300) && r.n === 24, r);
r = sum('power', count(D('2030-12-01'), T, () => 10)); check('electric: the reading day belongs to the old cycle', name(r.from) === '2031-05-23' && near(r.so, 230) && near(r.was, 300) && r.day === 23, r);
r = sum('gas', count(D('2030-08-01'), D('2031-01-02'), () => 2), D('2031-01-02')); check('a cycle over New Year', name(r.from) === '2030-12-05' && name(r.to) === '2031-01-05' && near(r.so, 58) && near(r.was, 60), r);
r = sum('power', count(D('2030-12-01'), D('2031-05-23'), () => 10), D('2031-05-23')); check('electric: on the reading day itself it is still the old cycle', name(r.to) === '2031-05-23' && near(r.so, 300) && r.day === 30, r);
r = w.billRead([{ start: '2031-06-11T04:30:00Z', sum: 5 }], C.gas); check('a day is the day at the house', r.last === D('2031-06-10'), name(r.last));

// ── the forecast and its range
const steady = count(D('2030-12-01'), T, () => 10); r = sum('power', steady);
check('an even use: the end is the pace times the days, and the range is nothing wide', near(r.end, 310) && near(r.lo, 310) && near(r.hi, 310) && r.like >= 3, r);
// each past cycle uses 10 a day at first and 14 (or 8) after the tenth day; so the same sum was wrong by a known part
const turn = (d) => { let y = new Date(d * DAY), m = y.getUTCMonth(), a = Date.UTC(y.getUTCFullYear(), m, 23) / DAY + 1; if (a > d) a = Date.UTC(y.getUTCFullYear(), m - 1, 23) / DAY + 1; return d - a < 10 ? 10 : new Date(a * DAY).getUTCMonth() % 2 ? 14 : 8; };
{ const t3 = D('2031-06-03'), l = count(D('2030-12-01'), t3, turn), q = sum('power', l, t3); let worst = 0, k = 0;
  for (const [f, N] of [['2030-12-24', 31], ['2031-01-24', 31], ['2031-02-24', 28], ['2031-03-24', 31], ['2031-04-24', 30]]) { k++; const u = (i) => { let s = 0; for (let j = 0; j < i; j++) s += turn(D(f) + j); return s; }; for (let i = 10; i < N; i++) worst = Math.max(worst, Math.abs(u(N) / (u(i) / i * N) - 1)); }
  check('day 10: worked out by hand here, the page says the same range', q.n === 10 && q.like === k && near(q.miss, worst) && near(q.end, 310) && near(q.lo, 310 * (1 - worst * (1 + 1 / k))) && near(q.hi, 310 * (1 + worst * (1 + 1 / k))) && worst > .1, [q, worst, k]); }
const grow = (d) => (d >= D('2031-05-24') ? 30 : 5); r = sum('power', count(D('2030-12-01'), T, grow)); check('no past cycle like this one: no forecast, and it says so', r.end == null && r.why === 'few' && r.like === 0 && /none used anything like as much/.test(w.billWhy(r, C.power)), [r, w.billWhy(r, C.power)]);
r = sum('water', count(D('2031-03-25'), T, () => 10)); check('one whole past cycle is too short a record', r.why === 'few' && r.past === 1 && r.end == null && /1 past cycle is on record/.test(w.billWhy(r, C.water)), [r, w.billWhy(r, C.water)]);
r = sum('water', count(D('2030-10-01'), D('2031-05-26'), (d) => { const q = new Date(d * DAY).getUTCDate(); return q >= 22 && q < 28 ? 8 : 20; }), D('2031-05-26')); check('on a day where it has been wrong by more than half: no forecast, and it says so', r.end == null && r.why === 'wide' && /more than half/.test(w.billWhy(r, C.water)), r);

// ── readings that are not there
r = sum('water', count(D('2030-12-01'), D('2031-05-22'), () => 10), D('2031-05-22')); check('first day of a cycle: so far only, no forecast', near(r.so, 10) && r.why === 'new' && r.end == null && /just begun/.test(w.billWhy(r, C.water)), r);
r = sum('power', count(D('2030-12-01'), D('2031-05-23'), () => 10), D('2031-05-24')); check('electric, nothing sent yet for the new cycle: no number at all', r.so == null && r.why === 'new' && r.was == null && /still coming in/.test(w.billCard(C.power, { r })), r);
r = sum('water', count(D('2030-12-01'), T, (d) => (d > D('2031-06-01') && d < D('2031-06-05') ? { lost: 10 } : 10))); check('water: days not heard are in the next reading, the sum holds', near(r.so, 250) && near(r.end, 310), r);
r = sum('power', count(D('2030-12-01'), T, (d) => (d === D('2031-06-02') ? 0 : 10))); check('electric: a day not sent is missing, not zero, and there is no forecast', r.why === 'gap' && r.end == null && /missing/.test(w.billWhy(r, C.power)), r);
r = sum('power', count(D('2030-12-01'), T, (d) => (d === D('2031-05-02') ? 0 : 10))); check('electric: a last cycle with a day missing is not shown as whole', r.was == null && near(r.so, 230), r);
r = sum('power', count(D('2030-12-01'), T, (d) => (d > D('2031-06-12') ? 0 : 10))); check('electric: hours not sent yet at the end are no use of zero', r.through === D('2031-06-12') && r.n === 19 && near(r.end, 310), r);
r = sum('water', count(D('2030-12-01'), T, (d) => (d === D('2031-05-22') ? null : 10)).filter((x) => x.start.slice(0, 10) !== '2031-05-21')); check('the reading at the start is missing: it is not added up', r.why === 'start' && r.so == null, r);
let l = count(D('2030-12-01'), T, () => 10); l.forEach((x) => { if (Date.parse(x.start) / DAY > D('2031-06-05')) x.sum -= 1500; }); r = sum('water', l); check('the counter starts again in this cycle: no sum, and it says so', r.why === 'reset' && r.so == null && near(r.was, 300) && /started again/.test(w.billWhy(r, C.water)), r);
l = count(D('2030-12-01'), T, (d) => (d === D('2031-06-05') ? 90000 : 10)); check('a jump no house can use is not use', sum('water', l).why === 'reset', sum('water', l));
l = count(D('2030-12-01'), T, () => 10); l.forEach((x) => { if (Date.parse(x.start) / DAY > D('2031-05-05')) x.sum -= 1500; }); r = sum('water', l); check('the counter started again in the last cycle: that one is not shown', r.was == null && near(r.so, 250), r);
r = sum('water', count(D('2030-12-01'), T, (d) => (d >= D('2031-05-22') ? 0 : 10))); check('nothing used so far is a real zero, and no forecast is made from it', r.so === 0 && r.end == null && /no pace/.test(w.billWhy(r, C.water)), r);
r = w.billSum(null, C.water, T); check('no answer: it says so and shows no number', r.why === 'mute' && r.so == null, r);
r = w.billSum(w.billRead([], C.water), C.water, T); check('an empty record is not "no answer"', r.why === 'none' && r.so == null, r);

// ── the words
const cards = (x) => B.rows.map((c) => w.billCard(c, { r: x(c), quiet: '' })), text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
let h = cards((c) => sum(c.k, count(D('2030-08-01'), T, () => 1.5))); const NUMS = /NaN|undefined|Infinity|null/;
check('"heading for about", "likely between", "so far", "last cycle" on all three', h.every((x) => /Heading for about \$\d+ Likely between \$\d+ and \$\d+/.test(text(x)) && /So far \$/.test(text(x)) && /Last cycle \$/.test(text(x))), h.map(text));
h = cards((c) => w.billSum(null, c, T)); check('no answer: no money and no bar anywhere', h.every((x) => /did not answer/.test(text(x)) && !/\$/.test(x) && !/bl-bar/.test(x)), h.map(text));
h = [null, [], count(T - 2, T, () => 1), steady, l].map((x) => cards((c) => sum(c.k, x))).flat(); check('no NaN, undefined or Infinity on any card', h.every((x) => !NUMS.test(x)), h.filter((x) => NUMS.test(x)).map(text));
check('the water card says it is water only', /Sewer and the rest of that bill are not in it/.test(w.billCard(C.water, { r: sum('water', steady) })), 0);

// ── the same days and rates as index.html, the file and the button
const num = (re) => { const m = re.exec(PAGE); return m ? m.slice(1).map(Number) : null; };
const e = num(/ELEC_BASE = ([\d.]+), ELEC_PER_KWH = ([\d.]+)/), wa = num(/WATER_BASE = ([\d.]+), WATER_PER_GAL = ([\d.]+)/), g = num(/GAS_BASE = ([\d.]+), GAS_HEAT = ([\d.]+), GAS_PER_THERM = ([\d.]+), GAS_FRANCHISE = ([\d.]+)/), days = ['CEMC', 'SPIRE', 'WHUD'].map((k) => (num(new RegExp(k + '_CYCLE_DAY\\s*=\\s*(\\d+)')) || [])[0]);
check('rates: the same as the meter cards', e && wa && g && [0, 7, 444].every((v) => near(C.power.cost(v), e[0] + v * e[1]) && near(C.water.cost(v), wa[0] + v * wa[1]) && near(C.gas.cost(v), (g[0] + Math.round(v * g[1]) * g[2]) * (1 + g[3]))), [e, wa, g]);
check('reading days: the same as the meter cards', days.join() === [C.power.day, C.gas.day, C.water.day].join(), days);
const print = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10), used = (/js\/bills\.js\?v=([0-9a-f]+)/.exec(PAGE) || [])[1]; check('index.html asks for this very file (v=' + print(SRC) + ')', used === print(SRC), used);
check('the file may be opened on the site, and is not written into index.html', /^\/js\/bills\.js \/js\/bills\.js 200$/m.test(read('_redirects')) && !/<script[^>]+bills\.js/.test(PAGE), 0);

(async () => {
  if (process.argv.includes('--sums')) return;
  const { chromium } = require('playwright'), asked = [], ID = {}; B.rows.forEach((c) => { ID[c.id] = c.k; }); let mode = 'full';
  const srv = http.createServer((q, s) => { const u = new URL(q.url, 'http://x'), json = (o) => { s.setHeader('Content-Type', 'application/json'); s.end(JSON.stringify(o)); }; if (u.pathname !== '/') asked.push(u.pathname + u.search);
    if (u.pathname === '/') { s.setHeader('Content-Type', 'text/html; charset=utf-8'); return s.end(PAGE); }
    if (u.pathname === '/js/bills.js' || u.pathname === '/js/week.js') { s.setHeader('Content-Type', 'text/javascript'); return s.end(/bills/.test(u.pathname) ? SRC : WEEK); }
    if (u.pathname === '/api/ha-stats') { const k = ID[u.searchParams.get('statistic_id')]; if (mode === 'mute') { s.statusCode = 502; return s.end('{}'); } if (!k) return json({ statistics: [] }); const today = Math.floor((Date.now() - 6 * 3600000) / DAY); return json({ statistics: count(today - 300, today, (d) => ({ power: 41, gas: 1.3, water: 77 }[k] * (1 + (d % 5) / 10))) }); }
    if (u.pathname === '/api/ha') { const p = u.searchParams.get('path') || ''; if (p === '/api/states') return json([{ entity_id: 'sensor.x', state: '1', attributes: {} }]); if (/last_seen/.test(p)) return json({ state: new Date(Date.now() - (mode === 'old' ? 9 : 0) * 3600000).toISOString() }); return json(p === '/api/' ? { message: 'API running.' } : /history/.test(p) ? [] : {}); }
    s.statusCode = 404; s.end('{}'); });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s)); const url = 'http://127.0.0.1:' + srv.address().port + '/', br = await chromium.launch(), errs = [];
  const open = async (width, height, o) => { o = o || {}; const c = await br.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: 'block', timezoneId: 'America/Chicago' }), p = await c.newPage(); p.on('pageerror', (x) => { if (/bill/i.test(x.stack || '')) errs.push(x.message); });
    await p.route('**/*', (x) => (x.request().url().startsWith(url) ? x.continue() : x.abort()));
    await p.addInitScript(([k, d]) => { if (k) { localStorage.setItem('ha_token', k); localStorage.setItem('ctrl_token', k); } localStorage.setItem('hcc_theme', d ? 'dark' : 'light'); }, [o.out ? '' : 'a-key', !!o.dark]);
    await p.goto(url + (o.q || ''), { waitUntil: 'load' }); return p; };
  const loaded = (p) => p.waitForFunction(() => typeof BILLS !== 'undefined' && BILLS.rows.every((c) => BILLS.d[c.k]), null, { timeout: 20000 });

  let p = await open(390, 844, { out: 1 }); await p.waitForTimeout(3000);
  r = await p.evaluate(() => { fpTiles([{ entity_id: 'sensor.x', state: '1', attributes: {} }]); billsGo(); return !!document.getElementById('billsBtn'); }); await p.waitForTimeout(500);
  check('signed out: no button, and the file is not read', !r && !asked.some((a) => /bills\.js/.test(a)), r);
  let was = asked.length; r = await p.evaluate(async (src) => { (0, eval)(src.replace("'use strict';", '')); billsOpen(); await new Promise((s) => setTimeout(s, 500)); return !!document.getElementById('bills'); }, SRC); check('signed out: even with the file in hand it does not open and asks nothing', !r && !asked.slice(was).some((a) => /ha-stats|last_seen/.test(a)), asked.slice(was)); await p.context().close();

  for (const [nm, width, height, o] of [['phone', 390, 844], ['small phone', 320, 640, { dark: 1 }], ['iPad', 820, 1180, { dark: 1 }], ['kitchen iPad', 1024, 768], ['TV', 1536, 864, { dark: 1 }], ['wall screen', 1536, 864, { q: '?kiosk=1&rot=600' }]]) {
    asked.length = 0; p = await open(width, height, o); await p.waitForSelector('#billsBtn', { state: 'attached', timeout: 20000 });
    r = await p.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; const q = document.getElementById('billsBtn').getBoundingClientRect(); return { n: document.querySelectorAll('#billsBtn').length, h: q.height, over: q.right - innerWidth }; });
    check(nm + ': one button, it can be touched, and the file is not read before that', r.n === 1 && r.h >= 44 && r.over <= 0 && !asked.some((a) => /bills\.js/.test(a)), r);
    await p.evaluate(() => { const x = document.getElementById('billsBtn'); x.focus(); x.click(); }); await loaded(p); await p.waitForTimeout(200);
    r = await p.evaluate(() => { const b = document.getElementById('bills'), out = [], small = []; b.querySelectorAll('h2,h3,p,dt,dd,small').forEach((x) => { const q = document.createRange(); q.selectNodeContents(x); const z = q.getBoundingClientRect(), c = (x.closest('.bl-c') || b).getBoundingClientRect(); if (z.right > c.right + 1 || z.left < c.left - 1) out.push(x.textContent.slice(0, 40)); if (parseFloat(getComputedStyle(x).fontSize) < (innerWidth >= 1500 ? 18 : innerWidth >= 1000 ? 15 : 14)) small.push(x.textContent.slice(0, 40)); });
      const hit = (x, y) => { x = x.getBoundingClientRect(); y = y.getBoundingClientRect(); return x.width && y.width && x.right > y.left && x.left < y.right && x.bottom > y.top && x.top < y.bottom; }, chrome = document.getElementById('kioskChrome');
      return { n: b.querySelectorAll('.bl-c').length, fc: b.querySelectorAll('.bl-r').length, side: b.scrollWidth - b.clientWidth, down: b.scrollHeight - b.clientHeight, out, small, rows: [...b.querySelectorAll('.bl-c dl>div')].filter((x) => hit(x.children[0], x.children[1])).length, x: b.querySelector('.bl-x').getBoundingClientRect().height, chrome: chrome && getComputedStyle(chrome).display !== 'none' && [...b.querySelectorAll('.bl-c,h2')].some((x) => hit(x, chrome)) }; });
    check(nm + ': three cards, nothing sideways, no word outside its card, none on another', r.n === 3 && r.side <= 0 && !r.out.length && !r.rows && !r.chrome, r); check(nm + ': every word is big enough to read', !r.small.length, r.small); check(nm + ': on three even records there are three forecasts', r.fc === 3, r);
    if (width >= 1000) check(nm + ': it all fits without scrolling', r.down <= 0, r.down);
    if (!o || !o.q) { check(nm + ': the close button is 44 or more', r.x >= 44, r.x); await p.keyboard.press('Escape'); check(nm + ': Escape closes and gives the button back', await p.evaluate(() => document.getElementById('bills').hidden && document.activeElement.id === 'billsBtn' && document.documentElement.style.overflow !== 'hidden'), 0); }
    if (width === 390) {
      mode = 'old'; await p.evaluate(() => billsOpen()); await p.waitForFunction(() => /last heard/.test(document.querySelector('#bills [data-k=water]').textContent), null, { timeout: 9000 }).catch(() => {}); r = await p.evaluate(() => [...document.querySelectorAll('#bills .bl-h b')].map((x) => x.textContent)); check('a meter not heard for hours: said with its time', r.length === 2 && r.every((x) => /^The meter was last heard .+\d (AM|PM)\.$/.test(x)), r); mode = 'full'; await p.evaluate(() => billsClose());
      await p.evaluate(() => weekGo()); await p.waitForFunction(() => typeof WEEK !== 'undefined' && WEEK.cards && WEEK.cards.length); await p.evaluate(() => { WEEK.i = WEEK.cards.length - 1; weekShow(false); }); await p.click('.wk-p:not(.out) .wk-bills'); await p.waitForTimeout(300); check('This week at 301 leads here, and closes behind it', await p.evaluate(() => BILLS.open && !WEEK.open && document.getElementById('week').hidden), 0); await p.evaluate(() => billsClose()); }
    await p.context().close();
  }
  mode = 'mute'; p = await open(390, 844); await p.waitForSelector('#billsBtn', { state: 'attached' }); await p.evaluate(() => billsGo()); await loaded(p); r = await p.evaluate(() => document.querySelector('.bl-g').textContent); check('no answer, in the browser: three times said, no money shown', (r.match(/did not answer/g) || []).length === 3 && !/\$/.test(r), r); mode = 'full'; await p.context().close();
  p = await open(1536, 864, { q: '?kiosk=1&rot=6' }); await p.waitForSelector('#billsBtn', { state: 'attached' }); await p.evaluate(() => billsGo()); await loaded(p); await p.waitForTimeout(17000); check('wall screen: left alone it closes and the round goes on', await p.evaluate(() => !BILLS.open && document.getElementById('bills').hidden), 0);
  check('no error in the page', !errs.length, errs); await br.close(); srv.close();
})().catch((x) => check('the browser part ran', false, x.stack)).then(() => { console.log(`\nbills-page-test: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0); });
