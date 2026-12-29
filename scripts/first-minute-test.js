// first-minute-test.js - the first minute on a phone for somebody who rarely opens the app (2026-12-25).
// Not logged in, a tap on the front page led to an empty card or to "Log in on 301 GUARDIAN first", and there was nothing to
// log in with on the first screen. Right after the PIN the thermostat still said "Log in". Tested as it is used: a phone, a
// made-up house, a made-up PIN, a pretend login. Nothing reaches the real house.
// Run: node scripts/first-minute-test.js [--root <checkout>]
const path = require('path');
const { chromium } = require('playwright');
const { ORIGIN, serveFromDisk } = require('./lib/disk-origin');
const pretend = require('./pretend-store.js');
const at = process.argv.indexOf('--root'), ROOT = at > 0 ? path.resolve(process.argv[at + 1]) : path.join(__dirname, '..');

let bad = 0, good = 0;
const check = (what, ok, got) => { ok ? good++ : bad++; console.log((ok ? '  ok   ' : '  FAIL ') + what + (ok ? '' : '   got: ' + JSON.stringify(got))); };
const T = (id, state, attributes = {}) => { const t = new Date(Date.now() - 6e6).toISOString(), n = new Date().toISOString(); return { entity_id: id, state, attributes, last_changed: t, last_updated: n, last_reported: n }; };
const HOUSE = () => [T('binary_sensor.test_hall_smoke_alarm', 'off', { device_class: 'smoke', friendly_name: 'Hall Smoke' }),
  T('binary_sensor.front_door_contact', 'off', { device_class: 'door', friendly_name: 'Front Door' }), T('binary_sensor.back_deck_door_contact', 'off', { device_class: 'door', friendly_name: 'Back Deck Door' }), T('binary_sensor.garage_man_door_contact', 'off', { device_class: 'door', friendly_name: 'Garage Man Door' }), T('binary_sensor.test_sink_leak', 'off', { device_class: 'moisture', friendly_name: 'Test Sink Leak' }),
  T('cover.test_garage_door', 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }), T('binary_sensor.garage_door_down_contact', 'off', { device_class: 'garage_door', friendly_name: 'Garage Door Down' }), T('light.test_lamp', 'off', { friendly_name: 'Lamp' }),
  T('climate.hcc_thermostat', 'heat', { friendly_name: 'Thermostat', current_temperature: 60, temperature: 70, hvac_action: 'heating', hvac_modes: ['off', 'heat', 'cool'] }),
  T('person.test_one', 'home', { friendly_name: 'Person One' }), T('person.test_two', 'not_home', { friendly_name: 'Person Two' })];

