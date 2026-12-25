#!/usr/bin/env node
// HOUSE-MAP EDITS SAVE ON LOEWENHOME.COM (#357, 2026-12-14). Jeff: everything lives on loewenhome.com.
// The map used to save drags/renames only into the claude.ai artifact database, so on the app's HMAP
// tab "Edit" said "open this page on claude.ai". Loads the REAL plan page from disk, answers /api/plan
// from a fixture (POSTs are answered HERE - nothing leaves the machine) and checks what the map DOES:
//   - with the family login, saved edits from /api/plan are drawn (moved + renamed device, log line)
//   - Edit turns on; dragging a dot POSTs {action:'device', n, x, y} with the family token
//   - a failed save says so (never a silent "Saved")
//   - an edit made on ANOTHER device shows here on the next 30 s poll
//   - with no family login, Edit explains it needs the login and nothing is sent
//   - the router-only devices (plan-data.js `unplaced`, census 12-14) are LISTED, never drawn at a guessed
//     spot; the unidentified one is flagged; phones get no "place it"; "place it" saves a real device
const fs = require('fs'), path = require('path'), vm = require('vm');
const REPO = path.join(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const { ORIGIN, fromDisk } = require('./lib/disk-origin');

// the base plan, read the same way the page reads it
const sandbox = { window: {} }; sandbox.self = sandbox.window;
vm.runInNewContext(fs.readFileSync(path.join(REPO, 'docs/house-plan/plan-data.js'), 'utf8'), sandbox);
const P = sandbox.window.PLAN || sandbox.PLAN || Object.values(sandbox.window).find((v) => v && Array.isArray(v.devices));
if (!P) { console.log('FAIL could not read plan-data.js'); process.exit(1); }
// the device with the most room around it, so the drag grabs THAT dot and not a neighbour on top of it
const live = P.devices.filter((d) => !d.removed && Number.isInteger(d.n));
const room = (d) => Math.min(...live.filter((o) => o !== d).map((o) => Math.hypot(o.x - d.x, o.y - d.y)));
const ranked = live.filter((d) => d.cat !== 'CAM').sort((a, b) => room(b) - room(a)).map((d) => d.n);
let base = null, N = null;   // chosen in the page: the roomiest dot that a tap at its centre really hits

const TOK = 'family-ctrl-token-0123456789abcdef';
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };

async function open(browser, opts) {
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 864 }, serviceWorkers: 'block' });
  const posts = [];
  const remote = { ok: true, updated: '2026-12-14T18:00:00Z', registers: {},
    devices: base ? { [N]: { n: N, name: 'Renamed by test', x: base.x + 2, y: base.y, updatedAt: '2026-12-14T18:00:00Z' } } : {},
    log: [{ t: '2026-12-14T18:00:00Z', msg: 'fixture edit from another device' }] };
  await ctx.route('**/*', async (rt) => {
    const rq = rt.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1') return rt.abort();
    if (u.pathname === '/api/plan') {
      if (rq.method() === 'GET') {
        if (rq.headers()['x-hcc-ctrl'] !== TOK) return rt.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"family login required"}' });
        return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(remote) });
      }
      const b = JSON.parse(rq.postData() || '{}'); posts.push(b);
      if (opts.failPosts) return rt.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"family login required"}' });
      if (b.action === 'device') remote.devices[b.device.n] = Object.assign(remote.devices[b.device.n] || {}, b.device);
      return rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    }
    if (rq.method() !== 'GET') return rt.abort();
    if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return rt.fulfill(fromDisk(REPO, u.pathname));
  });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  if (opts.clock) await pg.clock.install();
  if (opts.token) await pg.addInitScript((t) => { localStorage.setItem('ctrl_token', t); }, TOK);
  await pg.goto(ORIGIN + '/docs/house-plan/', { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.hccPlan && document.getElementById('status'), null, { timeout: 15000 });
  await pg.waitForTimeout(800);
  return { ctx, pg, errs, posts, remote };
}
const devName = (pg) => pg.evaluate((n) => (window.hccPlan.devices[n] || {}).name, N);
const status = (pg) => pg.$eval('#status', (e) => e.textContent);

