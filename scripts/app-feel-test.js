#!/usr/bin/env node
// app-feel-test.js - four things a good phone app does. (2026-12-25)
//   1 a tap shows the page at once, its numbers are asked for after   2 every tab keeps its place
//   3 one line says how old the page is, or that there is no internet 4 the sheet follows the finger
// A made-up house on a page from disk. Nothing leaves the machine; anything that would switch or send fails the test.
// Usage: node scripts/app-feel-test.js [--root <dir with another index.html>] [--shots <dir>]
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const ROOT = path.resolve(arg('--root') || path.resolve(__dirname, '..')), SHOTS = arg('--shots');
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '  -> ' + JSON.stringify(got === undefined ? '' : got).slice(0, 300)); } };
const now = () => new Date().toISOString();
const T = (entity_id, state, attributes) => ({ entity_id, state, attributes: attributes || {}, last_changed: now(), last_updated: now(), last_reported: now() });
const HOUSE = () => [T('climate.hcc_thermostat', 'heat', { current_temperature: 66, temperature: 65, hvac_action: 'idle' }), T('binary_sensor.test_front_door', 'off', { device_class: 'door', friendly_name: 'Front Door' }), T('binary_sensor.test_smoke', 'off', { device_class: 'smoke', friendly_name: 'Test Smoke' }), T('binary_sensor.test_garage_door', 'off', { device_class: 'garage_door', friendly_name: 'Garage Test Door' })];

async function open(browser, o = {}) {
  const ctx = await browser.newContext({ viewport: o.view || { width: 390, height: 844 }, hasTouch: true, isMobile: !o.view, serviceWorkers: 'block', timezoneId: 'America/Chicago', reducedMotion: o.calm ? 'reduce' : 'no-preference', userAgent: o.ua });
  const s = { asked: [], sent: [], errs: [], down: false, slow: 0 };
  await ctx.route('**/api/**', async (rt) => {
    const u = new URL(rt.request().url()), p = u.pathname === '/api/ha' ? u.searchParams.get('path') : u.pathname, json = (b, status = 200) => rt.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
    if (rt.request().method() !== 'GET' && p !== '/api/template') s.sent.push(p);
    s.asked.push(p);
    if (p === '/api/states') { if (s.slow) await new Promise((r) => setTimeout(r, s.slow)); return s.down ? json({ error: 'no' }, 502) : json(HOUSE()); }
    return json(p.startsWith('/api/history') ? [] : {});
  });
  await serveFromDisk(ctx, ROOT);
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => s.errs.push(String(e))); await watchLoads(pg, s.errs);
  await pg.addInitScript(([theme, ios]) => {
    localStorage.setItem('ha_token', 'test-token'); localStorage.setItem('hcc_theme', theme);
    if (ios) Object.defineProperty(navigator, 'standalone', { value: false });
    const real = Date.now; window.__skip = 0; Date.now = () => real() + window.__skip;   // hours in the background
  }, [o.theme || 'light', !!o.ios]);
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(3000);
  const cdp = await ctx.newCDPSession(pg);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  s.touch = (x, y) => send('touchStart', [{ x, y, id: 1 }]); s.move = (x, y) => send('touchMove', [{ x, y, id: 1 }]); s.up = () => send('touchEnd', []);
  s.shot = async (n) => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  s.y = () => pg.evaluate(() => Math.round(window.pageYOffset));
  s.line = () => pg.evaluate(() => { const e = document.getElementById('lineNote'); if (!e || e.hidden) return ''; const r = e.getBoundingClientRect(), n = document.querySelector('.sec-nav').getBoundingClientRect(), t = document.getElementById('topBtn').getBoundingClientRect(); return { words: e.textContent, inView: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, clearOfTabs: innerWidth > 767 || r.bottom <= n.top, clearOfTop: !t.height || t.bottom <= r.top || t.right <= r.left }; });
  s.close = async () => { check('nothing was switched or sent, no page errors', !s.sent.length && !s.errs.length, [s.sent, s.errs]); await ctx.close(); };
  return Object.assign(s, { ctx, pg });
}