(async () => {
  const browser = await chromium.launch(), wrote = [];
  const open = async (o = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', timezoneId: 'America/Chicago' });
    const auth = pretend.login(), errs = [];
    await ctx.route('**/*', (r) => r.request().url().startsWith(ORIGIN) ? r.fallback() : r.abort());
    await ctx.route('**/api/**', async (r) => {
      const u = new URL(r.request().url()), p = u.pathname === '/api/ha' ? u.searchParams.get('path') : u.pathname;
      const j = (b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: typeof b === 'string' ? b : JSON.stringify(b) }).catch(() => {});
      if (p === '/api/auth') { const a = auth(r.request().postData()); return j(a.body, a.status); }
      if (/^\/api\/services\//.test(p)) { wrote.push(p); return j([]); }
      if (p === '/api/alerts') return j({ ok: true, alerts: [] });
      if (p === '/api/private') return j({}, o.refused ? 401 : 200);
      if (p === '/api/template') return j({ ts_cur: 60, ts_set: 70, ts_mode: 'heat', ts_act: 'heating' });
      if (p === '/api/states') return o.down ? j({}, 502) : j(HOUSE());
      return j(p.startsWith('/api/history') ? [] : {});
    });
    await serveFromDisk(ctx, ROOT);
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => { if (!/localStorage/.test(e)) errs.push(String(e)); });
    await pg.addInitScript((k) => { sessionStorage.setItem('hcc_splash', '1'); if (k) { localStorage.setItem('ha_token', 'made-up'); localStorage.setItem('ctrl_token', 'made-up'); } }, !!o.key);
    await pg.goto(ORIGIN + '/', { waitUntil: 'load' }); await pg.waitForTimeout(700);
    return { ctx, pg, errs };
  };
  // What a person has in front of them: the popup, the sheet, or the page.
  const front = (pg) => pg.evaluate(() => { const m = document.querySelector('#grdModal.show'), s = document.querySelector('#sheetOv.show');
    return { what: m ? (document.getElementById('famPad') ? 'number pad' : 'popup') : s ? 'sheet:' + [...document.getElementById('sheetBody').children].map((e) => e.id).join() : 'page', text: (m || s || document.body).innerText.replace(/\s+/g, ' ').slice(0, 400) }; });
  const until = async (pg, f, a, ms = 7000) => { try { await pg.waitForFunction(f, a, { timeout: ms }); return true; } catch (e) { return false; } };
  const tile = (pg, k) => pg.evaluate((i) => document.getElementById('grd-' + i).closest('button').click(), k);
  const pin = async (pg) => { if ((await front(pg)).what === 'number pad') await pretend.type(pg, '4071'); };

  console.log('-- logged in once, and the house no longer accepts it: the private rows ask for a login');
  { const { ctx, pg } = await open({ key: true, refused: true });
    await pg.evaluate(() => { PRIV = null; PRIV_BUSY = false; privLoad(); }); await pg.waitForTimeout(500);
    const say = await pg.evaluate(() => document.querySelector('[data-priv="ford_vin"]').textContent);
    check('it says "Log in to see it", not "Could not load it"', say === 'Log in to see it', say); await ctx.close(); }

  console.log('-- not logged in: the first screen');
  { const { ctx, pg, errs } = await open();
    const a = await pg.evaluate(() => { const b = [...document.querySelectorAll('#fdNeeds button')].find((e) => /log in/i.test(e.textContent)), r = b && b.getBoundingClientRect();
      return { b: !!b, bottom: r && r.bottom, h: r && r.height, say: document.getElementById('fdSay').textContent + ' ' + document.getElementById('fdSub').textContent, heat: document.getElementById('grd-hvac').closest('button').innerText }; });
    check('LOG IN is on the first screen, big enough for a thumb', a.b && a.bottom <= 844 && a.h >= 44, a);
    check('it says it in plain words, without "key" or "connected"', /log in/i.test(a.say) && !/\bkey\b|connected/i.test(a.say), a.say);
    check('the heat tile says heat', /heat/i.test(a.heat), a.heat);
    const words = await pg.evaluate(() => { document.querySelectorAll('.hcc-section').forEach((s) => { s.style.display = 'block'; }); const t = document.body.innerText; document.querySelectorAll('.hcc-section').forEach((s) => { s.style.display = ''; });
      return [...new Set(t.match(/sign in to \w+|log in on 301 guardian[^\n]*|check your token[^\n]*|connect to beehive/gi) || [])]; });
    check('one word for it everywhere, and no page sends you to another page to log in', !words.length, words);
    if (a.b) { await pg.click('#fdNeeds button:has-text("LOG IN")'); await pg.waitForTimeout(300); }
    check('a tap on it opens the number pad', (await front(pg)).what === 'number pad', await front(pg));
    await pin(pg); const done = await until(pg, () => !document.querySelector('#grdModal.show') && /All is well/.test(document.getElementById('fdSay').textContent));
    check('after the PIN the answer is there: "All is well."', done, await front(pg));
    const sign = await pg.evaluate(() => [...document.querySelectorAll('#fdNeeds button')].map((b) => b.textContent));
    check('and LOG IN is gone', !sign.some((t) => /log in/i.test(t)), sign);
    check('the thermostat shows the temperature, and no longer asks for a login', await until(pg, () => !/log in/i.test(document.getElementById('tsBanner').textContent + document.getElementById('acBanner').textContent) && /60/.test(document.getElementById('tstatCard').textContent), null, 4000), await pg.evaluate(() => document.getElementById('tsBanner').textContent));
    check('no page errors', !errs.length, errs); await ctx.close(); }

  console.log('-- not logged in: a tap on a tile asks for the PIN, and then shows what was tapped');
  for (const [k, want] of [['doors', 'sheet:doorsCard'], ['garage', 'sheet:garageCard'], ['hvac', 'sheet:tstatCard'], ['smoke', 'sheet:smokeCard'], ['people', 'popup']]) {
    const { ctx, pg, errs } = await open(); await tile(pg, k); await pg.waitForTimeout(400);
    const a = await front(pg); await pin(pg);
    const ok = await until(pg, (w) => { const s = document.querySelector('#sheetOv.show'), m = document.querySelector('#grdModal.show'); return w === 'popup' ? m && /Person One/.test(m.innerText) : s && !m && document.getElementById('sheetBody').querySelector('#' + w.slice(6)); }, want, 12000);
    const b = await front(pg);
    check(k + ': number pad, then ' + (k === 'people' ? 'who is home' : 'the card'), a.what === 'number pad' && ok && !/CHANGE THE PIN/.test(b.text), [a.what, b]);
    if (errs.length) check(k + ': no page errors', false, errs); await ctx.close();
  }

  console.log('-- not logged in: the other buttons');
  for (const [name, go, then] of [['Night Check', 'guardianNightCheck()', /garage/i], ['Fire TV', 'fireTvOpen()', null], ['System Details', 'guardianDetails()', /person/i]]) {
    const { ctx, pg } = await open(); await pg.evaluate(go); await pg.waitForTimeout(400); const a = await front(pg); await pin(pg);
    const ok = !then || await until(pg, (r) => { const m = document.querySelector('#grdModal.show'); return m && !document.getElementById('famBox') && new RegExp(r, 'i').test(m.innerText); }, then.source);
    check(name + ': number pad' + (then ? ', then the answer' : ''), a.what === 'number pad' && ok, [a, (await front(pg)).text]); await ctx.close();
  }
  { // These two switch something or send something: the PIN alone must not start them.
    const { ctx, pg } = await open(); const asked = []; pg.on('dialog', (d) => { asked.push(d.message()); d.dismiss(); });
    for (const go of ['guardianAwayMode()', 'guardianTestAlerts()', 'carFlashLights()']) {
      await pg.evaluate(() => { localStorage.removeItem('ha_token'); localStorage.removeItem('ctrl_token'); }); await pg.evaluate(go); await pg.waitForTimeout(400);
      if (go === 'guardianAwayMode()') check('Away Mode: number pad', (await front(pg)).what === 'number pad', await front(pg));
      await pin(pg); await pg.waitForTimeout(700); await pg.evaluate(() => grdClose());
    }
    check('Away Mode, Test Alerts and Flash Lights do nothing by themselves after a login', !asked.length && !wrote.length, [asked, wrote]); await ctx.close(); }
  { const { ctx, pg } = await open(); await tile(pg, 'doors'); await pg.waitForTimeout(400); await pg.evaluate(() => grdClose()); await pg.waitForTimeout(600);
    check('closing the number pad leaves you on the front page', (await front(pg)).what === 'page', await front(pg)); await ctx.close(); }

  console.log('-- logged in: nothing changed');
  { const { ctx, pg, errs } = await open({ key: true }); await until(pg, () => /All is well/.test(document.getElementById('fdSay').textContent));
    await tile(pg, 'doors'); await pg.waitForTimeout(300); const a = await front(pg);
    check('one tap on Doors opens the doors', a.what === 'sheet:doorsCard' && /Front.*Closed/i.test(a.text), a);
    check('no page errors', !errs.length, errs); await ctx.close(); }
  console.log('-- logged in, the house does not answer');
  { const { ctx, pg } = await open({ key: true, down: true }); await pg.evaluate(() => { window.haFetch = () => Promise.reject(new Error('down')); loadLights(); });
    await until(pg, () => /answering|unreachable/i.test(document.getElementById('lightsBanner').textContent));
    const a = await pg.evaluate(() => ({ lights: document.getElementById('lightsBanner').textContent, sign: [...document.querySelectorAll('#fdNeeds button')].some((b) => /log in/i.test(b.textContent)) }));
    check('it says so, and does not send you to look for a "token" or to log in', /not answering/.test(a.lights) && !/token/i.test(a.lights) && !a.sign, a); await ctx.close(); }

  await browser.close();
  console.log(`\n${good} ok, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
