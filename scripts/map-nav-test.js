#!/usr/bin/env node
// HOUSE MAP NAVIGATION ON A PHONE (#357, 2026-12-14). Jeff: the house map is "almost useless the way
// the navigation is currently". Loads the real plan page at iPhone size, sends REAL two-finger touch
// events through Chromium (CDP Input.dispatchTouchEvent, which the page receives as pointer events),
// and reads the zoom the map actually applied.
//   - spreading two fingers must zoom IN; pinching them together must zoom OUT
//   - one finger must still pan (the old behaviour must not break)
// Files come FROM DISK through a route (no socket - see map-live-test.js 12-12), nothing leaves the machine.
const fs = require('fs'), path = require('path');
const REPO = path.join(__dirname, '..');
const { chromium, devices } = require(path.join(REPO, 'node_modules', 'playwright'));
const ORIGIN = 'http://127.0.0.1:8799';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
function fromDisk(pathname) {
  let p = decodeURIComponent(pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(REPO, p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return { status: 404, body: '' };
  return { status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) };
}
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };
const view = (pg) => pg.evaluate(() => { const t = document.getElementById('world').getAttribute('transform') || '';
  const m = t.match(/translate\(([-\d.e]+) ([-\d.e]+)\) scale\(([-\d.e]+)\)/); return m ? { tx: +m[1], ty: +m[2], k: +m[3] } : null; });

(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await ctx.route('**/*', (rt) => {
      const rq = rt.request(), u = new URL(rq.url());
      if (u.hostname !== '127.0.0.1' || rq.method() !== 'GET') return rt.abort();
      if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return rt.fulfill(fromDisk(u.pathname));
    });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
    await pg.goto(ORIGIN + '/docs/house-plan/', { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => /scale/.test(document.getElementById('world').getAttribute('transform') || ''), null, { timeout: 15000 });
    await pg.waitForTimeout(300);
    const box = await pg.locator('#plan').boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const cdp = await ctx.newCDPSession(pg);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
    async function twoFinger(fromGap, toGap) {
      await touch('touchStart', [[cx - fromGap, cy], [cx + fromGap, cy]]);
      for (let s = 1; s <= 8; s++) { const g = fromGap + (toGap - fromGap) * s / 8; await touch('touchMove', [[cx - g, cy], [cx + g, cy]]); }
      await touch('touchEnd', []);
    }
    const v0 = await view(pg);
    await twoFinger(30, 120);
    const v1 = await view(pg);
    must('spreading two fingers zooms IN', v1 && v0 && v1.k > v0.k * 1.5, { before: v0, after: v1 });
    await twoFinger(120, 30);
    const v2 = await view(pg);
    must('pinching two fingers together zooms OUT', v2 && v2.k < v1.k / 1.5, { before: v1, after: v2 });
    await touch('touchStart', [[cx, cy]]);
    for (let s = 1; s <= 6; s++) await touch('touchMove', [[cx + s * 10, cy + s * 5]]);
    await touch('touchEnd', []);
    const v3 = await view(pg);
    must('one finger still pans, zoom unchanged', v3 && Math.abs(v3.k - v2.k) < 1e-6 && Math.abs(v3.tx - v2.tx) > 20, { before: v2, after: v3 });
    must('no page errors', errs.length === 0, errs);
  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} MAP NAV CHECK(S) FAILED` : '\nALL MAP NAV CHECKS PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.stack); process.exit(1); });
