#!/usr/bin/env node
// yard-counts-contrast-test.js - one mow count, readable tiles and nav, one service bar.
//
// 2026-12-22, all four on the live page that evening:
//   MOWS   the dashboard said 6, the yard map 5 and the season table 3. The map counted every run the box had
//          saved, two of which (garage calibration, a 4.5 min start) were not mows.
//   TILES  RAIN RISK, SOIL CONDITION and the rest used fixed bright colours: 2.3:1 on a white card.
//          contrast-check.js never saw it, because without data every tile is "--".
//   NAV    the closed tabs were 1.85:1 on black.
//   BARS   the dashboard bar was the share of time USED, the Services bar the share LEFT, in different words.
// Tiles are held to 4.5:1 although they are large type. Synthetic data; nothing here reaches the house.
// Usage: node scripts/yard-counts-contrast-test.js [app folder] [folder for pictures]
const path = require('path');
const REPO = path.join(__dirname, '..');
const ROOT = path.resolve(process.argv[2] || REPO);
const PICS = process.argv[3];
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

const HISTORY = [
  { date: '2026-08-12T00:35:27Z', hours_end: 5.575, hours_mow: 0.05 },     // calibration in the garage: 3 min
  { date: '2026-09-24T20:53:41Z', hours_end: 6.65, hours_mow: 1.075 },
  { date: '2026-10-23T21:58:25Z', hours_end: 7.0833, hours_mow: 0.4333 },
  { date: '2026-11-03T19:55:21Z', hours_end: 7.1583, hours_mow: 0.075 },   // a start: 4.5 min
  { date: '2026-11-03T21:17:07Z', hours_end: 7.7583, hours_mow: 0.6, dist_total_m: 9541 },
];
const CELLS = {};
for (let i = 0; i < 40; i++) CELLS[`${1000000 + i},${2000000 + (i % 7)}`] = (i % 3) + 1;   // mid-ocean, not a yard

// Three days that between them put every tile in its green, amber and red state.
const DAYS = {
  good: { t: 70, rh: 30, prob: 5, rain: 0, soil: 0.25, lvl: 'ok', hail: false },
  fair: { t: 85, rh: 74, prob: 40, rain: 0, soil: 0.15, lvl: 'warn', hail: false },
  poor: { t: 105, rh: 97, prob: 90, rain: 0.2, soil: 0.05, lvl: 'bad', hail: true },
};
const times = (n, min) => Array.from({ length: n }, (_, i) => new Date(Date.now() + (i * min - 1) * 60000).toISOString());
const mowDay = (d) => ({
  current: { temperature_2m: d.t, relative_humidity_2m: d.rh, wind_speed_10m: 4, weathercode: 1 },
  hourly: { time: times(72, 60), precipitation_probability: Array(72).fill(d.prob), precipitation: Array(72).fill(d.rain / 6),
    soil_temperature_0cm: Array(72).fill(60), soil_moisture_3_to_9cm: Array(72).fill(d.soil), soil_moisture_0_to_1cm: Array(72).fill(d.soil), weathercode: Array(72).fill(1) },
  minutely_15: { time: times(16, 15), precipitation: Array(16).fill(d.rain / 6), precipitation_probability: Array(16).fill(d.prob) },
});

let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + (typeof got === 'string' ? got : JSON.stringify(got)))); if (!ok) fails++; };

