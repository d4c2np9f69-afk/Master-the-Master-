#!/usr/bin/env node
// The family login on the server (functions/api/_login.js): the PIN, the OK from a device that is in, the limits, and
// what a stranger gets. The PC tool runs for real against a pretend site on this computer. Nothing leaves this test.
// Usage: node scripts/new-login-test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { execFileSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
import pretendStore from './pretend-store.js';
import { onRequestPost as auth } from '../functions/api/auth.js';
import * as ha from '../functions/api/ha.js'; import * as stats from '../functions/api/ha-stats.js';
import { onRequestGet as plan } from '../functions/api/plan.js';
import { onRequestPost as control } from '../functions/api/irrigation/control.js';
import { onRequest as map } from '../functions/docs/house-plan/[[path]].js';
import { signedIn, deviceNumber, PC, isPC, houseAuth } from '../functions/api/_login.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LIVE_HASH = PC.hash;
let ok = 0, bad = 0; const must = (n, good, saw) => { good ? ok++ : bad++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   saw: ' + JSON.stringify(saw))); };
const realNow = Date.now; let ahead = 0; Date.now = () => realNow() + ahead * 1000; const later = (s) => { ahead += s; };
const realFetch = globalThis.fetch; let toHouse = []; const shut = async (u, o = {}) => { toHouse.push(new Headers(o.headers || (u && u.headers)).get('authorization')); return new Response('[]', { status: 200 }); }; globalThis.fetch = shut;
const sha = (s) => createHash('sha256').update(s).digest('hex');
const OLD_KEY = 'c'.repeat(64), HOUSE = 'house-token-made-up-0123456789', PIN = '4071';
const seed = () => pretendStore({ auth_hash: sha('the old one, made up'), auth_ha_token: HOUSE, ctrl_token: OLD_KEY });
let nth = 0; const dev = async () => { const s = sha('device ' + ++nth), number = await deviceNumber(s); return { number, key: 'd.' + number + '.' + s }; };
const call = async (kv, body, headers = { 'content-type': 'application/json' }) => { const r = await auth({ request: new Request('https://x/api/auth', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }), env: { HCC_KV: kv } }); const text = await r.text(); let d = {}; try { d = JSON.parse(text); } catch (_) {} return { status: r.status, text, ...d }; };
const as = (kv, d) => (action, more) => call(kv, { action, key: d.key, ...more });
const pc = await dev(); PC.hash = sha(pc.key);
const rec = (kv, d) => JSON.parse(kv.m.get('family_d_dev_' + d.number) || 'null');
const ready = async () => { const kv = seed(), a = await dev(); await as(kv, pc)('family'); await as(kv, a)('ask', { name: 'iPhone' }); await as(kv, pc)('let_in', { number: a.number, first: true }); await as(kv, a)('set_pin', { pin: PIN }); return { kv, a, A: as(kv, a) }; };
const join = async (kv, A, name = 'iPad') => { const d = await dev(); await A('family'); await as(kv, d)('ask', { name }); await A('let_in', { number: d.number }); return d; };

