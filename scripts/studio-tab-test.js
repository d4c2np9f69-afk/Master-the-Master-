#!/usr/bin/env node
// studio-tab-test.js — the STUDIO section (#287), tested as a FEATURE, not a component.
//
// WHY THIS GATE EXISTS (Jeff's rule, 2026-09-16: "every mistake gets a test in the gate
// that fails on exactly that mistake, written the same session"):
//   * 2026-11-11 — Jeff: "I know you haven't built the studio tab into the app yet so
//     everything in the studio can be controlled there... especially the testing." He was
//     right on both counts. `grep -coi "studio" index.html` was 0.
//   * While building it, FOUR helper/class names I was about to use did not exist in this
//     app at all (`hccEsc`, `btn-sm`, `wx-ok`/`wx-warn`/`wx-bad`, `var(--line)`). lint and
//     smoke-test BOTH passed with them in place, because neither one opens the tab. A
//     component check cannot see a tab that renders unstyled or throws on open.
//   * It also guards the 08-21 lesson in its own small way: the one-motor rule. The garage
//     door must stay controllable from GUARDIAN only — two cards driving one opener is two
//     code paths and two sets of DOM ids for a thing that physically moves.
//
// It drives the real file at Jeff's real viewport (1536x864 — his 60" Vizio at 125%),
// clicks the tab, then re-opens every OTHER section to catch a regression in hccSection().
//
// Exit 0 = clean. Exit 1 = the tab is broken for Jeff.