(async () => {
  const browser = await chromium.launch();
  try {
    console.log('\n1. a tap shows the page first');
    let s = await open(browser), pg = s.pg;
    for (const id of ['weather', 'yard', 'studio', 'home']) {
      const r = await pg.evaluate((id) => new Promise((done) => {
        const real = window.fetch; let within = 0, inside = true, after = 0; window.fetch = function () { if (inside) within++; else after++; return real.apply(this, arguments); };
        document.getElementById('snav-' + id).click(); inside = false;
        const shown = document.getElementById('section-' + id).classList.contains('active');
        setTimeout(() => { window.fetch = real; done({ within, after, shown }); }, 900);
      }), id);
      check(id + ': the page is up and nothing was asked while the finger waited', r.shown && r.within === 0, r);
      if (id !== 'studio') check(id + ': and its numbers are asked for right after', r.after > 0, r);
    }
    await s.close(); s = await open(browser); pg = s.pg;   // STUDIO for the first time
    await pg.evaluate(() => haStatesInvalidate()); s.slow = 1200;
    const stud = () => pg.evaluate(() => ({ top: Math.round([...document.querySelectorAll('#section-studio .card')].find((c) => /Monitor Tree/.test(c.textContent)).getBoundingClientRect().top + pageYOffset), rows: document.getElementById('studioDoorRows').textContent, says: document.getElementById('studioBanner').textContent }));
    await pg.evaluate(() => new Promise((r) => { document.getElementById('snav-studio').click(); requestAnimationFrame(() => setTimeout(r, 0)); })); const st1 = await stud(); await pg.waitForTimeout(2200); const st2 = await stud();
    check('STUDIO: its cards stand where they stay, they do not jump in with the answer', /Garage/.test(st1.rows) && Math.abs(st1.top - st2.top) < 40, [st1, st2]);
    check('STUDIO: before the answer it says from when that is, not that the garage is online', /Asking.*from \d+:\d\d [AP]M/.test(st1.says) && !/online/.test(st1.says) && /online/.test(st2.says), [st1.says, st2.says]); s.slow = 0;
    await s.close(); s = await open(browser); pg = s.pg;
    const marks = () => pg.evaluate(() => [...document.querySelectorAll('.hcc-section, .hcc-section > *')].map((e) => e.getAttribute('style') || '').join('|')), before = await marks();
    const warm = await pg.waitForFunction(() => window.warmTabs && warmTabs.done, null, { timeout: 15000 }).then(() => true, () => false);
    check('the other tabs have been measured in the quiet after the start', warm);
    check('and nothing of that is left on the page: one tab open, no style changed', await marks() === before && await pg.evaluate(() => document.querySelectorAll('.hcc-section.active').length === 1));
    check('a tap does not wait for a second one', await pg.evaluate(() => getComputedStyle(document.getElementById('snav-home')).touchAction === 'manipulation'));

    console.log('\n2. every tab keeps its place');
    const tab = async (id) => { await pg.evaluate((id) => document.getElementById('snav-' + id).click(), id); await pg.waitForTimeout(700); };
    await tab('weather'); check('a tab opened for the first time starts at its top', await s.y() === 0, await s.y());
    await pg.evaluate(() => scrollTo(0, 700)); await pg.waitForTimeout(150); await tab('home');
    await pg.evaluate(() => scrollTo(0, 500)); await pg.waitForTimeout(150); await tab('weather');
    check('back on WEATHER, at the place it was left', Math.abs(await s.y() - 700) < 4, await s.y());
    await tab('home'); check('back on the front page, at the place it was left', Math.abs(await s.y() - 500) < 4, await s.y());
    await tab('home'); await pg.waitForTimeout(700); check('a tap on the open tab goes to its top', await s.y() === 0, await s.y());
    await pg.evaluate(() => scrollTo(0, 500)); await tab('weather'); await pg.evaluate(() => { window.__skip += 40 * 60000; }); await tab('home');
    check('after 40 minutes a tab starts at the top again', await s.y() === 0, await s.y());
    await pg.evaluate(() => { window.__skip = 0; }); await tab('yard'); await pg.evaluate(() => scrollTo(0, 400)); await pg.evaluate(() => hccSection('irrigation')); await pg.waitForTimeout(300);
    check('the other side of YARD starts at the top, with its switch in view', await s.y() === 0, await s.y());
    await tab('weather'); await pg.evaluate(() => scrollTo(0, 600)); await pg.evaluate(() => { if (window.placeNote) placeNote(); }); await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(3500);
    let r = await pg.evaluate(() => [document.querySelector('.hcc-section.active').id, Math.round(pageYOffset), sessionStorage.getItem('hcc_place')]);
    check('a new version coming in keeps the tab and the place', r[0] === 'section-weather' && Math.abs(r[1] - 600) < 4 && r[2] === null, r);
    check('the reload for a new version notes the place first', /placeNote\(\);\s*location\.reload\(\)/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')));
    await s.close();

    console.log('\n3. how old is what I see');
    s = await open(browser); pg = s.pg;
    const front = () => pg.evaluate(() => ({ say: document.getElementById('fdSay').textContent, sub: document.getElementById('fdSub').textContent, green: document.querySelectorAll('.grd-hero-readout .hs-ok').length }));
    check('all is fresh: no line', await s.line() === '' && await pg.evaluate(() => !!document.getElementById('lineNote')), await s.line());
    s.slow = 4000; await pg.evaluate(() => { window.__skip = 2 * 3600000; document.dispatchEvent(new Event('visibilitychange')); }); await pg.waitForTimeout(500);
    let f = await front(); await s.shot('back-light');
    check('back after two hours: the front page asks, and calls the old picture old', /^Asking the house/.test(f.say) && /old: .*\d+:\d\d [AP]M/.test(f.sub), f);
    check('nothing is shown green from two hours ago', f.green === 0, f);
    await tab('weather'); let l = await s.line();
    check('on another tab the line says from when it is', /^Asking the house\. What you see is from .*\d+:\d\d [AP]M\.$/.test(l.words) && l.inView && l.clearOfTabs, l);
    await pg.waitForTimeout(6500); check('and it goes once the house has answered', await s.line() === '', await s.line());
    await tab('home'); f = await front(); check('the front page is back to its own words', !/Asking|not answering/.test(f.say) && f.green > 0, f);
    s.slow = 0; await pg.evaluate(() => scrollTo(0, 2600)); await s.ctx.setOffline(true); await pg.waitForTimeout(400); l = await s.line(); await s.shot('offline-light');
    check('the internet goes: said at once, with the time of the last reading', /^No internet\. The house was last read at \d+:\d\d [AP]M\.$/.test(l.words) && l.inView && l.clearOfTabs && l.clearOfTop, l);
    const n = s.asked.filter((p) => p === '/api/states').length; await pg.waitForTimeout(2100); await s.ctx.setOffline(false); await pg.waitForTimeout(1500);
    check('the internet is back: the house is asked at once and the line goes', s.asked.filter((p) => p === '/api/states').length > n && await s.line() === '', [n, await s.line()]);
    await tab('yard'); s.down = true; await pg.evaluate(() => { haStatesInvalidate(); loadGuardian(); }); await pg.waitForTimeout(3000); l = await s.line();
    check('the house does not answer: said on the other tabs too', /^The house is not answering\. It was last read at /.test(l.words), l);
    s.errs.length = 0; await s.close();   // failed loads were made on purpose
    s = await open(browser); pg = s.pg; s.slow = 3000;
    await pg.evaluate(() => { typeof fdAsk === 'function' ? fdSay(_grdStates.map((s) => (s.entity_id === 'binary_sensor.test_smoke' ? Object.assign({}, s, { state: 'on' }) : s))) : fdSay(['Smoke: made up'], []); window.__skip = 2 * 3600000; document.dispatchEvent(new Event('visibilitychange')); }); await pg.waitForTimeout(400);
    f = await front(); check('an alarm that was up stays up while the house is asked', /Look at this now/.test(f.say), f); await s.close();
    for (const [name, view] of [['ipad', { width: 1024, height: 768 }], ['tv', { width: 1536, height: 864 }]]) {
      s = await open(browser, { view, theme: 'dark' }); await s.ctx.setOffline(true); await s.pg.waitForTimeout(400); l = await s.line(); await s.shot('offline-dark-' + name);
      check(name + ': the line is in view', /^No internet/.test(l.words) && l.inView, l); s.errs.length = 0; await s.close();
    }

    console.log('\n4. the sheet follows the finger');
    s = await open(browser); pg = s.pg;
    const up = async () => { await pg.evaluate(() => sheetOpen('doorsCard')); await pg.waitForTimeout(450); };
    const sheet = () => pg.evaluate(() => { const o = document.getElementById('sheetOv'), b = document.querySelector('.sheet').getBoundingClientRect(); return { open: o.classList.contains('show'), top: Math.round(b.top), x: 200 }; });
    const drag = async (y, far, ms, hold) => { await s.touch(200, y); for (let k = 1; k <= 8; k++) { await s.move(200, y + far * k / 8); if (ms) await pg.waitForTimeout(ms / 8); } if (!hold) await s.up(); };
    await up(); const at = (await sheet()).top; await drag(at + 20, 90, 500, true); await pg.waitForTimeout(150); await s.shot('sheet'); let h = await sheet();
    check('pulled 90 px by its bar it has come down 90 px', h.open && Math.abs(h.top - at - 90) < 4, [at, h]);
    await s.up(); await pg.waitForTimeout(500); h = await sheet(); check('let go there: it springs back', h.open && Math.abs(h.top - at) < 3, [at, h]);
    await drag(at + 20, 180, 400); await pg.waitForTimeout(500); h = await sheet(); check('pulled far: it closes', !h.open, h);
    check('and the card is back in its place', await pg.evaluate(() => !document.querySelector('#sheetBody .card') && !!document.getElementById('doorsCard') && document.body.style.overflow === ''));
    await up(); await s.touch(200, at + 20); await s.move(200, at + 60); await s.move(200, at + 110); await s.up(); await pg.waitForTimeout(500); h = await sheet(); check('a quick flick closes it too', !h.open, h);
    await up(); await drag(at + 90, 180, 400); await pg.waitForTimeout(500); h = await sheet(); check('pulled from its text, when that is at the top: it closes', !h.open, h);
    await up(); await drag(at + 90, -60, 200); await pg.waitForTimeout(300); h = await sheet(); check('pushed up: it stays', h.open && Math.abs(h.top - at) < 3, h);
    await pg.evaluate(() => document.querySelector('.sheet-x').click()); check('Done still closes it', !(await sheet()).open);
    await s.close();
    s = await open(browser, { calm: true }); pg = s.pg; await up(); await drag((await sheet()).top + 20, 180, 400); await pg.waitForTimeout(40); check('with motion turned off it closes without a slide', !(await sheet()).open); await s.close();
  } catch (e) { fail++; console.log('  FAIL stopped: ' + (e && e.stack || e)); }
  await browser.close();
  console.log(`\n${pass} ok, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
