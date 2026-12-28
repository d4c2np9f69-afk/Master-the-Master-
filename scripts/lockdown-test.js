#!/usr/bin/env node
// lockdown-test.js - the project files and the house plan: shut for the public, open for the family (2026-12-23).
//
// It runs the real Functions and the real _redirects, joined as Cloudflare joins them (lib/pages-site.js), over a
// pretend store that holds the login and nothing else, as on the day this ships: the family copy of the files
// (docs/family-copy, made by project-files-pack.js) is part of the code. A project file that is not in that copy, or
// is there in an older version, is a FAIL, and so is one that opens without the login. For EVERY closed file it asks:
//   the public address, plain and spelled crookedly          -> never the file
//   /api/files with no login, a wrong one, the store missing -> refused, and it does not say whether the file exists
//   /api/files with the family login                         -> the file, byte for byte, or what the copy says is different
// The house plan is asked for the same way, with the 10-minute pass a page load needs (a frame cannot send a login).
// Then the ways round it (.., coded slashes, the login in the address), the daily limit used up, and that the app
// itself still opens for everybody and carries no VIN, station ID or position.
// Nothing here reaches the live site. Every login and secret in it is made up.
//
// Usage: node scripts/lockdown-test.js [--node] [--repo <dir>] [--shots <dir>]
//   --node  without the browser part      --repo  test another copy of the repo (it must FAIL on the copy before this)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const REPO = path.resolve(arg('--repo') || path.join(__dirname, '..')), SHOTS = arg('--shots');
const { isOpen, tracked } = require('./lib/site-rules');
const { makeSite, kvOf } = require('./lib/pages-site');
const { HOME, PARTS, staged, read, check: notRight, blank, make } = require('./project-files-pack');
const { find } = require('./lib/private-scan'), { scan } = require('./lib/secret-scan');
// Files nobody can open in the app. One more is a decision, not an accident: add it here only after that.
const KNOWN_OUT = ['docs/lighting/HCC_Floorplan_STAGE2_DEVICE_KEY.pdf'];   // holds the station ID; its .html twin opens

let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? '  -> ' + String(detail).slice(0, 400) : '')); } };
const some = (a) => a.length + (a.length ? ': ' + a.slice(0, 5).join('  ') : '');

const pretend = require('./pretend-store.js');
const FAMILY = 'test-family-login-0123456789', MAINT = 'test-maintenance-0123456789', HOUSE = 'test-home-assistant-token-0123456789', PW = '4071';
const enc = (n) => n.split('/').map(encodeURIComponent).join('/');
const ask = (n) => '/api/files' + (n ? '?p=' + enc(n) : '');
const as = (t) => ({ headers: { 'X-HCC-Ctrl': t } });

