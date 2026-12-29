#!/usr/bin/env node
// Make the family copy of the closed project files: docs/family-copy/ (2026-12-23). functions/api/files.js carries it
// and hands a file out after the login. It ships with the site, so there is nothing to load anywhere afterwards.
//
// Nobody has to remember it: scripts/sync-mirrors.js calls it when a closed file has changed.
//   git add <what you changed>; node scripts/project-files-pack.js      makes the copy, and adds it to the commit
//   node scripts/project-files-pack.js --check                          says what is missing or old, changes nothing
//
// What goes in: every tracked file that _redirects closes, as it is staged. This repo is public, and so is the copy,
// so nothing goes in that is not in the repo already. Three kinds are not letter for letter, and the app says so:
//   - a password, a token, a VIN, the weather station's ID or an exact position is blanked out (REDACTED),
//   - a picture over 500 KB, or with the camera's own notes in it (they can hold a position), is made again, 2000
//     pixels at most and without the notes. Python with Pillow does that, on this computer,
//   - a text over 4 KB is kept zipped, and opens the same.
// Left out, and named in the app: a PDF nobody can read, or one that holds such a value, because it cannot be blanked.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const { execFileSync, spawnSync } = require('child_process');
const { REPO, isOpen } = require('./lib/site-rules');
const secret = require('./lib/secret-scan'), priv = require('./lib/private-scan');

const HOME = 'docs/family-copy/', DIR = path.join(REPO, HOME), LIST = path.join(DIR, 'index.js'), FROM = path.join(DIR, 'sources.json');
const PARTS = ['text', 'pdf', 'picture'];
// Cloudflare builds no release whose Functions are over 25 MiB together, not compressed. That is what its own builder
// said on 2026-12-24 (27488918 bytes, refused); the 64 MiB in its list of limits does not hold for Pages. The code and
// the pages the Functions carry beside this copy are over 1 MiB, so the copy stops well before.
const MOST = 22 * 1048576, MOST_ONE = 20 * 1048576;
const PICTURE = /\.(png|jpe?g|gif|webp)$/i, BIG_PICTURE = 500 * 1024, BIG_TEXT = 4096;

// Every closed file as it is staged, in one go (one git call each takes a minute): name -> { id, buf }
function staged() {
  const rows = execFileSync('git', ['ls-files', '-s', '-z'], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean)
    .map((l) => [l.slice(l.indexOf('\t') + 1), l.split(' ')[1]]).filter(([n]) => !isOpen(n) && !n.startsWith(HOME));
  const all = execFileSync('git', ['cat-file', '--batch'], { cwd: REPO, input: rows.map((r) => r[1] + '\n').join(''), maxBuffer: 1 << 29 });
  const out = new Map(); let at = 0;
  for (const [n, id] of rows) {
    const end = all.indexOf(10, at), size = Number(/ blob (\d+)$/.exec(all.toString('utf8', at, end))[1]);
    out.set(n, { id, buf: all.subarray(end + 1, end + 1 + size) }); at = end + 2 + size;
  }
  return out;
}

function pdfText(buf) {
  const tmp = path.join(os.tmpdir(), 'hcc-pack-' + process.pid + '.pdf');   // it cannot read from a pipe here
  fs.writeFileSync(tmp, buf); let ran = false;
  try {
    for (const exe of ['pdftotext', 'C:\\Program Files\\Git\\mingw64\\bin\\pdftotext.exe']) {
      const r = spawnSync(exe, ['-q', tmp, '-'], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true });
      if (!r.error && r.status === 0 && r.stdout.trim()) return r.stdout;   // no text at all = a scan, nobody read it
      ran = ran || (!r.error && r.status >= 0 && r.status < 100);   // it answered, even if only "damaged". A crash is a huge number
    }
  } finally { fs.unlinkSync(tmp); }
  if (!ran) throw new Error('The PDF reader (pdftotext, it comes with Git) does not run here, so no PDF could be checked. Nothing was changed.');
  return null;
}
/** The text inside a zip or an Excel file, entry after entry. null when it cannot be read. */
function zipText(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) return null;
  let at = buf.readUInt32LE(e + 16), out = '';
  for (let n = buf.readUInt16LE(e + 10); n > 0; n--) {
    if (buf.readUInt32LE(at) !== 0x02014b50) return null;
    const how = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), head = buf.readUInt32LE(at + 42);
    const from = head + 30 + buf.readUInt16LE(head + 26) + buf.readUInt16LE(head + 28), raw = buf.subarray(from, from + size);
    if (how !== 0 && how !== 8) return null;
    const t = how ? zlib.inflateRawSync(raw) : raw; if (!t.includes(0)) out += t.toString('utf8') + '\n';
    at += 46 + buf.readUInt16LE(at + 28) + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  return out;
}

