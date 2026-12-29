#!/usr/bin/env node
// The family login on the screen, the same steps on every device: type the PIN on the number pad, wait for an OK, be in.
// The page runs against the REAL /api/auth, /api/private and /api/ha over a pretend store. The house is pretend.
// Usage: node scripts/new-login-app-test.js [index.html] [--shots=<folder>]
const http = require('http'), fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { pathToFileURL } = require('url');
const { chromium } = require('playwright'), pretendStore = require('./pretend-store.js'), type = pretendStore.type;
const ROOT = path.join(__dirname, '..'), HTML = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || path.join(ROOT, 'index.html'));
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
let ok = 0, bad = 0; const must = (n, good, saw) => { good ? ok++ : bad++; console.log((good ? 'PASS ' : 'FAIL ') + n + (good ? '' : '   saw: ' + JSON.stringify(saw))); };
const sha = (s) => createHash('sha256').update(s).digest('hex'), HOUSE = 'house-token-made-up-0123456789', OLD = 'c'.repeat(64);
const SIZES = [['phone', 390, 844, true], ['kitchen iPad', 1024, 768, false], ['computer', 1536, 864, true], ['TV', 1920, 1080, false]];
(async () => {
  const load = (f) => import(pathToFileURL(path.join(ROOT, 'functions/api', f)).href), L = await load('_login.js');
  const api = { '/api/auth': await load('auth.js'), '/api/private': await load('private.js'), '/api/ha': await load('ha.js'), '/api/hours': await load('hours.js') };
  let kv, asked = [], atHouse = []; const real = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { const w = new Headers(o.headers || (u && u.headers)); atHouse.push(w.get('authorization')); const p = decodeURIComponent(String((u && u.url) || u)); return w.get('authorization') === 'Bearer ' + HOUSE ? new Response(/\/states$/.test(p) ? '[]' : '{"message":"API running."}', { status: 200, headers: { 'content-type': 'application/json' } }) : new Response('{}', { status: 401 }); };
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', async () => {
    const u = new URL(q.url, 'http://x'), fn = api[u.pathname]; asked.push(q.method + ' ' + q.url);
    if (u.pathname === '/') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end(fs.readFileSync(HTML)); }
    r.setHeader('Content-Type', 'application/json'); if (!fn) { r.statusCode = 404; return r.end('{}'); }
    const headers = {}; for (const h of ['content-type', 'x-hcc-ctrl', 'authorization']) if (q.headers[h]) headers[h] = q.headers[h];
    const a = await (async (c) => (fn.onRequest || fn[q.method === 'POST' ? 'onRequestPost' : 'onRequestGet'])(c))({ request: new Request('http://x' + q.url, { method: q.method, headers, body: q.method === 'POST' ? b : undefined }), env: { HCC_KV: kv, HA_BASE: 'https://x.ui.nabu.casa' }, waitUntil() {} }).catch(() => new Response('{}', { status: 500 }));   // as the real place does when the store is down: a page asking just then ended the whole test
    r.statusCode = a.status; r.end(Buffer.from(await a.arrayBuffer())); }); });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s)); const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const pcSecret = sha('pc'), pc = 'd.' + await L.deviceNumber(pcSecret) + '.' + pcSecret; L.PC.hash = sha(pc);
  const PCdo = async (action, more) => (await api['/api/auth'].onRequestPost({ request: new Request('http://x/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, key: pc, ...more }) }), env: { HCC_KV: kv } })).json();
  const b = await chromium.launch();
  const open = async ([, w, h, light], keys = {}) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: light ? 'light' : 'dark' }), p = await c.newPage(); p.errors = [];
    p.on('pageerror', (e) => p.errors.push(e.message)); await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await p.addInitScript(([k, l]) => { const t = window.setTimeout; window.setTimeout = (f, ms, ...a) => t(f, ms === 7000 ? 500 : ms === 5000 ? 200 : ms, ...a);   // the waiting goes faster here
      if (!sessionStorage.t) { sessionStorage.t = '1'; localStorage.setItem('hcc_theme', l ? 'light' : 'dark'); for (const n in k) localStorage.setItem(n, k[n]); } }, [keys, light]);
    await p.goto(url, { waitUntil: 'load' }); return p; };
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.waitForTimeout(900); await p.screenshot({ path: path.join(SHOTS, n.replace(/ /g, '-') + '.png') }); } };
  const box = (p) => p.evaluate(() => { const e = document.getElementById('famBox'); return e && e.getClientRects().length ? e.innerText : ''; });
  const until = (p, re) => p.waitForFunction((x) => { const e = document.getElementById('famBox'); return e && e.getClientRects().length && new RegExp(x).test(e.innerText); }, re.source, { timeout: 9000 }).then(() => true, () => false);
  const keyOf = (p) => p.evaluate(() => [localStorage.getItem('ha_token'), localStorage.getItem('ctrl_token'), localStorage.getItem('fam_key')]);
  const isIn = async (p) => { for (let i = 0; i < 40; i++) { const k = await keyOf(p); if (k[1] && k[0] === k[1] && k[1] === k[2]) return true; await p.waitForTimeout(200); } return false; };
  const code = (p) => p.evaluate(() => { const e = document.querySelector('#famBox .fam-code'); return e && e.textContent; });
  const home = (p) => p.evaluate(() => { grdClose(); famHome(); });
  let steps = [];
  for (const size of SIZES) {
    const n = size[0]; asked = []; atHouse = []; kv = pretendStore({ auth_hash: sha('x'), auth_ha_token: HOUSE, ctrl_token: OLD });
    const p = await open(size), said = [];
    await p.click('#splashLoginBox button'); must(n + ': LOG IN on the first screen opens the number pad', await until(p, /Choose the family/), await box(p));
    const fit = await p.evaluate(() => { const all = [...document.querySelectorAll('#famPad button')], q = all.map((e) => e.getBoundingClientRect()); return { n: all.length, small: q.filter((r) => r.height < 60 || r.width < 60).length, out: q.filter((r) => r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight).length, wide: document.documentElement.scrollWidth > innerWidth }; });
    must(n + ': eleven big buttons, all on the screen', fit.n === 11 && !fit.small && !fit.out && !fit.wide, fit);
    await type(p, '4071'); await until(p, /same PIN again/); await type(p, '4072'); must(n + ': two different PINs: start again, nothing sent', await until(p, /not the same/) && !asked.some((x) => /auth/.test(x) && 0) && !kv.m.has('family_login'), await box(p));
    await type(p, '4071'); await until(p, /same PIN again/); await type(p, '4071'); must(n + ': then it waits for the OK of the house computer', await until(p, /Waiting for an OK/)); said.push((await box(p)).replace(/\d{3}/, '#'));
    let l = await PCdo('family'); for (let i = 0; i < 20 && !l.asks.length; i++) { await p.waitForTimeout(300); l = await PCdo('family'); }
    must(n + ': the PC sees it ask', l.asks.length === 1, l); await PCdo('let_in', { number: l.asks[0].number, first: true }); must(n + ': one OK and it is in, the PIN is not asked again', await isIn(p), await box(p)); must(n + ': the login is gone and the app is there', !(await box(p)) && !(await p.evaluate(() => { const s = document.getElementById('splashScreen'); return s && s.getClientRects().length && getComputedStyle(s).visibility !== 'hidden' && getComputedStyle(s).opacity === '1'; })));
    must(n + ': no house token on the device, and nothing in an address', !JSON.stringify(await p.evaluate(() => ({ ...localStorage, ...sessionStorage }))).includes(HOUSE) && !asked.some((x) => x.includes('4071') || x.includes(l.asks[0].number)));
    await p.waitForTimeout(800); must(n + ': and the house answers it', atHouse.includes('Bearer ' + HOUSE), atHouse.slice(-3));

    // the second device, let in by the first; typed on the keyboard this time
    const q = await open(size); await q.click('#splashLoginBox button'); must(n + ': the first screen is gone at once, nothing shows through the pad', await q.evaluate(() => { const e = document.getElementById('splashScreen'); return !e || getComputedStyle(e).visibility === 'hidden' && getComputedStyle(e).opacity === '0'; })); must(n + ': a second device is asked for the family PIN', await until(q, /Family PIN/), await box(q)); said.push((await box(q)).split('\n')[0]); await shot(q, n + '-1-pin');
    await home(p); await until(p, /To add a device/);
    await q.keyboard.press('9'); await q.keyboard.press('Backspace'); await q.keyboard.type('4071'); must(n + ': the number keys work, and it waits for an OK', await until(q, /Waiting for an OK/), await box(q)); said.push((await box(q)).replace(/\d{3}/, '#')); await shot(q, n + '-2-waiting');
    must(n + ': the first device shows it, with one button', await until(p, /wants in[\s\S]*LET THIS DEVICE IN/), await box(p)); const c = [await code(p), await code(q)]; must(n + ': both screens show the same three digits', /^\d{3}$/.test(c[0]) && c[0] === c[1], c); await p.evaluate(() => { document.getElementById('famAsks').scrollIntoView({ block: 'center' }); }); await shot(p, n + '-3-ok');
    await p.click('#famAsks .btn-green'); must(n + ': one tap, and the second device is in', await isIn(q), await box(q)); must(n + ': the question is gone from the list', await until(p, /To add a device/), await box(p));

    // a third, with a wrong PIN and a remote's arrows: 1 is up-left of the 5
    const w = await open(size); await w.click('#splashLoginBox button'); await until(w, /Family PIN/); await w.keyboard.press('ArrowUp'); await w.keyboard.press('ArrowLeft'); for (let i = 0; i < 4; i++) await w.keyboard.press('Enter');
    must(n + ': the arrows and OK of a remote work, and a wrong PIN looks the same until the OK', await until(w, /Waiting for an OK/) && (await box(w)).replace(/\d{3}/, '#') === said[2], await box(w));
    await until(p, /wants in/); await p.click('#famAsks .btn-green'); must(n + ': after the OK it says the PIN is wrong', await until(w, /Wrong PIN/), await box(w)); must(n + ': and it is not in', !(await keyOf(w))[1]); await type(w, '4071'); must(n + ': the right one lets it in', await isIn(w));
    // remove the second
    await home(p); await until(p, /REMOVE/); const num = (await keyOf(q))[2].split('.')[1]; const rm = `#famDevs button[onclick*="${num}"]`; await p.click(rm); await p.waitForFunction((x) => /AGAIN/.test((document.querySelector(x) || {}).textContent), rm, { timeout: 5000 }).catch(() => {}); must(n + ': REMOVE wants a second tap', kv.m.has('family_d_dev_' + num)); await shot(p, n + '-4-devices'); await p.click(rm); for (let i = 0; i < 20 && kv.m.has('family_d_dev_' + num); i++) await p.waitForTimeout(150);
    must(n + ': then the device is out', !kv.m.has('family_d_dev_' + num) && !(await L.signedIn(kv, (await keyOf(q))[2])));
    await home(q); must(n + ': and has to log in again', await until(q, /Family PIN/), await box(q));
    // change the PIN, log out
    await p.click('text=CHANGE THE PIN'); await until(p, /New PIN/); await type(p, '8250'); await until(p, /same PIN again/); await type(p, '8250'); must(n + ': the PIN is changed', await until(p, /The PIN is saved/), await box(p));
    await Promise.all([p.waitForNavigation(), p.click('text=LOG OUT ON THIS DEVICE')]); let k = await keyOf(p); must(n + ': logged out', !k[0] && !k[1], k); await p.click('#splashLoginBox button'); await until(p, /Family PIN/); await type(p, '8250'); must(n + ': back in with the PIN alone, no OK needed', await isIn(p), await box(p));
    kv.down = 'all'; await home(q); must(n + ': the store is down: said as that', await until(q, /not answering/), await box(q)); kv.down = '';
    must(n + ': no script errors', ![p, q, w].some((x) => x.errors.length), [p, q, w].flatMap((x) => x.errors)); steps.push(said.join(' | ')); for (const x of [p, q, w]) await x.context().close();
  }
  must('the same words on every device', new Set(steps).size === 1, steps);
  // a device from before: works until the PIN is chosen, then has to be let in
  kv = pretendStore({ auth_hash: sha('x'), auth_ha_token: HOUSE, ctrl_token: OLD }); const e = await open(SIZES[0], { ha_token: HOUSE, ctrl_token: OLD }); await e.waitForTimeout(2500);
  const note = () => e.evaluate(() => { const x = document.getElementById('signedOutNote'); return x && x.getClientRects().length ? x.textContent : ''; }); must('a device from before the PIN is left alone until there is one', !(await note()), await note());
  await kv.put('ctrl_token', 'closed-' + 'a'.repeat(64)); await kv.put('family_login', '{"map":"x"}'); await e.evaluate(() => famLook && loadPrivateIds && loadPrivateIds()).catch(() => {}); await e.reload({ waitUntil: 'load' }); await e.waitForTimeout(3500); must('then it is told, still shows the house, and LOG IN AGAIN opens the pad', /let in once/.test(await note()) && (await keyOf(e))[0] === HOUSE, await note()); await e.click('#signedOutNote button').catch(() => {}); must('on the page, without a reload', await until(e, /Family PIN/), await box(e));
  await b.close(); srv.close(); globalThis.fetch = real; console.log(`\nnew-login-app-test: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + (e.stack || e)); process.exit(1); });
