#!/usr/bin/env node
// guardian-merge-test.js - #357 phase 2: HOME + GUARDIAN are ONE tab ("301 GUARDIAN"), tested as a FEATURE.
//
// Jeff 2026-12-15 1:33 PM: "Yes build it and make it live. But make sure it looks and everything works !!"
// - to the 7 points in docs/app/phase2_guardian_merge_overlap.md:
//   1 one house-map button (the HMAP-tab one; the Guardian full-page link is gone)
//   2 one Open Beehive control (the Beehive card; both Quick Actions chips gone)
//   3 one Beehive key box (#haTokenPrompt; the inline box + the Accounts HA row gone)
//   4 the Home Status card gone
//   5 thermostat, utilities and the 911 hotspot unchanged
//   6 cameras moved as-is (byte-identical; checked against git when the merge was made - this test
//     only reads where the grid sits, it never touches it)
//   7 one Refresh for everything loadGuardian() feeds
//
// Drives the real index.html (served from disk, every /api/ answered '{}' here, every non-GET and every
// outside host aborted) at Jeff's TV size, an iPad and an iPhone, and checks what he would see.
// GUARDIAN_MERGE_INDEX=<file in repo root> serves another file as "/" (used once to prove this test is
// RED on the old app). Screenshots: GUARDIAN_MERGE_SHOTS=<dir>.
// Exit 0 = clean. Exit 1 = the merged tab is broken for Jeff.
const path = require('path');
const { chromium, devices } = require('playwright');
const { ORIGIN, serveFromDisk } = require('./lib/disk-origin');
const REPO = path.join(__dirname, '..');
const INDEX = process.env.GUARDIAN_MERGE_INDEX || undefined;
const SHOTS = process.env.GUARDIAN_MERGE_SHOTS || '';

let fails = 0;
const ok = (c, label, got) => { console.log((c ? '  PASS  ' : '  FAIL  ') + label + (c || got === undefined ? '' : '   got: ' + JSON.stringify(got))); if (!c) fails++; };
const BAR = ['snav-home', 'snav-hmap', 'snav-inv', 'snav-weather', 'snav-yard', 'snav-car', 'snav-studio'];
// the merged tab, top to bottom (overlap doc "Proposed order"; heroes sit above the bar)
const ORDER = ['dispatch', 'guardianCard', 'smokeCard', 'doorsCard', 'blinkCamerasGrid', 'tstatCard', 'utilitiesList',
  'lightsCard', 'garageCard', 'mailCard', 'vacuumCard', 'clockCard', 'quickActions', 'housePlanCard', 'beehiveCard'];

async function open(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, opts));
  await ctx.route('**/*', (rt) => {
    const rq = rt.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1' || rq.method() !== 'GET') return rt.abort();
    if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return rt.fallback();
  });
  await serveFromDisk(ctx, REPO, INDEX);
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await pg.goto(ORIGIN + '/');
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
  return { ctx, pg, errs };
}
const state = (pg) => pg.evaluate(() => {
  const vis = (id) => { const e = document.getElementById(id); return !!(e && e.offsetParent !== null); };
  const sec = [...document.querySelectorAll('.hcc-section')].find((s) => s.classList.contains('active'));
  return { sec: sec ? sec.id.replace('section-', '') : null,
    tab: [...document.querySelectorAll('.sec-nav .snav-btn.active')].map((b) => b.id),
    heroGuardian: vis('hero-guardian'), heroHome: vis('hero-home') };
});
const shot = async (pg, name) => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, name), fullPage: true }); };

async function layoutChecks(pg, errs, dev) {
  const ov = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(ov <= 1, dev + ': no sideways scroll on the merged tab', ov);
  const hero = await pg.evaluate(() => { const i = document.querySelector('#hero-guardian img'); if (!i) return null; const r = i.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), done: i.complete && i.naturalWidth > 0, shown: i.offsetParent !== null }; });
  ok(hero && hero.shown && hero.w > 200 && hero.h > 80 && hero.done, dev + ': the Guardian hero photo is showing', hero);
  const wide = await pg.evaluate(() => [...document.querySelectorAll('#section-home .card, #section-home .dispatch-card')]
    .filter((e) => e.offsetParent !== null && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.id || e.className).slice(0, 5));
  ok(wide.length === 0, dev + ': every card fits the screen width', wide);
  ok(errs.length === 0, dev + ': no page errors', errs);
}

