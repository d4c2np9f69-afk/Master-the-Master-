#!/usr/bin/env node
/* map-opening-test.js: opening the house map on a slow line. Until 28 Dec 2026 the app opened the address without its pass (a small page came
   first, fetched it and asked again), asked for the whole house twice, and waited for the mower's box before the house got its readings.
   Real index.html and real map from disk, a made-up house, every other address refused. */
const path = require('path'), { chromium } = require('playwright'), { ORIGIN, serveFromDisk } = require('./lib/disk-origin'), at = process.argv.indexOf('--root'), REPO = at > 0 ? process.argv[at + 1] : path.join(__dirname, '..');
let fails = 0; const must = (n, ok, got) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lamp = (on) => { const t = new Date().toISOString(), e = (id, state, a) => ({ entity_id: id, state, attributes: a || {}, last_changed: t, last_updated: t, last_reported: t }); return [e('zone.home', '0', { latitude: 40, longitude: -90 }), e('sun.sun', 'above_horizon', { elevation: 30, azimuth: 180 }), e('light.made_up', on ? 'on' : 'off')]; };
async function open(browser, o) {
  const log = [], ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('ha_token', 'made-up'); localStorage.setItem('ctrl_token', 'made-up'); } catch (e) {} });
  await serveFromDisk(ctx, REPO);
  await ctx.route('**/*', async (rt) => {
    const q = rt.request(), u = new URL(q.url()), inMap = q.frame().parentFrame() !== null, js = (b, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
    if (u.origin !== ORIGIN) return rt.abort();
    if (u.pathname === '/docs/house-plan/' && q.method() === 'POST') { log.push(['pass', Date.now()]); if (o.pass === 'hangs') return; return js({ ok: o.pass !== 'no' }, o.pass === 'no' ? 500 : 200); }
    if (q.method() !== 'GET') return rt.abort();
    if (u.pathname === '/docs/house-plan/') log.push(['page', Date.now()]);
    if (!u.pathname.startsWith('/api/')) return rt.fallback();
    if (u.pathname === '/api/hours' && inMap) { log.push(['box', Date.now()]); if (o.box) await wait(o.box); return js({}); }
    if (u.pathname === '/api/ha' && /\/api\/states$/.test(u.searchParams.get('path') || '')) { log.push(['states', Date.now()]); const late = o.tapped; if (o.states === 'fail' && late) return js({}, 502); if (o.states > 0 && late) await wait(o.states); return js(lamp(late)); }
    return js({});
  });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await p.goto(ORIGIN + '/'); await p.waitForFunction(() => window._grdStates && window._grdStates.length, null, { timeout: 20000 }); await p.waitForTimeout(500);
  await p.evaluate((ms) => { window._grdReadAt = Date.now() - ms; haStatesInvalidate(); }, o.old || 45000);
  log.length = 0; o.tapped = true; const t = Date.now(); await p.evaluate(() => { hccSection('hmap', document.getElementById('snav-hmap')); });
  // Each moment the map tells something new, and when.
  const seen = [], until = Date.now() + (o.look || 6000);
  while (Date.now() < until) {
    const s = await p.evaluate(() => { const w = document.getElementById('hmapFrame').contentWindow, l = w && w.hccLive, S = l && l.states && l.states(); return l ? { lamp: S && S['light.made_up'] ? S['light.made_up'].state : null, err: l.err ? l.err() : '', bar: /LIVE/.test((w.document.querySelector('.led') || { parentNode: {} }).parentNode.textContent || '') } : null; }).catch(() => null);
    if (s && (!seen.length || JSON.stringify(seen[seen.length - 1].s) !== JSON.stringify(s))) seen.push({ ms: Date.now() - t, s }); await wait(40);
  }
  await ctx.close(); return { log: log.map((x) => [x[0], x[1] - t]), seen, errs, first: (n) => (log.find((x) => x[0] === n) || [0, NaN])[1] - t, many: (n) => log.filter((x) => x[0] === n).length, lamp: (v) => (seen.find((x) => x.s.lamp === v) || {}).ms };
}
(async () => {
  const browser = await chromium.launch(); try {
    let r = await open(browser, { box: 5500, look: 5000 });
    must('the pass is fetched before the page is asked for', r.first('pass') < r.first('page') && r.many('page') === 1, r.log);
    must('the house is asked for once at the opening, while the page is still on its way', r.many('states') === 1 && r.first('states') < r.first('page') + 50, r.log);
    must('the readings are there although the box on the mower does not answer yet', r.many('box') > 0 && (r.seen.find((x) => x.s.bar && x.s.lamp === 'on') || {}).ms < 5000, r);
    r = await open(browser, { states: 5000, old: 9000, look: 9000 });
    must('a slow house: what the app read seconds ago is shown first', r.lamp('off') < 5000, r.seen);
    must('and the new reading takes its place', r.lamp('on') >= 4900, r.seen);
    r = await open(browser, { states: 5000, old: 45000, look: 8000 });
    must('a reading older than half a minute is not shown', r.lamp('off') === undefined && r.lamp('on') >= 4900, r.seen);
    r = await open(browser, { states: 'fail', old: 9000 }); const end = r.seen[r.seen.length - 1];
    must('a house that does not answer: the kept reading does not stay as if it were live', end && end.s.lamp === null && end.s.err, r.seen);
    must('no page errors', !r.errs.length, r.errs);
    r = await open(browser, { pass: 'no' }); must('no pass given: the map is opened all the same', r.many('page') === 1 && r.first('page') < 3000, r.log);
    r = await open(browser, { pass: 'hangs' }); must('the pass never answers: the map is opened after four seconds', r.first('page') >= 3500 && r.first('page') < 6000, r.log);
  } finally { await browser.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL GOOD'); process.exit(fails ? 1 : 0);
})();
