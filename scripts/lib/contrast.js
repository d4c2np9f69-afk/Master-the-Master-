// Runs IN THE PAGE (page.evaluate(audit, opts)): every visible word against what is really painted behind it.
// A tint is laid over the card under it, a faded element (opacity) is faded, and a gradient counts as its worst
// stop. Words on a photo are left out: nothing here can say what a photo looks like under them.
function audit({ skip = '', min = 4.5, large = 3 } = {}) {
  const parse = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const over = (f, b, a = f[3]) => [0, 1, 2].map((i) => f[i] * a + b[i] * (1 - a)).concat(1);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const seen = (e) => { if (!e.getClientRects().length) return false; const q = e.getBoundingClientRect(), s = getComputedStyle(e); return q.width > 1 && q.height > 1 && s.visibility !== 'hidden'; };
  const photos = [...document.querySelectorAll('img,canvas,video,iframe')].filter(seen).map((e) => [e, e.getBoundingClientRect()]).filter(([, q]) => q.width > 90 && q.height > 50);
  const css = new Map(), style = (n) => { if (!css.has(n)) css.set(n, getComputedStyle(n)); return css.get(n); };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const found = {}; let checked = 0;
  for (const el of document.querySelectorAll('body *')) {
    const words = (el.matches('input,textarea') ? el.value || el.placeholder : [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ')).replace(/\s+/g, ' ').trim();
    if (!/[\p{L}\p{N}]/u.test(words) || el.closest('script,style,svg,option') || (skip && el.closest(skip)) || !seen(el)) continue;
    const s = style(el), q = el.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
    if (/text/.test(s.webkitBackgroundClip || '') || photos.some(([p, r]) => !el.contains(p) && x > r.left && x < r.right && y > r.top && y < r.bottom)) continue;
    const path = []; for (let n = el; n && n.nodeType === 1; n = n.parentElement) path.unshift(n);
    if (path.some((n) => +style(n).opacity < 0.05 || /url\(/.test(style(n).backgroundImage))) continue;
    // each track is one way down through the layers: [what is behind node i, for every i] and the color on top
    let tracks = [{ behind: [], top: [255, 255, 255, 1] }];
    for (const n of path) {
      const t = style(n), flat = parse(t.backgroundColor) || [0, 0, 0, 0], stops = (t.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parse);
      tracks = tracks.flatMap((k) => { const base = over(flat, k.top), b = k.behind.concat([k.top]); return stops.length ? stops.map((c) => ({ behind: b, top: over(c, base) })) : [{ behind: b, top: base }]; }).slice(0, 24);
    }
    const hint = el.matches('input,textarea') && !el.value ? getComputedStyle(el, '::placeholder') : null;
    const ink = hint ? parse(hint.color) : parse(s.webkitTextFillColor) || parse(s.color); let worst = 99, on = null, fgWorst = null;
    for (const k of tracks) {
      let fg = over(ink, k.top), bg = k.top;
      for (let i = path.length - 1; i >= 0; i--) { const o = +style(path[i]).opacity; if (o < 1) { fg = over(fg, k.behind[i], o); bg = over(bg, k.behind[i], o); } }
      const r = ratio(fg, bg); if (r < worst) { worst = r; on = bg; fgWorst = fg; }
    }
    checked++;
    const px = parseFloat(s.fontSize), need = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700) ? large : min;
    if (worst >= need - 0.005) continue;
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : el.tagName.toLowerCase();
    const key = `${(el.id && !/\d/.test(el.id) ? '#' + el.id : '') + cls} ${hex(fgWorst)} on ${hex(on)} ${worst.toFixed(2)}:1`;
    (found[key] = found[key] || []).push(words.slice(0, 40));
  }
  return { checked, bad: Object.entries(found).map(([k, v]) => `${k} "${v[0]}"${v.length > 1 ? ` (+${v.length - 1})` : ''}`) };
}
module.exports = { audit };
