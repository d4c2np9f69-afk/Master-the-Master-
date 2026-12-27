#!/usr/bin/env node
// guardian-buttons-test.js - HOME's AWAY MODE and TEST ALERTS buttons do what they say, and no button that
// switches something in the house can fail silently.
//
// 2026-12-23. AWAY MODE looked for an "Away" scene that never existed in Home Assistant, so it had never done
// anything. TEST ALERTS wrote a note inside Home Assistant and told the family "your alert path is working"; no
// phone ever got one. And with the house unreachable the relay answers 502, which fetch() counts as success, so the
// garage, light, vacuum, clock, bench and TV buttons did nothing and said nothing. This presses both in the real page and reads every write the app sends. The house is a fixture.
// Usage: node scripts/guardian-buttons-test.js
const path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');

const E = (id, state, attrs) => ({ entity_id: id, state, attributes: attrs || {}, last_changed: '2026-12-10T12:00:00Z', last_updated: '2026-12-10T12:00:00Z' });
const house = (o) => [
  E('light.bedroom_cans', o.on ? 'on' : 'off', { friendly_name: 'Bedroom Cans' }),
  E('light.kitchen_dining_room_cans', 'off', { friendly_name: 'Kitchen Cans' }),
  E('switch.bed_lamp_socket_1', o.on ? 'on' : 'off', { device_class: 'outlet', friendly_name: 'Bed lamp Socket' }),
  E('switch.hot_water_heater_socket_1', 'on', { device_class: 'outlet', friendly_name: 'Hot Water Circulation Pump Socket' }),
  E('light.garage_repeater', 'on', { friendly_name: 'Garage Repeater' }),
  E('switch.ac_relay', 'on', { device_class: 'outlet' }),
  E('binary_sensor.back_deck_door_contact', 'off', { device_class: 'door', friendly_name: 'Back Deck Door Contact' }), E('binary_sensor.garage_man_door_contact', 'off', { device_class: 'door', friendly_name: 'Garage Man Door' }),
  E('binary_sensor.front_door_contact', o.open ? 'on' : 'off', { device_class: 'door', friendly_name: 'Front Door Contact' }),
  E('binary_sensor.garage_door_down_contact', 'off'), E('cover.garage_door', 'closed', { friendly_name: 'Garage Door' }),
];
let fails = 0;
const must = (name, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };

// at: the time at the house. say: answer to the "are you sure" box. fail: paths Home Assistant refuses.
async function press(browser, button, o) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: o.tz || 'America/Chicago' });
  const sent = []; let states = house(o);
  await ctx.route('**/api/**', (rt) => {
    const rq = rt.request(), u = new URL(rq.url()), hp = u.searchParams.get('path') || '';
    const json = (b, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname !== '/api/ha') return json({});
    if (rq.method() !== 'GET' && hp !== '/api/template') {
      const body = JSON.parse(rq.postData() || '{}'); sent.push([hp, body]);
      if ((o.fail || []).some((f) => hp.includes(f))) return json({ message: 'no' }, 500);
      if (hp === '/api/services/homeassistant/turn_off') states = states.map((s) => [].concat(body.entity_id).includes(s.entity_id) ? Object.assign({}, s, { state: 'off' }) : s);
      return json([]);
    }
    return json(hp === '/api/states' ? states : []);
  });
  await serveFromDisk(ctx, REPO);
  const pg = await ctx.newPage(), errs = [], asked = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  pg.on('dialog', (d) => { asked.push(d.message()); return o.say === false ? d.dismiss() : d.accept(); });
  await watchLoads(pg, errs);
  await pg.addInitScript(() => localStorage.setItem('ha_token', 'test-token'));
  await pg.clock.install({ time: new Date(o.at) });
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(2500);
  sent.length = 0; asked.length = 0;                                   // only what the button itself does
  await pg.evaluate((b) => [...document.querySelectorAll('#guardianCard button')].find((x) => x.textContent.includes(b)).click(), button);
  await pg.waitForTimeout(5000);
  const text = await pg.evaluate(() => (document.getElementById('grdModalBody') || {}).innerText || '');
  await ctx.close();
  return { sent: sent.filter((s) => !/\/api\/template/.test(s[0])), asked, text: text.replace(/\s+/g, ' ').trim(), errs };
}

