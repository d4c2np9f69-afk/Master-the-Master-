#!/usr/bin/env node
// The app says something worked only when it did. 2026-12-23.
//
// Every case below runs the page's OWN functions in plain node with a stand-in that fails: storage that is
// full, a server that answers with an error, a mower box that has gone quiet. Then it reads what the user
// would see. Nothing here touches the network, the house or a browser.
//
// Usage: node scripts/honest-messages-test.js [folder with index.html]
const fs = require('fs'), path = require('path'), vm = require('vm');
const { readPage, openPage } = require('./lib/page-functions');
const DIR = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const HTML = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').replace(/\r/g, '');
const CODE = readPage(DIR, ['var PHOTO_PREFIX', 'var VLOG = ', 'var MONTHS3']);
const CLOCK = '2026-12-23T09:00:00-06:00', NOW = Date.parse(CLOCK);
const PIC = 'data:image/jpeg;base64,' + 'QUJD'.repeat(50), PIC2 = 'data:image/png;base64,' + 'REVG'.repeat(60);

let pass = 0, fail = 0;
const ok = (name, good, saw) => { good ? pass++ : fail++; console.log((good ? '  ok   ' : '  FAIL ') + name + (good ? '' : '\n         saw: ' + JSON.stringify(saw))); };
const tick = () => new Promise((r) => setTimeout(r, 15));
const words = (s) => String(s || '').replace(/<[^>]*>/g, '');
const reply = (status, body) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) });
const down = () => Promise.reject(new TypeError('Failed to fetch'));

// A browser's storage with a limit, counted the way browsers do: keys and values together.
function storage(start) {
  const m = new Map(Object.entries(start || {})), box = { limit: Infinity, refuse: null, m };
  const size = () => { let n = 0; m.forEach((v, k) => { n += k.length + v.length; }); return n; };
  box.api = { getItem: (k) => (m.has(k) ? m.get(k) : null), removeItem: (k) => { m.delete(k); }, setItem: (k, v) => {
    const had = m.get(k); m.set(k, String(v));
    if ((box.refuse && box.refuse(k)) || size() > box.limit) { if (had === undefined) m.delete(k); else m.set(k, had); throw new Error('QuotaExceededError'); } } };
  return box;
}
// The page with its real save() and toast(): openPage() swaps in quiet ones, so the page's own go back on top.
function page(o) {
  o = o || {};
  const p = openPage(CODE, { clock: CLOCK, fields: o.fields }), w = p.w;
  p.store = storage(o.store); p.rendered = 0;
  const S = Object.assign(w.S, o.S);
  vm.runInContext(CODE, w);
  Object.assign(w, { S, localStorage: p.store.api, renderAll: () => { p.rendered++; }, vlogRender() {}, getCtrlToken: () => 'made-up',
    AbortSignal: { timeout: () => undefined }, confirm: () => true, fetch: () => { throw new Error('no network in this test'); } });
  p.toast = () => words(p.els.toast && p.els.toast.innerHTML);
  p.toastIsRed = () => !!p.els.toast && p.els.toast.style.background !== '#143d14';
  p.text = (id) => words(p.els[id] && (p.els[id].textContent || p.els[id].innerHTML));
  return p;
}
const full = (k) => k !== 'toro21200_core';   // the few-byte hour-meter copy still fits, as on a real full phone

const cases = [];
const item = (name, fn) => cases.push([name, fn]);

