#!/usr/bin/env node
// Gate for scripts/read-309-trace.js (2026-12-12). Feeds analyse() mocked HA traces + history so EVERY
// verdict branch runs, including NOT RECOVERED, which no real night has produced. The 12-10 case is
// the real shape that used to print a false "NOT RECOVERED" (lamps on the next morning).
'use strict';
const { analyse, SOCKETS } = require('./read-309-trace.js');
let fails = 0;
const must = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };
const hist = (states) => SOCKETS.map((id, i) => [{ entity_id: id, state: states[i] }]);
const REJ = { 'action/3': [{ error: 'The Tuya cloud rejected the command because the request signature is invalid' }] };
const RETRY = (n) => ({ 'action/9': [{}], 'action/9/repeat/sequence/0': Array(n).fill({}) });

let a = analyse({ trace: { 'action/3': [{}], ...RETRY(0) } }, hist(['off', 'off', 'off']));
must('no step error -> CLEAN, exit 0', /^CLEAN/.test(a.verdict) && a.exit === 0, a);
a = analyse({ trace: { 'action/3': [{}] } }, hist(['on', 'on', 'on']));
must('no step error but lamps on at run end -> still CLEAN (nothing was rejected)', /^CLEAN/.test(a.verdict), a);
a = analyse({ trace: { ...REJ } }, hist(['off', 'off', 'off']));
must('12-10 shape: rejected, no retry step, all off at run end -> REJECTED, NO HARM, exit 0', /^REJECTED, NO HARM/.test(a.verdict) && a.exit === 0, a);
a = analyse({ trace: { ...REJ, ...RETRY(2) } }, hist(['off', 'off', 'off']));
must('rejected, retry re-sent twice, all off -> RECOVERED (2 re-send), exit 0', /^RECOVERED .*2 re-send/.test(a.verdict) && a.exit === 0, a);
a = analyse({ trace: { ...REJ, ...RETRY(3) } }, hist(['off', 'on', 'off']));
must('rejected, retry ran out, bed lamp still ON at run end -> NOT RECOVERED, exit 1', /^NOT RECOVERED - 1 socket/.test(a.verdict) && a.exit === 1, a);
a = analyse({ trace: { ...REJ } }, hist(['on', 'on', 'off']));
must('rejected, no retry, 2 on at run end -> NOT RECOVERED, exit 1', /^NOT RECOVERED - 2 socket/.test(a.verdict) && a.exit === 1, a);
a = analyse({ trace: { ...REJ, ...RETRY(1) } }, []);
must('rejected, history purged -> UNKNOWN, exit 2 (never a guessed verdict)', /^UNKNOWN/.test(a.verdict) && a.exit === 2, a);
console.log(fails ? `\n${fails} CHECK(S) FAILED` : '\nALL read-309-trace CHECKS PASS');
process.exit(fails ? 1 : 0);