(async () => {
  const browser = await chromium.launch();
  const NOON = '2026-06-10T17:00:00Z', NIGHT = '2026-06-11T04:30:00Z';      // 12:00 PM and 11:30 PM at the house
  try {
    let r = await press(browser, 'AWAY MODE', { at: NOON, on: true });
    must('AWAY: turns off exactly the lights that are on', r.sent.length === 1 && r.sent[0][0] === '/api/services/homeassistant/turn_off' && r.sent[0][1].entity_id.slice().sort().join() === 'light.bedroom_cans,switch.bed_lamp_socket_1', r.sent);
    must('AWAY: asks first, and promises no thermostat change', r.asked.length === 1 && /every light/.test(r.asked[0]) && !/setback|armed/i.test(r.asked[0]), r.asked);
    must('AWAY: then reports lights, doors and garage', /Lights off, doors and garage closed/.test(r.text) && /All off/.test(r.text) && /Garage door Closed/.test(r.text) && !/good night|10 PM/i.test(r.text), r.text);
    must('AWAY: no page errors', r.errs.length === 0, r.errs);
    r = await press(browser, 'AWAY MODE', { at: NOON, on: false, open: true });
    must('AWAY: nothing on -> nothing sent; an open door is named', r.sent.length === 0 && /1 open: Front/.test(r.text) && !/doors and garage closed/.test(r.text), [r.sent, r.text]);
    r = await press(browser, 'AWAY MODE', { at: NOON, on: true, say: false });
    must('AWAY: "Cancel" sends nothing', r.sent.length === 0, r.sent);
    r = await press(browser, 'AWAY MODE', { at: NOON, on: true, fail: ['turn_off'] });
    must('AWAY: a refused switch-off is reported, never an all-clear', /may still be on/.test(r.text) && !/closed/i.test(r.text), r.text);

    r = await press(browser, 'TEST ALERTS', { at: NOON });
    const to = r.sent.map((s) => s[0]).sort().join();
    must('TEST ALERTS: goes to both phones and nowhere else', to === '/api/services/notify/mobile_app_angelas_iphone,/api/services/notify/mobile_app_jeffs_iphone', r.sent);
    must('TEST ALERTS: asks first, and the message says it is only a test', r.asked.length === 1 && r.sent.every((s) => /only a test/.test(s[1].message)), [r.asked, r.sent]);
    must('TEST ALERTS: says Sent, and never claims a phone received it', (r.text.match(/Sent/g) || []).length === 2 && /Look for it/.test(r.text) && !/is working/.test(r.text), r.text);
    r = await press(browser, 'TEST ALERTS', { at: NOON, fail: ['angelas_iphone'] });
    must('TEST ALERTS: one phone refused -> that phone is named', /Angela's iPhone Could not send/.test(r.text) && /Jeff's iPhone Sent/.test(r.text) && /would miss a real alarm/.test(r.text), r.text);
    r = await press(browser, 'TEST ALERTS', { at: NOON, say: false });
    must('TEST ALERTS: "Cancel" sends nothing', r.sent.length === 0, r.sent);
    r = await press(browser, 'TEST ALERTS', { at: NIGHT });
    must('TEST ALERTS: 11:30 PM at the house -> nothing sent, and it says why', r.sent.length === 0 && /quiet hours/.test(r.text), [r.sent, r.text]);
    r = await press(browser, 'TEST ALERTS', { at: NIGHT, tz: 'Asia/Tokyo' });
    must('TEST ALERTS: house time decides, not the phone\'s time zone', r.sent.length === 0 && /quiet hours/.test(r.text), [r.sent, r.text]);

    // Every switching button, with the house unreachable (502) and with it answering.
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    let refuse = true; const sent = [];
    await ctx.route('**/api/**', (rt) => {
      const rq = rt.request(), hp = new URL(rq.url()).searchParams.get('path') || '';
      if (rq.method() !== 'GET' && hp !== '/api/template') { sent.push(hp); return rt.fulfill({ status: refuse ? 502 : 200, contentType: 'application/json', body: '[]' }); }
      return rt.fulfill({ status: 200, contentType: 'application/json', body: hp === '/api/states' ? JSON.stringify(house({ on: true })) : hp.startsWith('/api/states/') ? '{"state":"on","attributes":{}}' : '{}' });
    });
    await serveFromDisk(ctx, REPO);
    const pg = await ctx.newPage(), errs = [], alerts = [];
    pg.on('pageerror', (e) => errs.push(String(e))); pg.on('dialog', (d) => { alerts.push(d.message()); return d.accept(); });
    await watchLoads(pg, errs);
    await pg.addInitScript(() => localStorage.setItem('ha_token', 'test-token'));
    await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
    await pg.waitForTimeout(2500);
    const buttons = [
      ['one light', "lightToggle('light.bedroom_cans', false)"],
      ['ALL OFF', "window._lights = [{ entity_id: 'light.bedroom_cans', attributes: {} }]; lightsAll(false)"],
      ['brightness', "window._dimmable = [{ entity_id: 'light.bedroom_cans' }]; lightsBrightness(50)"],
      ['garage CLOSE', "window._garageEntity = 'cover.garage_door'; garageToggle('close')"],
      ['garage relay', "window._garageEntity = 'switch.garage_garage_door_opener'; garageToggle('open')"],
      ['vacuum', "window._vacEntity = 'vacuum.sharky'; vacDo('start')"],
      ['clock setting', "clockToggle('input_boolean.grandfather_clock')"],
      ['bench power', "studioToggle('switch.garage_fan')"],
      ['Fire TV pause', "fireTvCmd('play_pause')"], ['Fire TV power', "fireTvCmd('power')"],
      ['Apple TV pause', "appleTvCmd('play_pause')"], ['Apple TV power', "appleTvCmd('power')"],
    ];
    for (const down of [true, false]) {
      refuse = down;
      for (const [name, js] of buttons) {
        sent.length = 0; alerts.length = 0;
        await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) t.remove(); });
        await pg.evaluate((code) => { (0, eval)(code); }, js);
        await pg.waitForTimeout(450);
        const t = await pg.evaluate(() => { const x = document.getElementById('toast'); return x ? [x.textContent, getComputedStyle(x).borderTopColor] : null; });
        const told = alerts.concat(t ? [t[0]] : []).filter((x) => /did not confirm/.test(x));
        if (down) must(`house unreachable, ${name}: says so, once${/garage/.test(name) ? ' in a box that has to be closed' : ', in red'}`, sent.length === 1 && told.length === 1 && (/garage/.test(name) ? alerts.length === 1 : t[1] === 'rgb(255, 98, 98)'), [sent.slice(), told, t]);
        else must(`house answering, ${name}: sent once, no warning`, sent.length === 1 && told.length === 0, [sent.slice(), told]);
      }
    }
    // A message shown while a box is open has to be on top of it, and must not catch the taps meant for the box.
    for (const [name, open] of [['a pop-up', "grdShow('Test', '<div style=\"height:70vh\">x</div>')"], ['a form', "showModal('purchase')"], ['the cast box', "document.getElementById('castOv').style.display = 'flex'"]]) {
      await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) t.remove(); });
      const top = await pg.evaluate((code) => { (0, eval)(code); toast('\u26a0 Test'); const t = document.getElementById('toast'), z = (e) => +getComputedStyle(e).zIndex || 0;
        const boxes = [...document.querySelectorAll('body *')].filter((e) => e !== t && getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().height >= innerHeight && e.id !== 'splashScreen' && e.id !== 'kioskUI').map((e) => [e.id || e.className, z(e)]);
        return { toast: z(t), boxes, through: getComputedStyle(t).pointerEvents }; }, open);
      must(`a message shows on top of ${name}`, top.boxes.length > 0 && top.boxes.every((b) => b[1] < top.toast) && top.through === 'none', top);
      await pg.evaluate(() => { grdClose(); closeModal(); document.getElementById('castOv').style.display = 'none'; });
    }
    must('switching buttons: no page errors', errs.length === 0, errs);
    await ctx.close();
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} CHECK(S) FAILED` : '\nALL GUARDIAN BUTTON CHECKS PASS');
  process.exit(fails ? 1 : 0);
})();
