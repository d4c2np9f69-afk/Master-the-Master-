#!/usr/bin/env node
// front-door-test.js - the first screen of 301 GUARDIAN answers one question: is the house all right? (2026-12-23)
//
// The sentence     all is well / one thing / a warning / an alarm / no contact / not connected. It may never say "All is
//                  well" over an alarm that has gone quiet, a missing answer, or a house nobody has asked yet.
// The tiles        nine, all on the first screen of a phone, with the number behind the word.
// The sheet        a tile brings its real card (not a copy) and Done puts it back where it was; Escape, another tab and a
//                  pull on the bar close it too.
// The rows         every card without a tile has a row that says what the card says.
// The tabs         seven, at the bottom of a phone at all times, with nothing floating over them.
// The charts       climate, electric, water, gas and the station, from the stored statistics only; "today" is said only when the
//                  meter has reported today, and touching one opens its history.
// The rain         falls on the photo only while the weather station measures it.
// iPad             five seldom used cards are rows that open in the sheet; the page is shorter by them; the rest stays in place.
// TV               keeps the page it had: all cards in place, the jump row, no sheet.
//
// The page comes from disk. The house is made up, every answer is written here, and nothing reaches the live site.
// Usage: node scripts/front-door-test.js [--root <dir>] [--shots <dir>]
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const ROOT = path.resolve(arg('--root') || path.join(__dirname, '..')), SHOTS = arg('--shots');

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (got === undefined ? '' : '  -> ' + JSON.stringify(got).slice(0, 400))); } };

const NOON = '2026-06-10T17:00:00Z', NIGHT = '2026-06-11T03:30:00Z';   // 12:00 PM and 10:30 PM at the house
const thing = (at) => (entity_id, state, attributes) => ({ entity_id, state: String(state), attributes: attributes || {}, last_changed: at, last_updated: at, last_reported: at });
function house(o, at) {
  const T = thing(at);
  return [
    ...['Hall', 'Kitchen'].map((r) => T(`binary_sensor.test_${r}_smoke_alarm`.toLowerCase(), o.smoke === 'gone' ? 'unavailable' : o.smoke === r ? 'on' : 'off', { device_class: 'smoke', friendly_name: r + ' Smoke' })),
    T('binary_sensor.test_sink_leak', o.leak ? 'on' : 'off', { device_class: 'moisture', friendly_name: 'Test Sink Leak' }),
    T('binary_sensor.garage_man_door_contact', 'off', { device_class: 'door', friendly_name: 'Garage Man Door' }),
    ...['Front', 'Back'].map((r) => T(r === 'Front' ? 'binary_sensor.front_door_contact' : 'binary_sensor.back_deck_door_contact', o.lostdoor && r === 'Back' ? 'unavailable' : o.open === r ? 'on' : 'off', { device_class: 'door', friendly_name: r + ' Door' })),
    T('light.test_lamp', 'on', { friendly_name: 'Lamp' }), T('light.test_desk', 'off', { friendly_name: 'Desk' }),
    T('cover.test_garage_door', o.garage || 'closed', { device_class: 'garage', friendly_name: 'Garage Door' }), T('binary_sensor.garage_door_down_contact', o.garage === 'open' ? 'on' : 'off', { device_class: 'garage_door', friendly_name: 'Garage Door Down' }),   // the contact carries the state of the cover; without it the app says "not answering" (since v207)
    T('climate.hcc_thermostat', o.mode || 'heat', { friendly_name: 'Thermostat', current_temperature: 66, temperature: 65, hvac_action: 'idle' }),
    T('vacuum.test_robot', 'docked', { friendly_name: 'Robot' }),
    T('sensor.water_flow', '1.5', { unit_of_measurement: 'gal/min' }),
    ...(o.station === 'gone' ? [] : [Object.assign(T('sensor.my_weather_station_inside_temperature', o.station === 'silent' ? 'unavailable' : '68.6'), o.station === 'old' ? { last_updated: new Date(Date.parse(at) - 2 * 36e5).toISOString(), last_reported: new Date(Date.parse(at) - 2 * 36e5).toISOString() } : { last_changed: new Date(Date.parse(at) - 9 * 36e5).toISOString() })]),   // steady for nine hours, and it reports
    T('sensor.my_weather_station_temperature', '47.4'), T('sensor.my_weather_station_precipitation_intensity', o.rain || '0.0'), T('sensor.my_weather_station_max_gust', '12'),
  ].filter((s) => !(o.smoke === 'none' && /smoke/.test(s.entity_id)));
}
// Stored statistics: a counter that grows by a known amount every hour or day, or a line that goes up and down.
function stats(q, now, o) {
  const id = q.get('statistic_id'), day = q.get('period') === 'day', step = day ? 864e5 : 36e5, out = [], end = +now - (o.quiet && /gallons|ccf/.test(id) ? 2 * 864e5 : 0); let sum = 1000;
  const mid = Date.parse('2026-06-10T05:00:00Z');
  for (let t = day ? mid - 90 * 864e5 : Math.floor(+now / 36e5) * 36e5 - 200 * 36e5; t <= end; t += step) {
    sum += /gallons/.test(id) ? 120 : /ccf/.test(id) ? .25 : 1;
    if (t < Date.parse(q.get('start_time'))) continue;
    const v = /inside/.test(id) ? 66 : /pressure/.test(id) ? 29.9 + (t - +now) / 36e5 * .01 : 40 + 10 * Math.sin(t / 864e5 * 6.28);
    out.push(/gallons|ccf|smarthub/.test(id) ? { start: new Date(t).toISOString(), sum } : { start: new Date(t).toISOString(), mean: v, min: v - 1, max: v + 1 });
  }
  return out;
}
const ALERT = (event) => ({ event, headline: event, severity: 'Severe', description: '* WHAT...Test.\n\n* WHEN...Until 9 PM CDT this evening.\n\n* IMPACTS...Test.', areaDesc: 'Robertson' });

