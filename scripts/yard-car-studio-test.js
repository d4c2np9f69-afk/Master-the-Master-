#!/usr/bin/env node
// yard-car-studio-test.js - what YARD, CAR and STUDIO say on screen, judged from the rendered page.
//
// 2026-12-22 app walk. Each block is a fault that was on the live page that evening:
//   YARD    ENGINE read 94% green with the mower out of service; one card said 1 service overdue and the
//           next said 3; a sensor box silent for 41 h still showed its values as if live, with 3 warnings.
//   CAR     the page led with "Window open" from a reading a week old; it offered lock, start and climate
//           buttons the car no longer accepts; the LOG buttons only opened a "coming soon" note.
//   STUDIO  the smoke alarm's "Hushed" flag was in the garage door list ("hu-shed"), beside battery flags and
//           laptops; the text was the plan from before the lab was built.
// The fixture is synthetic (public repo). Nothing here reaches the house.
// Usage: node scripts/yard-car-studio-test.js [app folder]   (the folder lets it be run on an older copy)
const path = require('path');
const REPO = path.join(__dirname, '..');
const ROOT = path.resolve(process.argv[2] || REPO);
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

const H = 3600000, now = Date.now();
const iso = (ms) => new Date(ms).toISOString();
// The Mercedes integration writes Central wall time with no zone.
const ct = (ms) => new Date(ms).toLocaleString('sv-SE', { timeZone: 'America/Chicago' });
const E = (id, state, attrs) => ({ entity_id: id, state: String(state), attributes: attrs || {}, last_changed: iso(now), last_updated: iso(now) });
const M = (id, state, ageH, rs) => E(id, state, { timestamp: ct(now - ageH * H), retrievalstatus: rs || 'VALID' });

function states(o) {
  const warn = o.oldWarn || 1;
  return [
    M('sensor.gle_350_odometer', 12345, 1), M('sensor.gle_350_fuel_level', 9, 1), M('sensor.gle_350_range_liquid', 40, 1),
    E('lock.gle_350_lock', 'unlocked', { friendly_name: 'GLE 350 Lock', timestamp: ct(now - H), retrievalstatus: 'VALID' }),
    M('sensor.gle_350_window_status_front_left', 2, 1), M('sensor.gle_350_window_status_front_right', o.window, o.windowAge),
    M('sensor.gle_350_window_status_rear_left', 2, 1), M('sensor.gle_350_window_status_rear_right', 2, 1),
    M('binary_sensor.gle_350_windows_closed', o.window === 2 ? 'on' : 'off', o.windowAge),
    M('binary_sensor.gle_350_engine_light_warning', 'off', 1, o.noEngine ? 'NOT_RECEIVED' : 'VALID'),
    ...['low_brake_fluid_warning', 'low_coolant_level_warning', 'tire_warning', 'low_wash_water_warning'].map((k) => M('binary_sensor.gle_350_' + k, 'off', warn)),
    E('binary_sensor.garage_door_down_contact', 'off'), E('cover.garage_door', 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }),
    E('binary_sensor.garage_man_door_contact', 'on', { device_class: 'door', friendly_name: 'Garage  Man Door Door' }),
    E('binary_sensor.garage_motion', 'off', { device_class: 'motion', friendly_name: 'Garage Motion' }),
    E('binary_sensor.garage_man_door_battery_low', 'off', { device_class: 'battery', friendly_name: 'Garage Man Door Battery Low' }),
    E('binary_sensor.smoke_and_co2_smoke_hushed', 'off', { friendly_name: 'Smoke and CO2 Smoke Hushed' }),
    E('binary_sensor.hcc_machines_garage_laptop_online', 'on', { device_class: 'connectivity', friendly_name: 'Garage laptop online' }),
    E('binary_sensor.garage_secure', 'on', { friendly_name: 'Garage secure' }),
    E('switch.mini_smart_socket11_2_socket_1', 'off', { friendly_name: 'Garage fan  Socket' }), E('timer.garage_fan', 'idle', { duration: '0:10:00' }), E('switch.workshop_light', 'off', { friendly_name: 'Bench light  Socket' }),
    E('sensor.hcc_studio_mode', o.pc ? 'record' : 'unavailable', {}),
    E('sensor.hcc_studio_lab_ready', o.pc ? '12 of 15' : 'unavailable', {}),
  ];
}
const box = (ageH) => ({ lastSync: iso(now - ageH * H), source: 'heartbeat', engine_running: false, hours: 15.6, hours_seconds: 56160,
  battery: ageH > 1 ? 6.1 : 13.1, rpm_peak: 0, rpm_avg: 0, wifi_rssi: -63, esp_temp_f: 120, dist_total_m: 9541, dist_session_m: 0, fw: '1.4.0', history: [] });

