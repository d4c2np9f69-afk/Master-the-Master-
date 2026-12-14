#!/usr/bin/env node
// INVENTORY ON THE HOUSE MAP (#357, 2026-12-14). Jeff: "the home map could indicate by colors what
// we're low on, with a push of a button show what needs to be ordered". Loads the real plan page,
// answers /api/inventory from a fixture (POSTs are answered HERE - nothing leaves the machine), and
// reads what the map PAINTS:
//   - a room holding an item at/under its minimum is tinted amber; one holding an item at 0 is red;
//     a room with nothing low is not tinted at all
//   - the "To order" button counts exactly the low items, archived ones excluded
//   - tapping a tinted room opens the panel on that room's items
//   - + / − send the count change and show the saved value; a failed save PUTS THE COUNT BACK
//   - with no family login the pane says so and shows NO items (never fake data)
// Optional: --shots=<dir> writes phone + TV screenshots for a human look.
const fs = require('fs'), path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium, devices } = require(path.join(REPO, 'node_modules', 'playwright'));
const ORIGIN = 'http://127.0.0.1:8799';
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
function fromDisk(pathname) {
  let p = decodeURIComponent(pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(REPO, p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return { status: 404, body: '' };
  return { status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) };
}
const TOK = 'family-ctrl-token-0123456789abcdef';
const ITEMS = () => [
  { id: 'a', name: 'Toilet paper', room: 'laundry', qty: 3, min: 6, max: 18, unit: 'rolls', store: 'Kroger', archived: false },
  { id: 'b', name: 'Paper towels', room: 'laundry', qty: 8, min: 2, unit: 'rolls', archived: false },
  { id: 'c', name: 'Furnace filter 16x25', room: 'garage', qty: 0, min: 1, store: 'Lowes', archived: false },
  { id: 'd', name: 'Cordless drill', room: 'garage', qty: 1, min: null, archived: false },
  { id: 'e', name: 'Old batteries', room: 'kitchen', qty: 0, min: 4, archived: true },
];
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };

async function open(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, opts.device || { viewport: { width: 1536, height: 864 } }));
  const posts = []; const items = ITEMS();
  await ctx.route('**/*', async (rt) => {
    const rq = rt.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1') return rt.abort();
    if (u.pathname === '/api/inventory') {
      if (rq.headers()['x-hcc-ctrl'] !== TOK && rq.method() === 'GET') return rt.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"family login required"}' });
      if (rq.method() === 'GET') return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, items }) });
      const b = JSON.parse(rq.postData() || '{}'); posts.push(b);
      if (opts.failPosts) return rt.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"kv down"}' });
      const it = items.find((x) => x.id === b.id); if (b.action === 'qty' && it) it.qty = Math.max(0, it.qty + b.delta);
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, item: it }) });
    }
    if (rq.method() !== 'GET') return rt.abort();
    if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return rt.fulfill(fromDisk(u.pathname));
  });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  if (opts.token) await pg.addInitScript((t) => { localStorage.setItem('ctrl_token', t); }, TOK);
  await pg.goto(ORIGIN + '/docs/house-plan/', { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.hccInv && (window.hccInv.state.loaded || window.hccInv.state.err), null, { timeout: 15000 });
  await pg.waitForTimeout(200);
  return { ctx, pg, errs, posts };
}
const tints = (pg) => pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('#L-inv .inv-room')].map((r) => [r.dataset.room, r.getAttribute('fill')])));

