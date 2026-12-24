#!/usr/bin/env node
// Two new front pages to try on the real house before one of them goes live (2026-12-24). Each is the whole app, as
// it is on its own branch, handed out by functions/docs/house-plan/[[path]].js behind the family login:
//   /docs/house-plan/new-a   and   /docs/house-plan/new-b
// The app itself does not change; one row on its front page (#tryRow) leads to them. A page of its own needs three things, done here: its
// pictures named from the top of the site, a line on top that says it is a trial and leads back, and no home screen
// install from it.   node scripts/new-look-pack.js <branch or file for A> <branch or file for B>
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { execFileSync } = require('child_process');
const OUT = path.join(__dirname, '..', 'docs', 'new-look', 'pages.js');
const AT = '/docs/house-plan/new-';

function trial(html, me) {
  const other = me === 'a' ? 'b' : 'a', once = (from, to) => { if (html.split(from).length !== 2) throw new Error('expected exactly once: ' + from); html = html.replace(from, () => to); };
  html = html.replace(/\r\n/g, '\n').replace(/(["'(])(?:\.\/)?(images|icons|fonts)\//g, '$1/$2/');
  once('<link rel="manifest" href="/manifest.json">', '');
  const link = 'color:#fff;font-weight:700;text-decoration:underline;padding:14px 6px;display:inline-block';
  html = html.replace(/<body[^>]*>/, (b) => b + `\n<div id="newLook" style="background:#14365c;color:#fff;font:15px/1.3 system-ui,sans-serif;text-align:center;padding:env(safe-area-inset-top) 8px 0">Trying new look ${me.toUpperCase()} &nbsp;<a style="${link}" href="${AT}${other}">See ${other.toUpperCase()}</a>&nbsp;<a style="${link}" href="/">Today's app</a></div>`);
  return html;
}
const wrap = (a, b) => '// MADE BY scripts/new-look-pack.js. Do not edit. Each is a whole page, zipped.\nexport const PAGES = {\n' + [['new-a', a], ['new-b', b]].map(([n, h]) => JSON.stringify(n) + ': ' + JSON.stringify(zlib.gzipSync(Buffer.from(h), { level: 9 }).toString('base64')) + ',\n').join('') + '};\n';
module.exports = { trial, wrap, OUT, AT };

if (require.main === module) {
  const from = (x) => (fs.existsSync(x) ? fs.readFileSync(x, 'utf8') : execFileSync('git', ['show', x + ':index.html'], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  const [a, b] = process.argv.slice(2); if (!a || !b) { console.log('node scripts/new-look-pack.js <branch or file for A> <branch or file for B>'); process.exitCode = 1; return; }
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, wrap(trial(from(a), 'a'), trial(from(b), 'b')));
  console.log('docs/new-look/pages.js: ' + Math.round(fs.statSync(OUT).size / 1024) + ' KB');
}