let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };

async function open(browser, o, width) {
  const st = states(o);
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: width || 390, height: 844 }, timezoneId: 'America/Chicago' });
  const writes = [];
  await ctx.route('**/api/**', (rt) => {
    const q = rt.request(), u = new URL(q.url()), hp = u.searchParams.get('path') || '';
    if (q.method() !== 'GET' && hp.indexOf('/api/services') === 0) writes.push(hp);
    const send = (b, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/api/ha' && hp === '/api/states') return send(st);
    if (u.pathname === '/api/ha' && hp.indexOf('/api/states/') === 0) { const s = st.find((x) => x.entity_id === hp.slice(12)); return send(s || {}, s ? 200 : 404); }
    if (u.pathname === '/api/hours') return send(box(o.boxAge));
    return send(u.pathname === '/api/ha' ? [] : {});
  });
  await serveFromDisk(ctx, ROOT);
  const pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(String(e))); pg.on('dialog', (d) => d.accept());
  await watchLoads(pg, errs);
  await pg.addInitScript(() => { localStorage.setItem('ha_token', 'test-token'); });
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(2500);
  await pg.evaluate((down) => {
    const sp = document.getElementById('splashScreen'); if (sp) sp.style.display = 'none';
    MOWER_OUT_OF_SERVICE = down;
    // One real service item overdue (clear coat, every 12 h) + the two per-mow checklist items.
    S.hours = 15.6; Object.keys(S.done).forEach((k) => { S.done[k] = 12; }); S.done.clearcoat = 3.5; S.done.premow = 3.5; S.done.postmow = 3.5;
    haStatesInvalidate(); hccSection('yard', document.getElementById('snav-yard')); renderAll(); mowerSync(); loadCar(); loadStudio();
  }, o.down || '');
  await pg.waitForTimeout(3000);
  return { pg, errs, writes, close: () => ctx.close() };
}
const read = (pg, fn, a) => pg.evaluate(fn, a);
const go = (pg, id) => read(pg, (i) => hccSection(i, document.getElementById('snav-' + i)), id);