console.log('\nThe first device');
{
  const kv = seed(), a = await dev(), A = as(kv, a), P = as(kv, pc); let r = await A('here');
  must('before there is a PIN a new device is told it would be the first', r.status === 403 && r.error === 'not_let_in' && r.first === true, r);
  must('devices with the earlier key keep working until then', await signedIn(kv, OLD_KEY));
  r = await A('ask', { name: 'iPhone' }); must('it cannot ask while nobody has the list open', r.open === false && ![...kv.m.keys()].some((k) => /_ask_/.test(k)), r);
  for (const [what, more] of [['set_pin', { pin: PIN }], ['family'], ['let_in', { number: a.number }], ['remove', { number: a.number }], ['refuse', { number: a.number }], ['leave'], ['pin', { pin: PIN }]]) { r = await A(what, more); must('without the OK: ' + what + ' is refused', r.status === 403 && r.error === 'not_let_in', r); }
  must('and nothing was stored', kv.calls.put === 0, [...kv.m.keys()]);
  await P('family'); r = await A('ask', { name: 'Jeff\'s <b>iPhone</b>"&‮  15' }); const l = await P('family');
  must('the PC sees it ask, with a clean name', l.asks.length === 1 && l.asks[0].number === a.number && !/[<>&"‮]/.test(l.asks[0].name), l);
  await P('let_in', { number: a.number, first: true }); r = await A('here'); must('let in by the PC: it chooses the PIN', r.state === 'choose', r); must('but it is not in yet', !(await signedIn(kv, a.key)));
  for (const p of ['', '123', '12345', 'abcd', '１２３４', 1234, null]) { r = await A('set_pin', { pin: p }); must('not a PIN: ' + JSON.stringify(p), r.status === 400 && !kv.m.has('family_login'), r); }
  r = await A('set_pin', { pin: PIN }); must('it chooses the PIN and is in', r.state === 'in' && await signedIn(kv, a.key), r);
  must('the PIN is stored nowhere as it is', ![...kv.m.values()].some((v) => new RegExp('"' + PIN + '"').test(v)));
  must('the earlier password and key are parked, not deleted', kv.m.get('auth_hash') === 'paused' && /^closed-/.test(kv.m.get('ctrl_token')) && kv.m.get('ctrl_token_saved') === OLD_KEY);
  must('and open nothing, neither the old value nor the parked one', !(await signedIn(kv, OLD_KEY)) && !(await signedIn(kv, kv.m.get('ctrl_token'))));
}
console.log('\nThe next devices');
{
  const { kv, a, A } = await ready(), b = await dev(), B = as(kv, b); let r = await B('here'); must('a new device is no longer the first', r.error === 'not_let_in' && !r.first, r);
  const right = await B('pin', { pin: PIN }), wrong = await B('pin', { pin: '0000' }), none = await B('pin', {});
  must('without the OK the right PIN, a wrong one and none get the same answer, to the letter', right.status === 403 && right.status === wrong.status && right.text === wrong.text && right.text === none.text, [right.text, wrong.text]);
  let puts = kv.calls.put; for (let i = 0; i < 40; i++) await B('pin', { pin: String(i).padStart(4, '0') }); must('and trying many stores nothing', kv.calls.put === puts);
  later(2000); r = await B('ask', { name: 'iPad' }); must('it can ask only while FAMILY LOGIN is open on a device that is in', r.open === false, r);
  await A('family'); r = await B('ask', { name: 'iPad' }); await B('ask', { name: 'iPad' }); let l = await A('family'); must('then it is on the list, once', l.asks.length === 1 && l.asks[0].name === 'iPad', l.asks);
  for (let i = 0; i < 4; i++) await as(kv, await dev())('ask', { name: 'x' }); r = await as(kv, await dev())('ask', { name: 'x' }); must('five may wait, the sixth is told so', r.status === 429 && r.error === 'too_many_ask' && (await A('family')).asks.length === 5, r);
  await A('let_in', { number: b.number }); l = await A('family'); must('after the OK it is a device, not a question', !l.asks.some((x) => x.number === b.number) && l.devices.some((x) => x.number === b.number && !x.in), l); must('with the OK alone it is not in', !(await signedIn(kv, b.key)) && (await B('family')).status === 403);
  r = await B('pin', { pin: PIN }); must('with the PIN it is', r.state === 'in' && await signedIn(kv, b.key), r); must('its key is stored as a hash only', rec(kv, b).h === sha(b.key) && ![...kv.m.values()].some((v) => v.includes(b.key.slice(15))));
  r = await A('let_in', { number: (await dev()).number }); must('a device that did not ask cannot be let in', r.status === 404, r); r = await B('let_in', { number: 'x' }); must('a number that is none: refused', r.status === 400, r);
  const c = await join(kv, A); r = await as(kv, c)('set_pin', { pin: '1111' }); must('a device with the OK but no PIN cannot change the PIN', r.status === 403, r);
  await A('refuse', { number: l.asks[1].number }); must('NO takes it off the list', !(await A('family')).asks.some((x) => x.number === l.asks[1].number));
  later(1000); must('nobody waits longer than 15 minutes', (await A('family')).asks.length === 0);
  await A('let_in', { number: b.number, first: true }); must('only the PC can let a device choose the PIN', !(rec(kv, b) || {}).first);
  const forged = 'd.' + a.number + '.' + 'f'.repeat(64); must('somebody else\'s number with another secret is nobody', !(await signedIn(kv, forged)) && (await call(kv, { action: 'here', key: forged })).error === 'no_key');
}
console.log('\nWrong PINs');
{
  const { kv, A } = await ready(), b = await join(kv, A), B = as(kv, b), waits = []; let r;
  for (let i = 1; i <= 5; i++) { r = await B('pin', { pin: '000' + i }); must('wrong try ' + i + ': said, and how many are left', r.status === 401 && r.left === 10 - i, r); }
  r = await B('pin', { pin: PIN }); must('after five even the right one has to wait', r.status === 429 && r.wait > 0 && r.wait <= 60, r);
  for (let i = 6; i <= 10; i++) { r = await B('pin', { pin: '0009' }); waits.push(r.wait); later(r.wait); r = await B('pin', { pin: '0009' }); }
  must('the waits grow', waits.every((w, i) => w > 0 && (!i || w > waits[i - 1])), waits); must('the tenth: it needs a new OK', r.status === 403 && r.error === 'not_let_in' && !rec(kv, b), r);
  must('then the right PIN does nothing', (await B('pin', { pin: PIN })).error === 'not_let_in'); must('the other devices notice none of it', (await A('here')).state === 'in');
  const c = await join(kv, A), many = await Promise.all(Array.from({ length: 60 }, (_, i) => as(kv, c)('pin', { pin: String(5000 + i) }))); must('sixty at the same moment: no more than ten are looked at', many.filter((x) => x.status === 401).length <= 10, many.filter((x) => x.status === 401).length);
  const d = await join(kv, A), D = as(kv, d); await D('pin', { pin: '9999' }); await D('pin', { pin: PIN }); must('a right one clears the count', rec(kv, d).in && !rec(kv, d).n);
}
console.log('\nRemoving, changing, forgetting');
{
  const { kv, a, A } = await ready(), b = await join(kv, A), B = as(kv, b); await B('pin', { pin: PIN }); let r;
  toHouse = []; const house = (fn, key, u) => fn.onRequest({ request: new Request(u, { headers: { authorization: 'Bearer ' + key } }), env: { HCC_KV: kv, HA_BASE: 'https://x.ui.nabu.casa' } });
  r = await house(ha, b.key, 'https://x/api/ha?path=%2Fapi%2Fstates'); const text = await r.text(); must('a device that is in reaches the house, and the house token goes there and not to the device', r.status === 200 && toHouse.at(-1) === 'Bearer ' + HOUSE && !text.includes(HOUSE), [r.status, toHouse]);
  toHouse = []; r = await house(stats, b.key, 'https://x/api/ha-stats?ids=sensor.a'); must('the history as well', !toHouse.some((t) => t && t.includes('d.')) , [r.status, toHouse.length]);
  toHouse = []; r = await house(ha, 'an-earlier-house-token', 'https://x/api/ha?path=%2Fapi%2Fstates'); must('a house token from before is passed on as it is', toHouse.at(-1) === 'Bearer an-earlier-house-token', toHouse);
  toHouse = []; r = await house(ha, (await dev()).key, 'https://x/api/ha?path=%2Fapi%2Fstates'); must('a device that is not in gets 401 and the house hears nothing', r.status === 401 && !toHouse.length, r.status);
  kv.down = 'all'; later(31); r = await house(ha, b.key, 'https://x/api/ha?path=%2Fapi%2Fstates'); must('the store is down: not called signed out', r.status === 503 && !toHouse.length, r.status); kv.down = '';
  await house(ha, b.key, 'https://x/api/ha?path=%2Fapi%2Fstates'); await A('remove', { number: b.number }); must('removed: its key opens nothing', !(await signedIn(kv, b.key))); later(31); must('and the house neither, within half a minute here', (await houseAuth(kv, 'Bearer ' + b.key)) === null);
  const c = await join(kv, A), C = as(kv, c); await C('pin', { pin: PIN }); r = await C('set_pin', { pin: '8250' }); must('a device that is in changes the PIN', r.state === 'in', r); must('and the others stay in', (await A('here')).state === 'in');
  const d = await join(kv, A), D = as(kv, d); must('the earlier PIN is wrong now, the new one right', (await D('pin', { pin: PIN })).error === 'wrong_pin' && (await D('pin', { pin: '8250' })).state === 'in');
  await D('leave'); r = await D('here'); must('logged out: the PIN again, no new OK', !(await signedIn(kv, d.key)) && r.state === 'pin', r);
  const e = await dev(); await as(kv, pc)('family'); await as(kv, e)('ask', { name: 'x' }); await as(kv, pc)('let_in', { number: e.number, first: true }); must('nobody knows the PIN: the PC lets one device choose a new one', (await as(kv, e)('here')).state === 'choose' && (await as(kv, e)('set_pin', { pin: '1379' })).state === 'in' && (await A('here')).state === 'in');
  must('only the PC is the PC', await isPC(kv, pc.key) && !(await isPC(kv, a.key)) && !(await isPC(kv, OLD_KEY)));
  const env = { HCC_KV: kv, ASSETS: { fetch: async () => new Response('<p>map</p>', { headers: { 'content-type': 'text/html' } }) } }, U = 'https://x/docs/house-plan/', ask = (o) => map({ request: new Request(U, o), env, params: {}, next: env.ASSETS.fetch });
  r = await ask({ method: 'POST', headers: { 'x-hcc-ctrl': a.key } }); const cookie = (r.headers.get('set-cookie') || '').split(';')[0]; must('the house map gives a device that is in a pass', !!cookie, r.status); r = await ask({ headers: { cookie } }); must('and the pass opens it', /map/.test(await r.text()) && r.status === 200, r.status);
  r = await ask({ method: 'POST', headers: { 'x-hcc-ctrl': b.key } }); must('a removed device gets none', !r.headers.get('set-cookie'), r.status);
  const g = (key) => plan({ request: new Request('https://x/api/plan', { headers: { 'x-hcc-ctrl': key } }), env: { HCC_KV: kv } }); must('the private lists: in yes, removed no', (await g(a.key)).status === 200 && (await g(b.key)).status === 401);
  r = await control({ request: new Request('https://x/api/irrigation/control', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'stop', ctrl_token: b.key }) }), env: { HCC_KV: kv, BHYVE_EMAIL: 'x', BHYVE_PASSWORD: 'x' } }); must('controls: a removed device is refused', r.status === 401, r.status);
}
console.log('\nOdd requests');
{
  const { kv, A } = await ready(), kv2 = seed(); let r = await call(kv2, { password: 'the old one, made up' }); must('the earlier page and its password: paused, no token', r.status === 503 && r.error === 'sign_ins_paused' && !r.text.includes(HOUSE) && kv2.m.get('auth_hash') === 'paused', r);
  r = await call(kv, JSON.stringify({ action: 'here', key: pc.key }), { 'content-type': 'text/plain' }); must('a form from another website: refused', r.status === 415, r);
  for (const b of ['', 'null', '[]', '{', '{"action":"here"}', '{"action":{},"key":[]}', '{"action":"here","key":"d.x.y"}']) { r = await call(kv, b); must('nonsense ' + JSON.stringify(b) + ': an error, no crash', r.status >= 400 && r.status !== 500 && !r.ok, r); }
  must('an action that is none', (await A('open_sesame')).status === 400); kv.down = 'all'; r = await A('here'); must('the store is down: said as that', r.status === 503 && r.error === 'kv_failed', r); kv.down = '';
}
console.log('\nThe PC tool');
{
  const kv = seed(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'new-login-')), KEY = path.join(tmp, 'key'), srv = http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', async () => { const x = await call(kv, b); r.statusCode = x.status; r.end(x.text); }); });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s)); const site = 'http://127.0.0.1:' + srv.address().port;
  const tool = (...a) => new Promise((done) => { const p = spawn(process.execPath, [path.join(ROOT, 'scripts/family-login.mjs'), ...a, '--site', site, ...(a.includes('--key-file') ? [] : ['--key-file', KEY])]); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => done({ code, out })); });
  let t = await tool('new-key', '--key-file', path.join(ROOT, 'k')); must('no key inside the public repo', t.code === 1 && !fs.existsSync(path.join(ROOT, 'k')), t);
  t = await tool('new-key'); const key = fs.readFileSync(KEY, 'utf8'); must('it makes a key, shows only the hash', t.code === 0 && t.out.includes(sha(key)) && !t.out.includes(key.slice(15)), t.out); t = await tool('new-key'); must('and does not write over it', t.code === 1 && fs.readFileSync(KEY, 'utf8') === key);
  t = await tool('list'); must('a key the site does not know: said so', t.code === 1 && /not the one in the live code/.test(t.out), t.out); PC.hash = sha(key);
  const a = await dev(), three = String([...a.number.slice(0, 4)].reduce((v, c) => v * 28 + '23456789ABCDEFGHJKMNPQRSTVWX'.indexOf(c), 0) % 1000).padStart(3, '0');
  const waiting = tool('let-in', three, '--first'); await new Promise((s) => setTimeout(s, 1500)); await as(kv, a)('ask', { name: 'iPhone' }); t = await waiting; must('it waits for the device with those three digits and lets it in', t.code === 0 && (await as(kv, a)('here')).state === 'choose', t.out);
  t = await tool('let-in', '12', '--first'); must('not three digits: stopped', t.code === 1, t.out); t = await tool('let-in', String((+three + 1) % 1000).padStart(3, '0'), '--minutes', '0'); must('nobody with those digits: nobody let in', t.code === 1 && /no device/.test(t.out), t.out);
  t = await tool('list'); must('the list shows it', t.out.includes('iPhone') && t.out.includes(three), t.out); t = await tool('remove', a.number); must('and it can be removed', t.code === 0 && !rec(kv, a), t.out);
  srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
}
console.log('\nThe live code');
must('the key of the PC is a hash in the code, not a key', /^[0-9a-f]{64}$/.test(LIVE_HASH));
let found = ''; try { found = execFileSync('git', ['grep', '-lE', 'd\\.[2-9A-HJKMNP-TV-X]{12}\\.[0-9a-f]{64}'], { cwd: ROOT, encoding: 'utf8' }); } catch (e) { if (e.status !== 1) throw e; }
must('and no device key is in the repo', !found, found);
globalThis.fetch = realFetch;
console.log(`\nnew-login-test: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
