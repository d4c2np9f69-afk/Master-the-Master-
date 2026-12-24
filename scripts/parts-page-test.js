#!/usr/bin/env node
// YARD > PARTS IS QUICK TO USE (2026-12-22). It was one full-width row per part: 10,000 px tall on the TV and
// 12,600 on a phone. Now cards, with every shop link and the cart button together, and a box to find a part.
// UPGRADES, SPECS, DIAGNOSTICS and SERVICES had the same fault and are covered here too.
//   Part 1, plain node: the page's own functions - every part, number, price, link and button, in each filter,
//                       and every item and link in the other four tabs
//   Part 2, browser:    height, columns, button size, nothing cut off or off the side, 4.5:1 in both themes
// Usage: node scripts/parts-page-test.js [app folder] [folder for pictures]     (--static = part 1 only)
// The ten engine part numbers themselves are checked by mower-engine-record-test.js.
'use strict';
const path = require('path');
const { readPage, openPage } = require('./lib/page-functions');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), STATIC = process.argv.includes('--static');
const REPO = path.join(__dirname, '..'), ROOT = path.resolve(args[0] || REPO), PICS = args[1];
const COUNT = 38;            // parts in the list on 2026-12-22; change it when a part is added on purpose
// Page height at 1536 px, all measured by this test: before this change, and the most allowed now (what it measured, plus 3%)
const TALL = { parts: [10021, 3970], upgrades: [4422, 2220], specs: [3718, 2680], diagnostics: [2639, 2250], services: [4291, 3170] };

