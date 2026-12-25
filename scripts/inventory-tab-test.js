#!/usr/bin/env node
// inventory-tab-test.js - the INVENTORY tab (#357), tested as a FEATURE (Jeff 2026-12-16).
// Jeff 8:38 AM: "I want the inventory to be separate from the house map. In the app. I want to be able
// to pull it up and be in the homebox app automatically"; 8:41 "Yes that will be fine" to: at home it
// opens Homebox, away it shows the copy saved on loewenhome.com.
// Loads the real index.html from disk; /api/athome and /api/inventory are answered from fixtures
// (nothing leaves the machine; any request to Homebox is caught here, not sent). Checks:
//   - the bar is 301 GUARDIAN, HMAP, INVENTORY, WEATHER, YARD, CAR, STUDIO; HMAP is no longer "/ INVENTORY"
//   - TAPPING INVENTORY at home navigates to Homebox (http://192.168.1.159/)
//   - away, it stays in the app, says so, and lists the saved copy (archived hidden, search works)
//   - not knowable (beacon silent): stays, says so, still offers the Open Homebox button
//   - SWIPING onto INVENTORY at home does NOT leave the app
//   - the house map no longer loads the inventory module (plan-inv.js)
//   - the athome API: GET compares IPs, POST needs the family token, a stale beacon = unknown
const fs = require('fs'), path = require('path'), pretend = require('./pretend-store.js');
const { pathToFileURL } = require('url');
const REPO = path.join(__dirname, '..');
const { chromium, devices } = require(path.join(REPO, 'node_modules', 'playwright'));
const ORIGIN = 'http://127.0.0.1:8798';
const HB = 'http://192.168.1.159/';
let fails = 0;
const ok = (c, label, got) => { console.log((c ? '  PASS  ' : '  FAIL  ') + label + (c || got === undefined ? '' : '   got: ' + JSON.stringify(got))); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
function fromDisk(pathname) {
  let p = decodeURIComponent(pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(REPO, p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return { status: 404, body: '' };
  return { status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) };
}
const ITEMS = { a: { name: 'Sperry DM-8700 multimeter', room: 'garage', spot: 'Bin 18-14', qty: 1, value: 25, hb: 'hb-a' },
  b: { name: 'Carb rebuild kit', room: 'garage', spot: 'Bin 18-12', qty: 1, value: 15, hb: 'hb-b' },
  c: { name: 'Toilet paper', room: 'laundry', qty: 6, unit: 'rolls' },
  d: { name: 'Old thing', room: 'garage', qty: 1, archived: true } };

async function open(browser, where, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, opts.device || { viewport: { width: 1536, height: 864 } }));
  const seen = { hb: [], writes: 0, keys: [] };
  const login = pretend.login(); let key = opts.key;
  await ctx.route('**/*', async (rt) => {
    const rq = rt.request(), u = new URL(rq.url());
    if (rq.url().startsWith(HB)) { seen.hb.push(rq.url()); return rt.fulfill({ status: 200, contentType: 'text/html', body: '<title>Homebox</title>HOMEBOX' }); }
    if (u.origin !== ORIGIN) return rt.abort();
    if (opts.key && u.pathname === '/api/auth') { const a = login(rq.postData()); if (/"in"/.test(a.body)) key = JSON.parse(rq.postData()).key; return rt.fulfill(a); }
    if (opts.key && u.pathname === '/api/inventory' && rq.method() === 'GET') { seen.keys.push(rq.headers()['x-hcc-ctrl'] || ''); if (rq.headers()['x-hcc-ctrl'] !== key) return rt.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"family login required"}' }); }
    if (rq.method() !== 'GET') { if (/^\/api\/(inventory|athome)/.test(u.pathname)) seen.writes++; /* /api/ha POSTs are the app's HA reads */ return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
    if (u.pathname === '/api/athome') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(where) });
    if (u.pathname === '/api/inventory') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, items: ITEMS, updated: '2026-12-15T19:40:00Z' }) });
    if (opts.acer && u.pathname === '/api/ha' && /hcc_machines_acer_laptop_online$/.test(u.searchParams.get('path') || ''))
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ entity_id: 'binary_sensor.hcc_machines_acer_laptop_online', state: opts.acer, attributes: {} }) });
    if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    return rt.fulfill(fromDisk(u.pathname));
  });
  await ctx.addInitScript((k) => { try { if (k) localStorage.setItem('ctrl_token', k); localStorage.setItem('ha_token', 'x'); } catch (e) {} }, opts.stored === undefined ? 'family-ctrl-token-0123456789abcdef' : opts.stored);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(ORIGIN + '/index.html', { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.hccSection === 'function' && typeof window.invOpen === 'function', null, { timeout: 15000 });
  return { ctx, pg, seen, errs };
}

