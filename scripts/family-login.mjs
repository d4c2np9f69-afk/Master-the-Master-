#!/usr/bin/env node
// The family login from Jeff's PC. The PC is device zero: it lets in the first phone, and it is the way back when nobody
// knows the PIN. How the login works is at the top of functions/api/_login.js.
//
//   node scripts/family-login.mjs new-key [--force]         makes the PC's key and prints its hash, for PC.hash in _login.js
//   node scripts/family-login.mjs list                      the devices that are in, and the ones that ask
//   node scripts/family-login.mjs let-in <three digits> [--first]    waits up to 10 minutes for that device, then lets it in
//                                                           --first: its PIN becomes the family's PIN
//   node scripts/family-login.mjs remove <number>
//   --key-file <file> and --site <address> are for the test.
// The three digits are the ones the device shows while it waits. The key is never printed, the PIN is never typed here.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { deviceNumber, isNumber, sha256 } from '../functions/api/_login.js';

const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const stop = (why) => { console.log('STOPPED: ' + why); process.exit(1); };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.resolve(opt('key-file', path.join(os.homedir(), 'HCC-secrets', 'hcc_pc_login_key.txt'))), SITE = opt('site', 'https://loewenhome.com');
const inRepo = path.relative(ROOT, FILE); if (!inRepo.startsWith('..') && !path.isAbsolute(inRepo)) stop('the key does not belong in the repo, it is public.');

if (a[0] === 'new-key') {
  if (fs.existsSync(FILE) && !a.includes('--force')) stop('there is a key already: ' + FILE);
  const secret = randomBytes(32).toString('hex'), key = 'd.' + await deviceNumber(secret) + '.' + secret;
  fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, key);
  console.log('Key written to ' + FILE + '\nPC.hash: ' + await sha256(key)); process.exit(0);
}
if (!fs.existsSync(FILE)) stop('no key at ' + FILE + '. Run new-key first.');
const key = fs.readFileSync(FILE, 'utf8').replace(/^﻿/, '').trim();
// The same three digits as famCode() in index.html.
const digits = (n) => String([...n.slice(0, 4)].reduce((v, c) => v * 28 + '23456789ABCDEFGHJKMNPQRSTVWX'.indexOf(c), 0) % 1000).padStart(3, '0');
const call = async (action, more) => {
  let r, d; try { r = await fetch(SITE + '/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, key, ...more }) }); d = await r.json(); } catch (e) { stop('no answer from ' + SITE + ' (' + e.message + ')'); }
  if (!d.ok) stop(SITE + ' says ' + r.status + ' ' + d.error + (d.error === 'not_let_in' ? ": this PC's key is not the one in the live code" : '')); return d;
};
const show = (n) => n.replace(/(.{4})(?=.)/g, '$1-') + '  ' + digits(n);
if (a[0] === 'list') {
  const d = await call('family');
  console.log(d.devices.length + ' device(s)'); for (const x of d.devices) console.log('  ' + show(x.number) + '  ' + x.name + '  ' + (x.in ? 'in' : 'PIN not typed yet') + '  since ' + new Date(x.since * 1000).toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  console.log(d.asks.length + ' asking'); for (const x of d.asks) console.log('  ' + show(x.number) + '  ' + x.name);
} else if (a[0] === 'let-in') {
  if (!/^\d{3}$/.test(a[1] || '')) stop('three digits, as the device shows them.');
  const end = Date.now() + Number(opt('minutes', 10)) * 60000; let hit = [];
  for (;;) { hit = (await call('family')).asks.filter((x) => digits(x.number) === a[1]); if (hit.length || Date.now() > end) break; await new Promise((s) => setTimeout(s, 4000)); }
  if (!hit.length) stop('no device with ' + a[1] + ' is waiting.');
  if (hit.length > 1) stop('two devices show ' + a[1] + '. Nobody was let in.');
  await call('let_in', { number: hit[0].number, first: a.includes('--first') });
  console.log('Let in ' + show(hit[0].number) + '  ' + hit[0].name + (a.includes('--first') ? '. Its PIN becomes the family PIN.' : '.'));
} else if (a[0] === 'remove') {
  const number = String(a[1] || '').toUpperCase().replace(/[\s-]/g, ''); if (!isNumber(number)) stop('the 12 letters and digits from list.');
  await call('remove', { number }); console.log('Removed ' + show(number));
} else stop('new-key, list, let-in or remove?');
