#!/usr/bin/env node
/* THE 3D HOUSE OPENS ON EVERY DEVICE OF THE FAMILY, OR SAYS WHY NOT (2026-12-26). The whole way, at the size of an iPhone with its
 * bars showing: a new device taps HMAP, types the PIN, gets its OK and is in the house; then everything that can go wrong on the way:
 * the pass ran out or is refused, the store is down, the signal is gone, one of the map's scripts does not come. Each ends in the house or
 * in one plain line with one button. Never blank, never "Opening" for ever.
 * The page and the REAL functions, over a pretend store and a pretend house. Everything here is made up.
 * Usage: node scripts/map-every-device-test.js [--root=<another copy>] [--shots=<folder>]     (v202 must FAIL)
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { createHash } = require('crypto'), { pathToFileURL } = require('url');
const { chromium } = require('playwright'), pretendStore = require('./pretend-store.js'), type = pretendStore.type;
const arg = (n) => (process.argv.find((a) => a.startsWith('--' + n + '=')) || '').slice(n.length + 3), ROOT = path.resolve(arg('root') || path.join(__dirname, '..')), SHOTS = arg('shots');
const sha = (s) => createHash('sha256').update(s).digest('hex'), HOUSE = 'house-token-made-up-0123456789', MAP = '/docs/house-plan/';
let ok = 0, bad = 0; const must = (n, good, saw) => { good ? ok++ : bad++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   saw: ' + JSON.stringify(saw))); };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'hcc-map-'));
(async () => {
  // The functions as they go out, with the map's files packed now: the packed copy in the repo is made at the release.
  fs.cpSync(path.join(ROOT, 'functions'), path.join(TMP, 'functions'), { recursive: true }); fs.mkdirSync(path.join(TMP, 'docs/house-plan'), { recursive: true });
  fs.writeFileSync(path.join(TMP, 'package.json'), '{"type":"module"}'); fs.writeFileSync(path.join(TMP, 'docs/house-plan/served.js'), require(path.join(ROOT, 'scripts/house-plan-pack.js')).served());
  const load = (f) => import(pathToFileURL(path.join(TMP, 'functions', f)).href), L = await load('api/_login.js'), map = await load('docs/house-plan/[[path]].js');
  const api = { '/api/auth': await load('api/auth.js'), '/api/private': await load('api/private.js'), '/api/ha': await load('api/ha.js') };
  const pcSecret = sha('pc'), pc = 'd.' + await L.deviceNumber(pcSecret) + '.' + pcSecret; L.PC.hash = sha(pc);
  globalThis.fetch = async (u) => new Response(/\/states$/.test(decodeURIComponent(String((u && u.url) || u))) ? '[]' : '{"message":"API running."}', { status: 200, headers: { 'content-type': 'application/json' } });
  const clock = Date.now.bind(Date); let ahead = 0; Date.now = () => clock() + ahead;   // the site's clock
  let kv, fault = {}, asked = [], foreign = '';
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', async () => {
    const u = new URL(q.url, 'http://localhost'), p = decodeURIComponent(u.pathname), f = fault[q.method + ' ' + p]; asked.push(q.method + ' ' + p);
    if (f === 'never') return;
    if (f) { r.writeHead(f === 'app' ? 200 : f, { 'Content-Type': f === 'app' ? 'text/html' : 'application/json' }); return r.end(f === 'app' ? '<!doctype html><p>something else</p>' : '{"error":"x"}'); }
    if (p === '/') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end(fs.readFileSync(path.join(ROOT, 'index.html'))); }
    const fn = p.startsWith(MAP) ? map : api[p]; if (!fn) { r.writeHead(404, { 'Content-Type': 'application/json' }); return r.end('{}'); }
    const headers = {}; for (const h of ['content-type', 'x-hcc-ctrl', 'authorization', 'cookie']) if (q.headers[h]) headers[h] = q.headers[h];
    const request = new Request('http://localhost' + q.url, { method: q.method, headers: q.headers.cookie ? headers : headers, body: q.method === 'POST' ? b : undefined });
    const get = { headers: { get: (n) => (n.toLowerCase() === 'cookie' ? q.headers.cookie || null : request.headers.get(n)) }, method: q.method, url: request.url };   // node's Request drops the cookie
    const a = await (fn.onRequest || fn[q.method === 'POST' ? 'onRequestPost' : 'onRequestGet'])({ request: fn === map ? get : request, params: { path: p.slice(MAP.length).split('/').filter(Boolean) }, env: { HCC_KV: kv, HA_BASE: 'https://x.ui.nabu.casa' }, waitUntil() {} }).catch(() => new Response('{}', { status: 500 }));
    r.statusCode = a.status; a.headers.forEach((v, k) => { if (!foreign || k !== 'content-length') r.setHeader(k, v); }); let out = Buffer.from(await a.arrayBuffer());
    if (foreign && p === MAP && a.status === 200) out = Buffer.from(out.toString() + foreign); r.end(out); }); });
  await new Promise((s) => srv.listen(0, 'localhost', s)); const url = 'http://localhost:' + srv.address().port + '/';
  const auth = async (body) => (await api['/api/auth'].onRequestPost({ request: new Request('http://x/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), env: { HCC_KV: kv } })).json();
  const browser = await chromium.launch();
  const PHONE = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }, TV = { viewport: { width: 1536, height: 864 } };
  const open = async (o, key) => { const c = await browser.newContext({ ...o, serviceWorkers: 'block' }), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route((x) => x.hostname !== 'localhost', (r) => r.abort());
    await p.addInitScript((k) => { if (window === top) { const t = window.setTimeout; window.setTimeout = (f, ms, ...a) => t(f, ms === 7000 ? 500 : ms === 5000 ? 200 : ms, ...a); if (k && !sessionStorage.t) { sessionStorage.t = 1; for (const n of ['fam_key', 'ha_token', 'ctrl_token']) localStorage.setItem(n, k); } } }, key);   // the wait for the OK goes faster here
    await p.goto(url, { waitUntil: 'load' }); await p.evaluate(() => { window.same = true; }); return p; };
  const guest = (p) => p.evaluate(() => { const g = document.querySelector('.splash-guest'); if (g) g.click(); }), hmap = async (p) => { await p.click('#snav-hmap'); };
  // What somebody sees in the HMAP tab: the house, or words and how many buttons.
  const look = (p) => p.evaluate(() => { const seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', of = (d, box) => ({ text: [...box.querySelectorAll('p')].filter(seen).map((x) => x.textContent).join(' '), buttons: [...box.querySelectorAll('button')].filter(seen).map((x) => x.textContent + (x.getBoundingClientRect().height < 44 ? ', too small to tap' : '')) });
    const s = document.getElementById('hmapSay'); if (seen(s)) return of(document, s);
    try { const w = document.getElementById('hmapFrame').contentWindow, d = w.document; if (d.getElementById('go')) return of(d, d.body); const o = d.getElementById('opening'); if (o) return of(d, o);
      if (w.hccHouse && w.hccHouse.frames > 0 && w.hccPlan) return { house: true }; return { text: 'a dead page', buttons: [] }; } catch (e) { return { text: 'blank', buttons: [] }; } });
  const until = async (p, f, ms) => { const t = clock(); let s; do { s = await look(p); if (f(s)) break; await p.waitForTimeout(200); } while (clock() - t < ms); return s; };
  const house = async (p, n, ms) => { const s = await until(p, (x) => x.house, ms || 30000); must(n, s.house, s); };
  const line = async (p, n, words, button, ms) => { const s = await until(p, (x) => x.buttons && x.buttons.length, ms || 14000); must(n + ': one line, one button ' + button, words.test(s.text) && s.buttons.length === 1 && s.buttons[0] === button, s); };
  const press = (p) => p.evaluate(() => { const b = document.querySelector('#hmapSay button'), s = document.getElementById('hmapSay'); if (s && !s.hidden) return b.click(); const d = document.getElementById('hmapFrame').contentDocument, b2 = d && (d.querySelector('#opening button') || d.getElementById('go')); if (b2) b2.click(); });
  const box = (p) => p.evaluate(() => { const e = document.getElementById('famBox'); return e && e.getClientRects().length ? e.innerText : ''; }), says = (p, re) => p.waitForFunction((x) => { const e = document.getElementById('famBox'); return e && e.getClientRects().length && new RegExp(x).test(e.innerText); }, re.source, { timeout: 9000 }).then(() => true, () => false);
  const digits = (p) => p.evaluate(() => (document.querySelector('#famBox .fam-code') || {}).textContent), shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.waitForTimeout(500); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  const newKey = async (name, inside) => { const s = sha(name), k = 'd.' + await L.deviceNumber(s) + '.' + s; if (inside) await kv.put('family_d_dev_' + k.split('.')[1], JSON.stringify({ name, since: 1, h: sha(k), in: true }), { metadata: { name, since: 1, in: true } }); return k; };
  const fresh = async () => { fault = {}; ahead = 0; asked = []; kv = pretendStore({ auth_hash: 'paused', auth_ha_token: HOUSE, ctrl_token: 'closed-' + 'a'.repeat(64) }); await auth({ action: 'set_pin', key: pc, pin: '4071' }); };
  try {
    for (const [n, o] of [['phone', PHONE], ['TV', TV]]) {
      console.log('1. a new device, ' + n); await fresh(); const first = await open(PHONE, await newKey('first', true)), p = await open(o);
      await guest(p); await hmap(p); await line(p, n + ', not let in', /^Log in to see the house map\.$/, 'LOG IN'); await shot(p, n + '-1-gate'); await press(p);
      must(n + ': LOG IN opens the number pad of the app', await says(p, /Family PIN/), await box(p)); await shot(p, n + '-2-pin');
      await first.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) dismissSplash(); famHome(); }); await says(first, /To add a device/);
      if (n === 'phone') {
        await type(p, '9999'); await says(p, /Waiting for an OK/); await says(first, /wants in/); must('both screens show the same three digits', /^\d{3}$/.test(await digits(p)) && await digits(p) === await digits(first), [await digits(p), await digits(first)]); await shot(p, n + '-3-waiting'); await shot(first, n + '-4-the-other-one');
        await first.click('#famAsks .btn-green'); must('a wrong PIN: it says so and what to do, on the number pad', await says(p, /Wrong PIN\. Type it again\./) && await p.isVisible('#famPad'), await box(p)); await shot(p, n + '-5-wrong-pin');
        await type(p, '4071');
      } else { await type(p, '4071'); await says(first, /wants in/); await first.click('#famAsks .btn-green'); }
      await house(p, n + ': let in, and the 3D house opens by itself'); must(n + ': the login box is closed and the app was not loaded again', !(await box(p)) && await p.evaluate(() => window.same === true && !document.querySelector('#grdModal.show')), await box(p)); await shot(p, n + '-6-house');
      must(n + ': no script errors', !p.errs.length, p.errs); await p.context().close();
      if (n === 'phone') {   // the login was somewhere else in the app while HMAP waited with its button
        const q = await open(PHONE); await guest(q); await hmap(q); await line(q, 'another one waits at HMAP', /Log in/, 'LOG IN'); await q.click('#snav-home'); await q.evaluate(() => famHome()); await says(q, /Family PIN/); await type(q, '4071'); await first.waitForFunction(() => document.querySelector('#famAsks .btn-green'), null, { timeout: 9000 }); await first.click('#famAsks .btn-green'); await says(q, /This device/); await q.evaluate(() => grdClose()); await hmap(q); await house(q, 'it logs in on the first tab instead: HMAP then opens the house, no second LOG IN'); await q.context().close();
      }
      await first.context().close();
    }

    console.log('2. a device that is in'); await fresh(); const key = await newKey('mine', true); let p = await open(PHONE, key); await guest(p);
    ahead = 36e5; await hmap(p); await house(p, 'the app was open for an hour, then HMAP');
    ahead += 36e5; await p.click('#snav-home'); await hmap(p); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(800); { const s = await look(p); must('an hour later, back from the background with the map open: still the house', s.house, s); }
    await p.evaluate(() => document.getElementById('hmapFrame').contentWindow.location.reload()); await house(p, 'the pass ran out and the map is loaded again: a new pass, the house');
    await p.context().clearCookies(); await p.evaluate(() => document.getElementById('hmapFrame').contentWindow.location.reload()); await p.waitForTimeout(300); await house(p, 'the pass is gone from the device: the same');
    await p.context().setOffline(true); await p.evaluate(() => document.getElementById('hmapFrame').contentWindow.location.reload()); await line(p, 'no signal, the map is loaded again', /not answering/, 'TRY AGAIN'); await p.context().setOffline(false); await press(p); await house(p, 'signal is back, TRY AGAIN: the house'); await p.context().close();

    p = await open(PHONE, key); await guest(p); await p.context().setOffline(true); await hmap(p); await line(p, 'no signal at the first tap', /^The house map is not answering\.$/, 'TRY AGAIN'); await shot(p, 'phone-7-no-signal'); await p.context().setOffline(false); await hmap(p); await house(p, 'tapping HMAP again is enough too'); await p.context().close();
    for (const [n, f] of [['the page itself never answers', 'GET ' + MAP], ['the pass never comes', 'POST ' + MAP]]) { p = await open(PHONE, key); await guest(p); fault = { [f]: 'never' }; await hmap(p); await p.waitForTimeout(700); { const s = await look(p); must(n + ': meanwhile it says it is opening', /Opening the house map/.test(s.text), s); } await line(p, n, /not answering/, 'TRY AGAIN'); fault = {}; await press(p); await house(p, n + ', then it does: the house'); await p.context().close(); }
    p = await open(PHONE, key); await guest(p); fault = { ['POST ' + MAP]: 503 }; await hmap(p); await line(p, 'the pass is refused by a fault', /not answering/, 'TRY AGAIN'); fault = {}; await press(p); await house(p, 'then the house'); kv.down = 'all'; await p.evaluate(() => document.getElementById('hmapFrame').contentWindow.location.reload()); await p.waitForTimeout(500); await line(p, 'the store is down while it holds a pass', /not answering/, 'TRY AGAIN'); kv.down = ''; await press(p); await house(p, 'and up again: the house'); await p.context().close();
    p = await open(PHONE, key); await guest(p); await kv.delete('family_d_dev_' + key.split('.')[1]); await hmap(p); await line(p, 'the device was removed', /needs to log in again/, 'LOG IN'); await press(p); must('and LOG IN opens the number pad', await says(p, /Family PIN/), await box(p)); await p.context().close();

    console.log('3. one of the map’s scripts does not come'); await fresh(); await newKey('mine', true);
    for (const [file, f] of [['plan-3d.js', 401], ['plan-live.js', 503], ['plan-data.js', 401], ['plan-app.js', 'app'], ['plan-3d.js', 'never']]) { p = await open(PHONE, key); await guest(p); fault = { ['GET ' + MAP + file]: f }; await hmap(p); await line(p, `${file} ${f === 'app' ? 'is something else' : f === 'never' ? 'never answers' : 'answers ' + f}`, f === 'never' ? /^The house map is taking too long\.$/ : /^A part of the house map did not load\.$/, 'TRY AGAIN', 20000); if (f === 503) await shot(p, 'phone-8-a-part-is-missing'); fault = {}; await press(p); await house(p, 'then it comes, TRY AGAIN: the house'); await p.context().close(); }
    // Cloudflare puts its visitor counter into every page, and a strict Edge or a blocker refuses it: the whole house stood behind "did not load" (2026-12-28).
    console.log('4. a script that is not ours is refused'); await fresh(); await newKey('mine', true);
    foreign = '<script defer src="https://static.cloudflareinsights.com/beacon.min.js"></script>'; p = await open(PHONE, key); await guest(p); let refused = 0; p.on('requestfailed', (q) => { if (/cloudflareinsights/.test(q.url())) refused++; });
    await hmap(p); await house(p, 'the counter is blocked: the house all the same'); await p.waitForTimeout(1500); { const s = await look(p); must('and it stays (the counter really was refused)', s.house && refused > 0, [s, refused]); }
    fault = { ['GET ' + MAP + 'plan-3d.js']: 503 }; await p.evaluate(() => document.getElementById('hmapFrame').contentWindow.location.reload()); await line(p, 'one of ours missing as well: still said', /^A part of the house map did not load\.$/, 'TRY AGAIN'); foreign = ''; await p.context().close();
  } finally { await browser.close(); srv.closeAllConnections(); srv.close(); fs.rmSync(TMP, { recursive: true, force: true }); }
  console.log(`\nmap-every-device-test: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch((e) => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (_) {} console.log('FAIL ' + (e.stack || e)); process.exit(1); });
