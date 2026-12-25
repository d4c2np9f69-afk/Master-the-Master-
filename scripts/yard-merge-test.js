#!/usr/bin/env node
// yard-merge-test.js - #357 phase 3: YARD + IRRIGATION are ONE tab, tested as a FEATURE.
//
// Jeff 2026-12-14 10:43 (OPEN_ITEMS #357): "YARD = Yard + Irrigation (MOWER / WATERING switch,
// car-picker pattern; hero photos contain Jeff - no crop)". Phase 3 takes the bar 8 -> 7 tabs;
// phase 2 (HOME + GUARDIAN) takes it to Jeff's 6.
//
// Drives the real index.html (served from disk, every /api/ answered here, every non-GET and every
// outside host aborted) at Jeff's TV size and as an iPhone, and checks what he would see:
//   - the bar is 301 GUARDIAN (HOME+GUARDIAN, phase 2), HMAP / INVENTORY, WEATHER, YARD, CAR, STUDIO - no IRRIGATION tab
//   - YARD opens with a MOWER / WATERING picker at the top; MOWER is the mower page, WATERING the
//     irrigation page, YARD stays lit in the bar for both, and the picker shows on no other tab
//   - leaving YARD and coming back lands on the side last picked (the CAR picker does the same)
//   - the old jump button still reaches the watering page
//   - both hero photos (Jeff is in them) keep their size and `center top` crop
//   - swipe walks the tabs in BAR order, STUDIO included, and treats MOWER and WATERING as one tab
// Exit 0 = clean. Exit 1 = the YARD tab is broken for Jeff.
const path = require('path');
const { chromium, devices } = require('playwright');
const { ORIGIN, serveFromDisk } = require('./lib/disk-origin');
const REPO = path.join(__dirname, '..');

let fails = 0;
const ok = (c, label, got) => { console.log((c ? '  PASS  ' : '  FAIL  ') + label + (c || got === undefined ? '' : '   got: ' + JSON.stringify(got))); if (!c) fails++; };
const BAR = ['snav-home', 'snav-hmap', 'snav-inv', 'snav-weather', 'snav-yard', 'snav-car', 'snav-studio'];   // #357 phase 2: GUARDIAN merged into HOME

async function open(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, opts));
  await ctx.route('**/*', (rt) => {
    const rq = rt.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1' || rq.method() !== 'GET') return rt.abort();
    if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return rt.fallback();
  });
  await serveFromDisk(ctx, REPO);
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await pg.goto(ORIGIN + '/');
  await pg.waitForTimeout(1200);
  await pg.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
  return { ctx, pg, errs };
}
const state = (pg) => pg.evaluate(() => {
  const vis = (id) => { const e = document.getElementById(id); return !!(e && e.offsetParent !== null); };
  const sec = [...document.querySelectorAll('.hcc-section')].find((s) => s.classList.contains('active'));
  const tab = [...document.querySelectorAll('.sec-nav .snav-btn.active')].map((b) => b.id);
  const pick = [...document.querySelectorAll('.yard-pick.active')].map((b) => b.id);
  return { sec: sec ? sec.id.replace('section-', '') : null, tab, pick, picker: vis('yardPicker') };
});
const hero = (pg, id) => pg.evaluate((id) => {
  const img = document.querySelector('#' + id + ' img'); if (!img) return null;
  const r = img.getBoundingClientRect(), cs = getComputedStyle(img);
  return { w: Math.round(r.width), h: Math.round(r.height), pos: cs.objectPosition, shown: img.offsetParent !== null };
}, id);
// Jeff is in both photos. Each hero's box is pinned to the size it had before this change
// (measured on aa66acf at each viewport); the crop must stay top-anchored.
const HERO = { tvYard: null, tvIrr: null, phYard: null, phIrr: null };
try { Object.assign(HERO, require('./yard-merge-hero-baseline.json')); } catch (e) {}
function heroSame(h, want, label) {
  if (process.env.YARD_HERO_RECORD) { console.log('  HERO  ' + label + ' ' + JSON.stringify(h)); return; }
  ok(!!want, label + ' has a recorded baseline size', want);
  ok(h && want && h.shown && Math.abs(h.w - want.w) <= 1 && Math.abs(h.h - want.h) <= 1, label + ' keeps its size' + (want ? ' (' + want.w + 'x' + want.h + ')' : ''), h);
  ok(h && /^(50%|center) (0%|0px|top)$/.test(h.pos), label + ' keeps object-position center top (Jeff stays in frame)', h && h.pos);
}
const goSection = (pg, id) => pg.evaluate((id) => hccSection(id, document.getElementById('snav-' + (id === 'irrigation' ? 'irr' : id))), id);