let fails = 0;
const must = (n, ok, got) => { if (!ok) fails++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${ok ? '' : '   got ' + JSON.stringify(got).slice(0, 400)}`); };

// ---- part 1 -------------------------------------------------------------------------------------------
const { w, els } = openPage(readPage(ROOT, ['var PARTS', 'var RULES', 'var DIAG', 'var UPGRADES']));
const box = w.document.getElementById('partFind');
const cards = (filter) => {
  w.renderParts(filter);
  return els.partsList.innerHTML.split('<div class="part-card">').slice(1).map((h) => ({ h,
    links: [...h.matchAll(/<a class="vbtn [^"]*" href="([^"]*)" target="_blank" rel="noopener">/g)].map((m) => m[1]),
    adds: [...h.matchAll(/<button class="cart-btn (add|incart)" onclick="addToCart\((\d+)\)">/g)].map((m) => [m[1], +m[2]]) }));
};
must(`${COUNT} parts in the list`, w.PARTS.length === COUNT, w.PARTS.length);
const hasAm = (p) => p.am && p.am !== 'None' && p.am !== 'Same';
for (const [filter, want] of [
  ['ALL', (p) => [p.aurl, p.hd, p.toro, p.eb].concat(hasAm(p) ? [p.amurl, p.wm, p.eb, p.vid] : [])],
  ['OEM', (p) => [p.aurl, p.hd, p.toro, p.eb]],
  ['AM', (p) => (hasAm(p) ? [p.amurl, p.wm, p.eb, p.vid] : [])]]) {
  const got = cards(filter);
  must(`${filter}: one card for every part`, got.length === COUNT, got.length);
  const each = (f) => w.PARTS.filter((p, i) => !got[i] || !f(p, got[i], i)).map((p) => p.name);
  const links = each((p, c) => want(p).every((u) => /^https:/.test(u)) && JSON.stringify(c.links) === JSON.stringify(want(p)));
  must(`${filter}: every part has all its shop links and no others`, links.length === 0, links);
  const text = each((p, c) => [p.name, p.oem, p.price].every((t) => c.h.includes('>' + t + '<')) && (filter === 'OEM' || !hasAm(p) || (c.h.includes(p.am) && c.h.includes(p.amPrice))));
  must(`${filter}: every part shows its name, number and price`, text.length === 0, text);
  const adds = each((p, c, i) => c.adds.length === 1 && c.adds[0][1] === i);
  must(`${filter}: every part has one cart button, and it adds that part`, adds.length === 0, adds);
}

const find = (t, filter) => { box.value = t; const r = cards(filter || 'ALL'); box.value = ''; return r; };
const byNumber = find('795066');
must('typing 795066 leaves the air filter, and its button still adds the air filter',
  byNumber.length === 1 && /Air Filter/.test(byNumber[0].h) && w.PARTS[byNumber[0].adds[0][1]].name === 'Air Filter', byNumber.map((c) => c.h.slice(0, 120)));
must('words in any order and any case: "BELT drive"', find('BELT drive').length === w.PARTS.filter((p) => /belt/i.test(p.name + p.oem + p.am) && /drive/i.test(p.name + p.oem + p.am)).length && find('BELT drive').length < 6, find('BELT drive').length);
must('it finds an aftermarket number too', find('265-208').length === 1, find('265-208').length);
must('an empty box shows everything', find('   ').length === COUNT, find('   ').length);
box.value = '<b>zzz'; w.renderParts('ALL');
must('no match says so, and does not run what was typed', /No part matches/.test(els.partsList.innerHTML) && !/<b>zzz/.test(els.partsList.innerHTML), els.partsList.innerHTML.slice(0, 200));
box.value = '';
w.updateCart = () => {}; w.renderParts('OEM'); w.addToCart(3);
must('adding a part puts that part in the cart, marks its card and keeps the filter',
  w.S.cart.length === 1 && w.S.cart[0].name === w.PARTS[3].name && (els.partsList.innerHTML.match(/cart-btn incart/g) || []).length === 1 && !/Walmart/.test(els.partsList.innerHTML), w.S.cart);

// ---- the other four tabs: nothing lost, and each thing said once
const hrefs = (h) => [...h.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
const names = (list) => list.map((x) => x.name || x.title);
w.renderUpgrades();
const ups = els.upgradesList.innerHTML.split(/<div class="(?:part|upg)-card">/).slice(1), U = w.UPGRADES, have = (u) => u.recAt === -1;
const upsBad = (f) => names(U.filter((u, i) => !ups[i] || !f(u, ups[i])));
must('UPGRADES: 20 items, 12 of them installed, 40 links', ups.length === 20 && U.length === 20 && U.filter(have).length === 12 && hrefs(ups.join('')).length === 40, [ups.length, hrefs(ups.join('')).length]);
const upLinks = upsBad((u, h) => h.includes(u.name) && h.includes(u.desc) && JSON.stringify(hrefs(h)) === JSON.stringify([u.url, 'https://www.google.com/search?q=' + encodeURIComponent(u.name) + '+lawn+mower']));
must('UPGRADES: every item has its name, its text and its own two links', upLinks.length === 0, upLinks);
const once = upsBad((u, h) => (h.match(/installed/gi) || []).length === (have(u) ? 1 : 0));
must('UPGRADES: an installed item says so once, in its badge', once.length === 0, once);
const again = upsBad((u, h) => !have(u) || (!/upg-red|Shop Amazon/.test(h) && /<a class="upg-link"[^>]*>Buy again<\/a>/.test(h)));
must('UPGRADES: an installed item has a plain "Buy again" link and no red button', again.length === 0, again);
const opt = upsBad((u, h) => have(u) || (h.includes('>' + u.price + '<') && /upg-red"[^>]*>[^<]*Shop Amazon/.test(h) && /upg-gray"[^>]*>[^<]*More Options/.test(h)));
must('UPGRADES: an optional item keeps its price and both buttons', opt.length === 0, opt);

w.renderDiag();
const dia = els.diagList.innerHTML.split('<div class="diag-item">').slice(1);
const diaBad = names(w.DIAG.filter((d, i) => !dia[i] || ![d.icon, d.title, d.desc].every((t) => dia[i].includes('>' + t + '<')) || hrefs(dia[i]).join() !== d.vid));
must('DIAGNOSTICS: 13 problems, each with its icon, title, text and video', dia.length === 13 && w.DIAG.length === 13 && diaBad.length === 0, [dia.length, diaBad]);

const page = require('fs').readFileSync(path.join(ROOT, 'index.html'), 'utf8'), from = page.indexOf('<div id="tab-specs"'), spec = page.slice(from, page.indexOf('<!-- FOOTER -->', from));
const count = (re) => (spec.match(re) || []).length, specs = [count(/<div class="card/g), count(/class="sk"/g), count(/class="sv"/g), hrefs(spec).length, count(/<button/g), count(/<div/g) - count(/<\/div>/g)];
must('SPECS: 8 cards, 37 labels, 37 values, 4 links, 2 buttons, every box closed', specs.join() === '8,37,37,4,2,0', specs);

w.S.hours = 19; w.S.done = {}; w.renderServices();   // at 19 hours one service is overdue and some are due soon
const groups = els.serviceList.innerHTML.split('<div style="font-size:11px;letter-spacing:2px').slice(1).map((h) => ({ over: /OVERDUE \(/.test(h), head: +(/\((\d+)\)<\/div>/.exec(h) || [])[1], h, rows: h.split(/<div class="card(?: svc-row)?"/).slice(1) }));
const rows = [].concat(...groups.map((g) => g.rows)), key = (h) => /showModal\('svc','(\w+)'\)/.exec(h)[1];
must('SERVICES: every service is there once, and each heading counts its own cards', rows.map(key).sort().join() === w.RULES.map((r) => r.key).sort().join() && groups.every((g) => g.head === g.rows.length), [rows.length, w.RULES.length]);
const svcBad = names(w.RULES.filter((r) => { const h = rows.find((x) => key(x) === r.key) || ''; return !(h.includes(r.name) && hrefs(h).join() === r.video && h.includes("showTab('parts'") && h.includes("showModal('svc','" + r.key + "')")); }));
must('SERVICES: every card has its own Video, Parts and Log', svcBad.length === 0, svcBad);
const red = groups.map((g) => [g.over, g.rows.length, g.rows.filter((h) => /<a [^>]*var\(--red\)/.test(h)).length]);
must('SERVICES: Video is red on the overdue card and plain on the rest', red.length === 4 && red.every(([over, n, r]) => n > 0 && r === (over ? n : 0)), red);
must('SERVICES: the cards of each group sit in their own grid, under the heading', groups.every((g) => /^[^<]*<\/div><div class="svc-grid"><div class="card svc-row"/.test(g.h.slice(g.h.indexOf('>') + 1))), groups.map((g) => g.h.slice(0, 200)));

if (STATIC) { console.log(`\n${fails ? fails + ' FAILED' : 'PART 1 PASSES'} - PART 2 (BROWSER) NOT RUN`); process.exit(fails ? 1 : 0); }

// ---- part 2 -------------------------------------------------------------------------------------------
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
const VIEWS = { tv: { viewport: { width: 1536, height: 864 } }, wide: { viewport: { width: 1024, height: 768 } }, ipad: { viewport: { width: 820, height: 1180 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } };
// each tab: what its cards are, and how many go across at each size
const TABS = {
  upgrades: { card: '.part-card,.upg-card', n: 20, tv: [2, 3], wide: [2], ipad: [2], phone: [1] },
  specs: { card: '.card', n: 8, tv: [2], wide: [1], ipad: [1], phone: [1] },
  diagnostics: { card: '.diag-item', n: 13, tv: [2], wide: [1], ipad: [1], phone: [1] },
  services: { card: '#serviceList .card', n: 18, tv: [2], wide: [1], ipad: [1], phone: [1] } };
const OPEN = (name) => { [...document.querySelectorAll('#section-yard .tab')].find((x) => x.textContent.trim().toUpperCase() === name.toUpperCase()).click(); };
const LOOK = ([name, card]) => {
  const P = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
  const L = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (el) => {
    const st = []; let e = el;
    while (e) { const s = getComputedStyle(e), g = s.backgroundImage.includes('gradient') ? P(s.backgroundImage) : null, b = P(s.backgroundColor); if (g) st.push(g); if (b && b[3] > 0) st.push(b); if ((g && g[3] === 1) || (b && b[3] === 1)) break; e = e.parentElement; }
    let bg = [255, 255, 255, 1]; st.reverse().forEach((c) => { bg = over(c, bg); });
    const a = L(over(P(getComputedStyle(el).color), bg)), b = L(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  };
  const tab = document.getElementById('tab-' + name), cards = [...tab.querySelectorAll(card)], r = (e) => e.getBoundingClientRect();
  const texts = [...tab.querySelectorAll('*')].filter((e) => r(e).height && (e.id === 'partFind' || [...e.childNodes].some((n) => n.nodeType === 3 && /\w/.test(n.data))));
  return { height: document.documentElement.scrollHeight, cards: cards.length, 
    wide: Math.max(document.documentElement.scrollWidth - innerWidth, ...[...tab.querySelectorAll('*')].map((e) => Math.round(r(e).right) - innerWidth)),
    icons: [...new Set([...tab.querySelectorAll('.diag-icon')].map((e) => Math.round(r(e).width)))], titles: new Set([...tab.querySelectorAll('.diag-title')].map((e) => Math.round(r(e).left))).size,
    gap: Math.max(0, ...[...tab.querySelectorAll('.spec-list li')].filter((e) => e.querySelector('.sv')).map((e) => Math.round(r(e).width))),
    share: cards.map((c) => r(c).width / r(c.parentElement).width),
    red: cards.filter((c) => { const a = c.querySelector('a'); return a && getComputedStyle(a).backgroundImage.includes('gradient'); }).length,
    columns: new Set(cards.map((c) => Math.round(r(c).left))).size,
    small: [...tab.querySelectorAll('.part-card a,.part-card button,.upg-card a,.svc-row a,.svc-row button,.fbtn,.inv-find')].filter((e) => r(e).height && (r(e).height < 40 || r(e).width < 40)).map((e) => e.textContent.trim() + ' ' + Math.round(r(e).width) + 'x' + Math.round(r(e).height)),
    cut: cards.flatMap((c) => [...c.querySelectorAll('*')]).filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.className + ' ' + e.textContent.slice(0, 40)),
    apart: cards.filter((c) => c.querySelector('.part-price')).filter((c) => { const n = r(c.querySelector('.part-name,.upg-name')), p = r(c.querySelector('.part-price')); return p.top >= n.bottom || p.left < n.right; }).map((c) => c.querySelector('.part-name,.upg-name').textContent),
    low: texts.map((e) => [e.className + ' ' + (e.textContent.trim() || e.id).slice(0, 24), +ratio(e).toFixed(2)]).filter((x) => x[1] < 4.5), n: texts.length };
};

(async () => {
  const browser = await chromium.launch();
  try {
    for (const theme of ['light', 'dark']) for (const [name, view] of Object.entries(VIEWS)) {
      const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block', timezoneId: 'America/Chicago' }, view));
      await ctx.route('**/*', (rt) => (rt.request().url().startsWith(ORIGIN) ? rt.fallback() : rt.abort()));
      await ctx.route('**/api/**', (rt) => rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
      await serveFromDisk(ctx, ROOT);
      const pg = await ctx.newPage(), errs = [], at = `${name} ${theme}`;
      pg.on('pageerror', (e) => errs.push(String(e)));
      await watchLoads(pg, errs);
      await pg.addInitScript((t) => { localStorage.setItem('hcc_theme', t); }, theme);
      await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
      await pg.waitForTimeout(1000);
      await pg.evaluate(() => {
        const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none';
        document.getElementById('snav-yard').click();
      });
      await pg.evaluate(OPEN, 'parts');
      if (await pg.$('#partsListAll')) await pg.click('#partsListAll');   // opens with ten since 2026-12-23; here every card is measured
      await pg.waitForTimeout(500);
      const v = await pg.evaluate(LOOK, ['parts', '.part-card']);
      console.log(`        ${at}: ${v.height} px tall, ${v.columns} across`);
      must(`${at}: all ${COUNT} cards, nothing wider than the screen`, v.cards === COUNT && v.wide <= 0, [v.cards, v.wide]);
      if (name === 'tv') must(`${at}: at most ${TALL.parts[1]} px tall (it was ${TALL.parts[0]})`, v.height <= TALL.parts[1], v.height);
      must(`${at}: ${{ tv: 'two or three', wide: 'two', ipad: 'two', phone: 'one' }[name]} across`, { tv: [2, 3], wide: [2], ipad: [2], phone: [1] }[name].includes(v.columns), v.columns);
      must(`${at}: every link and button is at least 40 px each way`, v.small.length === 0, v.small.slice(0, 6));
      must(`${at}: name and price share a line, and no text is cut off`, v.apart.length === 0 && v.cut.length === 0, [v.apart.slice(0, 4), v.cut.slice(0, 4)]);
      must(`${at}: all ${v.n} pieces of text read at 4.5:1 or better`, v.n > 300 && v.low.length === 0, v.low.slice(0, 6));
      if (PICS) await pg.screenshot({ path: path.join(PICS, `parts-${name}-${theme}.png`), fullPage: true });

      for (const [tab, want] of Object.entries(TABS)) {
        await pg.evaluate(OPEN, tab);
        if (tab === 'services') await pg.evaluate(() => { S.hours = 19; S.done = {}; renderServices(); });   // one overdue, some due soon
        await pg.waitForTimeout(300);
        const t = await pg.evaluate(LOOK, [tab, want.card]), is = `${at} ${tab.toUpperCase()}`;
        console.log(`        ${is}: ${t.height} px tall, ${t.columns} across`);
        must(`${is}: all ${want.n} cards, nothing wider than the screen, no text cut off`, t.cards === want.n && t.wide <= 0 && t.cut.length === 0, [t.cards, t.wide, t.cut.slice(0, 4)]);
        must(`${is}: ${want[name].join(' or ')} across`, want[name].includes(t.columns), t.columns);
        if (name === 'tv') must(`${is}: at most ${TALL[tab][1]} px tall (it was ${TALL[tab][0]})`, t.height <= TALL[tab][1], t.height);
        must(`${is}: all ${t.n} pieces of text read at 4.5:1 or better`, t.n > 30 && t.low.length === 0, t.low.slice(0, 6));
        if (tab === 'upgrades') must(`${is}: every link is at least 40 px each way, and name and price share a line`, t.small.length === 0 && t.apart.length === 0, [t.small.slice(0, 6), t.apart.slice(0, 4)]);
        if (tab === 'diagnostics') must(`${is}: icons are one width, so the titles line up`, t.icons.length === 1 && t.titles === t.columns, [t.icons, t.titles]);
        if (tab === 'specs' && name === 'tv') must(`${is}: a label and its value are in a row under 640 px wide`, t.gap < 640, t.gap);
        if (tab === 'services') must(`${is}: every button is at least 40 px each way`, t.small.length === 0, t.small.slice(0, 6));
        if (tab === 'services') must(`${is}: only the overdue card has a red Video`, t.red === 1, t.red);
        if (tab === 'services' && name === 'tv') must(`${is}: the one overdue card keeps to its own column`, t.share[0] < .55, t.share[0]);
        if (PICS) await pg.screenshot({ path: path.join(PICS, `${tab}-${name}-${theme}.png`), fullPage: true });
      }
      if (!await pg.$('#partFind')) { must(`${at}: there is a box to find a part`, false, 'none'); await ctx.close(); continue; }
      await pg.evaluate(OPEN, 'parts');
      await pg.fill('#partFind', 'air filter');
      await pg.click('.part-card .cart-btn');
      const one = await pg.evaluate(() => ({ cart: S.cart.map((c) => c.name), cards: document.querySelectorAll('#partsList .part-card').length, btn: document.querySelector('.part-card .cart-btn').textContent,
        text: document.getElementById('partFind').value, shown: getComputedStyle(document.getElementById('cartShowBtn')).display !== 'none' }));
      must(`${at}: find the air filter and add it`, JSON.stringify(one.cart) === '["Air Filter"]' && one.cards === 1 && /In Cart/.test(one.btn) && one.text === 'air filter' && one.shown, one);
      await pg.evaluate(() => { const b = [...document.querySelectorAll('#tab-history .fbtn')][0]; window.__hist = b.classList.contains('active'); });
      await pg.fill('#partFind', ''); await pg.click('#tab-parts .fbtn:nth-child(3)');
      const am = await pg.evaluate(() => ({ on: [...document.querySelectorAll('#tab-parts .fbtn.active')].map((b) => b.textContent), hist: window.__hist && document.querySelectorAll('#tab-history .fbtn.active').length === 1, shops: /Home Depot/.test(document.getElementById('partsList').textContent) }));
      must(`${at}: AFTERMARKET filters the list and leaves the HISTORY filter alone`, am.on.join() === 'AFTERMARKET' && am.hist && !am.shops, am);

      must(`${at}: no page errors`, errs.length === 0, errs);
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nALL PARTS PAGE CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
