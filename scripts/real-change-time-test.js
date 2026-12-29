#!/usr/bin/env node
/* real-change-time-test.js: "since" is the time of the real change (27 Dec 2026).
   Home Assistant's last_changed moves at every restart, and so did every "since", "OPEN for" and "not answering for" on the map.
   The real app with the map in it, in a made-up house that restarted two hours ago. The recorder's ten days are made up here too:
   a restart in between, never changed, a change while nobody answered, a real change, no answer. No device exists; reading only.
   Usage: node scripts/real-change-time-test.js [--root=<copy of the site>] */
const path = require('path'), { chromium } = require('playwright'), { ORIGIN, serveFromDisk } = require('./lib/disk-origin');
const arg = (n) => (process.argv.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1], ROOT = path.resolve(arg('root') || path.join(__dirname, '..'));
let pass = 0, fails = 0; const must = (n, ok, got) => { if (ok) { pass++; console.log('PASS ' + n); } else { fails++; console.log('FAIL ' + n + '   got: ' + JSON.stringify(got)); } };
const H = 36e5, NOW = Date.now(), t = (h) => NOW - h * H, iso = (ms) => new Date(ms).toISOString(), RESTART = 2;
const FRONT = 'binary_sensor.front_door_contact', DECK = 'binary_sensor.back_deck_door_contact', MAN = 'binary_sensor.garage_man_door_contact', DOWN = 'binary_sensor.garage_door_down_contact', COVER = 'cover.garage_door', LIV = 'light.livingroom_cans', KIT = 'light.kitchen_dining_room_cans', BED = 'light.bedroom_cans', VAC = 'vacuum.sharky', SIG = 'sensor.0xa4c13846705c1def_linkquality';
// [hours ago, state], the oldest first, as the recorder gives them
const PAST = {
  [DECK]: [[240, 'off'], [144, 'on'], [100, 'unavailable'], [99.9, 'unknown'], [99.8, 'on'], [RESTART + .1, 'unavailable'], [RESTART, 'on']],   // opened six days ago, two restarts since
  [FRONT]: [[240, 'on'], [RESTART + .1, 'unavailable'], [RESTART, 'on']],                       // never changed in the ten days
  [MAN]: [[240, 'off'], [60, 'unavailable'], [50, 'on'], [RESTART + .1, 'unavailable'], [RESTART, 'on']],   // it opened while nobody heard it
  [COVER]: [[240, 'open'], [96, 'closing'], [95.9, 'closed'], [RESTART + .1, 'unavailable'], [RESTART, 'closed']],
  [SIG]: [[240, '90'], [9, '96'], [7, '88'], [RESTART + .1, 'unavailable'], [RESTART, '91']],   // the last number came with the restart, not from the sensor
  [KIT]: [[240, 'off'], [30, 'on'], [5, 'off']],
};
(async () => {
  const browser = await chromium.launch(), S = {}, asked = [], errs = [];
  const set = (id, state, a, h) => { S[id] = { entity_id: id, state, attributes: Object.assign({ friendly_name: id.split('.')[1].replace(/_/g, ' ') }, a), last_changed: iso(t(h || RESTART)), last_updated: iso(t(RESTART)), last_reported: iso(NOW) }; };
  set('sun.sun', 'above_horizon', { elevation: 35, azimuth: 200 }); set('zone.home', '0', { latitude: 40, longitude: -90 });
  [DECK, FRONT, MAN].forEach((id) => set(id, 'on', { device_class: 'door' })); set(DOWN, 'off', { device_class: 'garage_door' }); set(SIG, '91'); set(COVER, 'closed', { device_class: 'garage' });
  set(LIV, 'on', { brightness: 128, supported_color_modes: ['brightness'] }); set(KIT, 'off', { supported_color_modes: ['brightness'] }, 5); set(BED, 'unavailable'); set(VAC, 'docked', { battery_level: 80 }); set('climate.hcc_thermostat', 'unavailable'); set('sensor.my_weather_station_inside_temperature', '68');
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', timezoneId: 'America/Chicago' });
    await ctx.route('**/*', (rt) => {
      const rq = rt.request(), u = new URL(rq.url()), p = u.searchParams.get('path') || '', json = (v, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(v) });
      if (u.hostname !== '127.0.0.1') return rt.abort(); if (rq.method() !== 'GET') return p === '/api/template' ? json({}, 400) : rt.abort();
      if (u.pathname === '/api/ha') {
        if (p === '/api/states') return json(Object.values(S)); if (!/^\/api\/history/.test(p)) return json([]);
        const ids = ((p.match(/filter_entity_id=([^&]+)/) || [])[1] || '').split(','), from = Date.parse(p.split('/period/')[1].split('?')[0]); if (/minimal_response/.test(p)) asked.push(ids.join(','));
        if (ids.includes(LIV)) return json({}, 500);
        return json(ids.map((id) => { const l = (PAST[id] || []).map((q) => [t(q[0]), q[1]]), i = l.filter((q) => q[0] <= from).length - 1, w = l.slice(Math.max(0, i)); return w.map((q, k) => Object.assign({ state: q[1], last_changed: iso(Math.max(from, q[0])) }, k ? {} : { entity_id: id })); }).filter((l) => l.length));
      }
      if (u.pathname.startsWith('/api/')) return json({}); return rt.fallback();
    });
    await serveFromDisk(ctx, ROOT); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); await pg.addInitScript(() => localStorage.setItem('ha_token', 'test-token'));
    await pg.goto(ORIGIN + '/'); await pg.waitForTimeout(1500); await pg.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; }); for (let n = -1; n !== asked.length;) { n = asked.length; await pg.waitForTimeout(3000); } asked.length = 0;   // since v209 the door and garage cards of the front page ask for their own times; what counts here is the map
    await pg.evaluate(() => { hccSection('hmap', document.getElementById('snav-hmap')); });
    const fr = await (await pg.$('#hmapFrame')).contentFrame(); await fr.waitForSelector('.h3-pin:not([hidden])', { timeout: 40000 }); await pg.waitForTimeout(1500);
    must('opening the map asks the recorder for no door', !asked.some((a) => /_contact/.test(a)), asked); asked.length = 0;
    const when = (h) => pg.evaluate((ms) => 'since ' + hccWhen(ms), t(h)), card = async (n) => { await fr.evaluate((x) => window.hccTouch.open(x), n); await pg.waitForFunction(() => { const q = document.querySelector('#touchCard .tc-hours'); return q && !/^Reading/.test(q.textContent); }, null, { timeout: 15000 }); await pg.waitForTimeout(1200); return pg.evaluate(() => { const c = document.getElementById('touchCard'), s = c && c.querySelector('.tc-sub'), b = c && c.querySelector('.tc-big'); return { big: b && b.textContent, sub: s && s.getClientRects().length ? s.textContent : '', hours: ((c && c.querySelector('.tc-hours')) || {}).textContent }; }); }, shut = async () => { await fr.evaluate(() => window.hccTouch.shut()); await pg.waitForTimeout(400); };
    let c = await card(41); must('garage: closed since the real closing, four days ago, not since the restart', c.big === 'Closed' && c.sub === await when(95.9), c); await shut();
    must('and that was one request for that one thing', asked.join('|') === COVER, asked);
    c = await card(26); must('deck door: open since it opened six days ago, two restarts later', c.big === 'Open' && c.sub === await when(144), c); must('and its bar still speaks of 24 hours', /^Open 23 h 5\d min.* in the last 24 hours/.test(c.hours), c); await shut();
    c = await card(25); must('front door, no change in the ten days: Open, no since; heard when its signal last changed, not at the restart', c.big === 'Open' && c.sub === (await when(7)).replace('since', 'heard'), c); await shut();
    c = await card(27); must('door that opened while nobody heard it: Open, and no time', c.big === 'Open' && c.sub === '', c); await shut();
    c = await card(18); must('the recorder does not answer: On, and no time', /^On/.test(c.big || '') && c.sub === '', c); await shut();
    c = await card(17); must('a lamp switched off five hours ago: since then', c.big === 'Off' && c.sub === await when(5), c);
    set(KIT, 'on', { brightness: 255, supported_color_modes: ['brightness'] }, .01); await fr.evaluate(() => window.hccLive.again()); await pg.waitForFunction(() => /^On/.test((document.querySelector('#touchCard .tc-big') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => 0); await pg.waitForTimeout(400);
    c = await pg.evaluate(() => { const q = document.getElementById('touchCard'); return [q.querySelector('.tc-big').textContent, q.querySelector('.tc-sub').textContent]; }); must('it goes on while the card is open: since that moment', /^On/.test(c[0]) && c[1] === await when(.01), c); await shut();
    // the other cards with a state, after the same restart: none names the hour of the restart
    { const at = await pg.evaluate((ms) => hccWhen(ms), t(RESTART)), told = []; ['switch.mini_smart_socket11_2_socket_1', 'switch.masterbath_cans', 'switch.bed_lamp_socket_1', 'switch.smart_socket_2_socket_1', 'input_boolean.grandfather_clock'].forEach((id) => set(id, 'on')); set(BED, 'on', { supported_color_modes: ['brightness'] }); await fr.evaluate(() => window.hccLive.again()); await pg.waitForTimeout(900);
      for (const n of [23, 16, 19, 21, 22, 62, 79]) { c = await card(n); told.push([n, c.big, c.sub]); await shut(); } must('seven more cards: each has its state and none the hour of the restart', told.every((x) => x[1]) && !told.some((x) => x[2].includes(at)), told); set(BED, 'unavailable'); }
    // the flat drawing
    asked.length = 0; set(COVER, 'open', { device_class: 'garage' }); PAST[COVER] = [[240, 'closed'], [7, 'opening'], [6.99, 'open'], [RESTART + .1, 'unavailable'], [RESTART, 'open']];
    const flat = async () => { await fr.evaluate(() => { document.body.classList.remove('house3d'); return window.hccLive.again(); }); await pg.waitForTimeout(900); return fr.evaluate(() => [...document.querySelectorAll('#L-life text')].map((e) => e.textContent).filter((x) => /OPEN/.test(x)).sort()); };
    let l = await flat(); must('flat drawing: 6 days, 7.0 h, and two doors without a time', l.join('|') === 'GARAGE DOOR OPEN · 7.0 h|OPEN|OPEN|OPEN · 6 days', l);
    must('one request for all that stands open', asked.length === 1 && [DECK, FRONT, MAN, COVER].every((id) => asked[0].includes(id)), asked);
    await flat(); l = await flat(); must('and none at the next polls', asked.length === 1 && l.includes('OPEN · 6 days'), [asked, l]);
    // what does not answer: the time of that is only the restart's
    l = await fr.evaluate(() => ({ lines: [16, 19, 39].map((n) => (window.hccLive.get(n) || { lines: [] }).lines.join(' ')), need: [].concat(window.hccLive.needs().needs, window.hccLive.needs().look).map((x) => x.text) }));
    must('not answering: said, without a made-up length', l.need.some((x) => /^Thermostat: not answering/.test(x)) && l.lines.some((x) => /unavailable/.test(x)) && !/(answering|unavailable) (for|since)/.test(JSON.stringify(l)), l);
    must('no page errors', !errs.length, errs);
  } finally { await browser.close(); }
  console.log(pass + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
