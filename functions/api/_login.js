// The family login, in one place (2026-12-24). No address of its own: every function that asks "is this the family?"
// imports it from here.
//
// HOW IT WORKS, the same on a phone, a tablet, a computer and the TV. A person types the family's 4-digit PIN. The device
// then waits for an OK from one that is already in, once, and stays in. A device makes its own KEY, "d.<number>.<secret>",
// which never leaves it except to this site. The NUMBER is made from the secret and is no secret: both screens show the
// same three digits made from it. Four digits are enough for a PIN only because a device without the OK cannot try any:
// the PIN is not even looked at, and every one gets the same answer. Five wrong tries are free, then it waits, and after the tenth it has to be let in again.
//
// THE STORE
//   family_login          { rounds, salt, pin, map, set }   the PIN, hashed; `map` signs the house map's 10-minute pass
//   family_d_dev_<number> { name, since, h, in, first, n, at }   a device; the name is in the metadata too, so one list shows all
//   family_d_ask_<number> a device that asks to be let in, for 15 minutes
//   family_door           asking is possible until then. Opening FAMILY LOGIN on a device that is in opens it for ten
//                         minutes, so a stranger cannot fill the list at any other time.
//   auth_ha_token         the house token. It stays here: a device sends its own key and /api/ha puts the token in
//                         (houseAuth). So a device that is removed is out of the house too, within about two minutes.
//
// THE PC is device zero. PC.hash is the SHA-256 of its key, and the key is on the PC only. It lets in the first phone, and
// a phone it lets in with `first` chooses the PIN; that is also the way back when nobody knows it (scripts/family-login.mjs).
//
// THE EARLIER LOGIN. `auth_hash` is 'paused', which no password matches. `ctrl_token`, one key for everybody, works
// until the first PIN is chosen, and is then replaced by 'closed-' and random digits. NEVER DELETE EITHER.

export const LOGIN = 'family_login', PARKED = 'paused', CLOSED = 'closed-';
export const PC = { hash: 'a5e884b2beb6f70df2097ec7f96a58156369fc874a122c614bf951e61e86b098' };
const DEV = 'family_d_dev_', ASK = 'family_d_ask_', DOOR = 'family_door';
const ROUNDS = 20000, FREE = 5, OUT = 10, WAITS = [60, 120, 300, 600, 900], MAX_ASKS = 5;

export const getKV = (env) => (env && (env.HCC_KV || env.MOWER_KV)) || null;
const bytes = (s) => new TextEncoder().encode(s);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const seconds = () => Math.floor(Date.now() / 1000);
export const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', bytes(s)));
async function stretch(pin, salt, rounds) {
  const k = await crypto.subtle.importKey('raw', bytes(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: rounds }, k, 256));
}
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const read = async (kv, name) => { const raw = await kv.get(name); if (raw === null || raw === undefined) return null; try { return JSON.parse(raw) || false; } catch (_) { return false; } };

/** The number of a device's secret: 12 letters and digits. The page makes the same one (famKey). */
export async function deviceNumber(secret) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes('hcc-phone ' + secret)));
  return [...d.slice(0, 12)].map((x) => '23456789ABCDEFGHJKMNPQRSTVWX'[x % 28]).join('');
}
const KEY = /^d\.([2-9A-HJKMNP-TV-X]{12})\.([0-9a-f]{64})$/;
export const isNumber = (n) => typeof n === 'string' && /^[2-9A-HJKMNP-TV-X]{12}$/.test(n);

