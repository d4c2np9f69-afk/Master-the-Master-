#!/usr/bin/env node
// #309 — read the 22:00 run of hcc_house_shutdown_10_pm and say, from HA's own trace, whether
// the Tuya cloud rejected the socket turn_off (action/3) and whether the #309 retry (action/9)
// cleaned it up. Read-only: trace/list + trace/get + /api/states. Sends no command.
// Usage (after 22:01 CT):  HCC_HA_TOKEN=... node scripts/read-309-trace.js [YYYY-MM-DD]
//   date defaults to today (local). Exit 0 = CLEAN / RECOVERED / REJECTED-NO-HARM, 1 = NOT RECOVERED, 2 = no run / unknown / error.
//   The verdict uses socket state AT RUN END (history), never the live state.
const HA = process.env.HCC_HA_BASE || 'http://192.168.1.66:8123';
const TOKEN = process.env.HCC_HA_TOKEN;
const ITEM = 'hcc_house_shutdown_10_pm';
const SOCKETS = ['switch.masterbath_cans', 'switch.bed_lamp_socket_1', 'switch.smart_socket_2_socket_1'];
const day = process.argv[2] || new Date().toLocaleDateString('en-CA');

function ws() {
  return new Promise((res, rej) => {
    const w = new WebSocket(HA.replace(/^http/, 'ws') + '/api/websocket');
    let id = 0; const pend = {};
    w.onmessage = (e) => {
      const d = JSON.parse(e.data);
      if (d.type === 'auth_required') w.send(JSON.stringify({ type: 'auth', access_token: TOKEN }));
      else if (d.type === 'auth_ok') res({ call: (m) => new Promise((ok) => { m.id = ++id; pend[id] = ok; w.send(JSON.stringify(m)); }), close: () => w.close() });
      else if (d.type === 'auth_invalid') rej(new Error('auth_invalid'));
      else if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    };
    w.onerror = (e) => rej(new Error('websocket error ' + (e.message || '')));
  });
}

// Times are printed in Central and labelled, whatever the machine's zone (12-12: a UTC stamp read as local).
const CT = (ms) => new Date(ms).toLocaleString('en-US', { timeZone: 'America/Chicago' }) + ' CT';

// PURE: trace + history-at-run-end -> verdict. Exported so scripts/read-309-trace-test.js can feed it
// mocked data and exercise every branch, including NOT RECOVERED, which no real night has produced yet.
function analyse(t, hist) {
  const errs = [];
  for (const [path, steps] of Object.entries((t && t.trace) || {})) for (const s of steps) if (s.error) errs.push(`${path}: ${s.error}`);
  const retry = Object.keys((t && t.trace) || {}).filter((p) => /^action\/9/.test(p));
  const iters = (t && t.trace && t.trace['action/9/repeat/sequence/0'] || []).length;
  const atEnd = SOCKETS.map((id) => { const a = (hist || []).find((x) => x[0] && x[0].entity_id === id); return [id, a ? a[0].state : '(no history)']; });
  const known = atEnd.every(([, s]) => s === 'on' || s === 'off');
  const stillOn = atEnd.filter(([, s]) => s === 'on').length;
  const verdict = !errs.length ? 'CLEAN - no rejection that night (retry not exercised)'
    : !known ? 'UNKNOWN - rejection seen, but socket history at run end is missing (recorder purge?)'
    : stillOn === 0 && retry.length ? `RECOVERED - rejection seen, retry ran (${iters} re-send), all sockets off at run end`
    : stillOn === 0 ? 'REJECTED, NO HARM - rejection seen, retry step not present in that run, but all sockets were off at run end'
    : `NOT RECOVERED - ${stillOn} socket(s) still on at run end`;
  const exit = /^NOT/.test(verdict) ? 1 : /^UNKNOWN/.test(verdict) ? 2 : 0;
  return { errs, retry, iters, atEnd, verdict, exit };
}
module.exports = { analyse, SOCKETS };
if (require.main !== module) return;
if (!TOKEN) { console.error('set HCC_HA_TOKEN'); process.exit(2); }

(async () => {
  const c = await ws();
  const list = (await c.call({ type: 'trace/list', domain: 'automation', item_id: ITEM })).result || [];
  const runs = list.filter((r) => new Date(r.timestamp.start).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }) === day)
    .sort((a, b) => a.timestamp.start.localeCompare(b.timestamp.start));
  if (!runs.length) { console.log(`NO RUN of ${ITEM} on ${day} (traces held: ${list.length}). Run after 22:01.`); c.close(); process.exitCode = 2; return; }
  const r = runs[runs.length - 1];
  const t = (await c.call({ type: 'trace/get', domain: 'automation', item_id: ITEM, run_id: r.run_id })).result;
  c.close();
  console.log(`run ${r.run_id}  start ${CT(r.timestamp.start)}  state=${t.state} exec=${t.script_execution}${t.error ? ' error=' + t.error : ''}`);
  // 2026-12-12: the verdict used to come from /api/states, i.e. the sockets NOW - so for any past
  // night it said "NOT RECOVERED" whenever a lamp happened to be on the next morning (12-10 did,
  // at 10:30 AM 12-12). The verdict now uses each socket's state AT THE END OF THE RUN, from
  // /api/history; the live state is still printed, labelled as such, and never feeds the verdict.
  const H = { headers: { Authorization: 'Bearer ' + TOKEN } };
  const endIso = new Date(new Date(t.timestamp.finish || r.timestamp.finish || r.timestamp.start).getTime() + 1000).toISOString();
  const hist = await (await fetch(HA + '/api/history/period/' + encodeURIComponent(endIso) + '?end_time=' +
    encodeURIComponent(new Date(Date.parse(endIso) + 1000).toISOString()) + '&filter_entity_id=' + SOCKETS.join(',') +
    '&minimal_response&no_attributes', H)).json();
  const a = analyse(t, hist);
  console.log('step errors: ' + (a.errs.length ? '\n  ' + a.errs.join('\n  ') : 'none'));
  console.log(`retry step reached: ${a.retry.length ? 'yes' : 'NO'}; re-sends: ${a.iters}`);
  console.log(`socket state AT RUN END (${CT(endIso)}, from history):`);
  a.atEnd.forEach(([id, s]) => console.log(`  ${id} = ${s}`));
  const st = await (await fetch(HA + '/api/states', H)).json();
  console.log('CURRENT state (now - NOT used for the verdict):');
  SOCKETS.forEach((id) => console.log(`  ${id} = ${(st.find((x) => x.entity_id === id) || {}).state}`));
  console.log('VERDICT: ' + a.verdict);
  process.exitCode = a.exit;
})().catch((e) => { console.error(e.message); process.exitCode = 2; });
