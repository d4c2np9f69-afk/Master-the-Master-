#!/usr/bin/env node
// private-ids-test.mjs - no VIN, no exact position and no station ID in anything the site serves (2026-12-23).
//
// The page, the house plan and every other file that opens without a login must hold no VIN, no
// station ID and no exact position. This looks for all three, so that the next one is stopped too.
//
// It looks by SHAPE, never by value, so this file gives nothing away:
//   a VIN          17 characters whose check digit works out
//   a position     a latitude and a longitude near the town, both finer than two decimals
//   a station ID   Weather Underground's own pattern for a Tennessee station
// Each kind is also shown to be findable, with made-up samples, so a blind search cannot pass.
//
// Two halves:
//   the app and the house plan    anything found is a failure, always
//   every other tracked file      anything found in a file that _redirects leaves open is a failure
// Then functions/api/private.js through its real handler, and what the page does with the answer.
//
// Usage: node scripts/private-ids-test.mjs        (no browser, no network)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const REPO = path.resolve(process.env.HCC_PRIVATE_IDS_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (detail ? '  -> ' + detail : '')); } };

// ---------------------------------------------------------------- the search
const { find, checkDigit } = createRequire(import.meta.url)('./lib/private-scan.js');
const show = (f, hits) => f + ': ' + [...new Set(hits.map((h) => h[0] + ' line ' + h[1]))].slice(0, 4).join(', ') + (hits.length > 4 ? ` and ${hits.length - 4} more` : '');

console.log('\n-- the search itself --');
{
  // Built here from nothing: a made-up body with the digit that makes it valid, and a spot in a lake.
  const body = 'TESTCAR0*M0001234', good = body.replace('*', [...'0123456789X'].find((d) => { const s = body.replace('*', d); return s[8] === checkDigit(s); }) || '?');
  const bad = good.slice(0, 8) + (good[8] === '1' ? '2' : '1') + good.slice(9);
  const la = (36.5 + 0.012345).toFixed(6), lo = (-86.5 - 0.054321).toFixed(6), e5 = `${Math.round(la * 1e5)},${Math.round(lo * 1e5)}`;
  const kinds = (t) => find(t).map((h) => h[0]).join();
  check('finds a VIN, in quotes or loose', kinds(`x='${good}';`) === 'VIN' && kinds(`VIN ${good}.`) === 'VIN', good.length + ' ' + kinds(good));
  check('and only when the check digit works', kinds(bad) === '');
  check('finds a position as a pair, as two fields, and in a web address', kinds(`[${la}, ${lo}]`) === 'position' && kinds(`"latitude":${la},\n"longitude":${lo},`) === 'position' && kinds(`?lat=${la}&lon=${lo}&z=8`) === 'position');
  check('finds a west longitude written without its minus', kinds(`${la}&deg;N, ${lo.slice(1)}&deg;W`) === 'position');
  check('finds a coverage cell', kinds(`"${e5}":3`) === 'grid cell');
  check('for the family copy one fine half is enough', find('lat=36.512&lon=-86.55', true).length === 1 && find('lat=36.51&lon=-86.55', true).length === 0 && kinds('lat=36.512&lon=-86.55') === '');
  check('two decimals is a town, and is allowed', kinds('lat=36.48&lon=-86.66') === '' && kinds(`{ lat: 36.5, lon: ${lo} }`) === '');
  check('finds a station\'s name by its label, and not the words that stand in for it', ['</span><span class="sv">', '</div><div class="wx-val">', ': '].every((x) => kinds('Station ' + 'Name' + x + 'Test Hill<') === 'station name') && kinds('<span class="sk">Station Name</span><span class="sv" data-priv="station.name">Sign in to see it</span>') === '');
  check('finds a station ID', kinds('pws/KTN' + 'EXAMPLE12"') === 'station ID');
}