(async () => {
  const browser = await chromium.launch();
  try {
    // ── TV, 1536x864 (Jeff's 60in Vizio at 125%) ────────────────────────────
    let { ctx, pg, errs } = await open(browser, { viewport: { width: 1536, height: 864 } });
    const order = await pg.$$eval('.sec-nav .snav-btn', (bs) => bs.map((b) => b.id));
    ok(JSON.stringify(order) === JSON.stringify(BAR), 'the bar is 301 GUARDIAN, HMAP, INVENTORY, WEATHER, YARD, CAR, STUDIO (INVENTORY split off the map 12-16)', order);
    const lab = await pg.evaluate(() => { const b = document.getElementById('snav-home'); return b ? b.innerText.replace(/\s+/g, ' ').trim() : ''; });
    ok(/301 GUARDIAN/.test(lab), 'tab 1 is labelled 301 GUARDIAN', lab);
    ok(await pg.evaluate(() => !document.getElementById('snav-guardian') && !document.getElementById('section-guardian')), 'there is no separate GUARDIAN tab or section left');
    let st = await state(pg);
    ok(st.sec === 'home' && st.tab.join() === 'snav-home', 'the app LANDS on 301 GUARDIAN', st);
    ok(st.heroGuardian && !st.heroHome, 'the landing hero is the Guardian photo with the 9 live checks', st);
    const cells = await pg.evaluate(() => ['people', 'water', 'electric', 'gas', 'hvac', 'garage', 'doors', 'devices', 'smoke'].filter((k) => { const e = document.getElementById('grd-' + k); return e && e.offsetParent !== null; }).length);
    ok(cells === 9, 'all 9 hero check cells are visible on the landing tab', cells);

    const pos = await pg.evaluate((ORDER) => {
      const sec = document.getElementById('section-home'); if (!sec) return null;
      const all = [...sec.querySelectorAll('*')];
      const find = (k) => k === 'dispatch' ? sec.querySelector('.dispatch-card')
        : k === 'quickActions' ? [...sec.querySelectorAll('.card')].find((c) => c.querySelector('.hive-chip')) : document.getElementById(k);
      return ORDER.map((k) => { const e = find(k); return e && sec.contains(e) ? all.indexOf(e) : -1; });
    }, ORDER);
    ok(pos && pos.every((p) => p >= 0), 'every card is on the merged tab', pos && ORDER.filter((k, i) => pos[i] < 0));
    ok(pos && pos.every((p, i) => i === 0 || p > pos[i - 1]), 'the cards are in the agreed order (life-safety first)', pos);

    const pts = await pg.evaluate(() => {
      const sec = document.getElementById('section-home');
      const q = (s) => sec ? sec.querySelectorAll(s).length : -1;
      return {
        fullPageMapLinks: q('a[href^="/docs/house-plan"]:not([href^="/docs/house-plan/new-"])'),   // the two looks to try are not the map
        hmapButton: !!document.querySelector('#housePlanCard a, #housePlanCard button'),
        beehiveOpeners: document.querySelectorAll('[onclick^="openBeehive()"]').length,
        keyBoxes: ['haTokenPrompt', 'haTokenInline', 'beehiveTokenInline', 'acct-ha-token'].filter((i) => document.getElementById(i)),
        homeStatus: !!document.getElementById('homeStatusCard'),
        guardianRefresh: document.querySelectorAll('button[onclick="loadGuardian()"]').length,
        panic: q('[onclick*="hccPanic()"]'), tstat: !!document.getElementById('tstatCard'), util: !!document.getElementById('utilitiesList'),
        accountsChip: !!document.querySelector('[onclick*="hiveShowAccounts"]'), lux: !!document.getElementById('acct-lux'), bhyve: !!document.getElementById('acct-bhyve'),
        stale: /go to the <b>HOME|on the White House Dispatch card \(HOME\)|Connect Beehive on HOME/i.test(document.body.innerHTML),
      };
    });
    ok(pts.fullPageMapLinks === 0 && pts.hmapButton, '1  one house-map button (HMAP tab); no link that leaves the app', pts);
    ok(pts.beehiveOpeners === 1, '2  one Open Beehive control (was 3)', pts.beehiveOpeners);
    ok(pts.keyBoxes.join() === 'haTokenPrompt', '3  one Beehive key box (was 3)', pts.keyBoxes);
    ok(!pts.homeStatus, '4  the Home Status card is gone');
    ok(pts.panic >= 1 && pts.tstat && pts.util, '5  911 hotspot, thermostat and utilities are all still on the tab', pts);
    ok(pts.guardianRefresh === 1, '7  one Refresh for the Guardian/Smoke/Doors cards (was 3)', pts.guardianRefresh);
    ok(pts.accountsChip && pts.lux && pts.bhyve, 'the ACCOUNTS chip still opens Connected Accounts (LUX + B-Hyve rows kept)', pts);
    ok(!pts.stale, 'no text still says "go to HOME" / "(HOME)" - it is all one tab now');
    await shot(pg, 'guardian-merge-tv-1536.png');
    await layoutChecks(pg, errs, 'TV 1536x864');

    await pg.click('#snav-weather'); await pg.waitForTimeout(300);
    st = await state(pg); ok(st.sec === 'weather' && !st.heroGuardian, 'WEATHER still opens and the Guardian hero hides', st);
    await pg.click('#snav-home'); await pg.waitForTimeout(300);
    st = await state(pg); ok(st.sec === 'home' && st.heroGuardian && st.tab.join() === 'snav-home', 'back on 301 GUARDIAN the Guardian hero returns', st);
    await pg.click('#snav-car'); await pg.waitForTimeout(200);
    await pg.evaluate(() => hccSection('guardian', null)); await pg.waitForTimeout(300);
    st = await state(pg); ok(st.sec === 'home' && st.tab.join() === 'snav-home', "an old call to hccSection('guardian') lands on 301 GUARDIAN", st);
    await pg.click('#snav-yard'); await pg.waitForTimeout(300);
    const jumped = await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /OPEN \/ CLOSE ON GUARDIAN/.test(x.textContent)); if (!b) return 'no button'; b.click(); return 'clicked'; });
    await pg.waitForTimeout(900);
    st = await state(pg);
    const gTop = await pg.evaluate(() => { const g = document.getElementById('garageCard'); return g ? Math.round(g.getBoundingClientRect().top) : null; });
    ok(jumped === 'clicked' && st.sec === 'home' && gTop !== null && gTop < 864 && gTop > -400, 'the garage "OPEN / CLOSE ON GUARDIAN" button lands on the garage card', { jumped, st, gTop });
    const kiosk = await pg.evaluate(() => /KIOSK_SECTIONS = \[[^\]]*guardian/.test(document.documentElement.innerHTML));
    ok(!kiosk, 'the kiosk rotation no longer lists a guardian stop');
    // live walk 12-15: on the landing tab Mailbox/Vacuum/Clock stayed hidden until the 60 s tick,
    // because only opening the old GUARDIAN tab loaded them. beehiveOnline must load them once at boot.
    const boot = await pg.evaluate(() => { const f = String(window.beehiveOnline || ''); return ['loadLights', 'loadGarage', 'loadMail', 'loadVacuum', 'loadClock'].filter((n) => !new RegExp(n + '\\(\\)').test(f)); });
    // live walk 12-15 (peer's TV screenshot): the hero is a permanently DARK photo, but in the light
    // theme `html.light .hs-neutral/.hs-warn/.hs-red` (0,2,1) out-ranked the hero's own colours
    // (0,2,0) and painted DEVICES near-black and WATER dark amber onto it. Every status class must
    // stay light on the hero in BOTH themes. (Light text = relative luminance well above the photo.)
    const heroDark = await pg.evaluate(() => {
      const lum = (rgb) => { const v = rgb.match(/\d+/g).slice(0, 3).map((n) => { n /= 255; return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const el = document.getElementById('grd-devices'), keep = el.className, root = document.documentElement, theme = root.className, bad = [];
      for (const t of ['light', '']) {
        root.className = t;
        for (const c of ['hs-dim', 'hs-ok', 'hs-warn', 'hs-red', 'hs-bad', 'hs-neutral']) {
          el.className = 'hs-val ' + c; const col = getComputedStyle(el).color;
          if (lum(col) < 0.35) bad.push((t || 'dark') + ':' + c + '=' + col);
        }
      }
      el.className = keep; root.className = theme; return bad;
    });
    ok(heroDark.length === 0, 'every hero status colour stays LIGHT on the dark Guardian photo, light theme included', heroDark);
    ok(boot.length === 0,'when Beehive comes online at boot, the Lights/Garage/Mail/Vacuum/Clock cards load at once (not after 60 s)', boot);
    ok(errs.length === 0, 'TV: no page errors after walking the tabs', errs);
    await ctx.close();

    // ── iPad ────────────────────────────────────────────────────────────────
    ({ ctx, pg, errs } = await open(browser, devices['iPad (gen 7)']));
    st = await state(pg); ok(st.sec === 'home' && st.heroGuardian, 'iPad: lands on 301 GUARDIAN with the Guardian hero', st);
    await shot(pg, 'guardian-merge-ipad.png');
    await layoutChecks(pg, errs, 'iPad');
    await ctx.close();

    // ── iPhone ──────────────────────────────────────────────────────────────
    ({ ctx, pg, errs } = await open(browser, devices['iPhone 13']));
    st = await state(pg); ok(st.sec === 'home' && st.heroGuardian, 'iPhone: lands on 301 GUARDIAN with the Guardian hero', st);
    const barFits = await pg.evaluate(() => { const b = document.getElementById('snav-home'); const r = b && b.getBoundingClientRect(); return r ? r.left >= -1 && r.right <= innerWidth + 1 : false; });
    ok(barFits, 'iPhone: the 301 GUARDIAN tab button is on screen');
    await shot(pg, 'guardian-merge-iphone.png');
    await layoutChecks(pg, errs, 'iPhone');
    await ctx.close();
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} GUARDIAN-MERGE CHECK(S) FAILED` : '\nguardian-merge-test.js: clean - HOME + GUARDIAN are one working tab');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
