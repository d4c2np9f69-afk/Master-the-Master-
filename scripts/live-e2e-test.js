#!/usr/bin/env node
/* live-e2e-test.js — drive the REAL deployed app with a REAL token (2026-09-15)
 *
 * WHY THIS EXISTS
 * ---------------
 * The existing gate is good at components and blind to the whole:
 *   lint-app          — anti-patterns in the source
 *   smoke-test        — the app running from a LOCAL file with MOCKED data
 *   image-fit-audit   — geometry
 *   creds-gate-test   — the app never holds credentials
 *   auth-gate-test    — the server gates every control endpoint
 *
 * Not one of them loads the page that is actually deployed, with the real API behind
 * it. So on 2026-09-15 `fetchWithCreds()` — which feeds BOTH the irrigation card and
 * the LUX card — was rewritten, four deploys went out (v109 → v112), every gate
 * passed, and nothing had opened the live app to see whether irrigation still
 * rendered. That is the exact shape of the failure this project keeps paying for:
 * green components, unexamined feature. See CLAUDE.md, "the two habits".
 *
 * WHAT IT ASSERTS against the deployed site:
 *   1. the A/C card shows a real temperature and is reading the weather station
 *   2. the WEATHER station card shows indoor, outdoor and pressure
 *   3. IRRIGATION renders and does NOT fall back to asking for a login — that
 *      fallback is what a broken credential path looks like from the outside
 *   4. no request URL anywhere carries a credential           (#186)
 *   5. no page errors, no failed requests
 *   6. all six nav sections still open
 *
 * CREDENTIAL: set the environment variable HCC_HA_TOKEN before running. The stored
 * location of that token is recorded in HCC_ACCESS.md §1 — which lives OUTSIDE this
 * repo, because this repo is public. Nothing here names or contains it.
 *
 *     $env:HCC_HA_TOKEN = (Get-Content <the path in HCC_ACCESS.md §1>).Trim()
 *     node scripts/live-e2e-test.js
 *
 * With no token set it SKIPS with exit 0 rather than failing: a missing local secret
 * is not a broken app, and a gate that fails for the wrong reason gets deleted.
 */
const path = require('path');

const TOKEN = (process.env.HCC_HA_TOKEN || '').trim();
if (!TOKEN) {
  console.log('live-e2e-test.js: SKIPPED — HCC_HA_TOKEN not set, cannot drive the live app.');
  console.log('  (the stored location is in HCC_ACCESS.md §1, outside this public repo)');
  process.exit(0);
}
const { chromium } = require(path.join(__dirname, '..', 'node_modules', 'playwright'));
const URL = process.env.HCC_LIVE_URL || 'https://loewenhome.com';

let fails = 0;
const check = (name, ok, detail) => {
  console.log((ok ? '  PASS  ' : '  FAIL  ') + name + (!ok && detail ? '   [' + String(detail).slice(0, 140) + ']' : ''));
  if (!ok) fails++;
};