/** Who sends this key? null: not a device's key. Else { number, rec }: rec null = not let in, rec.in = signed in. */
export async function device(kv, key) {
  const m = typeof key === 'string' && KEY.exec(key);
  if (!m || await deviceNumber(m[2]) !== m[1]) return null;
  const h = await sha256(key);
  if (same(h, PC.hash)) return { number: m[1], h, pc: true, rec: { in: true } };
  const rec = await read(kv, DEV + m[1]);
  return { number: m[1], h, pc: false, rec: rec && (!rec.h || same(rec.h, h)) ? rec : null };
}
const usable = (k) => typeof k === 'string' && k.length >= 16 && !k.startsWith(CLOSED);
/** Is this key the family's? A device that is in, or the one key from before, until the first PIN is chosen. */
export async function signedIn(kv, key) {
  if (!kv || typeof key !== 'string' || key.length < 16) return false;
  if (key.startsWith('d.')) { const d = await device(kv, key); return !!(d && d.rec && d.rec.in); }
  for (const name of ['ctrl_token', 'mower_ctrl_token']) { const want = await kv.get(name); if (usable(want) && same(want, key)) return true; }
  return false;
}
export async function isPC(kv, key) { const d = await device(kv, key); return !!(d && d.pc); }
/** What signs the house map's pass. */
export async function mapKey(kv) {
  const l = await read(kv, LOGIN); if (l && l.map) return l.map;
  const k = await kv.get('ctrl_token'); return usable(k) ? k : null;
}

const lately = new WeakMap();   // store -> key -> good until; an open page asks the house many times a minute
/** The Authorization line for the house. A device's key becomes the house token; anything else goes on as it came.
 *  null: this device is not in. */
export async function houseAuth(kv, line) {
  const m = /^Bearer (d\..*)$/.exec(line || ''); if (!m) return line;
  if (!kv) throw new Error('no store');
  if (!lately.has(kv)) lately.set(kv, new Map());
  const seen = lately.get(kv), now = Date.now(), hit = seen.get(m[1]);
  if (hit && hit.until > now) return hit.line;
  seen.delete(m[1]);
  if (!(await signedIn(kv, m[1]))) return null;
  const ha = await kv.get('auth_ha_token'); if (!ha) throw new Error('no house token');
  if (seen.size > 100) seen.clear();
  seen.set(m[1], { until: now + 30000, line: 'Bearer ' + ha });
  return 'Bearer ' + ha;
}

/** The earlier password gets a value that nothing can match. It is replaced, never deleted. */
export async function parkOldPassword(kv) {
  const now = await kv.get('auth_hash');
  if (now === PARKED) return;
  if (now) {
    await kv.put('auth_hash_saved', now);
    if (await kv.get('auth_hash_saved') !== now) throw new Error('not saved');
  }
  await kv.put('auth_hash', PARKED);
}
/** The earlier key, the same way. Only once a PIN is stored, because until then it is in use. */
export async function closeOldKey(kv) {
  const now = await kv.get('ctrl_token');
  if (now && now.startsWith(CLOSED)) return;
  if (now) await kv.put('ctrl_token_saved', now);
  await kv.put('ctrl_token', CLOSED + random(32));
}

// ── what a device can ask for (/api/auth) ──
const no = (status, error, more) => ({ status, error, ...more });
const nameOf = (s) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24) : '') || 'Device';
const save = (kv, number, rec) => kv.put(DEV + number, JSON.stringify(rec), { metadata: { name: rec.name, since: rec.since, in: !!rec.in } });
const four = (p) => typeof p === 'string' && /^\d{4}$/.test(p);
const tries = new Map();   // this running copy's own count, for many tries at the same moment