item('BACKUP: the service photos are in the file and come back', async () => {
  const log = [{ id: 'e1', photoId: 'e1', title: 'Oil' }, { id: 'e2', photoId: 'e2', title: 'Belt' }, { id: 'e3', title: 'Mow' }];
  const send = (p) => { let file = ''; const w = p.w; w.Blob = class { constructor(a) { file = a[0]; } }; w.URL = { createObjectURL: () => 'x', revokeObjectURL() {} };
    w.document.createElement = () => ({ click() {} }); w.exportData(); return file; };
  const a = page({ S: { log }, store: { toro21200_photo_e1: PIC, toro21200_photo_e2: PIC2 } }), file = send(a);
  ok('both photos are in the file', file.includes(PIC) && file.includes(PIC2), file.slice(0, 200));
  ok('the message counts them and does not claim the download was kept', /3 log entries, 2 photos/.test(a.text('backupMsg')) && !/\u2713|saved to your downloads/.test(a.text('backupMsg')), a.text('backupMsg'));
  const b = page({ S: { log }, store: { toro21200_photo_e1: PIC } }); send(b);
  ok('a photo that cannot be read is named as missing', /1 photo could not be read/.test(b.text('backupMsg')), b.text('backupMsg'));

  const load = (p, body) => { p.w.FileReader = class { readAsText() { this.onload({ target: { result: typeof body === 'string' ? body : JSON.stringify(body) } }); } }; p.w.importData({ files: [{}], value: 'x' }); };
  const c = page(); load(c, file);
  ok('on a new phone both photos are back', c.store.m.get('toro21200_photo_e1') === PIC && c.store.m.get('toro21200_photo_e2') === PIC2, [...c.store.m.keys()]);
  ok('and the page finds them', !!c.w.photoOf && c.w.photoOf(c.w.S.log[0]) === PIC, c.w.S.log[0]);
  ok('it says so', /restored: 3 log entries, 2 photos/.test(c.text('backupMsg')) && c.els.backupMsg.style.color === 'var(--ok)', c.text('backupMsg'));
  const bad = { data: { hours: 3, log: [{ id: 'e1', photoId: 'e1' }] }, photos: { e1: 'x" onerror="alert(1)', zz: PIC } };
  const d = page(); load(d, bad);
  ok('only real image data is taken, and only for a log entry', !d.store.m.has('toro21200_photo_e1') && !d.store.m.has('toro21200_photo_zz') && /1 photo was not in this backup/.test(d.text('backupMsg')), [d.text('backupMsg'), [...d.store.m.keys()]]);
  const e = page({ store: { toro21200_photo_e1: PIC } }); load(e, { data: { hours: 3, log: log.slice(0, 1) } });
  ok('an old backup without photos leaves this phone\'s photos alone and complains about none', e.store.m.get('toro21200_photo_e1') === PIC && /restored: 1 log entry$/.test(e.text('backupMsg')), e.text('backupMsg'));
});

item('RESTORE: says "restored" only for what was stored', async () => {
  const body = { data: { hours: 20, log: [{ id: 'n1', photoId: 'n1' }, { id: 'n2' }] }, vehicleLog: { merc: [{ d: '2026-01-02' }] }, photos: { n1: PIC } };
  const run = (refuse) => { const p = page({ S: { hours: 15, log: [{ id: 'old' }] }, store: { toro21200: '{"hours":15}' } }); p.store.refuse = refuse;
    p.w.FileReader = class { readAsText() { this.onload({ target: { result: JSON.stringify(body) } }); } }; p.w.importData({ files: [{}], value: 'x' }); return p; };
  const a = run(full);
  ok('storage full: it says nothing was changed, in red', /Nothing was changed/.test(a.text('backupMsg')) && !/\u2713/.test(a.text('backupMsg')) && a.els.backupMsg.style.color === 'var(--bad)', a.text('backupMsg'));
  ok('and the old data is still on screen', a.w.S.hours === 15 && a.w.S.log[0].id === 'old' && a.rendered > 0, a.w.S);
  ok('the spare copy of the hour meter goes back too', JSON.parse(a.store.m.get('toro21200_core')).hours === 15, a.store.m.get('toro21200_core'));
  const b = run((k) => k === 'hcc_vehicle_log' || /photo/.test(k));
  ok('log stored, vehicle log and photo not: both are named', /NOT restored: the vehicle log and 1 photo/.test(b.text('backupMsg')) && !/\u2713/.test(b.text('backupMsg')), b.text('backupMsg'));
  const c = run(null);
  ok('all stored: a plain tick', /^\u2713 Backup restored: 2 log entries, 1 photo$/.test(c.text('backupMsg')), c.text('backupMsg'));
});

item('STORAGE FULL: nobody is told to delete photos they have no copy of', async () => {
  const p = page(); p.store.refuse = full; p.w.save(); const t = p.toast();
  ok('it says export first, then which entries to delete', /export a backup, then delete old log entries that have photos/.test(t) && p.toastIsRed(), t);
  p.els.toast.innerHTML = ''; p.w.safeSetItem('x', 'y');
  ok('the same words from the other save', p.toast() === t, p.toast());
});