async function open(browser, theme, day, view) {
  const d = DAYS[day];
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: 1024, height: 900 }, timezoneId: 'America/Chicago' }, view || {}));
  await ctx.route('**/*', (rt) => (rt.request().url().startsWith(ORIGIN) ? rt.fallback() : rt.abort()));
  await ctx.route('**/api/**', (rt) => {
    const q = rt.request(), u = new URL(q.url());
    const send = (b, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (q.method() !== 'GET') return send({ ok: true });
    if (u.pathname === '/api/hours') return send(u.searchParams.has('coverage') ? { coverage: CELLS, coverage_n: 40, paused: false }
      : u.search ? { ok: true, mow_ids: [], tracks: [] }
      : { source: 'heartbeat', engine_running: false, hours: 7.7583, hours_seconds: 27930, dist_total_m: 9541, battery: 13.1, fw: '1.5.0',
        lastSync: new Date().toISOString(), history: HISTORY, coverage_n: 40, track: [], meter_hours: 15.6, meter_cal: { meter: 15.6, box: 7.7583, at: '2026-11-05T20:49:22Z', by: 'test' } });
    if (u.pathname === '/api/mowconditions') return send(mowDay(d));
    if (u.pathname === '/api/airquality') return send({ ok: true, aqi: 40, label: 'TEST', level: d.lvl, measured: true });
    if (u.pathname === '/api/fire') return send({ status: 'TEST', level: d.lvl });
    if (u.pathname === '/api/lightning') return send({ status: 'TEST', level: d.lvl, hail: d.hail });
    return send({}, 404);
  });
  await serveFromDisk(ctx, ROOT);
  const pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(String(e))); pg.on('dialog', (x) => x.accept());
  await watchLoads(pg, errs);
  await pg.addInitScript((t) => { localStorage.setItem('hcc_theme', t); }, theme);
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(1200);
  await pg.evaluate(() => {
    const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none';
    // 15.6 on the meter: clear coat overdue, one item due soon, the rest with time left.
    Object.keys(S.done).forEach((k) => { S.done[k] = 12; }); S.done.clearcoat = 3; S.done.oil = 0;
    document.getElementById('snav-yard').click(); renderAll(); mowerSync(); loadWeather();
  });
  await pg.waitForFunction(() => /\d/.test(document.getElementById('wxRisk').textContent) && /TEST/.test(document.getElementById('wxLightning').textContent)
    && document.querySelector('#mowSeasonBody tr') && /cells/.test(document.getElementById('yardCoverStats').textContent + document.getElementById('yardMapMsg').textContent), null, { timeout: 20000 }).catch(() => {});
  await pg.waitForTimeout(700);
  return { pg, errs, close: () => ctx.close() };
}

// WCAG ratio of an element's text against what is really painted behind it.
const RATIO = `(function(el){
  const P=(c)=>{const m=String(c).match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(',').map(parseFloat);return [p[0],p[1],p[2],p.length>3?p[3]:1];};
  const over=(f,b)=>[0,1,2].map((i)=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);
  const L=(c)=>{const f=(v)=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2]);};
  const st=[];let e=el;while(e){const s=getComputedStyle(e),g=s.backgroundImage.includes('gradient')?P(s.backgroundImage):null,b=P(s.backgroundColor);
    if(g)st.push(g);if(b&&b[3]>0)st.push(b);if((g&&g[3]===1)||(b&&b[3]===1))break;e=e.parentElement;}
  let bg=[255,255,255,1];st.reverse().forEach((c)=>{bg=over(c,bg);});
  const a=L(over(P(getComputedStyle(el).color),bg)),b=L(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
})`;
const TILES = ['wxRisk', 'wxSoil', 'wxSoilTemp', 'wxSoilMoist', 'wxGrassDew', 'wxRain90', 'wxRainNext', 'wxHeatStress', 'wxAir', 'wxLightning', 'wxHail', 'wxFire'];
const HERO = ['wxHeroAir', 'wxHeroLtg'];

