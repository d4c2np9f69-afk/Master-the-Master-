#!/usr/bin/env node
// HOME (301 GUARDIAN) TAB GATE — what the first screen says, and that it fits the screens it is read on.
//
// 2026-12-22. Found by walking the live tab on the TV, the iPad and the phone:
//   * the photo said "HVAC Heating normally" whenever the thermostat was SET to heat, furnace running or not,
//     while the Thermostat card on the same page said "Idle at 66";
//   * GAS and ELECTRIC said NORMAL as long as an entity with the right name existed, reporting or not;
//   * the electric card's "Now" had been a dash since August - there is no live power monitor;
//   * two sewer figures with nothing to say they start on different dates;
//   * one phone-width column down the middle of a 60 inch TV, 16,150 px tall;
//   * two of the seven tabs off the right edge of the phone, and 21 px buttons.
// Runs the REAL page in Chromium against made-up readings and reads the screen.
// Usage: node scripts/home-first-screen-test.js
const path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

let fails = 0;
const same = (a, b) => String(a).toLowerCase() === b.toLowerCase(); // tiles are written one way since v192; readable-text-test.js holds the capitals
function must(name, ok, got) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; }

const NOW = Date.now(), H = 3600000;
const iso = (t) => new Date(t).toISOString();
const E = (id, state, attrs) => ({ entity_id: id, state: String(state), attributes: attrs || {}, last_changed: iso(NOW - H), last_updated: iso(NOW - H), last_reported: iso(NOW - H) });
const MONTH = 'sensor.electric_smarthub_energy_monthly_usage_1_electric_smarthub_energy_monthly_usage_1';
function house(o) {
  o = Object.assign({ mode: 'heat', action: 'idle', gas: '896542.0', gasSeen: iso(NOW - 5 * 60000), elec: '750' }, o);
  return [
    E('climate.hcc_thermostat', o.mode, Object.assign({ friendly_name: 'Thermostat', current_temperature: 66, temperature: 65 }, o.action === null ? {} : { hvac_action: o.action })),
    E('sensor.water_meter_reading', '301293.0'), E('sensor.gas_meter_reading', o.gas), E('sensor.gas_meter_last_seen', o.gasSeen),
    E(MONTH, o.elec, { unit_of_measurement: 'kWh', device_class: 'energy', last_reading_time: iso(NOW - 20 * H) }),
    E('binary_sensor.front_door_contact', 'off', { device_class: 'door', friendly_name: 'Front Door Contact' }),
    E('light.livingroom_cans', 'on', { friendly_name: 'Livingroom Cans' }),
    ...(o.livePower ? [E('sensor.electric_now', '2.35', { unit_of_measurement: 'kW', device_class: 'power' })] : []),
  ];
}
// Hourly electric: 1.5 kWh in the hour that began 5 h ago, then three hours the power company has not posted (flat).
const top = Math.floor(NOW / H) * H, POSTED = top - 5 * H;
function hourly() {
  const out = []; let sum = 100;
  for (let t = top - 24 * H; t < top; t += H) { if (t < POSTED) sum += 0.9; else if (t === POSTED) sum += 1.5; out.push({ start: iso(t), sum: +sum.toFixed(3) }); }
  return out;
}

async function open(browser, o, vp) {
  const states = house(o || {});
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: vp || { width: 1536, height: 864 } });
  await ctx.route('**/api/**', (rt) => {
    const u = new URL(rt.request().url()), json = (b) => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.searchParams.get('statistic_id')) return json({ statistics: u.searchParams.get('period') === 'hour' && u.searchParams.get('statistic_id').indexOf('smarthub') === 0 ? hourly() : u.searchParams.get('period') === 'day' && o && o.cycle ? [0, 1].map((i) => ({ start: iso(NOW - (2 - i) * 24 * H), sum: 100 + i * 2.9 })) : [] });
    if (u.pathname === '/api/ha') {
      const hp = u.searchParams.get('path') || '';
      if (hp === '/api/states') return json(states);
      if (hp.indexOf('/api/states/') === 0) { const s = states.find((x) => x.entity_id === hp.slice(12)); return rt.fulfill({ status: s ? 200 : 404, contentType: 'application/json', body: JSON.stringify(s || {}) }); }
      return json([]);
    }
    return json({});
  });
  await serveFromDisk(ctx, REPO);
  const pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  await watchLoads(pg, errs);
  await pg.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); });
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => { if (typeof haStatesInvalidate === 'function') haStatesInvalidate(); loadGuardian(); loadUtilities(); });
  await pg.waitForTimeout(2500);
  const text = await pg.evaluate(() => { const t = (i) => { const e = document.getElementById(i); return e ? e.innerText.replace(/\s+/g, ' ').trim() : '(missing)'; };
    return { hvac: t('grd-hvac'), gas: t('grd-gas'), elec: t('grd-electric'), hour: t('util-elec-now'), hourLbl: t('util-elec-now-lbl'), sewer: t('util-sewer-cost'), month: t('util-elec-month'), monthLbl: document.getElementById('util-elec-month').previousElementSibling.textContent, front: t('fdn-electric') }; });
  return { ctx, pg, errs, text };
}

