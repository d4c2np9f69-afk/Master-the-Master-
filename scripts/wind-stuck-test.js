#!/usr/bin/env node
// A WIND SENSOR THAT STOPPED TURNING IS NOT A CALM DAY (2026-12-23). The page's own functions in plain node, made-up data:
// what the WEATHER photo, the note under it and the burn card say when our station sends 0 mph.
//   node scripts/wind-stuck-test.js [folder holding another index.html]
const path = require('path');
const { readPage, openPage } = require('./lib/page-functions');
const code = readPage(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..'), ['var WIND_AIR', 'var STATION=']);
let fails = 0;
const must = (name, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '   got: ' + JSON.stringify(got))); if (!ok) fails++; };
const NOW = '2026-12-10T18:30:00Z', at = (h) => new Date(Date.parse('2026-12-10T18:00:00Z') - h * 3600000).toISOString();   // 12:30 PM Central, made up
const hours = (own) => own.map((max, i) => ({ start: at(own.length - 1 - i), max }));
const WINDY = [12, 9, 19, 14].map((mph, i) => ({ id: 'K' + i, mi: 12 + i, mph, gust: i ? null : 22 })), CALM = WINDY.map((x) => ({ ...x, mph: 3, gust: null }));

async function day({ air, own, down, kept, wind = 0, gust = 0 }) {
  const p = openPage(code, { clock: NOW }), w = p.w, store = kept ? { hcc_wind_stuck: kept } : {};
  w.localStorage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
  Object.assign(w, { ALERTS: [], ALERTS_OK: true, STATION: { station: 'OURS', windSpeed: wind, windGust: gust, humidity: 60, temp: 60, precipTotal: 0, obsTimeLocal: '2026-12-10 12:25:00' } });
  w.haStatsFetch = () => (down ? Promise.reject(new Error('down')) : Promise.resolve({ ok: true, json: async () => ({ statistics: hours(own) }) }));
  p.els.wxWindSpd = { innerHTML: wind ? wind + ' mph' : 'Calm' }; p.els.wxHeroGust = { innerHTML: gust ? gust + ' / 15 mph' : 'Calm / 15 mph' };
  w.windCheck(air); await new Promise((r) => setTimeout(r, 5));
  const plain = (e) => String((e || {}).innerHTML || '').replace(/<[^>]+>/g, '');
  return { speed: plain(p.els.wxWindSpd), gust: plain(p.els.wxHeroGust), note: (p.els.wxWindNote || {}).textContent, burn: plain(p.els.burnBody), kept: store.hcc_wind_stuck, zero: w.windZero().replace(/<[^>]+>/g, '') };
}
(async () => {
  let r = await day({ air: WINDY, own: [6, 11, 0.2, 0, 0, 0] });
  must('0 for four hours in a wind: the photo says Stuck, twice', r.speed === 'Stuck' && r.gust === 'Stuck / 15 mph' && r.zero === 'Stuck', r);
  must('the note says since when, and what blows around us', r.note === 'WIND SENSOR STUCK: it has hardly turned since 9 AM, the airports around us have 9 to 19 mph', r.note);
  must('the burn card does not call it calm', /Wind UNKNOWN.*hardly turns.*9 to 19 mph, gusts 22.*Do not treat as calm/.test(r.burn) && !/Wind calm/.test(r.burn), r.burn);
  r = await day({ air: WINDY, own: [6, 0.2, 0, 0, 0.2, 0.7], wind: 0.2, gust: 0.7 });   // the real hours of 12-23: stuck cups creep
  must('it creeps at 0.2 mph in a wind: Stuck, not a reading', r.speed === 'Stuck' && r.gust === 'Stuck / 15 mph' && /Wind UNKNOWN/.test(r.burn), r);
  r = await day({ air: WINDY.map((x) => ({ ...x, mph: 9, gust: null })), own: [6, 0, 0, 0, 0, 0] });
  must('a light wind with no gusts, our yard sheltered: not called stuck', r.speed === 'Calm' && !r.note, r);
  r = await day({ air: CALM, own: [6, 0, 0, 0, 0, 0] });
  must('0 on a day when nothing blows anywhere: calm, and the burn card says so', r.speed === 'Calm' && !r.note && /Wind calm/.test(r.burn), r);
  r = await day({ air: WINDY, own: [6, 0, 0, 0, 0, 7], wind: 7, gust: 9 });
  must('it turns: its own number, no note', r.speed === '7 mph' && !r.note && !/UNKNOWN/.test(r.burn), r);
  r = await day({ air: WINDY, own: [6, 5, 4, 3, 0, 0] });
  must('the wind has just dropped here: not called stuck, but the burn card does not promise calm', r.speed === 'Calm' && !r.note && /Wind UNKNOWN/.test(r.burn), r);
  r = await day({ air: CALM, own: [0, 0, 0, 0, 0, 0], kept: at(5) });
  must('a calm evening does not repair it', r.speed === 'Stuck' && /hardly turned since 7 AM$/.test(r.note) && /Wind UNKNOWN.*hardly turns, for hours now/.test(r.burn), r);
  r = await day({ air: CALM, own: [0, 0, 0, 0, 0, 4], kept: at(5), wind: 4 });
  must('the first real wind clears it', r.speed === '4 mph' && !r.note && !r.kept, r);
  r = await day({ air: WINDY, down: true });
  must('no history to look at: not called stuck, and the burn card still does not promise calm', r.speed === 'Calm' && !r.note && /Wind UNKNOWN/.test(r.burn), r);
  r = await day({ air: WINDY.slice(0, 2), own: [0, 0, 0, 0, 0, 0] });
  must('two airports are not enough to accuse it', r.speed === 'Calm' && !r.note, r);
  must('the history call asks the house for hourly maximums (without them the page can never say Stuck)', /types: \[[^\]]*'max'/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'functions/api/ha-stats.js'), 'utf8')));
  console.log(fails ? '\nwind-stuck-test: ' + fails + ' FAILED' : '\nwind-stuck-test: all pass'); process.exitCode = fails ? 1 : 0;
})();