export async function ask(kv, what, body) {
  const d = await device(kv, body.key);
  if (!d) return no(400, 'no_key');
  const { number, rec } = d, inside = !!(rec && rec.in);

  if (what === 'here') {
    const l = await read(kv, LOGIN);   // `first`: nobody has chosen a PIN yet
    if (!rec) return no(403, 'not_let_in', l === null ? { first: true } : {});
    return { state: inside ? 'in' : rec.first || !l ? 'choose' : 'pin' };
  }
  if (what === 'ask') {
    if (rec) return { open: true };
    if (!(Number(await kv.get(DOOR)) > seconds())) return { open: false };
    const l = await kv.list({ prefix: ASK });
    if (l.keys.some((k) => k.name === ASK + number)) return { open: true };
    if (l.keys.length >= MAX_ASKS) return no(429, 'too_many_ask');
    const name = nameOf(body.name);
    await kv.put(ASK + number, name, { expirationTtl: 900, metadata: { name } });
    return { open: true };
  }

  // From here on only for a device that was let in. One that was not gets this answer whatever it sends.
  if (!rec) return no(403, 'not_let_in');

  if (what === 'pin') {
    const l = await read(kv, LOGIN); if (!l || rec.first) return no(409, 'choose_pin');
    const id = number + ' ' + rec.since, mem = tries.get(id) || { n: 0, at: 0 }, was = mem.n > (rec.n || 0) ? mem : { n: rec.n || 0, at: rec.at || 0 };
    const wait = was.n < FREE ? 0 : was.at + WAITS[Math.min(was.n - FREE, WAITS.length - 1)] - seconds();
    if (wait > 0) return no(429, 'too_many', { wait });
    if (!four(body.pin)) return no(400, 'four_digits');
    const n = was.n + 1; tries.set(id, { n, at: seconds() }); if (tries.size > 500) tries.delete(tries.keys().next().value);
    if (n > OUT || !same(await stretch(body.pin, l.salt, l.rounds), l.pin)) {
      if (n >= OUT) { await kv.delete(DEV + number); return no(403, 'not_let_in'); }
      await save(kv, number, { ...rec, n, at: seconds() });
      return no(401, 'wrong_pin', { left: OUT - n });
    }
    tries.delete(id);
    await save(kv, number, { name: rec.name, since: rec.since, h: d.h, in: true });
    try { await parkOldPassword(kv); await closeOldKey(kv); } catch (_) {}
    return { state: 'in' };
  }
  if (what === 'set_pin') {
    const l = await read(kv, LOGIN);
    if (!inside && !rec.first && l) return no(403, 'not_let_in');
    if (!four(body.pin)) return no(400, 'four_digits');
    await parkOldPassword(kv);   // first: nobody notices it, and if the store takes no writes we stop here
    const salt = random(16);
    await kv.put(LOGIN, JSON.stringify({ rounds: ROUNDS, salt, pin: await stretch(body.pin, salt, ROUNDS), map: (l && l.map) || random(32), set: new Date().toISOString() }));
    if (!d.pc) await save(kv, number, { name: rec.name, since: rec.since, h: d.h, in: true });
    let closed = true; try { await closeOldKey(kv); } catch (_) { closed = false; }
    return { state: 'in', old_closed: closed };
  }

  if (!inside) return no(403, 'not_let_in');
  if (what === 'leave') { if (!d.pc) await save(kv, number, { ...rec, in: false }); return {}; }
  if (what === 'family') {
    if (Number(await kv.get(DOOR)) < seconds() + 300) await kv.put(DOOR, String(seconds() + 600), { expirationTtl: 900 });
    const l = await kv.list({ prefix: 'family_d_' }), all = (p) => l.keys.filter((k) => k.name.startsWith(p)).map((k) => ({ number: k.name.slice(p.length), ...k.metadata }));
    const devices = all(DEV).map((x) => ({ ...x, me: x.number === number })), known = devices.map((x) => x.number);
    return { devices, asks: all(ASK).filter((x) => !known.includes(x.number)) };
  }
  if (!isNumber(body.number)) return no(400, 'no_number');
  if (what === 'let_in') {
    const asked = await kv.get(ASK + body.number);
    if (!asked) return no(404, 'not_asking');
    await save(kv, body.number, { name: nameOf(asked), since: seconds(), in: false, ...(d.pc && body.first === true ? { first: true } : {}) });
    try { await kv.delete(ASK + body.number); } catch (_) {}
    return {};
  }
  if (what === 'refuse') { await kv.delete(ASK + body.number); return {}; }
  if (what === 'remove') { await kv.delete(DEV + body.number); return {}; }
  return no(400, 'unknown action');
}