(async () => {
  console.log('\n-- the copy for the family --');
  const src = staged(), copy = read(), bin = Object.fromEntries(PARTS.map((p) => [p, fs.readFileSync(path.join(REPO, HOME, p + '.bin'))]));
  const seed = () => ({ ctrl_token: FAMILY, mower_ctrl_token: MAINT, auth_ha_token: HOUSE });
  const kv = kvOf(seed()), site = makeSite({ repo: REPO, kv }), text = async (r) => r.text();
  const names = copy.list.files.map((f) => f[0]), left = copy.list.out.map((f) => f[0]), front = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
  const closed = tracked().filter((f) => !isOpen(f)), packed = (f) => bin[f[1]].subarray(f[2], f[2] + f[3]);
  const say = notRight(src, copy, bin);
  check(`every closed project file is in the copy, in the version of this commit (${names.length}). If not: git add, then node scripts/sync-mirrors.js`, names.length > 500 && say.length === 0, some(say));
  check(`the only ones that do not open are the ones known (${left.length})`, left.every((f) => KNOWN_OUT.includes(f)), left.filter((f) => !KNOWN_OUT.includes(f)).join('  '));
  {
    // Is that check itself any good? The same copy, spoiled in each way it can be.
    const f0 = copy.list.files[0], list = (files) => ({ ...copy, list: { ...copy.list, files } }), more = new Map(src), n = f0[0]; more.set('docs/new.md', { id: 'x', buf: Buffer.from('x') });
    const older = { ...copy, from: { ...copy.from, [n]: 'x' } }, cutShort = { ...bin, text: bin.text.subarray(0, bin.text.length - 1) };
    check('(it sees a new file, a missing one, an old version, a deleted file, and a copy cut short)', [[more, copy, bin], [src, list(copy.list.files.slice(1)), bin], [src, older, bin], [src, list(copy.list.files.concat([['docs/gone.md', 'text', 1, 1, 1, '']])), bin], [src, copy, cutShort]].every((a) => notRight(...a).length === 1));
  }
  {
    // Nobody should have to remember the packer: sync-mirrors.js runs before every commit and must call it. Tried here
    // without writing: the same staged files plus one new document, and no mirror folders in sight.
    const { spawnSync, execFileSync } = require('child_process'), os = require('os'), git = (env, ...a) => execFileSync('git', a, { cwd: REPO, env, encoding: 'utf8' }).trim();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hcc-sync-')), index = path.join(dir, 'index'), env = { ...process.env, USERPROFILE: dir, PUBLIC: dir, HOME: os.homedir() };
    const sync = (e) => spawnSync(process.execPath, ['scripts/sync-mirrors.js', '--dry-run'], { cwd: REPO, env: e, encoding: 'utf8', maxBuffer: 1 << 26 });
    try {
      fs.copyFileSync(path.resolve(REPO, git(env, 'rev-parse', '--git-path', 'index')), index);
      const calm = sync(env), more = { ...env, GIT_INDEX_FILE: index }; git(more, 'update-index', '--add', '--cacheinfo', `100644,${src.get('CLAUDE.md').id},docs/new-for-the-test.md`);
      const due = sync(more);
      check('sync-mirrors.js makes the copy again when a closed file changed, and only then', calm.status === 0 && /Family copy: up to date/.test(calm.stdout) && due.status === 0 && /WOULD MAKE the family copy again: 1 changed: docs\/new-for-the-test\.md/.test(due.stdout), (calm.stdout + calm.stderr + due.stdout + due.stderr).slice(0, 500));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  // What is different is said, and is true. last = what must come back for each file.
  const last = new Map(), lies = [];
  for (const f of copy.list.files) {
    const [n, part, , , size, how, zipped] = f, was = src.get(n).buf, got = zipped ? zlib.gunzipSync(packed(f)) : packed(f);
    const b = /^blanked/.test(how) ? blank(was.toString('utf8')) : null;
    const ok = how === '' || how === 'zipped' ? got.equals(was) : how === 'smaller' ? part === 'picture' && got.readUInt16BE(0) === 0xffd8 && got.length > 2000 : b && b.n > 0 && got.toString('utf8') === b.text && b.text.includes('REDACTED');
    if (!ok || got.length !== size) lies.push(n + ' ' + how);
    last.set(n, how === '' || how === 'zipped' ? was : Buffer.from(got));
  }
  const hows = (re) => copy.list.files.filter((f) => re.test(f[5])).length;
  check(`every copy is letter for letter, or different in the way the list says (${hows(/^blanked/)} with values blanked out, ${hows(/^smaller$/)} smaller pictures)`, lies.length === 0, some(lies));
  const told = copy.list.files.filter((f) => f[1] === 'text').flatMap((f) => { const t = last.get(f[0]).toString('utf8'); return find(t, true).map((h) => f[0] + ' ' + h[0]).concat(scan(t).map((h) => f[0] + ' ' + h.kind)); });
  check('no password, token, VIN, station ID or position in any text of the copy', told.length === 0, some(told));
  check('nor the camera\'s own notes in a picture', bin.picture.indexOf('Exif\0') < 0);
  const mb = Object.values(bin).reduce((a, b) => a + b.length, 0) / 1048576;
  check(`the copy is well under the 64 MB Cloudflare allows for the code (${mb.toFixed(1)} MB)`, mb < 40 && Object.values(bin).every((b) => b.length < 20 * 1048576));
  // Made up here, so that the check itself is checked: each of these must be blanked out, everywhere in the file.
  const plant = { 'a password': ['password: `Zq7' + 'x9Lm2`', 'Zq7x9Lm2'], 'a token in an address': ['https://x.test/?access_' + 'token=abcdef0123456789abcd', 'abcdef0123456789abcd'], 'a login in an address': ['rtsp://cam:' + 'Hunter22@10.0.0.9/', 'Hunter22'], 'the station ID': ['pws/KTN' + 'EXAMPLE12"', 'KTN' + 'EXAMPLE12'] };
  for (const [what, [t, value]] of Object.entries(plant)) { const m = make('docs/x.md', Buffer.from('One\n' + t + '\nTwo ' + value + '\n')); check(`${what}: blanked out, both times it is written`, !!m.buf && !m.buf.includes(value) && /^One\n[\s\S]*REDACTED[\s\S]*\nTwo REDACTED\n$/.test(m.buf.toString()) && m.how === 'blanked 2', m.how || m.why); }
  check('a private key: the whole file stays out', !!make('docs/x.md', Buffer.from('-----BEGIN ' + 'PRIVATE KEY-----\nabc')).why);
  check('a plain file is left as it is', make('docs/x.md', Buffer.from('The password goes in the box on the first screen.')).how === '');
  check('a PDF, a zip or a binary file nobody can read stays out', ['a.pdf', 'a.zip', 'a.dat'].every((n) => !!make(n, Buffer.from([80, 0, 1])).why));
  // PROJECT FILES is the only way in. A plain link in the app to a closed file would open nothing.
  const linked = [...front.matchAll(/(?:href|src|action)\s*=\s*\\?["']([^"'\\\s]+)|(?:fetch|open)\(\s*["'`]([^"'`\s]+)/g)].map((m) => (m[1] || m[2]).replace(/^https:\/\/loewenhome\.com/, '').replace(/^\.?\//, '').replace(/[?#].*/, ''));
  const dead = linked.filter((a) => closed.includes(a) || (closed.includes(a + 'index.html') && a !== 'docs/house-plan/')); check(`no link in the app leads to a closed file (${linked.length} looked at)`, linked.length > 20 && dead.length === 0, some(dead));

  console.log('\n-- the public address of every closed file --');
  // What came back is the file when it is not the front page and not a redirect.
  const isFile = async (r) => { if (r.status >= 300 && r.status < 400) return false; const f = r.headers.get('x-test-file'); return f ? !isOpen(f) : r.status === 200 && (await text(r)) !== front; };
  const opens = async (s, addresses, init) => { const o = []; for (const a of addresses) if (await isFile(await s.fetch(a, init))) o.push(a); return o; };
  const plain = closed.map((f) => '/' + enc(f)), pc = (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0');
  const crooked = closed.flatMap((f) => ['//' + f, '///' + f, '/' + f.replace('/', '//'), '/' + f.replace(/\//g, '%2F'), '/' + pc(f[0]) + f.slice(1), '/' + f.slice(0, -1) + pc(f.slice(-1)), '/' + f.toUpperCase(), '/' + f + '/', '/' + f + '//', '/images/..%2f' + f, '/icons/%2e%2e/' + f, '/' + f + '?p=1',
    ...(/\.html$/.test(f) ? ['/' + f.replace(/\.html$/, ''), '/' + f.replace(/index\.html$/, '')] : [])]);
  let o = await opens(site, plain); check(`signed out: closed (${plain.length})`, o.length === 0, some(o));
  o = await opens(site, crooked); check(`and spelled crookedly (${crooked.length})`, o.length === 0, some(o));
  o = await opens(site, plain, as(FAMILY)); check('even with the login: these addresses never open, so a cache can never hold one', o.length === 0, some(o));
  const off = makeSite({ repo: REPO, kv, functionsOff: true });
  o = (await opens(off, plain)).concat(await opens(off, crooked), await opens(off, names.map(ask), as(FAMILY)));
  check('the day\'s request limit used up: no Function runs, and still nothing opens', o.length === 0, some(o));
  const fn = tracked().filter((f) => /^functions\//.test(f)); o = await opens(off, fn.flatMap((f) => ['/' + f, '/' + f.replace(/^functions\//, '')]));
  check('nor the code of the Functions', o.length === 0, some(o));

  console.log('\n-- /api/files --');
  const every = names.concat(left);
  const status = async (s, list, init) => { const c = {}; for (const n of list) { const r = await s.fetch(ask(n), init); c[r.status] = (c[r.status] || 0) + 1; } return JSON.stringify(c); };
  const all = (n, code) => JSON.stringify({ [code]: n });
  check(`signed out: refused (${every.length})`, await status(site, every) === all(every.length, 401), await status(site, every));
  const said = new Set(); for (const n of [names[0], left[0] || names[1], 'docs/no-such-file.md', '', '../x']) { const r = await site.fetch(ask(n)); said.add(r.status + await text(r)); }
  check('and the refusal is the same for a file that is not there', said.size === 1 && [...said][0].startsWith('401'), [...said].join(' | '));
  for (const [what, t] of [['a wrong login', 'x'.repeat(FAMILY.length)], ['an empty one', ''], ['half of it', FAMILY.slice(0, 16)], ['it with something added', FAMILY + 'x'], ['the Home Assistant token', HOUSE], ['the word undefined', 'undefined'], ['the word null', 'null']])
    check(`${what}: refused`, await status(site, names.slice(0, 20).concat(''), as(t)) === all(21, 401));
  let r = await site.fetch(ask(names[0]) + '&ctrl_token=' + FAMILY); check('the login in the address: refused', r.status === 401, r.status);
  r = await site.fetch(ask(names[0]), { headers: { Cookie: 'ctrl_token=' + FAMILY, Authorization: 'Bearer ' + FAMILY } }); check('the login in a cookie or in Authorization: refused', r.status === 401, r.status);
  for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) { r = await site.fetch(ask(names[0]), { method: m, ...as(FAMILY) }); check(`${m}: refused`, r.status === 405, r.status); }

  const wrong = []; for (const n of names) { const q = await site.fetch(ask(n), as(FAMILY)); if (q.status !== 200 || !Buffer.from(await q.arrayBuffer()).equals(last.get(n))) wrong.push(n + ' ' + q.status); }
  check(`signed in: every file opens (${names.length}), ${names.filter((n) => last.get(n) === src.get(n).buf).length} of them byte for byte`, wrong.length === 0, some(wrong));
  check('the maintenance token opens them too', (await site.fetch(ask(names[0]), as(MAINT))).status === 200);
  check(`the ones left out do not open for anybody (${left.length})`, !/200/.test(await status(site, left, as(FAMILY))), await status(site, left, as(FAMILY)));
  r = await site.fetch(ask(''), as(FAMILY)); const list = r.status === 200 ? await r.json().catch(() => ({})) : {};
  check('the list names every file and every one left out, and nothing about where they are stored', (list.files || []).length === names.length && (list.out || []).length === left.length && (list.files || [[]]).every((f) => f.length === 3 && typeof f[1] === 'number'));
  r = await site.fetch(ask(names.find((n) => /\.html$/.test(n))), as(FAMILY)); const h = (n) => r.headers.get(n) || '';
  check('a web page comes as text, sealed, and is not to be stored', h('content-type').startsWith('text/plain') && h('cache-control') === 'no-store' && h('x-content-type-options') === 'nosniff' && /^sandbox;/.test(h('content-security-policy')), h('content-type') + ' ' + h('cache-control'));

  const n0 = names.find((n) => /^docs\//.test(n)), t0 = n0.slice(5);
  const tricks = ['docs/../' + n0, './' + n0, '/' + n0, n0 + '/', 'docs//' + t0, 'docs%2F' + t0, 'docs%2f' + t0, 'docs%252F' + t0, '%2e%2e/' + n0, '%252e%252e/' + n0, 'docs%5C' + t0, 'docs\\' + t0, n0 + '%00', 'https://site.test/' + n0, '//other.test/' + n0,
    'ctrl_token', 'auth_ha_token', HOME + 'text.bin', HOME + 'index.js', 'text', '.', '..', '.git/config', 'docs/.git/config', 'HCC-secrets/HCC_ACCESS.md', '../HCC-secrets/HCC_ACCESS.md', 'C:/x', ' ' + n0, n0.toUpperCase(), 'constructor', '__proto__', '%', '%E0%A4%A'];
  const got = []; for (const t of tricks) { const q = await site.fetch('/api/files?p=' + t, as(FAMILY)); const b = await text(q); if (![400, 404].includes(q.status) || /test-(family|home|maint)/.test(b)) got.push(t + ' ' + q.status); }
  check(`signed in, ${tricks.length} tricks with the name: all refused`, got.length === 0, some(got));
  r = await site.fetch(ask(n0) + '&p=' + names[1], as(FAMILY)); check('two names at once: refused', r.status === 400, r.status);
  for (const a of ['/api/files/' + n0, '/api/files/../../' + n0, '//api/files?p=' + n0, '/api//files?p=' + n0]) { const q = await site.fetch(a, as(FAMILY)); check(`${a.slice(0, 22)}...: no file`, !(await isFile(q)), q.status); }

  console.log('\n-- when something is missing --');
  const refused = async (what, k, code) => { let q; try { q = await makeSite({ repo: REPO, kv: k }).fetch(ask(names[0]), as(FAMILY)); } catch (e) { q = { status: 'an error page' }; } check(`${what}: refused`, q.status === code, q.status); };
  await refused('the store is not connected', undefined, 500);
  await refused('the store is down', kvOf(seed(), { fail: true }), 500);
  const without = (k, v) => { const x = kvOf(seed()); if (v === undefined) x.m.delete(k); else x.m.set(k, v); return x; };
  { const x = without('ctrl_token'); x.m.delete('mower_ctrl_token'); await refused('no login was ever saved', x, 401); }
  { const x = without('ctrl_token', ''); x.m.delete('mower_ctrl_token'); const q = await makeSite({ repo: REPO, kv: x }).fetch(ask(names[0]), as('')); check('an empty saved login is not matched by an empty one', q.status === 401, q.status); }

  console.log('\n-- the app, for everybody --');
  for (const [a, f] of [['/', 'index.html'], ['/manifest.json', 'manifest.json'], ['/service-worker.js', 'service-worker.js']]) { r = await site.fetch(a); check(`${a} opens`, r.headers.get('x-test-file') === f, r.status); }
  const pics = tracked().filter((f) => /^(icons|images)\//.test(f)), gone = []; for (const f of pics) { const q = await site.fetch('/' + enc(f)); if (q.headers.get('x-test-file') !== f) gone.push(f); }
  check(`every icon and picture opens (${pics.length})`, pics.length > 20 && gone.length === 0, some(gone));
  const bad = []; for (const f of site.files.filter((x) => isOpen(x) && /\.(html|js|json)$/.test(x))) for (const [kind, line] of find(fs.readFileSync(path.join(REPO, f), 'utf8'))) bad.push(`${f} ${kind} line ${line}`);
  check('no VIN, station ID or position in anything the public can open', bad.length === 0, some(bad));
  check('and no login', !front.includes(HOUSE) && !/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/.test(front));

  console.log('\n-- the house plan --');
  const MAP = '/docs/house-plan/', planFiles = ['index.html', 'plan-3d.js', 'plan-app.js', 'plan-data.js', 'plan-demo.js', 'plan-live.js', 'plan-needs.js', 'plan-walk.js', 'plan-out.js', 'plan-touch.js'];
  const real = Object.fromEntries(planFiles.map((f) => [f, fs.readFileSync(path.join(REPO, 'docs/house-plan', f), 'utf8').replace(/\r\n/g, '\n')]));
  const whole = { ...real }, scripts = planFiles.filter((f) => /\.js$/.test(f)); require('./house-plan-pack').bare(scripts.map((f) => real[f])).forEach((t, i) => { real[scripts[i]] = t; });   // the site hands the scripts out without their comments
  const inIt = (t) => planFiles.some((f) => t.includes(real[f].slice(900, 1000)) || t.includes(whole[f].slice(900, 1000)));       // any piece of the real thing
  const ways = [MAP, MAP + '?embed=1', MAP.slice(0, -1), MAP.toUpperCase(), '/' + MAP, '/docs//house-plan/', '/docs/%68ouse-plan/', MAP + '../house-plan/', ...planFiles.concat('served.js', '.asset-version.json').flatMap((f) => [MAP + f, MAP + f + '?v=1', MAP + f + '/', '/' + MAP + f, MAP + '/' + f, MAP + 'x/..%2f' + f])];
  const seen = async (s, list, init) => { const l = []; for (const a of list) { const q = await s.fetch(a, init); if (inIt(await text(q))) l.push(a); } return l; };
  o = await seen(site, ways); check(`signed out: no part of it comes back (${ways.length} addresses)`, o.length === 0, some(o));
  o = await seen(off, ways, as(FAMILY)); check('nor with the day\'s request limit used up', o.length === 0, some(o));
  o = await seen(site, ways, as(FAMILY)); check('the login alone does not open a page load, so it is never needed in one', o.length === 0, some(o));
  r = await site.fetch(MAP + '?embed=1'); let g = await text(r); check('a page load gets the small page that asks for the pass (401, not stored)', r.status === 401 && /X-HCC-Ctrl/.test(g) && g.length < 6000 && /no-store/.test(r.headers.get('cache-control') || ''), r.status);
  const askPass = (t, s = site, address = MAP) => s.fetch(address, { method: 'POST', headers: t === undefined ? {} : { 'X-HCC-Ctrl': t } });
  for (const [what, t] of [['no login', undefined], ['a wrong login', 'x'.repeat(28)], ['an empty one', ''], ['the Home Assistant token', HOUSE]]) { r = await askPass(t); check(`${what}: no pass`, r.status === 401 && !r.headers.get('set-cookie'), r.status); }
  r = await askPass(undefined, site, MAP + '?ctrl_token=' + FAMILY); check('the login in the address: no pass', r.status === 401 && !r.headers.get('set-cookie'), r.status);
  r = await askPass(FAMILY); const setc = r.headers.get('set-cookie') || '', pass1 = setc.split(';')[0];
  check('the family login gets one: 10 minutes, this folder only, hidden from scripts and from other sites', r.status === 200 && ['Max-Age=600', 'Path=/docs/house-plan', 'Secure', 'HttpOnly', 'SameSite=Strict'].every((x) => setc.split('; ').includes(x)), setc.replace(/=\d+\.[0-9a-f]+/, '=...'));
  check('and the pass does not hold the login', !!pass1 && !setc.includes(FAMILY) && !setc.includes(Buffer.from(FAMILY).toString('base64')) && !setc.includes(Buffer.from(FAMILY).toString('hex')));
  const withPass = (c) => ({ headers: { Cookie: c } }), short = [];
  for (const f of planFiles) { const q = await site.fetch(MAP + f + '?v=1', withPass('a=b; ' + pass1)); if (q.status !== 200 || (await text(q)) !== real[f] || !/no-store/.test(q.headers.get('cache-control') || '')) short.push(f + ' ' + q.status); }
  r = await site.fetch(MAP + '?embed=1', withPass(pass1)); check('with the pass the page and all its scripts come, letter for letter (the scripts without their comments)', short.length === 0 && (await text(r)) === real['index.html'], some(short));
  r = await site.fetch(MAP.slice(0, -1) + '?embed=1', withPass(pass1)); check('without the slash it goes to the address with one, and keeps ?embed=1', r.status === 302 && r.headers.get('location') === MAP + '?embed=1', r.headers.get('location'));
  const sign = (t, k) => t + '.' + require('crypto').createHmac('sha256', k).update('house-map ' + t).digest('hex'), nowS = Math.floor(Date.now() / 1000), nm = pass1.split('=')[0];
  check('(a pass made here with the same recipe is taken, so the next ones fail for the right reason)', (await site.fetch(MAP, withPass(nm + '=' + sign(nowS + 60, FAMILY)))).status === 200);
  for (const [what, c] of [['one that ran out', sign(nowS - 1, FAMILY)], ['one that says it lasts a year', sign(nowS + 31536000, FAMILY)], ['one signed with something else', sign(nowS + 60, HOUSE)], ['one with a letter changed', pass1.slice(nm.length + 1).replace(/.$/, (x) => (x === '0' ? '1' : '0'))], ['one with its time moved on', sign(nowS + 60, FAMILY).replace(/^\d+/, String(nowS + 300))], ['an empty one', ''], ['the login itself', FAMILY]])
    { r = await site.fetch(MAP + 'plan-data.js', withPass(nm + '=' + c)); check(`${what}: refused`, r.status === 401 && !inIt(await text(r)), r.status); }
  r = await site.fetch(ask(names[0]), withPass(pass1)); check('the pass opens the map only, not the project files', r.status === 401, r.status);
  const other = kvOf(seed()); other.m.set('ctrl_token', 'a-new-family-login-0123456789'); r = await makeSite({ repo: REPO, kv: other }).fetch(MAP, withPass(pass1)); check('after the family login is changed, an old pass is refused', r.status === 401, r.status);
  for (const n of ['../../CLAUDE.md', '..%2f..%2fCLAUDE.md', 'served.js', '.asset-version.json', 'constructor', '__proto__', 'x']) { r = await site.fetch(MAP + n, withPass(pass1)); g = await text(r); if (r.status === 200 && g !== front) check('with the pass, ' + n + ' gives nothing', false, r.status); }
  for (const [what, k, code] of [['the store is not connected', undefined, 500], ['the store is down', kvOf(seed(), { fail: true }), 503]]) { const s = makeSite({ repo: REPO, kv: k }); r = await s.fetch(MAP, withPass(pass1)); const p = await askPass(FAMILY, s); check(`${what}: no map and no pass`, r.status === code && p.status === code && !p.headers.get('set-cookie'), r.status + ' ' + p.status); }

  // What a phone keeps of it: service-worker.js itself, with a pretend cache that notes what it is given.
  const kept = async (address) => {
    const put = [], on = {}, cache = { put: async (q) => { put.push(q.url || q); }, addAll: async () => {}, add: async () => {} };
    const self = { addEventListener: (n, f) => { on[n] = f; }, skipWaiting() {}, clients: { claim() {} }, location: new URL('https://site.test/service-worker.js') }; let reply;
    vm.runInNewContext(fs.readFileSync(path.join(REPO, 'service-worker.js'), 'utf8'), { self, URL, Promise, setTimeout, caches: { open: async () => cache, match: async () => undefined, keys: async () => [], delete: async () => true }, fetch: async () => new Response('x') });
    // As a page load and as a script: the two are kept by different rules.
    for (const mode of ['cors', 'navigate']) { on.fetch({ request: { url: 'https://site.test' + address, mode }, respondWith: (p) => { reply = p; }, waitUntil() {} }); await reply; }
    await new Promise((d) => setTimeout(d, 5)); return put;
  };
  check('(a picture of the app is kept on the device, so this check can see it)', (await kept('/images/hero-yard.jpg')).length > 0);
  o = [].concat(await kept(ask(n0)), await kept(MAP + '?embed=1'), await kept(MAP + 'plan-data.js?v=1')); check('no copy of a project file or of the house plan is left on the device', o.length === 0, some(o));

  console.log('\n-- the rest, with a store that holds only the login --');
  const bareKv = kvOf({ ctrl_token: FAMILY, auth_ha_token: HOUSE }), bare = makeSite({ repo: REPO, kv: bareKv }), post = (b) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  r = await bare.fetch('/api/private'); check('the private numbers, signed out: refused', r.status === 401, r.status);
  r = await makeSite({ repo: REPO, kv: bareKv, env: { PRIVATE_IDS: '{"ford_vin":"TESTTRKG010000002"}' } }).fetch('/api/private', as(FAMILY)); g = await text(r); check('signed in, saved as a setting of the site: shown', r.status === 200 && g.includes('TESTTRKG010000002'), g);
  r = await bare.fetch('/api/private', as(FAMILY)); g = JSON.parse(await text(r)); check('signed in, not saved: a clean answer with nothing in it', r.status === 200 && g.ok === true && g.ford_vin === null && Object.values(g.station).every((v) => v === null), JSON.stringify(g));
  r = await bare.fetch('/api/hours', post({ hours: 1.5, battery: 12.7, lat: 0.123456, lon: -140.654321, engine_running: false })); check('(the mower box, made up, still gets its reading in without a login)', r.status === 200, r.status);
  g = await text(await bare.fetch('/api/hours')); check('the mower position, signed out: not in the answer', !/140\.65|0\.1234/.test(g) && /"position_hidden":true/.test(g) && /"hours"/.test(g), g.slice(0, 200));
  g = JSON.parse(g); check('and what the audit and the mower watch read is still there, signed out: lastSync, battery, the mows', Date.now() - new Date(g.lastSync) < 60000 && g.battery === 12.7 && Array.isArray(g.history), JSON.stringify([g.lastSync, g.battery, typeof g.history]));
  g = await text(await bare.fetch('/api/hours', as(FAMILY))); check('signed in: it is', /140\.65/.test(g), g.slice(0, 200));
  r = await bare.fetch('/api/hours', post({ __cmd: 'pause_tracking', value: true })); check('pausing the mower map without a login: refused', r.status === 401, r.status);
  r = await bare.fetch('/api/hours', post({ __cmd: 'pause_tracking', value: true, ctrl_token: FAMILY })); check('with the login: done', r.status === 200, r.status);

  if (!process.argv.includes('--node')) await browserPart(kv, names, last);
  console.log(`\nlockdown-test: ${pass} passed, ${fail} failed` + (process.argv.includes('--node') ? '   (browser part not run)' : ''));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log('\nlockdown-test: STOPPED on an error'); process.exit(1); });

// The PROJECT FILES button in a real browser. Files, the check of the key and _redirects are the real ones. Signing in
// is a stand-in that hands out the stored key, so this works whether sign-ins are open or paused (the login has its own
// tests). Every other call the page makes is answered "not found", so nothing leaves this computer.
async function browserPart(kv, names, last) {
  const ORIGIN = 'https://house.test';   // https, because the pass is a Secure cookie; never looked up, every request is answered below
  const BOX = '/opt/node22/lib/node_modules/playwright', EXE = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
  let chromium; try { ({ chromium } = require(BOX)); } catch (_) { ({ chromium } = require('playwright')); }
  const site = makeSite({ repo: REPO, kv });
  const signIn = pretend.login(kv);
  const as_is = new Set(read().list.files.filter((f) => f[5] === '' || f[5] === 'zipped').map((f) => f[0])), pick = (re, max) => names.filter((n) => as_is.has(n) && re.test(n) && last.get(n).length < max).sort((a, b) => a.length - b.length)[0];
  const MD = pick(/^docs\/[^/]+\.md$/, 40000), HTML = pick(/^docs\/(?!house-plan\/).*\.html$/, 400000), PIC = pick(/^docs\/.*\.(jpg|png)$/, 3e6), PDF = pick(/^docs\/.*\.pdf$/, 3e6), SHEET = pick(/\.xlsx$/, 3e6);
  const by = (re) => read().list.files.filter((f) => re.test(f[5])).sort((a, b) => a[4] - b[4])[0][0], MASKED = by(/^blanked/), SMALL = by(/^smaller$/);
  const browser = await chromium.launch(Object.assign({ args: ['--no-sandbox'] }, fs.existsSync(EXE) ? { executablePath: EXE } : {}));
  try {
    for (const [width, height] of [[390, 844], [1536, 864]]) {
      console.log(`\n-- the PROJECT FILES button, ${width} px --`);
      const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
      const page = await ctx.newPage(), errors = [], asked = [];
      page.on('pageerror', (e) => { if (!/serviceWorker/.test(e.message)) errors.push(e.message); });   // Playwright's own script, in a sealed frame
      await page.addInitScript(() => { window.open = () => { window.__opened = true; return null; }; });
      await page.route('**/*', async (rt) => {
        const q = rt.request(), u = new URL(q.url());
        if (u.origin !== ORIGIN) return rt.abort();
        asked.push(q.method() + ' ' + u.pathname + u.search);
        if (u.pathname === '/api/auth') return rt.fulfill(signIn(q.postData()));
        if (/^\/api\//.test(u.pathname) && !/^\/api\/(files|private)$/.test(u.pathname)) return rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
        const r = await site.fetch(u.pathname + u.search, { method: q.method(), headers: q.headers(), body: q.postData() || undefined });
        return rt.fulfill({ status: r.status, headers: Object.fromEntries(r.headers), body: Buffer.from(await r.arrayBuffer()) });
      });
      page.on('requestfailed', (q) => { if (q.url().startsWith(ORIGIN) && !/ERR_ABORTED/.test((q.failure() || {}).errorText || '')) errors.push('LOAD FAILED ' + q.url()); });
      await page.goto(ORIGIN + '/'); await page.waitForTimeout(500);
      await page.evaluate(() => { const s = document.getElementById('splashScreen'); if (s) s.style.display = 'none'; hccSection('guardian', null); });
      await page.waitForTimeout(600);
      const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.waitForTimeout(200); await page.screenshot({ path: path.join(SHOTS, `${n}-${width}.png`) }); } };
      const body = () => page.locator('#grdModalBody'), row = (t) => page.locator('#grdModalBody .pf-row', { hasText: t }).first();
      const files = () => asked.filter((a) => /\/api\/files/.test(a)).length;
      const btn = page.locator('#projFilesBtn'), bb = (await btn.boundingBox()) || {};
      check('the button is on the page and big enough to tap', bb.height >= 40 && bb.width >= 40, JSON.stringify(bb));
      await btn.scrollIntoViewIfNeeded(); await shot('button');
      await btn.click(); await page.waitForTimeout(200);
      check('signed out it asks for the login, and asks the server for nothing', /Log in to see the project files/.test(await body().textContent()) && files() === 0, files());
      await shot('login');
      signIn.out(); await pretend.type(page, '1111'); await page.waitForTimeout(400);
      check('a wrong PIN says so and opens nothing', /Wrong PIN/.test(await page.textContent('#famMsg')) && files() === 0, await page.textContent('#famMsg'));
      await pretend.type(page, PW); await page.waitForSelector('#grdModalBody .pf-row', { timeout: 8000 });
      check('the right one opens the list, by folder', (await row('docs').count()) === 1 && (await row('scripts').count()) === 1);
      await shot('list');
      const small = await page.evaluate(() => [...document.querySelectorAll('#grdModalBody .pf-row, #grdModalBody button')].filter((e) => e.getBoundingClientRect().height < 40).length);
      const wide = await page.evaluate(() => { const b = document.getElementById('grdModalBody'), r = b.getBoundingClientRect(); return b.scrollWidth > b.clientWidth + 1 || r.right > innerWidth + 1; });
      check('every line is at least 40 px high, and nothing is cut off at the side', small === 0 && !wide, small + ' ' + wide);

      const go = async (name) => {                                   // from the top, folder by folder, as a person does
        await page.evaluate(() => projDir('')); const parts = name.split('/');
        for (let i = 0; i < parts.length; i++) await page.locator(`#grdModalBody .pf-row[data-p="${parts.slice(0, i + 1).join('/') + (i < parts.length - 1 ? '/' : '')}"]`).click();
        await page.waitForFunction(() => { const v = document.getElementById('pfView'); return v && v.firstElementChild; }, null, { timeout: 8000 }); await page.waitForTimeout(400);
      };
      await go(MD); check('a note opens as text, every word of it', (await page.evaluate(() => document.querySelector('#pfView pre').textContent)) === last.get(MD).toString('utf8'), MD); await shot('note');
      const note = () => page.textContent('#pfMsg'); check('and nothing is said to be different', (await note()) === '', await note());
      await go(MASKED); check('a file with a value blanked out says so', /blanked out/.test(await note()) && /REDACTED/.test(await page.textContent('#pfView pre')), MASKED + ' ' + await note()); await shot('blanked');
      await go(SMALL); check('a smaller picture says so', /smaller copy/.test(await note()), SMALL + ' ' + await note());
      await go(SHEET); check('a file only an app can open says how', /SAVE OR SHARE/.test(await page.textContent('#pfView')), SHEET); await shot('sheet');
      await go(HTML);
      const fr = await page.evaluate(() => { const f = document.querySelector('#pfView iframe'); return { box: f.getAttribute('sandbox'), h: f.getBoundingClientRect().height, len: f.srcdoc.length }; });
      check('a web page opens in a sealed box', fr.box === 'allow-scripts' && fr.h > 200 && fr.len > 50, JSON.stringify(fr));
      const inside = await (await page.$('#pfView iframe')).contentFrame();
      check('and from in there the saved login cannot be read', await inside.evaluate(() => { try { localStorage.getItem('ctrl_token'); return false; } catch (_) { return true; } }));
      await shot('web');
      await go(PIC); check('a picture shows', await page.evaluate(() => { const i = document.querySelector('#pfView img'); return i.complete && i.naturalWidth > 20 && i.getBoundingClientRect().width <= innerWidth; }), PIC); await shot('picture');
      await go(PDF); check('a PDF opens in the box', await page.evaluate(() => /^blob:/.test(document.querySelector('#pfView iframe').src)), PDF); await shot('pdf');

      signIn.out();                                                    // the device was removed somewhere else
      await page.evaluate(() => projDir('')); await row('docs').click(); await page.locator('#grdModalBody .pf-row[data-p="' + MD + '"]').click(); await page.waitForSelector('#famPad', { timeout: 8000 });
      check('after the device was removed elsewhere it asks again', /Log in to see the project files/.test(await body().textContent()));
      await pretend.type(page, PW); await page.waitForSelector('#pfView pre', { timeout: 8000 });
      check('and then carries on with the same file', (await page.evaluate(() => document.querySelector('#pfView pre').textContent.length)) > 50);
      const mine = await page.evaluate(() => localStorage.getItem('ctrl_token'));
      check('the login is never in an address', !asked.some((a) => a.includes(mine) || a.includes(FAMILY) || /token|password/i.test(a)), asked.filter((a) => /token|password/i.test(a)).join(' '));
      check('no new window, and no page errors', !(await page.evaluate(() => window.__opened)) && errors.length === 0, errors.join(' | '));
      await page.evaluate(() => grdClose());
      await page.evaluate(() => hccSection('car', null)); await page.waitForTimeout(700); const priv = await page.evaluate(() => [...document.querySelectorAll('[data-priv]')].map((e) => e.textContent));
      check(`the ${priv.length} places for a private number say "Not saved yet" while none is saved`, priv.length > 0 && priv.every((t) => t === 'Not saved yet'), priv.join(' | '));

      const map = () => page.frames().find((f) => /house-plan/.test(f.url())), inMap = async (fn) => { try { return await map().evaluate(fn); } catch (_) { return null; } };
      const until = async (fn) => { for (let i = 0; i < 60; i++) { if (await inMap(fn)) return true; await page.waitForTimeout(150); } return false; };
      await page.evaluate(() => hccSection('hmap', document.getElementById('snav-hmap')));
      check('HMAP, signed in: the map opens by itself', await until(() => !!document.getElementById('back-app') && document.body.classList.contains('embedded') && document.querySelectorAll('svg *').length > 50)); await page.waitForTimeout(800); await shot('map');
      check('the pass is not in an address, and scripts cannot read it', !asked.some((a) => /hcc-map|\d{10}\.[0-9a-f]{20}/.test(a)) && !/hcc-map/.test(await page.evaluate(() => document.cookie)));
      signIn.out(); await ctx.clearCookies(); await page.evaluate(() => { localStorage.removeItem('ctrl_token'); document.getElementById('hmapFrame').src = '/docs/house-plan/?embed=1&again'; });
      check('signed out: it says to log in, and shows no map', await until(() => /Log in to see the house map/.test(document.body.innerText) && document.querySelectorAll('svg').length === 0)); await shot('map-login');
      await map().click('#go'); await pretend.type(page, PW);
      check('LOG IN there uses the app\'s own box, and then the map opens', await until(() => document.querySelectorAll('svg *').length > 50));
      check('and the box is gone', !(await page.evaluate(() => /open|show|active/.test(document.getElementById('grdModal').className.replace('modal-ov', '')))));
      check('no page errors with the map', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); }
}
