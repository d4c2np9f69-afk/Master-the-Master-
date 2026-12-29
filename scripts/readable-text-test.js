#!/usr/bin/env node
// readable-text-test.js - the words are big enough to read, and still fit (2026-12-23).
//
// Jeff asked twice for bigger text. A lot of it was 5 to 10 px on a phone. This test holds two things
// together, because either one alone is easy and useless:
//   nothing smaller than 11 px   on any tab, on a phone, a tablet, the kitchen screen and the TV
//   nothing pays for it          no page scrolls sideways, no word on a photo is cut off or leaves its
//                                panel, and no panel leaves its photo
// The words on the photos are filled with the longest real values before they are measured: with the
// "--" a page starts with, everything always fits.
//
// Left out on purpose: the camera part (its layout is frozen) and the bottom buttons (seven across a
// phone; their size is a layout of its own).
//
// The page comes from disk, every /api call gets an empty answer, nothing reaches the live site.
// Usage: node scripts/readable-text-test.js [--shots <dir>] [--root <dir>] [--only 390,820]
const fs = require('fs');
const path = require('path');
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

const SANDBOX_PW = '/opt/node22/lib/node_modules/playwright';
const SANDBOX_CHROME = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
let chromium, sandbox = false;
try { ({ chromium } = require(SANDBOX_PW)); sandbox = fs.existsSync(SANDBOX_CHROME); } catch (e) { ({ chromium } = require('playwright')); }

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const REPO = path.resolve(arg('--root') || path.join(__dirname, '..')), SHOTS = arg('--shots');
const MIN = 11;
const SCREENS = [[360, 780], [390, 844], [820, 1180], [1024, 768], [1536, 864]]
  .filter(([w]) => !arg('--only') || arg('--only').split(',').includes(String(w)));

let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (detail ? '  -> ' + detail : '')); } };

