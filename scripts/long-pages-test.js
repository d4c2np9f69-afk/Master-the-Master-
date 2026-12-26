#!/usr/bin/env node
// long-pages-test.js - you can get to a card without scrolling past everything else (2026-12-23).
//
// 301 GUARDIAN was about eleven phone screens long, and PARTS and HISTORY were nine. Tested as a person uses it,
// with real taps, on a phone, an iPad and the TV:
//   the nine cells on the house photo   each one brings its card, title in view: on a phone in the sheet, else down the page
//   the row of jump buttons             iPad and TV: the same (on an iPad Lights, Vacuum and Clock come in the sheet); a button is there only while its card is
//   slow answers                        cards further up that open late do not push the card away
//   (the phone's rows, its tabs and its sheet have their own test: front-door-test.js)
//   Top                                 comes after two screens, goes to the top, is not on the map or the inventory
//   HISTORY and PARTS                   ten first, "Show all" shows all, the find box and paper reach everything
//   nothing sideways, no page errors, and the hail tooltip goes away with its value
//
// The page comes from disk. The house is made up, every answer is written here, and nothing reaches the live site.
// Usage: node scripts/long-pages-test.js [--shots <dir>] [--root <dir>] [--only 390,820]
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const ROOT = path.resolve(arg('--root') || path.join(__dirname, '..')), SHOTS = arg('--shots');
const SCREENS = [['phone', 390, 844], ['ipad', 820, 1180], ['tv', 1536, 864]].filter((s) => !arg('--only') || arg('--only').split(',').includes(String(s[1])));

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (got === undefined ? '' : '  -> ' + JSON.stringify(got).slice(0, 300))); } };

const CELLS = { people: 'grdModal', water: 'utilWater', electric: 'utilElectric', gas: 'utilGas', hvac: 'tstatCard', garage: 'garageCard', doors: 'doorsCard', devices: 'grdModal', smoke: 'smokeCard' };
const JUMPS = { Alarms: 'smokeCard', Doors: 'doorsCard', Thermostat: 'tstatCard', Meters: 'utilHdr', Lights: 'lightsCard', Garage: 'garageCard', 'Garage fan & ionizer': 'gfanCard', Vacuum: 'vacuumCard', Clock: 'clockCard' };
const WX_JUMPS = { '10-Day': 'wxForecastCard', Scanners: 'wxEmergencyCard', Burning: 'burnCard', Station: 'wxStationCard', Spotter: 'wxSpotterCard' };
const NEEDS_HOUSE = ['Alarms', 'Doors', 'Garage', 'Garage fan & ionizer', 'Vacuum', 'Clock'];

// ---- a made-up house
const now = new Date().toISOString();
const thing = (entity_id, state, attributes) => ({ entity_id, state, attributes: attributes || {}, last_changed: now, last_updated: now, last_reported: now });
const HOUSE = [
  ...['Hall', 'Kitchen', 'Bedroom'].flatMap((r) => [thing(`binary_sensor.test_${r}_smoke_alarm`.toLowerCase(), 'off', { device_class: 'smoke', friendly_name: r + ' Smoke' })]),
  ...['Front', 'Back', 'Side', 'Patio', 'Shed'].map((r) => thing(`binary_sensor.test_${r}_door`.toLowerCase(), 'off', { device_class: 'door', friendly_name: r + ' Door' })),
  ...['Lamp', 'Desk', 'Porch'].map((r) => thing(`light.test_${r}`.toLowerCase(), 'off', { friendly_name: r })),
  thing('cover.test_garage_door', 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }),
  thing('vacuum.test_robot', 'docked', { friendly_name: 'Robot', battery_level: 100 }),
  thing('input_boolean.grandfather_clock', 'on'), thing('input_boolean.grandfather_clock_quarter_chimes', 'on'),
  thing('automation.hcc_grandfather_clock', 'on', { last_triggered: now }),
];

