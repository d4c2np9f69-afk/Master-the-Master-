#!/usr/bin/env node
// SAVED ON THE DAY IT HAPPENED (2026-12-22). Five places in the app took "today" from toISOString(), which
// is the UTC day, so a mow, a service or a purchase logged after 6 PM Central was dated tomorrow. Two more
// counted 24-hour blocks and called it days, so a smoke-alarm test from last evening read "Tested today" the
// next morning, and one read a typed 2026-12-22 as UTC midnight and lost a real mow from two days earlier.
//
// Runs the page's OWN functions (no browser, no network) with the clock set to 7:30 PM and 11:30 AM Central.
//   node scripts/local-day-test.js [folder holding another index.html]
process.env.TZ = 'America/Chicago';
const fs = require('fs'), path = require('path');
const { readPage, openPage } = require('./lib/page-functions');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..');
const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').replace(/\r/g, '');

let fails = 0, ran = 0;
const ok = (name, got, want) => {
  const good = JSON.stringify(got) === JSON.stringify(want);
  ran++; if (!good) fails++;
  console.log((good ? '  PASS  ' : '  FAIL  ') + name + (good ? '' : '   got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)));
};
const EVE = '2026-12-22T19:30:00', AM = '2026-12-22T11:30:00', TODAY = '2026-12-22';
if (new Date(EVE).toISOString().slice(0, 10) !== '2026-12-23') { console.log('FAIL this machine did not take the Central time zone, so nothing here would mean anything'); process.exit(1); }

const code = readPage(DIR, ['var RESTORATION', 'var VLOG', 'var RULES', 'var CLOCK_IDS']);
function page(clock, fields) {
  const { w, els } = openPage(code, { clock, fields }), out = {};
  Object.assign(w, { renderAll() {}, renderInvestment() {}, pushMeterReading() {}, pendingPhoto: null,
    downloadBackup: (j, f) => { out.file = f; }, grdShow: (title, h) => { out.html = h; } });
  return { w, els, out };
}
const dateIn = (h) => (/type="date" value="([^"]*)"/.exec(h) || [])[1];

for (const [when, clock] of [['7:30 PM', EVE], ['11:30 AM', AM]]) {
  let p = page(clock, { 'mi-hrs': '11.2', 'mi-note': 'Full yard' });
  p.w.saveMow(); ok(when + ': a mow is saved on today\'s date', p.w.S.log[0].date, TODAY);
  p = page(clock, { 'mi-svc': 'custom', 'mi-customtitle': 'Washed the deck' });
  p.w.saveSvc(); ok(when + ': a service is saved on today\'s date', p.w.S.log[0].date, TODAY);
  p = page(clock, { 'mi-pur-name': 'Oil', 'mi-pur-cost': '9' });
  p.w.savePurchase(); ok(when + ': a purchase with no date typed is saved on today\'s date', p.w.S.purchases[0].date, TODAY);
  p = page(clock, { 'mi-pur-name': 'Oil', 'mi-pur-cost': '9', 'mi-pur-date': '2026-11-02' });
  p.w.savePurchase(); ok(when + ': a purchase keeps the date that was typed', p.w.S.purchases[0].date, '2026-11-02');
  p = page(clock);
  p.w.showModal('purchase'); ok(when + ': the purchase window opens on today\'s date', dateIn(p.els.modalContent.innerHTML), TODAY);
  p = page(clock);
  p.w.exportData(); ok(when + ': the backup file is named for today', p.out.file, 'toro21200-backup-' + TODAY + '.json');
  for (const k of Object.keys(p.w.VLOG)) { p.w.vlogOpen(k); ok(when + ': the vehicle log (' + k + ') opens on today\'s date', dateIn(p.out.html), TODAY); }
}

// a smoke-alarm test: days are calendar days, and the state is Home Assistant's local "YYYY-MM-DD HH:MM:SS"
const smoke = (clock, tested) => {
  const p = page(clock);
  p.w.renderSmokeCard([{ entity_id: 'binary_sensor.hall_smoke_alarm', state: 'off', attributes: { device_class: 'smoke' } },
    { entity_id: 'input_datetime.smoke_detector_last_test', state: tested, attributes: {} }]);
  return (/Monthly test<\/span><span class="sv"><span class="[^"]*">([^<]*)</.exec(p.els.smokeDetail.innerHTML) || [])[1];
};
ok('smoke alarm tested last evening, read this morning', smoke(AM, '2026-12-21 19:00:00'), 'Done 1 day ago');
ok('smoke alarm tested this morning, read this evening', smoke(EVE, '2026-12-22 08:00:00'), 'Done today');
ok('smoke alarm tested the day before the clocks went back', smoke('2026-11-01T23:30:00', '2026-10-31 08:00:00'), 'Done 1 day ago');
ok('smoke alarm tested the day before the clocks went forward', smoke('2026-03-08T08:00:00', '2026-03-07 09:00:00'), 'Done 1 day ago');
ok('smoke alarm 30 days on is due', smoke(AM, '2026-11-22 09:00:00'), 'Test is due &middot; last done 30 days ago');
// the alarm checks in about once a day, so the row says whether that is on time
const checkIn = (hours, online) => {
  const p = page(AM), S = (id, state, c) => ({ entity_id: id, state, attributes: c ? { device_class: c } : {} });
  p.w.renderSmokeCard([S('binary_sensor.hall_smoke_alarm', 'off', 'smoke'), S('binary_sensor.hall_online', online, 'connectivity'),
    S('sensor.hall_last_seen', new Date(new Date(AM).getTime() - hours * 3600000).toISOString())]);
  return (/Daily check-in<\/span><span class="sv"><span class="([^"]*)">([^<]*)</.exec(p.els.smokeDetail.innerHTML) || []).slice(1).join(' ');
};
ok('smoke alarm heard 20 hours ago is on time', checkIn(20, 'on'), 's-ok 20 h ago, on time');
ok('smoke alarm heard 30 hours ago is late', checkIn(30, 'on'), 's-warn 30 h ago, late');
ok('smoke alarm that is offline is never called on time', checkIn(20, 'off'), 's-ok 20 h ago');