const kinds = (text) => [...new Set([...secret.scan(text).map((h) => h.kind), ...priv.find(text, true).map((h) => h[0])])];
/** Blank out every value that must not be handed round -> { text, n }, or null when one is still there afterwards. */
function blank(text) {
  let n = 0;
  for (let turn = 0; turn < 4; turn++) {
    const spans = secret.spans(text).concat(priv.spans(text, true)).sort((a, b) => a[1] - b[1]);
    if (!spans.length) return { text, n };
    if (spans.some((s) => s[0] === 'key' && text.startsWith('-----', s[1]))) return null;   // only its first line is found
    const again = new Set(); let out = '', at = 0;
    for (const [, from, to] of spans) { if (from < at) continue; const v = text.slice(from, to); if (v.length >= 8) again.add(v); out += text.slice(at, from) + 'REDACTED'; at = to; n++; }
    text = out + text.slice(at);
    for (const v of again) { const p = text.split(v); n += p.length - 1; text = p.join('REDACTED'); }   // the same value elsewhere in the file
  }
  return kinds(text).length ? null : { text, n };
}

function smaller(buf) {
  const py = 'import sys,io\nfrom PIL import Image,ImageOps\ni=ImageOps.exif_transpose(Image.open(io.BytesIO(sys.stdin.buffer.read()))).convert("RGB")\ni.thumbnail((2000,2000))\no=io.BytesIO();i.save(o,"JPEG",quality=80,optimize=True,progressive=True)\nsys.stdout.buffer.write(o.getvalue())';
  const r = spawnSync('python', ['-c', py], { input: buf, maxBuffer: 1 << 26, windowsHide: true });
  if (r.error || r.status !== 0 || !r.stdout.length) throw new Error('No smaller picture was made. It needs Python with Pillow: ' + String(r.error || r.stderr).split('\n').slice(-2).join(' '));
  return r.stdout;
}

/** One file -> { part, buf, size, how } or { why }. how: '' as it is, 'zipped', 'smaller', or 'blanked <n>'. */
function make(name, buf) {
  if (!/^[A-Za-z0-9 ._\-\/[\]]+$/.test(name)) return { why: 'its name cannot be asked for' };
  if (PICTURE.test(name)) { const b = buf.length > BIG_PICTURE || buf.subarray(0, 65536).includes('Exif\0') ? smaller(buf) : buf; return { part: 'picture', buf: b, size: b.length, how: b === buf ? '' : 'smaller' }; }
  if (/\.(pdf|xlsx|zip)$/i.test(name)) {
    const pdf = /\.pdf$/i.test(name); let t = null; if (pdf) t = pdfText(buf); else try { t = zipText(buf); } catch (_) { /* cannot be read */ }
    const k = t === null ? null : kinds(t);
    return k === null ? { why: 'could not be checked' } : k.length ? { why: 'holds a ' + k.join(' and a ') } : { part: 'pdf', buf, size: buf.length, how: '' };
  }
  if (buf.includes(0)) return { why: 'could not be checked' };
  const b = blank(buf.toString('utf8')); if (!b) return { why: 'holds a value that cannot be blanked out' };
  const now = b.n ? Buffer.from(b.text) : buf, big = now.length > BIG_TEXT;
  return { part: 'text', buf: big ? zlib.gzipSync(now, { level: 9 }) : now, size: now.length, how: b.n ? 'blanked ' + b.n : big ? 'zipped' : '', zipped: big };
}

const read = () => { try { return { list: JSON.parse(/export const LIST = ([\s\S]*?);\n/.exec(fs.readFileSync(LIST, 'utf8').replace(/\r\n/g, '\n'))[1]), from: JSON.parse(fs.readFileSync(FROM, 'utf8')) }; } catch (_) { return { list: { files: [], out: [] }, from: {} }; } };
const bins = () => Object.fromEntries(PARTS.map((p) => { try { return [p, fs.readFileSync(path.join(DIR, p + '.bin'))]; } catch (_) { return [p, Buffer.alloc(0)]; } }));