async function open(browser, [, width, height], { login = true, wait = 0, anchor = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000, serviceWorkers: 'block', timezoneId: 'America/Chicago' });
  const api = { hail: { hail: true } }, errs = [];
  await ctx.route('**/*', (rt) => (rt.request().url().startsWith(ORIGIN) ? rt.fallback() : rt.abort()));
  await ctx.route('**/api/**', async (rt) => {
    const u = new URL(rt.request().url()), json = (body, status = 200) => rt.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (rt.request().method() !== 'GET') return rt.abort();
    if (u.pathname === '/api/lightning') return json(api.hail);
    if (u.pathname !== '/api/ha') return json({});
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const p = decodeURIComponent(u.searchParams.get('path') || '');
    if (p === '/api/') return json({ message: 'API running.' }).catch(() => {});   // the cards wait for this answer
    if (p === '/api/states') return json(HOUSE).catch(() => {});
    const one = HOUSE.find((s) => p === '/api/states/' + s.entity_id);
    return (one ? json(one) : json([], p.startsWith('/api/states/') ? 404 : 200)).catch(() => {});
  });
  await serveFromDisk(ctx, ROOT);
  await ctx.addInitScript(([login, anchor]) => {
    if (window !== window.top) return;   // the page also holds frames, which may not touch the storage
    if (login) { localStorage.setItem('ha_token', 'test'); localStorage.setItem('ctrl_token', 'test'); }
    // Safari does not hold the place when something above grows; Chromium does. Switch that off, or it hides the fault.
    if (!anchor) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.overflowAnchor = 'none'; document.body.style.overflowAnchor = 'none'; });
  }, [login, anchor]);
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await watchLoads(pg, errs);
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
  return { ctx, pg, errs, api };
}
// until the page has been still for a third of a second
const still = (pg) => pg.evaluate(() => new Promise((done) => {
  let y = -1, t = Date.now(); const end = t + 6000;
  (function look() { if (scrollY !== y) { y = scrollY; t = Date.now(); } if (Date.now() - t > 330 || Date.now() > end) return done(y); requestAnimationFrame(look); })();
}));
const toTop = async (pg) => { await pg.evaluate(() => scrollTo(0, 0)); await still(pg); };
const sideways = (pg) => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);

// Is the card's title on the screen, not under a bar that sticks to the top, with nothing on top of it?
const landed = (pg, id) => pg.evaluate((id) => {
  const card = document.getElementById(id); if (!card) return { why: 'no #' + id };
  const title = card.matches('.sec-hdr') ? card : card.querySelector('.card-title,.util-head') || card, r = title.getBoundingClientRect();
  const bar = Math.max(0, ...[...document.querySelectorAll('.tabs,.car-tabs,.app-hdr')].filter((b) => b.offsetParent && getComputedStyle(b).position === 'sticky').map((b) => b.getBoundingClientRect())
    .filter((b) => b.top < innerHeight / 3).map((b) => b.bottom));
  const top = Math.round(card.getBoundingClientRect().top), hit = r.height ? document.elementFromPoint(r.left + 24, r.top + r.height / 2) : null;
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;   // the last cards cannot come higher than the page allows
  const ok = r.height > 0 && r.top >= bar && r.bottom <= innerHeight && !!hit && card.contains(hit) && (top < bar + 40 || end);
  return { ok, id, top, title: [Math.round(r.top), Math.round(r.bottom)], bar: Math.round(bar), end };
}, id);
// On a phone the card comes up in the sheet. Is it that card, with its title on the screen and nothing on top of it? Then close it.
const inSheet = async (pg, id) => {
  const l = await pg.evaluate((id) => { const b = document.getElementById('sheetBody'), card = document.getElementById(id); if (!b || !card || !b.contains(card)) return { ok: false, id, why: 'not in the sheet' };
    const title = card.querySelector('.card-title,.util-head') || card, r = title.getBoundingClientRect(), hit = document.elementFromPoint(r.left + 24, r.top + r.height / 2);
    return { ok: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && !!hit && card.contains(hit), id, title: [Math.round(r.top), Math.round(r.bottom)] }; }, id);
  await pg.keyboard.press('Escape'); return l;
};
const tap = async (pg, el) => { if (!el) return false; await el.click(); await still(pg); return true; };