(async () => {
  const browser = await chromium.launch();
  try {
    // ── TV, 1536x864 ─────────────────────────────────────────────────────────
    let { ctx, pg, errs } = await open(browser, { viewport: { width: 1536, height: 864 } });
    // hero baselines first, through the plain section switcher (works on old and new code alike)
    // (watering first, mower last, so YARD's "side last picked" is MOWER again before the tab checks)
    await goSection(pg, 'irrigation'); await pg.waitForTimeout(300);
    heroSame(await hero(pg, 'hero-irrigation'), HERO.tvIrr, 'TV: the IRRIGATION (watering) hero');
    await goSection(pg, 'yard'); await pg.waitForTimeout(300);
    heroSame(await hero(pg, 'hero-yard'), HERO.tvYard, 'TV: the YARD (mower) hero');
    await goSection(pg, 'home'); await pg.waitForTimeout(300);

    const order = await pg.$$eval('.sec-nav .snav-btn', (bs) => bs.map((b) => b.id));
    ok(JSON.stringify(order) === JSON.stringify(BAR), 'the bar is 301 GUARDIAN, HMAP, INVENTORY, WEATHER, YARD, CAR, STUDIO (7 tabs since INVENTORY split off 12-16; no IRRIGATION, no separate GUARDIAN)', order);
    ok(!/IRRIGATION/i.test(await pg.locator('.sec-nav').innerText()), 'no IRRIGATION button left in the bar');
    let s = await state(pg);
    ok(!s.picker, 'the MOWER / WATERING picker is hidden on HOME', s);

    await pg.locator('#snav-yard').click(); await pg.waitForTimeout(400);
    s = await state(pg);
    ok(s.sec === 'yard' && s.tab.join() === 'snav-yard', 'YARD opens the mower page with YARD lit', s);
    ok(s.picker && s.pick.join() === 'pick-mower', 'the picker shows at the top with MOWER selected', s);
    if (s.picker) {
      const pb = await pg.evaluate(() => { const p = document.getElementById('yardPicker').getBoundingClientRect(), y = document.getElementById('section-yard').getBoundingClientRect(); return { p: Math.round(p.bottom), y: Math.round(y.top) }; });
      ok(pb.p <= pb.y + 1, 'the picker sits ABOVE the page content', pb);
      ok(/MOWER/.test(await pg.locator('#pick-mower').innerText()) && /WATERING/.test(await pg.locator('#pick-water').innerText()), 'the picker reads MOWER / WATERING');
    }

    const clickPick = async (id) => { if (await pg.locator('#' + id).count()) await pg.locator('#' + id).click(); await pg.waitForTimeout(400); };
    await clickPick('pick-water');
    s = await state(pg);
    ok(s.sec === 'irrigation' && s.tab.join() === 'snav-yard', 'WATERING shows the irrigation page and YARD stays lit', s);
    ok(s.picker && s.pick.join() === 'pick-water', 'WATERING is the selected side', s);
    ok(await pg.locator('#irrigationCard').isVisible(), 'the irrigation card is on screen');
    ok(await pg.evaluate(() => window._irrLoaded === true), 'opening WATERING loads the zones (loadIrrigation ran)');

    await pg.locator('#snav-weather').click(); await pg.waitForTimeout(300);
    s = await state(pg);
    ok(s.sec === 'weather' && !s.picker, 'the picker is hidden on WEATHER', s);
    await pg.locator('#snav-yard').click(); await pg.waitForTimeout(300);
    s = await state(pg);
    ok(s.sec === 'irrigation' && s.pick.join() === 'pick-water', 'back to YARD lands on the side last picked (WATERING)', s);
    await clickPick('pick-mower');
    s = await state(pg);
    ok(s.sec === 'yard' && s.pick.join() === 'pick-mower', 'MOWER switches back to the mower page', s);

    await pg.locator('.sec-jump-irr').click(); await pg.waitForTimeout(400);
    s = await state(pg);
    ok(s.sec === 'irrigation' && s.tab.join() === 'snav-yard' && s.pick.join() === 'pick-water', 'the mower page IRRIGATION jump button still reaches WATERING', s);
    ok(await pg.evaluate(() => typeof mowerSync === 'function' && !!document.getElementById('section-yard')), 'the mower page and mowerSync() are still there');
    ok(errs.length === 0, 'no page errors (TV)', errs);
    await ctx.close();

    // ── iPhone ───────────────────────────────────────────────────────────────
    ({ ctx, pg, errs } = await open(browser, devices['iPhone 13']));
    await goSection(pg, 'yard'); await pg.waitForTimeout(300);
    heroSame(await hero(pg, 'hero-yard'), HERO.phYard, 'phone: the YARD (mower) hero');
    await goSection(pg, 'irrigation'); await pg.waitForTimeout(300);
    heroSame(await hero(pg, 'hero-irrigation'), HERO.phIrr, 'phone: the IRRIGATION (watering) hero');
    // Each swipe runs along a row with no sideways scroller under it: the tab bar and strips like
    // the forecast scroll themselves, and the app rightly ignores a swipe an inner scroller consumed.
    const cdp = await ctx.newCDPSession(pg);
    const tp = (x, y) => [{ x, y, id: 1 }];
    const swipe = async (dir) => {
      await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(200);
      // a row with no sideways scroller and no iframe under the whole swipe path
      const y = await pg.evaluate(() => {
        const bad = (x, y) => { let e = document.elementFromPoint(x, y); if (!e || e.tagName === 'IFRAME') return true;
          for (; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if ((o === 'auto' || o === 'scroll') && e.scrollWidth > e.clientWidth + 2) return true; } return false; };
        for (let y = 360; y < innerHeight - 40; y += 20) if (![60, 200, 330].some((x) => bad(x, y))) return y;
        return 600;
      });
      const [a, b, st] = dir === 'left' ? [330, 60, -30] : [60, 330, 30];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(a, y) });
      for (let x = a + st; dir === 'left' ? x >= b : x <= b; x += st) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(x, y + 2) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await pg.waitForTimeout(500);
      return (await state(pg)).tab.join();
    };
    await goSection(pg, 'weather'); await pg.waitForTimeout(300);
    const walk = [];
    for (let i = 0; i < 3; i++) walk.push(await swipe('left'));
    ok(walk.join() === 'snav-yard,snav-car,snav-studio', 'phone: swiping left from WEATHER walks YARD, CAR, STUDIO (bar order, STUDIO reachable)', walk);
    ok((await swipe('right')) === 'snav-car', 'phone: swiping right from STUDIO goes back to CAR');
    await goSection(pg, 'irrigation'); await pg.waitForTimeout(300);
    ok((await swipe('left')) === 'snav-car', 'phone: swiping left from WATERING goes to CAR (one YARD tab, not two)');
    let back = await swipe('right');
    ok(back === 'snav-yard' && (await state(pg)).sec === 'irrigation', 'phone: swiping back right returns to YARD on the WATERING side', [back, (await state(pg)).sec]);
    ok((await swipe('right')) === 'snav-weather', 'phone: swiping right from YARD goes to WEATHER');
    await goSection(pg, 'yard'); await pg.waitForTimeout(300);
    const ov = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(ov <= 1, 'phone: no sideways scroll on YARD', ov);
    ok(errs.length === 0, 'no page errors (phone)', errs);
    await ctx.close();
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} YARD MERGE CHECK(S) FAILED` : '\nALL YARD MERGE CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.message); process.exit(1); });
