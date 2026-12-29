// What the public can open, in one place (2026-12-23). Used by site-private-test.js, lockdown-test.js and
// project-files-pack.js, so "closed" means the same thing to the tests and to the copy made for the family.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const REPO = path.join(__dirname, '..', '..');

// The app, and nothing else. _redirects and _headers are read by Cloudflare and never served.
const OPEN = [/^index\.html$/, /^manifest\.json$/, /^service-worker\.js$/, /^js\/week\.js$/, /^js\/bills\.js$/, /^js\/show\.js$/, /^fonts\//, /^icons\//, /^images\//,
  /^_(redirects|headers)$/];
const isOpen = (f) => OPEN.some((r) => r.test(f));
const tracked = (repo) => execFileSync('git', ['ls-files', '-z'], { cwd: repo || REPO, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);

// _redirects the way Cloudflare reads it (workers-sdk, workers-shared/asset-worker: rules-engine.ts, handler.ts):
// * is any text, :name is one part of the address with no slash in it, and the address is compared as typed. Lines
// before the first pattern are looked up whole; patterns are then tried from the top.
function readRules(repo) {
  const file = path.join(repo || REPO, '_redirects');
  let seenPattern = false;
  return (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').split(/\r?\n/).map((l) => l.trim())
    .filter((l) => l && l[0] !== '#').map((l) => {
      const [from, to, code] = l.split(/\s+/), names = [];
      const re = new RegExp('^' + from.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*|:([A-Za-z]\w*)/g, (m, n) => { names.push(n || 'splat'); return n ? '([^/]+)' : '(.*)'; }) + '$');
      const dyn = names.length > 0; seenPattern = seenPattern || dyn;
      return { l, from, to, code: Number(code || 302), re, names, dyn, fixed: !seenPattern };
    });
}

/** What an address gives when no Function answers it: { redirect } or { file }, file '' = the front page.
 *  Files are looked up after %-codes are read, with doubled slashes joined (both seen on the live site 2026-12-23
 *  with an icon), and page.html also answers at /page. */
function siteOf(rules, files) {
  const have = new Set(files);
  return (address) => {
    let p = new URL('https://x' + address).pathname;
    const r = rules.find((x) => x.fixed && x.from === p) || rules.find((x) => !x.fixed && x.re.test(p));
    if (r) {
      const got = r.re.exec(p); let to = r.to;
      r.names.forEach((n, i) => { to = to.replaceAll(':' + n, got[i + 1]); });
      to = to.replace(/[/\\]+/g, '/');
      if (r.code !== 200) return { redirect: to, rule: r.l };
      p = new URL(to, 'https://x').pathname;
    }
    try { p = decodeURIComponent(p); } catch (_) { /* looked up as it is */ }
    p = p.replace(/\/{2,}/g, '/').slice(1);
    for (const f of p === '' || p.endsWith('/') ? [p + 'index.html', p.slice(0, -1) + '.html'] : [p, p + '.html', p + '/index.html']) if (have.has(f)) return { file: f };
    return { file: '' };
  };
}

module.exports = { REPO, OPEN, isOpen, tracked, readRules, siteOf };