async function pickDevice(browser) {
  const s = await open(browser, { token: false });
  const n = await s.pg.evaluate((ranked) => {
    for (const n of ranked) {
      const g = document.querySelector(`g.dev[data-n="${n}"]`); if (!g) continue;
      const r = g.getBoundingClientRect(); if (!r.width) continue;
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) continue;
      const hit = document.elementFromPoint(cx, cy), hg = hit && hit.closest && hit.closest('g.dev');
      if (hg && +hg.dataset.n === n) return n;
    }
    return null;
  }, ranked);
  await s.ctx.close();
  return n;
}

(async () => {
  const browser = await chromium.launch();
  try {
    N = await pickDevice(browser);
    base = P.devices.find((d) => d.n === N);
    must('found a device dot that a tap really hits', !!base, N);
    if (!base) throw new Error('no tappable device');
    console.log(`     (test device #${N} ${base.name})`);
    // 1. family login: saved edits load, Edit works, a drag saves
    let s = await open(browser, { token: true });
    must('status says edits save to loewenhome.com', /loewenhome\.com/.test(await status(s.pg)), await status(s.pg));
    must('a saved rename from /api/plan is drawn', (await devName(s.pg)) === 'Renamed by test', await devName(s.pg));
    must('a saved move from /api/plan is applied', await s.pg.evaluate((a) => window.hccPlan.devices[a.n].x === a.x, { n: N, x: base.x + 2 }), null);
    must('the saved edit log is shown', /fixture edit from another device/.test(await s.pg.$eval('#log', (e) => e.textContent)), null);
    await s.pg.click('#edit');
    must('Edit turns editing on', await s.pg.evaluate(() => document.body.classList.contains('editing')), await status(s.pg));
    const dot = s.pg.locator(`#L-dev g.dev[data-n="${N}"], g.dev[data-n="${N}"]`).first();
    const bb = await dot.boundingBox();
    must('the device dot is on screen', !!bb, null);
    if (bb) {
      await s.pg.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await s.pg.mouse.down();
      for (let i = 1; i <= 6; i++) await s.pg.mouse.move(bb.x + bb.width / 2 + i * 8, bb.y + bb.height / 2 + i * 4);
      await s.pg.mouse.up(); await s.pg.waitForTimeout(600);
    }
    const p = s.posts.find((b) => b.action === 'device');
    must('a drag POSTs the device to /api/plan', !!p, s.posts);
    must('the POST carries the family token', p && p.ctrl_token === TOK, p && p.ctrl_token);
    must('the POST has the dropped position', p && p.device.n === N && typeof p.device.x === 'number' && p.device.x !== base.x + 2, p && p.device);
    must('the POST keeps the saved name', p && p.device.name === 'Renamed by test', p && p.device.name);
    must('the status says Saved', /^Saved/.test(await status(s.pg)), await status(s.pg));
    must('no page errors', s.errs.length === 0, s.errs);
    await s.ctx.close();

    // 2. a failed save is reported, never a silent "Saved"
    s = await open(browser, { token: true, failPosts: true });
    await s.pg.click('#edit');
    const bb2 = await s.pg.locator(`g.dev[data-n="${N}"]`).first().boundingBox();
    await s.pg.mouse.move(bb2.x + bb2.width / 2, bb2.y + bb2.height / 2); await s.pg.mouse.down();
    for (let i = 1; i <= 6; i++) await s.pg.mouse.move(bb2.x + bb2.width / 2 + i * 8, bb2.y + bb2.height / 2);
    await s.pg.mouse.up(); await s.pg.waitForTimeout(600);
    must('a failed save says it could not save', /Could not save/.test(await status(s.pg)), await status(s.pg));
    await s.ctx.close();

    // 3. an edit made on another device appears on the next 30 s poll
    s = await open(browser, { token: true, clock: true });
    await s.pg.clock.runFor(1000);
    s.remote.devices[N].name = 'Renamed on the iPad';
    await s.pg.clock.runFor(31000); await s.pg.waitForTimeout(400);
    must('another device\'s edit shows within 30 s', (await devName(s.pg)) === 'Renamed on the iPad', await devName(s.pg));
    await s.ctx.close();

    // 5. the router-only devices: listed, flagged, placeable
    const baseIps = new Set(P.devices.map((d) => String(d.ip || '').split(/[\s·/]/)[0]));
    const expectWaiting = (P.unplaced || []).filter((u) => !baseIps.has(u.ip));
    s = await open(browser, { token: true });
    const grpCount = () => s.pg.$eval('.grp.unplaced .cnt', (e) => +e.textContent).catch(() => 0);
    must('the router-only devices are listed (On the network - not on the map yet)', expectWaiting.length > 0 && (await grpCount()) === expectWaiting.length, { shown: await grpCount(), expect: expectWaiting.length });
    must('none of them got a dot (no guessed position)', await s.pg.evaluate((ips) => !Object.values(window.hccPlan.devices).some((d) => !d.removed && ips.includes(String(d.ip || '').split(' ')[0])), expectWaiting.map((u) => u.ip)), null);
    const unk = expectWaiting.find((u) => u.unidentified);
    if (unk) must('the unidentified device is flagged UNIDENTIFIED', /UNIDENTIFIED/.test(await s.pg.$eval(`.grp.unplaced .row[data-ip="${unk.ip}"]`, (e) => e.textContent)), null);
    const phone = expectWaiting.find((u) => /never placed/i.test(u.note || ''));
    if (phone) must('a phone gets no "place it" button', (await s.pg.$$(`.grp.unplaced .row[data-ip="${phone.ip}"] [data-place]`)).length === 0, null);
    const target = expectWaiting.find((u) => !/never placed/i.test(u.note || '') && u.cat !== 'CAM');
    await s.pg.evaluate(() => window.hccPanel && window.hccPanel(true)); await s.pg.waitForTimeout(300);   // the panel starts closed; Jeff opens it
    await s.pg.click(`[data-place="${target.ip}"]`); await s.pg.waitForTimeout(600);
    const pp = s.posts.find((b) => b.action === 'device' && String(b.device.ip || '').startsWith(target.ip));
    must('"place it" saves a new device with the router name + address', pp && pp.device.name === target.name && pp.device.n > 0, s.posts.slice(-1));
    must('"place it" turned editing on so it can be dragged', await s.pg.evaluate(() => document.body.classList.contains('editing')), null);
    must('the placed device left the list', (await grpCount()) === expectWaiting.length - 1, await grpCount());
    must('the placed device has a dot now', pp && (await s.pg.$$(`g.dev[data-n="${pp.device.n}"]`)).length === 1, null);
    await s.ctx.close();
    s = await open(browser, { token: false });
    await s.pg.evaluate(() => window.hccPanel && window.hccPanel(true)); await s.pg.waitForTimeout(300);
    await s.pg.click(`[data-place="${target.ip}"]`); await s.pg.waitForTimeout(300);
    must('no login: "place it" says it needs the family login and sends nothing', /family login/.test(await status(s.pg)) && s.posts.length === 0, await status(s.pg));
    await s.ctx.close();

    // 4. no family login: says why, sends nothing, draws the base plan
    s = await open(browser, { token: false });
    await s.pg.click('#edit');
    must('no login: Edit explains it needs the family login', /family login/.test(await status(s.pg)), await status(s.pg));
    must('no login: editing stays off', !(await s.pg.evaluate(() => document.body.classList.contains('editing'))), null);
    must('no login: the base plan name is drawn', (await devName(s.pg)) === base.name, await devName(s.pg));
    must('no login: nothing was POSTed', s.posts.length === 0, s.posts);
    await s.ctx.close();
  } catch (e) { console.log('FAIL crashed: ' + e.message); fails++; }
  await browser.close();
  console.log(fails ? `${fails} PLAN EDIT CHECK(S) FAILED` : 'ALL PLAN EDIT CHECKS PASS');
  process.exit(fails ? 1 : 0);
})();