(async () => {
  console.log('\nlive-e2e-test.js — the deployed app, real data: ' + URL + '\n');
  const browser = await chromium.launch();
  // Jeff's real screen is 1280x720 since the 150% scaling change (#163).
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  await ctx.addInitScript((t) => { try { localStorage.setItem('ha_token', t); } catch (e) {} }, TOKEN);
  // 2026-12-12: THIS GATE WAS WRITING TO THE HOUSE. Loading the app with a token fires service-call
  // POSTs on page load (memory: feedback_live_walk_must_block_posts), so every `--live` gate run sent
  // real commands to HA. A test observes; it never commands. Refuse every non-GET except the
  // read-only /api/template POST the thermostat + station cards render from, and assert it held.
  const blocked = [];
  await ctx.route('**/*', (rt) => {
    const rq = rt.request(), m = rq.method(), u = rq.url();
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return rt.continue();
    if (m === 'POST' && /\/api\/ha\?path=%2Fapi%2Ftemplate$/.test(u)) return rt.continue();
    blocked.push(m + ' ' + decodeURIComponent(u).replace(/^https?:\/\/[^/]+/, '').slice(0, 90));
    return rt.abort('blockedbyclient');
  });
  const writesSent = [];
  const page = await ctx.newPage();
  page.on('requestfinished', r => { if (!/^(GET|HEAD|OPTIONS)$/.test(r.method()) && !/path=%2Fapi%2Ftemplate$/.test(r.url())) writesSent.push(r.method() + ' ' + r.url()); });

  const pageErrors = [], reqUrls = [], failedReqs = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('request', r => reqUrls.push(r.url()));
  page.on('requestfailed', r => failedReqs.push(r.url() + ' :: ' + ((r.failure() || {}).errorText || '')));

  await page.goto(URL + '/?cb=' + Date.now(), { waitUntil: 'domcontentloaded' });
  // 2026-11-04: this waited ONLY for #acBanner to stop saying "Loading A/C", and so it hung
  // the full 45 s and reported HARNESS FAILED against a perfectly correct app on every run
  // since 2026-10-26 (d5e5b10). That commit retired the Sonoff relay card: when the relay is
  // gone AND the real thermostat is answering, acRender() hides #acCard and RETURNS BEFORE it
  // ever writes the banner (index.html:7311), so the banner keeps its initial "Loading A/C"
  // text forever - inside a display:none card. Measured on the live site 2026-11-04 2:46 PM:
  // acCard display=none, acBanner offsetParent=null, 0x0 box, relay="missing", ts_mode="cool".
  // Jeff never sees that text. The app was right and the gate was wrong - the same shape as
  // the 2026-09-17 and 2026-10-19 notes below, for the third time.
  // So the wait now accepts EITHER outcome, because both prove acRender() actually ran:
  //   - the banner resolved           (relay still present, old hardware path)
  //   - or #acCard went display:none  (relay retired, thermostat live - today's house)
  // WHY NOBODY CAUGHT IT FOR 9 DAYS: this gate self-skips with exit 0 when HCC_HA_TOKEN is
  // unset, so the routine "29/29 clean" run never executed it. SESSION_START is literal about
  // this - a SKIP IS NOT A PASS - and running the five by hand is what surfaced it.
  await page.waitForFunction(() => {
    const c = document.getElementById('acCard');
    if (c && c.style.display === 'none') return true;
    const b = document.getElementById('acBanner');
    return b && !/Loading A\/C/.test(b.textContent);
  }, null, { timeout: 45000 });
  await page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });

  const txt = id => page.evaluate(i => { const e = document.getElementById(i); return e ? e.textContent.trim() : ''; }, id);

  // The cooling feature moved cards on 10-26. Assert it where it LIVES now instead of where it
  // used to live: if the relay card is retired, the Meross MTS300 card is the A/C readout, so
  // #tsCur must show a real temperature and #tsBanner must have resolved. If the relay ever
  // comes back the card un-hides by itself and the original two checks re-arm - no edit needed.
  const acHidden = await page.evaluate(() => {
    const c = document.getElementById('acCard');
    return !!(c && c.style.display === 'none');
  });
  if (!acHidden) {
    const acTemp = await txt('acTemp'), acSensor = await txt('acEcho');
    check('A/C card shows a real temperature', /\d+(\.\d+)?°/.test(acTemp), acTemp);
    check('A/C card reads the weather station, not the Echo', /station/i.test(acSensor), acSensor);
  } else {
    const tsCur = await txt('tsCur'), tsBan = await txt('tsBanner');
    console.log('  NOTE  the Sonoff relay card is hidden (relay retired 10-26, thermostat live).'
      + ' Asserting the THERMOSTAT card instead - that is the A/C readout now.');
    check('thermostat card shows a real temperature', /\d+°/.test(tsCur), tsCur);
    check('thermostat banner resolved (not stuck loading)',
      tsBan.length > 0 && !/Loading/i.test(tsBan), tsBan);
  }

  // 2026-09-17: these three asserted on stIndoor/stOutdoor/stPressure and FAILED against a
  // correct app. Those ids belonged to the separate station CARD, which Jeff had deleted on
  // 2026-09-16 06:12 — "I don't want to look in two places for those readings" — when the
  // readings moved onto the WEATHER hero readout. index.html says so in a comment and tells
  // you not to re-add the card; stRender() still writes the st* ids defensively and set()
  // no-ops on a missing element, so nothing errored and the gate just went red forever.
  // A gate that fails on working code is worse than no gate: it trains you to ignore it.
  // Pointed at the hero ids, which is where the feature actually lives now.
  // 2026-10-19: the OUTDOOR assertion is now conditional on the hardware, for the same reason
  // the comment above exists. The Ambient outdoor array died on 10-17 (railing to -40 / 140 F,
  // then to NULL) and this check went red against a perfectly correct app — the cell is SUPPOSED
  // to read "--" then, because Jeff's 2026-09-16 rule is that an outdoor cell with no station
  // reading shows a dash rather than falling back to a forecast. Left as-is it would have been
  // permanently red until he replaced a $40 sensor, and a permanently red gate gets ignored.
  //
  // The INDOOR and PRESSURE checks stay unconditional on purpose: the barometer and the indoor
  // thermo-hygrometer are inside the CONSOLE, a different radio from the pole, and they kept
  // working right through the outdoor failure. Those two going blank is a real app bug — it WAS
  // one, found by this gate on 10-19 and fixed the same morning (see weather-console-gate-test.js).
  // Do not make them conditional too; that would hide the exact bug this caught.
  let outdoorLive = true;
  try {
    const r = await fetch('http://192.168.1.66:8123/api/states/sensor.my_weather_station_temperature',
      { headers: { Authorization: 'Bearer ' + TOKEN } });
    if (r.ok) { const s = await r.json(); outdoorLive = /^-?\d+(\.\d+)?$/.test(s.state); }
  } catch (e) { /* unreachable HA: fall through and assert, so a real outage still shows up */ }

  await page.click('#snav-weather'); await page.waitForTimeout(4000);
  check('station indoor temperature on the hero',  /\d+(\.\d+)?°F/.test(await txt('wxInTemp')),   await txt('wxInTemp'));
  if (outdoorLive) {
    check('station outdoor temperature on the hero', /\d+(\.\d+)?°F/.test(await txt('wxTemp')),   await txt('wxTemp'));
  } else {
    console.log('  NOTE  outdoor temperature SKIPPED — the station\'s outdoor array is not reporting'
      + ' (sensor.my_weather_station_temperature is not numeric). A dash on the hero is CORRECT'
      + ' while that is true; this re-arms by itself when the array is replaced.');
  }
  check('station barometric pressure on the hero', /inHg/.test(await txt('wxPressure')),          await txt('wxPressure'));

  // #357 phase 3: WATERING is a side of the YARD tab. This test drives the DEPLOYED site, which runs one push
  // behind the repo, so it accepts the old IRRIGATION tab only while the live page has no picker yet.
  // Neither present = fail (the click times out).
  const yardSide = async (pick) => {
    if (await page.$('#' + pick)) { await page.click('#snav-yard'); await page.click('#' + pick); }
    else { console.log('  NOTE  live site has no YARD picker yet (deploy pending) - using the old tab'); await page.click(pick === 'pick-water' ? '#snav-irr' : '#snav-yard'); }
  };
  await yardSide('pick-water'); await page.waitForTimeout(6000);
  const irr = await page.evaluate(() => {
    const sec = document.getElementById('section-irrigation');
    const t = sec ? sec.innerText : '';
    return { len: t.length, hasLogin: /log ?in|password|connect your/i.test(t), sample: t.slice(0, 160) };
  });
  check('irrigation section rendered', irr.len > 200, 'len=' + irr.len);
  check('irrigation does NOT fall back to a login prompt', !irr.hasLogin, irr.sample);

  const leaky = reqUrls.filter(u => /[?&](e|p)=[^&]+/.test(u.replace(/[?&]cb=\d+/, '')));
  check('no request URL carries a credential (#186)', leaky.length === 0, leaky.slice(0, 2).join(' | '));

  check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
  const realFails = failedReqs.filter(f => !/favicon|blink|camera_proxy|ERR_BLOCKED_BY_CLIENT/i.test(f));
  console.log('  NOTE  refused ' + blocked.length + ' write(s): ' + [...new Set(blocked)].join(' | ').slice(0, 300));
  check('read-only run: no write reached the server', writesSent.length === 0, writesSent.join(' | '));
  check('no failed requests (camera/Blink excluded — documented upstream limits)',
    realFails.length === 0, realFails.slice(0, 2).join(' | '));

  // #357 phase 3: IRRIGATION is the WATERING side of the YARD tab (picker), not a tab of its own.
  const map = { home: ['home'], weather: ['weather'], yard: ['yard', 'pick-mower'], irrigation: ['yard', 'pick-water'], car: ['car'] };   // #357 phase 2: GUARDIAN is inside HOME
  for (const id of Object.keys(map)) {
    if (map[id][1]) await yardSide(map[id][1]); else await page.click('#snav-' + map[id][0]);
    await page.waitForTimeout(700);
    const vis = await page.evaluate(s => {
      const el = document.getElementById('section-' + s);
      return !!el && getComputedStyle(el).display !== 'none';
    }, id);
    check('section opens: ' + id, vis);
  }

  await browser.close();
  if (fails) { console.log(`\nLIVE E2E FAILED — ${fails} problem(s) on the deployed app.\n`); process.exit(1); }
  console.log('\nlive-e2e-test.js: clean — the deployed app works end to end.\n');
  process.exit(0);
})().catch(e => { console.error('HARNESS FAILED: ' + e.message); process.exit(1); });