async function open(browser, o = {}, size = [390, 844]) {
  const at = o.at || NOON, phone = size[0] < 768;
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: size[0] < 1100, isMobile: phone, reducedMotion: o.still ? 'reduce' : 'no-preference', serviceWorkers: 'block', timezoneId: o.tz || 'America/Chicago' });
  const api = { down: !!o.down, o }, errs = []; let answer; const asked = new Promise((r) => { answer = r; });   // the house answers after the first look
  await ctx.route('**/*', (rt) => (rt.request().url().startsWith(ORIGIN) ? rt.fallback() : rt.abort()));
  await ctx.route('**/api/**', async (rt) => {
    const u = new URL(rt.request().url()), json = (body, status = 200) => rt.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }).catch(() => {});
    if (rt.request().method() !== 'GET') return rt.abort();
    await asked;
    if (u.pathname === '/api/alerts') return o.noweather ? json({}, 502) : json({ ok: true, alerts: (o.alerts || []).map(ALERT) });
    if (u.pathname === '/api/ha-stats') return json({ statistics: o.stats ? stats(u.searchParams, new Date(at), o) : [] });
    if (u.pathname !== '/api/ha') return json({});
    if (api.down) return json({ error: 'no' }, 502);
    const p = u.searchParams.get('path') || '', states = house(api.o, new Date(new Date(at) - 60000).toISOString());
    if (p === '/api/') return json({ message: 'API running.' });
    if (p === '/api/states') return json(states);
    if (o.meter && /binary_sensor\.test_sink_leak/.test(p)) return json([[{ entity_id: 'binary_sensor.test_sink_leak', state: 'off', last_changed: '2026-06-09T17:00:00Z' }, { state: 'on', last_changed: '2026-06-10T16:11:00Z' }]]);   // since v209 the time it got wet comes from the recorder, not from last_changed
    if (o.meter && p.startsWith('/api/history/period/')) return json([o.meter.gal.map((g) => ({ entity_id: 'sensor.water_gallons', state: String(g) })), o.meter.seen.map((t) => ({ entity_id: 'sensor.water_meter_last_seen', state: t }))]);
    const one = states.find((s) => p === '/api/states/' + s.entity_id);
    return one ? json(one) : json([], p.startsWith('/api/states/') ? 404 : 200);
  });
  await serveFromDisk(ctx, ROOT);
  await ctx.addInitScript((login) => { if (window !== window.top) return; if (login) { localStorage.setItem('ha_token', 'test'); localStorage.setItem('ctrl_token', 'test'); } }, o.login !== false);
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await watchLoads(pg, errs);
  await pg.clock.install({ time: new Date(at) });
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; });
  const first = await words(pg); answer();
  await pg.waitForTimeout(o.down ? 7000 : 3500);   // a failed first question is asked once more after 4 seconds
  return { ctx, pg, errs, api, first };
}
const words = (pg) => pg.evaluate(() => { const t = (i) => { const e = document.getElementById(i); return e ? e.textContent.trim() : null; };
  return { say: t('fdSay'), sub: t('fdSub'), needs: [...document.querySelectorAll('#storm:not([hidden]) .st-h b')].map((b) => ['storm', b.textContent]).concat([...document.querySelectorAll('#fdNeeds button')].map((b) => [b.className.replace('fd-need', '').trim(), b.textContent.trim()])), out: t('fdTemp'), sky: t('fdSkyWord') }; });
