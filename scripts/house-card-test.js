#!/usr/bin/env node
// house-card-test.js - the way into the 3D house from the front page, and the line a device leaves about it (2026-12-26).
// It was only behind the HMAP tab, and nobody could see from here what a real phone got.
//   the server   the real functions/api/housesaw.js: a device that is in may write, only the PC may read, nothing but
//                the kind of device, what came up and when is kept
//   the page     one tap on the card opens HMAP in the 3D house, also where the device was left on the blueprint
// Usage: node scripts/house-card-test.js [--root <dir>]
'use strict';
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const ri = process.argv.indexOf('--root'), REPO = path.resolve(ri > 0 ? process.argv[ri + 1] : path.join(__dirname, '..'));
const { ORIGIN, fromDisk, watchLoads } = require('./lib/disk-origin');
const BOX = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
let chromium, box = false;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); box = fs.existsSync(BOX); } catch (e) { ({ chromium } = require('playwright')); }
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (got === undefined ? '' : '  -> ' + JSON.stringify(got).slice(0, 400))); } };

(async () => {
  const file = path.join(REPO, 'functions/api/housesaw.js');
  check('the server can take the line', fs.existsSync(file));
  if (fs.existsSync(file)) {
    const mod = await import(pathToFileURL(file).href), login = await import(pathToFileURL(path.join(REPO, 'functions/api/_login.js')).href);
    const key = async (s) => { const h = s.repeat(32); return ['d.' + await login.deviceNumber(h) + '.' + h, await login.deviceNumber(h)]; };
    const [inKey, inNo] = await key('ab'), [askKey] = await key('cd'), [pcKey] = await key('ef'), pcHash = login.PC.hash; login.PC.hash = await login.sha256(pcKey);
    const m = { ['family_d_dev_' + inNo]: JSON.stringify({ in: true, name: 'phone' }) }, puts = [];
    const kv = { async get(k) { return k in m ? m[k] : null; }, async put(k, v, o) { puts.push([k, v, o]); }, async list({ prefix }) { return { keys: puts.filter((p) => p[0].startsWith(prefix)).map((p) => ({ name: p[0], metadata: p[2].metadata })) }; } };
    const go = (f, k, body) => mod[f]({ env: { MOWER_KV: kv }, request: new Request('https://site.test/api/housesaw', { method: body === undefined ? 'GET' : 'POST', headers: k ? { 'X-HCC-Ctrl': k } : {}, body }) });
    const good = JSON.stringify({ saw: 'house', on: 'iphone', name: 'x', temp: 70 });
    for (const [who, k] of [['nobody', ''], ['a device that only asks', askKey], ['a made-up key', 'x'.repeat(40)]]) check(who + ' may not write', (await go('onRequestPost', k, good)).status === 401 && !puts.length);
    for (const b of ['', '{', '{"saw":"house"}', '{"saw":"<b>","on":"iphone"}', '{"saw":"house","on":"Jane"}']) check('refused: ' + (b || 'nothing'), (await go('onRequestPost', inKey, b)).status === 400 && !puts.length);
    check('a device that is in may', (await go('onRequestPost', inKey, good)).status === 200 && puts.length === 1);
    check('only the kind of device, what came up and when is kept', puts[0] && puts[0][1] === '' && Object.keys(puts[0][2].metadata).sort().join() === 'at,on,saw', puts[0]);
    check('the family cannot read the list, the PC can', (await go('onRequestGet', inKey)).status === 401 && (await (await go('onRequestGet', pcKey)).json()).seen[0].saw === 'house');
    login.PC.hash = pcHash;
  }

  const browser = await chromium.launch(Object.assign({ args: ['--no-sandbox'] }, box ? { executablePath: BOX } : {}));
  const FAKE = '<!DOCTYPE html><body class="blueprint"><script>window.PLAN={};var v=localStorage.getItem("hccPlanView");document.body.classList.toggle("house3d",v!=="blueprint");window.hccHouse={view:function(x){document.body.classList.toggle("house3d",x==="house")}}</script></body>';
  for (const [dev, width, height] of [['short iPhone', 390, 664], ['iPad', 820, 1180], ['TV', 1536, 864]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' }), page = await ctx.newPage(), errors = [], said = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => { if (window === window.top) { localStorage.setItem('ctrl_token', 'test-family-token-0123456789'); localStorage.setItem('hccPlanView', 'blueprint'); } });
    await page.route('**/*', async (rt) => {
      const q = rt.request(), u = new URL(q.url()); if (u.origin !== ORIGIN) return rt.abort();
      if (u.pathname.startsWith('/docs/house-plan/')) return rt.fulfill({ status: 200, contentType: 'text/html', body: FAKE });
      if (u.pathname === '/api/housesaw') { said.push(q.postData()); return rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
      if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      return rt.fulfill(fromDisk(REPO, u.pathname));
    });
    await watchLoads(page, errors); await page.goto(ORIGIN + '/'); await page.waitForTimeout(700);
    await page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; if (typeof houseSaw === 'function') houseSaw.wait = 300; });
    const card = page.locator('.h3-card'), has = await card.count() === 1; check(`${dev}: the front page has a way into the 3D house`, has);
    if (has) {
      const b = await card.boundingBox(); check(`${dev}: it is wide and easy to hit`, b.width >= Math.min(width, 1400) * .85 && b.height >= 150 && b.height <= 345, b);
      const see = () => page.evaluate(() => { const f = document.getElementById('hmapFrame'); return { on: document.getElementById('section-hmap').classList.contains('active'), tab: document.getElementById('snav-hmap').className, in3d: !!(f.contentDocument && f.contentDocument.body.classList.contains('house3d')) }; });
      await card.click(); await page.waitForTimeout(900); const one = await see(); check(`${dev}: one tap, and the 3D house is there, though this device was left on the blueprint`, one.on && one.in3d, one);
      check(`${dev}: it said so, once`, said.length === 1 && JSON.parse(said[0]).saw === 'house' && JSON.parse(said[0]).on === 'iphone', said);
      await page.evaluate(() => { document.getElementById('hmapFrame').contentWindow.hccHouse.view('blueprint'); hccSection('home', document.getElementById('snav-home')); }); await page.waitForTimeout(300);
      await card.click(); await page.waitForTimeout(900); check(`${dev}: and again after the blueprint`, (await see()).in3d); check(`${dev}: the same thing is not said twice a day`, said.length === 1, said);
    }
    check(`${dev}: no page errors`, !errors.length, errors); await ctx.close();
  }
  await browser.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail || !pass ? 1 : 0;
})().catch((e) => { console.error(e); process.exitCode = 1; });
