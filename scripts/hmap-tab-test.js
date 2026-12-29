#!/usr/bin/env node
// hmap-tab-test.js - the HMAP tab (#357), tested as a FEATURE.
// 2026-12-16 Jeff 8:38 AM: "I want the inventory to be separate from the house map" - the tab is HMAP
// again and the map carries NO inventory (no To order button); INVENTORY is its own tab (inventory-tab-test.js).
//
// Jeff 2026-12-14 10:43: "needs to be named Hmap/Inventory"; 12:40: "the Guardian/Home tab always
// needs to be first" - so HOME first, HMAP second. And
// "all of this stuff needs to be on Loewenhome.com so that they can be accessed everywhere and
// easily navigated". Before this the house map lived behind a claude.ai artifact link on HOME.
//
// Drives the real index.html (served from disk, every /api/ answered here, every non-GET and every
// outside host aborted) at Jeff's TV size and as an iPhone, and checks what he would see:
//   - HOME is FIRST in the bar and the landing tab; HMAP is SECOND, visible, labelled HMAP (no INVENTORY)
//   - the map is NOT loaded until the tab is opened (heavy page; the kiosk never shows it)
//   - opening it shows the real map (/docs/house-plan/?embed=1) filling the screen under the bar,
//     in embedded mode (no "back to app" button inside the app), with NO inventory To-order button
//   - the HOME house-plan card opens this tab instead of the claude.ai artifact
//   - on a phone, swiping left from HOME lands on HMAP (swipe order matches the bar)
// Exit 0 = clean. Exit 1 = the tab is broken for Jeff.
const path = require('path');
const { chromium, devices } = require('playwright');
const { ORIGIN, serveFromDisk } = require('./lib/disk-origin');
const REPO = path.join(__dirname, '..');

let fails = 0;
const ok = (c, label, got) => { console.log((c ? '  PASS  ' : '  FAIL  ') + label + (c || got === undefined ? '' : '   got: ' + JSON.stringify(got))); if (!c) fails++; };

async function open(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, opts));
  await ctx.route('**/*', (rt) => {
    const rq = rt.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1' || rq.method() !== 'GET') return rt.abort();
    if (u.pathname === '/api/inventory') return rt.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"family login required"}' });
    if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return rt.fallback();
  });
  await serveFromDisk(ctx, REPO);
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await pg.goto(ORIGIN + '/');
  await pg.waitForTimeout(1200);
  await pg.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
  return { ctx, pg, errs };
}
const frameOf = async (pg) => { const h = await pg.$('#hmapFrame'); return h && h.contentFrame(); };

