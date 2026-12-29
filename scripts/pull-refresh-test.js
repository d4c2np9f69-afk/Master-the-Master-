#!/usr/bin/env node
// pull-refresh-test.js - pulling the page down asks the house again and says what came of it. (2026-12-24)
//
// A made-up house on a page from disk, with real touch events. Every request is answered here, and one that would
// switch or send anything fails the test.
// Usage: node scripts/pull-refresh-test.js [--shots <dir>]
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
const i = process.argv.indexOf('--shots'), SHOTS = i > 0 ? process.argv[i + 1] : '';
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '  -> ' + JSON.stringify(got).slice(0, 400)); } };
const AT = new Date().toISOString();
const T = (entity_id, state, attributes) => ({ entity_id, state, attributes: attributes || {}, last_changed: AT, last_updated: AT, last_reported: AT });
const HOUSE = [T('climate.hcc_thermostat', 'heat', { current_temperature: 66, temperature: 65, hvac_action: 'idle' }), T('binary_sensor.test_front_door', 'off', { device_class: 'door', friendly_name: 'Front Door' })];

async function open(browser, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', timezoneId: o.tz || 'America/Chicago' });
  const s = { asked: [], sent: [], errs: [], down: false, slow: 0 };
  await ctx.route('**/api/**', async (rt) => {
    const u = new URL(rt.request().url()), p = u.pathname === '/api/ha' ? u.searchParams.get('path') : u.pathname, json = (b, status = 200) => rt.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
    if (rt.request().method() !== 'GET' && p !== '/api/template') s.sent.push(p);
    s.asked.push(p);
    if (p === '/api/states') { if (s.slow) await new Promise((r) => setTimeout(r, s.slow)); return s.down ? json({ error: 'no' }, 502) : json(HOUSE); }
    return json(p.startsWith('/api/history') ? [] : {});
  });
  await serveFromDisk(ctx, path.resolve(__dirname, '..'));
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => s.errs.push(String(e))); await watchLoads(pg, s.errs);
  await pg.addInitScript(([login]) => { if (login) localStorage.setItem('ha_token', 'test-token'); else sessionStorage.setItem('hcc_splash', '1'); localStorage.setItem('hcc_theme', 'dark'); }, [o.login !== false]);
  await pg.goto(ORIGIN + (o.url || '/'), { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(2500);
  const cdp = await ctx.newCDPSession(pg);
  const at = (x, y, x2) => (x2 === undefined ? [{ x, y, id: 1 }] : [{ x, y, id: 1 }, { x: x2, y, id: 2 }]);
  s.down1 = (x, y, x2) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(x, y, x2) });
  s.move = (x, y, x2) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(x, y, x2) });
  s.up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  s.pull = async (far, how = {}) => { const x = how.x || 200, y = how.y || 300; await s.down1(x, y, how.two); for (let k = 1; k <= 8; k++) await s.move(x + (how.side || 0) * k / 8, y + far * k / 8, how.two); if (!how.hold) await s.up(); };
  s.note = () => pg.evaluate(() => { const e = document.getElementById('pullNote'); if (!e) return null; const b = e.getBoundingClientRect(); return { on: e.classList.contains('on') && getComputedStyle(e).visibility === 'visible', words: e.textContent, top: Math.round(b.top), left: Math.round(b.left), right: Math.round(b.right) }; });
  s.reads = () => s.asked.filter((p) => p === '/api/states').length;
  return Object.assign(s, { ctx, pg });
}

