#!/usr/bin/env node
// One answer of the house for all cards: asked once, never kept when it failed, and never from before a change.
// The page's own functions in plain node; the house is made up and nothing leaves this computer.
//   node scripts/shared-answer-test.js [folder of another index.html]
'use strict';
const path = require('path'), { readPage, openPage } = require('./lib/page-functions');
const code = readPage(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), ['var _haShared', 'var STATES_TTL_MS', 'var HISTORY_TTL_MS', 'var CACHE_UTILITY_READS', 'var HA_NABU', 'var HA_BASE']);
process.exitCode = 1;   // until the last line is reached
let bad = 0; const is = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want))); };
const wait = () => new Promise((r) => setTimeout(r, 15));
function page(first) {   // first = the page was only just opened; else its first question is long answered
  const { w } = openPage(code, { clock: '2026-06-17T23:00:00Z' }), asked = [];
  Object.assign(w, { Response, MessageChannel, AbortSignal: { timeout: () => null }, getHaToken: () => 'made-up', houseRefused() {} });
  // every question waits until the test answers it
  w.fetch = (url, init) => new Promise((ok, no) => asked.push({ how: (init && init.method) || 'GET', say: (x, status) => ok(new Response(JSON.stringify(x), { status: status || 200 })), fail: () => no(new Error('no line')) }));
  const later = []; w.setTimeout = (f, ms) => { later.push([f, ms]); }; if (!first && w.haFirst) w.haFirst.done = true;
  const read = () => w.haFetch('/api/states').then((r) => (r.ok ? r.json() : 'HTTP ' + r.status), () => 'no answer');
  return { w, asked, read, later };
}
(async () => {
  let p = page(), a = p.read(), b = p.read(); p.asked[0].say('off');
  is('two cards, one question', [await a, await b, p.asked.length], ['off', 'off', 1]);
  p = page(); a = p.read(); p.asked[0].say('sorry', 502); await a; b = p.read(); if (p.asked[1]) p.asked[1].say('on');
  is('a failed answer is not kept', [await a, await b], ['HTTP 502', 'on']);
  p = page(); a = p.read(); p.asked[0].fail(); await a; b = p.read(); if (p.asked[1]) p.asked[1].say('on');
  is('nor is no answer', [await a, await b], ['no answer', 'on']);

  // a button is pressed; while that is on its way, the minute's reading goes out and sees the house from before it
  p = page(); const sent = p.w.haFetch('/api/services/made/up', { method: 'POST', body: '{}' }); a = p.read();
  p.asked[1].say('before'); await a; p.asked[0].say('done'); await sent; b = p.read(); if (p.asked[2]) p.asked[2].say('after');
  is('once a change is done, the house is asked again', [await b, p.asked.map((x) => x.how)], ['after', ['GET', 'GET', 'GET'].map((x, i) => (i ? x : 'POST'))]);
  p = page(); a = p.read(); p.asked[0].say('off'); await a; p.w.haFetch('/api/template', { method: 'POST', body: '{}' }); p.asked[1].say('x'); await wait(); b = p.read();
  is('a template only reads: the shared answer stays', [await b, p.asked.length], ['off', 2]);

  // the page was just opened and its first question fails: all cards wait for one more
  const next = async (p, x, status) => { await wait(); const t = p.later.shift(); if (t) t[0](); await wait(); const q = p.asked[p.asked.length - 1]; if (t) q.say(x, status); return t ? t[1] >= 2000 && t[1] <= 10000 : 'not asked again'; };
  p = page(1); a = p.read(); b = p.read(); p.asked[0].fail();
  is('the first question got no answer: asked again after a few seconds, for every card', [await next(p, 'on'), await a, await b, p.asked.length], [true, 'on', 'on', 2]);
  p = page(1); a = p.read(); p.asked[0].say('sorry', 502);
  is('the same when the server could not', [await next(p, 'on'), await a, p.asked.length], [true, 'on', 2]);
  p = page(1); a = p.read(); p.asked[0].fail(); await next(p, 'sorry', 502); const said = await a; b = p.read(); if (p.asked[2]) p.asked[2].fail();
  is('once, not in a loop', [said, await b, p.asked.length, p.later.length], ['HTTP 502', 'no answer', 3, 0]);
  p = page(1); a = p.read(); p.asked[0].say('no', 401);
  is('a refusal is an answer, not a bad line', [await a, p.asked.length, p.later.length], ['HTTP 401', 1, 0]);
  p = page(1); a = p.read(); p.asked[0].say('on'); await a; p.w.haStatesInvalidate(); b = p.read(); p.asked[1].fail();
  is('only the first question', [await b, p.later.length], ['no answer', 0]);
  p = page(1); let sentEarly; p.w.hccEarly = { at: Date.parse('2026-06-17T22:59:58Z'), key: 'made-up', ask: new Promise((ok, no) => { sentEarly = no; }) }; a = p.read(); sentEarly(new Error('no line'));
  is('the question the top of the page asked counts as the first', [await next(p, 'on'), await a, p.asked.length], [true, 'on', 1]);
  console.log(bad ? '\nshared-answer-test: ' + bad + ' FAILED' : '\nshared-answer-test: all pass'); process.exitCode = bad ? 1 : 0;
})();
