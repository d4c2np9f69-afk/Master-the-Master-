#!/usr/bin/env node
// new-look-test.js - the two new front pages to try (docs/new-look, 2026-12-24): only for the family, whole, and with
// a way back. It runs the real Function and the real _redirects over a pretend store (lib/pages-site.js), then opens
// both pages in a browser on a phone screen. Nothing reaches the live site.   node scripts/new-look-test.js [--node]
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { makeSite, kvOf } = require('./lib/pages-site'), { trial, wrap, AT } = require('./new-look-pack');
const REPO = path.join(__dirname, '..'), FAMILY = 'test-family-login-0123456789';
let fails = 0; const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + String(JSON.stringify(got)).slice(0, 400))); if (!ok) fails++; };

(async () => {
  const site = makeSite({ repo: REPO, kv: kvOf({ ctrl_token: FAMILY }) }), text = (r) => r.text(), inIt = (t) => /id="newLook"|Trying new look/.test(t);
  let r = await site.fetch('/docs/house-plan/', { method: 'POST', headers: { 'X-HCC-Ctrl': FAMILY } }); const pass = { headers: { Cookie: (r.headers.get('set-cookie') || '').split(';')[0] } }, pages = {};
  for (const l of ['a', 'b']) {
    r = await site.fetch(AT + l); let t = await text(r); must(`${l}: signed out, only the small page that asks for the login`, r.status === 401 && !inIt(t) && t.length < 6000, [r.status, t.length]);
    r = await site.fetch(AT + l, { headers: { 'X-HCC-Ctrl': 'wrong-login-0123456789' } }); must(`${l}: a wrong login does not help`, r.status === 401 && !inIt(await text(r)), r.status);
    r = await site.fetch(AT + l, pass); t = pages[l] = await text(r);
    must(`${l}: the family gets the whole page, never kept on the device`, r.status === 200 && inIt(t) && /<\/html>\s*$/.test(t) && t.length > 900000 && /no-store/.test(r.headers.get('cache-control')) && /html/.test(r.headers.get('content-type')), [r.status, t.length]);
    must(`${l}: it says it is a trial, leads to the other one and back to today's app`, t.includes('Trying new look ' + l.toUpperCase()) && t.includes(`href="${AT}${l === 'a' ? 'b' : 'a'}"`) && t.includes('href="/">Today'), 0);
    const rel = [...t.matchAll(/(?:src|href)=["'](?!\/|https?:|about:|data:|tel:|sms:|mailto:|#|["'+])([^"']{1,60})/g)].map((m) => m[1]); must(`${l}: no picture or script is looked for next to it`, rel.length === 0 && !/["'(]\.?\/?images\//.test(t.replace(/["'(]\/images\//g, '')), rel);
    must(`${l}: it does not offer itself for the home screen`, !/rel="manifest"/.test(t), 0);
  }
  for (const f of ['/docs/new-look/pages.js', '/docs/new-look/', '/docs/house-plan/pages.js', '/docs/house-plan/new-c']) { r = await site.fetch(f); must(f + ' gives nothing', !inIt(await text(r)), r.status); }
  const app = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
  must('the app names them once each, in a row that is hidden until the family key is found', app.split('house-plan/new-').length === 3 && /<div class="try-row" id="tryRow" hidden>/.test(app) && /getElementById\('tryRow'\)\.hidden = !localStorage\.getItem\('ctrl_token'\)/.test(app), 0);
  must('and neither trial page carries that row', !/id="tryRow"/.test(pages.a + pages.b), 0);
  const small = '<html><head><link rel="manifest" href="/manifest.json"></head><body class="x"><img src="./images/a.jpg"><img src="images/b.jpg"></body></html>';
  must('(the packer: pictures from the top of the site, zipped and back the same)', /src="\/images\/a\.jpg".*src="\/images\/b\.jpg"/.test(trial(small, 'a')) && zlib.gunzipSync(Buffer.from(/"new-a": "([^"]+)"/.exec(wrap('ab', 'cd'))[1], 'base64')).toString() === 'ab', 0);
  if (!process.argv.includes('--node')) await browser(pages);
  console.log(fails ? '\nnew-look-test: ' + fails + ' FAILED' : '\nnew-look-test: all pass'); process.exitCode = fails ? 1 : 0;
})().catch((e) => { console.error('new-look-test crashed:', e); process.exitCode = 1; });

async function browser(pages) {
  const { chromium } = require('playwright'), b = await chromium.launch();
  try {
    for (const l of ['a', 'b']) {
      const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(), errs = [], pics = [];
      pg.on('pageerror', (e) => errs.push(e.message));
      await pg.route('**/*', (rt) => {
        const u = new URL(rt.request().url()); if (u.host !== 'site.test') return rt.abort();
        if (u.pathname === AT + l) return rt.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: pages[l] });
        const f = path.join(REPO, decodeURIComponent(u.pathname)); if (/^\/(images|icons|fonts)\//.test(u.pathname)) { const ok = fs.existsSync(f); pics.push([u.pathname, ok]); return ok ? rt.fulfill({ status: 200, body: fs.readFileSync(f), contentType: 'image/jpeg' }) : rt.fulfill({ status: 404, body: '' }); }
        return rt.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
      });
      await pg.goto('https://site.test' + AT + l); await pg.waitForTimeout(4000);
      const s = await pg.evaluate(() => { const e = document.getElementById('newLook'), r = e.getBoundingClientRect(); return { h: r.height, top: r.top, wide: document.documentElement.scrollWidth, links: [...e.querySelectorAll('a')].map((a) => a.getBoundingClientRect().height) }; });
      must(`${l}: opens on a phone without an error`, errs.length === 0, errs);
      must(`${l}: the trial line is on top, one line, and its links are big enough for a thumb`, s.top === 0 && s.h < 60 && s.links.length === 2 && s.links.every((h) => h >= 44) && s.wide <= 390, s);
      must(`${l}: every picture it asks for is there (${pics.length})`, pics.length > 0 && pics.every((p) => p[1]), pics.filter((p) => !p[1]));
      await pg.context().close();
    }
  } finally { await b.close(); }
}