/** What the copy is missing, or has an old version of -> ['docs/x.md: not in the copy', ...] */
function check(src = staged(), old = read(), have = bins()) {
  const inn = new Map(old.list.files.map((f) => [f[0], f])), out = new Set(old.list.out.map((f) => f[0])), say = [];
  for (const [n, { id }] of src) {
    if (!inn.has(n) && !out.has(n)) say.push(n + ': not in the copy'); else if (old.from[n] !== id) say.push(n + ': the copy is of an older version');
  }
  for (const n of [...inn.keys(), ...out]) if (!src.has(n)) say.push(n + ': in the copy, but it is gone or open to everybody');
  for (const [n, part, at, len] of inn.values()) if (!have[part] || have[part].length < at + len) say.push(n + ': the copy of it is cut short');
  return say;
}

/** Closed files changed on disk but not staged (or not tracked yet): the copy cannot know them until git add. */
function unstaged() {
  const git = (...a) => execFileSync('git', a, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
  return [...new Set([...git('diff', '--name-only', '-z'), ...git('ls-files', '-o', '--exclude-standard', '-z')])].filter((n) => !isOpen(n) && !n.startsWith(HOME));
}

function record(src = staged()) {
  const old = read(), have = bins(), files = [], out = [], from = {}, parts = Object.fromEntries(PARTS.map((p) => [p, [Buffer.from([0])]])), end = Object.fromEntries(PARTS.map((p) => [p, 1]));
  // The first byte is a 0, so that a search through the repo takes these for what they are and skips them.
  const before = new Map(old.list.files.map((f) => [f[0], f]));
  for (const [name, { id, buf }] of [...src].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const was = before.get(name); from[name] = id;
    // A smaller picture made from this very file is kept: made again it would differ by a few bytes for nothing.
    const m = was && was[5] === 'smaller' && old.from[name] === id ? { part: was[1], buf: have[was[1]].subarray(was[2], was[2] + was[3]), size: was[4], how: was[5] } : make(name, buf);
    if (m.why) { out.push([name, m.why]); continue; }
    files.push([name, m.part, end[m.part], m.buf.length, m.size, m.how].concat(m.zipped ? ['zipped'] : [])); parts[m.part].push(m.buf); end[m.part] += m.buf.length;
  }
  const total = PARTS.reduce((a, p) => a + end[p], 0), big = PARTS.filter((p) => end[p] > MOST_ONE), mb = (n) => (n / 1048576).toFixed(1) + ' MB';
  if (total > MOST || big.length) throw new Error(`TOO BIG: ${mb(total)} in all, the most is ${mb(MOST)}, and ${mb(MOST_ONE)} for one part. Nothing was changed.`);
  fs.mkdirSync(DIR, { recursive: true });
  const same = JSON.stringify([old.list.files, old.list.out, old.from]) === JSON.stringify([files, out, from]) && PARTS.every((p) => Buffer.concat(parts[p]).equals(have[p]));
  if (!same) {
    for (const p of PARTS) fs.writeFileSync(path.join(DIR, p + '.bin'), Buffer.concat(parts[p]));
    const rows = (a) => '[\n' + a.map((x) => JSON.stringify(x)).join(',\n') + '\n]';
    fs.writeFileSync(LIST, `// MADE BY scripts/project-files-pack.js. Do not edit. files: name, part, from, length, size when opened, what is different.\n${PARTS.map((p) => `import ${p} from './${p}.bin';\n`).join('')}export const PARTS = { ${PARTS.join(', ')} };\nexport const LIST = {"made":"${new Date().toISOString()}","files":${rows(files)},"out":${rows(out)}};\n`);
    fs.writeFileSync(FROM, '{\n' + Object.entries(from).map(([n, id]) => JSON.stringify(n) + ':' + JSON.stringify(id)).join(',\n') + '\n}\n');
    execFileSync('git', ['add', '--', HOME], { cwd: REPO, stdio: ['ignore', 'ignore', 'ignore'] });
  }
  const n = (re) => files.filter((f) => re.test(f[5])).length;
  console.log(`${same ? 'Nothing changed. ' : ''}${files.length} files, ${mb(total)} (${PARTS.map((p) => p + ' ' + mb(end[p])).join(', ')}). ${n(/^blanked/)} with values blanked out, ${n(/^smaller/)} smaller pictures. Left out: ${out.length}`);
  for (const [name, why] of out) console.log(`  ${name}: ${why}`);
}

module.exports = { HOME, PARTS, staged, unstaged, record, make, blank, kinds, check, read, zipText };

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const say = check(); say.slice(0, 40).forEach((s) => console.log('  ' + s));
    console.log(say.length ? `${say.length} not right. Run: node scripts/project-files-pack.js` : 'The family copy is complete and up to date.'); process.exit(say.length ? 1 : 0);
  }
  try { record(); } catch (e) { console.log(e.message); process.exit(1); }
}
