// The page's OWN functions, run in plain node: no browser, no network, and none of the page's start-up code.
//   const { readPage, openPage } = require('./lib/page-functions');
//   const code = readPage(folder, ['var PARTS']);             // every top-level function, plus the lists named
//   const { w, els } = openPage(code, { clock, fields });     // w = the page's globals, els = elements by id
const fs = require('fs'), path = require('path'), vm = require('vm');

function takeFrom(dir, all) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').replace(/\r/g, '');
  const js = html.slice(html.lastIndexOf('\n<script>') + 9, html.lastIndexOf('\n</script>')).split('\n');
  // a statement ends at the first line where what has been read so far is valid code
  const take = (start) => {
    const i = js.findIndex((l) => l.startsWith(start));
    if (i < 0) throw new Error('the page has no "' + start + '"');
    let src = js[i], n = i;
    for (;;) { try { new vm.Script(src); return src; } catch (e) { if (++n >= js.length || n > i + 900) throw new Error('could not read ' + start); src += '\n' + js[n]; } }
  };
  if (!all) return take;
  const names = js.map((l) => (/^function (\w+)\(/.exec(l) || [])[1]).filter(Boolean);
  return names.map((n) => 'function ' + n + '(').concat(all).map(take).join('\n');
}
const readPage = (dir, lists) => takeFrom(dir, lists || []);

function openPage(code, { clock, fields } = {}) {
  const now = clock ? new Date(clock).getTime() : Date.now(), els = {};
  class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const el = (id) => els[id] || (els[id] = { id, value: (fields || {})[id] || '', innerHTML: '', textContent: '', style: {}, className: '',
    classList: { add() {}, remove() {}, toggle() {} }, querySelector: () => null, querySelectorAll: () => [], appendChild() {}, addEventListener() {}, setAttribute() {}, removeAttribute() {}, focus() {} });
  const w = { Date: Clock, console, setTimeout() {}, clearTimeout() {}, navigator: {}, File: class {}, Blob: class {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, alert: (m) => { throw new Error('alert: ' + m); },
    document: { getElementById: el, querySelector: () => null, querySelectorAll: () => [], body: el('body'), documentElement: el('html'), createElement: el } };
  w.window = w;
  vm.createContext(w); vm.runInContext(code, w);
  Object.assign(w, { save: () => true, closeModal() {}, toast() {},
    S: { hours: 10, miles: 0, log: [], done: {}, purchases: [], cart: [], sensorMowHist: [] } });
  return { w, els };
}

module.exports = { takeFrom, readPage, openPage };
