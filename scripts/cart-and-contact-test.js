#!/usr/bin/env node
// cart-and-contact-test.js - two small faults found on the live site 2026-12-22.
//  1. The parts-cart button sat on every page as an unstyled "0" because .cart-fab.show had no
//     CSS rule. It must be hidden while the cart is empty and visible, and tappable, with one item.
//  2. Six functions sent a personal email address to outside services inside their User-Agent,
//     from a public repo. A client name carries the app's name and nothing else.
// Optional argument: a folder holding another copy of the site.
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
let fails = 0;
const must = (n, ok, got) => { if (!ok) fails++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${ok ? '' : ' - got ' + JSON.stringify(got)}`); };

const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.m?js$/.test(e.name)) files.push(p); } })(path.join(ROOT, 'functions'));
const bad = files.filter((f) => /User-Agent[^\n]*@/i.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
must(`no User-Agent carries an email address (${files.length} functions read)`, files.length > 10 && bad.length === 0, bad);

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1536]) {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      await page.route(/^https?:/, (r) => r.abort());
      await page.goto('file://' + path.join(ROOT, 'index.html').replace(/\\/g, '/'));
      await page.waitForTimeout(500);
      const at = () => page.evaluate(() => { const e = document.getElementById('cartFab'), b = e.getBoundingClientRect(); return { shown: getComputedStyle(e).display !== 'none', h: Math.round(b.height), w: Math.round(b.width), n: document.getElementById('cartCount').textContent }; });
      await page.evaluate(() => { enterApp && enterApp(); }).catch(() => {});
      await page.evaluate(() => updateCart());
      const empty = await at(); must(`${width}px: hidden with an empty cart`, !empty.shown, empty);
      await page.evaluate(() => { addToCart(0); });
      const one = await at(); must(`${width}px: shown with one item, big enough to tap`, one.shown && one.h >= 44 && one.w >= 44 && one.n === '1', one);
      await page.close();
    }
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nALL CART AND CONTACT CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
