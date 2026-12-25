#!/usr/bin/env node
// weather-station-check-test.js - does windows-scripts/Check-WeatherStation.ps1 judge the app's weather reply right?
// (2026-12-23). The public reply no longer carries the station's ID, so the script goes by the name of the source and
// by how old the reading is. The replies are made here by functions/api/weather.js itself, over made-up weather, and
// judged by the script itself from a saved file (-Reply). No network, and nothing on this computer is changed.
//
// Usage: node scripts/weather-station-check-test.js      (Windows only: it needs PowerShell)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process'), { pathToFileURL } = require('url');
const REPO = path.join(__dirname, '..'), PS1 = path.join(REPO, 'windows-scripts', 'Check-WeatherStation.ps1');
if (process.platform !== 'win32') { console.log('weather-station-check-test: SKIPPED, it needs Windows PowerShell'); process.exit(0); }

let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (detail ? '  -> ' + detail : '')); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hcc-weather-'));

(async () => {
  const { onRequestGet } = await import(pathToFileURL(path.join(REPO, 'functions/api/weather.js')).href);
  const hour = new Date().toISOString().slice(0, 13) + ':00';
  const model = { current: { temperature_2m: 41, relative_humidity_2m: 50, wind_speed_10m: 3, wind_direction_10m: 90, surface_pressure: 1000, time: hour }, hourly: { time: [hour], dewpoint_2m: [30], apparent_temperature: [39], relativehumidity_2m: [50], relative_humidity_2m: [50], windgusts_10m: [5], uv_index: [1], shortwave_radiation: [100], precipitation: [0] }, daily: { precipitation_sum: [0] } };
  // wu = what Weather Underground answers: an observation, or null when it is down.
  const reply = async (wu) => {
    const real = globalThis.fetch;
    globalThis.fetch = async (u) => (/weather\.com/.test(String(u)) ? (wu ? Response.json({ observations: [wu], summaries: [] }) : new Response('', { status: 500 })) : Response.json(model));
    try { return await (await onRequestGet({ request: new Request('https://x/api/weather'), env: { WU_API_KEY: 'made-up' } })).json(); } finally { globalThis.fetch = real; }
  };
  const live = { obsTimeLocal: '2026-12-23 09:31:12', humidity: 55, winddir: 180, uv: 1, solarRadiation: 90, imperial: { temp: 44, dewpt: 30, heatIndex: 44, windSpeed: 2, windGust: 4, pressure: 29.9, precipTotal: 0, precipRate: 0 } };
  const dark = { ...live, humidity: null, winddir: null, imperial: { pressure: 29.9, temp: null, dewpt: null, windSpeed: null } };
  let k = 0;
  const judge = (o, now) => { const f = path.join(dir, ++k + '.json'); fs.writeFileSync(f, JSON.stringify(o)); const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', PS1, '-Reply', f, '-Now', now], { encoding: 'utf8', windowsHide: true }); return { code: r.status, say: (r.stdout + r.stderr).trim() }; };
  const NOW = '2026-12-23 09:40:00';

  const good = await reply(live), down = await reply(null), blind = await reply(dark);
  check('(the replies are what they should be: the station, the stand-in, the stand-in with the array dark)', good.station === 'Backyard station' && good.stationDark === false && /^Open-Meteo/.test(down.station) && /dark/.test(blind.station), [good.station, down.station, blind.station].join(' | '));
  let r = judge(good, NOW); check('the station, 9 minutes old: OK', r.code === 0 && /^OK: .*9 minutes old/.test(r.say), r.code + ' ' + r.say);
  r = judge(good, '2026-12-23 10:31:00'); check('60 minutes old: still OK', r.code === 0, r.code + ' ' + r.say);
  r = judge(good, '2026-12-23 12:31:12'); check('three hours old: FAIL, and it says how old', r.code === 1 && /^FAIL: .*180 minutes old/.test(r.say), r.code + ' ' + r.say);
  r = judge(down, NOW); check('Weather Underground down, the Open-Meteo stand-in: FAIL', r.code === 1 && /^FAIL: .*Open-Meteo/.test(r.say), r.code + ' ' + r.say);
  r = judge(blind, NOW); check('the array dark, the stand-in with the console\'s own time: FAIL', r.code === 1 && /^FAIL: .*Open-Meteo/.test(r.say), r.code + ' ' + r.say);
  r = judge({ ...good, stationDark: true }, NOW); check('the right name, but marked dark: FAIL', r.code === 1, r.code + ' ' + r.say);
  r = judge({ ...good, obsTimeLocal: null }, NOW); check('the right name and no time: FAIL', r.code === 1 && /no time/.test(r.say), r.code + ' ' + r.say);
  r = judge({ error: 'unavailable' }, NOW); check('an error instead of weather: FAIL', r.code === 1, r.code + ' ' + r.say);
  check('no reply names the station\'s ID', ![good, down, blind].some((o) => /KTN[A-Z]/.test(JSON.stringify(o))));
  console.log(`\nweather-station-check-test: ${pass} passed, ${fail} failed`);
})().catch((e) => { fail++; console.error(e); }).finally(() => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(fail ? 1 : 0); });