(async () => {
  const browser = await chromium.launch();
  try {
    // ---- 1. mower down, sensor box silent 41 h, old open window, studio PC off -------------------------
    const a = await open(browser, { boxAge: 41, down: 'test: engine out', window: 0, windowAge: 7 * 24, oldWarn: 43 * 24, noEngine: true, pc: false });
    const y = await read(a.pg, () => {
      const t = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : '(missing)'), $ = (i) => document.getElementById(i);
      const g = $('healthGrid'), eng = [...g.children].find((c) => /ENGINE/i.test(c.innerText));
      const st = $('eqStatus'), dot = st.querySelector('.status-dot').getBoundingClientRect(), tx = st.querySelector('.status-text').getBoundingClientRect();
      const wifi = [...document.querySelectorAll('.sensor-row')].find((r) => /WiFi Signal/.test(r.innerText));
      const total = [...document.querySelectorAll('.sensor-row')].find((r) => /GPS Distance \(Total\)/.test(r.innerText));
      const col = (r) => (r ? getComputedStyle(r.lastElementChild).color : '');
      const card = $('sensorGrid') || document.querySelector('.sensor-grid');
      return { eng: t(eng), reasons: t($('readyReasons')), eq: t(st), oneRow: Math.abs((dot.top + dot.bottom) / 2 - (tx.top + tx.bottom) / 2) < 6,
        gap: st.nextElementSibling ? st.nextElementSibling.getBoundingClientRect().top - st.getBoundingClientRect().bottom : 0,
        warnings: (t(card.parentElement).match(/not reporting|stale|no recent|too low to|REPLACE|critical/gi) || []).length, note: t($('sensorHealthNote')), alertShown: !!$('sensorBatteryAlert') && $('sensorBatteryAlert').offsetParent !== null,
        wifiGrey: col(wifi) !== col(total) };
    });
    must('YARD: out of service -> ENGINE health says DOWN, never a percentage', /DOWN/.test(y.eng) && !/%/.test(y.eng), y.eng);
    const n1 = (y.reasons.match(/(\d+) services? overdue/i) || [])[1], n2 = (y.eq.match(/(\d+) SERVICE ITEMS? OVERDUE/i) || [])[1];
    must('YARD: Ready card and Equipment Status give the same overdue count (1)', n1 === '1' && n2 === '1', [y.reasons, y.eq]);
    must('YARD: no weather data -> the Ready card says so, never "Weather good (null)"', /Weather not loaded/.test(y.reasons) && !/null|undefined|NaN/.test(y.reasons), y.reasons);
    must('YARD: status dot and text share one row, with space before the hour meter', y.oneRow && y.gap >= 8, [y.oneRow, y.gap]);
    must('YARD: a silent sensor box is said once, with its last report, and the battery alert is folded in', y.warnings === 1 && /last heard/.test(y.note) && !y.alertShown, [y.warnings, y.note, y.alertShown]);
    must('YARD: old readings look old (WiFi greyed, the distance total is not)', y.wifiGrey, y);

    await go(a.pg, 'car');
    const c = await read(a.pg, () => {
      const t = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : '(missing)'), $ = (i) => document.getElementById(i);
      const sec = $('section-car');
      return { banner: t(document.querySelector('#tab-car-status .wx-banner')), cls: document.querySelector('#tab-car-status .wx-banner').className, win: t($('carWindows') && $('carWindows').closest('li')),
        all: sec.textContent.replace(/\s+/g, ' '), clicks: [...sec.querySelectorAll('[onclick]')].map((b) => b.getAttribute('onclick') + ' ' + b.textContent.trim()).join(' | '), tabs: [...document.querySelectorAll('#car-merc-tabs .car-tab')].map((b) => b.textContent.trim()),
        ford: document.querySelector('#tab-ford-status .wx-banner').className };
    });
    must('CAR: a week-old window reading does not lead the page', !/window/i.test(c.banner), c.banner);
    must('CAR: it stays on its own row, naming the window and the date', /Front right/i.test(c.win) && /7 days ago/.test(c.win), c.win);
    must('CAR: a warning light the car never sent is named, and the banner is not green', /check engine/i.test(c.banner) && !/wx-go/.test(c.cls), [c.banner, c.cls]);
    must('CAR: unlocked and low fuel are never in the banner', !/lock|fuel/i.test(c.banner), c.banner);
    must('CAR: no start, stop, climate or lock control is offered', !/REMOTE START|STOP ENGINE|MAX COOL|MAX HEAT|carRemote|carLock|'(un)?lock'/i.test(c.clicks) && !c.tabs.some((t) => /climate/i.test(t)), [c.clicks, c.tabs]);
    must('CAR: the paid plan is never mentioned', !/subscription|subscribe|renew/i.test(c.all), (c.all.match(/.{30}(subscri|renew).{30}/i) || [])[0]);
    must('F-250: "no live data" is plain, not an amber warning', !/wx-caution|wx-no/.test(c.ford), c.ford);
    // The log buttons write an entry, show it on its row, and delete it again.
    const log = await read(a.pg, async () => {
      if (typeof vlogOpen !== 'function') return { missing: true };
      const out = {}, $ = (i) => document.getElementById(i);
      vlogOpen('ford'); $('vl-item').value = 'Oil & Filter'; $('vl-date').value = '2026-01-15'; $('vl-mi').value = '100000'; $('vl-note').value = '<b>x</b>'; vlogSave('ford');
      out.row = $('fordSvcOil').textContent; out.list = $('fordSvcHistory').textContent; out.bold = $('fordSvcHistory').querySelectorAll('b').length;
      vlogOpen('fuel'); $('vl-date').value = '2026-01-15'; vlogSave('fuel'); out.noGal = !(vlogAll().fuel || []).length; if (typeof grdClose === 'function') grdClose();
      vlogDelete('ford', 0); out.after = $('fordSvcOil').textContent; return out;
    });
    must('CAR/F-250: LOG SERVICE saves an entry, shows it, and deletes it', /Jan 15, 2026.*100,000 mi/.test(log.row || '') && /100,000 mi/.test(log.list) && log.after === 'Not logged', log);
    must('CAR/F-250: notes are shown as text, and a fill-up needs gallons', log.list && log.list.includes('<b>x</b>') && log.noGal, log);

    await go(a.pg, 'studio');
    await a.pg.waitForTimeout(1500);
    const s = await read(a.pg, () => ({ doors: [...document.querySelectorAll('#studioDoorRows > div')].map((d) => d.innerText.replace(/\s+/g, ' ').trim()), pc: (document.getElementById('studioPc') || {}).innerText || '(missing)', banner: document.getElementById('studioBanner').innerText, all: document.getElementById('section-studio').innerText, power: [...document.querySelectorAll('#studioPowerList > div')].map((d) => [d.children[1].textContent, d.querySelector('button').offsetHeight >= 40]) }));
    must('STUDIO: a plug is named as on HOME, with a button big enough to press; the fan is not a second plain switch here', JSON.stringify(s.power) === '[["Bench light",true]]', s.power);
    // Jeff, 2026-12-26: "The garage fan/ionizer timer is not showing up". It has to stand in STUDIO and on the front page of a phone, not behind a row.
    const fan = (id) => a.pg.evaluate((id) => { const c = document.getElementById(id), r = c.getBoundingClientRect(), b = [...c.querySelectorAll('.gfan-b button')]; return { title: c.querySelector('.card-title').innerText, seen: r.width > 200 && r.height > 80, say: b.map((x) => x.innerText.replace(/\s+/g, ' ')).join('|'), big: b.every((x) => x.getBoundingClientRect().height >= 48 && x.getBoundingClientRect().width >= 48 && !x.disabled), top: Math.round(r.top + scrollY) }; }, id);
    const f1 = await fan('studioFan'); must('STUDIO: the fan and ionizer has 10, 15, 30 and On in plain sight', f1.seen && f1.big && /fan & ionizer/i.test(f1.title) && f1.say === '10 min|15 min|30 min|On no end', f1);
    await go(a.pg, 'home'); await a.pg.waitForTimeout(600);
    const f2 = await fan('gfanTop'), h3 = await a.pg.evaluate(() => Math.round(document.querySelector('.h3-card').getBoundingClientRect().top + scrollY));
    must('HOME, phone: the same buttons stand on the page itself, above the 3D house', f2.seen && f2.big && f2.say === f1.say && f2.top < h3, [f2, h3]);
    const gone = await a.pg.evaluate(() => { gfanDraw([]); const c = document.getElementById('gfanTop'); return [c.offsetHeight > 80, c.querySelector('.gfan-now').innerText, [...c.querySelectorAll('.gfan-b button')].every((x) => x.disabled)]; });
    must('HOME: a plug that does not answer is said, the card does not vanish', gone[0] && /Not answering/.test(gone[1]) && gone[2], gone);
    must('STUDIO: the door list is the 3 doors/motion sensors only', s.doors.length === 3 && !/Hushed|Battery|laptop|secure/i.test(s.doors.join()), s.doors);
    must('STUDIO: rows read in plain words', /Garage Man Door OPEN/.test(s.doors.join('|')) && /Garage Motion NO MOTION/.test(s.doors.join('|')), s.doors);
    must('STUDIO: studio PC off is said once, calmly, and is not a fault', /off or away/.test(s.pc) && !/not reporting/i.test(s.banner), [s.pc, s.banner]);
    must('STUDIO: no bare file paths and no superseded plan', !/\.html|\.ps1|Lenovo|hcc-mic-on|NOT YET PROVEN|OWED BEFORE/i.test(s.all), (s.all.match(/.{0,30}(\.html|\.ps1|Lenovo|hcc-mic-on|NOT YET PROVEN|OWED BEFORE).{0,30}/i) || [])[0]);
    // HISTORY: a dash is not a price or a part number, and a price must be readable on its card.
    await go(a.pg, 'yard');
    const h = await read(a.pg, () => {
      S.purchases = [{ id: 'x', name: 'Test part', cost: 31.85, date: '2026-01-15' }]; renderInvestment(); renderHistory();
      const amt = [...document.querySelectorAll('#invByYear div')].find((e) => !e.children.length && e.textContent.trim() === '$31.85');
      const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      return { ratio: amt ? +(1.05 / (lum(getComputedStyle(amt).color) + 0.05)).toFixed(2) : 0,
        dashes: [...document.querySelectorAll('#histBody .td-part,#histBody .td-cost')].filter((e) => /^[\u2014-]$/.test(e.textContent.trim())).length, rows: document.querySelectorAll('#histBody tr').length };
    });
    must('YARD/HISTORY: a logged price is readable on its white card (4.5:1)', h.ratio >= 4.5, h);
    must('YARD/HISTORY: no lone dashes where a price or part would be', h.rows > 5 && h.dashes === 0, h);

    // 2026-12-23: Edit and Delete were 28 px tall and the purchase X was 13 by 21, on a phone, next to each other.
    const hb = await read(a.pg, () => {
      S.log = [{ id: 'm', type: 'mow', date: '2026-08-01', hrs: 1, title: 'Test mow' }]; renderLog('ALL'); showTab('history');
      return [...document.querySelectorAll('#logEntries button, #invByYear button')].map((b) => { const r = b.getBoundingClientRect(); return [b.getAttribute('aria-label') || b.textContent.trim(), Math.round(r.width), Math.round(r.height)]; });
    });
    must('YARD/HISTORY: Edit, Delete and the purchase X are at least 40 px', hb.length === 3 && hb.every((x) => x[1] >= 40 && x[2] >= 40), hb);

    // 2026-12-24 (v190): a tapped tab changed nothing a phone could see: photo and buttons filled three quarters of the screen.
    for (const [sec, sel, body] of [['yard', '.tabcat-services', '#tab-services'], ['car', '#car-ford-tabs .car-tab:nth-child(2)', '#tab-ford-maint']]) {
      await go(a.pg, sec); if (sec === 'car') await a.pg.evaluate(() => carSwitchVehicle('ford'));
      await a.pg.evaluate(() => scrollTo(0, 0)); await a.pg.locator(sel).click(); await a.pg.waitForTimeout(1200);
      const top = await a.pg.evaluate((q) => Math.round(document.querySelector(q).getBoundingClientRect().top), body);
      must(sec.toUpperCase() + ': a tapped tab brings its words to the top of the phone', top >= 0 && top < 120, top);
    }
    const fold = await a.pg.evaluate(() => { const li = document.getElementById('fordSvcOil').closest('li'), b = li.parentElement.nextElementSibling, see = () => li.getClientRects().length > 0; const o = [see(), b.textContent]; b.click(); o.push(see(), b.textContent); return o; });
    must('F-250: items never logged are one line that opens', fold[0] === false && /Nothing logged yet/.test(fold[1]) && fold[2] === true && /Hide/.test(fold[3]), fold);

    must('nothing was sent to the house', a.writes.length === 0, a.writes);
    must('no page errors', a.errs.length === 0, a.errs);
    await a.close();

    // ---- 2. everything live: the other half, so the rules above cannot be met by hiding things ----------
    const b = await open(browser, { boxAge: 0.05, down: '', window: 0, windowAge: 1, pc: true }, 1536);
    const g = await read(b.pg, () => {
      const t = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '(missing)'), $ = (i) => document.getElementById(i);
      return { eng: t([...$('healthGrid').children].find((c) => /ENGINE/i.test(c.textContent))), note: $('sensorHealthNote') ? getComputedStyle($('sensorHealthNote')).display : 'none', noteTxt: t($('sensorHealthNote')),
        stale: !!document.querySelector('.sensor-grid.is-stale'), car: t(document.querySelector('#tab-car-status .wx-banner')), pc: t($('studioPc')) };
    });
    must('YARD: back in service -> ENGINE health is a percentage again', /\d+%/.test(g.eng) && !/DOWN/.test(g.eng), g.eng);
    must('YARD: a live box is not greyed or called silent', !g.stale && !/NOT REPORTING/.test(g.noteTxt), g);
    must('CAR: a window reading from the last hour DOES lead the page', /Front right window open/i.test(g.car), g.car);
    must('STUDIO: studio PC on -> its mode and checks show', /record/.test(g.pc) && /12 of 15/.test(g.pc), g.pc);
    must('no page errors (live)', b.errs.length === 0, b.errs);
    await b.close();
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} CHECK(S) FAILED` : '\nALL YARD / CAR / STUDIO CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