(async () => {
  const browser = await chromium.launch();
  try {
    // ── What the photo says ────────────────────────────────────────────────
    for (const [mode, action, want] of [['heat', 'idle', 'Idle'], ['heat', 'heating', 'Heating normally'], ['cool', 'idle', 'Idle'], ['cool', 'cooling', 'Cooling normally'],
      ['off', 'off', 'Off'], ['heat', null, 'heat mode'], ['unavailable', null, 'NOT REPORTING']]) {
      const r = await open(browser, { mode, action });
      must('thermostat set to ' + mode + ', doing ' + (action || '(not said)') + ' -> HVAC reads "' + want + '"', same(r.text.hvac, want), r.text.hvac);
      if (mode === 'heat' && action === 'idle') {
        must('no page errors', r.errs.length === 0, r.errs);
        must('GAS and ELECTRIC read NORMAL while both meters report', same(r.text.gas, 'NORMAL') && same(r.text.elec, 'NORMAL'), r.text);
        const h = new Date(POSTED).getHours(), h2 = (h + 1) % 24, want2 = '1.5kWh · ' + (h % 12 || 12) + '-' + (h2 % 12 || 12) + ' ' + (h2 < 12 ? 'AM' : 'PM');
        must('electric card shows the newest hour the power company posted, not the empty ones after it', r.text.hour.replace(/\s*kWh/, 'kWh').indexOf(want2) === 0, { got: r.text.hour, want: want2 });
        must('and calls it Latest Hour, not Now', /^latest hour$/i.test(r.text.hourLbl), r.text.hourLbl);
        must('the sewer tile says which date it counts from', /since [A-Z][a-z]{2} 7$/.test(r.text.sewer), r.text.sewer);
      }
      await r.ctx.close();
    }
    let r = await open(browser, { gas: 'unavailable', elec: 'unavailable' });
    must('a meter with no reading is not NORMAL', same(r.text.gas, 'NO READING') && same(r.text.elec, 'NO READING'), r.text); await r.ctx.close();
    r = await open(browser, { gasSeen: iso(NOW - 30 * H) });
    must('a gas meter last heard 30 hours ago says so', same(r.text.gas, 'QUIET 30 H'), r.text.gas); await r.ctx.close();
    r = await open(browser, { livePower: true });
    must('a real power monitor, if one is ever added, takes the tile back as Now in kW', /^now$/i.test(r.text.hourLbl) && /^2\.35\s*kW$/.test(r.text.hour), r.text); await r.ctx.close();

    r = await open(browser, {});
    must('before the billing cycle is known the number since the 1st is called this month, here and on the front page', /^750 ?kWh$/.test(r.text.month) && r.text.monthLbl === 'This Month' && r.text.front === '750 kWh this month', r.text); await r.ctx.close();
    r = await open(browser, { cycle: true });
    must('and the cycle\'s own number is called this cycle', /^3 ?kWh$/.test(r.text.month) && r.text.monthLbl === 'This Cycle' && r.text.front === '3 kWh this cycle', r.text); await r.ctx.close();

    // ── Does it fit ────────────────────────────────────────────────────────
    const layout = (pg) => pg.evaluate(() => {
      const box = (e) => e && e.getBoundingClientRect(), id = (i) => box(document.getElementById(i)), vis = (e) => e.offsetParent !== null;
      const small = (sel, w, h) => [...document.querySelectorAll('#section-home ' + sel + ', #sheetBody ' + sel)].filter(vis).map(box).filter((b) => b.width < w - 1 || b.height < h - 1).map((b) => Math.round(b.width) + 'x' + Math.round(b.height));
      const d = box(document.querySelector('.dispatch-card')), s = id('smokeCard'), g = id('guardianCard'), w = box(document.querySelector('.util-w')), e = box(document.querySelector('.util-e')), ga = box(document.querySelector('.util-g'));
      return { side: document.documentElement.scrollWidth - innerWidth, tabs: document.querySelectorAll('.snav-btn').length, tabWord: Math.min(...[...document.querySelectorAll('.snav-btn')].map((x) => parseFloat(getComputedStyle(x).fontSize))),
        tabsOff: [...document.querySelectorAll('.snav-btn')].filter((b) => box(b).right > innerWidth + 0.5 || box(b).left < -0.5).length,
        dispatchSmokeSideBySide: !!(d && s && s.left >= d.right && Math.abs(s.top - d.top) < 60), waterElectricSideBySide: !!(w && e && e.left >= w.right),
        away: ['guardianCard', 'smokeCard', 'doorsCard', 'tstatCard', 'utilWater', 'utilElectric', 'lightsCard'].filter((i) => { const x = document.getElementById(i); return !x || x.offsetParent; }),
        stacked: !!(d && s && g && g.top >= d.bottom - 1 && s.top >= g.bottom - 1), utilOrder: !!(w && e && ga && ga.top >= w.bottom - 1 && e.top >= ga.bottom - 1),
        smallBtns: { adj: small('.lux-adj-btn', 44, 44), mode: small('.lux-mode-btn', 30, 36), fan: small('.lux-fan-btn', 30, 36), light: small('.grd-light-toggle', 58, 36), call: small('.util-banner-call', 44, 36) } };
    });
    r = await open(browser, {}, { width: 1536, height: 864 });
    let L = await layout(r.pg);
    must('TV (1536): dispatch and smoke side by side, water and electric side by side, no sideways scroll', L.dispatchSmokeSideBySide && L.waterElectricSideBySide && L.side <= 0, L); await r.ctx.close();
    for (const [name, width, height] of [['phone', 390, 844], ['small phone', 375, 667], ['iPad', 820, 1180]]) {
      r = await open(browser, {}, { width, height }); L = await layout(r.pg);
      must(name + ' (' + width + '): the words under the tabs are 10 px or more and all on the screen', L.tabWord >= 10 && L.tabsOff === 0, L);
      if (width >= 520) must(name + ' (' + width + '): cards two across, the meters one to a row in order, no sideways scroll', L.dispatchSmokeSideBySide && L.utilOrder && !L.waterElectricSideBySide && L.side <= 0, L);
      else {   // since 12-23 a phone shows the photo and a short list; each card comes in a sheet, one at a time
        must(name + ' (' + width + '): the cards are put away until they are asked for', L.away.length === 0, L.away);
        for (const id of ['tstatCard', 'lightsCard', 'utilWater', 'utilGas', 'utilElectric']) {
          await r.pg.evaluate((i) => homeJump(i), id); await r.pg.waitForTimeout(450); const o = await layout(r.pg);
          Object.keys(L.smallBtns).forEach((k) => { L.smallBtns[k].push(...o.smallBtns[k]); }); L.side = Math.max(L.side, o.side);
          must(name + ' (' + width + '): ' + id + ' opens in the sheet', await r.pg.evaluate((i) => !!document.querySelector('#sheetBody #' + i) && document.getElementById(i).getClientRects().length > 0, id));
          await r.pg.evaluate(() => sheetClose());
        }
      }
      must(name + ' (' + width + '): all ' + L.tabs + ' tabs on screen, no sideways scroll', L.tabs >= 7 && L.tabsOff === 0 && L.side <= 0, L);
      if (width < 520) must(name + ' (' + width + '): thermostat, light and call buttons are big enough for a thumb', Object.values(L.smallBtns).every((a) => a.length === 0), L.smallBtns);
      await r.ctx.close();
    }
  } finally { await browser.close(); }
  console.log(fails ? '\nhome-first-screen-test: ' + fails + ' FAILED' : '\nhome-first-screen-test: all pass');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('home-first-screen-test crashed:', e); process.exit(1); });
