#!/usr/bin/env node
// WHAT OPENS WITHOUT A LOGIN. 2026-12-22, rewritten 12-23. `_redirects` opens the app and sends every other
// address to the front page. The house plan is one of them: a Function with a login check answers it (lockdown-test.js). This gate asks for every tracked file the plain way and the crooked
// ways (%-codes, doubled slashes). It fails if a file outside the app comes
// back, if a file the app needs does not, or if _redirects breaks one of Cloudflare's own rules.
// Usage: node scripts/site-private-test.js
const fs = require('fs'), path = require('path');
const { REPO, isOpen: open, readRules, tracked, siteOf } = require('./lib/site-rules');   // the list of open files is there
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '\n   ' + got)); if (!ok) fails++; };
const rules = readRules();

must('Cloudflare limits: at most 100 patterns, 2000 fixed, 1000 characters a line',
  rules.filter((r) => r.dyn).length <= 100 && rules.filter((r) => !r.dyn).length <= 2000 && rules.every((r) => r.l.length <= 1000), rules.length);
must('fixed paths come before patterns', rules.slice(rules.findIndex((r) => r.dyn)).every((r) => r.dyn), 'a fixed path sits below a pattern');
must('one * at most in each line, and no address twice', rules.every((r) => (r.from.match(/\*/g) || []).length <= 1) && new Set(rules.map((r) => r.from)).size === rules.length, 'see _redirects');
must('no line points to another site', rules.every((r) => /^\/(?!\/)/.test(r.to)), rules.filter((r) => !/^\/(?!\/)/.test(r.to)).map((r) => r.l).join(' | '));
must('the front page does not depend on any line here', !rules.some((r) => r.re.test('/')), rules.filter((r) => r.re.test('/')).map((r) => r.l).join(' | '));

let files;
try { files = tracked(); }
catch (e) { console.log('site-private-test.js: SKIPPED - not a git checkout, so there is no file list to check'); process.exit(fails ? 1 : 0); }
// The file that comes back, redirects followed the way a browser does. '' = the front page, which is the app.
const at = siteOf(rules, files);
const get = (p) => { for (let i = 0; i < 6; i++) { const r = at(p); if (r.file !== undefined) return r.file || 'index.html'; p = r.redirect; } return 'GOES IN A CIRCLE'; };

const closed = files.filter((f) => !open(f));
const plain = closed.filter((f) => get('/' + f) !== 'index.html');
must('every file outside the app is closed (' + closed.length + ' of them)', closed.length > 100 && plain.length === 0,
  'still open: ' + plain.slice(0, 12).join(', ') + (plain.length > 12 ? ' and ' + (plain.length - 12) + ' more' : '') + '\n   See _redirects. If the app needs it, add it there and to OPEN in lib/site-rules.js.');

// Every closed file with each character %-coded in turn, all slashes, all letters and all of it coded; with a slash
// doubled in each place there is one, and at the front; page.html without its .html; and with slashes at the end.
const pc = (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0');
const ways = (f) => {
  const c = [...f], o = [f, c.map(pc).join(''), f.replace(/\//g, '%2F'), f.replace(/[A-Za-z]/g, pc), encodeURI(f), '/' + f, '//' + f, f.replace(/\//g, '//'), '/' + f.replace(/\//g, '//'), './' + f, 'images/..%2f' + f, 'icons/%2e%2e%2f' + f, 'images//..%2F..%2F' + f];
  c.forEach((x, i) => {
    const a = c.slice(0, i).join(''), b = c.slice(i + 1).join('');
    o.push(a + pc(x) + b, a + pc(x).toUpperCase() + b, '/' + a + pc(x) + b); if (x === '/') o.push(a + '//' + b, a + '/./' + b, a + '/%2f' + b);
  });
  return o.map((s) => '/' + s);
};
const names = closed.flatMap((f) => (/\.html$/.test(f) ? [f, f.replace(/\.html$/, ''), f.replace(/(^|\/)index\.html$/, '$1')] : [f])).filter(Boolean);
const every = [...new Set(names.flatMap(ways).flatMap((p) => [p, p + '/', p + '//', p + '////']))];
const past = every.filter((p) => !open(get(p)));
must('and closed however the address is spelled (' + every.length + ' ways)', every.length > 100000 && past.length === 0, past.length + ' get past, such as ' + past.slice(0, 4).join('  '));

const lost = files.filter((f) => open(f) && !/^_/.test(f) && get('/' + f) !== f);
must('every file the app uses comes back as itself (' + files.filter(open).length + ')', lost.length === 0, lost.join(', '));
must('/docs/house-plan lands on the address with the slash, where the login is checked', at('/docs/house-plan').redirect === '/docs/house-plan/', JSON.stringify(at('/docs/house-plan')));

// What the pages themselves ask for (quoted paths and url(...), not notes named in a code comment), taken from
// their own text, so a picture added later is covered as well.
const text = ['index.html', 'service-worker.js', 'manifest.json'].map((f) => fs.readFileSync(path.join(REPO, f), 'utf8')).join('\n');
const asks = [...new Set([...text.matchAll(/(?:["']|url\()(?:\.?\/)?((?:images|icons|fonts|docs)\/[A-Za-z0-9_./-]+)/g)].map((m) => '/' + m[1]))];
const missing = asks.filter((p) => at(p).redirect && !/^\/docs\/house-plan\/?(new-[ab])?$/.test(p));
must('every picture, icon and page the app asks for stays open (' + asks.length + ')', asks.length > 15 && missing.length === 0, missing.join(', '));

console.log(fails ? '\nsite-private-test: ' + fails + ' FAILED' : '\nsite-private-test: all pass'); process.exit(fails ? 1 : 0);
