// /docs/house-plan/ - the house map, for the family only (2026-12-23). It shows every room and device of the house.
//
// A page opened in a frame cannot send the X-HCC-Ctrl header, and the login never goes in an address. So:
//   1. A page load without a pass gets a small page (status 401) that holds nothing about the house. It reads the
//      login saved on this device and sends it, in the header, to
//   2. POST /docs/house-plan/   header X-HCC-Ctrl: <ctrl_token>   -> a pass, as a cookie, good for 10 minutes
//   3. and opens the same address again. The browser now shows the pass, and the map comes.
// The pass is a time and a signature made with the family login. It is not the login, it works here only, scripts
// cannot read it (HttpOnly), and other sites cannot make the browser send it (SameSite=Strict).
// When the family login is changed, every pass stops working.
//
// _redirects closes /docs/house-plan/ like every other folder, so if this function is missing, broken or over its
// daily limit, nobody sees the map. The files come from served.js, which scripts/house-plan-pack.js makes from the
// real ones: Cloudflare applies _redirects to files a Function asks it for as well.
import { FILES } from '../../../docs/house-plan/served.js';
import { getKV, mapKey, signedIn } from '../../api/_login.js';

const PASS = '__Secure-hcc-map', GOOD_FOR = 10 * 60;   // seconds
const ANSWER_IN = 10000;   // how long the page below waits, in milliseconds
const BASE = '/docs/house-plan/';
const HEAD = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin' };
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8' };
const say = (o, status, more) => new Response(JSON.stringify(o), { status, headers: { ...HEAD, 'Content-Type': 'application/json', ...more } });