(async () => {
  const browser = await chromium.launch();
  try {
    // ---- 1. one mow count -------------------------------------------------------------------------------
    const a = await open(browser, 'light', 'good');
    const counts = () => a.pg.evaluate(() => {
      const rows = (id) => [...document.querySelectorAll('#' + id + ' tr')].map((r) => [...r.cells].map((c) => c.textContent.trim()));
      const el = document.getElementById('totalMows');
      return { total: +el.textContent, label: el.nextElementSibling.textContent, season: rows('mowSeasonBody'), runs: rows('mowSensorHistBody'),
        map: document.getElementById('yardCoverStats').textContent + document.getElementById('yardMapMsg').textContent, last: S.log.find((x) => x.type === 'mow').title,
        hist: rows('histBody').map((r) => [r[0], r[1].replace(/^\W+/, ''), r[4]]),
        recent: [...document.querySelectorAll('#recentActivity .log-entry')].map((e) => [e.querySelector('.log-date').textContent.trim(), e.querySelector('.log-title').textContent.trim(), (e.querySelector('.log-note') || { textContent: '' }).textContent.trim()]) };
    });
    // 2026-12-23: Recent Activity stopped at May 31 while HISTORY, one tap away, had two engines after it, and neither showed the box's mows.
    const mowRows = (x) => x.hist.filter((r) => /^(Mow #\d|Mowed the yard)/.test(r[1])).length;
    let c = await counts();
    const sum = (x) => x.season.reduce((n, r) => n + (+r[1]), 0);
    must('6 mows on record: 3 by hand (May) and 3 by the box', c.total === 6, c.total);
    must('the season table adds up to the same number', sum(c) === c.total, { season: c.season, total: c.total });
    must('the first and last mow of 2026 are May 14 and Nov 3', /May 14/.test(c.season[0][4]) && /Nov 3/.test(c.season[0][4]), c.season);
    must('the yard map counts the box\'s 3 mows and says that is what it counts', /\b3 mows recorded by the sensor box/.test(c.map), c.map);
    must('the run list keeps all 5 runs and marks the 2 that were not mows', c.runs.length === 5 && c.runs.filter((r) => /not a mow/.test(r.join(' '))).length === 2, c.runs);
    must('the dashboard number says what it counts', /record/i.test(c.label), c.label);
    must('HISTORY lists every mow the dashboard counts', mowRows(c) === c.total, [mowRows(c), c.total]);
    must('Recent Activity is the top five of HISTORY, word for word', c.recent.length === 5 && JSON.stringify(c.recent) === JSON.stringify(c.hist.slice(0, 5)), [c.recent, c.hist.slice(0, 5)]);
    must('and so it holds the engines and the box\'s last mow with its minutes', /engine installed/.test(c.recent[0][1]) && c.recent.some((r) => r[0] === 'Nov 3, 2026' && /^36 min/.test(r[2])), c.recent);
    await a.pg.evaluate(() => { showModal('mow'); document.getElementById('mi-hrs').value = '16.6'; saveMow(); });
    await a.pg.waitForTimeout(500);
    c = await counts();
    must('logging a mow moves both to 7, and it is titled Mow #7', c.total === 7 && sum(c) === 7 && c.last === 'Mow #7', { total: c.total, season: sum(c), title: c.last });
    must('and HISTORY and Recent Activity with them', mowRows(c) === 7 && c.recent.some((r) => r[1] === 'Mow #7'), [mowRows(c), c.recent]);
    must('no page errors (counts)', a.errs.length === 0, a.errs);
    await a.close();

    // ---- 2. service bars: the same item, the same bar, the same words ----------------------------------
    const b = await open(browser, 'light', 'good');
    const bars = await b.pg.evaluate(() => {
      const row = (r) => {
        const leaf = [...r.querySelectorAll('div')].find((x) => !x.children.length && /[A-Za-z]{3}/.test(x.textContent)), fill = [...r.querySelectorAll('div')].find((x) => /%$/.test(x.style.width));
        const mono = [...r.querySelectorAll('div')].find((x) => /mono/.test(x.style.fontFamily)), pill = r.querySelector('.pill');
        return { name: leaf.textContent.replace(/[^\w /-]/g, '').trim(), width: fill ? fill.style.width : '', pill: pill ? pill.textContent : '', line: mono ? mono.textContent.trim() : '' };
      };
      const by = (list) => Object.fromEntries(list.map((x) => [x.name, x]));
      return { dash: [...document.querySelectorAll('#countdownList > div')].map(row), svc: by([...document.querySelectorAll('#serviceList .card')].map(row)),
        alerts: [...document.querySelectorAll('#alertsList .alert-item')].map((x) => ({ name: x.querySelector('.alert-name').textContent.trim(), sub: x.querySelector('.alert-sub').textContent.trim() })) };
    });
    const diff = bars.dash.filter((x) => JSON.stringify(x) !== JSON.stringify(bars.svc[x.name])).map((x) => [x, bars.svc[x.name]]);
    must('every dashboard service bar is the Services bar: same fill, same words', bars.dash.length === 4 && diff.length === 0, diff.slice(0, 1));
    must('the dashboard alerts use the Services words too', bars.alerts.length >= 1 && bars.alerts.every((x) => bars.svc[x.name] && bars.svc[x.name].pill === x.sub), bars.alerts.map((x) => [x, bars.svc[x.name]]));
    must('an overdue item says by how much', /0\.6 hrs overdue/.test(JSON.stringify(bars.alerts)), bars.alerts);
    await b.close();

    // ---- 3. tiles in every state, and the nav, in both themes ------------------------------------------
    const bright = {};
    for (const theme of ['light', 'dark']) {
      const low = [], seen = {};
      for (const day of Object.keys(DAYS)) {
        const p = await open(browser, theme, day);
        const r = await p.pg.evaluate(([ids, hero, fn]) => {
          const ratio = eval(fn), one = (i) => { const e = document.getElementById(i); return { id: i, text: e.textContent.trim(), color: getComputedStyle(e).color, ratio: +ratio(e).toFixed(2) }; };
          return { tiles: ids.map(one), hero: hero.map((i) => getComputedStyle(document.getElementById(i)).color) };
        }, [TILES, HERO, RATIO]);
        r.tiles.forEach((t) => { (seen[t.id] = seen[t.id] || new Set()).add(t.color); if (t.ratio < 4.5 || /^(--)?$/.test(t.text)) low.push(`${day} ${t.id} "${t.text}" ${t.ratio}:1`); });
        (bright[day] = bright[day] || []).push(r.hero.join(' '));
        if (day === 'good') {
          const words = await p.pg.evaluate((fn) => { const ratio = eval(fn); return [...document.querySelectorAll('#section-yard .wx-lbl, #section-yard .card div')].filter((e) => e.matches('.wx-lbl') || (!e.children.length && /^(System Health|Conditions)$/.test(e.textContent.trim()))).map((e) => ({ t: e.textContent.trim(), r: +ratio(e).toFixed(2) })); }, RATIO);
          must(`${theme}: the tile labels and the two headings over them read at 4.5:1 or better (${words.length})`, words.length === 14 && words.every((x) => x.r >= 4.5), words.filter((x) => x.r < 4.5).map((x) => x.t + ' ' + x.r).join(', ') || words.length);
          const nav = await p.pg.evaluate((fn) => { const ratio = eval(fn); return [...document.querySelectorAll('.snav-btn')].map((e) => ({ t: e.textContent.trim(), on: e.classList.contains('active'), r: +ratio(e).toFixed(2) })); }, RATIO);
          must(`${theme}: every nav button reads at 4.5:1 or better (${nav.length})`, nav.length >= 7 && nav.every((x) => x.r >= 4.5), nav.filter((x) => x.r < 4.5).map((x) => x.t + ' ' + x.r).join(', '));
          const on = nav.find((x) => x.on);
          must(`${theme}: the open tab still stands out from the closed ones`, !!on && nav.filter((x) => !x.on).every((x) => on.r > x.r * 1.4), nav);
        }
        must(`${theme} ${day}: no page errors`, p.errs.length === 0, p.errs);
        await p.close();
      }
      must(`${theme}: all 12 tiles read at 4.5:1 or better, good, fair and poor`, low.length === 0, low.length + ' low: ' + low.slice(0, 5).join('; '));
      // Hail and dew have two states, soil temperature one, the others three.
      const n = Object.fromEntries(TILES.map((i) => [i, seen[i].size]));
      must(`${theme}: the tiles did change colour between the days`, TILES.every((i) => n[i] >= (i === 'wxSoilTemp' ? 1 : i === 'wxHail' ? 2 : 3)), n);
    }
    must('the WEATHER photo keeps its bright words in both themes', Object.values(bright).every((x) => x[0] === x[1]), bright);

    if (PICS) for (const [name, view] of [['tv', { viewport: { width: 1536, height: 864 } }], ['ipad', { viewport: { width: 1180, height: 820 } }], ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }]]) for (const theme of ['light', 'dark']) {
      const p = await open(browser, theme, name === 'tv' ? 'poor' : 'fair', view);
      await p.pg.screenshot({ path: path.join(PICS, `${name}-${theme}-dash.png`), fullPage: true });
      for (const tab of ['SERVICES', 'HISTORY']) {
        await p.pg.evaluate((t) => { const b = [...document.querySelectorAll('#section-yard .tab')].find((x) => x.textContent.trim().toUpperCase() === t); if (b) b.click(); }, tab);
        await p.pg.waitForTimeout(400);
        await p.pg.screenshot({ path: path.join(PICS, `${name}-${theme}-${tab.toLowerCase()}.png`), fullPage: true });
      }
      await p.close();
    }
  } finally { await browser.close(); }
  console.log(fails ? '\n' + fails + ' CHECK(S) FAILED' : '\nALL COUNT / CONTRAST / BAR CHECKS PASS');
  process.exit(fails ? 1 : 0);
})();