// a typed mow covers the box's own record of the same mow, and nothing older
const mows = (typed, box) => {
  const p = page(EVE), none = p.w.totalMowCount();
  p.w.S.log = typed.map((date) => ({ type: 'mow', date })); p.w.S.sensorMowHist = box.map((date) => ({ date: new Date(date).toISOString(), run: 1.2 }));
  return p.w.totalMowCount() - none;
};
ok('typed 12-22 and a box mow that evening are one mow', mows(['2026-12-22'], ['2026-12-22T18:40:00']), 1);
ok('typed 12-22 and a box mow on the afternoon of 12-20 are two mows', mows(['2026-12-22'], ['2026-12-20T15:00:00']), 2);
ok('an entry already saved a day ahead still covers its own box mow', mows(['2026-12-23'], ['2026-12-22T18:40:00']), 1);

// the clock card runs loadClock() itself: the automation runs every 15 minutes, but with the quarters off :15 and :45 are silent
const chime = async (utc, quarters) => {
  const { w, els } = page(AM), st = { 'input_boolean.grandfather_clock': 'on', 'input_boolean.grandfather_clock_quarter_chimes': quarters };
  Object.assign(w, { getHaToken: () => 'x', clockRenderSwitches() {}, hccNoData: () => false, hccLiveBadge() {}, AbortSignal,
    haFetch: async (u) => { const id = u.split('/').pop(); return { ok: true, json: async () => ({ entity_id: id, state: st[id] || 'on', attributes: { last_triggered: utc } }) }; } });
  w.loadClock(); await new Promise((r) => setTimeout(r, 20));
  return (/last chime ([\d:]+)/.exec(els.clockBanner.innerHTML) || [])[1];
};
(async () => {
ok('quarters off, 9:45 run: the last chime was 9:30', await chime('2026-12-22T15:45:00.2Z', 'off'), '9:30');
ok('quarters off, 9:15 run: the last chime was 9:00', await chime('2026-12-22T15:15:00.2Z', 'off'), '9:00');
ok('quarters off, 9:30 run: the last chime was 9:30', await chime('2026-12-22T15:30:00.2Z', 'off'), '9:30');
ok('quarters on, 9:45 run: the last chime was 9:45', await chime('2026-12-22T15:45:00.2Z', 'on'), '9:45');

// the pattern itself must not come back anywhere in the page
ok('nothing in the page cuts a day out of a UTC time', (html.match(/toISOString\(\)\s*\.\s*(slice|substr|substring|split)\(/g) || []).length, 0);

console.log(fails ? '\nFAIL ' + fails + ' of ' + ran : '\nPASS all ' + ran);
process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
