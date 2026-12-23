#!/usr/bin/env node
// A device whose key the house refuses must say so and offer the login box. Until 2026-12-23 it said OFFLINE for good.
// One wrong 401 must not sign a device out: the camera list throws the key away on the first one.
// Usage: node scripts/signed-out-test.js [index.html]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const HTML = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
let bad = 0; const must = (n, ok, saw) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   saw: ' + JSON.stringify(saw))); };
(async () => {
  let house = () => 200, asked = 0;
  const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x');
    if (u.pathname === '/') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end(fs.readFileSync(HTML)); }
    r.setHeader('Content-Type', 'application/json');
    if (u.pathname === '/api/ha') { const hp = u.searchParams.get('path'); asked++; const s = house(hp); r.statusCode = s;
      return r.end(s !== 200 ? '{"message":"no"}' : hp === '/api/states' ? '[]' : hp === '/api/' ? '{"message":"API running."}' : '{}'); }
    if (u.pathname === '/api/auth') { r.statusCode = auth ? 200 : 401; return r.end(JSON.stringify(auth || { error: 'wrong' })); }
    r.statusCode = 404; r.end('{}'); });
  let auth = null;
  await new Promise((s) => srv.listen(0, '127.0.0.1', s)); const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch();
  const open = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }), p = await c.newPage();
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await p.addInitScript(() => { if (!sessionStorage.t) { sessionStorage.t = '1'; localStorage.setItem('ha_token', 'old-key'); localStorage.setItem('ctrl_token', 'old-ctrl'); } });
    await p.goto(url, { waitUntil: 'load' }); return p; };
  const look = (p) => p.evaluate(() => { const e = document.getElementById('signedOutNote'), q = e && e.getBoundingClientRect(), s = document.getElementById('splashPass');
    return { note: !!(q && q.height > 0 && q.top >= 0 && q.bottom <= innerHeight), text: e ? e.textContent : '', key: localStorage.getItem('ha_token'), ctrl: localStorage.getItem('ctrl_token'), login: !!(s && s.getBoundingClientRect().height) }; });
  for (const [n, w, h] of [['phone', 390, 844], ['TV', 1536, 864]]) {
    house = () => 401; let p = await open(w, h); await p.waitForTimeout(7500); let r = await look(p);
    must(n + ': key refused twice, the notice is on the first screen', r.note && /no longer accepts/.test(r.text), r);
    if (r.note) { await Promise.all([p.waitForNavigation(), p.click('#signedOutNote button')]); r = await look(p);
      must(n + ': LOG IN AGAIN opens the login box and clears the old keys', r.login && !r.key && !r.ctrl, r); }
    await p.context().close();
  }
  let first = true; house = (hp) => (hp === '/api/states' && first ? ((first = false), 401) : 200);
  let p = await open(390, 844); await p.waitForTimeout(7500); let r = await look(p);
  must('one wrong 401: still signed in, no notice', !r.note && r.key === 'old-key', r); await p.context().close();
  house = (hp) => (hp === '/api/states' ? 401 : 502); p = await open(390, 844); await p.waitForTimeout(7500); r = await look(p);
  must('a 401, then no answer: the key is kept', !r.note && r.key === 'old-key', r); await p.context().close();
  house = () => 502; p = await open(390, 844); await p.waitForTimeout(7500); r = await look(p);
  must('house offline: no notice, still signed in', !r.note && r.key === 'old-key', r); await p.context().close();
  house = () => 401; p = await open(390, 844); await p.waitForTimeout(7500); house = () => 200;
  await p.evaluate(() => { localStorage.setItem('ha_token', 'new-key'); checkBeehive(false); }); await p.waitForTimeout(1200); r = await look(p);
  must('the house accepts the key again: the notice goes away', !r.note, r);
  // A device from before 2026-09-15: a house key that works, no control key. It has to be asked, and lose nothing by it.
  for (const [n, w, h] of [['phone', 390, 844], ['iPad', 820, 1180], ['TV', 1536, 864]]) {
    house = () => 200; auth = null; p = await open(w, h); await p.evaluate(() => localStorage.removeItem('ctrl_token')); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500); r = await look(p);
    must(n + ', no control key: asked to log in once more', r.note && /Log in once more/.test(r.text) && !r.login, r);
    if (!r.note) { await p.context().close(); continue; }
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + n + '.png' });
    await Promise.all([p.waitForNavigation(), p.click('#signedOutNote button')]); r = await look(p);
    must(n + ', no control key: the login box opens and the house key is still there', r.login && r.key === 'old-key', r);
    await p.fill('#splashPass', 'x'); await p.click('#splashLoginBox .splash-enter'); await p.waitForTimeout(700); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500); r = await look(p);
    must(n + ', no control key: after a wrong password everything is as it was', r.key === 'old-key' && r.note && !r.login, r);
    auth = { ok: true, ha_token: 'new-key', ctrl_token: 'new-ctrl' };
    await Promise.all([p.waitForNavigation(), p.click('#signedOutNote button')]); await p.fill('#splashPass', 'x'); await p.click('#splashLoginBox .splash-enter'); await p.waitForTimeout(2600); r = await look(p);
    must(n + ', logged in: both keys, no notice, no login box', r.key === 'new-key' && r.ctrl === 'new-ctrl' && !r.note && !r.login, r);
    await p.context().close();
  }
  // The house is offline at the moment of the login: the login itself was good, so the notice must not stay.
  house = () => 502; auth = { ok: true, ha_token: 'new-key', ctrl_token: 'new-ctrl' }; p = await open(390, 844);
  await p.evaluate(() => { localStorage.removeItem('ctrl_token'); sessionStorage.setItem('hcc_relogin', '1'); }); await p.reload({ waitUntil: 'load' });
  await p.fill('#splashPass', 'x'); await p.click('#splashLoginBox .splash-enter'); await p.waitForTimeout(2600); r = await look(p);
  must('logged in while the house is offline: no notice', r.ctrl === 'new-ctrl' && !r.note && !r.login, r); await p.context().close();
  await b.close(); srv.close(); console.log(bad ? '\nsigned-out-test: ' + bad + ' FAILED' : '\nsigned-out-test: all pass'); process.exit(bad ? 1 : 0);
})();
