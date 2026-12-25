#!/usr/bin/env node
// The mow verdict must use the coming hours, give the real reason, and never fill in "0% rain" for a forecast that did
// not load. Until 2026-12-23 it read the hours from midnight to 5 AM all day, because the hourly list starts at midnight.
// Usage: node scripts/mow-verdict-test.js [index.html]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const HTML = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
let bad = 0; const must = (n, ok, saw) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '   saw: ' + JSON.stringify(saw))); };
const NOW = new Date('2026-07-15T19:20:00Z');   // 2:20 PM at the house, a made-up summer day
const hours = [...Array(72)].map((_, i) => '2026-07-' + (15 + Math.floor(i / 24)) + 'T' + String(i % 24).padStart(2, '0') + ':00');
const fc = (night, day, later) => ({ current: { temperature_2m: 80, relative_humidity_2m: 40, time: '2026-07-15T14:15' }, hourly: { time: hours,
  precipitation_probability: hours.map((_, i) => (i < 6 ? night : i >= 14 && i < 20 ? day : i >= 50 ? later : 1)), precipitation: hours.map(() => 0),
  weathercode: hours.map((_, i) => (i < 6 ? 95 : 0)), soil_temperature_0cm: hours.map((_, i) => (i < 6 ? 60 : 88)) } });
(async () => {
  let mow, heat = 80;
  const srv = http.createServer((q, r) => { const p = q.url.split('?')[0];
    if (p === '/') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end(fs.readFileSync(HTML)); }
    r.setHeader('Content-Type', 'application/json');
    if (p === '/api/mowconditions') { if (!mow) { r.statusCode = 503; return r.end('{"error":"down"}'); } return r.end(JSON.stringify(mow)); }
    if (p === '/api/weather') return r.end(JSON.stringify({ temp: 80, humidity: 40, dewpt: 50, heatIndex: heat, windSpeed: 3, windGust: 5, precipTotal: 0, precipRate: 0, station: 'TEST', obsTimeLocal: '2026-07-15 14:18:00' }));
    r.statusCode = 404; r.end('{}'); });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s)); const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage();
  await p.clock.setFixedTime(NOW); await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  mow = fc(90, 5, 77); await p.goto(url, { waitUntil: 'load' });
  const read = async () => { await p.evaluate(() => loadWeather()); await p.waitForTimeout(1200); return p.evaluate(() => { const x = (i) => { const e = document.getElementById(i); return e ? e.textContent.trim() : null; };
    return { risk: x('wxRisk'), soil: x('wxSoilTemp'), sky: x('wxHeroDesc'), next: x('wxRainNext'), why: x('readyReasons') }; }); };
  let r = await read();
  must('rain last night, dry afternoon: 5% rain risk and "Weather good"', r.risk === '5%' && /Weather good \(80°F, 5% rain\)/.test(r.why), r);
  must('soil temperature and sky are this afternoon\'s, not midnight\'s', /^88/.test(r.soil) && r.sky === 'Clear', r);
  must('the later outlook runs to 48 hours from now', /^77%/.test(r.next), r.next);
  mow = fc(1, 90, 1); r = await read();
  must('dry night, 90% this afternoon: too wet to mow', r.risk === '90%' && /Too wet to mow \(90% rain/.test(r.why), r);
  mow = fc(1, 5, 1); heat = 108; r = await read();
  must('extreme heat gives the heat as the reason', /Extreme heat \(108°F heat index\).*early morning or evening/.test(r.why) && !/Weather marginal/.test(r.why), r.why);
  heat = 80; r = await read(); must('heat over: good again', /Weather good/.test(r.why), r.why);
  const sky = await p.evaluate(() => { const t = (h) => { const d = document.createElement('i'); d.innerHTML = h; return d.textContent.replace(/\uFE0F/g, ''); };
    return { ice: skyNow(66), snow: skyNow(85), storm: t(skyNow(95)[0]), night: t(skyNow(0, true)[0]), day: t(skyNow(0, false)[0]), none: skyNow(null), fog: t(wxFcIcon(20)), fair: t(wxFcIcon(34)) }; });
  must('freezing rain and snow showers are named, not "Partly Cloudy"', sky.ice[1] === 'Freezing Rain' && sky.snow[1] === 'Snow Showers', sky);
  must('storm, clear night, clear day, fog and fair day have the right picture', sky.storm === '\u26C8' && sky.night === '\u{1F319}' && sky.day === '\u2600' && sky.fog === '\u{1F32B}' && sky.fair === '\u{1F324}', sky);
  must('no sky code: no claim', sky.none.join('') === '', sky.none);
  const odd = [...fs.readFileSync(HTML, 'utf8').matchAll(/&#(\d+);/g)].map((m) => +m[1]).filter((c) => (c >= 0x3400 && c < 0xA000) || (c >= 0xE000 && c < 0xF900) || c === 127863 || c === 127790);
  must('no Chinese character, private symbol, wine glass or taco among the icon codes', !odd.length, odd);
  mow = null; r = await read();
  must('forecast down: no "Weather good", and it says why', !/Weather good/.test(r.why) && /Rain forecast not loaded/.test(r.why), r.why);
  must('forecast down: the weather page says so, with the time of its numbers', /Forecast did not load, numbers from 2:20/.test(r.sky), r.sky);
  mow = fc(1, 5, 1); r = await read(); must('forecast back: normal again', /Weather good/.test(r.why) && r.sky === 'Clear', r);
  await b.close(); srv.close(); console.log(bad ? '\nmow-verdict-test: ' + bad + ' FAILED' : '\nmow-verdict-test: all pass'); process.exit(bad ? 1 : 0);
})();
