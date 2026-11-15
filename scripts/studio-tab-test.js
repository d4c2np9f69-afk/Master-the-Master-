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
  for (const s of ['Garage Repair Studio', 'hcc-mic-on', 'Monitor Tree',
                   'Printable Sheets', 'Owed Before This Is Done']) {
    ok(txt.includes(s.toUpperCase()), 'the tab renders "' + s + '"');
  }
  // The bench-power and door cards are display:none until a token exists, and innerText
  // skips hidden subtrees — so they are asserted as PRESENT, not as rendered text.
  ok((await page.locator('#studioPowerCard .card-title').count()) === 1, 'the Bench Power card is built');
  ok((await page.locator('#studioDoorCard .card-title').count()) === 1, 'the Garage Door card is built');

  // ── 4. honesty with no HA token: no fake green, no empty shells ──────────────
  ok(/Connect Beehive/i.test(await page.locator('#studioBanner').innerText()),
     'with no HA token the banner says CONNECT BEEHIVE, not a green all-clear');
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
  for (const [id, nav] of [['home', 'snav-home'], ['weather', 'snav-weather'], ['irrigation', 'snav-irr'],
                           ['yard', 'snav-yard'], ['guardian', 'snav-guardian'], ['car', 'snav-car']]) {
    await page.locator('#' + nav).click();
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
  // The repo paths in the Sheets card are long single tokens. Without wrapping they are
  // CLIPPED on his phone (measured scrollWidth 371 vs clientWidth 352 on 11-11) — he could
  // not read the filename he is supposed to open. This asserts they wrap.
  ok(await phone.evaluate(() => {
      const d = document.getElementById('studioSheets');
      return !!d && d.scrollWidth <= d.clientWidth + 1;
    }), 'the Sheets card file paths WRAP at 390px instead of being clipped');
  await phone.screenshot({ path: path.join(SHOT, 'studio-390.png'), fullPage: true });
  await phone.close();

  ok(errs.length === 0, 'ZERO uncaught page errors across every tab' +
     (errs.length ? ' — ' + JSON.stringify(errs.slice(0, 3)) : ''));

  await browser.close();
  if (fail.length) {
    console.log('\nSTUDIO TAB GATE FAILED — ' + fail.length + ' problem(s):\n  - ' + fail.join('\n  - '));
    process.exit(1);
  }
  console.log('\nstudio-tab-test.js: clean — the STUDIO tab opens, renders and breaks nothing.');
})().catch((e) => { console.error('studio-tab-test.js CRASHED: ' + e.message); process.exit(1); });
