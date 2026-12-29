// A pretend Cloudflare store for the tests: get, put (with expirationTtl and metadata), delete and list.
// `m` holds the plain values, `down` = 'all' or 'put' makes it fail, `calls` counts.
module.exports = function pretendStore(seed = {}) {
  const m = new Map(Object.entries(seed)), more = new Map(), calls = { get: 0, put: 0, list: 0 };
  const live = (k) => { const x = more.get(k); if (x && x.until && x.until <= Date.now()) { m.delete(k); more.delete(k); } return m.has(k); };
  const kv = { m, calls, down: '',
    async get(k) { calls.get++; if (kv.down === 'all') throw new Error('down'); return live(k) ? m.get(k) : null; },
    async put(k, v, o = {}) { if (kv.down) throw new Error('down'); calls.put++; m.set(k, String(v)); more.set(k, { metadata: o.metadata, until: o.expirationTtl ? Date.now() + o.expirationTtl * 1000 : 0 }); },
    async delete(k) { if (kv.down) throw new Error('down'); m.delete(k); more.delete(k); },
    async list({ prefix = '' } = {}) { calls.list++; if (kv.down === 'all') throw new Error('down'); return { list_complete: true, keys: [...m.keys()].filter((k) => k.startsWith(prefix) && live(k)).sort().map((name) => ({ name, metadata: (more.get(name) || {}).metadata })) }; } };
  return kv;
};
// A pretend /api/auth for tests that only need somebody to log in: the device has its OK already and types PIN 4071.
// With `kv` the device is written there too, so the real functions take its key. For the login itself: new-login-test.
module.exports.login = function (kv) {
  const inside = new Set();
  const f = (raw) => { const b = JSON.parse(raw || '{}'), d = (s, o) => ({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (b.action === 'here') return d(200, { ok: true, state: inside.has(b.key) ? 'in' : 'pin' });
    if (b.action !== 'pin') return d(200, { ok: true, devices: [], asks: [] });
    if (b.pin !== '4071') return d(401, { error: 'wrong_pin', left: 9 });
    inside.add(b.key); if (kv) kv.m.set('family_d_dev_' + b.key.split('.')[1], '{"in":true,"since":1,"name":"Test"}');
    return d(200, { ok: true, state: 'in' }); };
  f.out = () => { inside.clear(); if (kv) for (const k of [...kv.m.keys()]) if (k.startsWith('family_d_dev_')) kv.m.delete(k); };
  return f;
};
// Types a PIN on the number pad of an open page.
module.exports.type = async (page, pin) => { await page.waitForSelector('#famPad', { timeout: 6000 }); for (const c of pin) await page.click(`#famPad [data-k="${c}"]`); };
