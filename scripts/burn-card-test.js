#!/usr/bin/env node
// BURN CARD GATE. 2026-12-22. "We could not reach the Weather Service" used to look exactly like "no
// warnings", so on a calm damp day the card said GREEN, Safe to burn, without having seen the warnings list.
// Also: a Wind Advisory that starts tonight has to say so, or it argues with "Wind calm" two lines up.
// Runs the REAL page against made-up weather. Usage: node scripts/burn-card-test.js
const path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, serveFromDisk, watchLoads } = require('./lib/disk-origin');
let fails = 0;
function must(name, ok, got) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; }
const iso = (h) => new Date(Date.now() + h * 3600000).toISOString();
// the station's own stamp: house time, no zone
const stamp = (minAgo) => new Date(Date.now() - minAgo * 60000).toLocaleString('sv-SE', { timeZone: 'America/Chicago' });
const calm = { temp: 60, humidity: 70, windSpeed: 3, windGust: 5, precipTotal: 0.4, precipRate: 0, station: 'TEST', obsTimeLocal: stamp(5) };
const alert = (event, on, off) => ({ id: event, event, headline: event, severity: 'Moderate', urgency: 'Expected', onset: iso(on), expires: iso(off), sent: iso(-1), area: 'Test County' });

async function card(browser, alerts, wx) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await ctx.route('**/api/**', (rt) => {
    const p = new URL(rt.request().url()).pathname, json = (b, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (p === '/api/weather') return json(calm);
    if (p === '/api/alerts') return alerts === 'down' ? rt.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' }) : json(alerts);
    return json({});
  });
  await serveFromDisk(ctx, REPO);
  const pg = await ctx.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(String(e))); await watchLoads(pg, errs);
  await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { try { hccSection('weather', null); } catch (e) {} loadAlerts(); });
  await pg.waitForTimeout(2000);
  const out = await pg.evaluate((w) => { STATION = w; renderBurn(); renderReadiness(); const t = (i) => document.getElementById(i).textContent.replace(/\s+/g, ' ').trim(); return { banner: t('burnBanner'), body: t('burnBody'), ready: t('readyReasons') }; }, Object.assign({ readAt: Date.now() }, calm, wx));
  await ctx.close(); return Object.assign(out, { errs });
}
(async () => {
  const b = await chromium.launch();
  try {
    let r = await card(b, { ok: true, alerts: [] });
    must('calm, damp, Weather Service answered with no warnings: GREEN', /GREEN FLAG/.test(r.banner), r); must('no page errors', r.errs.length === 0, r.errs);
    must('and it does not claim the Weather Service is missing', !/not answering/.test(r.body + r.ready), r);
    for (const [name, a] of [['the warnings feed says it failed', { ok: false, alerts: [] }], ['the warnings feed is down altogether', 'down']]) {
      r = await card(b, a);
      must(name + ': never GREEN, and it says why', !/GREEN/.test(r.banner) && /Weather Service not answering/.test(r.body), r);
      must(name + ': the mowing list says so too', /Weather Service not answering/.test(r.ready), r.ready);
    }
    r = await card(b, { ok: true, alerts: [alert('Wind Advisory', 2, 30)] });
    must('a Wind Advisory that has not started says when it starts', /NWS Wind Advisory — starts \d{1,2}(:\d\d)? [AP]M (today|[A-Z][a-z]{2})/.test(r.body), r.body);
    must('calm now, a Wind Advisory due in 2 hours: burning is RED, not "with caution"', /RED FLAG|BLACK FLAG/.test(r.banner), r.banner);
    r = await card(b, { ok: true, alerts: [alert('Wind Advisory', 20, 40)] });
    must('a Wind Advisory 20 hours off is YELLOW and says when', /YELLOW FLAG/.test(r.banner) && /starts/.test(r.body), r);
    r = await card(b, { ok: true, alerts: [alert('Wind Advisory', -2, 6)] });
    must('one that is running says in effect now', /NWS Wind Advisory — in effect now/.test(r.body), r.body);
    must('and it is RED or BLACK while it runs', /RED FLAG|BLACK FLAG/.test(r.banner), r.banner);
    r = await card(b, { ok: true, alerts: [alert('Red Flag Warning', -2, 6)] });
    must('a Red Flag Warning still puts the card on RED or BLACK', /RED FLAG|BLACK FLAG/.test(r.banner), r.banner);

    // ── Where the numbers came from, and how old they are. 2026-12-23: it said "live from your station" over forecast numbers and hours-old ones.
    const ok = { ok: true, alerts: [] };
    r = await card(b, ok); must('a fresh reading says station and time', /From your station, measured at \d{1,2}:\d\d [AP]M/.test(r.body) && !/live from/.test(r.body), r.body);
    r = await card(b, ok, { obsTimeLocal: stamp(200) }); must('a reading 3 hours old: wind is unknown, not calm, and no GREEN', /Wind UNKNOWN — the last reading was at/.test(r.body) && !/Wind calm/.test(r.body) && !/GREEN FLAG/.test(r.banner), r);
    r = await card(b, ok, { station: 'TEST array dark - Open-Meteo', stationDark: true, obsTimeLocal: stamp(9000) }); must('forecast numbers are called forecast numbers', /Open-Meteo forecast numbers/.test(r.body) && !/From your station/.test(r.body), r.body);

    // ── The warning panel: how strong, when, where, in whole words ─────────
    // Text is the shape the Weather Service really sends: hard-wrapped, "* WHAT..." facts, a very long county list.
    const real = Object.assign(alert('Wind Advisory', 2, 30), {
      area: ['Stewart', 'Montgomery', 'Robertson', 'Sumner', 'Macon', 'Clay', 'Pickett', 'Houston', 'Humphreys', 'Dickson', 'Cheatham', 'Davidson', 'Wilson', 'Trousdale', 'Smith', 'Jackson', 'Putnam', 'Overton', 'Fentress', 'Perry'].join('; '),
      description: '* WHAT...Wind gusts frequently 30 to 40 mph, and over 40 mph at\ntimes.\n\n* WHERE...Across Middle Tennessee.\n\n* WHEN...From 8 PM this evening to midnight CST Wednesday Night.\n\n* IMPACTS...Gusty winds will blow around unsecured objects.',
      instruction: 'Winds this strong can make driving difficult, especially for high\nprofile vehicles. Use extra caution.' });
    const panel = async (al) => {
      const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
      await ctx.route('**/api/**', (rt) => rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' })); await serveFromDisk(ctx, REPO);
      const pg = await ctx.newPage(); await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(1200);
      const t = await pg.evaluate((x) => { hccSection('weather', null); renderNwsAlerts([x], true); return document.getElementById('wxAlertsList').innerText; }, al);
      await ctx.close(); return t;
    };
    let t = await panel(real);
    must('the panel says how strong and when', /Wind gusts frequently 30 to 40 mph, and over 40 mph at times\./.test(t) && /From 8 PM this evening to midnight CST Wednesday Night\./.test(t), t);
    must('the advice reads as a sentence, not chopped mid-line', /especially for high profile vehicles\. Use extra caution\./.test(t), t);
    must('it names our two counties and counts the rest', /Robertson, Sumner \+ 18 more counties/.test(t) && !/Overto\b/.test(t), t);
    t = await panel(Object.assign({}, real, { description: 'Free text with <b>tags</b> and no facts.', instruction: '', area: 'Sumner' }));
    must('an alert written any other way still shows its text, with nothing run as code', /Free text with <b>tags<\/b> and no facts\./.test(t) && /Sumner/.test(t), t);
  } finally { await b.close(); }
  console.log(fails ? '\nburn-card-test: ' + fails + ' FAILED' : '\nburn-card-test: all pass'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('burn-card-test crashed:', e); process.exit(1); });
