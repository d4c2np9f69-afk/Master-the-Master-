#!/usr/bin/env node
// own-photos-test.js - the family's own pictures: only after the login, never in the way (2026-12-26).
//   the server   the real functions/api/photos.js: refused without a login, one answer for "none" and "not yours"
//   the page     signed out nothing is asked for and no gap shows; signed in each picture sits in its spot, a short
//                column is filled without the page getting longer, and logging out takes them off the device
// The pictures here are a yard photo that is public already. Usage: node scripts/own-photos-test.js [--root <dir>] [--shots <dir>]
'use strict';
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const REPO = path.resolve(arg('--root') || path.join(__dirname, '..')), SHOTS = arg('--shots');
const { ORIGIN, fromDisk, watchLoads } = require('./lib/disk-origin'), pretend = require('./pretend-store.js');
const BOX = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
let chromium, box = false;
try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); box = fs.existsSync(BOX); } catch (e) { ({ chromium } = require('playwright')); }
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (got === undefined ? '' : '  -> ' + JSON.stringify(got).slice(0, 400))); } };
const KEY = 'test-family-token-0123456789', JPG = fs.readFileSync(path.join(REPO, 'images/zones/zone-1.jpg'));
const SPOTS = ['studio', 'studio-side', 'inventory', 'yard', 'front', 'front-low', 'weather', 'house'];
const buf = JPG.buffer.slice(JPG.byteOffset, JPG.byteOffset + JPG.length);
function store(spots) {
  const m = { ctrl_token: KEY, photos: JSON.stringify(Object.fromEntries(spots.map((s) => [s, { v: 1, w: 1600, h: 1067, alt: 'Test picture' }]))) };
  spots.forEach((s) => { m['photo:' + s] = buf; });
  const kv = { m, down: false, asked: [], async get(k) { if (kv.down) throw new Error('down'); kv.asked.push(k); return k in m ? m[k] : null; }, async put() { throw new Error('a read must not write'); } };
  return kv;
}