(async () => {
  const browser = await chromium.launch();
  try {
    // ── TV, 1536x864 ─────────────────────────────────────────────────────────
    let { ctx, pg, errs } = await open(browser, { viewport: { width: 1536, height: 864 } });
    const order = await pg.$$eval('.sec-nav .snav-btn', (bs) => bs.map((b) => b.id));
    ok(order[0] === 'snav-home', 'HOME (Guardian/Home) is the FIRST tab in the bar - Jeff 12:40', order);
    ok(order[1] === 'snav-hmap', 'HMAP is the SECOND tab', order);
    const secs = await pg.$$eval('.hcc-section', (ss) => ss.map((x) => x.id.replace('section-', '')));
    ok(secs[0] === 'home' && secs[1] === 'hmap', 'the page sections are in the same order as the bar (swipe uses it)', secs);
    const btn = pg.locator('#snav-hmap');
    ok(await btn.isVisible(), 'the tab is visible at 1536x864');
    ok(/HMAP/.test(await btn.innerText()) && !/INVENTORY/i.test(await btn.innerText()), 'the tab is labelled HMAP, without INVENTORY (Jeff 12-16)', await btn.innerText());
    ok(await pg.locator('#section-home').isVisible() && !(await pg.locator('#section-hmap').isVisible()), 'HOME is still the landing tab; HMAP starts hidden');
    ok(!(await pg.getAttribute('#hmapFrame', 'src')), 'the map is NOT loaded before the tab is opened');

    // A part in the cart, so "hidden on the map" is proven against a button that WOULD show. With an empty
    // cart it is hidden everywhere (2026-12-22, cart-and-contact-test.js).
    ok(!(await pg.locator('#cartFab').isVisible()), 'the cart button is hidden on HOME while the cart is empty');
    await pg.evaluate(() => addToCart(0));
    ok(await pg.locator('#cartFab').isVisible(), 'the cart button shows on HOME with a part in the cart');

    await btn.click();
    await pg.waitForFunction(() => { const f = document.getElementById('hmapFrame'); try { return f.contentWindow.hccPlan && f.contentDocument.querySelectorAll('#L-rooms *').length > 0; } catch (e) { return false; } }, null, { timeout: 20000 }).catch(() => {});
    await pg.waitForTimeout(500);
    ok(await pg.locator('#section-hmap').isVisible() && !(await pg.locator('#section-home').isVisible()), 'clicking it shows HMAP and hides HOME');
    ok((await pg.getAttribute('#hmapFrame', 'src')) === '/docs/house-plan/?embed=1', 'the frame loads /docs/house-plan/?embed=1', await pg.getAttribute('#hmapFrame', 'src'));
    const geo = await pg.evaluate(() => { const r = document.getElementById('hmapFrame').getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), vh: innerHeight, vw: innerWidth }; });
    ok(geo.h >= 420 && geo.top + geo.h >= geo.vh - 2 && geo.w >= geo.vw - 20, 'the map fills the screen under the tab bar (full width, down to the bottom)', geo);
    const fr = await frameOf(pg);
    const inner = fr && await fr.evaluate(() => ({ embedded: document.body.classList.contains('embedded'), back: !!(document.getElementById('back-app') && document.getElementById('back-app').offsetParent), order: !!document.getElementById('inv-order'), rooms: document.querySelectorAll('#L-rooms *').length }));
    ok(inner && inner.embedded && !inner.back, 'inside the app the map is in embedded mode (no "back to app" button)', inner);
    ok(!(await pg.locator('#cartFab').isVisible()), 'the mower-parts cart button is hidden on the map (it read as a 2nd "to order")');
    ok(inner && !inner.order && inner.rooms > 0, 'the map drew its rooms and has NO inventory To-order button (inventory is its own tab)', inner);

    await pg.click('#snav-home');
    ok(await pg.locator('#cartFab').isVisible(), 'the cart button is back on HOME');
    await pg.evaluate(() => { const c = document.getElementById('housePlanCard'); if (c) c.scrollIntoView(); });
    const link = pg.locator('#housePlanCard a');
    ok(!/claude\.ai/.test(await link.getAttribute('href') || '') , 'the HOME house-plan card no longer sends Jeff to claude.ai');
    await link.click(); await pg.waitForTimeout(300);
    ok(await pg.locator('#section-hmap').isVisible(), 'the HOME house-plan card opens the HMAP tab');
    ok(errs.length === 0, 'no page errors (TV)', errs);
    await ctx.close();

    // ── iPhone: swipe left from HOME lands on HMAP ──────────────────────────
    ({ ctx, pg, errs } = await open(browser, devices['iPhone 13']));
    ok(await pg.locator('#snav-hmap').isVisible(), 'phone: the HMAP tab is visible in the bar');
    const cdp = await ctx.newCDPSession(pg);
    const tp = (x, y) => [{ x, y, id: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(320, 500) });
    for (let x = 290; x >= 80; x -= 30) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(x, 502) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await pg.waitForTimeout(500);
    ok(await pg.locator('#section-hmap').isVisible(), 'phone: swiping left from HOME opens HMAP (swipe order matches the bar)');
    ok(errs.length === 0, 'no page errors (phone)', errs);
    await ctx.close();
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} HMAP TAB CHECK(S) FAILED` : '\nALL HMAP TAB CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.stack); process.exit(1); });