// ---- 1. the page as written: no size under 11 px outside the parts left alone --------------------
const LEFT_ALONE = /\.cam-|\.ai-|\.snav-btn|\.cast-btn span|\.alexa-btn span/;
const lines = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').split(/\r?\n/);
const small = [];
let rule = '';   // a style rule can run over several lines; its name stands on the first
lines.forEach((l, i) => {
  if (/^\s*[.#@a-z][^;]*\{/.test(l)) rule = l; else if (/^\s*\}/.test(l)) rule = '';
  if (LEFT_ALONE.test(l) || (rule && !rule.includes('}') && LEFT_ALONE.test(rule))) return;
  for (const m of l.matchAll(/(?:font-size:\s*(?:clamp\(\s*)?|ctx\.font='[a-z0-9 ]*?)([\d.]+)px/g)) if (+m[1] > 0 && +m[1] < MIN) small.push(`line ${i + 1}: ${m[0]}`);
});
console.log('as written');
check(`no text size under ${MIN} px in the page`, !small.length, `${small.length}: ${small.slice(0, 6).join(' | ')}`);

// ---- 2. as shown ---------------------------------------------------------------------------------
const TABS = require('./lib/all-tabs');

// The longest values these places really show.
const LONG = {
  wxInTemp: '100°F', wxInHum: '100%', wxTemp: '-12°F', wxFeels: '-22°F', wxDew: '-12°F', wxHumidity: '100%', wxWindSpd: '12.4 mph', wxWindDir: '292° WNW',
  wxHeroGust: '28.4 / 41.6 mph', wxPressure: '30.12 inHg', wxAbsPress: '29.42 inHg', wxObsTime: '11:58 PM', wxRainDay: '12.34"', wxRainRate: '10.34 in/h', wxHeroRain7d: '12.34"',
  wxRainMonth: '12.34"', wxLastRain: 'Dec 22', wxRainLife: '123.45"', wxUV: '11.2 Extreme', wxSolarRad: '1024.5 W/m²', wxLux: '120,000', wxHeroHeat: 'MODERATE', wxHeroAir: '151 UNHEALTHY', wxHeroLtg: 'NEARBY · 12 mi',
  irrMode: 'OFFLINE', irrRainDelay: 'Unknown', irrHeroSmartZones: '4 zones',
  yardHeroHours: '1,234.5 hrs', yardHeroSvc: '123.4 hrs', yardHeroReady: 'Good to Mow',
  'grd-people': '2 HOME', 'grd-water': '3 LEAK SENSORS NOT REPORTING', 'grd-electric': 'Meter pending', 'grd-gas': 'NO READING', 'grd-hvac': 'NOT REPORTING', 'grd-garage': 'Sensor pending',
  'grd-doors': '2 NOT REPORTING', 'grd-devices': '12 not answering', 'grd-smoke': 'SMOKE ALARM',
  carScrOdo: '130,000', carScrRange: '412 mi', carScrFuel: '100%', carHeroLockState: '🔓 Unlocked',
  tsCur: '100°', tsSet: '78°', tsModeBadge: 'COOL', tsFanBadge: 'FAN MEDIUM · RUNNING', tsLastSync: '11:58 PM',
  'util-water-chip': 'NOT LIVE', 'util-gas-chip': 'NOT LIVE', 'util-elec-chip': 'NOT LIVE', 'util-elec-now-lbl': 'Latest Hour',
};
const UNIT = { 'util-water-today': ['193,405.5', 'gal'], 'util-water-month': ['12,340.5', 'gal'], 'util-water-flow': ['12.4', 'gpm'], 'util-sewer-cost': ['$123.45', 'since Dec 12'],
  'util-gas-today': ['1,234.5', 'ccf'], 'util-gas-month': ['123.4', 'ccf'], 'util-elec-now': ['12.4', 'kWh · 10-11 PM Wed'], 'util-elec-today': ['123.4', 'kWh'], 'util-elec-yesterday': ['123.4', 'kWh'],
  'util-elec-peak': ['10-11 PM', '12.4 kWh'], 'util-elec-month': ['1,234.5', 'kWh'] };
const MONEY = ['util-water-cost', 'util-garbage-cost', 'util-stormwater-cost', 'util-combined-cost', 'util-gas-cost', 'util-elec-cost'];

// Runs in the page. Fills, measures and gives back the findings, all in one go so no timer gets between.
const measure = ({ LONG, UNIT, MONEY, MIN }) => {
  const put = (id, fn) => { const e = document.getElementById(id); if (e) fn(e); };
  for (const k in LONG) put(k, (e) => { e.textContent = LONG[k]; });
  for (const k in UNIT) put(k, (e) => { e.innerHTML = UNIT[k][0] + '<span class="util-stat-unit">' + UNIT[k][1] + '</span>'; });
  for (const k of MONEY) put(k, (e) => { e.textContent = '$123.45'; });
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
  const seen = (e) => { if (!e.offsetParent) return false; const q = e.getBoundingClientRect(), s = getComputedStyle(e); return q.width > 1 && q.height > 1 && s.visibility !== 'hidden'; };
  const name = (e) => (e.id ? '#' + e.id : '.' + String(e.className && e.className.baseVal === undefined ? e.className : e.tagName).split(' ')[0]) + ' "' + own(e).slice(0, 28) + '"';
  const camera = '[class*="cam-"],[id*="cam-"],[id^="cam"],[class*="ai-label"],[class*="ai-time"]';
  const tiny = [], bad = [];
  for (const e of document.querySelectorAll('body *')) {
    if (!own(e) || !seen(e) || e.closest('.snav-btn') || e.closest(camera) || e.closest('script,style')) continue;
    const fs = parseFloat(getComputedStyle(e).fontSize);
    if (fs < MIN - 0.01) tiny.push(name(e) + ' ' + fs.toFixed(1));
  }
  // The words that sit on a photo: [photo, panel, everything with words in it]
  const PANELS = [['.sec-hero-weather', '.wx-hero-readout', '.wx-hero-lbl,.wx-hero-val'], ['.sec-hero-irr', '.irr-hero-panel', '.irr-hero-lbl,.irr-hero-val,.irr-hero-btn'],
    ['.sec-hero-guardian', '.grd-hero-readout', '.grd-hero-lbl,.hs-val'], ['.sec-hero-yard', '.yard-hero-readout', '.yard-hero-lbl,.yard-hero-val'],
    ['.sec-hero-car', '.car-hero-controls', '.car-hero-lockstate,.car-hero-btn,.car-hero-why'], ['.sec-hero-car', '.car-screen-cluster', '.car-screen-val,.car-screen-lbl'], ['.sec-hero-car', '.car-screen-centre', '.car-screen-val,.car-screen-lbl'],
    ['.lux-photo-wrap', '.lux-fp-panel', '.lux-fp-temp-lbl,.lux-fp-temp-big,.lux-badge,.lux-mode-btn,.lux-fan-btn,.lux-fp-foot span,.lux-adj-btn'], ['.lux-photo-wrap', '.lux-wx-patch', '.lux-wx-lbl,.lux-wx-val'],
    ['.util-banner', '.util-overlay-bottom', '.util-head-name,.util-chip,.util-stat-label,.util-stat-val,.util-stat-unit,.util-foot']];
  for (const [photo, panel, words] of PANELS) for (const ph of document.querySelectorAll(photo)) for (const pn of ph.querySelectorAll(panel)) {
    if (!seen(pn)) continue;
    const P = ph.getBoundingClientRect(), Q = pn.getBoundingClientRect();
    if (Q.top < P.top - 1 || Q.bottom > P.bottom + 1 || Q.left < P.left - 1 || Q.right > P.right + 1) bad.push(`${panel} leaves its photo by ${Math.round(Math.max(P.top - Q.top, Q.bottom - P.bottom, P.left - Q.left, Q.right - P.right))}px`);
    for (const w of pn.querySelectorAll(words)) {
      if (!seen(w) || !w.textContent.trim()) continue;
      const r = document.createRange(); r.selectNodeContents(w); const t = r.getBoundingClientRect(), box = w.closest('.util-stats') ? w.closest('.util-stats').getBoundingClientRect() : Q;
      if (w.scrollWidth > w.clientWidth + 1 && getComputedStyle(w).display !== 'inline') bad.push(name(w) + ` cut by ${w.scrollWidth - w.clientWidth}px`);
      else if (t.left < box.left - 1 || t.right > box.right + 1 || t.top < box.top - 1.5 || t.bottom > box.bottom + 1.5) bad.push(name(w) + ' outside its panel');
    }
  }
  return { tiny: [...new Set(tiny)], bad: [...new Set(bad)], side: document.documentElement.scrollWidth - innerWidth };
};

(async () => {
  const browser = await chromium.launch(sandbox ? { executablePath: SANDBOX_CHROME } : {});
  for (const [width, height] of SCREENS) {
    const phone = width < 600;
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, timezoneId: 'America/Chicago' });
    await ctx.addInitScript(() => { if (window !== window.top) return; localStorage.setItem('ha_token', 'x'.repeat(40)); localStorage.setItem('ctrl_token', 'made-up'); });
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('**/*', (rt) => {
      const u = new URL(rt.request().url());
      if (u.origin !== ORIGIN) return rt.abort();
      if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: u.pathname === '/api/ha' && /states/.test(u.search) ? '[]' : '{}' });
      return rt.fallback();
    });
    await serveFromDisk(page, REPO);
    await watchLoads(page, errs);
    await page.goto(ORIGIN + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
    console.log(`\n${width} x ${height}`);
    const tiny = [], bad = [], side = [];
    for (const [tab, js] of TABS) {
      try { await page.evaluate(js); } catch (e) { bad.push(`${tab}: does not open (${e.message.split('\n')[0].slice(0, 80)})`); continue; }
      await page.waitForTimeout(350);
      const r = await page.evaluate(measure, { LONG, UNIT, MONEY, MIN });
      r.tiny.forEach((x) => tiny.push(`${tab}: ${x}`)); r.bad.forEach((x) => bad.push(`${tab}: ${x}`));
      if (r.side > 0) side.push(`${tab} by ${r.side}px`);
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${width}-${tab.replace(' ', '-')}.png`), fullPage: true }); }
    }
    // The weather photo is dark in both themes, so its status words need the bright colours, not the ones made for white cards.
    const dull = await page.evaluate(() => { document.documentElement.classList.add('light'); const c = getComputedStyle(document.querySelector('.wx-hero-readout')), root = getComputedStyle(document.documentElement);
      return ['--ok', '--warn', '--bad', '--info'].filter((k) => c.getPropertyValue(k).trim() === root.getPropertyValue(k).trim()); });
    // One way of writing on the nine front page tiles at every size (2026-12-25: "Idle" beside "ALL CLOSED"); an alarm keeps its capitals.
    const mixed = await page.evaluate(() => [...document.querySelectorAll('.grd-hero-cell .hs-val')].filter((e, i, all) => { e.className = 'hs-val ' + (i === all.length - 1 ? 'hs-red' : 'hs-ok'); return getComputedStyle(e).textTransform !== (i === all.length - 1 ? 'none' : 'lowercase'); }).map((e) => e.id));
    const hrs = await page.evaluate(() => { hccSection('yard', document.getElementById('snav-yard')); const n = document.getElementById('hdrHours').getBoundingClientRect(), u = document.querySelector('.hour-meter-unit').getBoundingClientRect(); return { n: [n.top, n.bottom], u: [u.top, u.bottom], w: u.width }; });
    const show = (a) => `${a.length}: ${a.slice(0, SHOTS ? 200 : 8).join(' | ')}`;
    check(`no visible text under ${MIN} px on ${TABS.length} tabs`, !tiny.length, show(tiny));
    check('no tab scrolls sideways', !side.length, show(side));
    check('every word on a photo is whole and inside its panel', !bad.length, show(bad));
    check('status words on the weather photo keep their bright colours', !dull.length, dull.join(', '));
    check('the front page tiles are all written the same way', !mixed.length, mixed.join(', '));
    check('HRS stands beside the hour meter number, not under it', hrs.w > 0 && hrs.u[0] < hrs.n[1] && hrs.u[1] > hrs.n[0], JSON.stringify(hrs));
    check('no page errors', !errs.length, show([...new Set(errs)]));
    await ctx.close();
  }
  await browser.close();
  console.log(`\nreadable-text: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('readable-text-test crashed:', e); process.exit(1); });
