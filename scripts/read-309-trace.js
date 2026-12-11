#!/usr/bin/env node
// #309 — read the 22:00 run of hcc_house_shutdown_10_pm and say, from HA's own trace, whether
// the Tuya cloud rejected the socket turn_off (action/3) and whether the #309 retry (action/9)
// cleaned it up. Read-only: trace/list + trace/get + /api/states. Sends no command.
// Usage (after 22:01 CT):  HCC_HA_TOKEN=... node scripts/read-309-trace.js [YYYY-MM-DD]
//   date defaults to today (local). Exit 0 = CLEAN or RECOVERED, 1 = NOT RECOVERED, 2 = no run / error.
const HA = process.env.HCC_HA_BASE || 'http://192.168.1.66:8123';
const TOKEN = process.env.HCC_HA_TOKEN;
if (!TOKEN) { console.error('set HCC_HA_TOKEN'); process.exit(2); }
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

(async () => {
  const c = await ws();
  const list = (await c.call({ type: 'trace/list', domain: 'automation', item_id: ITEM })).result || [];
  const runs = list.filter((r) => new Date(r.timestamp.start).toLocaleDateString('en-CA') === day)
    .sort((a, b) => a.timestamp.start.localeCompare(b.timestamp.start));
  if (!runs.length) { console.log(`NO RUN of ${ITEM} on ${day} (traces held: ${list.length}). Run after 22:01.`); c.close(); process.exitCode = 2; return; }
  const r = runs[runs.length - 1];
  const t = (await c.call({ type: 'trace/get', domain: 'automation', item_id: ITEM, run_id: r.run_id })).result;
  c.close();
  console.log(`run ${r.run_id}  start ${new Date(r.timestamp.start).toLocaleString()}  state=${t.state} exec=${t.script_execution}${t.error ? ' error=' + t.error : ''}`);
  const errs = [];
  for (const [path, steps] of Object.entries(t.trace || {})) for (const s of steps) if (s.error) errs.push(`${path}: ${s.error}`);
  console.log('step errors: ' + (errs.length ? '\n  ' + errs.join('\n  ') : 'none'));
  const rejected = errs.some((e) => /^action\/3/.test(e));
  const retry = Object.keys(t.trace || {}).filter((p) => /^action\/9/.test(p));
  const iters = retry.filter((p) => /^action\/9\/repeat\/sequence\/0$/.test(p)).length ? (t.trace['action/9/repeat/sequence/0'] || []).length : 0;
  console.log(`retry step reached: ${retry.length ? 'yes' : 'NO'}; re-sends: ${iters}`);
  const st = await (await fetch(HA + '/api/states', { headers: { Authorization: 'Bearer ' + TOKEN } })).json();
  const on = SOCKETS.map((id) => [id, (st.find((x) => x.entity_id === id) || {}).state]);
  on.forEach(([id, s]) => console.log(`  now ${id} = ${s}`));
  const stillOn = on.filter(([, s]) => s === 'on').length;
  const verdict = !rejected && !errs.length ? 'CLEAN - no rejection tonight (retry not exercised)'
    : stillOn === 0 && retry.length ? `RECOVERED - rejection seen, retry ran (${iters} re-send), all sockets off`
    : 'NOT RECOVERED - a socket is still on or the retry never ran';
  console.log('VERDICT: ' + verdict);
  process.exitCode = /^NOT/.test(verdict) ? 1 : 0;
})().catch((e) => { console.error(e.message); process.exitCode = 2; });