const path = require('path');
const os = require('os');
const { chromium } = require('playwright');
// 2026-12-12: the live-cards part is served from disk via route.fulfill (no local http server),
// and every local load that fails is named.
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const SHOT = path.join(os.tmpdir(), 'hcc-studio-tab');   // never inside the repo

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1536, height: 864 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(URL);
  await page.waitForTimeout(1200);
  // The splash overlay sits at z-index 99999 and swallows every click until it fades.
  // Same line creds-gate-test.js and irr-offline-test.js use.
  await page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });

  const fail = [];
  const ok = (cond, label) => {
    console.log((cond ? '  PASS  ' : '  FAIL  ') + label);
    if (!cond) fail.push(label);
  };

  // ── 1. the way in ────────────────────────────────────────────────────────────
  const btn = page.locator('#snav-studio');
  ok((await btn.count()) === 1, 'the STUDIO nav button exists');
  ok(await btn.isVisible(), 'the STUDIO nav button is VISIBLE at 1536x864 (not clipped out of the nav)');
  ok((await btn.innerText()).toUpperCase().includes('STUDIO'), 'the button is labelled STUDIO');

  const sec = page.locator('#section-studio');
  ok((await sec.count()) === 1, 'the #section-studio container exists');
  ok(!(await sec.isVisible()), 'the studio section starts HIDDEN (HOME is the landing tab)');

  // ── 2. the actual feature: clicking it ───────────────────────────────────────
  await btn.click();
  await page.waitForTimeout(900);
  ok(await sec.isVisible(), 'clicking STUDIO actually SHOWS the section');
  ok(await btn.evaluate((b) => b.classList.contains('active')), 'the button goes active');
  ok(!(await page.locator('#section-home').isVisible()), 'HOME hides while STUDIO is open (no stacked sections)');

  const box = await sec.boundingBox();
  ok(box && box.height > 500, 'the section has real rendered height (' + (box ? Math.round(box.height) : 0) + 'px)');

  // ── 3. the content Jeff actually needs on it ─────────────────────────────────
  // .card-title is text-transform:uppercase, so compare case-insensitively — asserting
  // the source casing here failed 5 of 6 on the first run against a tab that was fine.
  const txt = (await sec.innerText()).toUpperCase();
  for (const s of ['Garage Repair Studio', 'Mic & Speaker', 'LCS USB Audio', 'iDea W200', 'Monitor Tree',
                   'Left Before Go-Live', 'VGA cable']) {
    ok(txt.includes(s.toUpperCase()), 'the tab renders "' + s + '"');
  }
  // 2026-12-22: the page still showed the plan from before the lab was built (docs/projects/LAB_GO_LIVE.md is
  // the current one), and "printable sheets" that were bare file paths nobody can open from a phone.
  for (const s of ['hcc-mic-on', 'pink jack', 'Not Yet Proven', 'One Command At Hookup', 'Owed Before This Is Done',
                   'Printable Sheets', '.html', '192.168.']) {
    ok(!txt.includes(s.toUpperCase()), 'superseded: the tab no longer shows "' + s + '"');
  }
  // The bench-power and door cards are display:none until a token exists, and innerText
  // skips hidden subtrees — so they are asserted as PRESENT, not as rendered text.
  ok((await page.locator('#studioPowerCard .card-title').count()) === 1, 'the Bench Power card is built');
  ok((await page.locator('#studioDoorCard .card-title').count()) === 1, 'the Garage Door card is built');

  // ── 4. honesty with no HA token: no fake green, no empty shells ──────────────
  ok(/Log in/i.test(await page.locator('#studioBanner').innerText()),
     'with no HA token the banner says LOG IN, not a green all-clear');
  ok(!(await page.locator('#studioPowerCard').isVisible()), 'the power card stays hidden with no token');
  ok(!(await page.locator('#studioDoorCard').isVisible()), 'the door card stays hidden with no token');

  // ── 5. the handlers exist, and the one-motor rule holds ──────────────────────
  ok(await page.evaluate(() => typeof loadStudio === 'function'), 'loadStudio() is defined');
  ok(await page.evaluate(() => typeof studioToggle === 'function'), 'studioToggle() is defined');
  ok(!/garageToggle\(/.test(await sec.innerHTML()),
     'the studio tab carries NO garage open/close control (one motor, one card)');

  const hs = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok(!(await hs()), 'no horizontal page scroll at 1536x864');
  await page.screenshot({ path: path.join(SHOT, 'studio-1536.png'), fullPage: true });

  // ── 6. REGRESSION — every OTHER section must still open ──────────────────────
  // #357 phase 3: MOWER / WATERING are the two sides of the YARD tab's picker.
  for (const [id, nav, pick] of [['home', 'snav-home'], ['weather', 'snav-weather'], ['yard', 'snav-yard', 'pick-mower'],
                           ['irrigation', 'snav-yard', 'pick-water'], ['car', 'snav-car']]) {
    await page.locator('#' + nav).click();
    if (pick) await page.locator('#' + pick).click();
    await page.waitForTimeout(350);
    ok(await page.locator('#section-' + id).isVisible(), 'REGRESSION: ' + id.toUpperCase() + ' still opens');
  }
  await page.locator('#snav-studio').click();
  await page.waitForTimeout(400);
  ok(await sec.isVisible(), 'STUDIO re-opens after visiting every other tab');

  // ── 7. phone width — he uses this on his phone too ───────────────────────────
  // RELOAD at 390 rather than resizing: a resize leaves the desktop layout's measurements
  // behind and reported a phantom overflow on this gate's first run.
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await phone.goto(URL);
  await phone.waitForTimeout(1200);
  await phone.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
  await phone.locator('#snav-studio').click();
  await phone.waitForTimeout(600);
  const psec = phone.locator('#section-studio');
  ok(await psec.isVisible(), 'the section still renders at 390px phone width');
  ok(!(await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)),
     'no horizontal page scroll at 390px');
  // Nothing in the tab may be CLIPPED on his phone (11-11: a long path was 371 wide in a 352 box), and the
  // cards keep the same side margin as every other section (12-22: they ran edge to edge).
  ok(await phone.evaluate(() => [...document.querySelectorAll('#section-studio .card')].filter((c) => c.offsetParent)
      .every((c) => c.scrollWidth <= c.clientWidth + 1)), 'no studio card is clipped at 390px');
  ok(await phone.evaluate(() => [...document.querySelectorAll('#section-studio .card')].filter((c) => c.offsetParent)
      .every((c) => { const r = c.getBoundingClientRect(); return r.left >= 8 && r.right <= innerWidth - 8; })),
     'studio cards keep a side margin at 390px');
  await phone.screenshot({ path: path.join(SHOT, 'studio-390.png'), fullPage: true });
  await phone.close();

  // ---- #287'S UNPROVEN HALF: THE LIVE HA CARDS ------------------------------------------
  // #287 shipped as "live HA cards unproven until a token exists". The token DOES exist and it
  // authenticates: GET http://192.168.1.66:8123/api/ -> 200 {"message":"API running."}. The real
  // reason the cards were never proven is structural, not missing credentials: everything above
  // loads index.html over file://, and the app's same-origin fetch('/api/ha?path=/api/states')
  // CANNOT run on a file: origin at all. So the HA half of this tab had no way to execute here,
  // and "unproven" quietly meant "untestable by this gate".
  //
  // So: serve the app over HTTP (which is what production does) and answer /api/ha from the REAL
  // house payload, fetched by node. Jeff's token never enters a browser - the page's ha_token is
  // a dummy string whose only job is to make getHaToken() truthy, and the relay holds the real
  // credential, exactly the division /api/ha exists for.
  //
  // SELF-SKIPS when Beehive is unreachable or there is no token file on this machine, like the
  // other live gates - a gate that fails because the house is asleep teaches nobody anything.
  const fs = require('fs');
  const ROOT = path.join(__dirname, '..');
  let live = null;
  try {
    const tok = fs.readFileSync('C:/Users/jeffl/HCC-secrets/ha_backup_token.txt', 'utf8').trim();
    const r = await fetch('http://192.168.1.66:8123/api/states', {
      headers: { Authorization: 'Bearer ' + tok }, signal: AbortSignal.timeout(15000),
    });
    if (r.ok) { const j = await r.json(); if (Array.isArray(j) && j.length) live = j; }
  } catch (_) { live = null; }

  if (!live) {
    console.log('\n-- live HA cards: SKIPPED (Beehive unreachable, or no token on this machine) --');
  } else {
    console.log('\n-- the live HA cards, against ' + live.length + ' REAL house entities --');
    const hctx = await browser.newContext({
      viewport: { width: 1536, height: 864 }, serviceWorkers: 'block',
    });
    await hctx.addInitScript(() => {
      try { localStorage.setItem('ha_token', 'GATE-FIXTURE-NOT-A-REAL-TOKEN'); } catch (e) {}
    });
    // /api/ha answers the live payload; any other /api/ is 404 (as the old server did).
    // NB: this file's `const URL = 'file://...'` shadows the URL constructor - parse by hand.
    await hctx.route('**/api/**', (rt) => {
      const pathname = rt.request().url().replace(/^https?:\/\/[^/]+/, '').split('?')[0];
      if (pathname === '/api/ha') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(live) });
      return rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    });
    await serveFromDisk(hctx, ROOT);
    const hp = await hctx.newPage();
    const herrs = [];
    hp.on('pageerror', (e) => herrs.push(e.message));
    await watchLoads(hp, herrs);
    hp.on('dialog', (d) => d.accept());
    await hp.goto(ORIGIN + '/');
    await hp.waitForTimeout(1500);
    await hp.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
    await hp.locator('#snav-studio').click();
    await hp.waitForTimeout(3000);

    const shown = await hp.evaluate(() => {
      const g = (id) => document.getElementById(id);
      const vis = (el) => !!el && el.offsetParent !== null;
      return {
        fanVisible: vis(g('studioFan')), fan: Array.from(document.querySelectorAll('#studioFan .gfan-b button')).map((b) => b.textContent.trim()),
        powerVisible: vis(g('studioPowerCard')),
        doorVisible: vis(g('studioDoorCard')),
        powerText: (g('studioPowerList') || {}).textContent || '',
        doorText: (g('studioDoorRows') || {}).textContent || '',
        banner: (g('studioBanner') || {}).textContent || '',
        bannerClass: (g('studioBanner') || {}).className || '',
        connColor: g('studioConn') ? getComputedStyle(g('studioConn')).color : '',
        buttons: Array.from(document.querySelectorAll('#studioPowerList button')).map((b) => b.textContent.trim()),
      };
    });

    // Ground truth taken from the live payload itself, not from the app's own opinion.
    // the name as HOME shows it too: one space between words, and no "Socket" on the end
    const fname = (o) => ((o.attributes || {}).friendly_name || o.entity_id).replace(/\s+/g, ' ').replace(/ Socket( \d+)?$/i, '').trim();
    const benchish = (o) => {
      const id = o.entity_id, fn = String((o.attributes || {}).friendly_name || '').toLowerCase();
      const re = /garage|(^|[^a-z])shed([^a-z]|$)|bench|workshop|studio/;   // the word shed, not "hushed"
      return re.test(id) || re.test(fn);
    };
    const FAN = 'switch.mini_smart_socket11_2_socket_1';   // has its own card with the minutes (2026-12-26), so it is no plain switch here
    ok(shown.fanVisible && shown.fan.join('|') === '10min|15min|30min|Onno end', 'the garage fan and ionizer has its card with 10, 15, 30 and On (' + shown.fan.join('|') + ')');
    const expectPower = live.filter((o) => /^(switch|light)\./.test(o.entity_id) && benchish(o)
      && !/door_opener|_opener$|motion_detection|_repeater$/.test(o.entity_id) && o.entity_id !== FAN);
    const mustNotShow = live.filter((o) => /^(switch|light)\./.test(o.entity_id) && benchish(o)
      && /door_opener|_opener$|motion_detection|_repeater$/.test(o.entity_id));

    ok(shown.powerVisible === expectPower.length > 0, 'BENCH POWER card stands there when there is something on it, and only then');
    ok(expectPower.every((o) => shown.powerText.indexOf(fname(o)) !== -1),
       'every live bench device is on screen by its real name — ' +
       expectPower.map(fname).join(', '));
    ok(shown.buttons.length === expectPower.length &&
       shown.buttons.every((t) => t === 'TURN ON' || t === 'TURN OFF'),
       'each one has exactly one ON/OFF control (' + shown.buttons.join('|') + ')');
    ok(!/socket/i.test(shown.powerText), 'no name ends in "Socket", the same as on HOME');
    // THE ONE-MOTOR RULE, now checked against the real house instead of a fixture: the door
    // relay, the camera's motion switch and the mesh repeater must never appear as bench power.
    // A toggle next to the door opener would MOVE JEFF'S GARAGE DOOR from the studio tab.
    ok(mustNotShow.length > 0 && mustNotShow.every((o) => shown.powerText.indexOf(fname(o)) === -1),
       'the door opener, camera-motion switch and repeater are NOT listed as bench power — ' +
       mustNotShow.map((o) => o.entity_id).join(', '));
    ok(/\d/.test(shown.banner) && !/Loading/.test(shown.banner),
       'the banner reports a real device count, not a stuck spinner — "' + shown.banner.trim() + '"');
    ok(!/wx-load/.test(shown.bannerClass), 'the banner left the loading state (class ' + shown.bannerClass + ')');
    ok(shown.doorVisible && /closed|open|Closed|Open|on|off/.test(shown.doorText),
       'the read-only door/motion card renders live state');
    ok(herrs.length === 0, 'zero page errors / failed local loads while the live cards rendered' +
       (herrs.length ? ' — ' + JSON.stringify(herrs.slice(0, 2)) : ''));

    await hp.screenshot({ path: path.join(SHOT, 'studio-live-cards.png'), fullPage: true });
    await hctx.close();
  }

  ok(errs.length === 0, 'ZERO uncaught page errors across every tab' +
     (errs.length ? ' — ' + JSON.stringify(errs.slice(0, 3)) : ''));

  await browser.close();
  if (fail.length) {
    console.log('\nSTUDIO TAB GATE FAILED — ' + fail.length + ' problem(s):\n  - ' + fail.join('\n  - '));
    process.exit(1);
  }
  console.log('\nstudio-tab-test.js: clean — the STUDIO tab opens, renders and breaks nothing.');
})().catch((e) => { console.error('studio-tab-test.js CRASHED: ' + e.message); process.exit(1); });