const box = (pg, sel) => pg.evaluate((sel) => { const e = document.querySelector(sel); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; }, sel);
const drops = (pg) => pg.evaluate(async () => { await new Promise((r) => setTimeout(r, 400)); const c = document.getElementById('fdSky'); if (!c || !c.width) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
const shot = (pg, name) => (SHOTS ? pg.screenshot({ path: path.join(SHOTS, `front-${name}.png`) }) : null);
const opened = (pg) => pg.evaluate(() => { const o = document.getElementById('sheetOv'), b = document.getElementById('sheetBody'); return o && o.classList.contains('show') && b.firstElementChild ? b.firstElementChild.id : ''; });

(async () => {
  const browser = await chromium.launch();
  try {
    console.log('\nthe sentence');
    const cases = [
      ['everything answers and is fine', {}, 'All is well.', [], /^Alarms clear, doors closed, garage closed, nothing leaking\.$/],
      ['a door is open', { open: 'Front' }, 'One thing needs you.', [['', 'Front Door open']], /^Alarms clear, garage closed, nothing leaking\.$/],
      ['two things', { open: 'Front', garage: 'open', at: NIGHT }, '2 things need you.', [['', 'Garage open'], ['', 'Front Door open']], /^Alarms clear, nothing leaking\.$/],
      ['the garage at noon is said, not asked for', { garage: 'open' }, 'All is well.', [['tell', 'Garage open']], /^Alarms clear, doors closed, nothing leaking\.$/],
      ['the garage at noon, on a phone set to another time zone', { garage: 'open', tz: 'Asia/Tokyo' }, 'All is well.', [['tell', 'Garage open']], /./],
      ['the garage at 10:30 PM needs you', { garage: 'open', at: NIGHT }, 'One thing needs you.', [['', 'Garage open']], /./],
      ['water on the floor', { leak: true }, 'Look at this now.', [['bad', /^Water leak: /]], /^Alarms clear, doors closed, garage closed\.$/],
      // The sensor got wet at 11:59 AM. The two reading times are named, and nothing says that the leak used the water.
      ['water on the floor, and the meter has been read since', { leak: true, meter: { gal: [30100.2, 30112.4], seen: ['2026-06-10T16:10:00Z', '2026-06-10T16:59:30Z'] } }, 'Look at this now.', [['bad', /^Water leak: .*\. The water meter counted 12 gallons in the whole house from 11:10.AM to 11:59.AM$/]], /./],
      ['water on the floor, and no meter reading since', { leak: true, meter: { gal: [30100.2], seen: ['2026-06-10T16:10:00Z'] } }, 'Look at this now.', [['bad', /^Water leak: .*\. No water meter reading since then, the last was at 11:10.AM$/]], /./],
      ['water on the floor, and the reading before it is not known', { leak: true, meter: { gal: ['unavailable'], seen: ['unavailable'] } }, 'Look at this now.', [['bad', /^Water leak: [^.]*$/]], /./],
      ['smoke', { smoke: 'Hall' }, 'Look at this now.', [['bad', /^Smoke alarm: /]], /^Doors closed, garage closed, nothing leaking\.$/],
      ['alarms that do not answer are not "clear"', { smoke: 'gone' }, 'One thing needs you.', [['', /^Smoke alarm not reporting: /]], /^Doors closed/],
      ['a door that does not answer is not "closed"', { lostdoor: true }, 'One thing needs you.', [['', /door|Door/]], /^Alarms clear, garage closed/],
      ['alarms that are not there are not "clear"', { smoke: 'none' }, 'One thing needs you.', [['', /^Smoke & CO alarms: not found$/]], /^Doors closed/],
      ['a thermostat somebody turned off is no fault', { mode: 'off' }, 'All is well.', [], /./],
      ['a tornado warning', { alerts: ['Tornado Warning'] }, 'Look at this now.', [['storm', /^Tornado Warning$/]], /./],
      ['a watch needs you', { alerts: ['Tornado Watch'] }, 'One thing needs you.', [['storm', /^Tornado Watch$/]], /./],
      ['an advisory is only told', { alerts: ['Wind Advisory'] }, 'All is well.', [['tell', /^Wind Advisory/]], /./],
      ['the Weather Service does not answer', { noweather: true }, 'All is well.', [['tell', 'Weather warnings could not be read']], /./],
      ['the house does not answer', { down: true }, /^The house is not answering\.$/, [], /Nothing has been read yet/],
      ['the house does not answer, and there is a warning', { down: true, alerts: ['Tornado Warning'] }, 'Look at this now.', [['storm', /^Tornado Warning$/]], /./],
      ['a device that is not logged in', { login: false }, 'Log in to see the house.', [['', 'LOG IN']], /once you are in/],
    ];
    const is = (want, got) => (want instanceof RegExp ? want.test(got) : want === got);
    for (const [name, o, say, needs, sub] of cases) {
      const { ctx, pg, errs, first } = await open(browser, o), w = await words(pg);
      check(`${name}: "${say instanceof RegExp ? say.source : say}"`, is(say, w.say) && is(sub, w.sub) && w.needs.length === needs.length && needs.every((n, i) => n[0] === w.needs[i][0] && is(n[1], w.needs[i][1])), w);
      if (first.say && first.say !== 'Checking the house…' && !/Log in to see/.test(first.say) || first.say === null || /Forecast/.test(w.sky)) check(`${name}: nothing is claimed before the house has answered`, false, first);
      if (errs.length) check(`${name}: no page errors`, false, errs);
      await shot(pg, name.replace(/\W+/g, '-').slice(0, 40)); await ctx.close();
    }
    {
      // The power company is hours behind: the total must not be called "the last 24 hours", and a longer gap is not "no history".
      const { ctx, pg } = await open(browser), say = (hours, late) => pg.evaluate(async ([hours, late]) => { const real = window.fpStats, now = Math.floor(Date.now() / 36e5) * 36e5, L = (n, end, step) => Array.from({ length: n + 1 }, (_, i) => ({ start: new Date(end - (n - i) * step).toISOString(), sum: 100 + i }));
        window.fpStats = (id, h, per) => Promise.resolve(per === 'day' ? L(20, now - 864e5 * 2, 864e5) : L(hours, now - late * 36e5, 36e5)); fpStory('electric'); await new Promise((r) => setTimeout(r, 0)); window.fpStats = real; const t = document.getElementById('fsT').textContent; grdClose(); return t; }, [hours, late]);
      const s = [await say(24, 1), await say(20, 4), await say(0, 30)];
      check('the history of a meter that is behind says how far it was read', s[0] === 'in the last 24 hours' && /^in 20 hours, read through \d+ [AP]M$/.test(s[1]) && /^Nothing read in the last 24 hours\. Last reading: \w{3} \d+\.$/.test(s[2]), s); await ctx.close();
    }
    {
      const { ctx, pg, api } = await open(browser, { rain: '0.30' }); const before = await words(pg), nums = () => pg.evaluate(() => [...document.querySelectorAll('[id^="fdn-"]')].map((e) => e.textContent).join('')), had = [before.out, await nums(), await drops(pg) > 500];
      api.down = true; await pg.clock.fastForward(61000); await pg.waitForTimeout(2500);   // nothing but the app's own look every minute
      const w = await words(pg);
      check('contact lost later: says so, and that what stands below is old', before.say === 'All is well.' && /not answering/.test(w.say || '') && /old/.test(w.sub), w);
      const has = [w.out, await nums(), await drops(pg)];
      check('and nothing on the photo is said to be now: no temperature, no rain, no numbers under the words', had[0] === '47\u00b0' && /inside/.test(had[1]) && had[2] && has[0] === '' && has[1] === '' && has[2] === 0 && !/Rain/.test(w.sky), [had, has, w.sky]);
      await ctx.close();
    }
    {
      const { ctx, pg } = await open(browser, { alerts: ['Tornado Warning'] });
      const at = () => pg.evaluate(() => { const s = document.getElementById('storm'), h = document.querySelector('.sec-hero-guardian'), a = [...s.querySelectorAll('.st-c a')]; return { top: s.getBoundingClientRect().top < h.getBoundingClientRect().top, shown: !s.hidden, wide: document.documentElement.scrollWidth - innerWidth, small: [...s.querySelectorAll('a,button')].filter((b) => b.getBoundingClientRect().height < 44).length, dial: a.filter((b) => /^tel:/.test(b.getAttribute('href') || '')).length, name: s.querySelector('.st-h b').textContent }; });
      let q = await at(); check('storm mode leads the page, fits, and its numbers dial', q.top && q.shown && q.wide <= 0 && !q.small && q.dial === 6, q);
      await pg.evaluate(() => fdSay([{ entity_id: 'binary_sensor.example_water_leak', state: 'on', attributes: { friendly_name: 'Example', device_class: 'moisture' } }])); q = await at(); check('an alarm in the house goes above the storm', !q.top && q.shown, q);
      await pg.evaluate(() => { ALERTS = []; ALERTS_OK = true; fdDraw(); }); q = await pg.evaluate(() => document.getElementById('storm').hidden); check('the warning is over: the panel is gone', q === true, q);
      await pg.evaluate(() => stormPractice()); q = await at(); check('practice says PRACTICE and dials nobody', q.shown && /^PRACTICE/.test(q.name) && q.dial === 0, q);
      await ctx.close();
    }
    {
      const { ctx, pg } = await open(browser, { alerts: ['Wind Advisory', 'Frost Advisory', 'Flood Watch'], open: 'Front' }), w = await words(pg);
      const more = await pg.$('#fdNeeds button:last-child'); if (more) await more.click();
      const all = await words(pg);
      check('more than three: the ones that need you first, and "2 more" opens the rest', w.needs.length === 3 && w.needs[2][1] === '2 more' && w.needs[0][0] === '' && w.needs[1][0] === '' && all.needs.length === 4, [w.needs, all.needs]);
      await ctx.close();
    }

    console.log('\nthe first screen of a phone');
    for (const size of [[390, 844], [430, 932], [375, 740]]) {
      const { ctx, pg, errs } = await open(browser, { open: 'Front', alerts: ['Wind Advisory'] }, size), at = size.join(' x ');
      const low = await pg.evaluate(() => Math.max(...['people', 'water', 'electric', 'gas', 'hvac', 'garage', 'doors', 'devices', 'smoke'].map((k) => document.getElementById('grd-' + k).closest('button').getBoundingClientRect().bottom)));
      const nav = await box(pg, '.sec-nav'), say = await box(pg, '#fdSay'), needs = await box(pg, '#fdNeeds'), cells = await box(pg, '.grd-hero-readout');
      check(`${at}: the sentence, what needs you, the nine tiles and the tabs, all without scrolling`, !!nav && !!say && say.top >= 0 && needs.bottom <= cells.top && low <= nav.top && nav.bottom === size[1], { low, nav, say, needs, cells });
      const small = await pg.evaluate(() => [...document.querySelectorAll('.grd-hero-readout button,#fdNeeds button,.sec-nav button,#fdRows button:not([hidden])')].filter((b) => b.getBoundingClientRect().height < 44).map((b) => b.textContent.trim().slice(0, 20)));
      check(`${at}: everything to tap is 44 px or taller, nothing sideways`, small.length === 0 && await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, small);
      if (size[0] !== 390) { check(`${at}: no page errors`, errs.length === 0, errs); await ctx.close(); continue; }

      const num = await pg.evaluate(() => Object.fromEntries(['water', 'hvac', 'doors'].map((k) => [k, (document.getElementById('fdn-' + k) || {}).textContent])));
      check('the number behind the word', !num.water && num.hvac === '69° inside' && num.doors === '3 watched', num);
      const out = await words(pg); check('the temperature from the station on the pole', out.out === '47°', out);
      const screens = await pg.evaluate(() => document.documentElement.scrollHeight / innerHeight);
      check('the page is a third of what it was: under five screens', screens < 5, screens);

      console.log('\nthe sheet');
      const CARD = { water: 'utilWater', electric: 'utilElectric', gas: 'utilGas', hvac: 'tstatCard', garage: 'garageCard', doors: 'doorsCard', smoke: 'smokeCard' };
      const spot = (id) => pg.evaluate((id) => { const e = document.getElementById(id), k = [...e.parentNode.children]; return [e.parentNode.className, k.indexOf(e), k.length].join(); }, id);
      for (const [k, id] of Object.entries(CARD)) {
        const was = await spot(id), mark = await pg.evaluate((id) => { document.getElementById(id)._mark = id; return scrollY; }, id);
        await pg.click(`button:has(#grd-${k})`); await pg.waitForTimeout(80);
        const got = await opened(pg), same = await pg.evaluate((id) => document.querySelectorAll('#' + id).length === 1 && document.getElementById(id)._mark === id, id), seen = await box(pg, '#' + id);
        if (k === 'hvac') await shot(pg, 'sheet');
        await pg.click('.sheet-x', { timeout: 2000 }).catch(() => {});
        check(`${k}: brings the real ${id}; Done puts it back and leaves you where you were`, got === id && same && !!seen && seen.h > 60 && (await opened(pg)) === '' && (await spot(id)) === was && await pg.evaluate(() => scrollY) === mark, { got, same, seen, was, now: await spot(id) });
      }
      await pg.click('button:has(#grd-people)'); await pg.waitForTimeout(80);   // no card says who is home, so the tile says it itself
      const who = await pg.evaluate(() => { const m = document.getElementById('grdModal'), t = m.classList.contains('show') ? m.innerText : ''; grdClose(); return t; }); check('people: opens a list of the people', /People/.test(who) && (await opened(pg)) === '', who.slice(0, 80));
      await pg.click('button:has(#grd-devices)'); await pg.waitForTimeout(80);   // the list that names what is not answering, not the card that does not
      const det = await pg.evaluate(() => { const m = document.getElementById('grdModal'), t = m.classList.contains('show') ? m.innerText : ''; grdClose(); return t; }); check('devices: opens System Details', /System Details/.test(det) && (await opened(pg)) === '', det.slice(0, 80));
      const tapHvac = async () => { await pg.click('button:has(#grd-hvac)'); await pg.waitForTimeout(80); return opened(pg); };
      let a = await tapHvac(); await pg.keyboard.press('Escape'); check('Escape closes it', a === 'tstatCard' && (await opened(pg)) === '', a);
      check('and the tile has the focus again', await pg.evaluate(() => document.activeElement === document.getElementById('grd-hvac').closest('button')));
      a = await tapHvac(); await pg.mouse.click(195, 20); check('a tap beside it closes it', a !== '' && (await opened(pg)) === '');
      const swipe = (sel, dx, dy) => pg.evaluate(([sel, dx, dy]) => { const e = document.querySelector(sel); if (!e) return; const t = (x, y) => new Touch({ identifier: 1, target: e, clientX: x, clientY: y });
        e.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(200, 300)], changedTouches: [t(200, 300)] })); e.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(200 + dx, 300 + dy)] })); }, [sel, dx, dy]);
      a = await tapHvac(); await swipe('.sheet-bar', 0, 120); check('pulling the bar down closes it', a !== '' && (await opened(pg)) === '');
      a = await tapHvac(); await swipe('#sheetBody', -150, 0); check('a swipe sideways inside it does not change the tab', a !== '' && (await opened(pg)) === 'tstatCard' && await pg.evaluate(() => document.getElementById('section-home').classList.contains('active')));
      await pg.evaluate(() => hccSection('weather')); check('another tab closes it', (await opened(pg)) === '' && await pg.evaluate(() => !!document.querySelector('#section-home #tstatCard') && document.body.style.overflow === ''));
      await pg.evaluate(() => hccSection('home')); await pg.waitForTimeout(300);
      await pg.evaluate(() => [...document.querySelectorAll('#fdNeeds button')].find((b) => /Wind/.test(b.textContent)).click()).catch(() => {});
      check('the weather line opens the weather card, from the other tab', (await opened(pg)) === 'wxAlertsCard'); await pg.keyboard.press('Escape');

      console.log('\nthe rows');
      const rows = await pg.evaluate(() => [...document.querySelectorAll('#fdRows button')].filter((b) => !b.hidden).map((b) => [b.dataset.card, b.querySelector('.fd-row-now').textContent]));
      check('each row says what its card says', JSON.stringify(rows.filter((r) => /lights|vacuum/.test(r[0]))) === JSON.stringify([['lightsCard', '1 of 2 on'], ['vacuumCard', 'Docked']]), rows);
      const lost = await pg.evaluate(() => { const reach = new Set([...document.querySelectorAll('.grd-hero-cell,#fdRows button')].map((b) => (/homeJump\('(\w+)'\)/.exec(b.getAttribute('onclick')) || [])[1]));
        return [...document.querySelectorAll('#section-home .tuck')].map((e) => e.id).filter((i) => i !== 'utilHdr' && !reach.has(i)); });
      check('every card that is tucked away has a tile or a row', rows.length > 0 && lost.length === 0, lost);
      const hid = await pg.evaluate(() => { document.getElementById('vacuumCard').style.display = 'none'; return new Promise((r) => setTimeout(() => r(document.querySelector('#fdRows [data-card=vacuumCard]').hidden), 50)); }).catch(() => null);
      check('no card, no row', hid === true, hid);

      console.log('\nthe tabs');
      for (const tab of ['home', 'hmap', 'inv', 'weather', 'yard', 'car', 'studio']) {
        const b = await pg.evaluate(async (tab) => { hccSection(tab); await new Promise((r) => setTimeout(r, 150)); scrollTo(0, 99999); await new Promise((r) => setTimeout(r, 150)); const r = document.querySelector('.sec-nav').getBoundingClientRect(), e = document.elementFromPoint(195, r.top + 20);
          const f = document.getElementById('hmapFrame').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), on: !!(e && e.closest('.sec-nav')), map: Math.round(f.bottom) }; }, tab);
        check(`${tab}: at the bottom edge, also at the end of the page` + (tab === 'hmap' ? ', and the map ends above them' : ''), b.bottom === 844 && b.on && (tab !== 'hmap' || b.map <= b.top + 1), b);
      }
      const over = await pg.evaluate(async () => { hccSection('studio'); toast('Test'); document.getElementById('cartFab').className = 'cart-fab show'; await new Promise((r) => setTimeout(r, 100)); document.getElementById('topBtn').hidden = false;
        const top = document.querySelector('.sec-nav').getBoundingClientRect().top; return ['toast', 'cartFab', 'topBtn'].map((i) => document.getElementById(i).getBoundingClientRect()).map((r) => [Math.round(top - r.bottom), Math.round(r.height)]); });
      check('messages, the cart and Top float above them', over.every((x) => x[0] >= 0 && x[1] > 0), over);
      check('no page errors', errs.length === 0, errs);
      await ctx.close();
    }

    console.log('\nthe rain');
    for (const [name, o, want] of [['dry: nothing is drawn', {}, (n) => n === 0], ['0.30 inches an hour: it falls', { rain: '0.30' }, (n) => n > 500], ['the same, for somebody who asked for less movement: not', { rain: '0.30', still: true }, (n) => n === 0]]) {
      const { ctx, pg } = await open(browser, o), n = await drops(pg), w = await words(pg);
      check(name, want(n) && (o.rain ? w.sky === 'Raining, 0.30 in/h' : !/Rain/.test(w.sky)), [n, w.sky]); if (o.rain && !o.still) await shot(pg, 'rain'); await ctx.close();
    }

    console.log('\niPad and TV');
    for (const size of [[820, 1180], [1536, 730]]) {
      const { ctx, pg, errs } = await open(browser, { open: 'Front', alerts: ['Wind Advisory'] }, size), at = size.join(' x ');
      const pad = size[0] < 1200, five = ['clockCard', 'guardianCard', 'inkCard', 'lightsCard', 'vacuumCard'];
      const g = await pg.evaluate(() => ({ hid: [...document.querySelectorAll('#section-home .tuck')].filter((e) => e.style.display !== 'none' && !e.getClientRects().length).map((e) => e.id).sort(), rows: !!document.getElementById('fdRows') && document.getElementById('fdRows').getClientRects().length, jump: document.getElementById('jumpRow').getClientRects().length, nav: getComputedStyle(document.querySelector('.sec-nav')).position }));
      check(pad ? `${at}: only the five are off the page, and they have rows` : `${at}: every card is in the page, with the jump row and no phone rows`, (pad ? g.hid.length > 1 && g.hid.every((i) => five.includes(i)) && g.rows === 1 : g.hid.length === 0 && g.rows === 0) && g.jump === 1 && g.nav !== 'fixed', g);
      if (pad) {
        // How much the rows save: the same page with the five cards put back and the rows gone, in the same browser.
        const tall = await pg.evaluate(() => { const h = () => document.documentElement.scrollHeight, now = h(), s = document.createElement('style');
          s.textContent = '#section-home .tuck-pad:not([style*="none"]){display:block !important}#section-home .fd-rows{display:none !important}'; document.head.appendChild(s); const was = h(); s.remove(); return { now, was }; });
        console.log(`       page height ${tall.was} -> ${tall.now} px`); check(`${at}: the page is shorter than with the five cards on it`, tall.now < tall.was, tall);
        const r = await pg.evaluate(() => [...document.querySelectorAll('#fdRows button')].filter((b) => b.getClientRects().length).map((b) => { const w = b.querySelector('.fd-row-all'), q = b.getBoundingClientRect(); return { card: b.dataset.card, words: w && w.innerText, h: q.height, cut: b.scrollWidth > b.clientWidth + 1 || !w || w.scrollWidth > w.clientWidth + 1 }; }));
        check(`${at}: every row has its words in full and room for a finger`, r.length > 1 && r.every((x) => five.includes(x.card) && x.words && x.h >= 44 && !x.cut), r);
        check(`${at}: the open door is said in the Guardian row without a touch`, r.some((x) => x.card === 'guardianCard' && /Front Door open/.test(x.words)), r);
        const b = await box(pg, '#fdRows'), d = await box(pg, '.dispatch-card'); check(`${at}: the rows stand under the dispatch board, in its column`, !!b && b.top >= d.bottom && b.left >= d.left - 1 && b.right <= d.right + 1, [b, d]);
        for (const x of r) { await pg.click(`#fdRows [data-card=${x.card}]`); await pg.waitForTimeout(400); check(`${at}: one touch opens ${x.card}`, (await opened(pg)) === x.card); await pg.evaluate(() => sheetClose()); }
      }
      const w = await words(pg), nav = await box(pg, '.sec-nav'); check(`${at}: the same sentence, and the tabs in view under the photo`, w.say === 'One thing needs you.' && nav.bottom <= size[1], [w.say, nav]);
      await shot(pg, 'wide-' + size[0]);
      await pg.click('button:has(#grd-hvac)'); await pg.waitForTimeout(1500);
      const y = await box(pg, '#tstatCard'); check(`${at}: a tap on Heat goes down the page to the card, no sheet`, (await opened(pg)) === '' && !!y && y.top >= 0 && y.top < size[1] / 2, y);
      check(`${at}: no page errors`, errs.length === 0, errs); await ctx.close();
    }
    console.log('\nthe charts under the photo');
    const tiles = (pg) => pg.evaluate(() => Object.fromEntries(['Cli', 'Ele', 'Wat', 'Gas', 'Wx'].map((k) => [k, [document.getElementById('fp' + k + 'V').textContent.trim(), document.getElementById('fp' + k + 'S').textContent.trim(), document.querySelectorAll('#fp' + k + 'C path').length]])));
    for (const [at, size] of [['phone', [390, 844]], ['kitchen iPad', [1024, 768]], ['TV', [1536, 864]]]) {
      const { ctx, pg, errs } = await open(browser, { stats: true }, size); await pg.waitForTimeout(1200); const t = await tiles(pg);
      check(`${at}: climate says inside, the setting, and draws two lines`, t.Cli[0] === '69\u00b0' && /^Set to 65\u00b0/.test(t.Cli[1]) && t.Cli[2] === 2, t.Cli);
      check(`${at}: electric, water and gas with today's number and their bars`, /kWh today$/.test(t.Ele[0]) && t.Ele[2] > 10 && t.Wat[0] === '120 gal today' && t.Wat[1] === '120 gal yesterday' && t.Gas[0] === '0.25 ccf today' && t.Gas[2] > 6, t);
      check(`${at}: the station with its barometer`, /^47\u00b0/.test(t.Wx[0]) && /^Barometer 2\d\.\d\d on average from 12 PM to 1 PM, rising since /.test(t.Wx[1]) && t.Wx[2] > 0, t.Wx);
      const fit = await pg.evaluate(() => [...document.querySelectorAll('.fp-tile,.fp-day')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.offsetHeight < 44).length + (document.documentElement.scrollWidth > innerWidth ? 100 : 0)); check(`${at}: nothing cut off, nothing sideways`, fit === 0, fit);
      await pg.locator('#fpGrid').scrollIntoViewIfNeeded(); await shot(pg, 'charts-' + size[0]);
      await pg.click('#fpWatV'); await pg.waitForTimeout(500); let h = await pg.evaluate(() => [document.getElementById('grdModal').innerText, document.querySelectorAll('#fsC path').length]); check(`${at}: touching water opens its history`, /Water/i.test(h[0]) && /24 hours/.test(h[0]) && h[1] > 3, h);
      await pg.click('#fsSeg [data-r="week"]'); await pg.waitForTimeout(500); h = await pg.evaluate(() => document.getElementById('fsF').innerText); check(`${at}: seven days of it, 120 gallons a day`, /Average\s*120/.test(h), h); await shot(pg, 'story-' + size[0]);
      await pg.evaluate(() => grdClose()); check(`${at}: no page errors`, errs.length === 0, errs); await ctx.close();
    }
    for (const station of ['silent', 'old', 'gone']) { const { ctx, pg } = await open(browser, { stats: true, station }, [375, 740]); await pg.waitForTimeout(1200); const t = await tiles(pg), s = await pg.evaluate(() => { const e = document.getElementById('fdn-hvac'), b = e.closest('button'); return [e.textContent, b.scrollWidth <= b.clientWidth + 1, document.documentElement.scrollWidth <= innerWidth]; });
      check('the station inside is ' + station + ': the thermostat\'s number, and the words say so', t.Cli[0] === '66\u00b0' && await pg.evaluate(() => document.getElementById('fpCliK').textContent) === 'Thermostat' && /^Set to 65\u00b0/.test(t.Cli[1]) && s[0] === '66\u00b0 at the thermostat' && s[1] && s[2], [t.Cli, s]); await ctx.close(); }
    { const { ctx, pg } = await open(browser, { stats: true, quiet: true }); await pg.waitForTimeout(1200); const t = await tiles(pg); check('a meter that has been quiet for two days: no "today", its last day by name', /gal Monday$/.test(t.Wat[0]) && /ccf Monday$/.test(t.Gas[0]) && !/today|yesterday/.test(t.Wat[1]), t); await ctx.close(); }
    { const { ctx, pg, api } = await open(browser, { stats: true }); api.down = true; await pg.clock.fastForward(61000); await pg.waitForTimeout(2500); const g = await pg.evaluate(() => [document.getElementById('fpGrid').classList.contains('fp-old'), document.getElementById('fpCliV').textContent]); check('contact lost: the tiles are dimmed and claim no temperature', g[0] && g[1] === '\u2014', g); await ctx.close(); }
    { const { ctx, pg } = await open(browser, { down: true }); const t = await tiles(pg); check('never any contact: no number on any tile', Object.values(t).every((x) => x[0] === '\u2014'), t); await ctx.close(); }
  } finally { await browser.close(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