item('SERVICE PHOTO: a lost photo is not covered by "Logged"', async () => {
  const go = (refuse) => { const p = page({ fields: { 'mi-svc': 'oil', 'mi-svchrs': '12', 'mi-svcnote': 'n' } }); p.w.RULES = [{ key: 'oil', name: 'Oil' }]; p.w.closeModal = () => {}; p.w.pendingPhoto = PIC; p.store.refuse = refuse; p.w.saveSvc(); return p; };
  const a = go((k) => /photo/.test(k));
  ok('the message left on screen says the photo was not saved, in red', /PHOTO was not saved/.test(a.toast()) && a.toastIsRed(), a.toast());
  ok('it still says the entry was logged, and it was', /Logged/.test(a.toast()) && a.w.S.log.length === 1 && !a.w.S.log[0].photoId, a.toast());
  const b = go(null);
  ok('with room for it: the green message, and the photo is stored', /^\u2713 Logged/.test(b.toast()) && b.store.m.get('toro21200_photo_' + b.w.S.log[0].id) === PIC, b.toast());
});

item('A SAVE THAT FAILS: nothing is half logged, so pressing Save again does not log it twice', async () => {
  const S0 = { hours: 10, miles: 5, log: [{ id: 'old', type: 'mow', hrs: 9, title: 'Mow #1', miles: 2, date: '2026-06-01' }], purchases: [] };
  const forms = {
    saveMow: { 'mi-hrs': '11', 'mi-miles': '3', 'mi-note': 'n' }, saveHours: { 'mi-newhrs': '12' }, saveSvc: { 'mi-svc': 'oil', 'mi-svchrs': '12', 'mi-svcnote': 'n' },
    saveEditLog: { 'mi-edit-date': '2026-06-02', 'mi-edit-hrs': '8', 'mi-edit-title': 'T', 'mi-edit-note': 'n', 'mi-edit-miles': '4' },
    savePurchase: { 'mi-pur-name': 'Belt', 'mi-pur-cost': '9', 'mi-pur-date': '2026-06-02', 'mi-pur-note': '' } };
  for (const [fn, fields] of Object.entries(forms)) {
    const p = page({ fields, S: JSON.parse(JSON.stringify(S0)) }); let closed = 0, sent = 0;
    Object.assign(p.w, { RULES: [{ key: 'oil', name: 'Oil' }], pendingPhoto: null, closeModal: () => { closed++; }, renderInvestment() {}, pushMeterReading: () => { sent++; }, totalMowCount: () => p.w.S.log.length });
    const was = JSON.stringify(p.w.S);
    p.store.refuse = full; p.w[fn]('old');
    ok(fn + ': storage full, so nothing changed, the form stays open and it says NOT saved', JSON.stringify(p.w.S) === was && !closed && !sent && /NOT saved/.test(p.toast()) && p.toastIsRed(), [JSON.stringify(p.w.S), closed, sent, p.toast()]);
    p.store.refuse = null; p.w[fn]('old');
    const s = p.w.S, count = { saveMow: s.log.length === 2 && s.miles === 8, saveHours: s.hours === 12, saveSvc: s.log.length === 2, saveEditLog: s.miles === 7 && s.log.length === 1, savePurchase: s.purchases.length === 1 }[fn];
    ok(fn + ': the second try counts it once', count && closed === 1, [s, closed]);
  }
  const p = page({ fields: forms.saveSvc }); Object.assign(p.w, { RULES: [{ key: 'oil', name: 'Oil' }], closeModal() {}, pendingPhoto: PIC });
  p.store.refuse = (k) => k === 'toro21200' && [...p.store.m.keys()].some((x) => /photo/.test(x));
  p.w.saveSvc();
  ok('a photo that takes the last space: the entry is kept, the photo is not, and it says so', p.w.S.log.length === 1 && !p.w.S.log[0].photoId && ![...p.store.m.keys()].some((x) => /photo/.test(x)) && /PHOTO was not saved/.test(p.toast()), [p.w.S.log, [...p.store.m.keys()], p.toast()]);
});

item('HOUR METER: "saved on this device" only when it is', async () => {
  const go = async (refuse, fetch) => { const p = page(); p.store.refuse = refuse; p.w.fetch = fetch; p.w.pushMeterReading(16.5); await tick(); return p; };
  const a = await go(full, down);
  ok('storage full and no server: it says NOT saved', /16\.5 hrs is NOT saved/.test(a.toast()) && !/Saved on this device/.test(a.toast()) && a.toastIsRed(), a.toast());
  const b = await go(full, () => reply(503, { ok: false, error: 'no_kv' }));
  ok('the same when the server refuses', /16\.5 hrs is NOT saved/.test(b.toast()), b.toast());
  const c = await go(null, down);
  ok('storage fine, no server: saved on this device', /Saved on this device only \(offline\)/.test(c.toast()) && /meterPending/.test(c.store.m.get('toro21200')), c.toast());
  const d = await go(null, () => reply(200, { ok: true }));
  ok('server took it: every device shows it', /^\u2713 16\.5 hrs saved/.test(d.toast()), d.toast());
});