console.log('\n-- the app and the house plan --');
const list = () => { try { return execFileSync('git', ['ls-files', '-z'], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean); } catch (e) { return null; } };
const read = (f) => { try { const b = fs.readFileSync(path.join(REPO, f)); return b.includes(0) ? null : b.toString('utf8'); } catch (e) { return null; } };
const APP = ['index.html', 'manifest.json', 'service-worker.js', 'docs/house-plan/index.html', 'docs/house-plan/plan-app.js', 'docs/house-plan/plan-data.js', 'docs/house-plan/plan-demo.js', 'docs/house-plan/plan-live.js', 'docs/house-plan/plan-needs.js'];
for (const f of APP) {
  const t = read(f), hits = t === null ? [['cannot be read', 0]] : find(t);
  check(`${f}: no VIN, position or station ID`, hits.length === 0, show(f, hits));
}
const files = list();
if (files) {
  const { readRules, siteOf } = createRequire(import.meta.url)('./lib/site-rules.js');
  const at = siteOf(readRules(REPO), files), closed = (f) => at('/' + f).file !== f;
  // functions/ is code Cloudflare runs, not files it serves (measured 12-23: the address answers with the app).
  const rest = files.filter((f) => !APP.includes(f) && !/^functions\//.test(f) && !/^_(redirects|headers)$/.test(f) && !closed(f));
  const found = rest.map((f) => [f, find(read(f) || '')]).filter((x) => x[1].length);
  check(`every other file that is still open (${rest.length}): nothing found`, found.length === 0, found.slice(0, 6).map((x) => show(...x)).join(' | '));
  const own = files.filter((f) => /^scripts\//.test(f)).map((f) => [f, find(read(f) || '')]).filter((x) => x[1].length);
  check('no test of ours carries one, closed or not', own.length === 0, own.map((x) => show(...x)).join(' | '));
}

// ---------------------------------------------------------------- the function
console.log('\n-- /api/private --');
const FAMILY = 'test-family-token-0123456789', MAINT = 'test-maintenance-token-0123456789';
const TRUCK = 'TESTTRKG010000002', ST = { id: 'KTESTSTATION9', name: 'Test Hill', lat: 10.12345, lon: -20.54321 };
const priv = fs.existsSync(path.join(REPO, 'functions/api/private.js')) ? await import('file:///' + path.join(REPO, 'functions/api/private.js').replace(/\\/g, '/')) : null;
check('the function exists', !!priv);
if (priv) {
  const kv = (seed) => ({ reads: [], get(k) { this.reads.push(k); return Promise.resolve(k in seed ? seed[k] : null); }, put() { throw new Error('this function never writes'); } });
  const ask = async (seed, headers = {}, setting = SAVED, env) => {
    const s = kv(seed), r = await priv.onRequestGet({ request: new Request('https://x/api/private', { headers }), env: env || { MOWER_KV: s, ...(setting === null ? {} : { PRIVATE_IDS: setting }) } });
    const text = await r.text(); return { status: r.status, text, j: JSON.parse(text), reads: s.reads, cache: r.headers.get('cache-control') };
  };
  const SAVED = JSON.stringify({ ford_vin: TRUCK, station: ST, gate_code: 'NEVER-SEND-THIS' }), SEED = { ctrl_token: FAMILY, mower_ctrl_token: MAINT };
  const NOTHING = (x) => x.status === 200 && x.text === '{"ok":true,"ford_vin":null,"station":{"id":null,"name":null,"lat":null,"lon":null}}';
  const IN = { 'X-HCC-Ctrl': FAMILY };
  let r = await ask(SEED, IN);
  check('signed in: the VIN and the station, as saved', r.status === 200 && r.j.ok === true && r.j.ford_vin === TRUCK && JSON.stringify(r.j.station) === JSON.stringify(ST), r.text);
  check('and nothing else that is in the setting', !r.text.includes('NEVER-SEND') && Object.keys(r.j).join() === 'ok,ford_vin,station', r.text);
  check('never kept by a cache', r.cache === 'no-store', r.cache);
  check('the maintenance token is accepted, as in /api/plan', (await ask(SEED, { 'X-HCC-Ctrl': MAINT })).status === 200);
  for (const [what, h] of [['no login', {}], ['a wrong token', { 'X-HCC-Ctrl': FAMILY + 'x' }], ['an empty token', { 'X-HCC-Ctrl': '' }], ['a Home Assistant token instead', { Authorization: 'Bearer ' + FAMILY }]]) {
    r = await ask(SEED, h);
    check(`${what}: 401, and nothing in the reply`, r.status === 401 && r.text === '{"error":"family login required"}', r.status + ' ' + r.text);
    check(`${what}, and nothing saved: the same refusal`, (await ask(SEED, h, null)).text === r.text);
  }
  r = await ask({}, IN);
  check('a store with no login token lets nobody in', r.status === 401);
  r = await ask(SEED, IN, null);
  check('signed in, no such setting: a clean answer with nothing in it', NOTHING(r), r.status + ' ' + r.text);
  for (const bad of ['{oops', '', 'null', '7', '[]', '"' + TRUCK + '"', SAVED.slice(0, -1), '{"station":null}', '{"station":"x"}']) { r = await ask(SEED, IN, bad); check(`signed in, the setting is ${bad.slice(0, 12) || 'empty'}: the same clean answer, never an error`, NOTHING(r), r.status + ' ' + r.text); }
  r = await ask({ ...SEED, private_ids: SAVED }, IN, null);
  check('the store is not asked for them', NOTHING(r) && !r.reads.includes('private_ids'), r.text);
  r = await ask(SEED, IN, JSON.stringify({ ford_vin: 'too short', station: { id: 7, lat: '10', lon: 999 } }));
  check('values of the wrong kind are left out', r.j.ford_vin === null && r.j.station.id === null && r.j.station.lat === null && r.j.station.lon === null, r.text);
  check('no store bound: says so', (await ask({}, IN, null, {})).status === 500);
  check('there is no way to write through it', !priv.onRequestPost && !priv.onRequestPut && !priv.onRequest);
}

// ---------------------------------------------------------------- the mower's feed, by key name
// mower-hours-test.mjs holds the rest of this. Here: names. The log and the stored body are whatever
// the box sends, so a name nobody has used yet must be caught, and a name that only LOOKS like one kept.
console.log('\n-- /api/hours, key names --');
{
  const hours = await import('file:///' + path.join(REPO, 'functions/api/hours.js').replace(/\\/g, '/'));
  const v = 10.123457;   // one number alone has no shape to go by: only its name can give it away
  const MUST_GO = ['lat', 'lon', 'gps_lat', 'last_location', 'lastLat', 'gpsLon', 'lat1', 'startLatitude', 'LAT', 'GPSLat', 'latE7', 'homeLatLng', 'fix2Lon', 'lon_2', 'endLongitude',
    'long', 'gpsLong', 'gps_long', 'gpslat', 'lastlon', 'mowOrigin', 'start-lat'];
  const MUST_STAY = ['platform', 'translated', 'relation', 'latency_ms', 'lastLatency', 'latest', 'latched', 'lateStart', 'longest_mow', 'long_press', 'flat', 'plateau', 'belongs', 'colon', 'salon',
    'mow_ids', 'track_points', 'trackPts', 'track_pts', 'trk_pts', 'coverage_n', 'coverageN', 'hours', 'hoursMow', 'battery', 'lastSync', 'fw', 'rpm', 'uptimeS', 'wifi_rssi', 'has_fix', 'hasFix', 'sats2', 'pathogen', 'gridlock'];
  const body = (names) => Object.fromEntries(names.map((n) => [n, n === 'mow_ids' ? [5, 6] : v]));
  const all = { ...body(MUST_GO), ...body(MUST_STAY) };
  const seed = { ctrl_token: FAMILY, hours_data: JSON.stringify({ ...all, hours: 8, track: [], nested: { deep: [all] } }), hours_history: JSON.stringify([{ date: '2026-11-04T20:48:30.000Z', ...all }]), sensor_log: JSON.stringify([{ date: '2026-11-04T20:48:30.000Z', ...all }]) };
  const get = async (q, headers) => (await hours.onRequestGet({ request: new Request('https://x/api/hours' + q, { headers }), env: { MOWER_KV: { get: async (k) => (k in seed ? seed[k] : null), put: async () => {} } } })).json();
  const out = await get('', {}), log = await get('?log=1', {});
  for (const [where, o] of [['the reply', out], ['deep inside it', ((out.nested || {}).deep || [{}])[0]], ['a mow in the history', (out.history || [{}])[0]], ['a row of the log', (log.log || [{}])[0]]]) {
    const through = MUST_GO.filter((k) => k in o), lost = MUST_STAY.filter((k) => !(k in o));
    check(`${where}: every position name is dropped, however it is written`, through.length === 0, 'came through: ' + through.join(', '));
    check(`${where}: names that only look like one stay`, lost.length === 0 && JSON.stringify(o.mow_ids) === '[5,6]', 'lost: ' + lost.join(', '));
  }
  const fam = await get('', { 'X-HCC-Ctrl': FAMILY });
  check('signed in: all of them, untouched', MUST_GO.every((k) => fam[k] === v) && !('position_hidden' in fam));
}

// ---------------------------------------------------------------- the page
console.log('\n-- how the page asks --');
{
  const t = (read('index.html') || '').replace(/\r\n/g, '\n');
  const reads = [...t.matchAll(/fetch\((?:MOWER_ENDPOINT|'\/api\/hours[^']*')\s*,\s*\{[^}]*\}/g)].map((m) => m[0]).filter((s) => !/method/.test(s));
  check('every read of /api/hours carries the login (5 of them)', reads.length === 5 && reads.every((s) => /headers:\s*ctrlHeaders\(\)/.test(s)), reads.filter((s) => !/ctrlHeaders/.test(s)).join(' | ') || String(reads.length));
  const flash = (t.match(/<button[^>]*carFlashLights\(\)[^>]*>/) || [''])[0];
  check('FLASH is off in the page itself, until a VIN arrives', /\bdisabled\b/.test(flash), flash);
  const vin = (t.match(/var CAR_VIN = '([^']*)'/) || [])[1];
  check('the car\'s VIN starts empty', vin === '', vin === undefined ? 'no CAR_VIN' : vin.length + ' characters');
  const svc = (t.match(/function carMbSvc\([\s\S]*?\n\}/) || [''])[0];
  let sent = 0;
  const run = (v) => new Function('CAR_VIN', 'haFetch', svc + "\nreturn carMbSvc('sigpos_start');")(v, async (u, o) => { sent++; return { ok: true, status: 200, text: async () => o.body }; });
  const empty = await run('').then(() => 'sent', (e) => e.message);
  check('a car command with no VIN is refused before anything is sent', sent === 0 && /nothing was sent/.test(empty), `${sent} sent, ${empty}`);
  // Pausing the mower's tracking is a command too: refused must read as refused, never as paused.
  const tog = (t.match(/\n  function toggleTracking\(\)\{[\s\S]*?\n  \}/) || [''])[0];
  const press = async (answer, wasPaused = false) => {
    const said = [], shown = [], w = { _trackingPaused: wasPaused }, btn = { disabled: false }; let body = null;
    const f = async (u, o) => { body = JSON.parse(o.body); if (!answer) throw new TypeError('Failed to fetch'); return { ok: answer[0] < 400, status: answer[0], json: async () => JSON.parse(answer[1]), text: async () => answer[1] }; };
    new Function('window', 'document', 'fetch', 'toast', '_reflectPauseState', 'getCtrlToken', tog + '\ntoggleTracking();')(w, { getElementById: () => btn }, f, (m) => said.push(m), (p) => shown.push(p), () => FAMILY);
    await new Promise((r) => setTimeout(r, 20));
    return { said: said.join(' | '), shown, body, off: btn.disabled };
  };
  const good = await press([200, '{"ok":true,"paused":true}']);
  check('pause: sent with the login, and shown as paused once the server says so', good.body.__cmd === 'pause_tracking' && good.body.value === true && good.body.ctrl_token === FAMILY && good.shown.join() === 'true' && /tracking paused/.test(good.said), JSON.stringify(good));
  for (const [what, ans, words, was] of [['refused', [401, '{"ok":false,"error":"unauthorised"}'], /still running.*sign in again/i, false], ['refused while paused', [401, '{"ok":false,"error":"unauthorised"}'], /still paused.*sign in again/i, true],
    ['a server error', [500, '{"error":"x"}'], /still running/i, false], ['a page instead of an answer', [200, '<!DOCTYPE html>'], /still running/i, false], ['no network', null, /still running/i, false]]) {
    const x = await press(ans, was);
    check(`pause, ${what}: nothing on the page changes, and it says so`, x.shown.length === 0 && words.test(x.said) && !/^[^A-Za-z]*GPS tracking (paused|resumed)/.test(x.said) && x.off === false, JSON.stringify([x.shown, x.said]));
  }
  const ok = await run(TRUCK);
  check('and with one, that VIN is what goes', sent === (empty === 'sent' ? 2 : 1) && JSON.parse(ok.body).vin === TRUCK, ok.body);
}

console.log(`\nprivate-ids-test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
