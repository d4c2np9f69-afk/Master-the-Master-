// =============================================================================
// scripts/lib/disk-origin.js  -  added 2026-12-12
//
// WHY. Eight Playwright gates each started their own http.createServer to serve
// the repo. map-live-test.js showed what that costs (8f6282d): a page that
// half-loads under a parallel run fails as a vague page error ("duct is not
// defined") with nothing saying WHICH file did not arrive.
//
//   serveFromDisk(ctxOrPage, root)  - answers every request to ORIGIN straight
//       from disk via route.fulfill: no socket, no port, nothing to race.
//       /api/* falls through to each gate's own mocks.
//   watchLoads(page, errs)          - pushes "LOAD FAILED <url> <why>" and
//       "HTTP <status> <url>" for every LOCAL (127.0.0.1 / localhost) request,
//       so a missing file is named by URL in the gate's "no page errors" check.
//       /api/* is excluded: those are the gate's mocks, and some return
//       non-200 on purpose.
//   HCC_LOAD_PROBE=1                - proof mode. Every page gets an injected
//       <script src="/__load_probe__.js">, and that load is ABORTED. A gate
//       that does not then FAIL naming __load_probe__.js is blind to load
//       failures. Never set in normal runs.
//
// Not a gate (not *-test.js, and run-all-gates.js only scans scripts/ itself).
// =============================================================================
'use strict';
const fs = require('fs');
const path = require('path');

const ORIGIN = 'http://127.0.0.1:8799';   // never listened on: the route answers every request
const PROBE = '/__load_probe__.js';
const PROBING = process.env.HCC_LOAD_PROBE === '1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.gif': 'image/gif' };

function fromDisk(root, pathname, index) {
  let p = decodeURIComponent(pathname);
  if (p.endsWith('/')) p += (p === '/' && index) ? index : 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return { status: 404, body: '' };
  return { status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) };
}

// index: the file served for "/" (default index.html), for gates whose target is not index.html.
async function serveFromDisk(target, root, index) {
  root = path.resolve(root);
  await target.route(ORIGIN + '/**', (rt) => {
    const u = new URL(rt.request().url());
    if (u.pathname.startsWith('/api/')) return rt.fallback();
    if (u.pathname === PROBE) return rt.abort('failed');
    return rt.fulfill(fromDisk(root, u.pathname, index));
  });
}

const isLocal = (u) => { try { const h = new URL(u).hostname; return h === '127.0.0.1' || h === 'localhost'; } catch (_) { return false; } };
const isApi = (u) => { try { return new URL(u).pathname.startsWith('/api/'); } catch (_) { return false; } };

async function watchLoads(page, errs) {
  page.on('requestfailed', (q) => {
    if (isLocal(q.url()) && !isApi(q.url())) errs.push('LOAD FAILED ' + q.url() + ' ' + ((q.failure() || {}).errorText || ''));
  });
  page.on('response', (r) => {
    // 304 is a successful revalidation from a real server (sw-restart); anything else non-200 is a missing load.
    if (isLocal(r.url()) && !isApi(r.url()) && r.status() !== 200 && r.status() !== 304) errs.push('HTTP ' + r.status() + ' ' + r.url());
  });
  if (PROBING) {
    // A page route wins over a context route, so this also covers gates on a real server.
    await page.route('**' + PROBE, (rt) => rt.abort('failed'));
    await page.addInitScript((src) => {
      document.addEventListener('DOMContentLoaded', () => {
        const s = document.createElement('script'); s.src = src; document.head.appendChild(s);
      });
    }, PROBE);
  }
}

module.exports = { ORIGIN, serveFromDisk, watchLoads, fromDisk, PROBE };
