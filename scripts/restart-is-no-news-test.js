#!/usr/bin/env node
// "CLOSED 3d" WAS THE AGE OF THE LAST RESTART (2026-12-25). Home Assistant gives every entity a new "changed" time when it
// starts, so the door and smoke cards counted from there. A time is now said only for a change of the sensor's own.
// The People tile names the people, and asks for a login when there is none. All values here are made up. No browser.
const { readPage, openPage } = require('./lib/page-functions'), path = require('path');
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), code = readPage(DIR, ['var INV_SERVER', 'var MOWER_OUT_OF_SERVICE']);
let fails = 0; const ok = (n, good, got) => { if (!good) fails++; console.log((good ? '  PASS  ' : '  FAIL  ') + n + (good ? '' : '   got ' + JSON.stringify(got))); };
const NOW = Date.parse('2030-01-15T18:00:00Z'), ago = (min) => new Date(NOW - min * 60000).toISOString();
const door = (n, min, state) => ({ entity_id: 'binary_sensor.' + n + '_contact', state: state || 'off', attributes: { device_class: 'door', friendly_name: n.replace(/_/g, ' ') + ' door' }, last_changed: ago(min) });
const row = (html, n) => (html.split('<li>').find((l) => l.includes('>' + n)) || '').replace(/<[^>]+>/g, ' ');
function doors(list) { const { w, els } = openPage(code, { clock: new Date(NOW) }); w.document.getElementById('doorsCard'); w.renderDoorsCard(list); return els.doorsList.innerHTML; }
{
  const start = { entity_id: 'sun.sun', state: 'above_horizon', attributes: {}, last_changed: ago(2880) };
  let h = doors([start, door('north', 2879), door('south', 120), door('east', 5, 'on')]);
  ok('changed when Home Assistant started: closed, and no time beside it', /Closed/.test(row(h, 'north')) && !/\d+[mhd]\b/.test(row(h, 'north')), row(h, 'north'));
  ok('closed two hours ago by itself: 2h', /Closed\s+2h/.test(row(h, 'south')), row(h, 'south'));
  ok('opened five minutes ago: 5m', /OPEN\s+5m/.test(row(h, 'east')), row(h, 'east'));
  h = doors([start, door('north', 60), door('south', 60), door('east', 60), door('west', 60)]);
  ok('four sensors in the same second: a hub that came back, no time', !/\d+[mhd]\b/.test(h.replace(/<[^>]+>/g, ' ')), h);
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
