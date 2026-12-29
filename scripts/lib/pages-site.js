// loewenhome.com on this computer, for tests: the repo's own Functions and _redirects, joined the way Cloudflare
// Pages joins them (2026-12-23). No socket, no network, no account; the store is a plain Map.
//   const site = makeSite({ repo, kv });            // kv = kvOf({ key: value })
//   const r = await site.fetch('/api/files', { headers });   // a real Response; redirects are not followed
//   makeSite({ repo, kv, functionsOff: true })      // the day's request limit is used up, "fail open"
//
// Followed from Cloudflare's published source (workers-sdk: pages-template-worker.ts, pages-shared/asset-server) and
// checked against the live site for %-codes and doubled slashes. What it cannot show: Cloudflare's own cache, real
// store delays, and any rule of theirs that is not in that source.
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url'), zlib = require('zlib');
// A Function may import a .bin file and gets its bytes as an ArrayBuffer (developers.cloudflare.com/pages/functions/
// module-support). Node does not know that by itself.
require('module').registerHooks({ load(url, context, next) {
  return !/\.bin$/.test(url) ? next(url, context) : { format: 'module', shortCircuit: true, source: `import fs from 'node:fs'; const b = fs.readFileSync(new URL(${JSON.stringify(url)})); export default b.buffer.slice(b.byteOffset, b.byteOffset + b.length);` };
} });
const { REPO, tracked, readRules, siteOf } = require('./site-rules');

const TYPES = { html: 'text/html; charset=utf-8', js: 'application/javascript', mjs: 'application/javascript', css: 'text/css; charset=utf-8', json: 'application/json',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', pdf: 'application/pdf', md: 'text/markdown; charset=utf-8', txt: 'text/plain; charset=utf-8' };

function walk(dir, base) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = base ? base + '/' + e.name : e.name;
    return e.name === '.git' || e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(dir, e.name), rel) : [rel];
  });
}

/** The store. log gets every read; fail = every call throws, as when the store is down. */
function kvOf(seed, { fail, log } = {}) {
  const m = new Map(Object.entries(seed || {}));
  const go = () => { if (fail) throw new Error('store is down'); };
  return {
    m,
    async get(k, how) {
      go(); if (log) log.push(k);
      if (!m.has(k)) return null;
      const v = m.get(k), type = how && how.type ? how.type : how;
      if (type === 'arrayBuffer') { const b = Buffer.from(v); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }
      return type === 'json' ? JSON.parse(String(v)) : String(v);
    },
    async put(k, v, o) { go(); m.set(k, typeof v === 'string' ? v : Buffer.from(v)); if (o && o.expirationTtl !== undefined && !(o.expirationTtl >= 60)) throw new Error('KV: expirationTtl must be 60 or more'); },
    async delete(k) { go(); m.delete(k); },
    async list({ prefix = '' } = {}) { go(); return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; },
  };
}

function makeSite({ repo = REPO, kv, env = {}, functionsOff = false } = {}) {
  repo = path.resolve(repo);
  const files = (fs.existsSync(path.join(repo, '.git')) ? tracked(repo) : walk(repo, '')).filter((f) => fs.existsSync(path.join(repo, f)));
  const at = siteOf(readRules(repo), files.filter((f) => !/^functions\//.test(f) && !/^_(redirects|headers)$/.test(f)));
  // [name] is one part, [[name]] any number of parts, index.js the folder itself. Compared with the address as typed,
  // whatever its case, with or without one slash at the end. The fixed names are tried first.
  const routes = files.filter((f) => /^functions\/.*\.js$/.test(f)).map((f) => {
    const names = [], parts = f.slice(10, -3).split('/'); if (parts[parts.length - 1] === 'index') parts.pop();
    const re = parts.map((p) => { const all = /^\[\[(\w+)\]\]$/.exec(p), one = /^\[(\w+)\]$/.exec(p); if (all || one) names.push((all || one)[1]);
      return all ? '((?:/[^/]+)*)' : one ? '/([^/]+)' : '/' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
    return { f, names, re: new RegExp('^' + re + '/?$', 'i'), rank: names.length * 1000 - parts.length };
  }).sort((a, b) => a.rank - b.rank);

  function still(request) {
    const u = new URL(request.url), r = at(u.pathname);
    if (r.redirect !== undefined) return new Response(null, { status: Number(r.rule.split(/\s+/)[2] || 302), headers: { location: r.redirect } });
    const f = r.file || 'index.html', body = request.method === 'HEAD' ? null : fs.readFileSync(path.join(repo, f));
    return new Response(body, { status: 200, headers: { 'content-type': TYPES[f.split('.').pop().toLowerCase()] || 'application/octet-stream', 'x-test-file': f } });
  }

  async function answer(address, init) {
    const request = new Request('https://site.test' + address, init), p = new URL(request.url).pathname;
    if (!functionsOff) for (const r of routes) {
      const hit = r.re.exec(p); if (!hit) continue;
      const mod = await import(pathToFileURL(path.join(repo, r.f)).href);
      const m = request.method, fn = mod['onRequest' + m[0] + m.slice(1).toLowerCase()] || mod.onRequest;
      if (!fn) continue;
      const params = {}; r.names.forEach((n, i) => { const v = hit[i + 1]; params[n] = /^(?:\/|$)/.test(v) ? v.split('/').filter(Boolean) : v; });
      const res = await fn({ request, env: { MOWER_KV: kv, ASSETS: { fetch: async (q) => still(typeof q === 'string' ? new Request(q) : q) }, ...env }, params, data: {}, functionPath: p, next: async () => still(request), waitUntil() {}, passThroughOnException() {} });
      // Sent zipped: Cloudflare passes it on as it is, and the browser unzips it. This is the browser's part.
      if (res.headers.get('content-encoding') !== 'gzip' || m === 'HEAD') return res;
      const h = new Headers(res.headers); h.delete('content-encoding');
      return new Response(zlib.gunzipSync(Buffer.from(await res.arrayBuffer())), { status: res.status, headers: h });
    }
    return still(request);
  }
  return { fetch: answer, files };
}

module.exports = { makeSite, kvOf, walk };
