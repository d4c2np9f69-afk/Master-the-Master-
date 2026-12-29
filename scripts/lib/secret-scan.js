// Does this text hold a password, a token or a key? (2026-12-23). Used by project-files-pack.js to blank such
// values out of the family copy, and by lockdown-test.js. scan() names the KIND of thing found and the line, never the
// value: do not add the value to a message here. spans() says where it sits. It would rather blank a harmless word
// than let a real password by.
'use strict';

const W = '(?:pass(?:word|wd|code|phrase)|passwort|unlock code|door code|gate code|keypad code|alarm code|access code|wi-?fi key|network key|\\bpsk\\b|api[ _-]?key|client[ _-]?secret)';
const KINDS = [
  ['password', new RegExp(W + "[*_\\s]{0,4}(?:[:=]|is|was|\\u2192|->)?[*_\\s]{0,4}[`\"'\\u201c\\u2018]([^\\s`\"'\\u201d\\u2019<>{}$]{4,60})[`\"'\\u201d\\u2019]", 'dgi')],
  ['password', new RegExp(W + '\\*{0,2}\\s*(?:[:=]|\\bis\\b|\\bwas\\b)\\s*\\*{0,2}([^\\s`"\'<>{}()$|,;*]{6,60})', 'dgi')],
  ['password', new RegExp('\\|[^|\\n]{0,40}' + W + '[^|\\n]{0,20}\\|\\s*[*`]{0,3}((?=[^\\s|]*\\d)[^\\s|*`<>]{6,60})', 'dgi')],
  ['PIN', /\bpin\b[*_`"'\s:=|]{1,8}(?:is|was)?[*_`"'\s]{0,4}(\d{4,8})\b(?![.:/]\d)/dgi],
  ['token', /[?&](?:access_)?token=([\w.%-]{16,})/dgi],
  ['token', /\bbearer\s+([\w.~+/=-]{20,})/dgi],
  ['token', /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/dg],
  ['key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/dg],
  ['key', /\b(?:gh[pousr]_\w{30,}|github_pat_\w{30,}|AIza[\w-]{30,}|AKIA[0-9A-Z]{16}|xox[abprs]-[\w-]{10,}|sk-[\w-]{20,}|\d{8,10}:AA[\w-]{30,})/dg],
  ['webhook address', /\/api\/webhook\/([\w-]{12,})/dgi],
  ['webhook address', /webhook_id["']?\s*[:=]\s*["']?([\w-]{12,})/dgi],
  ['password in an address', /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@"'`<>]{1,40}:([^\s/:@"'`<>{}$]{3,})@/dgi],
];
// A name for a value, not a value: code, templates, plain words.
const HARMLESS = /^!secret|^REDACTED|^[a-z]+\.[a-z]+$|^process\.env|^\$|^%|^[a-z]+[.,:;!?)]*$|^[A-Z]?[a-z]+(?:-[a-z]+)*[.,:;!?)]*$|^[A-Z_]+$|\.(?:value|trim|get|length|test|password|token)\b|^(?:your|change|replace|example|placeholder|xxx)|_HERE$|^[\W_]+$|^[a-z]+(?:[A-Z][a-z]+)+$|^[a-z]+(?:_[a-z]+)+$|^#\d{1,4}\b/;

/** -> [[kind, from, to]], where the value itself sits. words: values that must never leave this computer. */
function spans(text, words) {
  const out = [];
  for (const [kind, re] of KINDS) for (const m of text.matchAll(re)) if (!m[1] || !HARMLESS.test(m[1]) || (kind !== 'password' && !/^REDACTED/.test(m[1]))) out.push(m[1] ? [kind, ...m.indices[1]] : [kind, ...m.indices[0]]);
  const low = text.toLowerCase();
  for (const w of words || []) if (w.length >= 4) for (let i = low.indexOf(w.toLowerCase()); i >= 0; i = low.indexOf(w.toLowerCase(), i + w.length)) out.push(['a word on the private list', i, i + w.length]);
  return out;
}
/** -> [{ kind, line }], one for each kind and line. */
function scan(text, words) {
  const seen = new Set();
  return spans(text, words).map(([kind, at]) => ({ kind, line: text.slice(0, at).split('\n').length })).filter((h) => !seen.has(h.kind + h.line) && seen.add(h.kind + h.line));
}
module.exports = { scan, spans };