const bytes = (s) => new TextEncoder().encode(s);
const key = (login, use) => crypto.subtle.importKey('raw', bytes(login), { name: 'HMAC', hash: 'SHA-256' }, false, [use]);
async function makePass(login) {
  const until = Math.floor(Date.now() / 1000) + GOOD_FOR;
  const sig = await crypto.subtle.sign('HMAC', await key(login, 'sign'), bytes('house-map ' + until));
  return until + '.' + [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function goodPass(kv, request) {
  const m = new RegExp('(?:^|;\\s*)' + PASS + '=(\\d{10})\\.([0-9a-f]{64})(?:;|$)').exec(request.headers.get('Cookie') || '');
  if (!m) return false;
  const left = Number(m[1]) - Date.now() / 1000;
  if (left <= 0 || left > GOOD_FOR + 60) return false;   // the clock of the machine that answers next may be a little behind
  const sig = Uint8Array.from(m[2].match(/../g), (x) => parseInt(x, 16));
  const k = await mapKey(kv);
  return !!k && crypto.subtle.verify('HMAC', await key(k, 'verify'), sig, bytes('house-map ' + m[1]));
}

// The page somebody sees without a pass. In the app it is in the HMAP tab, so LOG IN opens the app's own login box.
const GATE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>House map</title>
<style>html,body{height:100%;margin:0}body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#0b1016;color:#e8edf2;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:16px;box-sizing:border-box}
button{min-height:48px;padding:0 28px;border:0;border-radius:10px;background:#e39b00;color:#111;font:700 16px system-ui,sans-serif;cursor:pointer}[hidden]{display:none}</style></head>
<body><p id="say" role="status">Opening the house map&hellip;</p><button id="go" type="button" hidden>LOG IN</button>
<script>
(function(){
  var say = document.getElementById('say'), go = document.getElementById('go'), KEY = 'hccMapTry', busy = false;
  var saved = function(){ try { return localStorage.getItem('ctrl_token') || ''; } catch (e) { return ''; } };
  var app = null; try { if (window.parent !== window && window.parent.famAsk) app = window.parent; } catch (e) {}
  function forget(){ try { sessionStorage.removeItem(KEY); } catch (e) {} }
  function stop(text, label, act){ busy = false; say.textContent = text; go.textContent = label; go.hidden = false; go.onclick = act; }
  function silent(){ forget(); stop('The house map is not answering.', 'TRY AGAIN', open); }
  function login(text){ forget(); stop(text, 'LOG IN', function(){ if (app) app.famAsk('House Map', 'Log in to see the house map.', function(){ app.grdClose(); open(); }); else location.href = '/'; }); }
  function open(){
    if (busy) return; busy = true;
    go.hidden = true; say.textContent = 'Opening the house map\\u2026';
    var t = saved(); if (!t) { login('Log in to see the house map.'); return; }
    // Ten seconds for an answer, and ten more for the map itself: a line without signal can leave both open for ever.
    var cut = window.AbortController ? new AbortController() : null, late = false, timer = setTimeout(function(){ late = true; if (cut) cut.abort(); silent(); }, ${ANSWER_IN});
    fetch('${BASE}', { method: 'POST', headers: { 'X-HCC-Ctrl': t }, credentials: 'same-origin', cache: 'no-store', signal: cut ? cut.signal : undefined }).then(function(r){
      if (late) return;
      clearTimeout(timer);
      if (r.status === 401) { login('This device needs to log in again to see the house map.'); return; }
      if (!r.ok || !/json/.test(r.headers.get('Content-Type') || '')) throw 0;
      // Asked twice within half a minute and still here: this browser does not keep the pass. Say so, do not go round.
      var last = 0; try { last = Number(sessionStorage.getItem(KEY)) || 0; sessionStorage.setItem(KEY, String(Date.now())); } catch (e) {}
      if (Date.now() - last < 30000) { forget(); stop('This browser is blocking cookies for this site, so the house map cannot open.', 'TRY AGAIN', open); return; }
      setTimeout(silent, ${ANSWER_IN});
      location.replace(location.pathname + location.search);
    }).catch(function(){ if (late) return; clearTimeout(timer); silent(); });
  }
  // The app calls this when the HMAP tab is tapped again, and after a login anywhere in the app.
  window.hccGate = function(){ if (saved()) open(); };
  open();
})();
</script></body></html>`;

export async function onRequest(context) {
  // Any fault ends in a refusal in words: never in the map, never in Cloudflare's own error page. Somebody who opens the
  // page gets the page with the button, not a line of code; it asks once more by itself and then offers TRY AGAIN.
  try { return await answer(context); } catch (_) { return isPage(context) ? gate(context, 503) : say({ error: 'the store did not answer' }, 503); }
}
const isPage = ({ request, params }) => /^(GET|HEAD)$/.test(request.method) && /^(index\.html)?$/.test([].concat((params && params.path) || []).join('/'));
const gate = ({ request }, status) => new Response(request.method === 'HEAD' ? null : GATE, { status, headers: { ...HEAD, 'Content-Type': TYPES.html } });

async function answer(context) {
  const { request, env, params } = context;
  const kv = getKV(env), url = new URL(request.url);
  if (!kv) return isPage(context) ? gate(context, 500) : say({ error: 'storage not bound' }, 500);
  const name = [].concat((params && params.path) || []).join('/');

  if (request.method === 'POST' && !name) {
    const tok = request.headers.get('X-HCC-Ctrl');
    if (!(await signedIn(kv, tok))) return say({ error: 'family login required' }, 401);
    return say({ ok: true, seconds: GOOD_FOR }, 200, { 'Set-Cookie': `${PASS}=${await makePass(await mapKey(kv))}; Max-Age=${GOOD_FOR}; Path=/docs/house-plan; Secure; HttpOnly; SameSite=Strict` });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return say({ error: 'reading only' }, 405);
  // Its own files are named from the folder, so the address must end in a slash.
  if (!name && !url.pathname.endsWith('/')) return new Response(null, { status: 302, headers: { ...HEAD, Location: BASE + url.search } });

  const page = !name || name === 'index.html', body = (t) => (request.method === 'HEAD' ? null : t);
  if (!(await goodPass(kv, request))) return page ? gate(context, 401) : say({ error: 'family login required' }, 401);
  // Kept zipped, and sent that way: the browser unzips it.
  const file = page ? 'index.html' : name;
  if (!Object.prototype.hasOwnProperty.call(FILES, file)) return say({ error: 'no such file' }, 404);
  return new Response(body(FILES[file]), { status: 200, headers: { ...HEAD, 'Content-Type': TYPES[file.split('.').pop()] || 'text/plain; charset=utf-8' } });
}