(async () => {
  // ── API (pure, mock KV) ────────────────────────────────────────────────
  const api = await import(pathToFileURL(path.join(REPO, 'functions', 'api', 'athome.js')).href);
  const store = { ctrl_token: 'family-ctrl-token-0123456789abcdef' };
  const kv = { get: async (k) => store[k] ?? null, put: async (k, v) => { store[k] = v; } };
  const req = (ip, body) => new Request('https://x/api/athome', body ? { method: 'POST', headers: { 'CF-Connecting-IP': ip, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { headers: { 'CF-Connecting-IP': ip } });
  const env = { HCC_KV: kv };
  let r = await (await api.onRequestGet({ request: req('1.2.3.4'), env })).json();
  ok(r.known === false && r.home === false, 'API: no beacon yet = unknown, not home', r);
  let p = await api.onRequestPost({ request: req('1.2.3.4', { ctrl_token: 'wrong-token-xxxxxxxxxxxx' }), env });
  ok(p.status === 401 && !store.home_ip, 'API: a beacon without the family token is refused and stores nothing', p.status);
  p = await api.onRequestPost({ request: req('1.2.3.4', { ctrl_token: store.ctrl_token }), env });
  ok(p.status === 200 && JSON.parse(store.home_ip).ip === '1.2.3.4', 'API: the family beacon stores the address it came from');
  r = await (await api.onRequestGet({ request: req('1.2.3.4'), env })).json();
  ok(r.known && r.home === true && !JSON.stringify(r).includes('1.2.3.4'), 'API: same address = home, and the IP is never returned', r);
  r = await (await api.onRequestGet({ request: req('9.9.9.9'), env })).json();
  ok(r.known && r.home === false, 'API: another address = away', r);
  await api.onRequestPost({ request: req('1.2.3.4', { ctrl_token: store.ctrl_token, homebox: false }), env });
  r = await (await api.onRequestGet({ request: req('1.2.3.4'), env })).json(); ok(r.home && r.homebox === false, 'API: a device at home is told that Homebox does not answer', r);
  r = await (await api.onRequestGet({ request: req('9.9.9.9'), env })).json(); ok(!r.home && !('homebox' in r), 'API: anybody else is told nothing about it', r);
  store.home_ip = JSON.stringify({ ip: '1.2.3.4', at: Date.now() - 3 * 3600 * 1000 });
  r = await (await api.onRequestGet({ request: req('1.2.3.4'), env })).json();
  ok(r.known === false && r.home === false, 'API: a beacon silent for 3 h = unknown (never a stale "home")', r);

  // ── the map no longer carries the inventory ───────────────────────────
  const plan = fs.readFileSync(path.join(REPO, 'docs', 'house-plan', 'index.html'), 'utf8');
  ok(!/plan-inv\.js/.test(plan), 'the house map page no longer loads plan-inv.js (no To order, no room tint, no item list)');

  const browser = await chromium.launch();
  try {
    // ── bar ─────────────────────────────────────────────────────────────
    let o = await open(browser, { ok: true, home: false, known: true });
    const order = await o.pg.$$eval('nav.sec-nav .snav-btn', (bs) => bs.map((b) => b.id));
    ok(JSON.stringify(order) === JSON.stringify(['snav-home', 'snav-hmap', 'snav-inv', 'snav-weather', 'snav-yard', 'snav-car', 'snav-studio']), 'bar: 301 GUARDIAN, HMAP, INVENTORY, WEATHER, YARD, CAR, STUDIO', order);
    const hm = (await o.pg.locator('#snav-hmap').innerText()).trim();
    ok(/HMAP/.test(hm) && !/INVENTORY/i.test(hm), 'the HMAP tab no longer says INVENTORY', hm);
    ok(/INVENTORY/.test(await o.pg.locator('#snav-inv').innerText()), 'the INVENTORY tab is labelled INVENTORY');

    // ── AWAY: tap stays in the app, shows the saved copy ────────────────
    await o.pg.click('#snav-inv'); await o.pg.waitForTimeout(800);
    ok(o.pg.url().startsWith(ORIGIN) && o.seen.hb.length === 0, 'away: tapping INVENTORY stays in the app (Homebox not requested)', o.pg.url());
    ok(await o.pg.locator('#section-inv').isVisible() && !(await o.pg.locator('#section-home').isVisible()), 'away: the INVENTORY section is showing');
    ok(/Away from home/.test(await o.pg.locator('#invWhere').innerText()), 'away: it says live Homebox only works at home', await o.pg.locator('#invWhere').innerText());
    const rows = await o.pg.$$eval('#invList .inv-it', (els) => els.map((e) => e.innerText));
    ok(rows.length === 3 && !rows.join(' ').includes('Old thing'), 'away: the saved copy lists the 3 live items, archived hidden', rows);
    ok(/3 of 3 items/.test(await o.pg.locator('#invSum').innerText()), 'away: the summary counts them', await o.pg.locator('#invSum').innerText());
    ok((await o.pg.$$eval('#invList a', (a) => a.length)) === 0, 'away: no item links to Homebox (they would not open)');
    await o.pg.fill('#invFind', '18-14'); await o.pg.waitForTimeout(100);
    const f = await o.pg.$$eval('#invList .inv-it', (els) => els.map((e) => e.innerText));
    ok(f.length === 1 && /Sperry/.test(f[0]), 'away: search by bin finds the item', f);
    // A real house has hundreds: one line per bin, opened by a touch or by a search.
    const many = await o.pg.evaluate(() => { const was = window._invItems, look = () => [...document.querySelectorAll('#invList .inv-bin')].map((d) => ({ n: d.querySelector('summary span').textContent, c: +d.querySelector('summary b').textContent, o: d.open })), f = document.getElementById('invFind');
      window._invItems = Array.from({ length: 60 }, (_, i) => ({ name: 'Part ' + i, room: 'garage', spot: i % 3 ? (i % 3 === 1 ? 'Bin 10 Paint' : 'Bin 2 Chest > Drawer ' + i) : '', qty: 1, value: 200 })); f.value = ''; invRender(); const all = look(), sum = document.getElementById('invSum').textContent; f.value = 'drawer 5'; invRender(); const hit = look(); window._invItems = was; f.value = '18-14'; invRender(); return { all, sum, hit }; });
    ok(JSON.stringify(many.all) === JSON.stringify([{ n: 'Bin 2 Chest', c: 20, o: false }, { n: 'Bin 10 Paint', c: 20, o: false }, { n: 'No place noted', c: 20, o: false }]), 'a long list shows its bins closed, Bin 2 before Bin 10, none left out', many.all);
    ok(/\$12,000/.test(many.sum), 'the total is written the way money is written', many.sum);
    ok(many.hit.length === 1 && many.hit[0].o, 'a search opens the bin it finds', many.hit);
    ok((await o.pg.getAttribute('#invOpenHb', 'href')) === HB, 'the Open Homebox button points at Homebox', await o.pg.getAttribute('#invOpenHb', 'href'));
    ok(o.errs.length === 0 && o.seen.writes === 0, 'away: no page errors, nothing written to the inventory or the home beacon', { errs: o.errs, w: o.seen.writes });
    await o.ctx.close();

    // ── no login on this device, or one the site no longer takes: a button right here (2026-12-23) ──
    for (const [who, stored, says] of [['no login', '', /Log in on this device/], ['an old login', 'an-old-family-key-0123456789abcdef', /has to log in again/]]) {
      o = await open(browser, { ok: true, home: false, known: true }, { device: devices['iPhone 13'], stored, key: 'the-new-family-key-0123456789abcdef' });
      await o.pg.click('#snav-inv'); await o.pg.waitForTimeout(800);
      const said = await o.pg.locator('#invSum').innerText(), b = await o.pg.locator('#invLoginBtn').boundingBox();
      ok(says.test(said) && !!b && b.height >= 40, `${who}: it says so and has a LOG IN button big enough to tap`, { said, b });
      ok(o.seen.keys.length === (stored ? 1 : 0), `${who}: ${stored ? 'asked once' : 'the list is not asked for without a login'}`, o.seen.keys);
      await o.pg.tap('#invLoginBtn'); await pretend.type(o.pg, '4071'); await o.pg.waitForTimeout(1300);
      ok((await o.pg.$$eval('#invList .inv-it', (e) => e.length)) === 3 && (await o.pg.locator('#invLoginBtn').count()) === 0, `${who}: after the login the list is there and the button is gone`);
      ok(!(await o.pg.locator('#famPad').isVisible()) && o.errs.length === 0, `${who}: the login box is closed, no page errors`, o.errs);
      await o.ctx.close();
    }

    // ── UNKNOWN ─────────────────────────────────────────────────────────
    o = await open(browser, { ok: true, home: false, known: false });
    await o.pg.click('#snav-inv'); await o.pg.waitForTimeout(800);
    ok(o.pg.url().startsWith(ORIGIN) && /Could not tell/.test(await o.pg.locator('#invWhere').innerText()) && await o.pg.locator('#invOpenHb').isVisible(),
      'beacon silent: stays in the app, says it cannot tell, the Open Homebox button is there');
    await o.ctx.close();

    // ── HOME: tap opens Homebox ─────────────────────────────────────────
    o = await open(browser, { ok: true, home: true, known: true });
    await Promise.all([o.pg.waitForURL(HB + '**', { timeout: 5000 }).catch(() => {}), o.pg.click('#snav-inv')]);
    ok(o.pg.url().startsWith(HB), 'home: tapping INVENTORY opens Homebox itself', o.pg.url());
    await o.ctx.close();

    // ── HOME, but the Acer (Homebox's machine) is off or out of the house (2026-12-22) ──
    o = await open(browser, { ok: true, home: true, known: true }, { acer: 'off' });
    await o.pg.click('#snav-inv'); await o.pg.waitForTimeout(1500);
    ok(o.pg.url().startsWith(ORIGIN) && o.seen.hb.length === 0, 'home, Acer off: stays in the app instead of opening a page that never loads', o.pg.url());
    ok(/the Acer it lives on is off or out of the house/.test(await o.pg.locator('#invWhere').innerText()), 'home, Acer off: it says why', await o.pg.locator('#invWhere').innerText());
    ok(!(await o.pg.locator('#invOpenHb').isVisible()) && (await o.pg.$$eval('#invList a', (a) => a.length)) === 0, 'home, Acer off: no button or link that goes nowhere');
    ok((await o.pg.$$eval('#invList .inv-it', (e) => e.length)) === 3, 'home, Acer off: the saved copy is there');
    await o.ctx.close();
    o = await open(browser, { ok: true, home: true, known: true }, { acer: 'on' });
    await Promise.all([o.pg.waitForURL(HB + '**', { timeout: 5000 }).catch(() => {}), o.pg.click('#snav-inv')]);
    ok(o.pg.url().startsWith(HB), 'home, Acer on: tapping INVENTORY opens Homebox', o.pg.url());
    await o.ctx.close();

    // A guest at home, not logged in, was sent to a page that never loads (2026-12-25).
    o = await open(browser, { ok: true, home: true, known: true, homebox: false }, { stored: '', device: devices['iPhone 13'] });
    await o.pg.evaluate(() => localStorage.removeItem('ha_token')); await o.pg.evaluate(() => document.getElementById('snav-inv').click()); await o.pg.waitForTimeout(1500);
    ok(o.pg.url().startsWith(ORIGIN) && o.seen.hb.length === 0 && /not running right now/.test(await o.pg.locator('#invWhere').innerText()), 'home, not logged in, Homebox not answering: stays in the app and says why', o.pg.url());
    await o.ctx.close();

    // ── HOME, phone: arriving by swipe does NOT leave the app ───────────
    o = await open(browser, { ok: true, home: true, known: true }, { device: devices['iPhone 13'] });
    await o.pg.evaluate(() => hccSection('hmap', document.getElementById('snav-hmap')));
    await o.pg.evaluate(() => hccSection('inv', document.getElementById('snav-inv')));   // what the swipe handler calls
    await o.pg.waitForTimeout(800);
    ok(o.pg.url().startsWith(ORIGIN) && await o.pg.locator('#section-inv').isVisible(), 'home, phone: arriving by swipe shows the tab and stays in the app', o.pg.url());
    ok((await o.pg.$$eval('#invList a', (a) => a.map((x) => x.getAttribute('href')))).includes(HB + 'item/hb-a'), 'home: saved-copy items link to their Homebox page');
    ok(!(await o.pg.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'phone: no sideways scroll');
    await o.ctx.close();
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} INVENTORY TAB CHECK(S) FAILED` : '\nALL INVENTORY TAB CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