(async () => {
  const browser = await chromium.launch();
  try {
    // --- logged in, TV size ---
    let o = await open(browser, { token: true });
    const t = await tints(o.pg);
    must('laundry (toilet paper 3 <= min 6) is tinted AMBER', t.laundry === '#e39b00', t);
    must('garage (furnace filter at 0) is tinted RED', t.garage === '#d7263d', t);
    must('kitchen (only an ARCHIVED low item) is not tinted', !('kitchen' in t), t);
    must('exactly 2 rooms tinted', Object.keys(t).length === 2, t);
    const n = await o.pg.textContent('#inv-order-n');
    must('To order button counts 2 (archived excluded)', n === '(2)', n);
    await o.pg.click('#inv-order');
    const rows = await o.pg.$$eval('#pane-inv .inv-row', (r) => r.map((x) => x.querySelector('.inv-name').firstChild.textContent));
    must('To order opens the panel listing only the 2 low items', rows.length === 2 && rows.includes('Toilet paper') && rows.includes('Furnace filter 16x25'), rows);
    const txt = await o.pg.evaluate(() => window.hccInv.listText(window.hccInv.state.items.filter(window.hccInv.isLow)));
    must('order list: toilet paper buy 15 rolls (fill to 18), grouped by store', /KROGER\n- Toilet paper: buy 15 rolls \(have 3\)/.test(txt) && /LOWES\n- Furnace filter 16x25: buy 2/.test(txt), txt);
    // + on toilet paper
    await o.pg.click('#pane-inv .inv-row[data-id="a"] [data-act="inc"]');
    await o.pg.waitForTimeout(200);
    const q = await o.pg.textContent('#pane-inv .inv-row[data-id="a"] .inv-qty b');
    must('+ sends delta 1 and shows the saved 4', o.posts.some((p) => p.action === 'qty' && p.id === 'a' && p.delta === 1 && p.ctrl_token) && /^4/.test(q), { posts: o.posts, q });
    must('no page errors (TV, logged in)', o.errs.length === 0, o.errs);
    await o.ctx.close();

    // --- phone: tap the red garage opens the garage list ---
    o = await open(browser, { token: true, device: devices['iPhone 13'] });
    const g = await o.pg.$('#L-inv .inv-room[data-room="garage"]');
    const bb = g && await g.boundingBox();
    if (bb) await o.pg.mouse.click(bb.x + bb.width / 2, bb.y + bb.height * 0.6);
    await o.pg.waitForTimeout(300);
    const st = await o.pg.evaluate(() => ({ room: window.hccInv.state.room, open: document.body.classList.contains('panel-open'), visible: !document.getElementById('pane-inv').hidden }));
    must('phone: tapping the red garage opens the panel on the garage items', st.room === 'garage' && st.open && st.visible, st);
    const names = await o.pg.$$eval('#pane-inv .inv-row', (r) => r.map((x) => x.dataset.id).sort().join(','));
    must('garage list shows the filter and the drill (2 items)', names === 'c,d', names);
    if (SHOTS) { await o.pg.screenshot({ path: path.join(SHOTS, 'inv-phone-garage.png') }); }
    must('no page errors (phone)', o.errs.length === 0, o.errs);
    await o.ctx.close();

    // --- a failed save puts the count back ---
    o = await open(browser, { token: true, failPosts: true });
    await o.pg.click('#inv-order');
    await o.pg.click('#pane-inv .inv-row[data-id="a"] [data-act="dec"]');
    await o.pg.waitForTimeout(300);
    const q2 = await o.pg.textContent('#pane-inv .inv-row[data-id="a"] .inv-qty b');
    const msg = await o.pg.textContent('#inv-status');
    must('failed save: count goes back to 3 and says NOT saved', /^3/.test(q2) && /NOT saved/.test(msg), { q2, msg });
    await o.ctx.close();

    // --- not logged in: no items, says why ---
    o = await open(browser, { token: false });
    await o.pg.click('#inv-order');
    const p = await o.pg.textContent('#pane-inv');
    const tn = await tints(o.pg);
    must('no login: pane says family-only / log in, lists nothing, tints nothing', /family-only/.test(p) && /Log in/.test(p) && !(await o.pg.$('#pane-inv .inv-row')) && Object.keys(tn).length === 0, { p, tn });
    if (SHOTS) { o.pg.setViewportSize({ width: 1536, height: 864 }); }
    await o.ctx.close();

    if (SHOTS) {
      o = await open(browser, { token: true });
      await o.pg.click('#inv-order'); await o.pg.waitForTimeout(300);
      await o.pg.screenshot({ path: path.join(SHOTS, 'inv-tv-order.png') });
      await o.ctx.close();
    }
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} INVENTORY MAP CHECK(S) FAILED` : '\nALL INVENTORY MAP CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.stack); process.exit(1); });