(async () => {
  const mod = await import(pathToFileURL(path.join(REPO, 'functions/api/photos.js')).href);
  const ask = (kv, q = '', key) => mod.onRequestGet({ env: { MOWER_KV: kv }, request: new Request('https://site.test/api/photos' + q, { headers: key ? { 'X-HCC-Ctrl': key } : {} }) });

  console.log('\n-- the server --');
  const kv = store(['studio', 'yard']);
  for (const [who, key] of [['nobody', ''], ['a wrong key', 'x'.repeat(28)]]) for (const q of ['', '?n=studio', '?n=garage', '?n=../ctrl_token']) {
    kv.asked = []; const r = await ask(kv, q, key), t = await r.text();
    check(`${who}, "${q}": refused, and says nothing about pictures`, r.status === 401 && t === '{"error":"family login required"}' && !kv.asked.some((k) => /^photo/.test(k)), [r.status, t.slice(0, 80), kv.asked]);
  }
  check('a key in the address does not count', (await ask(kv, '?n=studio&key=' + KEY)).status === 401);
  const list = await (await ask(kv, '', KEY)).json();
  check('the family gets the list of what there is', list.ok && Object.keys(list.photos).join() === 'studio,yard', list);
  const one = await ask(kv, '?n=studio', KEY);
  check('and the picture, byte for byte, never kept by anything in between', one.status === 200 && one.headers.get('content-type') === 'image/jpeg' && one.headers.get('cache-control') === 'no-store' && Buffer.from(await one.arrayBuffer()).equals(JPG), one.status);
  for (const q of ['?n=garage', '?n=', '?n=ctrl_token', '?n=__proto__', '?n=constructor', '?n=Studio', '?n=studio%2F..']) { const r = await ask(kv, q, KEY); check(`"${q}" is no picture`, r.status === 404, r.status); }
  const none = store([]); delete none.m.photos; check('no pictures yet is a clean answer', (await (await ask(none, '', KEY)).text()) === '{"ok":true,"photos":{}}');
  none.m.photos = '{oops'; check('a broken list too', (await (await ask(none, '', KEY)).text()) === '{"ok":true,"photos":{}}');
  kv.down = true; check('a silent store is 503, not "log in"', (await ask(kv, '', KEY)).status === 503);
  // putting one in: the key of the PC and no other
  const login = await import(pathToFileURL(path.join(REPO, 'functions/api/_login.js')).href), secret = 'ab'.repeat(32), pcKey = 'd.' + await login.deviceNumber(secret) + '.' + secret;
  const pcHash = login.PC.hash, box2 = store([]); box2.put = async (k, v) => { box2.m[k] = v; };
  const jpeg = (...parts) => Buffer.concat([Buffer.from([0xFF, 0xD8]), ...parts.map(([m, s]) => Buffer.concat([Buffer.from([0xFF, m, 0, s.length + 2]), Buffer.from(s)])), Buffer.from([0xFF, 0xDA, 0, 2, 1, 2, 3])]);
  const CLEAN = jpeg([0xE0, 'JFIF'], [0xDB, 'q']), put = (key, q, body) => mod.onRequestPost({ env: { MOWER_KV: box2 }, request: new Request('https://site.test/api/photos' + q, { method: 'POST', headers: { 'X-HCC-Ctrl': key }, body }) });
  const SIZE = '&w=3&h=2&alt=Bench', before = JSON.stringify(Object.keys(box2.m));
  check('the family key may look, not put', (await put(KEY, '?n=studio' + SIZE, CLEAN)).status === 401);
  check('a key that only looks like the PC is refused', (await put(pcKey, '?n=studio' + SIZE, CLEAN)).status === 401 && JSON.stringify(Object.keys(box2.m)) === before);
  login.PC.hash = await login.sha256(pcKey);
  for (const [what, body] of [['a place in it (Exif)', jpeg([0xE1, 'Exif'], [0xDB, 'q'])], ['a caption in it (IPTC)', jpeg([0xED, 'Photoshop'])], ['a comment in it', jpeg([0xFE, 'here'])], ['no picture at all', Buffer.from('<b>no</b>')]])
    check(`a file with ${what} is refused, even from the PC`, (await put(pcKey, '?n=studio' + SIZE, body)).status === 400 && !('photo:studio' in box2.m));
  check('a spot with a crooked name is refused', (await put(pcKey, '?n=../ctrl_token' + SIZE, CLEAN)).status === 400);
  const in1 = await put(pcKey, '?n=studio' + SIZE, CLEAN), back = await ask(box2, '?n=studio', KEY);
  check('a clean one goes in and comes back the same', in1.status === 200 && back.status === 200 && Buffer.from(await back.arrayBuffer()).equals(CLEAN), in1.status);
  check('and it can be taken off the page', (await put(pcKey, '?n=studio&off=1')).status === 200 && (await ask(box2, '?n=studio', KEY)).status === 404);
  login.PC.hash = pcHash;

  console.log('\n-- the page --');
  const html = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
  check('every spot is on the page once', SPOTS.every((s) => html.split('data-pic="' + s + '"').length === 2));
  const browser = await chromium.launch(Object.assign({ args: ['--no-sandbox'] }, box ? { executablePath: BOX } : {}));
  async function open(width, height, { key = '', spots = SPOTS, broken = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [], hits = [], db = store(spots);
    page.on('pageerror', (e) => errors.push(e.message));
    if (key) await page.addInitScript((t) => { if (window === window.top && !sessionStorage.once) { sessionStorage.once = 1; localStorage.setItem('ctrl_token', t); } }, key);
    await page.route('**/*', async (rt) => {
      const q = rt.request(), u = new URL(q.url());
      if (u.origin !== ORIGIN) return rt.abort();
      if (!u.pathname.startsWith('/api/')) return rt.fulfill(fromDisk(REPO, u.pathname));
      if (u.pathname !== '/api/photos') return rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      hits.push(u.search);
      if (broken && u.search) return rt.fulfill({ status: 200, contentType: 'image/jpeg', body: 'not a picture' });
      const r = await ask(db, u.search, q.headers()['x-hcc-ctrl']);
      return rt.fulfill({ status: r.status, contentType: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) });
    });
    await watchLoads(page, errors); await page.goto(ORIGIN + '/'); await page.waitForTimeout(700);
    await page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
    // Two cards wait for the house, which is silent here: the columns are measured with them, as on a real day.
    const tab = async (id) => { await page.evaluate((i) => hccSection(i, null), id); await page.waitForTimeout(900);
      return page.evaluate((i) => { const s = document.getElementById('section-' + i), T = s.getBoundingClientRect();
        return { tall: Math.round(T.height), wide: Math.round(T.width), pics: Object.fromEntries([...s.querySelectorAll('[data-pic]')].map((f) => { const r = f.getBoundingClientRect(), im = f.querySelector('img'), cs = getComputedStyle(f);
          return [f.dataset.pic, { seen: cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 0, w: Math.round(r.width), h: Math.round(r.height), drawn: !!(im && im.complete && im.naturalWidth > 0), box: cs.display !== 'none' && r.height > 0 }]; })) }; }, id); };
    return { page, ctx, errors, hits, tab };
  }
  const TABS = ['home', 'studio', 'inv', 'yard', 'weather'];
  for (const [dev, w, h] of [['phone', 390, 844], ['iPad', 820, 1180], ['kitchen iPad', 1024, 768], ['TV', 1536, 864]]) {
    const out = await open(w, h), base = {}; for (const t of TABS) base[t] = await out.tab(t);
    check(`${dev}, signed out: nothing asked for, no empty frame`, out.hits.length === 0 && TABS.every((t) => Object.values(base[t].pics).every((p) => !p.box)), [out.hits, base]);
    const bare = await open(w, h, { key: KEY, spots: [] }), flat = {}; for (const t of TABS) flat[t] = await bare.tab(t);
    check(`${dev}, no pictures yet: the pages are as they were`, TABS.every((t) => Object.values(flat[t].pics).every((p) => !p.box)) && bare.hits.every((q) => !q), bare.hits);
    const me = await open(w, h, { key: KEY }), got = {};
    for (const t of TABS) { got[t] = await me.tab(t); if (SHOTS) await me.page.screenshot({ path: path.join(SHOTS, `own-${dev.replace(' ', '-')}-${t}.png`), fullPage: true }); }
    const all = Object.assign({}, ...TABS.map((t) => got[t].pics)); console.log('       ' + Object.entries(all).map(([k, p]) => `${k} ${p.seen ? p.w + 'x' + p.h : '-'}`).join(', '));
    check(`${dev}: Studio and Inventory have a picture on top`, ['studio', 'inventory'].every((k) => all[k].seen && all[k].drawn && all[k].h >= 200 && all[k].h <= 460), all);
    check(`${dev}: a picture on top is as wide as its page`, ['studio', 'inventory'].every((k) => all[k].w >= got.home.wide * .9), [all.studio, got.home.wide]);
    check(`${dev}: a picture that shows is drawn and is no stripe`, Object.values(all).every((p) => !p.seen || (p.drawn && p.h >= 110 && p.h <= 480)), all);
    check(`${dev}: one that does not show is not downloaded`, me.hits.filter(Boolean).length === Object.values(all).filter((p) => p.seen).length, me.hits);
    // The pictures in the columns may not cost a line of length; the two on top cost their own height and a gap.
    const cost = { home: 0, yard: 0, weather: 0, studio: all.studio.h + 16, inv: all.inventory.h + 16 };
    check(`${dev}: no page is longer than its picture on top`, TABS.every((t) => Math.abs(got[t].tall - flat[t].tall - cost[t]) <= 2), TABS.map((t) => [t, flat[t].tall, got[t].tall, cost[t]]));
    if (dev === 'phone') check('phone: the two on top and the way into the house', Object.entries(all).every(([k, p]) => p.seen === ['studio', 'inventory', 'house'].includes(k)), all);
    else check(`${dev}: at least one short column is filled`, ['studio-side', 'yard', 'front', 'front-low', 'weather'].some((k) => all[k].seen), all);
    check(`${dev}: no page errors`, ![...out.errors, ...bare.errors, ...me.errors].length, [...out.errors, ...bare.errors, ...me.errors]);
    if (dev === 'iPad') {
      await me.page.evaluate(() => { localStorage.removeItem('ctrl_token'); }); const off = await me.tab('studio');
      check('logged out: the pictures leave the page and the device', Object.values(off.pics).every((p) => !p.box && !p.drawn) && await me.page.evaluate(() => !localStorage.getItem('own_pics')), off);
      const bad = await open(w, h, { key: KEY, broken: true }), b = await bad.tab('studio');
      check('a picture that will not open leaves no broken frame', Object.values(b.pics).every((p) => !p.seen), b); await bad.ctx.close();
    }
    for (const x of [out, bare, me]) await x.ctx.close();
  }
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail || !pass ? 1 : 0;
})().catch((e) => { console.error(e); process.exitCode = 1; });