item('REFRESH BUTTONS: no tick before there is an answer', async () => {
  const p = page(), w = p.w, timers = []; w.setTimeout = (f, ms) => { timers.push([ms, f]); };
  const a = { onclick: 'loadForecast()' }, b = { innerHTML: 'Refresh Forecast', getAttribute: (k) => a[k], setAttribute: (k, v) => { a[k] = v; }, removeAttribute: (k) => { delete a[k]; } };
  w.hccRefreshFeedback({ target: { closest: () => b } }); timers.shift()[1]();
  ok('0.9 s after the tap it says it asked, not that it refreshed', /^Asked at \d/.test(words(b.innerHTML)) && !/10003|\u2713|Refreshed/.test(b.innerHTML), b.innerHTML);
  timers.shift()[1](); ok('then the button goes back to normal', b.innerHTML === 'Refresh Forecast' && !a['data-busy'], b.innerHTML);
});

item('SENSOR LOG: an error is not an empty log', async () => {
  const go = async (r) => { const p = page(); p.w.fetch = () => r; p.w.loadFullSensorLog(); await tick(); return p; };
  const a = await go(reply(503, { ok: false, error: 'kv' }));
  ok('an error reply says it could not load', /Could not load/.test(a.text('sensorLogStatus')) && !/No readings recorded/.test(a.text('sensorLogBody')), [a.text('sensorLogStatus'), a.text('sensorLogBody')]);
  ok('and the button works again', a.els.sensorLogLoadBtn.disabled === false, a.els.sensorLogLoadBtn.disabled);
  const b = await go(reply(200, { log: [] }));
  ok('a log that really is empty still says so', /^0 readings on record/.test(b.text('sensorLogStatus')) && /No readings recorded yet/.test(b.text('sensorLogBody')), b.text('sensorLogStatus'));
  const c = await go(reply(200, { log: [{ date: CLOCK, hours: 1.5 }] }));
  ok('and one reading is one reading', /^1 readings on record/.test(c.text('sensorLogStatus')) && /1\.5/.test(c.text('sensorLogBody')), c.text('sensorLogStatus'));
});

// mowerSync lives inside a closure, so it is lifted out by its text and given the few names it needs.
item('SYNC FROM SENSOR: a quiet box or an error is not "Sensor read"', async () => {
  const src = /\n  window\.mowerSync = function\(manual\)\{[\s\S]*?\n  \};\n/.exec(HTML)[0];
  const num = (o, k) => { for (const i of k) if (Number.isFinite(Number(o[i]))) return Number(o[i]); return null; };
  const go = async (r, S) => {
    const els = {}, out = { toast: '', bad: false, line: '' }, el = (i) => els[i] || (els[i] = { style: {}, classList: { toggle() {} } }), win = {};
    class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
    const have = { window: win, fetch: () => r, document: { getElementById: el }, setMsg: (m) => { out.line = m; }, nval: num, batteryStatus: () => ({ cls: '', msg: '', rel: '', health: null }),
      S: Object.assign({ hours: 15.5, sensorTrack: [] }, S), MOWER_ENDPOINT: 'x', MOWER_BASELINE: 5.9, save: () => true, renderAll() {}, escHtml: String, mowDistM: () => 0, pushMeterReading() {}, Date: Clock, stampWords: page().w.stampWords, ctrlHeaders: () => ({}), getCtrlToken: () => 'made-up', signedOutNote() {},
      toast: (m, k) => { out.toast = m; out.bad = k === 'bad' || /^\s*\u26a0/.test(m); } };
    new Function(...Object.keys(have), src)(...Object.values(have)); win.mowerSync(true); await tick(); return out;
  };
  const at = (min) => new Date(NOW - min * 60000).toISOString();
  const a = await go(reply(500, { ok: false, error: 'kv' }));
  ok('a server error: could not reach, no tick', /Could not reach/.test(a.toast) && a.bad, a);
  ok('and the line on the card says so too', /not reachable/.test(a.line), a.line);
  const b = await go(reply(200, { source: 'heartbeat', hours: 1, lastSync: at(8 * 1440) }));
  ok('box silent for 8 days: nothing new, and when it was last heard', /Nothing new from the sensor box \(last heard 8 days ago\)/.test(b.toast) && b.bad, b.toast);
  const c = await go(reply(200, { source: 'stub', hours: 0 }));
  ok('box never connected: nothing new, no invented date', /Nothing new from the sensor box$/.test(c.toast) && c.bad, c.toast);
  const d = await go(reply(200, { source: 'heartbeat', hours: 1, meter_hours: 16.2, lastSync: at(8 * 1440) }));
  ok('hours changed on the server but the box is silent: both are said', /Hours updated, but nothing new from the sensor box/.test(d.toast), d.toast);
  const e = await go(reply(200, { source: 'heartbeat', hours: 1, lastSync: at(4) }));
  ok('box heard 4 minutes ago: the green message is kept', e.toast === '\u2713 Sensor read \u2014 no change' && !e.bad, e.toast);
});