(async () => {
  const browser = await chromium.launch();
  try {
    for (const scr of SCREENS) {
      const [name, width, height] = scr, at = name + ' ' + width, phone = width < 768, arrived = phone ? inSheet : landed;
      console.log('\n' + at);

      // ---- 301 GUARDIAN, everything answered
      let { ctx, pg, errs, api } = await open(browser, scr);
      await pg.waitForFunction(() => ['smokeCard', 'doorsCard', 'garageCard', 'vacuumCard', 'clockCard'].every((i) => document.getElementById(i).style.display !== 'none'), null, { timeout: 15000 });
      await pg.waitForTimeout(600);
      check(`${at}: nothing sideways on 301 GUARDIAN`, await sideways(pg) <= 0, await sideways(pg));
      if (SHOTS) { await pg.screenshot({ path: path.join(SHOTS, `long-${name}-home-top.png`) }); await pg.screenshot({ path: path.join(SHOTS, `long-${name}-home.png`), fullPage: true }); }

      const small = await pg.evaluate((ids) => ids.map((k) => {   // how much of the screen answers to this cell, up and down through its middle
        const cell = document.getElementById('grd-' + k).closest('button'); if (!cell) return [k, 'not a button'];
        cell.scrollIntoView({ block: 'center' });
        const r = cell.getBoundingClientRect(), x = r.left + r.width / 2; let n = 0;
        for (let y = Math.floor(r.top) - 30; y < r.bottom + 30; y++) { const e = document.elementFromPoint(x, y); if (e && e.closest('button') === cell) n++; }
        return [k, n];
      }).filter((c) => !(c[1] >= 44)), Object.keys(CELLS));
      check(`${at}: all nine cells are buttons, 44 px or more to tap`, small.length === 0, small);
      for (const [k, id] of Object.entries(CELLS)) {
        await toTop(pg);
        const did = await tap(pg, await pg.$(`button:has(#grd-${k})`)), l = id === 'grdModal'   // DEVICES and PEOPLE open a list (2026-12-25)
          ? await still(pg).then(() => pg.evaluate((k) => { const m = document.getElementById('grdModal'), r = { ok: m.classList.contains('show') && (k === 'people' ? /People/ : /System Details/).test(m.innerText), text: m.innerText.slice(0, 80) }; grdClose(); return r; }, k)) : await arrived(pg, id);
        check(`${at}: the ${k} cell brings ${id}`, did && l.ok, did ? l : 'the cell is not a button');
      }
      await toTop(pg);
      const key = await pg.evaluate(() => { const b = document.getElementById('grd-hvac').closest('button'); if (b) b.focus(); return !!b && document.activeElement === b; });
      if (key) { await pg.keyboard.press('Enter'); await still(pg); }
      check(`${at}: Enter on a cell works like a tap`, key && (await arrived(pg, 'tstatCard')).ok);

      if (phone) check(`${at}: no jump row, the phone has its own rows`, await pg.evaluate(() => !document.getElementById('jumpRow').getClientRects().length && document.getElementById('fdRows').getClientRects().length === 1).catch(() => false));
      else {
        await toTop(pg);
        const row = await pg.evaluate(() => { const r = document.getElementById('jumpRow'); if (!r) return { names: [] };
          const b = [...r.querySelectorAll('button')].filter((x) => x.offsetParent), q = b.map((x) => x.getBoundingClientRect());
          return { names: b.map((x) => x.textContent.trim()), lines: new Set(q.map((x) => Math.round(x.top))).size, right: Math.max(...q.map((x) => x.right)), low: Math.min(...q.map((x) => x.height)), slides: r.scrollWidth > r.clientWidth + 1,
            order: [document.querySelector('.sec-nav'), r, document.querySelector('.dispatch-card')].map((e) => e.getBoundingClientRect().top) }; });
        check(`${at}: the row has one button for each card, in order`, row.names.join() === Object.keys(JUMPS).join(), row.names);
        check(`${at}: the row sits under the tabs and above the dispatch board, 44 px or taller`, row.low >= 44 && row.order[0] < row.order[1] && row.order[1] < row.order[2], row);
        check(`${at}: every button is in view`, row.lines === 1 && !row.slides && row.right <= width, row);
        for (const [label, id] of Object.entries(JUMPS)) {
          await toTop(pg);
          const did = await tap(pg, await pg.$(`#jumpRow button:text-is("${label}")`)), l = await (width < 1200 && ['lightsCard', 'vacuumCard', 'clockCard'].includes(id) ? inSheet : landed)(pg, id);
          check(`${at}: ${label} lands on ${id}`, did && l.ok, did ? l : 'no such button');
          if (SHOTS && did && label === 'Thermostat') await pg.screenshot({ path: path.join(SHOTS, `long-${name}-after-thermostat-tap.png`) });
        }

        await toTop(pg); await tap(pg, await pg.$('#jumpRow button:text-is("Garage")'));
        await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForTimeout(700);   // what a tap on the iPhone's clock does: no touch, no key, only a scroll
        check(`${at}: right after a jump, a tap on the iPhone's clock still goes to the top`, row.names.length > 0 && await pg.evaluate(() => scrollY) === 0, await pg.evaluate(() => scrollY));
      }

      // ---- Top
      const topBtn = () => pg.evaluate(() => { const b = document.getElementById('topBtn'); if (!b || !b.offsetParent && !b.getClientRects().length) return null; const r = b.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; });
      await toTop(pg);
      const atTop = await topBtn();
      await pg.evaluate(() => scrollTo(0, innerHeight * 1.5)); await still(pg);
      const oneScreen = await topBtn();
      await pg.evaluate(() => { scrollTo(0, innerHeight * 2.3); document.getElementById('cartFab').className = 'cart-fab show'; toast('A long message, long enough to fill the whole width of a phone screen'); }); await still(pg);
      const shown = await topBtn();
      const near = await pg.evaluate(() => ['cartFab', 'toast'].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return { i, top: r.top, bottom: r.bottom, left: r.left, right: r.right }; }));
      const over = shown && near.filter((o) => shown.left < o.right && shown.right > o.left && shown.top < o.bottom && shown.bottom > o.top);
      check(`${at}: Top is not there at the start and comes after two screens`, !atTop && !oneScreen && !!shown, { atTop, oneScreen, shown });
      check(`${at}: Top is 44 px and clear of the cart button and the messages`, !!shown && shown.bottom - shown.top >= 44 && shown.right - shown.left >= 44 && over.length === 0, { shown, over });
      if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, `long-${name}-home-top-button.png`) });
      const went = await tap(pg, shown && await pg.$('#topBtn'));
      check(`${at}: Top goes to the top and is gone`, went && await pg.evaluate(() => scrollY) === 0 && !(await topBtn()));
      for (const [tab, want] of [['weather', true], ['yard', true], ['car', true], ['studio', true], ['hmap', false], ['inv', false]]) {
        const got = await pg.evaluate(async (tab) => {   // each tab made long enough to scroll, so that only the rule for the tab is tested
          hccSection(tab, document.getElementById('snav-' + tab)); const s = document.getElementById('section-' + tab); s.style.minHeight = '5000px';
          await new Promise((r) => setTimeout(r, 900)); scrollTo(0, innerHeight * 2.5); await new Promise((r) => setTimeout(r, 200));
          const b = document.getElementById('topBtn'), y = scrollY > innerHeight * 2; s.style.minHeight = ''; return y ? !!b && b.getClientRects().length > 0 : 'did not scroll'; }, tab);
        check(`${at}: Top is ${want ? '' : 'not '}on ${tab.toUpperCase()}`, got === want, got);
      }

      // ---- hail: the words that explain a value go when the value goes
      const hail = async (d) => { api.hail = d; await pg.evaluate(() => loadLightning()); await pg.waitForTimeout(400); return pg.evaluate(() => { const e = document.getElementById('wxHail'); return [e.textContent, e.title]; }); };
      const h1 = await hail({ hail: true }), h2 = await hail({});
      check(`${at}: the hail tooltip goes away when the value goes back to "--"`, h1[0] === 'REPORTED' && h1[1] !== '' && h2[0] === '--' && h2[1] === '', [h1, h2]);

      // ---- WEATHER: the same kind of row, under the warnings; the kitchen iPad and the TV do without, there the radar comes first
      const wx = () => pg.evaluate(() => { hccSection('weather', document.getElementById('snav-weather')); const r = document.getElementById('wxJumpRow'), b = [...r.querySelectorAll('button')].filter((x) => x.offsetParent), t = (id) => document.getElementById(id).getBoundingClientRect().top;
        return { names: b.map((x) => x.textContent.trim()), low: Math.min(...b.map((x) => x.getBoundingClientRect().height)), order: b.length ? [t('wxAlertsCard'), r.getBoundingClientRect().top, t('wxRadarCard')] : [] }; });
      const w = await wx(); await still(pg);
      if (width >= 900) check(`${at} WEATHER: no row of buttons, the radar comes first`, !w.names.length, w);
      else {
        check(`${at} WEATHER: one button for each card, under the warnings and above the radar, 44 px or taller`, w.names.join() === Object.keys(WX_JUMPS).join() && w.low >= 44 && w.order[0] < w.order[1] && w.order[1] < w.order[2], w);
        for (const [label, id] of Object.entries(WX_JUMPS)) {
          await toTop(pg);
          const did = await tap(pg, await pg.$(`#wxJumpRow button:text-is("${label}")`)), l = await landed(pg, id);
          check(`${at} WEATHER: ${label} lands on ${id}`, did && l.ok, did ? l : 'no such button');
        }
        if (SHOTS) { await toTop(pg); await pg.screenshot({ path: path.join(SHOTS, `long-${name}-weather-top.png`) }); }
        await pg.setViewportSize({ width: 1024, height: 768 }); const k = await wx(); await pg.setViewportSize({ width, height });
        check(`${at} WEATHER: turned to the kitchen iPad's 1024, the row is gone`, !k.names.length, k.names);
      }

      // ---- the bar of tabs sticks to the very top, with no strip of page showing above it
      for (const [tab, bar] of [['yard', '.tabs'], ['car', '.car-tabs']]) {
        const top = await pg.evaluate(async ([tab, bar]) => { hccSection(tab, document.getElementById('snav-' + tab)); const s = document.getElementById('section-' + tab), old = s.style.minHeight; s.style.minHeight = '5000px'; scrollTo(0, 2500);
          await new Promise((r) => setTimeout(r, 200)); const b = [...s.querySelectorAll(bar)].find((e) => e.offsetParent), y = b ? Math.round(b.getBoundingClientRect().top) : 'no bar'; s.style.minHeight = old; scrollTo(0, 0); return y; }, [tab, bar]);
        check(`${at} ${tab.toUpperCase()}: the bar of tabs sticks to the very top`, top === 0, top);
      }

      // ---- HISTORY and PARTS
      for (const [tab, list, what, top] of [['history', 'histBody', 'entries', 'histCard'], ['parts', 'partsList', 'parts', 'partFind']]) {
        const T = tab.toUpperCase();
        await pg.evaluate((tab) => { hccSection('yard', document.getElementById('snav-yard')); document.querySelector('.tabcat-' + tab).click(); }, tab); await still(pg);
        const count = () => pg.evaluate((id) => { const k = [...document.getElementById(id).children], b = document.getElementById(id + 'All'); return { all: k.length, seen: k.filter((e) => e.getClientRects().length).length, btn: b && b.offsetParent ? b.textContent : '', tall: document.documentElement.scrollHeight }; }, list);
        const a = await count();
        check(`${at} ${T}: the first ten of ${a.all}, and a button for the rest`, a.all > 20 && a.seen === 10 && a.btn === `Show all ${a.all} ${what}`, a);
        if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, `long-${name}-${tab}.png`), fullPage: true });
        await pg.emulateMedia({ media: 'print' }); const paper = await count(); await pg.emulateMedia({ media: 'screen' });
        check(`${at} ${T}: on paper there are all ${a.all}`, paper.seen === a.all, paper);
        if (tab === 'parts') {
          await pg.fill('#partFind', 'head gasket'); const f = await count();
          const name37 = await pg.evaluate(() => (document.querySelector('#partsList .part-name') || {}).textContent);
          await pg.fill('#partFind', 'toro'); const many = await count(); await pg.fill('#partFind', '');
          check(`${at} PARTS: the find box finds a part that is not in the first ten, and shows every match`, f.seen === 1 && /Head Gasket/.test(name37) && many.all > 10 && many.seen === many.all && !many.btn, [f, name37, many]);
        }
        await tap(pg, await pg.$(`#${list}All`)); const b = await count();
        check(`${at} ${T}: Show all shows all ${a.all}`, b.seen === b.all && b.all === a.all && !!b.btn, b);
        console.log(`        ${T} is ${a.tall} px tall now, ${b.tall} with everything shown`);
        await pg.click('#snav-home'); await still(pg); await pg.evaluate((tab) => { hccSection('yard', document.getElementById('snav-yard')); document.querySelector('.tabcat-' + tab).click(); renderAll(); }, tab); await still(pg);
        check(`${at} ${T}: still shows all after a look at another tab`, a.btn !== '' && (await count()).seen === a.all, await count());
        const back = await pg.$(`#${list}All`); if (back) await back.scrollIntoViewIfNeeded();
        const folded = await tap(pg, back), c = await count(), l = await landed(pg, top);
        check(`${at} ${T}: tapping again folds it and lands on the top of the list`, folded && c.seen === 10 && l.ok, { c, l });
        check(`${at} ${T}: nothing sideways`, await sideways(pg) <= 0, await sideways(pg));
      }
      check(`${at}: no page errors`, errs.length === 0, errs);
      await ctx.close();

      // ---- not logged in: no button without a card, and no cell that does nothing
      ({ ctx, pg, errs } = await open(browser, scr, { login: false }));
      await pg.waitForTimeout(1200);
      const names = await pg.evaluate((q) => [...document.querySelectorAll(q)].filter((b) => b.offsetParent).map((b) => (b.querySelector('.fd-row-name') || b).textContent.trim()), phone ? '#fdRows button' : '#jumpRow button');
      check(`${at}: not logged in, only the cards that show have a button`, names.length > 0 && (phone ? !names.some((n) => /Vacuum|clock/i.test(n)) : names.join() === Object.keys(JUMPS).filter((n) => !NEEDS_HOUSE.includes(n)).join()), names);
      const g = await tap(pg, await pg.$('button:has(#grd-garage)'));
      check(`${at}: not logged in, the garage cell asks for the login`, g && await pg.waitForSelector('#grdModal.show #famBox', { timeout: 4000 }).then(() => true, () => false));
      await ctx.close();

      // ---- slow answers, on a browser that does not hold the place by itself
      if (phone) {
        ({ ctx, pg, errs } = await open(browser, scr, { wait: 3500, anchor: false }));
        await pg.waitForTimeout(500);
        const did = await tap(pg, await pg.$('button:has(#grd-hvac)')), there = () => pg.evaluate(() => { const c = document.getElementById('tstatCard'); return !!c.closest('#sheetBody') && c.getBoundingClientRect().top > 0 && c.getBoundingClientRect().top < innerHeight; }).catch(() => false), first = await there();
        await pg.waitForFunction(() => document.getElementById('smokeCard').style.display !== 'none' && document.getElementById('doorsCard').style.display !== 'none', null, { timeout: 20000 });
        await pg.waitForTimeout(1500);
        check(`${at}: slow answers leave the open card where it is`, did && first && await there());
        await ctx.close();
      } else for (const label of ['Thermostat', width < 1200 ? 'Meters' : 'Lights']) {   // on an iPad Lights opens in the sheet, see below
        ({ ctx, pg, errs } = await open(browser, scr, { wait: 3500, anchor: false }));
        await pg.waitForTimeout(500);
        const place = () => pg.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY), JUMPS[label]);
        const before = await place(), did = await tap(pg, await pg.$(`#jumpRow button:text-is("${label}")`)), first = did && await landed(pg, JUMPS[label]);
        await pg.waitForFunction(() => document.getElementById('smokeCard').offsetParent && document.getElementById('doorsCard').offsetParent, null, { timeout: 20000 });
        await pg.waitForTimeout(1500);
        const moved = await place() - before, l = await landed(pg, JUMPS[label]);
        // on the TV the cards above sit in the shorter of two columns, so there the page itself may not grow
        check(`${at}: slow answers push ${label} ${moved} px down the page, and it stays in view`, did && first.ok && l.ok && (width > 1000 || moved > 100), { did, first, l, moved });
        const y = await pg.evaluate(() => scrollY);
        await pg.mouse.move(width / 2, height / 2); await pg.mouse.wheel(0, -400); await pg.waitForTimeout(700);
        const y2 = await pg.evaluate(() => scrollY);
        check(`${at}: after ${label} the page still scrolls freely`, did && y2 < y - 200, [y, y2]);
        await ctx.close();
      }
      if (!phone && width < 1200) {
        ({ ctx, pg, errs } = await open(browser, scr, { wait: 3500, anchor: false }));
        await pg.waitForTimeout(500);
        const did = await tap(pg, await pg.$('#jumpRow button:text-is("Lights")'));
        await pg.waitForFunction(() => document.getElementById('smokeCard').offsetParent && document.getElementById('doorsCard').offsetParent, null, { timeout: 20000 });
        await pg.waitForTimeout(1500);
        const l = await inSheet(pg, 'lightsCard');
        check(`${at}: slow answers leave Lights open in the sheet`, did && l.ok, { did, l });   // one look only: inSheet closes the sheet
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
