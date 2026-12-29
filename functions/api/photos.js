// /api/photos - the family's own pictures of the house, for the family only (2026-12-26).
// They are not in this repo and not in /images/: both are open to anybody. They live in the site's store.
//
//   GET  header  X-HCC-Ctrl: <the key of this device>
//     /api/photos            -> { ok, photos: { <spot>: { v, w, h, alt } } }   only spots that have a picture
//     /api/photos?n=<spot>   -> the picture itself (JPEG)
//     -> 401 for anyone else, the same answer whether or not there is a picture
//   POST same header, the key of Jeff's PC and no other (isPC in _login.js)
//     ?n=<spot>&w=&h=&alt=  body: the JPEG      -> in the store. One that still carries where it was taken is refused.
//     ?n=<spot>&off=1                            -> off the page
import { signedIn, isPC, getKV } from './_login.js';

const LIST = 'photos', ONE = 'photo:', SPOT = /^[a-z]{2,12}(?:-[a-z]{2,12})?$/;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const readList = async (kv) => { try { return JSON.parse(await kv.get(LIST)) || {}; } catch (e) { if (e instanceof SyntaxError) return {}; throw e; } };
// A JPEG is a row of marked parts before the picture itself. Place, device and date sit in APP1 to APP15 (Exif, XMP, IPTC)
// or in a comment. Only APP0 (JFIF) is allowed.
export function cleanJpeg(b) {
  if (b[0] !== 0xFF || b[1] !== 0xD8) return false;
  for (let i = 2; i + 4 <= b.length;) {
    const m = b[i + 1]; if (b[i] !== 0xFF) return false;
    if (m === 0xDA) return true;
    if ((m >= 0xE1 && m <= 0xEF) || m === 0xFE) return false;
    i += 2 + b[i + 2] * 256 + b[i + 3];
  }
  return false;
}

export async function onRequestGet({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: 'storage not bound' }, 503);
  try {
    if (!(await signedIn(kv, request.headers.get('X-HCC-Ctrl')))) return json({ error: 'family login required' }, 401);
    const all = await readList(kv);
    const n = new URL(request.url).searchParams.get('n');
    if (n === null) {
      const photos = {};
      for (const [k, p] of Object.entries(all)) if (SPOT.test(k) && p && p.v > 0 && p.w > 0 && p.h > 0)
        photos[k] = { v: +p.v, w: +p.w, h: +p.h, alt: String(p.alt || '').slice(0, 120) };
      return json({ ok: true, photos });
    }
    const body = SPOT.test(n) && Object.hasOwn(all, n) ? await kv.get(ONE + n, { type: 'arrayBuffer' }) : null;
    if (!body) return json({ error: 'no picture' }, 404);
    return new Response(body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch (_) { return json({ error: 'the store does not answer' }, 503); }
}

export async function onRequestPost({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: 'storage not bound' }, 503);
  try {
    if (!(await isPC(kv, request.headers.get('X-HCC-Ctrl')))) return json({ error: 'only from the PC' }, 401);
    const q = new URL(request.url).searchParams, n = q.get('n') || '', w = +q.get('w'), h = +q.get('h');
    if (!SPOT.test(n)) return json({ error: 'which spot?' }, 400);
    const all = await readList(kv);
    if (q.get('off') === '1') delete all[n];
    else {
      const b = new Uint8Array(await request.arrayBuffer());
      if (!(w > 0 && h > 0) || b.length > 1500000) return json({ error: 'size' }, 400);
      if (!cleanJpeg(b)) return json({ error: 'not a clean JPEG' }, 400);
      await kv.put(ONE + n, b.buffer);
      all[n] = { v: Date.now(), w, h, alt: (q.get('alt') || '').slice(0, 120) };
    }
    await kv.put(LIST, JSON.stringify(all));
    return json({ ok: true, spots: Object.keys(all) });
  } catch (_) { return json({ error: 'the store does not answer' }, 503); }
}