item('FORECAST: the clock on it is when the app checked', async () => {
  const p = page(); p.w.renderForecast = () => {}; p.w.fetch = () => reply(200, { days: [{}] }); p.w.loadForecast(); await tick();
  ok('it says Checked, not Updated', /Checked \d/.test(p.text('wxFcNote')) && !/Updated/.test(p.text('wxFcNote')), p.text('wxFcNote'));
});

item('ALEXA SKILLS: a tick Jeff sets himself is not "Active"', async () => {
  const p = page(); const cls = new Set(), b = p.w.document.getElementById('alexa-btn-ha'); b.classList = { contains: (c) => cls.has(c), add: (c) => cls.add(c) };
  p.w.alexaToggle('ha', 'x'); ok('after the tap', /Marked as set up/.test(b.textContent) && !/Active/.test(b.textContent), b.textContent);
  b.textContent = ''; p.w.alexaInitBadges(); ok('after a reload', /Marked as set up/.test(b.textContent), b.textContent);
  let html = ''; p.w.grdShow = (t, h) => { html = h; }; p.w.hiveShowVoice();
  ok('in the list: one marked, two still to mark', (html.match(/Marked as set up/g) || []).length === 1 && (html.match(/>Mark as set up</g) || []).length === 2 && !/Active/.test(words(html)), words(html).slice(0, 300));
  const q = page(), qb = q.w.document.getElementById('alexa-btn-ha'); q.store.refuse = full; qb.classList = { contains: () => false, add() { qb.on = true; } };
  try { q.w.alexaToggle('ha', 'x'); } catch (e) {}
  ok('storage full: the button does not change and a message says why', !qb.on && !qb.textContent && /Storage full/.test(q.toast()), [qb.textContent, q.toast()]);
});

item('LUX SIGN-IN: "Saved!" only when it is', async () => {
  const go = (refuse) => { const p = page({ fields: { luxEmailIn: 'a@example.com', luxPassIn: 'made-up' } }); p.store.refuse = refuse; p.asked = 0; p.w.acctRefreshStatus = () => {}; p.w.loadClimate = () => { p.asked++; }; p.w.saveLuxCreds(); return p; };
  const a = go(full); ok('storage full: it says the save failed and does not go on', /Save failed/.test(a.text('luxCredsMsg')) && !a.asked, a.text('luxCredsMsg'));
  const b = go(null); ok('stored: Saved, and it connects', /Saved!/.test(b.text('luxCredsMsg')) && b.asked === 1, b.text('luxCredsMsg'));
});

item('VEHICLE LOG: what was typed is not thrown away', async () => {
  const go = (refuse) => { const p = page({ fields: { 'vl-date': '2026-12-20', 'vl-item': 'Oil Change', 'vl-mi': '100', 'vl-cost': '5', 'vl-note': 'n' } }); p.store.refuse = refuse; p.closed = 0; p.w.grdClose = () => { p.closed++; }; p.w.vlogSave('merc'); return p; };
  const a = go(full);
  ok('storage full: the form stays open', a.closed === 0, a.closed);
  ok('and it says so, in red', /NOT saved.*What you typed is still here/.test(a.toast()) && a.toastIsRed(), a.toast());
  const b = go(null); ok('stored: the form closes and the entry is there', b.closed === 1 && /Oil Change/.test(b.store.m.get('hcc_vehicle_log')), [b.closed, b.store.m.get('hcc_vehicle_log')]);
});

(async () => {
  for (const [name, fn] of cases) { console.log('\n' + name); try { await fn(); } catch (e) { ok('ran to the end', false, e.message); } }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
