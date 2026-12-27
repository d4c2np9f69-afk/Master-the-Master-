#!/usr/bin/env node
// "CLOSED 3d" WAS THE AGE OF THE LAST RESTART (2026-12-25). Home Assistant gives every entity a new "changed" time when it
// starts, so the door and smoke cards counted from there. A time is now said only for a change of the sensor's own.
// 27 Dec 2026: one sensor that came back alone still got the time of its return. The times come from the recorder now, all of
// a card in one request, and the answer goes into the time only: it never writes a state.
// The People tile names the people, and asks for a login when there is none. All values here are made up. No browser.
const { readPage, openPage } = require('./lib/page-functions'), path = require('path');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), code = readPage(DIR, ['var INV_SERVER', 'var MOWER_OUT_OF_SERVICE']);
let fails = 0; const ok = (n, good, got) => { if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got))); };
const NOW = Date.parse('2030-01-15T18:00:00Z'), ago = (min) => new Date(NOW - min * 60000).toISOString();
const door = (n, min, state) => ({ entity_id: 'binary_sensor.' + n + '_contact', state: state || 'off', attributes: { device_class: 'door', friendly_name: n.replace(/_/g, ' ') + ' door' }, last_changed: ago(min) });
const alarm = (n, cls, min, state) => ({ entity_id: 'binary_sensor.' + n, state: state || 'off', attributes: { device_class: cls }, last_changed: ago(min) });
// A card drawn with this list, and the recorder's answer: { entity: [[minutes ago, state], …] }. What stands in the rows afterwards, and what was asked.
async function card(fn, listId, list, past, o = {}) {
  const { w, els } = openPage(code, { clock: new Date(NOW) }), asked = [], box = w.document.getElementById(listId), times = {}; w.document.getElementById(listId.replace('List', 'Card'));
  Object.defineProperty(box, 'innerHTML', { get() { return this.h || ''; }, set(h) { this.h = h; for (const k in times) delete times[k]; } });
  box.querySelector = (s) => { const id = (/data-since="([^"]+)"/.exec(s) || [])[1]; return box.innerHTML.includes('data-since="' + id + '"') ? times[id] = times[id] || { textContent: '' } : null; };
  box.getClientRects = () => o.hidden ? [] : [1];
  w.AbortSignal = { timeout() {} };
  w.haFetch = (u) => { asked.push(u); if (o.fails) return Promise.reject(new Error('no answer')); const ids = decodeURIComponent((/filter_entity_id=([^&]+)/.exec(u) || [])[1]).split(',');
    return Promise.resolve({ ok: true, json: async () => ids.filter((id) => past[id]).map((id) => past[id].map(([min, state], i) => i ? { state, last_changed: ago(min) } : { entity_id: id, state, last_changed: ago(min) })) }); };
  const wait = () => new Promise((d) => setTimeout(d, 5)), read = () => box.innerHTML.split('<li>').slice(1).map((l) => (l + ' ' + ((times[(/data-since="([^"]+)"/.exec(l) || [])[1]] || {}).textContent || '')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  w[fn](list); await wait(); const first = read(); for (const next of o.then || []) { w[fn](next); await wait(); }
  return { rows: read(), first, asked, row: (n) => read().find((r) => r.startsWith(n)) || '' };
}
const TIME = /\b(\d+[mhd]|just now)\b/, W = 14400;   // W: ten days ago, where the recorder's answer begins
(async () => {
{
  const id = (n) => 'binary_sensor.' + n + '_contact';
  const start = { entity_id: 'sun.sun', state: 'above_horizon', attributes: {}, last_changed: ago(2880) };
  const list = [start, door('north', 2879), door('south', 120), door('east', 5, 'on'), door('west', 30), door('attic', 40), door('cellar', 50, 'unavailable')];
  const past = {
    [id('north')]: [[W, 'off'], [2885, 'unavailable'], [2879, 'off']],                                   // came back with Home Assistant
    [id('south')]: [[W, 'off'], [300, 'on'], [120, 'off']],                                              // closed by itself
    [id('east')]: [[W, 'off'], [5, 'on']],                                                               // opened by itself
    [id('west')]: [[W, 'off'], [35, 'unavailable'], [30, 'off']],                                        // came back alone
    [id('attic')]: [[W, 'off'], [4400, 'on'], [4320, 'off'], [45, 'unavailable'], [40, 'off']],          // closed 3 days ago, came back alone since
  };
  let c = await card('renderDoorsCard', 'doorsList', list, past);
  ok('changed when Home Assistant started: closed, and no time beside it', /Closed$/.test(c.row('north')), c.row('north'));
  ok('closed two hours ago by itself: 2h', /Closed 2h$/.test(c.row('south')), c.row('south'));
  ok('opened five minutes ago: 5m', /OPEN 5m$/.test(c.row('east')), c.row('east'));
  ok('one sensor that came back alone: closed, and no time beside it', /Closed$/.test(c.row('west')), c.row('west'));
  ok('closed three days ago, and back alone since: 3d', /Closed 3d$/.test(c.row('attic')), c.row('attic'));
  ok('one that does not answer: no data, no time', /NO DATA$/.test(c.row('cellar')), c.row('cellar'));
  ok('one request for all the doors', c.asked.length === 1, c.asked.length);
  c = await card('renderDoorsCard', 'doorsList', list, past, { then: [list, list] });
  ok('drawn again and again: still one request, and the times stay', c.asked.length === 1 && /OPEN 5m$/.test(c.row('east')) && /3d$/.test(c.row('attic')), [c.asked.length, c.rows]);
  c = await card('renderDoorsCard', 'doorsList', list, past, { hidden: true });
  ok('a card that is not on screen asks nothing and says no time', !c.asked.length && !c.rows.some((r) => TIME.test(r)), [c.asked.length, c.rows]);
  c = await card('renderDoorsCard', 'doorsList', list, past, { fails: true });
  ok('no answer from the recorder: the states, no time', /OPEN$/.test(c.row('east')) && /Closed$/.test(c.row('south')), c.rows);
  c = await card('renderDoorsCard', 'doorsList', [start, door('north', 60), door('south', 60), door('east', 60), door('west', 60)], Object.fromEntries(['north', 'south', 'east', 'west'].map((n) => [id(n), [[W, 'off'], [65, 'unavailable'], [60, 'off']]])));
  ok('four sensors in the same second: a hub that came back, no time', c.rows.length === 4 && !c.rows.some((r) => TIME.test(r)), c.rows);
}
{
  const S = 'binary_sensor.hall_smoke_alarm', C = 'binary_sensor.hall_co_alarm';
  const past = { [S]: [[W, 'off'], [95, 'unavailable'], [90, 'off']], [C]: [[W, 'off'], [2900, 'on'], [2880, 'off']] };
  const clear = [alarm('hall_smoke_alarm', 'smoke', 90), alarm('hall_co_alarm', 'carbon_monoxide', 2880), alarm('hall_online', 'connectivity', 9000, 'on')];
  let c = await card('renderSmokeCard', 'smokeList', clear, past);
  ok('a smoke alarm that came back alone: Clear, and no time beside it', /^Smoke .*Clear$/.test(c.row('Smoke')), c.rows);
  ok('a CO alarm that went off two days ago: Clear 2d, both in one request', /Clear 2d$/.test(c.row('Carbon')) && c.asked.length === 1, [c.rows, c.asked.length]);
  const fire = [alarm('hall_smoke_alarm', 'smoke', 0, 'on')].concat(clear.slice(1));
  for (const o of [{}, { hidden: true }, { fails: true }]) {
    c = await card('renderSmokeCard', 'smokeList', fire, { [S]: [[W, 'off'], [0, 'on']], [C]: past[C] }, o);
    ok('smoke now: SMOKE ALARM stands there at once, first in the list' + (o.hidden ? ', not on screen' : o.fails ? ', no answer from the recorder' : ''), /SMOKE ALARM/.test(c.first[0]) && /SMOKE ALARM/.test(c.rows[0]), c.rows);
  }
}
{
  const { w } = openPage(code, { clock: new Date(NOW) }); let shown = '', asked = ''; w.grdShow = (t, h) => { shown = h; }; w.famAsk = (t, h) => { asked = h; };
  const go = (token, states) => { shown = asked = ''; w.getHaToken = () => token; w._grdStates = w.window._grdStates = states; if (w.peopleShow) w.peopleShow(); };
  const P = (n, state) => ({ entity_id: 'person.' + n.toLowerCase(), state, attributes: { friendly_name: n } });
  go('', [P('Example', 'home')]); ok('no login: it asks for one and names nobody', /Log in/.test(asked) && shown === '', [asked, shown]);
  go('x', [P('Example', 'home'), P('Sample', 'unknown'), P('Other', 'not_home')]); const t = shown.replace(/<[^>]+>/g, ' ');
  ok('logged in: each by name, and one that does not report is not called away', /Example\s+Home/.test(t) && /Sample\s+Not reporting/.test(t) && /Other\s+Away/.test(t), t);
}
console.log('\nrestart-is-no-news-test.js: ' + (fails ? fails + ' problem(s)' : 'clean') + '.'); process.exit(fails ? 1 : 0);
})();
