#!/usr/bin/env node
// Each device downloads one splash picture, the one it shows. Until 2026-12-23 both were <img> tags with one
// hidden, and a hidden <img> is still downloaded: 663 KB before the login box on every phone.
// Usage: node scripts/splash-picture-test.js [folder with index.html]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const DIR = path.resolve(process.argv[2] || path.join(__dirname, '..')), IMG = path.join(__dirname, '..', 'images');
let bad = 0; const must = (n, ok, saw) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   saw: ' + JSON.stringify(saw))); };
(async () => {
  const srv = http.createServer((q, r) => { const p = q.url.split('?')[0];
    if (p === '/') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end(fs.readFileSync(path.join(DIR, 'index.html'))); }
    if (p.startsWith('/images/splash-')) { r.setHeader('Content-Type', 'image/jpeg'); return r.end(fs.readFileSync(path.join(IMG, path.basename(p)))); }
    r.statusCode = 404; r.end('{}'); });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s)); const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch();
  for (const [n, w, h, want] of [['phone', 390, 844, 'splash-portrait.webp'], ['iPad', 820, 1180, 'splash-landscape.webp'], ['TV', 1536, 864, 'splash-landscape.webp']]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }), p = await c.newPage(), got = [];
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    p.on('request', (r) => { const m = r.url().match(/splash-[a-z]+\.webp/); if (m) got.push(m[0]); });
    await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(500);
    must(n + ' downloads only ' + want, got.length === 1 && got[0] === want, got);
    const s = await p.evaluate(() => { const seen = [...document.querySelectorAll('#splashScreen .splash-bg')].filter((e) => getComputedStyle(e).display !== 'none'); const q = seen[0] && seen[0].getBoundingClientRect();
      return seen.length === 1 && { src: seen[0].currentSrc.split('/').pop(), full: q.width === innerWidth && q.height === innerHeight, drawn: seen[0].naturalWidth > 0 }; });
    must(n + ' shows it over the whole screen', s && s.src === want && s.full && s.drawn, s);
    const l = await p.evaluate(() => { const g = document.querySelector('.splash-guest'), a = g.getBoundingClientRect(), i = document.querySelector('.splash-enter').getBoundingClientRect(); return { under: a.top >= i.bottom, mid: Math.abs(a.left + a.width / 2 - innerWidth / 2) < 3 && Math.abs(i.left + i.width / 2 - innerWidth / 2) < 3, tall: a.height >= 44, ink: getComputedStyle(g).color, row: document.getElementById('splStatus').innerText.replace(/\s+/g, ' ') }; });
    must(n + ' has "Enter as Guest" under LOG IN, in the middle, tall enough for a finger and in full ink', l.under && l.mid && l.tall && !/rgba/.test(l.ink), l);
    must(n + ' shows no empty readings to someone who is not logged in', !/Security|Network/.test(l.row) && /Outside/.test(l.row), l.row);
    await c.close();
  }
  await b.close(); srv.close(); console.log(bad ? '\nsplash-picture-test: ' + bad + ' FAILED' : '\nsplash-picture-test: all pass'); process.exit(bad ? 1 : 0);
})();