(async () => {
  const browser = await chromium.launch();
  try {
    let s = await open(browser), n = s.reads();
    console.log('\npulling');
    await s.pull(50); await s.pg.waitForTimeout(400);
    check('a short pull asks nothing and leaves nothing on the page', s.reads() === n && !(await s.note()).on, [s.reads() - n, await s.note()]);
    await s.pull(50, { hold: true }); check('while pulling it says so', (await s.note()).words === 'Pull down to refresh' && (await s.note()).on, await s.note());
    await s.move(200, 400); await s.pg.waitForTimeout(300); await s.move(200, 401); await s.pg.waitForTimeout(300); check('and far enough down, that letting go is enough', (await s.note()).words === 'Let go to refresh', await s.note());
    await s.move(200, 310); await s.up(); await s.pg.waitForTimeout(400);
    check('pushed back up again: nothing is asked', s.reads() === n && !(await s.note()).on, [s.reads() - n, await s.note()]);
    await s.pg.evaluate(() => scrollTo(0, 0)); await s.pg.waitForTimeout(300);   // the finger going back up moved the page
    s.slow = 1200; const w = s.asked.filter((p) => p === '/api/weather').length;
    await s.pull(120); await s.pg.waitForTimeout(500);
    let t = await s.note();
    check('let go: "Asking the house", in view', t.on && /^Asking the house/.test(t.words) && t.top >= 4 && t.left >= 0 && t.right <= 390, t);
    await s.pull(120); await s.pg.waitForTimeout(1300); t = await s.note();
    check('then the time the house answered', /^The house answered at \d+:\d\d [AP]M$/.test(t.words), t);
    if (SHOTS) await s.pg.screenshot({ path: path.join(SHOTS, 'pull-answered.png') });
    check('the house was read once, a second pull meanwhile adds none, and the weather was read too', s.reads() === n + 1 && s.asked.filter((p) => p === '/api/weather').length > w, s.reads() - n);
    await s.pg.waitForTimeout(2200); check('and the words go away', !(await s.note()).on, await s.note());
    s.slow = 0; s.down = true; await s.pull(120); await s.pg.waitForTimeout(700); t = await s.note();
    check('no answer from the house: it says so, never a time', t.on && t.words === 'The house is not answering' && t.top >= 4, t);
    if (SHOTS) await s.pg.screenshot({ path: path.join(SHOTS, 'pull-no-answer.png') });
    s.down = false; await s.pg.waitForTimeout(5300);

    console.log('\nwhen it must stay out of the way');
    n = s.reads();
    const none = async (name) => { await s.pg.waitForTimeout(300); const x = await s.note(); check(name, s.reads() === n && !x.on, [s.reads() - n, x]); };
    await s.pull(120, { side: 200, x: 60 }); await none('a sideways swipe'); await s.pg.evaluate(() => hccSection('home')); await s.pg.waitForTimeout(500);
    await s.pg.evaluate(() => haStatesInvalidate()); n = s.reads();
    await s.pull(120, { two: 300 }); await none('two fingers');
    await s.pg.evaluate(() => scrollTo(0, 600)); await s.pull(120); await none('further down the page'); await s.pg.evaluate(() => scrollTo(0, 0));
    await s.pg.evaluate(() => sheetOpen('guardianCard')); await s.pull(120); await none('over an open card'); await s.pg.evaluate(() => sheetClose());
    await s.pg.evaluate(() => grdShow('Test', 'Test')); await s.pull(120); await none('over a popup'); await s.pg.evaluate(() => grdClose());
    check('nothing was switched or sent by any of it', s.sent.length === 0, s.sent);
    check('no page errors', s.errs.length === 0, s.errs); await s.ctx.close();

    s = await open(browser, { login: false }); n = s.reads(); await s.pull(120); await s.pg.waitForTimeout(600); t = await s.note();
    check('not logged in: only the weather, and it says that', /^Weather asked again\. The house needs a login/.test(t.words) && s.reads() === n, t); await s.ctx.close();
    s = await open(browser, { tz: 'Asia/Tokyo' }); const clock = () => new Date().toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
    const want = [clock()]; await s.pull(120); await s.pg.waitForTimeout(700); t = await s.note(); want.push(clock());   // the minute can turn while the test waits (12-24)
    check('from anywhere, the time is the time at the house', want.some((w) => t.words === 'The house answered at ' + w), [t, want]); await s.ctx.close();
  } finally { await browser.close(); }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
