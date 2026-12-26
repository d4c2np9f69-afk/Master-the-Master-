#!/usr/bin/env node
// garage-fan-test.js - the garage fan and ionizer (Jeff 2026-12-26): 10, 15 and 30 minutes, or on without an end.
// The page never says "on" for a plug that is off or silent, and the end is set before the plug goes on.
// No house is asked and nothing is switched. Usage: node scripts/garage-fan-test.js [--root <dir>]
'use strict';
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const at = process.argv.indexOf('--root'), ROOT = path.resolve(at > 0 ? process.argv[at + 1] : path.join(__dirname, '..'));
let bad = 0; const check = (name, ok, got) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : '  -> ' + JSON.stringify(got))); };
const NOW = Date.parse('2026-06-17T17:00:00Z'), { w } = openPage(readPage(ROOT, ['var GFAN']), { clock: '2026-06-17T17:00:00Z' });
const plug = (state) => ({ entity_id: w.GFAN, state, attributes: {} }), timer = (state, left, duration) => ({ entity_id: w.GFAN_T, state, attributes: left === undefined ? { duration: '0:10:00' } : { duration, finishes_at: new Date(NOW + left * 1000).toISOString() } });
const say = (sw, tm) => w.gfanSay(sw, tm, NOW);
let q = say(plug('off'), timer('idle')); check('off is off', q[0] === 'Off' && q[2] === null && !q[3], q);
q = say(plug('on'), timer('idle')); check('on without a timer: on until somebody turns it off', q[0] === 'On' && q[1] === 'until you turn it off' && q[2] === 0 && q[3], q);
q = say(plug('on'), timer('active', 522, '0:10:00')); check('the minutes left, when it goes off, and its button lit', q[0] === '8:42' && q[1] === 'left, off at 12:08 PM' && q[2] === 10, q);
q = say(plug('on'), timer('active', 1800, '0:30:00')); check('30 minutes', q[0] === '30:00' && q[2] === 30, q);
q = say(plug('off'), timer('active', 522, '0:10:00')); check('a timer alone does not make it "on"', q[0] === 'Off' && !q[3], q);
q = say(plug('on'), timer('active', -2, '0:10:00')); check('at the end it does not count below zero', q[1] === 'turning off now', q);
q = say(plug('unavailable'), timer('active', 522, '0:10:00')); check('a silent plug is not on and not off', q[0] === 'Not answering' && !q[3], q);

// "The garage fan/ionizer timer is not showing up" (Jeff, 2026-12-26): in STUDIO it was a plain switch without minutes, on a phone it was behind a row.
const html = require('fs').readFileSync(path.join(ROOT, 'index.html'), 'utf8'), place = (s) => html.indexOf(s), top = place('id="gfanTop" data-gfan'), stu = place('id="studioFan" data-gfan');
check('on the phone page itself, above the 3D house, not tucked away', top > 0 && top < place('class="h3-card"') && !/class="[^"]*tuck[^"]*" id="gfanTop"/.test(html), top);
check('in STUDIO, above the bench plugs, and not a second time as a plain switch', stu > place('id="section-studio"') && stu < place('id="studioPowerCard"') && html.includes('|| id === GFAN) return false'), stu);
check('one set of buttons in the script, none written into the page', html.split('gfan-off"').length === 2 && !/<button[^>]*onclick="gfanRun\(\d+\)"/.test(html), 0);

(async () => {
  w.setTimeout = (f) => { Promise.resolve().then(f); }; w.gfanTick = () => {}; w.loadGarage = () => {}; w.haStatesInvalidate = () => {}; w.document.hidden = false;
  const run = async (min, fails) => { const sent = []; w.gfanDraw.sw = plug('off'); w.haSend = (p, d) => { sent.push(p.replace('/api/services/', '') + (d.duration ? ' ' + d.duration : '') + ' ' + d.entity_id); return Promise.resolve(p.indexOf(fails) < 0 || !fails); }; await w.gfanRun(min); return sent; };
  for (const m of [10, 15, 30]) { const s = await run(m); check(m + ' minutes: first its end, then on', s.join('|') === `timer/start 00:${m}:00 timer.garage_fan|switch/turn_on ${w.GFAN}`, s); }
  let s = await run(0); check('no end: an old timer is cleared, then on', s.join('|') === 'timer/cancel timer.garage_fan|switch/turn_on ' + w.GFAN, s);
  s = await run(-1); check('off is one word to the plug', s.join('|') === 'switch/turn_off ' + w.GFAN, s);
  s = await run(15, 'timer/'); check('the house did not take the time: the plug stays off', s.length === 1, s);
  s = await Promise.all([run(10), Promise.resolve().then(() => w.gfanRun(10))]); check('pressed twice is once', s[0].length === 2, s[0]);
  console.log('\n' + (bad ? bad + ' FAILED' : 'all good')); process.exitCode = bad ? 1 : 0;
})();
