#!/usr/bin/env node
/* THE APP OPENS ON A WEAK SIGNAL (2026-12-23), and a server error never replaces the copy saved on the device.
 * Before this the worker waited for the network with no time limit (blank screen on one bar, with a good copy
 * on the phone), saved error pages over that copy, and fell back to a copy of /index.html that the live
 * server answers with a redirect, which a browser refuses to open as a page.
 * Real server, real worker, small page: only service-worker.js is under test.
 * Usage: node scripts/sw-weak-signal-test.js [other service-worker.js]     (the v177 one must FAIL)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const SW = fs.readFileSync(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..', 'service-worker.js'), 'utf8');
const WAIT = +(SW.match(/PAGE_WAIT_MS = (\d+)/) || [0, 4000])[1];

let fails = 0, mode = 'ok', build = 'one', held = [];
const must = (n, ok, got) => { if (!ok) fails++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${ok ? '' : '   got ' + JSON.stringify(got)}`); };
const page = () => `<!doctype html><title>app</title><h1 id="b">${build}</h1><script>navigator.serviceWorker.register('/service-worker.js',{updateViaCache:'none'})</script>`;

(async () => {
  const srv = http.createServer((q, r) => {
    const p = q.url.split('?')[0], html = (code, t) => { r.writeHead(code, { 'Content-Type': 'text/html' }); r.end(t); };
    if (p === '/service-worker.js') { if (mode === 'down') return q.socket.destroy(); r.writeHead(200, { 'Content-Type': 'text/javascript' }); return r.end(SW); }
    if (mode === 'down') return q.socket.destroy();
    if (p === '/index.html') { r.writeHead(308, { Location: '/' }); return r.end(); }        // as the live server does
    if (p === '/setup') return html(mode === 'error' ? 503 : 404, 'setup answer');
    if (p === '/') { if (mode === 'hang') { held.push(r); return; } return mode === 'error' ? html(503, '<h1 id="b">SERVER ERROR</h1>') : html(200, page()); }
    r.writeHead(200, { 'Content-Type': 'application/octet-stream' }); r.end('x');
  });
  await new Promise((r) => srv.listen(0, r));
  const base = 'http://localhost:' + srv.address().port;
  const browser = await chromium.launch();
  const fresh = async () => {                      // a device that has opened the app once, with the worker in charge
    mode = 'ok'; build = 'one';
    const ctx = await browser.newContext(), pg = await ctx.newPage();
    await pg.goto(base + '/'); await pg.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
    await pg.waitForTimeout(500);
    return { ctx, pg };
  };
  const visit = async (pg, url, limit) => {
    const t = Date.now();
    try { await pg.goto(base + url, { timeout: limit || 15000, waitUntil: 'domcontentloaded' }); return [await pg.evaluate(() => (document.getElementById('b') || document.body).textContent), Date.now() - t]; }
    catch (e) { return ['BLANK: ' + String(e.message).split('\n')[0].slice(0, 90), Date.now() - t]; }
  };
  try {
    let { ctx, pg } = await fresh(), v;
    build = 'two'; v = await visit(pg, '/');
    must('good signal: the new version always wins', v[0] === 'two', v);
    must('good signal: it does not wait for the time limit', v[1] < WAIT, v);

    mode = 'hang'; v = await visit(pg, '/', WAIT + 6000);
    must(`no answer: the saved copy opens after about ${WAIT / 1000} s, and it is the newest one seen`, v[0] === 'two' && v[1] >= WAIT - 500 && v[1] < WAIT + 3000, v);
    build = 'three'; mode = 'ok'; held.splice(0).forEach((r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(page()); });
    await pg.waitForTimeout(700);
    mode = 'down'; v = await visit(pg, '/');
    must('an answer that came late is saved for the next time', v[0] === 'three', v);
    await ctx.close();

    ({ ctx, pg } = await fresh());
    mode = 'error'; v = await visit(pg, '/');
    must('server error: the saved copy opens, not the error page', v[0] === 'one', v);
    mode = 'down'; v = await visit(pg, '/');
    must('server error: it did not replace the saved copy', v[0] === 'one', v);
    await ctx.close();

    for (const u of ['/', '/?kiosk=1', '/index.html']) {
      ({ ctx, pg } = await fresh()); mode = 'down'; v = await visit(pg, u);
      must(`no signal at all: ${u} opens the saved copy`, v[0] === 'one', v); await ctx.close();
    }

    ({ ctx, pg } = await fresh());
    v = await visit(pg, '/index.html'); must('/index.html still follows the redirect to the app', v[0] === 'one', v);
    v = await visit(pg, '/setup'); must('a page that is not the app keeps its own answer', v[0] === 'setup answer', v);
    mode = 'down'; v = await visit(pg, '/'); must('and it did not replace the app', v[0] === 'one', v);
    await ctx.close();
  } finally { await browser.close(); srv.closeAllConnections(); srv.close(); }
  console.log(fails ? `\n${fails} CHECK(S) FAILED` : '\nALL WEAK SIGNAL CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
