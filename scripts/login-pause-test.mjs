// Pausing sign-ins parks the stored value, so any code that checks it must refuse. This runs the login code as it
// was before the pause against storage the new code has paused.
// Usage: node scripts/login-pause-test.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { onRequestPost as now, applyPause } from '../functions/api/auth.js';
import { onRequestPost as climate } from '../functions/api/climate.js';
import { onRequestPost as hours } from '../functions/api/hours.js';
const PW = 'made-up-for-this-test', BEFORE = '7d21e4e';
const REPO = fileURLToPath(new URL('..', import.meta.url));   // the test may be started from any folder
const src = execFileSync('git', ['-C', REPO, 'show', BEFORE + ':functions/api/auth.js'], { encoding: 'utf8' });
const old = (await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))).onRequestPost;
const hex = async (s) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('hex');
const kvOf = (seed, breakPut) => { const m = new Map(Object.entries(seed)); return { m, async get(k) { return m.has(k) ? m.get(k) : null; },
  async put(k, v) { if (breakPut) throw new Error('down'); m.set(k, String(v)); }, async delete(k) { m.delete(k); } }; };
const call = async (fn, kv, body, env = {}) => { const r = await fn({ request: new Request('https://x/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), env: { MOWER_KV: kv, ...env } }); return { status: r.status, body: await r.json() }; };
let bad = 0; const must = (n, ok, saw) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   saw: ' + JSON.stringify(saw))); };
const HASH = await hex(PW), seed = { auth_hash: HASH, auth_ha_token: 'house', ctrl_token: 'c'.repeat(40) };

let kv = kvOf(seed), r = await call(old, kv, { password: PW });
must('before: the earlier code lets the right password in', r.status === 200 && r.body.ha_token === 'house', r);
r = await call(now, kv, {});
must('one empty request pauses it', r.status === 503 && r.body.error === 'sign_ins_paused' && r.body.parked === true, r);
r = await call(now, kv, { password: PW });
must('the right password gets nothing from the new code', r.status === 503 && !r.body.ha_token && !r.body.ctrl_token, r);
r = await call(old, kv, { password: PW });
must('the right password gets nothing from the earlier code', r.status === 401 && !r.body.ha_token && !r.body.ctrl_token, r);
r = await call(old, kv, { password: 'paused' });
must('the stored word itself is not a password', r.status === 401, r);
for (const [n, body] of [['setup', { action: 'setup', password: 'x', ha_token: 'y' }], ['stage_token', { action: 'stage_token', ha_token: 'y' }]]) {
  r = await call(old, kv, body); must('the earlier code still refuses ' + n, r.status === 403 && kv.m.get('auth_ha_token') === 'house' && !kv.m.has('setup_ha_token'), r);
}
// No action is sent, so even an accepted password stops at 400 missing_action and nothing leaves this test.
const LUX = { LUX_EMAIL: 'x', LUX_PASSWORD: 'x' }, fresh = kvOf(seed);
r = await call(climate, fresh, { password: PW }, LUX); must('before: the thermostat takes the password', r.status === 400 && r.body.error === 'missing_action', r);
r = await call(climate, kv, { password: PW }, LUX); must('the thermostat refuses the password too', r.status === 401, r);
r = await call(hours, fresh, { __cmd: 'queue_cmd', do: 'zero_tilt', password: PW }); must('before: the mower controls take the password', r.status === 200, r);
r = await call(hours, kv, { __cmd: 'queue_cmd', do: 'zero_tilt', password: PW }); must('the mower controls refuse the password too', r.status === 401, r);
must('signed-in devices keep their control key', kv.m.get('ctrl_token') === seed.ctrl_token, [...kv.m.keys()]);
await call(now, kv, {}); await call(now, kv, {});
must('pausing again does not lose the saved value', kv.m.get('auth_hash_saved') === HASH, kv.m.get('auth_hash_saved'));
await applyPause(kv, false); r = await call(old, kv, { password: PW });
must('opening it again puts everything back', r.status === 200 && r.body.ha_token === 'house', r);
kv = kvOf(seed, true); r = await call(now, kv, { password: PW });
must('storage down: nobody gets in and nothing changes', r.status === 503 && !r.body.ha_token && kv.m.get('auth_hash') === HASH, r);
kv = kvOf({}); r = await call(now, kv, { action: 'setup', password: 'x', ha_token: 'y' });
must('paused with no password set: setup is shut', r.status === 503 && kv.m.size === 0, r);
console.log(bad ? '\nlogin-pause-test: ' + bad + ' FAILED' : '\nlogin-pause-test: all pass'); process.exit(bad ? 1 : 0);
