// /api/files - the project files, for the family only (2026-12-23).
//
// _redirects closes every project document and script to the public, and Cloudflare answers those addresses without
// asking any login. So the family copy is not at an address: it is part of this function, made by
// scripts/project-files-pack.js, and this is the only way to read it on the site. It ships with the site, so there is
// nothing to load into the store. If this function is missing, broken or over its daily limit, nothing opens.
//
//   GET  header  X-HCC-Ctrl: <ctrl_token>   -> { ok, made, files:[[name, bytes, what is different]], out:[[name, why]] }
//   GET  same header, ?p=docs/README.md     -> the file
//
// Same login check as /api/private. The token is never accepted in the address. A name is only looked up in the
// list that was packed, letter for letter: this never builds a path, so there is nothing for a .. to walk out of.

import { PARTS, LIST } from '../../docs/family-copy/index.js';

function getKV(env) { return (env && (env.HCC_KV || env.MOWER_KV)) || null; }

const HEAD = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  // Opened on its own, a file may show itself and do nothing else: no scripts, no requests.
  'Content-Security-Policy': "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'",
};
const json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { ...HEAD, 'Content-Type': 'application/json' } });

async function authorised(kv, tok) {
  if (typeof tok !== 'string' || !tok) return false;
  for (const k of ['ctrl_token', 'mower_ctrl_token']) {
    const want = await kv.get(k);
    if (want && want.length >= 16 && tok === want) return true;
  }
  return false;
}

// Pictures and PDFs keep their type. Everything else is text, web pages too: the app decides how to show them.
const TYPES = { pdf: 'application/pdf', zip: 'application/zip', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const typeOf = (name) => TYPES[name.split('.').pop().toLowerCase()] || 'text/plain; charset=utf-8';

/** A name as packed: letters, numbers, space and . _ - / [ ] only, no . or .. as a part, no empty part. */
export function goodName(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= 300 && /^[A-Za-z0-9 ._\-\/[\]]+$/.test(name)
    && name.split('/').every((x) => x !== '' && x !== '.' && x !== '..');
}

export async function onRequest(context) {
  // A store that does not answer (it holds the login) must refuse in words, not end in Cloudflare's own error page.
  try { return await answer(context); } catch (_) { return json({ error: 'the store did not answer' }, 500); }
}

async function answer({ request, env }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'reading only' }, 405);
  const kv = getKV(env);
  if (!kv) return json({ error: 'storage not bound' }, 500);
  // First, and the same answer for a file that exists and one that does not.
  if (!(await authorised(kv, request.headers.get('X-HCC-Ctrl')))) return json({ error: 'family login required' }, 401);

  const url = new URL(request.url);
  const asked = url.searchParams.getAll('p');
  // One plain name. A coded slash, dot, % or backslash is never needed, so it is never accepted.
  if (asked.length > 1 || /%(?:2e|2f|5c|25|00)|\\/i.test(url.search)) return json({ error: 'not a file name' }, 400);
  if (asked.length && !goodName(asked[0])) return json({ error: 'not a file name' }, 400);

  if (!asked.length) return json({ ok: true, made: LIST.made, files: LIST.files.map((f) => [f[0], f[4], f[5]]), out: LIST.out });
  const f = LIST.files.find((x) => x[0] === asked[0]);
  if (!f) return json({ error: 'no such file' }, 404);
  const [name, part, from, length, , , zipped] = f;
  const headers = { ...HEAD, 'Content-Type': typeOf(name) };
  // Kept zipped, and sent that way: the browser unzips it, as it does with every page.
  if (zipped) headers['Content-Encoding'] = 'gzip'; else headers['Content-Length'] = String(length);
  return new Response(request.method === 'HEAD' ? null : new Uint8Array(PARTS[part], from, length), { status: 200, headers, ...(zipped ? { encodeBody: 'manual' } : {}) });
}
